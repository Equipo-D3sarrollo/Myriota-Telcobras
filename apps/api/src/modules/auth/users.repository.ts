import { Inject, Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { nuevoPool } from '../../infrastructure/db';
import { PasswordHashingService } from './password-hashing.service';

/** admin: todo. usuario: ve y descarga solo sus dispositivos. cnm (Centro Nacional de Monitoreo): ve y descarga todo. */
export const ROLES = ['admin', 'usuario', 'cnm'] as const;
export type Role = (typeof ROLES)[number];

export interface UserRecord {
  id: string;
  email: string;
  name: string;
  role: Role;
  passwordHash: string;
  pepperVersion: number;
  isActive: boolean;
  /** TerminalId que puede ver. Solo aplica al rol "usuario"; admin y cnm ven todos. */
  dispositivos: string[];
}

export type NuevoUsuario = Omit<UserRecord, 'id'>;
export type CambiosUsuario = Partial<Omit<UserRecord, 'id' | 'email'>>;

interface Fila {
  id: string;
  email: string;
  nombre: string;
  rol: Role;
  password_hash: string;
  pepper_version: number;
  activo: boolean;
  dispositivos: string[];
}

const aRecord = (f: Fila): UserRecord => ({
  id: f.id,
  email: f.email,
  name: f.nombre,
  role: f.rol,
  passwordHash: f.password_hash,
  pepperVersion: f.pepper_version,
  isActive: f.activo,
  dispositivos: f.dispositivos,
});

const COLUMNA: Record<keyof CambiosUsuario, string> = {
  name: 'nombre',
  role: 'rol',
  passwordHash: 'password_hash',
  pepperVersion: 'pepper_version',
  isActive: 'activo',
  dispositivos: 'dispositivos',
};

/** Usuarios en PostgreSQL. Al arrancar crea la tabla y siembra el admin de SEED_USER_* si su correo aún no existe. */
@Injectable()
export class UsersRepository implements OnModuleInit, OnModuleDestroy {
  private readonly pool = nuevoPool(3);

  constructor(@Inject(PasswordHashingService) private readonly hashing: PasswordHashingService) {}

  async onModuleInit(): Promise<void> {
    // En producción las tablas las crea el contenedor "migrar" y este usuario no tiene permiso de DDL (S-10).
    if (process.env.DB_MIGRAR !== 'no') {
      await this.pool.query(readFileSync(resolve(__dirname, '..', '..', '..', 'db', '001_usuarios.sql'), 'utf8'));
    }
    const email = process.env.SEED_USER_EMAIL?.trim().toLowerCase();
    const password = process.env.SEED_USER_PASSWORD;
    if (!email || !password) {
      new Logger('Users').warn('SEED_USER_EMAIL/SEED_USER_PASSWORD vacíos: no se siembra administrador.');
      return;
    }
    if (await this.findByEmail(email)) return; // no pisa la contraseña ni el rol en cada arranque
    const { passwordHash, pepperVersion } = await this.hashing.hashPassword(password);
    await this.create({
      email,
      name: process.env.SEED_USER_NAME ?? 'Administrador',
      role: 'admin',
      passwordHash,
      pepperVersion,
      isActive: true,
      dispositivos: [],
    });
  }

  async findByEmail(email: string): Promise<UserRecord | null> {
    const { rows } = await this.pool.query<Fila>('SELECT * FROM usuarios WHERE email = $1', [email]);
    return rows[0] ? aRecord(rows[0]) : null;
  }

  /** Solo cuentas activas: desactivar a alguien debe expulsarlo aunque su token siga vivo. */
  async findById(id: string): Promise<UserRecord | null> {
    const { rows } = await this.pool.query<Fila>('SELECT * FROM usuarios WHERE id = $1 AND activo', [id]);
    return rows[0] ? aRecord(rows[0]) : null;
  }

  async list(): Promise<UserRecord[]> {
    const { rows } = await this.pool.query<Fila>('SELECT * FROM usuarios ORDER BY nombre');
    return rows.map(aRecord);
  }

  /** null si el correo ya existe. */
  async create(u: NuevoUsuario): Promise<UserRecord | null> {
    const { rows } = await this.pool.query<Fila>(
      `INSERT INTO usuarios (id, email, nombre, rol, password_hash, pepper_version, activo, dispositivos)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8) ON CONFLICT (email) DO NOTHING RETURNING *`,
      [randomUUID(), u.email, u.name, u.role, u.passwordHash, u.pepperVersion, u.isActive, u.dispositivos],
    );
    return rows[0] ? aRecord(rows[0]) : null;
  }

  /** null si no existe. */
  async update(id: string, cambios: CambiosUsuario): Promise<UserRecord | null> {
    // Solo claves con columna conocida: aunque llegue una clave extra, nunca entra al SQL.
    const campos = Object.entries(cambios).filter(([k, v]) => v !== undefined && k in COLUMNA) as [
      keyof CambiosUsuario,
      unknown,
    ][];
    if (campos.length === 0) {
      const { rows } = await this.pool.query<Fila>('SELECT * FROM usuarios WHERE id = $1', [id]);
      return rows[0] ? aRecord(rows[0]) : null;
    }
    // Los nombres de columna salen de COLUMNA (lista fija), nunca de la petición.
    const set = campos.map(([k], i) => `${COLUMNA[k]} = $${i + 2}`).join(', ');
    const { rows } = await this.pool.query<Fila>(`UPDATE usuarios SET ${set} WHERE id = $1 RETURNING *`, [
      id,
      ...campos.map(([, v]) => v),
    ]);
    return rows[0] ? aRecord(rows[0]) : null;
  }

  onModuleDestroy() {
    return this.pool.end();
  }
}

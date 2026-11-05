import { Inject, Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { PasswordHashingService } from './password-hashing.service';

export type Role = 'admin' | 'viewer';

export interface UserRecord {
  id: string;
  email: string;
  name: string;
  role: Role;
  passwordHash: string;
  pepperVersion: number;
  isActive: boolean;
}

/**
 * shortcut: usuarios en memoria con un único usuario sembrado desde SEED_USER_* del .env;
 * se pierden al reiniciar. Cambiar por la base de datos cuando se decida la tecnología de
 * almacenamiento (ver "Pendientes" en CLAUDE.md). Mantener la misma interfaz pública.
 */
@Injectable()
export class UsersRepository implements OnModuleInit {
  private readonly users = new Map<string, UserRecord>();

  constructor(@Inject(PasswordHashingService) private readonly hashing: PasswordHashingService) {}

  async onModuleInit(): Promise<void> {
    const email = process.env.SEED_USER_EMAIL?.trim().toLowerCase();
    const password = process.env.SEED_USER_PASSWORD;
    if (!email || !password) {
      new Logger('Users').warn('SEED_USER_EMAIL/SEED_USER_PASSWORD vacíos: nadie podrá iniciar sesión.');
      return;
    }
    const { passwordHash, pepperVersion } = await this.hashing.hashPassword(password);
    this.users.set(email, {
      id: randomUUID(),
      email,
      name: process.env.SEED_USER_NAME ?? 'Administrador',
      role: 'admin',
      passwordHash,
      pepperVersion,
      isActive: true,
    });
  }

  async findByEmail(email: string): Promise<UserRecord | null> {
    return this.users.get(email) ?? null;
  }

  /** Solo cuentas activas: desactivar a alguien debe expulsarlo aunque su token siga vivo. */
  async findById(id: string): Promise<UserRecord | null> {
    for (const u of this.users.values()) if (u.id === id && u.isActive) return u;
    return null;
  }
}

/** Sustituto de UsersRepository para las pruebas: misma interfaz, sin PostgreSQL. */
import { randomUUID } from 'node:crypto';
import type { TestingModuleBuilder } from '@nestjs/testing';
import { PasswordHashingService } from '../src/modules/auth/password-hashing.service';
import {
  UsersRepository,
  type CambiosUsuario,
  type NuevoUsuario,
  type UserRecord,
} from '../src/modules/auth/users.repository';

export class UsuariosEnMemoria {
  readonly filas = new Map<string, UserRecord>();
  private readonly hashing = new PasswordHashingService();

  async onModuleInit() {
    const email = process.env.SEED_USER_EMAIL!;
    await this.create({
      email,
      name: 'Ana',
      role: 'admin',
      ...(await this.hashing.hashPassword(process.env.SEED_USER_PASSWORD!)),
      isActive: true,
      dispositivos: [],
    });
  }
  async findByEmail(email: string) {
    return [...this.filas.values()].find((u) => u.email === email) ?? null;
  }
  async findById(id: string) {
    const u = this.filas.get(id);
    return u?.isActive ? u : null;
  }
  async list() {
    return [...this.filas.values()];
  }
  async create(u: NuevoUsuario) {
    if (await this.findByEmail(u.email)) return null;
    const r = { ...u, id: randomUUID() };
    this.filas.set(r.id, r);
    return r;
  }
  async update(id: string, c: CambiosUsuario) {
    const u = this.filas.get(id);
    if (!u) return null;
    for (const [k, v] of Object.entries(c)) if (v !== undefined) (u as unknown as Record<string, unknown>)[k] = v;
    return u;
  }
  onModuleDestroy() {}
}

export const conUsuariosEnMemoria = (b: TestingModuleBuilder) =>
  b.overrideProvider(UsersRepository).useValue(new UsuariosEnMemoria());

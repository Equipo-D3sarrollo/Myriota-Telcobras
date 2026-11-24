import { SetMetadata } from '@nestjs/common';
import type { Role } from './users.repository';

export const ROLES_KEY = 'roles';

/** Limita una ruta a ciertos roles. Sin @Roles, cualquier sesión válida pasa. */
export const Roles = (...roles: Role[]) => SetMetadata(ROLES_KEY, roles);

/** Alcance por dispositivo (S-07): el rol "usuario" solo ve lo que el admin le asignó. */
export const puedeVer = (u: { role: Role; dispositivos: string[] }, terminalId: string) =>
  u.role !== 'usuario' || u.dispositivos.includes(terminalId);

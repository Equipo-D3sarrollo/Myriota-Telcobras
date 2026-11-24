import { CanActivate, ExecutionContext, ForbiddenException, Inject, Injectable, Logger, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import { IS_PUBLIC_KEY } from './public.decorator';
import { JwtService } from './jwt.service';
import { ROLES_KEY } from './roles.decorator';
import { UsersRepository, type Role, type UserRecord } from './users.repository';

export const SESSION_COOKIE = 'myriota_session';
/** Cabecera que la app manda siempre. Otro sitio no puede ponerla sin pasar el CORS (CSRF, S-09). */
export const CSRF_HEADER = 'x-requested-with';
const METODOS_SEGUROS = new Set(['GET', 'HEAD', 'OPTIONS']);

export type AuthenticatedRequest = Request & { user: UserRecord };

function readCookie(header: string | undefined, name: string): string | null {
  for (const part of (header ?? '').split(';')) {
    const [k, ...v] = part.trim().split('=');
    if (k === name) return decodeURIComponent(v.join('='));
  }
  return null;
}

/**
 * La sesión llega por cookie httpOnly (web) o por `Authorization: Bearer` (app nativa, donde
 * no hay cookies). El JWT solo prueba quién inició sesión: tras verificarlo se relee al usuario
 * del repositorio, así desactivar una cuenta o cambiar su rol surte efecto de inmediato.
 * Después aplica @Roles: el rol lo decide el servidor, nunca la petición (S-07).
 */
@Injectable()
export class JwtAuthGuard implements CanActivate {
  private readonly logger = new Logger('Acceso');

  constructor(
    @Inject(Reflector) private readonly reflector: Reflector,
    @Inject(JwtService) private readonly jwt: JwtService,
    @Inject(UsersRepository) private readonly users: UsersRepository,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    if (this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [context.getHandler(), context.getClass()])) {
      return true;
    }
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const bearer = request.headers.authorization?.startsWith('Bearer ')
      ? request.headers.authorization.slice('Bearer '.length)
      : null;
    const token = bearer ?? readCookie(request.headers.cookie, SESSION_COOKIE);
    if (!token) throw new UnauthorizedException('No has iniciado sesión');

    if (!bearer && !METODOS_SEGUROS.has(request.method) && !request.headers[CSRF_HEADER]) {
      throw new ForbiddenException('Petición rechazada');
    }

    const user = await this.users.findById(this.jwt.verify(token).sub);
    if (!user) throw new UnauthorizedException('Tu sesión ya no es válida');
    request.user = user;

    const roles = this.reflector.getAllAndOverride<Role[] | undefined>(ROLES_KEY, [context.getHandler(), context.getClass()]);
    if (roles && !roles.includes(user.role)) {
      this.logger.warn(`acceso denegado user=${user.id} rol=${user.role} ${request.method} ${request.originalUrl}`);
      throw new ForbiddenException('No tienes permiso para esta acción');
    }
    return true;
  }
}

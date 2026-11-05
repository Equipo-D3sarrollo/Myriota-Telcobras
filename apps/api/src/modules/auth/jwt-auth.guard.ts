import { CanActivate, ExecutionContext, Inject, Injectable, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import { IS_PUBLIC_KEY } from './public.decorator';
import { JwtService } from './jwt.service';
import { UsersRepository, type UserRecord } from './users.repository';

export const SESSION_COOKIE = 'myriota_session';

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
 *
 * shortcut: aún no hay endpoints que cambien estado con sesión por cookie. Cuando exista el
 * primero, exigir cabecera personalizada (X-Requested-With) en métodos no seguros (CSRF, S-09).
 */
@Injectable()
export class JwtAuthGuard implements CanActivate {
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

    const user = await this.users.findById(this.jwt.verify(token).sub);
    if (!user) throw new UnauthorizedException('Tu sesión ya no es válida');
    request.user = user;
    return true;
  }
}

import { Body, Controller, Get, HttpCode, Inject, Post, Req, Res } from '@nestjs/common';
import type { Request, Response } from 'express';
import { AuthService, toAuthUser, type AuthUser } from './auth.service';
import { SESSION_COOKIE, type AuthenticatedRequest } from './jwt-auth.guard';
import { LoginDto, loginSchema } from './login.dto';
import { Public } from './public.decorator';
import { ZodValidationPipe } from '../../infrastructure/zod-validation.pipe';

const EIGHT_HOURS_MS = 8 * 60 * 60 * 1000;

function cookieOptions() {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict' as const,
    path: '/',
  };
}

@Controller('auth')
export class AuthController {
  constructor(@Inject(AuthService) private readonly auth: AuthService) {}

  /**
   * Web: el JWT viaja solo en una cookie httpOnly y el cuerpo NO lo incluye (un XSS no puede
   * leerlo). App nativa (`X-Client: native`): no hay cookies, así que recibe el token en el
   * cuerpo y lo guarda en el almacén seguro del sistema.
   */
  @Public()
  @Post('login')
  @HttpCode(200)
  async login(
    @Body(new ZodValidationPipe(loginSchema)) dto: LoginDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<{ user: AuthUser; token?: string }> {
    const { token, user } = await this.auth.login(dto.email, dto.password, req.ip ?? null);
    if (req.headers['x-client'] === 'native') return { user, token };
    res.cookie(SESSION_COOKIE, token, { ...cookieOptions(), maxAge: EIGHT_HOURS_MS });
    return { user };
  }

  /** Pública a propósito: siempre debe poder limpiar la cookie. shortcut: no revoca el JWT (8 h); agregar lista de revocación si se necesita. */
  @Public()
  @Post('logout')
  @HttpCode(204)
  logout(@Res({ passthrough: true }) res: Response): void {
    res.clearCookie(SESSION_COOKIE, cookieOptions());
  }

  @Get('me')
  me(@Req() req: AuthenticatedRequest): { user: AuthUser } {
    return { user: toAuthUser(req.user) };
  }
}

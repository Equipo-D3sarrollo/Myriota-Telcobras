import { ForbiddenException, Inject, Injectable, Logger, UnauthorizedException } from '@nestjs/common';
import { JwtService } from './jwt.service';
import { PasswordHashingService } from './password-hashing.service';
import { UsersRepository, type Role } from './users.repository';

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  role: Role;
}

export interface LoginResult {
  token: string;
  user: AuthUser;
}

export function toAuthUser(u: AuthUser): AuthUser {
  return { id: u.id, email: u.email, name: u.name, role: u.role };
}

/**
 * Orden de decisión (igual que Aquora): contraseña mala → 401 genérico siempre, exista o no el
 * correo; solo con contraseña buena se revela que la cuenta está desactivada (403). Invertirlo
 * permitiría enumerar correos.
 */
@Injectable()
export class AuthService {
  private readonly logger = new Logger('Auth');
  private dummy: { passwordHash: string; pepperVersion: number } | null = null;

  constructor(
    @Inject(UsersRepository) private readonly users: UsersRepository,
    @Inject(PasswordHashingService) private readonly hashing: PasswordHashingService,
    @Inject(JwtService) private readonly jwt: JwtService,
  ) {}

  async login(email: string, password: string, ip: string | null): Promise<LoginResult> {
    const user = await this.users.findByEmail(email);
    // Con correo inexistente se verifica contra un hash falso para que el tiempo de respuesta
    // no delate si la cuenta existe.
    this.dummy ??= await this.hashing.hashPassword('myriota-dummy');
    const target = user ?? this.dummy;
    const ok = await this.hashing.verifyPassword(password, target.passwordHash, target.pepperVersion);

    if (!user || !ok) {
      this.logger.warn(`login denegado email=${email} ip=${ip ?? '?'}`);
      throw new UnauthorizedException('Credenciales inválidas');
    }
    if (!user.isActive) {
      this.logger.warn(`login denegado (cuenta inactiva) user=${user.id} ip=${ip ?? '?'}`);
      throw new ForbiddenException('Tu cuenta está desactivada.');
    }
    this.logger.log(`login permitido user=${user.id} ip=${ip ?? '?'}`);
    return { token: this.jwt.sign({ sub: user.id }), user: toAuthUser(user) };
  }
}

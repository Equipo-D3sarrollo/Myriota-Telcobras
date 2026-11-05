import { Injectable, UnauthorizedException } from '@nestjs/common';
import jwt from 'jsonwebtoken';

export interface JwtPayload {
  sub: string;
}

/** Firma y verifica JWT con jsonwebtoken directo, sin passport. El payload solo lleva el id: rol y datos se leen del repositorio en cada petición. */
@Injectable()
export class JwtService {
  private get secret(): string {
    const secret = process.env.JWT_SECRET;
    if (!secret) throw new Error('Falta JWT_SECRET en el .env de la raíz.');
    return secret;
  }

  sign(payload: JwtPayload): string {
    return jwt.sign(payload, this.secret, {
      expiresIn: (process.env.JWT_EXPIRES_IN ?? '8h') as jwt.SignOptions['expiresIn'],
    });
  }

  verify(token: string): JwtPayload {
    try {
      return jwt.verify(token, this.secret) as JwtPayload;
    } catch {
      throw new UnauthorizedException('Sesión inválida o vencida');
    }
  }
}

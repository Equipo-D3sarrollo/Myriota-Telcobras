import { Injectable, UnauthorizedException } from '@nestjs/common';
import jwt from 'jsonwebtoken';

/** Algoritmo fijo: un token con otro "alg" (p. ej. "none") se rechaza. */
const ALGORITMO = 'HS256';

export interface JwtPayload {
  sub: string;
}

/** Firma y verifica JWT con jsonwebtoken directo, sin passport. El payload solo lleva el id: rol y datos se leen del repositorio en cada petición. */
@Injectable()
export class JwtService {
  private get secret(): string {
    const secret = process.env.JWT_SECRET;
    if (!secret) throw new Error('Falta JWT_SECRET en el .env de la raíz.');
    // Un secreto corto o el de ejemplo permite falsificar sesiones por fuerza bruta.
    if (process.env.NODE_ENV === 'production' && (secret.length < 32 || secret.startsWith('cambia-esto'))) {
      throw new Error('JWT_SECRET débil: usa al menos 32 caracteres aleatorios.');
    }
    return secret;
  }

  sign(payload: JwtPayload): string {
    return jwt.sign(payload, this.secret, {
      algorithm: ALGORITMO,
      expiresIn: (process.env.JWT_EXPIRES_IN ?? '8h') as jwt.SignOptions['expiresIn'],
    });
  }

  verify(token: string): JwtPayload {
    try {
      return jwt.verify(token, this.secret, { algorithms: [ALGORITMO] }) as JwtPayload;
    } catch {
      throw new UnauthorizedException('Sesión inválida o vencida');
    }
  }
}

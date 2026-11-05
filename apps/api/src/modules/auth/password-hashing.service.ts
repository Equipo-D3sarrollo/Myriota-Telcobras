import { Injectable } from '@nestjs/common';
import * as argon2 from 'argon2';
import { createHmac } from 'node:crypto';

const PEPPER_BYTES = 64;

/** Argon2id + pepper versionado (HMAC-SHA256), mismo esquema que Aquora. */
@Injectable()
export class PasswordHashingService {
  async hashPassword(plain: string): Promise<{ passwordHash: string; pepperVersion: number }> {
    const pepperVersion = this.currentVersion();
    const passwordHash = await argon2.hash(this.applyPepper(plain, pepperVersion), {
      type: argon2.argon2id,
      memoryCost: 19_456,
      timeCost: 2,
      parallelism: 1,
      hashLength: 32,
    });
    return { passwordHash, pepperVersion };
  }

  verifyPassword(plain: string, storedHash: string, pepperVersion: number): Promise<boolean> {
    return argon2.verify(storedHash, this.applyPepper(plain, pepperVersion));
  }

  private applyPepper(plain: string, version: number): Buffer {
    return createHmac('sha256', this.pepper(version)).update(plain, 'utf8').digest();
  }

  private currentVersion(): number {
    const raw = process.env.PASSWORD_PEPPER_CURRENT_VERSION;
    const version = Number(raw);
    if (!raw || !Number.isInteger(version) || version < 1) {
      throw new Error('PASSWORD_PEPPER_CURRENT_VERSION debe ser un entero positivo.');
    }
    return version;
  }

  private pepper(version: number): Buffer {
    const key = `PASSWORD_PEPPER_V${version}_BASE64`;
    const raw = process.env[key];
    if (!raw) throw new Error(`${key} no está definido.`);
    const pepper = Buffer.from(raw, 'base64');
    if (pepper.length !== PEPPER_BYTES) throw new Error(`${key} debe decodificar exactamente ${PEPPER_BYTES} bytes.`);
    return pepper;
  }
}

import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { JwtAuthGuard } from './jwt-auth.guard';
import { JwtService } from './jwt.service';
import { PasswordHashingService } from './password-hashing.service';
import { UsersRepository } from './users.repository';
import { UsuariosController } from './usuarios.controller';

@Module({
  controllers: [AuthController, UsuariosController],
  providers: [
    AuthService,
    JwtService,
    PasswordHashingService,
    UsersRepository,
    // Todo es privado salvo lo marcado con @Public().
    { provide: APP_GUARD, useClass: JwtAuthGuard },
  ],
})
export class AuthModule {}

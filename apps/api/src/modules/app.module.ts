import { Module } from '@nestjs/common';
import { AuthModule } from './auth/auth.module';
import { LecturasModule } from './lecturas/lecturas.module';

@Module({ imports: [AuthModule, LecturasModule] })
export class AppModule {}

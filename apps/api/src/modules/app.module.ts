import { Module } from '@nestjs/common';
import { AuthModule } from './auth/auth.module';
import { LecturasModule } from './lecturas/lecturas.module';
import { PasadasModule } from './pasadas/pasadas.module';

@Module({ imports: [AuthModule, LecturasModule, PasadasModule] })
export class AppModule {}

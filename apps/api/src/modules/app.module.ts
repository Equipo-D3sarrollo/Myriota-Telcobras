import { Module } from '@nestjs/common';
import { AuthModule } from './auth/auth.module';
import { LecturasModule } from './lecturas/lecturas.module';
import { PasadasModule } from './pasadas/pasadas.module';
import { TicketsModule } from './tickets/tickets.module';

@Module({ imports: [AuthModule, LecturasModule, PasadasModule, TicketsModule] })
export class AppModule {}

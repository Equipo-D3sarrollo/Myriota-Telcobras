import { Module } from '@nestjs/common';
import { PasadasController } from './pasadas.controller';
import { PasadasService } from './pasadas.service';

@Module({ controllers: [PasadasController], providers: [PasadasService] })
export class PasadasModule {}

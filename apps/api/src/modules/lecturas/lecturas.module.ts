import { Module } from '@nestjs/common';
import { LecturasController } from './lecturas.controller';
import { LecturasRepository } from './lecturas.repository';

@Module({ controllers: [LecturasController], providers: [LecturasRepository] })
export class LecturasModule {}

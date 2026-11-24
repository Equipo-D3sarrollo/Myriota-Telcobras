import { Module } from '@nestjs/common';
import { TicketsController } from './tickets.controller';
import { TicketsRepository } from './tickets.repository';

@Module({ controllers: [TicketsController], providers: [TicketsRepository] })
export class TicketsModule {}

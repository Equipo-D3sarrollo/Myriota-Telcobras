import { Controller, Get, Inject, NotFoundException, Param, Query } from '@nestjs/common';
import { z } from 'zod';
import { ZodValidationPipe } from '../../infrastructure/zod-validation.pipe';
import { LecturasRepository, type DispositivoDto, type LecturaDto } from './lecturas.repository';

const idSchema = z.string().regex(/^[0-9a-f]{10}$/i, 'TerminalId inválido').transform((s) => s.toLowerCase());
const limiteSchema = z.coerce.number().int().min(1).max(500).default(100);

// Todo es privado por el guard global. shortcut: cualquier usuario con sesión ve todos los
// dispositivos; falta el alcance por dispositivo u organización (S-07).
@Controller('dispositivos')
export class LecturasController {
  constructor(@Inject(LecturasRepository) private readonly repo: LecturasRepository) {}

  @Get()
  dispositivos(): Promise<DispositivoDto[]> {
    return this.repo.dispositivos();
  }

  @Get(':id/lecturas')
  async lecturas(
    @Param('id', new ZodValidationPipe(idSchema)) id: string,
    @Query('limite', new ZodValidationPipe(limiteSchema)) limite: number,
  ): Promise<LecturaDto[]> {
    const filas = await this.repo.lecturas(id, limite);
    if (filas.length === 0) throw new NotFoundException('Dispositivo sin lecturas');
    return filas;
  }
}

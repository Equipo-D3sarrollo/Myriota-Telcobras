import { BadRequestException, Controller, Get, Header, Inject, NotFoundException, Param, Query, Req, Res } from '@nestjs/common';
import type { Response } from 'express';
import { z } from 'zod';
import { ZodValidationPipe } from '../../infrastructure/zod-validation.pipe';
import type { AuthenticatedRequest } from '../auth/jwt-auth.guard';
import { puedeVer } from '../auth/roles.decorator';
import { LecturasRepository, type DispositivoDto, type LecturaDto } from './lecturas.repository';

const idSchema = z.string().regex(/^[0-9a-f]{10}$/i, 'TerminalId inválido').transform((s) => s.toLowerCase());
const limiteSchema = z.coerce.number().int().min(1).max(500).default(100);
const fechaSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Fecha con formato AAAA-MM-DD');
const DIA_MS = 86_400_000;
const MAX_DIAS = 366;

/** Día calendario en hora de Colombia (UTC−5, sin horario de verano). */
const inicioDelDia = (fecha: string) => new Date(`${fecha}T00:00:00-05:00`);

// CSV para Excel en español (Colombia): separador ";" y coma decimal. El BOM hace que Excel lea
// bien las tildes y el símbolo °. Las horas van en hora de Colombia, que Excel reconoce como fecha.
const CABECERA = 'Hora de medición (Colombia);Hora de llegada (Colombia);Temperatura (°C);Batería (mV);Latitud;Longitud';
const BOM = String.fromCharCode(0xfeff);
const horaCol = (iso: string) => new Date(Date.parse(iso) - 5 * 3_600_000).toISOString().replace('T', ' ').slice(0, 19);
const num = (n: number | null) => (n === null ? '' : String(n).replace('.', ','));
// Solo números y fechas: no hay texto libre que pueda inyectar fórmulas en Excel.
const filaCsv = (l: LecturaDto) =>
  [horaCol(l.horaDispositivo), horaCol(l.horaLlegada), num(l.temperaturaC), num(l.bateriaMv), num(l.latitud), num(l.longitud)].join(';');

// Todo es privado por el guard global. Los tres roles leen; el rol "usuario" solo sus dispositivos (S-07).
// Un dispositivo ajeno responde 404, igual que uno inexistente: no se revela que existe.
@Controller('dispositivos')
export class LecturasController {
  constructor(@Inject(LecturasRepository) private readonly repo: LecturasRepository) {}

  @Get()
  async dispositivos(@Req() req: AuthenticatedRequest): Promise<DispositivoDto[]> {
    return (await this.repo.dispositivos()).filter((d) => puedeVer(req.user, d.terminalId));
  }

  @Get(':id/lecturas')
  async lecturas(
    @Param('id', new ZodValidationPipe(idSchema)) id: string,
    @Query('limite', new ZodValidationPipe(limiteSchema)) limite: number,
    @Req() req: AuthenticatedRequest,
  ): Promise<LecturaDto[]> {
    const filas = puedeVer(req.user, id) ? await this.repo.lecturas(id, limite) : [];
    if (filas.length === 0) throw new NotFoundException('Dispositivo sin lecturas');
    return filas;
  }

  /** Informe CSV de un rango de días (ambos incluidos, hora de Colombia). */
  @Get(':id/informe')
  @Header('Content-Type', 'text/csv; charset=utf-8')
  async informe(
    @Param('id', new ZodValidationPipe(idSchema)) id: string,
    @Query('desde', new ZodValidationPipe(fechaSchema)) desde: string,
    @Query('hasta', new ZodValidationPipe(fechaSchema)) hasta: string,
    @Req() req: AuthenticatedRequest,
    @Res({ passthrough: true }) res: Response,
  ): Promise<string> {
    const ini = inicioDelDia(desde);
    const fin = new Date(inicioDelDia(hasta).getTime() + DIA_MS);
    if (Number.isNaN(ini.getTime()) || Number.isNaN(fin.getTime())) throw new BadRequestException('Fecha inválida');
    if (fin <= ini) throw new BadRequestException('"hasta" debe ser igual o posterior a "desde"');
    if (fin.getTime() - ini.getTime() > MAX_DIAS * DIA_MS) throw new BadRequestException(`Máximo ${MAX_DIAS} días por informe`);
    if (!puedeVer(req.user, id)) throw new NotFoundException('Dispositivo sin lecturas');

    const filas = await this.repo.rango(id, ini, fin);
    res.setHeader('Content-Disposition', `attachment; filename="informe_${id}_${desde}_${hasta}.csv"`);
    return BOM + [CABECERA,...filas.map(filaCsv)].join('\r\n') + '\r\n';
  }
}

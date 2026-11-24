import { Body, ConflictException, Controller, Get, Inject, Logger, NotFoundException, Param, Patch, Post, Req } from '@nestjs/common';
import { z } from 'zod';
import { ZodValidationPipe } from '../../infrastructure/zod-validation.pipe';
import type { AuthenticatedRequest } from '../auth/jwt-auth.guard';
import { puedeVer, Roles } from '../auth/roles.decorator';
import { TicketsRepository, type MensajeDto, type TicketDto } from './tickets.repository';

const texto = z.string().trim().min(1, 'Escribe un mensaje').max(2000);
const crearSchema = z
  .object({
    asunto: z.string().trim().min(3, 'El asunto es muy corto').max(120),
    mensaje: texto,
    terminalId: z.string().regex(/^[0-9a-f]{10}$/i).transform((s) => s.toLowerCase()).nullable().default(null),
  })
  .strict();
const responderSchema = z.object({ texto }).strict();
const estadoSchema = z.object({ estado: z.enum(['abierto', 'cerrado']) }).strict();
const idSchema = z.string().regex(/^\d{1,18}$/, 'Id inválido');

/**
 * Soporte: cualquier rol abre consultas y ve solo las suyas; admin (Telcobras y soporte) ve todas,
 * responde y las cierra. Un ticket ajeno responde 404, igual que uno inexistente.
 * shortcut: sin aviso por correo; agregar SMTP (centrodegestion@telcobras.com) en la fase 2.
 */
@Controller('tickets')
export class TicketsController {
  private readonly logger = new Logger('Tickets');

  constructor(@Inject(TicketsRepository) private readonly repo: TicketsRepository) {}

  @Get()
  listar(@Req() req: AuthenticatedRequest): Promise<TicketDto[]> {
    return this.repo.listar(req.user.role === 'admin' ? null : req.user.id);
  }

  @Post()
  async crear(
    @Body(new ZodValidationPipe(crearSchema)) dto: z.infer<typeof crearSchema>,
    @Req() req: AuthenticatedRequest,
  ): Promise<TicketDto> {
    // No se puede citar un dispositivo que no se ve.
    if (dto.terminalId && !puedeVer(req.user, dto.terminalId)) throw new NotFoundException('Dispositivo no encontrado');
    const id = await this.repo.crear(req.user.id, dto.asunto, dto.terminalId, dto.mensaje);
    this.logger.log(`ticket creado id=${id} por=${req.user.id}`);
    return (await this.repo.obtener(id))!;
  }

  @Get(':id')
  async detalle(
    @Param('id', new ZodValidationPipe(idSchema)) id: string,
    @Req() req: AuthenticatedRequest,
  ): Promise<{ ticket: TicketDto; mensajes: MensajeDto[] }> {
    const ticket = await this.propio(id, req);
    return { ticket, mensajes: await this.repo.mensajes(id) };
  }

  @Post(':id/mensajes')
  async responder(
    @Param('id', new ZodValidationPipe(idSchema)) id: string,
    @Body(new ZodValidationPipe(responderSchema)) dto: z.infer<typeof responderSchema>,
    @Req() req: AuthenticatedRequest,
  ): Promise<{ ticket: TicketDto; mensajes: MensajeDto[] }> {
    const ticket = await this.propio(id, req);
    if (ticket.estado === 'cerrado') throw new ConflictException('El ticket está cerrado. Abre uno nuevo si necesitas más ayuda.');
    // Responde soporte → queda esperando al usuario; responde el usuario → vuelve a soporte.
    await this.repo.responder(id, req.user.id, dto.texto, req.user.role === 'admin' ? 'respondido' : 'abierto');
    return this.detalle(id, req);
  }

  @Roles('admin')
  @Patch(':id')
  async cambiarEstado(
    @Param('id', new ZodValidationPipe(idSchema)) id: string,
    @Body(new ZodValidationPipe(estadoSchema)) dto: z.infer<typeof estadoSchema>,
    @Req() req: AuthenticatedRequest,
  ): Promise<TicketDto> {
    await this.propio(id, req);
    await this.repo.cambiarEstado(id, dto.estado);
    this.logger.log(`ticket id=${id} estado=${dto.estado} por=${req.user.id}`);
    return (await this.repo.obtener(id))!;
  }

  private async propio(id: string, req: AuthenticatedRequest): Promise<TicketDto> {
    const t = await this.repo.obtener(id);
    if (!t || (req.user.role !== 'admin' && t.autorId !== req.user.id)) throw new NotFoundException('Ticket no encontrado');
    return t;
  }
}

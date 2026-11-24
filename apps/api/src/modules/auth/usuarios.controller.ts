import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  Get,
  Inject,
  Logger,
  NotFoundException,
  Param,
  Patch,
  Post,
  Req,
} from '@nestjs/common';
import { z } from 'zod';
import { ZodValidationPipe } from '../../infrastructure/zod-validation.pipe';
import type { AuthenticatedRequest } from './jwt-auth.guard';
import { PasswordHashingService } from './password-hashing.service';
import { Roles } from './roles.decorator';
import { ROLES, UsersRepository, type Role, type UserRecord } from './users.repository';

const terminalId = z.string().regex(/^[0-9a-f]{10}$/i, 'TerminalId inválido').transform((s) => s.toLowerCase());
const base = {
  name: z.string().trim().min(1).max(120),
  role: z.enum(ROLES),
  dispositivos: z.array(terminalId).max(200),
  // 12 como mínimo: la cuenta la crea un admin y se la entrega a otra persona.
  password: z.string().min(12, 'La contraseña debe tener al menos 12 caracteres').max(200),
};
const crearSchema = z.object({ email: z.string().trim().toLowerCase().email().max(255), ...base }).strict();
const cambiarSchema = z.object({ ...base, isActive: z.boolean() }).partial().strict();
const idSchema = z.string().uuid('Id inválido');

/** Lo que la web ve de un usuario: nunca el hash. */
export interface UsuarioDto {
  id: string;
  email: string;
  name: string;
  role: Role;
  isActive: boolean;
  dispositivos: string[];
}
const aDto = (u: UserRecord): UsuarioDto => ({
  id: u.id,
  email: u.email,
  name: u.name,
  role: u.role,
  isActive: u.isActive,
  dispositivos: u.dispositivos,
});

/** Gestión de cuentas: solo admin. Cada cambio queda en el log de auditoría. */
@Roles('admin')
@Controller('usuarios')
export class UsuariosController {
  private readonly logger = new Logger('Usuarios');

  constructor(
    @Inject(UsersRepository) private readonly users: UsersRepository,
    @Inject(PasswordHashingService) private readonly hashing: PasswordHashingService,
  ) {}

  @Get()
  async listar(): Promise<UsuarioDto[]> {
    return (await this.users.list()).map(aDto);
  }

  @Post()
  async crear(
    @Body(new ZodValidationPipe(crearSchema)) dto: z.infer<typeof crearSchema>,
    @Req() req: AuthenticatedRequest,
  ): Promise<UsuarioDto> {
    const { password, ...resto } = dto;
    const creado = await this.users.create({
      ...resto,
      dispositivos: resto.role === 'usuario' ? resto.dispositivos : [],
      ...(await this.hashing.hashPassword(password)),
      isActive: true,
    });
    if (!creado) throw new ConflictException('Ya existe una cuenta con ese correo');
    this.logger.log(`usuario creado id=${creado.id} rol=${creado.role} por=${req.user.id}`);
    return aDto(creado);
  }

  @Patch(':id')
  async cambiar(
    @Param('id', new ZodValidationPipe(idSchema)) id: string,
    @Body(new ZodValidationPipe(cambiarSchema)) dto: z.infer<typeof cambiarSchema>,
    @Req() req: AuthenticatedRequest,
  ): Promise<UsuarioDto> {
    // Evita que el último admin se quede fuera por error.
    if (id === req.user.id && (dto.isActive === false || (dto.role && dto.role !== 'admin'))) {
      throw new BadRequestException('No puedes quitarte el rol de administrador ni desactivar tu propia cuenta');
    }
    const { password, ...resto } = dto;
    const cambiado = await this.users.update(id, {
      ...resto,
      ...(resto.role && resto.role !== 'usuario' ? { dispositivos: [] } : {}),
      ...(password ? await this.hashing.hashPassword(password) : {}),
    });
    if (!cambiado) throw new NotFoundException('Usuario no encontrado');
    this.logger.log(`usuario cambiado id=${id} campos=${Object.keys(dto).join(',')} por=${req.user.id}`);
    return aDto(cambiado);
  }
}

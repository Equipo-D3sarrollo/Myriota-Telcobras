import { Controller, Get, Inject } from '@nestjs/common';
import { PasadasService, type PasadaDto } from './pasadas.service';

// Privado por el guard global. null = no configurado o sin pasadas en los próximos 3 días.
@Controller('pasadas')
export class PasadasController {
  constructor(@Inject(PasadasService) private readonly servicio: PasadasService) {}

  @Get('proxima')
  proxima(): Promise<PasadaDto | null> {
    return this.servicio.proxima();
  }
}

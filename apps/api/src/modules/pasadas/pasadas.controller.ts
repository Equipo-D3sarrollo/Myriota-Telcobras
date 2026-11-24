import { Controller, Get, Inject } from '@nestjs/common';
import { PasadasService, type PasadaDto } from './pasadas.service';

// Privado por el guard global. Sin configurar o sin pasadas en los próximos 3 días: [] y null.
@Controller('pasadas')
export class PasadasController {
  constructor(@Inject(PasadasService) private readonly servicio: PasadasService) {}

  @Get()
  lista(): Promise<PasadaDto[]> {
    return this.servicio.proximas();
  }

  @Get('proxima')
  proxima(): Promise<PasadaDto | null> {
    return this.servicio.proxima();
  }
}

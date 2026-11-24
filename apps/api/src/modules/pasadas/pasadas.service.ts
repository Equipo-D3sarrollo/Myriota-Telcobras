import { BadGatewayException, Injectable, Logger } from '@nestjs/common';
import { z } from 'zod';

/** Ventana de satélite: dato de dominio para la web, no la respuesta cruda de Myriota. */
export interface PasadaDto {
  inicio: string; // ISO 8601
  fin: string; // ISO 8601
  elevacionGrados: number;
}

// Access Times v1 de Myriota: tiempos Unix en segundos.
const respuestaSchema = z.array(z.object({ Start: z.number(), End: z.number(), Elevation: z.number() }));

const BASE = 'https://api.myriota.com/v1';
const VENTANA_S = 3 * 86400; // service2 con SDK 2 exige time_from y time_to
const CACHE_MS = 15 * 60_000;

// shortcut: un solo sitio (coordenadas del .env) y caché en memoria; con varios colegios, las coordenadas
// pasan a la tabla de sitios y la caché a la base.
@Injectable()
export class PasadasService {
  private readonly log = new Logger(PasadasService.name);
  private cache: { hasta: number; pasadas: PasadaDto[] } | null = null;

  /** La próxima pasada, o null si no está configurado o no hay ninguna en la ventana. */
  async proxima(ahora = Date.now()): Promise<PasadaDto | null> {
    return (await this.proximas(ahora))[0] ?? null;
  }

  /** Las pasadas que no han terminado, en orden. Vacío si no está configurado. */
  async proximas(ahora = Date.now()): Promise<PasadaDto[]> {
    const pasadas = await this.pasadas(ahora);
    return pasadas?.filter((p) => Date.parse(p.fin) > ahora) ?? [];
  }

  private async pasadas(ahora: number): Promise<PasadaDto[] | null> {
    const { MYRIOTA_API_TOKEN: token, SITE_LATITUDE: lat, SITE_LONGITUDE: lon } = process.env;
    if (!token || !lat || !lon) return null;
    if (this.cache && this.cache.hasta > ahora) return this.cache.pasadas;

    const desde = Math.floor(ahora / 1000);
    const url =
      `${BASE}/access-times?` +
      new URLSearchParams({
        latitude: lat,
        longitude: lon,
        service: 'service2',
        direction: 'uplink',
        sdk: '2',
        limit: '20',
        time_from: String(desde),
        time_to: String(desde + VENTANA_S),
      });
    let res: Response;
    try {
      res = await fetch(url, { headers: { Authorization: token }, signal: AbortSignal.timeout(10_000) });
    } catch {
      this.log.error('Myriota Access Times: sin respuesta');
      throw new BadGatewayException('No se pudo consultar las pasadas de satélite');
    }
    if (!res.ok) {
      this.log.error(`Myriota Access Times respondió ${res.status}`);
      throw new BadGatewayException('No se pudo consultar las pasadas de satélite');
    }
    const datos = respuestaSchema.safeParse(await res.json());
    if (!datos.success) {
      this.log.error('Myriota Access Times: respuesta con forma inesperada');
      throw new BadGatewayException('No se pudo consultar las pasadas de satélite');
    }
    const pasadas = datos.data
      .map((p) => ({
        inicio: new Date(p.Start * 1000).toISOString(),
        fin: new Date(p.End * 1000).toISOString(),
        elevacionGrados: p.Elevation,
      }))
      .sort((a, b) => a.inicio.localeCompare(b.inicio));
    this.cache = { hasta: ahora + CACHE_MS, pasadas };
    return pasadas;
  }
}

import { Injectable, OnModuleDestroy } from '@nestjs/common';
import { nuevoPool } from '../../infrastructure/db';

/** Lo único que la web recibe: datos de dominio, nunca el mensaje crudo (regla 4). */
export interface LecturaDto {
  horaDispositivo: string; // ISO 8601, hora de la medición en el equipo
  horaLlegada: string; // ISO 8601, cuando llegó a nuestro servidor
  temperaturaC: number;
  bateriaMv: number | null;
  latitud: number | null;
  longitud: number | null;
}
export interface DispositivoDto {
  terminalId: string;
  ultima: LecturaDto;
}

interface Fila {
  terminal_id: string;
  hora_dispositivo: Date;
  hora_llegada: Date;
  temperatura_c: number;
  bateria_mv: number | null;
  latitud: number | null;
  longitud: number | null;
}

const aDto = (f: Fila): LecturaDto => ({
  horaDispositivo: f.hora_dispositivo.toISOString(),
  horaLlegada: f.hora_llegada.toISOString(),
  temperaturaC: f.temperatura_c,
  bateriaMv: f.bateria_mv,
  latitud: f.latitud,
  longitud: f.longitud,
});

const COLUMNAS = 'terminal_id, hora_dispositivo, hora_llegada, temperatura_c, bateria_mv, latitud, longitud';

@Injectable()
export class LecturasRepository implements OnModuleDestroy {
  private readonly pool = nuevoPool(5);

  async dispositivos(): Promise<DispositivoDto[]> {
    const { rows } = await this.pool.query<Fila>(
      `SELECT DISTINCT ON (terminal_id) ${COLUMNAS} FROM lecturas
       ORDER BY terminal_id, hora_dispositivo DESC`,
    );
    return rows.map((f) => ({ terminalId: f.terminal_id, ultima: aDto(f) }));
  }

  async lecturas(terminalId: string, limite: number): Promise<LecturaDto[]> {
    const { rows } = await this.pool.query<Fila>(
      `SELECT ${COLUMNAS} FROM lecturas WHERE terminal_id = $1
       ORDER BY hora_dispositivo DESC LIMIT $2`,
      [terminalId, limite],
    );
    return rows.map(aDto);
  }

  /** Lecturas entre dos instantes, de la más vieja a la más nueva (informe). */
  async rango(terminalId: string, desde: Date, hasta: Date): Promise<LecturaDto[]> {
    const { rows } = await this.pool.query<Fila>(
      `SELECT ${COLUMNAS} FROM lecturas WHERE terminal_id = $1 AND hora_dispositivo >= $2 AND hora_dispositivo < $3
       ORDER BY hora_dispositivo`,
      [terminalId, desde, hasta],
    );
    return rows.map(aDto);
  }

  onModuleDestroy() {
    return this.pool.end();
  }
}

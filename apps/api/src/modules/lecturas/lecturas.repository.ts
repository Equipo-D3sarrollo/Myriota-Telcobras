import { Injectable, OnModuleDestroy } from '@nestjs/common';
import { Pool } from 'pg';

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
  // shortcut: el mismo usuario de BD que el worker; crear un usuario de solo lectura (S-10) antes de publicar.
  private readonly pool = new Pool({
    host: '127.0.0.1',
    port: 5432,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    max: 5,
  });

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

  onModuleDestroy() {
    return this.pool.end();
  }
}

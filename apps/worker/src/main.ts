import { config } from 'dotenv';
import { resolve } from 'node:path';
import { readdirSync, readFileSync } from 'node:fs';
import { Pool } from 'pg';
import { procesarCuerpo } from './procesar';

config({ path: resolve(__dirname, '..', '..', '..', '.env'), quiet: true });

function requerido(nombre: string): string {
  const v = process.env[nombre];
  if (!v) throw new Error(`Falta la variable ${nombre} en .env`);
  return v;
}

const pool = new Pool({
  host: process.env.DB_HOST ?? '127.0.0.1',
  port: 5432,
  user: requerido('DB_USER'),
  password: requerido('DB_PASSWORD'),
  database: requerido('DB_NAME'),
  max: 3,
});

/** Procesa hasta 50 mensajes pendientes en una transacción. Devuelve cuántos tomó. */
async function procesarPendientes(): Promise<number> {
  const c = await pool.connect();
  try {
    await c.query('BEGIN');
    const { rows } = await c.query<{ id: string; cuerpo: string }>(
      `SELECT id, cuerpo FROM bandeja_entrada WHERE NOT procesado
       ORDER BY id LIMIT 50 FOR UPDATE SKIP LOCKED`,
    );
    for (const fila of rows) {
      const { lecturas, lecturasInversor, rechazos } = procesarCuerpo(fila.cuerpo);
      for (const l of lecturas) {
        await c.query(
          `INSERT INTO lecturas (terminal_id, hora_dispositivo, valor_hex, secuencia, temperatura_c,
                                 bateria_mv, latitud, longitud, bandeja_id)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) ON CONFLICT DO NOTHING`,
          [l.terminalId, l.horaDispositivo, l.valorHex, l.secuencia, l.temperaturaC,
           l.bateriaMv, l.latitud, l.longitud, fila.id],
        );
      }
      for (const l of lecturasInversor) {
        const a = l.alarmas;
        await c.query(
          `INSERT INTO lecturas_inversor (terminal_id, hora_dispositivo, valor_hex, secuencia, energia_fv_wh,
             contador_reiniciado, muestras_perdidas, potencia_fv_w, potencia_carga_w, voltaje_bateria_v,
             voltaje_salida_v, soc_pct, modo_alimentacion, estado_bateria, alarma_falla_inversor,
             alarma_sobretemperatura, alarma_sobrecarga, alarma_corto_salida, alarma_bateria_baja,
             alarma_falla_fv, alarma_otra, bandeja_id)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22)
           ON CONFLICT DO NOTHING`,
          [l.terminalId, l.horaDispositivo, l.valorHex, l.secuencia, l.energiaFvWh, l.contadorReiniciado,
           l.muestrasPerdidas, l.potenciaFvW, l.potenciaCargaW, l.voltajeBateriaV, l.voltajeSalidaV, l.socPct,
           l.modoAlimentacion, l.estadoBateria, a?.fallaInversor ?? null, a?.sobretemperatura ?? null,
           a?.sobrecarga ?? null, a?.cortoSalida ?? null, a?.bateriaBaja ?? null, a?.fallaFv ?? null,
           a?.otra ?? null, fila.id],
        );
      }
      for (const r of rechazos) {
        await c.query(
          `INSERT INTO dead_letter (bandeja_id, terminal_id, valor_hex, motivo, detalle)
           VALUES ($1,$2,$3,$4,$5)`,
          [fila.id, r.terminalId, r.valorHex, r.motivo, r.detalle],
        );
        console.warn(`worker: rechazado (${r.motivo}) bandeja ${fila.id}`);
      }
      await c.query('UPDATE bandeja_entrada SET procesado = true WHERE id = $1', [fila.id]);
    }
    await c.query('COMMIT');
    return rows.length;
  } catch (e) {
    await c.query('ROLLBACK');
    throw e; // la fila queda pendiente y se reintenta en el siguiente ciclo
  } finally {
    c.release();
  }
}

async function main() {
  // En producción las tablas las crea el contenedor "migrar" y este usuario no tiene permiso de DDL (S-10).
  if (process.env.DB_MIGRAR !== 'no') {
    const dir = resolve(__dirname, '..', 'db');
    for (const f of readdirSync(dir).filter((n) => n.endsWith('.sql')).sort()) {
      await pool.query(readFileSync(resolve(dir, f), 'utf8'));
    }
  }
  console.log('worker listo');
  // shortcut: sondeo cada 5 s en lugar de pg-boss (ADR 002), basta con 4 mensajes/día; cambiar si el volumen crece.
  for (;;) {
    try {
      while ((await procesarPendientes()) > 0) { /* vaciar la cola */ }
    } catch (e) {
      console.error('worker: fallo en el ciclo', e);
    }
    await new Promise((r) => setTimeout(r, 5000));
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});

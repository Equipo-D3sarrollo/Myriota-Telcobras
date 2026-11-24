import { config } from 'dotenv';
import { resolve } from 'node:path';
import { readFileSync } from 'node:fs';
import { Pool } from 'pg';
import { crearServidor } from './server';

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
  max: 5,
});

async function main() {
  // shortcut: migración simple al arrancar, pasar a una herramienta de migraciones cuando haya más de una tabla.
  // En producción las tablas las crea el contenedor "migrar" y este usuario no tiene permiso de DDL (S-10).
  if (process.env.DB_MIGRAR !== 'no') {
    await pool.query(readFileSync(resolve(__dirname, '..', 'db', '001_bandeja.sql'), 'utf8'));
  }

  const servidor = crearServidor(requerido('INGEST_SECRET'), async (m) => {
    const r = await pool.query(
      `INSERT INTO bandeja_entrada (huella, cuerpo, cabeceras)
       VALUES ($1, $2, $3) ON CONFLICT (huella) DO NOTHING`,
      [m.huella, m.cuerpo, JSON.stringify(m.cabeceras)],
    );
    return r.rowCount === 1;
  });
  const puerto = Number(process.env.INGEST_PORT ?? 4100);
  servidor.listen(puerto, () => console.log(`ingest escuchando en :${puerto}`));
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});

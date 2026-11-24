import { Pool } from 'pg';

/** Pool hacia la base local. shortcut: mismo usuario de BD que el worker; crear uno de mínimo privilegio (S-10) antes de publicar. */
export const nuevoPool = (max: number) =>
  new Pool({
    host: process.env.DB_HOST ?? '127.0.0.1',
    port: 5432,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    max,
  });

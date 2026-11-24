import { Pool } from 'pg';

/** Pool hacia la base. En desarrollo usa el usuario dueño; en producción, myriota_api, de mínimo privilegio (S-10, db/permisos.sql). */
export const nuevoPool = (max: number) =>
  new Pool({
    host: process.env.DB_HOST ?? '127.0.0.1',
    port: 5432,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    max,
  });

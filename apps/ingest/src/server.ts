import { createServer, type IncomingMessage, type Server } from 'node:http';
import { createHash, timingSafeEqual } from 'node:crypto';

export const MAX_BODY_BYTES = 4096; // S-14: 3.000 hex de UltraLite + JSON.
export const HEADER_SECRETO = 'x-api-key';

export interface MensajeCrudo {
  huella: string; // sha256 del cuerpo: clave de idempotencia (ADR 002, punto 4)
  cuerpo: string;
  cabeceras: Record<string, string>;
}

/** Devuelve true si guardó, false si ya existía. Debe lanzar si falla la base. */
export type Guardar = (m: MensajeCrudo) => Promise<boolean>;

function secretoValido(recibido: string | undefined, esperado: string): boolean {
  if (!recibido) return false;
  const a = createHash('sha256').update(recibido).digest();
  const b = createHash('sha256').update(esperado).digest();
  return timingSafeEqual(a, b);
}

async function leerCuerpo(req: IncomingMessage): Promise<string | null> {
  const partes: Buffer[] = [];
  let total = 0;
  for await (const parte of req) {
    total += (parte as Buffer).length;
    if (total > MAX_BODY_BYTES) return null;
    partes.push(parte as Buffer);
  }
  return Buffer.concat(partes).toString('utf8');
}

export function crearServidor(secreto: string, guardar: Guardar, log = console): Server {
  return createServer(async (req, res) => {
    const fin = (codigo: number) => res.writeHead(codigo).end();
    try {
      if (req.method === 'GET' && req.url === '/health') return fin(200);
      if (req.method !== 'POST' || req.url !== '/ingest') return fin(404);

      // Se verifica el origen antes de leer el cuerpo (P0-OPCUA-001).
      if (!secretoValido(req.headers[HEADER_SECRETO] as string | undefined, secreto)) {
        log.warn('ingest: origen rechazado');
        return fin(401);
      }
      const cuerpo = await leerCuerpo(req);
      if (cuerpo === null) return fin(413);
      if (cuerpo.length === 0) return fin(400);

      const cabeceras: Record<string, string> = {};
      for (const [k, v] of Object.entries(req.headers)) {
        if (k !== HEADER_SECRETO && k !== 'authorization' && typeof v === 'string') cabeceras[k] = v;
      }
      const huella = createHash('sha256').update(cuerpo).digest('hex');
      await guardar({ huella, cuerpo, cabeceras });
      return fin(200); // nuevo o repetido: ambos son éxito
    } catch (err) {
      log.error('ingest: fallo al guardar', err);
      return fin(500); // error para que Myriota pueda reintentar
    }
  });
}

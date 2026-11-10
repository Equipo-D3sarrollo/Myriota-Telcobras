// Configura el Destination HTTP en la API de Myriota. Uso: node scripts/myriota-destination.mjs <cabecera|asociar|probar|ver>
// Lee del .env: MYRIOTA_API_TOKEN, MYRIOTA_DESTINATION_ID, MYRIOTA_MODULE_ID, INGEST_SECRET. Nunca imprime secretos.
import { config } from 'dotenv';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

config({ path: resolve(dirname(fileURLToPath(import.meta.url)), '..', '.env'), quiet: true });

const BASE = 'https://api.myriota.com/v1';
const env = (n) => {
  const v = process.env[n];
  if (!v) { console.error(`Falta ${n} en .env`); process.exit(1); }
  return v;
};
const token = env('MYRIOTA_API_TOKEN');
const destino = env('MYRIOTA_DESTINATION_ID');

async function llamar(metodo, ruta, cuerpo) {
  const r = await fetch(BASE + ruta, {
    method: metodo,
    headers: { Authorization: token, 'Content-Type': 'application/json' },
    body: cuerpo ? JSON.stringify(cuerpo) : undefined,
  });
  console.log(`${metodo} ${ruta} -> ${r.status}`);
  console.log(await r.text());
}

const acciones = {
  // Myriota agrega esta cabecera a cada POST; apps/ingest la exige (S-04).
  cabecera: () => llamar('PUT', `/destinations/${destino}/headers`, { 'X-Api-Key': env('INGEST_SECRET') }),
  asociar: () => llamar('POST', `/destinations/${destino}/modules`, { Items: [{ Id: env('MYRIOTA_MODULE_ID') }] }),
  // Mensaje real del tracker (40 caracteres hex), llega como del módulo 0000000000.
  probar: () => llamar('POST', '/destinations/message', { Message: '0735eee16a847f0402531f63d2ba09cccccccccc', DestinationId: destino }),
  ver: () => llamar('GET', `/destinations/${destino}`),
};

const accion = acciones[process.argv[2]];
if (!accion) { console.error('Acciones: ' + Object.keys(acciones).join(' | ')); process.exit(1); }
await accion();

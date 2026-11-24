// Simulador de Myriota para desarrollo: manda a la ingesta LOCAL mensajes falsos con el mismo formato
// del Destination HTTP, así se prueba todo el camino (ingest → worker → lecturas → API → web) sin
// satélite ni datos reales. Uso (con npm run dev corriendo):
//   npm run simular                    un mensaje por dispositivo cada 10 s
//   npm run simular -- --historia 48   antes, llena 48 h hacia atrás (una lectura cada 15 min)
//   npm run simular -- --cada 60       un mensaje cada 60 s
// Como Myriota, a veces repite un mensaje, manda uno tardío (1 a 5 h, como UltraLite) o uno inválido
// (va al dead letter). Solo envía a localhost: nunca a producción.
import { config } from 'dotenv';
import { randomUUID } from 'node:crypto';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import contratos from '@myriota/contracts'; // paquete CommonJS: sin import con nombre

const { decodificarTracker } = contratos;

config({ path: resolve(dirname(fileURLToPath(import.meta.url)), '..', '.env'), quiet: true });

const arg = (nombre, defecto) => {
  const i = process.argv.indexOf(`--${nombre}`);
  return i > 0 ? Number(process.argv[i + 1]) : defecto;
};
const CADA_S = arg('cada', 10);
const HISTORIA_H = arg('historia', 0);
const URL_INGESTA = `http://localhost:${process.env.INGEST_PORT ?? 4100}/ingest`;
const SECRETO = process.env.INGEST_SECRET;
if (!SECRETO) {
  console.error('Falta INGEST_SECRET en .env');
  process.exit(1);
}
if (!['localhost', '127.0.0.1'].includes(new URL(URL_INGESTA).hostname)) {
  console.error('El simulador solo envía a la ingesta local.');
  process.exit(1);
}

// IDs "aaaaaa…": hexadecimales como los reales (la API exige 10 hex) y fáciles de reconocer como falsos.
const dispositivos = [
  { id: 'aaaaaa0001', lat: 3.4516, lon: -76.532, temp: 26, bateria: 3600 }, // Cali
  { id: 'aaaaaa0002', lat: 4.711, lon: -74.0721, temp: 15, bateria: 3400 }, // Bogotá
  { id: 'aaaaaa0003', lat: -4.2153, lon: -69.9406, temp: 30, bateria: 3200 }, // Leticia
].map((d) => ({ ...d, seq: 0 }));

/** Mensaje "tracker" de 20 B, el mismo formato que decodifica packages/contracts/src/tracker.ts. */
function codificar(seq, epoch, lat, lon, tempC, bateriaMv) {
  const b = Buffer.alloc(20, 0xcc);
  b.writeUInt8(seq & 0xff, 0);
  b.writeUInt32LE(epoch, 1);
  b.writeInt32LE(Math.round(lat * 1e7), 5);
  b.writeInt32LE(Math.round(lon * 1e7), 9);
  b.writeInt16LE(Math.round(tempC * 100), 13);
  b.writeInt16LE(bateriaMv, 15);
  return b.toString('hex');
}

/** Cuerpo igual al real (docs/referencia/myriota-api.md): Data es JSON dentro de JSON. */
const cuerpo = (terminalId, epoch, valor) =>
  JSON.stringify({
    EndpointRef: 'simulador',
    Timestamp: Math.floor(Date.now() / 1000),
    Data: JSON.stringify({ Packets: [{ Timestamp: epoch, TerminalId: terminalId, Value: valor }] }),
    Id: randomUUID(),
  });

async function enviar(texto) {
  const r = await fetch(URL_INGESTA, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-api-key': SECRETO },
    body: texto,
  });
  if (!r.ok) throw new Error(`la ingesta respondió ${r.status}`);
}

/** Una lectura nueva del dispositivo a la hora dada; la temperatura y la batería cambian poco a poco. */
function medir(d, epoch) {
  d.temp = Math.min(40, Math.max(5, d.temp + (Math.random() - 0.5) * 0.8));
  d.bateria = Math.max(2800, d.bateria - (Math.random() < 0.1 ? 1 : 0));
  d.seq = (d.seq + 1) & 0xff;
  const valor = codificar(d.seq, epoch, d.lat, d.lon, d.temp, d.bateria);
  // Autocomprobación: lo que se manda debe pasar el decodificador real.
  if (!decodificarTracker(valor, { ahora: new Date(Date.now() + 60_000) }).ok) {
    throw new Error(`el simulador generó un mensaje inválido: ${valor}`);
  }
  return valor;
}

async function historia() {
  const ahora = Math.floor(Date.now() / 1000);
  let n = 0;
  for (let t = ahora - HISTORIA_H * 3600; t < ahora; t += 15 * 60) {
    for (const d of dispositivos) {
      await enviar(cuerpo(d.id, t, medir(d, t)));
      n++;
    }
  }
  console.log(`historia: ${n} mensajes de las últimas ${HISTORIA_H} h`);
}

async function ciclo() {
  for (const d of dispositivos) {
    const azar = Math.random();
    const ahora = Math.floor(Date.now() / 1000);
    if (azar < 0.03) {
      // Inválido: temperatura fuera de rango, el worker lo manda al dead letter.
      await enviar(cuerpo(d.id, ahora, codificar(d.seq, ahora, d.lat, d.lon, 120, d.bateria)));
      console.log(`${d.id}: inválido (al dead letter)`);
      continue;
    }
    const tardio = azar < 0.13;
    const epoch = tardio ? ahora - Math.floor(3600 + Math.random() * 4 * 3600) : ahora;
    const valor = medir(d, epoch);
    await enviar(cuerpo(d.id, epoch, valor));
    if (azar > 0.95) await enviar(cuerpo(d.id, epoch, valor)); // repetido: debe guardarse una vez
    console.log(
      `${d.id}: ${d.temp.toFixed(2)} °C, ${d.bateria} mV` +
        (tardio ? `, tardío ${((ahora - epoch) / 3600).toFixed(1)} h` : '') +
        (azar > 0.95 ? ', repetido' : ''),
    );
  }
}

try {
  if (HISTORIA_H > 0) await historia();
  console.log(`simulando ${dispositivos.length} dispositivos cada ${CADA_S} s hacia ${URL_INGESTA} (Ctrl + C para parar)`);
  for (;;) {
    await ciclo();
    await new Promise((r) => setTimeout(r, CADA_S * 1000));
  }
} catch (e) {
  console.error(`simulador: ${e.message}. ¿Está corriendo npm run dev?`);
  process.exit(1);
}

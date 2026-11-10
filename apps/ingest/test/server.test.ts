import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import { crearServidor, MAX_BODY_BYTES, type MensajeCrudo } from '../src/server';

const callar = { warn() {}, error() {}, log() {} } as unknown as Console;

async function conServidor(
  guardar: (m: MensajeCrudo) => Promise<boolean>,
  prueba: (url: string) => Promise<void>,
) {
  const s = crearServidor('secreto-de-prueba', guardar, callar);
  await new Promise<void>((r) => s.listen(0, '127.0.0.1', r));
  try {
    await prueba(`http://127.0.0.1:${(s.address() as AddressInfo).port}`);
  } finally {
    s.close();
  }
}

const post = (url: string, cuerpo: string, clave?: string) =>
  fetch(`${url}/ingest`, { method: 'POST', body: cuerpo, headers: clave ? { 'x-api-key': clave } : {} });

test('sin secreto o con secreto malo: 401 y no guarda', async () => {
  const guardados: MensajeCrudo[] = [];
  await conServidor(async (m) => (guardados.push(m), true), async (url) => {
    assert.equal((await post(url, '{}')).status, 401);
    assert.equal((await post(url, '{}', 'otro')).status, 401);
  });
  assert.equal(guardados.length, 0);
});

test('con secreto: guarda cuerpo crudo y responde 200', async () => {
  const guardados: MensajeCrudo[] = [];
  await conServidor(async (m) => (guardados.push(m), true), async (url) => {
    assert.equal((await post(url, '{"a":1}', 'secreto-de-prueba')).status, 200);
  });
  assert.equal(guardados[0].cuerpo, '{"a":1}');
  assert.equal(guardados[0].huella.length, 64);
});

test('cuerpo mayor al tope: 413', async () => {
  await conServidor(async () => true, async (url) => {
    const r = await post(url, 'x'.repeat(MAX_BODY_BYTES + 1), 'secreto-de-prueba');
    assert.equal(r.status, 413);
  });
});

test('falla la base: 500 para que Myriota reintente', async () => {
  await conServidor(async () => { throw new Error('base caída'); }, async (url) => {
    assert.equal((await post(url, '{}', 'secreto-de-prueba')).status, 500);
  });
});

test('ruta desconocida: 404', async () => {
  await conServidor(async () => true, async (url) => {
    assert.equal((await fetch(`${url}/otra`)).status, 404);
  });
});

/** Pasadas: exige sesión, devuelve la próxima con datos de dominio y cachea la consulta a Myriota. */
import 'reflect-metadata';
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { conUsuariosEnMemoria } from './usuarios-en-memoria';
import { AuthModule } from '../src/modules/auth/auth.module';
import { PasadasModule } from '../src/modules/pasadas/pasadas.module';

process.env.JWT_SECRET = 'test-secret';
process.env.PASSWORD_PEPPER_CURRENT_VERSION = '1';
process.env.PASSWORD_PEPPER_V1_BASE64 = Buffer.alloc(64, 7).toString('base64');
process.env.SEED_USER_EMAIL = 'ana@myriota.test';
process.env.SEED_USER_PASSWORD = 'Secreta123!';
process.env.MYRIOTA_API_TOKEN = 'token-de-prueba';
process.env.SITE_LATITUDE = '3.3849';
process.env.SITE_LONGITUDE = '-76.5251';

const ahoraS = Math.floor(Date.now() / 1000);
const llamadas: { url: string; auth: string | null }[] = [];
const fetchReal = globalThis.fetch;
globalThis.fetch = (async (url: string, init: RequestInit) => {
  llamadas.push({ url: String(url), auth: new Headers(init.headers).get('Authorization') });
  // Una pasada ya terminada y dos futuras, desordenadas: debe elegir la más próxima que no pasó.
  return Response.json([
    { Start: ahoraS + 7200, End: ahoraS + 7500, Elevation: 28.94, Direction: 'uplink' },
    { Start: ahoraS - 600, End: ahoraS - 300, Elevation: 10.03, Direction: 'uplink' },
    { Start: ahoraS + 3600, End: ahoraS + 3900, Elevation: 60.12, Direction: 'uplink' },
  ]);
}) as typeof fetch;

let app: INestApplication;
let cookie: string;

before(async () => {
  const mod = await conUsuariosEnMemoria(Test.createTestingModule({ imports: [AuthModule, PasadasModule] })).compile();
  app = mod.createNestApplication();
  app.setGlobalPrefix('api');
  await app.init();
  const login = await request(app.getHttpServer())
    .post('/api/auth/login')
    .send({ email: 'ana@myriota.test', password: 'Secreta123!' });
  cookie = (login.headers['set-cookie'] as unknown as string[])[0];
});
after(async () => {
  globalThis.fetch = fetchReal;
  await app.close();
});

test('sin sesión: 401', async () => {
  assert.equal((await request(app.getHttpServer()).get('/api/pasadas/proxima')).status, 401);
});

test('devuelve la próxima pasada que no terminó, sin datos crudos', async () => {
  const res = await request(app.getHttpServer()).get('/api/pasadas/proxima').set('Cookie', cookie);
  assert.equal(res.status, 200);
  assert.equal(res.body.elevacionGrados, 60.12);
  assert.equal(new Date(res.body.inicio).getTime(), (ahoraS + 3600) * 1000);
  assert.equal(res.body.Start, undefined);
  assert.equal(llamadas[0].auth, 'token-de-prueba');
  assert.match(llamadas[0].url, /service=service2.*sdk=2.*time_from=\d+&time_to=\d+/);
});

test('lista: solo las que no terminaron, en orden', async () => {
  const res = await request(app.getHttpServer()).get('/api/pasadas').set('Cookie', cookie);
  assert.equal(res.status, 200);
  assert.deepEqual(res.body.map((p: { elevacionGrados: number }) => p.elevacionGrados), [60.12, 28.94]);
});

test('segunda consulta sale de la caché', async () => {
  await request(app.getHttpServer()).get('/api/pasadas/proxima').set('Cookie', cookie);
  assert.equal(llamadas.length, 1);
});

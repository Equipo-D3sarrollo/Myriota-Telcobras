/** Lecturas: exige sesión, valida el id y el límite, y devuelve solo datos de dominio. */
import 'reflect-metadata';
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { conUsuariosEnMemoria } from './usuarios-en-memoria';
import { AuthModule } from '../src/modules/auth/auth.module';
import { LecturasModule } from '../src/modules/lecturas/lecturas.module';
import { LecturasRepository, type LecturaDto } from '../src/modules/lecturas/lecturas.repository';

process.env.JWT_SECRET = 'test-secret';
process.env.PASSWORD_PEPPER_CURRENT_VERSION = '1';
process.env.PASSWORD_PEPPER_V1_BASE64 = Buffer.alloc(64, 7).toString('base64');
process.env.SEED_USER_EMAIL = 'ana@myriota.test';
process.env.SEED_USER_PASSWORD = 'Secreta123!';

const lectura: LecturaDto = {
  horaDispositivo: '2026-10-28T12:44:37.000Z',
  horaLlegada: '2026-11-11T15:29:40.000Z',
  temperaturaC: 24.9,
  bateriaMv: null,
  latitud: 3.38,
  longitud: -76.52,
};
const limitesPedidos: number[] = [];
const repoFalso = {
  dispositivos: async () => [{ terminalId: '00fabf525b', ultima: lectura }],
  lecturas: async (id: string, limite: number) => {
    limitesPedidos.push(limite);
    return id === '00fabf525b' ? [lectura] : [];
  },
  onModuleDestroy() {},
};

let app: INestApplication;
let cookie: string;

before(async () => {
  const mod = await conUsuariosEnMemoria(Test.createTestingModule({ imports: [AuthModule, LecturasModule] }))
    .overrideProvider(LecturasRepository)
    .useValue(repoFalso)
    .compile();
  app = mod.createNestApplication();
  app.setGlobalPrefix('api');
  await app.init();
  const login = await request(app.getHttpServer())
    .post('/api/auth/login')
    .send({ email: 'ana@myriota.test', password: 'Secreta123!' });
  cookie = (login.headers['set-cookie'] as unknown as string[])[0];
});
after(() => app.close());

test('sin sesión: 401', async () => {
  assert.equal((await request(app.getHttpServer()).get('/api/dispositivos')).status, 401);
  assert.equal((await request(app.getHttpServer()).get('/api/dispositivos/00fabf525b/lecturas')).status, 401);
});

test('lista de dispositivos con su última lectura', async () => {
  const res = await request(app.getHttpServer()).get('/api/dispositivos').set('Cookie', cookie);
  assert.equal(res.status, 200);
  assert.equal(res.body[0].terminalId, '00fabf525b');
  assert.equal(res.body[0].ultima.temperaturaC, 24.9);
});

test('historial: id en mayúsculas funciona, límite por defecto 100', async () => {
  const res = await request(app.getHttpServer()).get('/api/dispositivos/00FABF525B/lecturas').set('Cookie', cookie);
  assert.equal(res.status, 200);
  assert.equal(limitesPedidos.at(-1), 100);
  assert.equal(res.body[0].valorHex, undefined, 'no expone el mensaje crudo');
});

test('id mal formado o límite fuera de rango: 400; sin lecturas: 404', async () => {
  const get = (u: string) => request(app.getHttpServer()).get(u).set('Cookie', cookie);
  assert.equal((await get('/api/dispositivos/xx/lecturas')).status, 400);
  assert.equal((await get('/api/dispositivos/00fabf525b/lecturas?limite=9999')).status, 400);
  assert.equal((await get('/api/dispositivos/ffffffffff/lecturas')).status, 404);
});

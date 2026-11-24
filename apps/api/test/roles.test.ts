/**
 * Roles (S-07): solo admin gestiona usuarios; "usuario" ve solo sus dispositivos; cnm ve todo
 * pero no gestiona. Métodos que cambian estado por cookie exigen X-Requested-With (CSRF, S-09).
 */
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
  horaDispositivo: '2026-11-10T12:00:00.000Z',
  horaLlegada: '2026-11-10T14:00:00.000Z',
  temperaturaC: 24.9,
  bateriaMv: null,
  latitud: 3.38,
  longitud: -76.52,
};
const MIO = '00fabf525b';
const AJENO = '1111111111';
const rangos: [Date, Date][] = [];
const repoFalso = {
  dispositivos: async () => [MIO, AJENO].map((terminalId) => ({ terminalId, ultima: lectura })),
  lecturas: async () => [lectura],
  rango: async (_id: string, desde: Date, hasta: Date) => {
    rangos.push([desde, hasta]);
    return [lectura];
  },
  onModuleDestroy() {},
};

let app: INestApplication;
let admin: string;
const http = () => request(app.getHttpServer());
const CSRF = { 'X-Requested-With': 'myriota' };

async function entrar(email: string, password: string): Promise<string> {
  const res = await http().post('/api/auth/login').send({ email, password });
  assert.equal(res.status, 200, `login de ${email}`);
  return (res.headers['set-cookie'] as unknown as string[])[0];
}

before(async () => {
  const mod = await conUsuariosEnMemoria(Test.createTestingModule({ imports: [AuthModule, LecturasModule] }))
    .overrideProvider(LecturasRepository)
    .useValue(repoFalso)
    .compile();
  app = mod.createNestApplication();
  app.setGlobalPrefix('api');
  await app.init();
  admin = await entrar('ana@myriota.test', 'Secreta123!');
});
after(() => app.close());

test('crear usuario por cookie sin X-Requested-With: 403 (CSRF)', async () => {
  const res = await http()
    .post('/api/usuarios')
    .set('Cookie', admin)
    .send({ email: 'x@x.test', name: 'X', role: 'cnm', dispositivos: [], password: 'Contraseña-larga1' });
  assert.equal(res.status, 403);
});

let idEscuela: string;
test('admin crea usuario y cnm; nunca devuelve el hash; correo repetido 409', async () => {
  const escuela = await http()
    .post('/api/usuarios')
    .set('Cookie', admin)
    .set(CSRF)
    .send({ email: 'escuela@myriota.test', name: 'Escuela', role: 'usuario', dispositivos: ['00FABF525B'], password: 'Contraseña-larga1' });
  assert.equal(escuela.status, 201);
  assert.deepEqual(escuela.body.dispositivos, [MIO]);
  assert.equal(escuela.body.passwordHash, undefined);
  idEscuela = escuela.body.id;

  const cnm = await http()
    .post('/api/usuarios')
    .set('Cookie', admin)
    .set(CSRF)
    .send({ email: 'cnm@myriota.test', name: 'CNM', role: 'cnm', dispositivos: [AJENO], password: 'Contraseña-larga1' });
  assert.equal(cnm.status, 201);
  assert.deepEqual(cnm.body.dispositivos, [], 'cnm ve todo: no guarda lista');

  const repetido = await http()
    .post('/api/usuarios')
    .set('Cookie', admin)
    .set(CSRF)
    .send({ email: 'cnm@myriota.test', name: 'Otro', role: 'cnm', dispositivos: [], password: 'Contraseña-larga1' });
  assert.equal(repetido.status, 409);

  const corta = await http()
    .post('/api/usuarios')
    .set('Cookie', admin)
    .set(CSRF)
    .send({ email: 'c@myriota.test', name: 'C', role: 'cnm', dispositivos: [], password: 'corta' });
  assert.equal(corta.status, 400);
});

test('usuario: solo sus dispositivos; el ajeno da 404; no gestiona usuarios', async () => {
  const c = await entrar('escuela@myriota.test', 'Contraseña-larga1');
  const lista = await http().get('/api/dispositivos').set('Cookie', c);
  assert.deepEqual(
    lista.body.map((d: { terminalId: string }) => d.terminalId),
    [MIO],
  );
  assert.equal((await http().get(`/api/dispositivos/${AJENO}/lecturas`).set('Cookie', c)).status, 404);
  assert.equal((await http().get(`/api/dispositivos/${AJENO}/informe?desde=2026-11-01&hasta=2026-11-10`).set('Cookie', c)).status, 404);
  assert.equal((await http().get('/api/usuarios').set('Cookie', c)).status, 403);
});

test('cnm: ve todos los dispositivos, descarga informes, no gestiona usuarios', async () => {
  const c = await entrar('cnm@myriota.test', 'Contraseña-larga1');
  assert.equal((await http().get('/api/dispositivos').set('Cookie', c)).body.length, 2);
  assert.equal((await http().get(`/api/dispositivos/${AJENO}/informe?desde=2026-11-01&hasta=2026-11-10`).set('Cookie', c)).status, 200);
  assert.equal((await http().get('/api/usuarios').set('Cookie', c)).status, 403);
  const patch = await http().patch(`/api/usuarios/${idEscuela}`).set('Cookie', c).set(CSRF).send({ role: 'admin' });
  assert.equal(patch.status, 403);
});

test('informe CSV: cabecera, descarga y rango en hora de Colombia', async () => {
  const res = await http().get(`/api/dispositivos/${MIO}/informe?desde=2026-11-01&hasta=2026-11-10`).set('Cookie', admin);
  assert.equal(res.status, 200);
  assert.match(res.headers['content-type'], /text\/csv/);
  assert.match(res.headers['content-disposition'], /attachment; filename="informe_00fabf525b_2026-11-01_2026-11-10.csv"/);
  const [cabecera, fila] = res.text.trim().split('\r\n');
  // supertest quita el BOM al decodificar, por eso no aparece aquí.
  assert.equal(cabecera, 'Hora de medición (Colombia);Hora de llegada (Colombia);Temperatura (°C);Batería (mV);Latitud;Longitud');
  assert.equal(fila, '2026-11-10 07:00:00;2026-11-10 09:00:00;24,9;;3,38;-76,52');
  const [desde, hasta] = rangos.at(-1)!;
  assert.equal(desde.toISOString(), '2026-11-01T05:00:00.000Z');
  assert.equal(hasta.toISOString(), '2026-11-11T05:00:00.000Z', '"hasta" incluye el día completo');

  const get = (q: string) => http().get(`/api/dispositivos/${MIO}/informe?${q}`).set('Cookie', admin);
  assert.equal((await get('desde=2026-11-10&hasta=2026-11-01')).status, 400);
  assert.equal((await get('desde=2025-01-01&hasta=2026-11-01')).status, 400, 'más de 366 días');
  assert.equal((await get('desde=hoy&hasta=2026-11-01')).status, 400);
});

test('admin no puede quitarse el rol ni desactivarse; desactivar a otro lo expulsa', async () => {
  const yo = (await http().get('/api/auth/me').set('Cookie', admin)).body.user.id;
  const a = await http().patch(`/api/usuarios/${yo}`).set('Cookie', admin).set(CSRF).send({ role: 'cnm' });
  const b = await http().patch(`/api/usuarios/${yo}`).set('Cookie', admin).set(CSRF).send({ isActive: false });
  assert.equal(a.status, 400);
  assert.equal(b.status, 400);

  const c = await entrar('escuela@myriota.test', 'Contraseña-larga1');
  const off = await http().patch(`/api/usuarios/${idEscuela}`).set('Cookie', admin).set(CSRF).send({ isActive: false });
  assert.equal(off.status, 200);
  assert.equal((await http().get('/api/dispositivos').set('Cookie', c)).status, 401);
  assert.equal((await http().patch(`/api/usuarios/${idEscuela}`).set('Cookie', admin).set(CSRF).send({ extra: 1 })).status, 400);
});

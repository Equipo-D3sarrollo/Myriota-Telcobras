/**
 * Login: credenciales malas → 401 genérico (con o sin correo existente); web recibe cookie
 * httpOnly y NO token en el cuerpo; nativo recibe token y no cookie; /me exige sesión por
 * cookie o Bearer; una cuenta desactivada pierde la sesión aunque su token siga vivo.
 */
import 'reflect-metadata';
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { conUsuariosEnMemoria } from './usuarios-en-memoria';
import { AuthModule } from '../src/modules/auth/auth.module';
import { UsersRepository } from '../src/modules/auth/users.repository';

process.env.JWT_SECRET = 'test-secret';
process.env.PASSWORD_PEPPER_CURRENT_VERSION = '1';
process.env.PASSWORD_PEPPER_V1_BASE64 = Buffer.alloc(64, 7).toString('base64');
process.env.SEED_USER_EMAIL = 'ana@myriota.test';
process.env.SEED_USER_PASSWORD = 'Secreta123!';

let app: INestApplication;
const creds = { email: 'ana@myriota.test', password: 'Secreta123!' };

before(async () => {
  const mod = await conUsuariosEnMemoria(Test.createTestingModule({ imports: [AuthModule] })).compile();
  app = mod.createNestApplication();
  app.setGlobalPrefix('api');
  await app.init();
});
after(() => app.close());

test('contraseña mala y correo inexistente dan el mismo 401', async () => {
  const a = await request(app.getHttpServer()).post('/api/auth/login').send({ ...creds, password: 'mala' });
  const b = await request(app.getHttpServer()).post('/api/auth/login').send({ email: 'no@existe.test', password: 'x' });
  assert.equal(a.status, 401);
  assert.equal(b.status, 401);
  assert.deepEqual(a.body, b.body);
});

test('web: cookie httpOnly y sin token en el cuerpo; /me funciona con la cookie', async () => {
  const res = await request(app.getHttpServer()).post('/api/auth/login').send(creds);
  assert.equal(res.status, 200);
  assert.equal(res.body.token, undefined);
  const cookie = (res.headers['set-cookie'] as unknown as string[])[0];
  assert.match(cookie, /HttpOnly/i);
  assert.match(cookie, /SameSite=Strict/i);
  const me = await request(app.getHttpServer()).get('/api/auth/me').set('Cookie', cookie);
  assert.equal(me.status, 200);
  assert.equal(me.body.user.email, creds.email);
});

test('nativo: token en el cuerpo, sin cookie, /me con Bearer', async () => {
  const res = await request(app.getHttpServer()).post('/api/auth/login').set('X-Client', 'native').send(creds);
  assert.equal(res.status, 200);
  assert.equal(res.headers['set-cookie'], undefined);
  const me = await request(app.getHttpServer()).get('/api/auth/me').set('Authorization', `Bearer ${res.body.token}`);
  assert.equal(me.status, 200);
});

test('/me sin sesión → 401; campos extra en el login → 400', async () => {
  assert.equal((await request(app.getHttpServer()).get('/api/auth/me')).status, 401);
  const extra = await request(app.getHttpServer()).post('/api/auth/login').send({ ...creds, role: 'admin' });
  assert.equal(extra.status, 400);
});

test('cuenta desactivada: el token vivo deja de valer', async () => {
  const res = await request(app.getHttpServer()).post('/api/auth/login').set('X-Client', 'native').send(creds);
  const user = await app.get(UsersRepository).findByEmail(creds.email);
  user!.isActive = false;
  const me = await request(app.getHttpServer()).get('/api/auth/me').set('Authorization', `Bearer ${res.body.token}`);
  assert.equal(me.status, 401);
  user!.isActive = true;
});

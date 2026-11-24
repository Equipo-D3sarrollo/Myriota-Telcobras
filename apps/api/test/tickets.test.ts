/**
 * Soporte: cada quien ve sus tickets y el admin todos; un ticket ajeno da 404; responder cambia
 * el estado; solo admin cierra; en un ticket cerrado no se escribe.
 */
import 'reflect-metadata';
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { UsuariosEnMemoria } from './usuarios-en-memoria';
import { AuthModule } from '../src/modules/auth/auth.module';
import { UsersRepository } from '../src/modules/auth/users.repository';
import { TicketsModule } from '../src/modules/tickets/tickets.module';
import { TicketsRepository, type EstadoTicket, type MensajeDto, type TicketDto } from '../src/modules/tickets/tickets.repository';

process.env.JWT_SECRET = 'test-secret';
process.env.PASSWORD_PEPPER_CURRENT_VERSION = '1';
process.env.PASSWORD_PEPPER_V1_BASE64 = Buffer.alloc(64, 7).toString('base64');
process.env.SEED_USER_EMAIL = 'ana@myriota.test';
process.env.SEED_USER_PASSWORD = 'Secreta123!';

const usuarios = new UsuariosEnMemoria();
const ahora = () => new Date().toISOString();

/** Mismo contrato que TicketsRepository, en memoria. */
class TicketsEnMemoria {
  tickets: TicketDto[] = [];
  msgs: (MensajeDto & { ticketId: string })[] = [];
  private nombre = (id: string) => usuarios.filas.get(id)!.name;
  onModuleInit() {}
  onModuleDestroy() {}
  async listar(autorId: string | null) {
    return this.tickets.filter((t) => autorId === null || t.autorId === autorId);
  }
  async obtener(id: string) {
    return this.tickets.find((t) => t.id === id) ?? null;
  }
  async mensajes(id: string) {
    return this.msgs.filter((m) => m.ticketId === id);
  }
  async crear(autorId: string, asunto: string, terminalId: string | null, texto: string) {
    const id = String(this.tickets.length + 1);
    this.tickets.push({ id, asunto, terminalId, estado: 'abierto', autorId, autorNombre: this.nombre(autorId), autorEmail: usuarios.filas.get(autorId)!.email, autorRol: usuarios.filas.get(autorId)!.role, creadoEn: ahora(), actualizadoEn: ahora() });
    await this.responder(id, autorId, texto, 'abierto');
    return id;
  }
  async responder(id: string, autorId: string, texto: string, estado: EstadoTicket) {
    const u = usuarios.filas.get(autorId)!;
    this.msgs.push({ ticketId: id, id: String(this.msgs.length + 1), autorId, autorNombre: u.name, deSoporte: u.role === 'admin', texto, creadoEn: ahora() });
    await this.cambiarEstado(id, estado);
  }
  async cambiarEstado(id: string, estado: EstadoTicket) {
    this.tickets.find((t) => t.id === id)!.estado = estado;
  }
}

let app: INestApplication;
const http = () => request(app.getHttpServer());
const CSRF = { 'X-Requested-With': 'myriota' };
let admin: string;
let escuela: string;
let otra: string;

async function entrar(email: string, password: string) {
  const res = await http().post('/api/auth/login').send({ email, password });
  return (res.headers['set-cookie'] as unknown as string[])[0];
}

before(async () => {
  const mod = await Test.createTestingModule({ imports: [AuthModule, TicketsModule] })
    .overrideProvider(UsersRepository)
    .useValue(usuarios)
    .overrideProvider(TicketsRepository)
    .useValue(new TicketsEnMemoria())
    .compile();
  app = mod.createNestApplication();
  app.setGlobalPrefix('api');
  await app.init();
  admin = await entrar('ana@myriota.test', 'Secreta123!');
  for (const [email, d] of [['escuela@t.test', ['00fabf525b']], ['otra@t.test', []]] as const) {
    await http()
      .post('/api/usuarios')
      .set('Cookie', admin)
      .set(CSRF)
      .send({ email, name: email, role: 'usuario', dispositivos: d, password: 'Contraseña-larga1' });
  }
  escuela = await entrar('escuela@t.test', 'Contraseña-larga1');
  otra = await entrar('otra@t.test', 'Contraseña-larga1');
});
after(() => app.close());

test('flujo completo: crear, responder, cerrar', async () => {
  const nuevo = await http()
    .post('/api/tickets')
    .set('Cookie', escuela)
    .set(CSRF)
    .send({ asunto: 'No veo datos', mensaje: 'El panel está vacío', terminalId: '00FABF525B' });
  assert.equal(nuevo.status, 201);
  assert.equal(nuevo.body.estado, 'abierto');
  assert.equal(nuevo.body.terminalId, '00fabf525b');
  assert.equal(nuevo.body.autorEmail, 'escuela@t.test');
  assert.equal(nuevo.body.autorRol, 'usuario');
  const id = nuevo.body.id;

  // Ajeno: 404 para otro usuario; el admin sí lo ve en su bandeja.
  assert.equal((await http().get(`/api/tickets/${id}`).set('Cookie', otra)).status, 404);
  assert.equal((await http().get('/api/tickets').set('Cookie', otra)).body.length, 0);
  assert.equal((await http().get('/api/tickets').set('Cookie', admin)).body.length, 1);

  const resp = await http().post(`/api/tickets/${id}/mensajes`).set('Cookie', admin).set(CSRF).send({ texto: 'Revisando' });
  assert.equal(resp.status, 201);
  assert.equal(resp.body.ticket.estado, 'respondido');
  assert.equal(resp.body.mensajes.at(-1).deSoporte, true);

  const vuelta = await http().post(`/api/tickets/${id}/mensajes`).set('Cookie', escuela).set(CSRF).send({ texto: 'Gracias' });
  assert.equal(vuelta.body.ticket.estado, 'abierto');

  assert.equal((await http().patch(`/api/tickets/${id}`).set('Cookie', escuela).set(CSRF).send({ estado: 'cerrado' })).status, 403);
  const cerrado = await http().patch(`/api/tickets/${id}`).set('Cookie', admin).set(CSRF).send({ estado: 'cerrado' });
  assert.equal(cerrado.body.estado, 'cerrado');
  assert.equal((await http().post(`/api/tickets/${id}/mensajes`).set('Cookie', escuela).set(CSRF).send({ texto: 'otra' })).status, 409);
});

test('validación: dispositivo ajeno 404, asunto corto y campos extra 400', async () => {
  const post = (body: object) => http().post('/api/tickets').set('Cookie', otra).set(CSRF).send(body);
  assert.equal((await post({ asunto: 'Ayuda', mensaje: 'x', terminalId: '00fabf525b' })).status, 404);
  assert.equal((await post({ asunto: 'A', mensaje: 'x' })).status, 400);
  assert.equal((await post({ asunto: 'Ayuda', mensaje: 'x', estado: 'cerrado' })).status, 400);
  assert.equal((await http().get('/api/tickets/abc').set('Cookie', otra)).status, 400);
});

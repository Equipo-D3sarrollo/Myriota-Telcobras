import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { nuevoPool } from '../../infrastructure/db';
import type { Role } from '../auth/users.repository';

export type EstadoTicket = 'abierto' | 'respondido' | 'cerrado';

export interface TicketDto {
  id: string;
  asunto: string;
  terminalId: string | null;
  estado: EstadoTicket;
  autorId: string;
  autorNombre: string;
  autorEmail: string;
  autorRol: Role;
  creadoEn: string;
  actualizadoEn: string;
}
export interface MensajeDto {
  id: string;
  autorId: string;
  autorNombre: string;
  deSoporte: boolean; // escrito por un admin
  texto: string;
  creadoEn: string;
}

const TICKET = `SELECT t.id::text, t.asunto, t.terminal_id, t.estado, t.autor_id, u.nombre AS autor_nombre, u.email AS autor_email, u.rol AS autor_rol, t.creado_en, t.actualizado_en
  FROM tickets t JOIN usuarios u ON u.id = t.autor_id`;

const aTicket = (f: Record<string, unknown>): TicketDto => ({
  id: f.id as string,
  asunto: f.asunto as string,
  terminalId: f.terminal_id as string | null,
  estado: f.estado as EstadoTicket,
  autorId: f.autor_id as string,
  autorNombre: f.autor_nombre as string,
  autorEmail: f.autor_email as string,
  autorRol: f.autor_rol as Role,
  creadoEn: (f.creado_en as Date).toISOString(),
  actualizadoEn: (f.actualizado_en as Date).toISOString(),
});

const sql = (archivo: string) => readFileSync(resolve(__dirname, '..', '..', '..', 'db', archivo), 'utf8');

/** Tickets en PostgreSQL. */
@Injectable()
export class TicketsRepository implements OnModuleInit, OnModuleDestroy {
  private readonly pool = nuevoPool(3);

  async onModuleInit(): Promise<void> {
    if (process.env.DB_MIGRAR === 'no') return; // producción: tablas del contenedor "migrar" (S-10)
    // 001 también aquí (es idempotente): Nest no garantiza que UsersRepository arranque antes.
    await this.pool.query(sql('001_usuarios.sql'));
    await this.pool.query(sql('002_tickets.sql'));
  }

  /** autorId null = todos (admin). */
  async listar(autorId: string | null): Promise<TicketDto[]> {
    const { rows } = await this.pool.query(
      `${TICKET} WHERE $1::uuid IS NULL OR t.autor_id = $1 ORDER BY t.actualizado_en DESC LIMIT 500`,
      [autorId],
    );
    return rows.map(aTicket);
  }

  async obtener(id: string): Promise<TicketDto | null> {
    const { rows } = await this.pool.query(`${TICKET} WHERE t.id = $1`, [id]);
    return rows[0] ? aTicket(rows[0]) : null;
  }

  async mensajes(ticketId: string): Promise<MensajeDto[]> {
    const { rows } = await this.pool.query(
      `SELECT m.id::text, m.autor_id, u.nombre AS autor_nombre, u.rol = 'admin' AS de_soporte, m.texto, m.creado_en
       FROM ticket_mensajes m JOIN usuarios u ON u.id = m.autor_id WHERE m.ticket_id = $1 ORDER BY m.id`,
      [ticketId],
    );
    return rows.map((f) => ({
      id: f.id,
      autorId: f.autor_id,
      autorNombre: f.autor_nombre,
      deSoporte: f.de_soporte,
      texto: f.texto,
      creadoEn: (f.creado_en as Date).toISOString(),
    }));
  }

  async crear(autorId: string, asunto: string, terminalId: string | null, texto: string): Promise<string> {
    const c = await this.pool.connect();
    try {
      await c.query('BEGIN');
      const { rows } = await c.query('INSERT INTO tickets (autor_id, asunto, terminal_id) VALUES ($1, $2, $3) RETURNING id::text', [
        autorId,
        asunto,
        terminalId,
      ]);
      await c.query('INSERT INTO ticket_mensajes (ticket_id, autor_id, texto) VALUES ($1, $2, $3)', [rows[0].id, autorId, texto]);
      await c.query('COMMIT');
      return rows[0].id;
    } catch (e) {
      await c.query('ROLLBACK');
      throw e;
    } finally {
      c.release();
    }
  }

  async responder(ticketId: string, autorId: string, texto: string, estado: EstadoTicket): Promise<void> {
    const c = await this.pool.connect();
    try {
      await c.query('BEGIN');
      await c.query('INSERT INTO ticket_mensajes (ticket_id, autor_id, texto) VALUES ($1, $2, $3)', [ticketId, autorId, texto]);
      await c.query('UPDATE tickets SET estado = $2, actualizado_en = now() WHERE id = $1', [ticketId, estado]);
      await c.query('COMMIT');
    } catch (e) {
      await c.query('ROLLBACK');
      throw e;
    } finally {
      c.release();
    }
  }

  async cambiarEstado(ticketId: string, estado: EstadoTicket): Promise<void> {
    await this.pool.query('UPDATE tickets SET estado = $2, actualizado_en = now() WHERE id = $1', [ticketId, estado]);
  }

  onModuleDestroy() {
    return this.pool.end();
  }
}

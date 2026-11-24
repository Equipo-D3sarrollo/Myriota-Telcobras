-- Consultas de soporte. abierto = espera al admin; respondido = espera al usuario; cerrado = resuelto.
CREATE TABLE IF NOT EXISTS tickets (
  id             BIGSERIAL   PRIMARY KEY,
  autor_id       UUID        NOT NULL REFERENCES usuarios (id),
  asunto         TEXT        NOT NULL,
  terminal_id    TEXT,
  estado         TEXT        NOT NULL DEFAULT 'abierto' CHECK (estado IN ('abierto', 'respondido', 'cerrado')),
  creado_en      TIMESTAMPTZ NOT NULL DEFAULT now(),
  actualizado_en TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS tickets_autor ON tickets (autor_id);

CREATE TABLE IF NOT EXISTS ticket_mensajes (
  id        BIGSERIAL   PRIMARY KEY,
  ticket_id BIGINT      NOT NULL REFERENCES tickets (id),
  autor_id  UUID        NOT NULL REFERENCES usuarios (id),
  texto     TEXT        NOT NULL,
  creado_en TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS ticket_mensajes_ticket ON ticket_mensajes (ticket_id);

-- Bandeja de entrada: mensajes crudos tal como llegan de Myriota (ADR 002).
-- El worker los decodifica después; aquí no se interpreta nada.
CREATE TABLE IF NOT EXISTS bandeja_entrada (
  id          BIGSERIAL PRIMARY KEY,
  huella      TEXT        NOT NULL UNIQUE,  -- sha256 del cuerpo: idempotencia
  cuerpo      TEXT        NOT NULL,
  cabeceras   JSONB       NOT NULL DEFAULT '{}',
  recibido_en TIMESTAMPTZ NOT NULL DEFAULT now(),  -- hora de llegada, no del dispositivo
  procesado   BOOLEAN     NOT NULL DEFAULT false
);

-- Lecturas decodificadas (serie de tiempo) y dead letter (ADR 002 y 003).
-- Requiere la tabla bandeja_entrada de apps/ingest.
CREATE TABLE IF NOT EXISTS lecturas (
  terminal_id      TEXT        NOT NULL,
  hora_dispositivo TIMESTAMPTZ NOT NULL,  -- hora de la medición en el equipo
  valor_hex        TEXT        NOT NULL,
  secuencia        SMALLINT    NOT NULL,
  temperatura_c    REAL        NOT NULL,
  bateria_mv       INTEGER,
  latitud          DOUBLE PRECISION,      -- null si no hubo GPS
  longitud         DOUBLE PRECISION,
  hora_llegada     TIMESTAMPTZ NOT NULL DEFAULT now(),
  bandeja_id       BIGINT      NOT NULL,
  -- La hora va dentro de valor_hex, así que repetir el mensaje repite la clave: idempotente.
  PRIMARY KEY (terminal_id, hora_dispositivo, valor_hex)
);
SELECT create_hypertable('lecturas', 'hora_dispositivo', if_not_exists => TRUE);

CREATE TABLE IF NOT EXISTS dead_letter (
  id          BIGSERIAL PRIMARY KEY,
  bandeja_id  BIGINT      NOT NULL,
  terminal_id TEXT,
  valor_hex   TEXT,
  motivo      TEXT        NOT NULL,
  detalle     TEXT        NOT NULL,
  creado_en   TIMESTAMPTZ NOT NULL DEFAULT now()
);

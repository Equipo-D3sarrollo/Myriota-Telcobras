-- Lecturas del inversor CEIBA (firmware/inversor-ceiba, mensaje tipo 0xE1). Requiere 001_lecturas.sql.
-- Un valor sin dato se guarda NULL, nunca 0 (el tablero no muestra como número lo que no tiene calidad).
CREATE TABLE IF NOT EXISTS lecturas_inversor (
  terminal_id             TEXT        NOT NULL,
  hora_dispositivo        TIMESTAMPTZ NOT NULL,  -- hora de la medición en el equipo
  valor_hex               TEXT        NOT NULL,
  secuencia               SMALLINT    NOT NULL,
  energia_fv_wh           INTEGER     NOT NULL,  -- estimada por el firmware, acumulada desde que arrancó, módulo 2^24
  contador_reiniciado     BOOLEAN     NOT NULL,  -- primer mensaje tras arrancar: no restar con el anterior
  muestras_perdidas       BOOLEAN     NOT NULL,  -- la energía del intervalo quedó corta
  potencia_fv_w           INTEGER,
  potencia_carga_w        INTEGER,
  voltaje_bateria_v       REAL,
  voltaje_salida_v        SMALLINT,
  soc_pct                 SMALLINT,
  modo_alimentacion       SMALLINT,              -- registro 1 del mapa V1.6
  estado_bateria          SMALLINT,              -- registro 2 del mapa V1.6
  alarma_falla_inversor   BOOLEAN,               -- alarmas: NULL si no se leyeron los registros de estado
  alarma_sobretemperatura BOOLEAN,
  alarma_sobrecarga       BOOLEAN,
  alarma_corto_salida     BOOLEAN,
  alarma_bateria_baja     BOOLEAN,
  alarma_falla_fv         BOOLEAN,
  alarma_otra             BOOLEAN,
  hora_llegada            TIMESTAMPTZ NOT NULL DEFAULT now(),
  bandeja_id              BIGINT      NOT NULL,
  PRIMARY KEY (terminal_id, hora_dispositivo, valor_hex)
);
SELECT create_hypertable('lecturas_inversor', 'hora_dispositivo', if_not_exists => TRUE);

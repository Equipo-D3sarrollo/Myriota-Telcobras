-- Usuarios de la web. El rol lo fija el servidor (S-07); dispositivos acota lo que ve el rol "usuario".
CREATE TABLE IF NOT EXISTS usuarios (
  id             UUID        PRIMARY KEY,
  email          TEXT        NOT NULL UNIQUE,
  nombre         TEXT        NOT NULL,
  rol            TEXT        NOT NULL CHECK (rol IN ('admin', 'usuario', 'cnm')),
  password_hash  TEXT        NOT NULL,
  pepper_version SMALLINT    NOT NULL,
  activo         BOOLEAN     NOT NULL DEFAULT TRUE,
  dispositivos   TEXT[]      NOT NULL DEFAULT '{}',
  creado_en      TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Usuarios de mínimo privilegio, uno por servicio (S-10). Lo corre db/migrar.sh con el usuario dueño,
-- después de crear las tablas. Idempotente: se puede correr en cada arranque; también rota contraseñas.
-- Ninguno puede crear, borrar ni alterar tablas. Si roban la ingesta (la única expuesta a internet),
-- solo puede insertar en la bandeja: no lee usuarios ni lecturas.

SELECT format('CREATE ROLE %I LOGIN', r) FROM unnest(ARRAY['myriota_api', 'myriota_ingest', 'myriota_worker']) AS r
WHERE NOT EXISTS (SELECT FROM pg_roles WHERE rolname = r) \gexec

ALTER ROLE myriota_api    WITH LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE PASSWORD :'clave_api';
ALTER ROLE myriota_ingest WITH LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE PASSWORD :'clave_ingest';
ALTER ROLE myriota_worker WITH LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE PASSWORD :'clave_worker';

-- Nadie más entra a la base ni crea objetos en el esquema.
REVOKE ALL ON DATABASE :"DBNAME" FROM PUBLIC;
REVOKE CREATE ON SCHEMA public FROM PUBLIC;
GRANT CONNECT ON DATABASE :"DBNAME" TO myriota_api, myriota_ingest, myriota_worker;
GRANT USAGE ON SCHEMA public TO myriota_api, myriota_ingest, myriota_worker;

-- Ingesta: solo guarda el POST crudo.
GRANT INSERT ON bandeja_entrada TO myriota_ingest;
GRANT USAGE ON SEQUENCE bandeja_entrada_id_seq TO myriota_ingest;

-- Worker: toma pendientes de la bandeja (FOR UPDATE pide UPDATE) y escribe lecturas o dead letter.
GRANT SELECT, UPDATE ON bandeja_entrada TO myriota_worker;
GRANT INSERT ON lecturas, lecturas_inversor, dead_letter TO myriota_worker;
GRANT USAGE ON SEQUENCE dead_letter_id_seq TO myriota_worker;

-- API: usuarios y tickets (lectura y escritura, sin borrar) y lecturas solo de lectura.
GRANT SELECT, INSERT, UPDATE ON usuarios, tickets, ticket_mensajes TO myriota_api;
GRANT SELECT ON lecturas, lecturas_inversor TO myriota_api;
GRANT USAGE ON SEQUENCE tickets_id_seq, ticket_mensajes_id_seq TO myriota_api;

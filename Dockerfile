# Imágenes de producción. Un solo archivo con dos destinos:
#   server: api, ingest y worker (la misma imagen; el compose elige qué arranca cada contenedor).
#   proxy:  Caddy con la web exportada de Expo.
# Versiones fijas (nunca "latest") para que cada construcción salga igual.

# ---------- Dependencias del servidor (sin las de la app Expo, que son pesadas) ----------
FROM node:24.14.1-alpine AS server-deps
WORKDIR /app
# Primero solo los package.json: si el código cambia pero las dependencias no, Docker reusa esta capa.
COPY package.json package-lock.json ./
COPY apps/api/package.json apps/api/
COPY apps/ingest/package.json apps/ingest/
COPY apps/worker/package.json apps/worker/
COPY apps/app/package.json apps/app/
COPY packages/contracts/package.json packages/contracts/
# shortcut: incluye las dependencias de desarrollo porque los servicios corren con tsx (la API usa
# decoradores y las SQL se leen relativas a src/). Compilar a JS y usar --omit=dev si la imagen pesa mucho.
RUN npm ci --no-audit --no-fund \
      -w @myriota/api -w @myriota/ingest -w @myriota/worker -w @myriota/contracts

# ---------- Servidor ----------
FROM node:24.14.1-alpine AS server
ENV NODE_ENV=production
WORKDIR /app
COPY --from=server-deps /app/node_modules ./node_modules
COPY package.json tsconfig.base.json ./
COPY packages/contracts ./packages/contracts
COPY apps/api ./apps/api
COPY apps/ingest ./apps/ingest
COPY apps/worker ./apps/worker
# Sin root: si alguien explota el proceso, no es dueño del contenedor.
USER node
# El compose fija el servicio; por defecto la API. Cada uno arranca desde su carpeta: tsx toma su tsconfig.
WORKDIR /app/apps/api
CMD ["node", "--import", "tsx", "src/main.ts"]

# ---------- Web (export estático de Expo) ----------
FROM node:24.14.1-alpine AS web-build
WORKDIR /app
COPY package.json package-lock.json ./
COPY apps/api/package.json apps/api/
COPY apps/ingest/package.json apps/ingest/
COPY apps/worker/package.json apps/worker/
COPY apps/app/package.json apps/app/
COPY packages/contracts/package.json packages/contracts/
RUN npm ci --no-audit --no-fund -w @myriota/app
COPY tsconfig.base.json ./
COPY apps/app ./apps/app
# Ruta relativa: la web llama a /api en el mismo dominio, a través del proxy.
ENV EXPO_PUBLIC_API_BASE_URL=""
RUN cd apps/app && npx expo export --platform web --output-dir dist

# ---------- Proxy ----------
FROM caddy:2.10.2-alpine AS proxy
COPY Caddyfile /etc/caddy/Caddyfile
COPY --from=web-build /app/apps/app/dist /srv

import 'reflect-metadata';
import './config/load-env';
import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import type { Express } from 'express';
import { AppModule } from './modules/app.module';
import { readHttpHardeningConfig } from './infrastructure/http-hardening.config';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  // Detrás de un proxy, confiar en el inmediato para que req.ip sea la IP real y el rate-limit
  // no agrupe a todos bajo la IP del proxy.
  (app.getHttpAdapter().getInstance() as Express).set('trust proxy', 1);
  const hardening = readHttpHardeningConfig();

  app.use(helmet());
  app.use(rateLimit({ ...hardening.rateLimit }));
  // skip OPTIONS: el preflight CORS no lleva credenciales y no debe gastar el cupo del login.
  app.use('/api/auth/login', rateLimit({ ...hardening.loginRateLimit, skip: (req) => req.method === 'OPTIONS' }));

  if (hardening.corsOrigins) {
    app.enableCors({ origin: hardening.corsOrigins, credentials: true });
  } else {
    new Logger('Bootstrap').warn(
      'CORS_ORIGINS vacío: la web en otro origen no podrá llamar a la API. En dev: CORS_ORIGINS=http://localhost:8081',
    );
  }

  app.setGlobalPrefix('api');
  app.enableShutdownHooks();
  await app.listen(process.env.PORT ?? 4000);
}

void bootstrap();

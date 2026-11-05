function num(name: string, fallback: number): number {
  const n = Number(process.env[name]);
  return Number.isFinite(n) && n > 0 ? n : fallback;
}

export function readHttpHardeningConfig() {
  const raw = process.env.CORS_ORIGINS;
  const corsOrigins = raw ? raw.split(',').map((s) => s.trim()).filter(Boolean) : null;
  return {
    corsOrigins,
    rateLimit: { windowMs: num('RATE_LIMIT_WINDOW_MS', 60_000), max: num('RATE_LIMIT_MAX', 300) },
    loginRateLimit: { windowMs: num('LOGIN_RATE_LIMIT_WINDOW_MS', 60_000), max: num('LOGIN_RATE_LIMIT_MAX', 10) },
  };
}

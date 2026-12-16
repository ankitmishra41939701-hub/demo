export interface Config {
  port: number;
  /** Empty means "local development": private network origins are accepted. */
  corsOrigins: string[];
  reconnectGraceMs: number;
  trustProxy: number;
  production: boolean;
  maxRooms: number;
}

const integer = (value: string | undefined, fallback: number): number => {
  const n = Number(value);
  return value !== undefined && value !== '' && Number.isInteger(n) && n >= 0 ? n : fallback;
};

export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  return {
    port: integer(env.PORT, 3001),
    corsOrigins: (env.CORS_ORIGINS ?? '')
      .split(',')
      .map((o) => o.trim().replace(/\/+$/, ''))
      .filter(Boolean),
    reconnectGraceMs: integer(env.RECONNECT_GRACE_SECONDS, 120) * 1000,
    trustProxy: integer(env.TRUST_PROXY, 0),
    production: env.NODE_ENV === 'production',
    maxRooms: integer(env.MAX_ROOMS, 500),
  };
}

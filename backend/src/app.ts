import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import cors from 'cors';
import express, { type ErrorRequestHandler } from 'express';
import { rateLimit } from 'express-rate-limit';
import helmet from 'helmet';
import type { Config } from './config';
import { isOriginAllowed } from './middleware/origin';

// Works from both src/ (tsx) and dist/ (built): each is one level below backend/.
const WEB_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../frontend/dist');

export function createApp(config: Config) {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', config.trustProxy);
  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          // Lets phones reach a local server over plain http on your Wi-Fi.
          upgradeInsecureRequests: null,
          connectSrc: ["'self'"],
        },
      },
    }),
  );
  app.use((req, res, next) =>
    cors({ origin: isOriginAllowed(config, req.headers.origin, req.headers.host) })(req, res, next),
  );
  app.use(rateLimit({ windowMs: 60_000, limit: 600, standardHeaders: 'draft-8', legacyHeaders: false }));

  app.get('/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  // If the web app has been built, serve it too (single-service deployment).
  if (existsSync(WEB_DIR)) {
    app.use(express.static(WEB_DIR));
    app.get('/{*any}', (_req, res) => res.sendFile(path.join(WEB_DIR, 'index.html')));
  }

  app.use((_req, res) => {
    res.status(404).json({ error: 'Not found' });
  });
  const onError: ErrorRequestHandler = (error, _req, res, _next) => {
    console.error(error);
    res.status(500).json({ error: 'Internal server error' });
  };
  app.use(onError);
  return app;
}

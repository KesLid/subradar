import fs from 'node:fs';
import path from 'node:path';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import rateLimit from 'express-rate-limit';
import helmet from 'helmet';
import { config, getAllowedOrigins } from './config.js';
import { csrfProtection } from './middleware/auth.js';
import { accountingRouter } from './routes/accounting.js';
import { authRouter } from './routes/auth.js';
import { dashboardRouter } from './routes/dashboard.js';
import { importsRouter } from './routes/imports.js';
import { peopleRouter } from './routes/people.js';
import { securityRouter } from './routes/security.js';
import { subscriptionsRouter } from './routes/subscriptions.js';

export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'"],
          styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
          fontSrc: ["'self'", 'https://fonts.gstatic.com'],
          imgSrc: ["'self'", 'data:'],
          connectSrc: ["'self'"],
          frameAncestors: ["'none'"],
          objectSrc: ["'none'"],
          baseUri: ["'self'"],
          formAction: ["'self'"],
        },
      },
      crossOriginEmbedderPolicy: false,
      referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
    })
  );

  app.use(
    cors({
      origin: Array.from(getAllowedOrigins()),
      credentials: true,
    })
  );

  app.use(cookieParser());
  app.use(express.json({ limit: '6mb' }));

  const globalApiLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 180,
    standardHeaders: true,
    legacyHeaders: false,
    skip: () => Boolean(process.env.VITEST),
    message: { error: 'Przekroczono limit zapytań API. Odczekaj chwilę i spróbuj ponownie.' },
  });

  app.use('/api', globalApiLimiter);
  app.use('/api', csrfProtection);

  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'SubRadar API',
      version: '1.0.0',
      timestamp: new Date().toISOString(),
    });
  });

  app.use('/api/auth', authRouter);
  app.use('/api/dashboard', dashboardRouter);
  app.use('/api/subscriptions', subscriptionsRouter);
  app.use('/api/people', peopleRouter);
  app.use('/api/imports', importsRouter);
  app.use('/api/accounting', accountingRouter);
  app.use('/api/security', securityRouter);

  // Return JSON 404 for unknown API routes instead of HTML
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'Nie znaleziono zasobu API.' });
  });

  // Serve built React frontend in production / single-container deployment
  const clientDistPath = path.resolve(config.serverRoot, '..', 'client', 'dist');
  if (fs.existsSync(clientDistPath)) {
    app.use(express.static(clientDistPath));
    app.get(/^(?!\/api).*/, (_req, res) => {
      res.sendFile('index.html', { root: clientDistPath });
    });
  }

  // Centralized error handler — never expose internal stack traces to clients
  app.use(
    (
      err: Error & { type?: string; status?: number },
      _req: express.Request,
      res: express.Response,
      _next: express.NextFunction
    ) => {
      if (err.type === 'entity.parse.failed') {
        res.status(400).json({ error: 'Nieprawidłowy format JSON w treści żądania.' });
        return;
      }
      if (err.type === 'entity.too.large') {
        res.status(413).json({ error: 'Przekroczono maksymalny dozwolony rozmiar żądania.' });
        return;
      }
      if (!config.isProduction) {
        console.error('[SubRadar Error]', err);
      }
      res.status(500).json({
        error: 'Wystąpił wewnętrzny błąd serwera. Zdarzenie zostało zarejestrowane.',
      });
    }
  );

  return app;
}

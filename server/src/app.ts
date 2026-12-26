import fs from 'node:fs';
import path from 'node:path';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import rateLimit from 'express-rate-limit';
import helmet from 'helmet';
import { config } from './config.js';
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
      origin: [
        config.clientOrigin,
        `http://localhost:${config.port}`,
        `http://127.0.0.1:${config.port}`,
        'http://localhost:5173',
        'http://127.0.0.1:5173',
      ],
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

  // Serve built React frontend in production / single-container deployment
  const clientDistPath = path.resolve(process.cwd(), '..', 'client', 'dist');
  if (fs.existsSync(clientDistPath)) {
    app.use(express.static(clientDistPath));
    app.get(/^(?!\/api).*/, (_req, res) => {
      res.sendFile(path.join(clientDistPath, 'index.html'));
    });
  }

  // Centralized error handler — never expose internal stack traces to clients
  app.use(
    (
      err: Error,
      _req: express.Request,
      res: express.Response,
      _next: express.NextFunction
    ) => {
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

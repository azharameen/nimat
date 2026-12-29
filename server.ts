import 'dotenv/config';
import express, { type Request, type Response, type NextFunction } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { ACTIVE_FIREBASE_SERVER_CONFIG } from './server/entitlementGuard.ts';
import {
  corsMiddleware,
  securityHeadersMiddleware,
  spaFallbackRateLimiter,
} from './server/middleware/security.ts';
import { registerAiRecitationRoutes } from './server/routes/aiRecitation.ts';
import { registerAiScholarRoutes } from './server/routes/aiScholar.ts';
import { registerHealthAndAdminRoutes } from './server/routes/healthAndAdmin.ts';
import { registerTvPairingRoutes } from './server/tvPairing.ts';
import { serverLogger } from './server/logger.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === 'production';

async function createServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use(securityHeadersMiddleware);
  app.use(corsMiddleware);
  app.use((req, res, next) => {
    if (req.path === '/api/ai/recitation') {
      express.json({ limit: '10mb' })(req, res, next);
    } else {
      express.json({ limit: '64kb' })(req, res, next);
    }
  });

  registerHealthAndAdminRoutes(app);
  registerTvPairingRoutes(app);
  registerAiScholarRoutes(app);
  registerAiRecitationRoutes(app);

  // Return clean JSON 404 for unknown API routes instead of SPA HTML (Express 4 & 5 compatible)
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  // Clean JSON error handling for malformed JSON bodies or unexpected server errors
  app.use((err: unknown, req: Request, res: Response, next: NextFunction) => {
    const isJsonSyntaxError =
      (err instanceof SyntaxError && 'body' in err) ||
      (typeof err === 'object' &&
        err !== null &&
        'type' in err &&
        (err as { type?: unknown }).type === 'entity.parse.failed');

    if (isJsonSyntaxError) {
      res.status(400).json({ error: 'Invalid JSON request body.' });
      return;
    }

    if (req.path.startsWith('/api/')) {
      serverLogger.error('api_middleware', err instanceof Error ? err.message : String(err), {
        method: req.method,
        route: req.path,
        statusCode: 500,
      });
      if (!res.headersSent) {
        res.status(500).json({ error: 'An unexpected server error occurred.' });
      }
      return;
    }

    next(err);
  });

  if (!isProd) {
    app.use((req, res, next) => {
      if (req.path === '/' || req.path.endsWith('.html') || req.path.startsWith('/src/')) {
        res.setHeader('Cache-Control', 'no-store');
      }
      next();
    });
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR !== 'true',
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    const NO_CACHE_FILES = new Set([
      'index.html',
      'sw.js',
      'registerSW.js',
      'manifest.webmanifest',
      'firebase-messaging-sw.js',
    ]);
    app.use(
      express.static(distPath, {
        index: false,
        setHeaders: (res, filePath) => {
          const base = path.basename(filePath);
          const rel = path.relative(distPath, filePath).replace(/\\/g, '/');
          if (NO_CACHE_FILES.has(base)) {
            res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
          } else if (rel.startsWith('assets/') && /\-[A-Za-z0-9_-]{6,}\./.test(base)) {
            res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
          } else {
            res.setHeader('Cache-Control', 'public, max-age=3600');
          }
        },
      }),
    );
    app.use(spaFallbackRateLimiter, (req, res, next) => {
      if (req.method !== 'GET' && req.method !== 'HEAD') {
        next();
        return;
      }
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    const mode = ACTIVE_FIREBASE_SERVER_CONFIG.isOverride ? 'env override' : 'default';
    console.log(
      `Nimat - Live with Islam server running on http://0.0.0.0:${PORT} [Firebase ${ACTIVE_FIREBASE_SERVER_CONFIG.environment}: ${ACTIVE_FIREBASE_SERVER_CONFIG.projectId} / ${ACTIVE_FIREBASE_SERVER_CONFIG.databaseId} (${mode})]`,
    );
  });
}

createServer().catch((err) => {
  serverLogger.error('server_startup', err instanceof Error ? err.message : String(err));
  process.exit(1);
});

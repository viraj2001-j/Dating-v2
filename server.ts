import cookieParser from 'cookie-parser';
import dotenv from 'dotenv';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import authRoutes from './server/routes/auth.ts';
import profileRoutes from './server/routes/profiles.ts';
import discoveryRoutes from './server/routes/discovery.ts';
import messagingRoutes from './server/routes/messaging.ts';
import communityRoutes from './server/routes/communities.ts';
import randomChatRoutes from './server/routes/randomChat.ts';
import adminAndSafetyRoutes from './server/routes/adminAndSafety.ts';
import { runMigration } from './server/db/migrate.ts';
import { runSeed } from './server/db/seed.ts';
import { ensureUploadsDir } from './server/lib/security.ts';

dotenv.config({ path: path.resolve(process.cwd(), '.env.local') });
dotenv.config({ path: path.resolve(process.cwd(), '.env') });

async function startServer() {
  ensureUploadsDir();

  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '1mb' }));
  app.use(cookieParser());

  // Basic security headers (compatible with AI Studio preview iframe)
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  // Health endpoint
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'serendib-connect' });
  });

  // Feature API routers
  app.use('/api', authRoutes);
  app.use('/api', profileRoutes);
  app.use('/api', discoveryRoutes);
  app.use('/api', messagingRoutes);
  app.use('/api', communityRoutes);
  app.use('/api', randomChatRoutes);
  app.use('/api', adminAndSafetyRoutes);

  // Unknown API route handler
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  const isProd = process.env.NODE_ENV === 'production';
  const distDir = path.resolve(process.cwd(), 'dist');

  if (!isProd || !fs.existsSync(distDir)) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`[server] Serendib Connect listening on port ${port}`);
    // Run idempotent schema verification & reference seed asynchronously after listening
    // so remote Neon latency never blocks server startup or health checks.
    void (async () => {
      try {
        await runMigration();
        await runSeed();
      } catch (err) {
        console.error('[server] Database startup warning:', (err as Error).message);
      }
    })();
  });
}

startServer().catch((err) => {
  console.error('[server] Fatal startup error:', err.message);
  process.exit(1);
});

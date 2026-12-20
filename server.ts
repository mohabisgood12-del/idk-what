import path from 'node:path';
import fs from 'node:fs';
import express from 'express';
import { createApp } from './server/app.ts';

async function start() {
  const { app, persistence } = await createApp();
  const port = Number(process.env.PORT ?? 3000);
  const host = '0.0.0.0';
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    const assetsDir = path.resolve(process.cwd(), 'src/assets');
    if (fs.existsSync(assetsDir)) {
      app.use('/src/assets', express.static(assetsDir));
    }
    app.use(express.static(distDir));
    // Express 5 safe SPA fallback (avoids '*' path-to-regexp error)
    app.use((req, res, next) => {
      if (req.method === 'GET' && !req.path.startsWith('/api/') && !req.path.startsWith('/health')) {
        return res.sendFile(path.join(distDir, 'index.html'));
      }
      return next();
    });
  }

  const server = app.listen(port, host, () => {
    console.log(`HeritageAR listening on http://${host}:${port} (${isProd ? 'production' : 'development'})`);
  });
  // Slowloris / connection-exhaustion hardening (Node defaults are much more permissive).
  server.headersTimeout = 20_000; // must be <= requestTimeout
  server.requestTimeout = 30_000;
  server.keepAliveTimeout = 5_000;
  server.maxHeadersCount = 100;
  server.setTimeout(60_000);
  server.maxRequestsPerSocket = 1_000;

  // Graceful shutdown: stop accepting connections and flush pending database writes.
  let shuttingDown = false;
  const shutdown = (signal: string) => {
    if (shuttingDown) return;
    shuttingDown = true;
    console.log(`HeritageAR received ${signal}, flushing data and shutting down...`);
    server.close(() => {
      void (async () => {
        try {
          await persistence?.flush();
        } catch (err) {
          console.error('[HeritageAR] Failed to flush persistence on shutdown:', err instanceof Error ? err.message : err);
        } finally {
          persistence?.stop();
          process.exit(0);
        }
      })();
    });
    // Do not hang forever on keep-alive connections.
    setTimeout(() => process.exit(0), 5_000).unref();
  };
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

start().catch((err) => {
  console.error('Failed to start HeritageAR server:', err);
  process.exit(1);
});

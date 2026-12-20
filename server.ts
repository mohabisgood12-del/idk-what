import path from 'node:path';
import fs from 'node:fs';
import express from 'express';
import { createApp } from './server/app.ts';

async function start() {
  const { app } = await createApp();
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
}

start().catch((err) => {
  console.error('Failed to start HeritageAR server:', err);
  process.exit(1);
});

// Netlify Function that hosts the HeritageAR Express API (mounted at /api/* via redirects).
// The app is created once per warm Lambda instance; every persisted mutation is flushed to
// Supabase before the response is returned so nothing is lost when the instance is frozen.
import serverless from 'serverless-http';
import { createApp } from '../../server/app.ts';
import type { SupabasePersistence } from '../../server/db/persistence.ts';

interface AppBundle {
  handler: (event: unknown, context: unknown) => Promise<unknown>;
  persistence: SupabasePersistence | null;
}

// Static APK downloads are served by Netlify's CDN from dist/downloads; the function bundle
// does not include that folder, so point the status endpoint at the static URL explicitly.
if (!process.env.APK_DOWNLOAD_URL) process.env.APK_DOWNLOAD_URL = '/downloads/HeritageAR.apk';

let bundle: Promise<AppBundle> | null = null;

function getBundle(): Promise<AppBundle> {
  if (!bundle) {
    bundle = createApp()
      .then(({ app, persistence }) => ({
        handler: serverless(app, {
          // Netlify rewrites /api/* to /.netlify/functions/api/*; strip the function prefix so
          // Express sees the original /api/v1/... paths.
          basePath: '/.netlify/functions/api',
        }) as unknown as (event: unknown, context: unknown) => Promise<unknown>,
        persistence,
      }))
      .catch((err) => {
        bundle = null;
        throw err;
      });
  }
  return bundle;
}

export const handler = async (event: any, context: unknown): Promise<unknown> => {
  const { handler: lambdaHandler, persistence } = await getBundle();
  // body-parser (express.json) only reads the request stream when Content-Length or
  // Transfer-Encoding is present. Netlify's Lambda-compatible event can omit both, so derive
  // Content-Length from the event body before handing it to serverless-http.
  if (event && typeof event === 'object' && typeof event.body === 'string') {
    const headers: Record<string, string> = event.headers ?? {};
    const hasLength = Object.keys(headers).some(
      (k) => k.toLowerCase() === 'content-length' || k.toLowerCase() === 'transfer-encoding',
    );
    if (!hasLength) {
      const length = event.isBase64Encoded
        ? Buffer.byteLength(event.body, 'base64')
        : Buffer.byteLength(event.body, 'utf8');
      headers['content-length'] = String(length);
      event.headers = headers;
    }
  }
  try {
    const response = await lambdaHandler(event, context);
    if (persistence) await persistence.flush();
    return response;
  } catch (err) {
    if (persistence) await persistence.flush().catch(() => undefined);
    throw err;
  }
};

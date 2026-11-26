import http from 'node:http';
import { fileURLToPath } from 'node:url';
import { resolve, dirname } from 'node:path';
import { randomUUID } from 'node:crypto';
import { createStaticHandler } from './lib/static.mjs';
import { analyze, normalize } from './public/engine.js';
import { refineWithGemini } from './lib/gemini.mjs';
import {
  HttpError,
  sendJson,
  readJson,
  createRateLimiter,
  createConcurrencyGate,
  validateRefinementRequest,
} from './lib/http.mjs';

const PUBLIC_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), 'public');
function validateInput(value) {
  try {
    return normalize(value);
  } catch (error) {
    throw new HttpError(400, error.message);
  }
}

/** Each server owns its configuration and limiter; tests never mutate process.env. */
export function createServer({
  apiKey = process.env.GEMINI_API_KEY || '',
  model = process.env.GEMINI_MODEL || 'gemini-2.5-flash',
  fetchImpl = fetch,
  rateLimiter = createRateLimiter(),
  globalLimiter = createRateLimiter({ limit: 30 }),
  acquireSlot = createConcurrencyGate(2),
  onError = () => {},
} = {}) {
  const serveStatic = createStaticHandler(PUBLIC_ROOT);
  async function route(request, response) {
    const url = new URL(request.url, 'http://localhost');
    if (url.pathname === '/healthz' || url.pathname === '/api/config') {
      if (request.method !== 'GET') throw new HttpError(405, 'Use GET.');
      const value =
        url.pathname === '/healthz' ? { status: 'ok' } : { aiEnabled: Boolean(apiKey), model };
      return sendJson(response, 200, value);
    }
    if (url.pathname === '/api/refine') {
      validateRefinementRequest(request);
      if (!rateLimiter(request.socket.remoteAddress) || !globalLimiter('all')) {
        return sendJson(
          response,
          429,
          { error: 'Too many requests. Try again in a minute.' },
          { 'Retry-After': '60' },
        );
      }
      const input = validateInput(await readJson(request));
      if (!apiKey)
        throw new HttpError(
          503,
          'AI refinement is not configured. Local mode works without a key.',
        );
      const report = analyze(input);
      const release = acquireSlot();
      const controller = new AbortController();
      const disconnected = () => {
        if (!response.writableEnded) controller.abort();
      };
      response.once('close', disconnected);
      let prompt;
      try {
        prompt = await refineWithGemini(input, {
          apiKey,
          model,
          fetchImpl,
          signal: controller.signal,
        });
      } finally {
        response.off('close', disconnected);
        release();
      }
      if (response.destroyed) return;
      return sendJson(response, 200, { ...report, mode: 'gemini', model, prompt });
    }
    if (url.pathname.startsWith('/api/')) throw new HttpError(404, 'Not found.');
    return serveStatic(request, response, url.pathname);
  }

  const server = http.createServer(async (request, response) => {
    const requestId = randomUUID();
    response.setHeader('X-Request-Id', requestId);
    try {
      await route(request, response);
    } catch (error) {
      if (response.destroyed) return;
      if (response.headersSent) return response.end();
      const status = error instanceof HttpError ? error.status : 500;
      if (status === 500) {
        try {
          onError({ event: 'request_error', requestId, status });
        } catch {
          /* Logging must not affect the response. */
        }
      }
      sendJson(response, status, {
        error: status === 500 ? 'Something went wrong.' : error.message,
        requestId,
      });
    }
  });
  server.requestTimeout = 30_000;
  server.headersTimeout = 15_000;
  return server;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.PORT || 8080);
  if (!Number.isInteger(port) || port < 1 || port > 65535)
    throw new Error('PORT must be an integer between 1 and 65535.');
  const server = createServer({ onError: (event) => console.error(JSON.stringify(event)) });
  server.on('error', (error) => {
    console.error(`Server could not start (${error.code || 'unknown'}).`);
    process.exitCode = 1;
  });
  server.listen(port, '0.0.0.0', () =>
    console.log(`PromptPilot ready at http://localhost:${port}`),
  );
  let stopping = false;
  function shutdown() {
    if (stopping) return;
    stopping = true;
    server.close(() => process.exit(0));
    setTimeout(() => {
      server.closeAllConnections();
      process.exit(1);
    }, 10_000).unref();
  }
  process.once('SIGTERM', shutdown);
  process.once('SIGINT', shutdown);
}

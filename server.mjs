import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { resolve, dirname, extname } from 'node:path';
import { analyze, normalize } from './public/engine.js';
import { refineWithGemini } from './lib/gemini.mjs';
import {
  HttpError,
  SECURITY_HEADERS,
  sendJson,
  readJson,
  createRateLimiter,
  validateRefinementRequest,
} from './lib/http.mjs';

const PUBLIC_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), 'public');
const STATIC_FILES = Object.freeze({
  '/': 'index.html',
  '/index.html': 'index.html',
  '/app.js': 'app.js',
  '/engine.js': 'engine.js',
  '/history.js': 'history.js',
  '/style.css': 'style.css',
  '/favicon.svg': 'favicon.svg',
});
const CONTENT_TYPES = Object.freeze({
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
});

function validateInput(value) {
  try {
    return normalize(value);
  } catch (error) {
    throw new HttpError(400, error.message);
  }
}

async function serveStatic(request, response, pathname) {
  if (!['GET', 'HEAD'].includes(request.method)) {
    throw new HttpError(405, 'Method not allowed.');
  }
  let path;
  try {
    path = decodeURIComponent(pathname);
  } catch {
    throw new HttpError(400, 'Invalid path.');
  }
  if (!Object.hasOwn(STATIC_FILES, path)) throw new HttpError(404, 'Not found.');
  const filename = STATIC_FILES[path];
  const content = await readFile(resolve(PUBLIC_ROOT, filename));
  response.writeHead(200, {
    ...SECURITY_HEADERS,
    'Content-Type': CONTENT_TYPES[extname(filename)],
    'Cache-Control': 'no-cache',
  });
  response.end(request.method === 'HEAD' ? undefined : content);
}

/** Each server owns its configuration and limiter; tests never mutate process.env. */
export function createServer({
  apiKey = process.env.GEMINI_API_KEY || '',
  model = process.env.GEMINI_MODEL || 'gemini-2.5-flash',
  fetchImpl = fetch,
  rateLimiter = createRateLimiter(),
} = {}) {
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
      if (!rateLimiter(request.socket.remoteAddress)) {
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
      const prompt = await refineWithGemini(input, { apiKey, model, fetchImpl });
      return sendJson(response, 200, { ...report, mode: 'gemini', model, prompt });
    }
    if (url.pathname.startsWith('/api/')) throw new HttpError(404, 'Not found.');
    return serveStatic(request, response, url.pathname);
  }

  const server = http.createServer(async (request, response) => {
    try {
      await route(request, response);
    } catch (error) {
      if (response.headersSent) return response.end();
      const status = error instanceof HttpError ? error.status : 500;
      sendJson(response, status, {
        error: status === 500 ? 'Something went wrong.' : error.message,
      });
    }
  });
  server.requestTimeout = 30_000;
  server.headersTimeout = 15_000;
  return server;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.PORT) || 8080;
  createServer().listen(port, '0.0.0.0', () =>
    console.log(`PromptPilot ready at http://localhost:${port}`),
  );
}

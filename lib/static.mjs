import { readFile } from 'node:fs/promises';
import { resolve, extname } from 'node:path';
import { createHash } from 'node:crypto';
import { HttpError, SECURITY_HEADERS } from './http.mjs';

const FILES = Object.freeze({
  '/': 'index.html',
  '/index.html': 'index.html',
  '/app.js': 'app.js',
  '/engine.js': 'engine.js',
  '/history.js': 'history.js',
  '/reports.js': 'reports.js',
  '/storage.js': 'storage.js',
  '/api.js': 'api.js',
  '/views.js': 'views.js',
  '/style.css': 'style.css',
  '/favicon.svg': 'favicon.svg',
});
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
};

/** Explicit allowlist and conditional caching. Each server owns an immutable release cache. */
export function createStaticHandler(root) {
  const cache = new Map();
  async function asset(filename) {
    if (!cache.has(filename)) {
      cache.set(
        filename,
        readFile(resolve(root, filename)).then((content) => ({
          content,
          etag: `"${createHash('sha256').update(content).digest('hex')}"`,
        })),
      );
    }
    try {
      return await cache.get(filename);
    } catch (error) {
      cache.delete(filename);
      throw error;
    }
  }
  return async function serveStatic(request, response, pathname) {
    if (!['GET', 'HEAD'].includes(request.method)) throw new HttpError(405, 'Method not allowed.');
    let path;
    try {
      path = decodeURIComponent(pathname);
    } catch {
      throw new HttpError(400, 'Invalid path.');
    }
    if (!Object.hasOwn(FILES, path)) throw new HttpError(404, 'Not found.');
    const filename = FILES[path];
    const { content, etag } = await asset(filename);
    const headers = {
      ...SECURITY_HEADERS,
      ETag: etag,
      'Content-Type': TYPES[extname(filename)],
      'Cache-Control': 'no-cache',
    };
    if (
      (request.headers['if-none-match'] || '').split(',').some((value) => value.trim() === etag)
    ) {
      response.writeHead(304, headers);
      response.end();
      return;
    }
    response.writeHead(200, { ...headers, 'Content-Length': content.byteLength });
    response.end(request.method === 'HEAD' ? undefined : content);
  };
}

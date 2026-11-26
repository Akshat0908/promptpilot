import { readdir, readFile } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';

async function files(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const nested = await Promise.all(
    entries.map((entry) =>
      entry.isDirectory()
        ? files(resolve(directory, entry.name))
        : [resolve(directory, entry.name)],
    ),
  );
  return nested.flat();
}
const sourceFiles = [
  'server.mjs',
  ...(await Promise.all(['public', 'lib', 'scripts', 'test'].map(files))).flat(),
];
for (const path of sourceFiles.filter((path) => /\.(m?js)$/.test(path))) {
  const result = spawnSync(process.execPath, ['--check', path], { encoding: 'utf8' });
  if (result.status !== 0) throw new Error(result.stderr || `Syntax validation failed: ${path}`);
}
// Keep release assets self-contained and avoid accidentally reintroducing third-party scripts.
const html = await readFile('public/index.html', 'utf8');
if (/<script[^>]+src=["']https?:/i.test(html))
  throw new Error('External script assets are not allowed.');
for (const match of html.matchAll(/\bid="([^"]+)"/g)) {
  const id = match[1];
  const duplicates = [...html.matchAll(/\bid="([^"]+)"/g)].filter((item) => item[1] === id);
  if (duplicates.length > 1) throw new Error(`Duplicate HTML id: ${id}`);
}
console.log('All JavaScript syntax and release asset checks passed.');

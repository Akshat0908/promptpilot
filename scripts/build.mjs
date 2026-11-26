import { cp, mkdir, rm, readFile, writeFile } from 'node:fs/promises';
await rm(new URL('../dist/', import.meta.url), { recursive: true, force: true });
await mkdir(new URL('../dist/', import.meta.url), { recursive: true });
await cp(new URL('../public/', import.meta.url), new URL('../dist/', import.meta.url), {
  recursive: true,
});
console.log('Static build ready in dist/. Optional Gemini API requires the Node server.');

const indexPath = new URL('../dist/index.html', import.meta.url);
const html = await readFile(indexPath, 'utf8');
await writeFile(
  indexPath,
  html.replace(
    'name="promptpilot-mode" content="server"',
    'name="promptpilot-mode" content="static"',
  ),
);

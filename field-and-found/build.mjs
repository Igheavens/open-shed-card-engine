import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises';
import { build } from 'esbuild';
import { fileURLToPath } from 'node:url';

const fromRoot = path => new URL(path, import.meta.url);
const read = path => readFile(fromRoot(path), 'utf8');
const assetTypes = {
  'index.html': 'text/html; charset=utf-8',
  'shop.css': 'text/css; charset=utf-8',
  'shop.js': 'text/javascript; charset=utf-8',
  'practice-chat.js': 'text/javascript; charset=utf-8',
  'catalogue.mjs': 'text/javascript; charset=utf-8'
};
const assets = {};
for (const [name, contentType] of Object.entries(assetTypes)) {
  assets['/' + name] = { contentType, body: await read('public/' + name) };
}
assets['/'] = assets['/index.html'];
const graph = await build({
  entryPoints: [fileURLToPath(fromRoot('read-graph.mjs'))],
  bundle: true,
  format: 'esm',
  write: false
});
assets['/read-graph.js'] = { contentType: assetTypes['shop.js'], body: graph.outputFiles[0].text };

const modules = await Promise.all(['public/catalogue.mjs', 'mcp.mjs', 'auth.mjs', 'worker.mjs'].map(read));
const source = ['const storefrontAssets = ' + JSON.stringify(assets) + ';', ...modules].join('\n\n');
await mkdir(fromRoot('dist/server/'), { recursive: true });
await mkdir(fromRoot('dist/.openai/'), { recursive: true });
await writeFile(fromRoot('dist/server/index.js'), source);
await copyFile(fromRoot('.openai/hosting.json'), fromRoot('dist/.openai/hosting.json'));

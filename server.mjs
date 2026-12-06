import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname } from 'node:path';
import { fileURLToPath } from 'node:url';

const files = new Set(['index.html', 'style.css', 'favicon.svg', 'app.js', 'icons.js', 'scene.js', 'characters.js', 'fx.js', 'game.js', 'brain.js', 'rules.js']);
const types = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml' };
const port = Number(process.env.PORT ?? 4173);
createServer(async (request, response) => {
  const path = request.url?.split('?')[0].slice(1) || 'index.html';
  if (path === 'favicon.ico') { response.writeHead(204).end(); return; }
  if (!files.has(path)) { response.writeHead(404).end(); return; }
  const file = fileURLToPath(new URL(path, import.meta.url));
  const size = await stat(file).then(info => info.size, () => 0);
  if (!size) { response.writeHead(404).end(); return; }
  response.writeHead(200, { 'Content-Type': `${types[extname(file)]}; charset=utf-8`, 'Content-Length': size });
  if (request.method === 'HEAD') response.end();
  else createReadStream(file).pipe(response);
}).listen(port, '127.0.0.1', () => console.log(`Synapse Arena · http://127.0.0.1:${port}`));

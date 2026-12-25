import { createReadStream, existsSync } from 'node:fs';
import { createServer } from 'node:http';

const types = { html: 'text/html', js: 'text/javascript', css: 'text/css' };
createServer(({ url }, response) => {
  const name = url === '/' ? 'index.html' : url.slice(1);
  const file = new URL(`dist/e2e/browser/${name}`, import.meta.url);
  if (!/^[\w-]+\.\w+$/.test(name) || !existsSync(file)) return response.writeHead(404).end();
  response.writeHead(200, { 'content-type': types[name.split('.').at(-1)] ?? 'application/octet-stream' });
  createReadStream(file).pipe(response);
}).listen(4321, '127.0.0.1');

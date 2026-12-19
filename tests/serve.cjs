// Lokalny serwer zbliżony do Cloudflare Pages: kompresja, cache, 404.html.
const http = require('http'), fs = require('fs'), path = require('path'), zlib = require('zlib');
const root = process.argv[2], port = +process.argv[3];
const types = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.xml': 'application/xml; charset=utf-8', '.txt': 'text/plain; charset=utf-8' };
http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
  let f = path.join(root, p), status = 200;
  if (!fs.existsSync(f) && fs.existsSync(f + '.html')) f += '.html';
  if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { f = path.join(root, '404.html'); status = 404; }
  let body = fs.readFileSync(f); const ext = path.extname(f);
  const h = { 'Content-Type': types[ext] || 'application/octet-stream', 'Cache-Control': ext === '.html' ? 'no-cache' : 'public, max-age=14400' };
  if (/br/.test(req.headers['accept-encoding'] || '') && /text|javascript|xml|svg|css/.test(h['Content-Type'])) { body = zlib.brotliCompressSync(body); h['Content-Encoding'] = 'br'; }
  res.writeHead(status, h); res.end(body);
}).listen(port, '127.0.0.1');

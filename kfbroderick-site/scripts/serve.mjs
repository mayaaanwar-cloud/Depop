/**
 * Local preview server: `npm run preview` → http://localhost:4321
 * Mirrors the live host: clean URLs, trailing slashes, the 404 page,
 * the old-Wix redirects in dist/_redirects, and a stand-in for form posts.
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import zlib from 'node:zlib';

const DIST = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'dist');
const PORT = Number(process.env.PORT) || 4321;
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript',
  '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.xml': 'application/xml',
  '.txt': 'text/plain', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.webp': 'image/webp', '.woff2': 'font/woff2', '.ico': 'image/x-icon',
};

const rules = fs.existsSync(path.join(DIST, '_redirects'))
  ? fs.readFileSync(path.join(DIST, '_redirects'), 'utf8').split('\n')
      .filter((l) => l.trim() && !l.startsWith('#'))
      .map((l) => { const [from, to, status] = l.trim().split(/\s+/); return { from, to, status: Number(status) }; })
  : [];

let currentReq;
const send = (res, status, file) => {
  const type = TYPES[path.extname(file)] || 'application/octet-stream';
  const headers = { 'Content-Type': type };
  if (/^\/(assets|images)\//.test(path.relative(DIST, file).replace(/^/, '/'))) headers['Cache-Control'] = 'public, max-age=31536000, immutable';
  const gzip = /text|javascript|json|xml|svg/.test(type) && /gzip/.test(currentReq?.headers['accept-encoding'] || '');
  if (gzip) headers['Content-Encoding'] = 'gzip';
  res.writeHead(status, headers);
  const stream = fs.createReadStream(file);
  (gzip ? stream.pipe(zlib.createGzip()) : stream).pipe(res);
};

http.createServer((req, res) => {
  currentReq = req;
  const url = new URL(req.url, 'http://x');
  if (req.method === 'POST') { req.resume(); req.on('end', () => { res.writeHead(200); res.end('ok'); }); return; }

  for (const r of rules) {
    const hit = r.from.endsWith('*') ? url.pathname.startsWith(r.from.slice(0, -1)) : url.pathname === r.from;
    if (!hit) continue;
    if (r.status === 301 || r.status === 302) { res.writeHead(r.status, { Location: r.to }); return res.end(); }
    return send(res, r.status, path.join(DIST, r.to));
  }

  const p = path.normalize(path.join(DIST, decodeURIComponent(url.pathname)));
  if (!p.startsWith(DIST)) { res.writeHead(400); return res.end(); }
  if (fs.existsSync(p) && fs.statSync(p).isFile()) return send(res, 200, p);
  if (fs.existsSync(path.join(p, 'index.html'))) {
    if (!url.pathname.endsWith('/')) { res.writeHead(301, { Location: url.pathname + '/' + url.search }); return res.end(); }
    return send(res, 200, path.join(p, 'index.html'));
  }
  send(res, 404, path.join(DIST, '404.html'));
}).listen(PORT, () => console.log(`Preview: http://localhost:${PORT}`));

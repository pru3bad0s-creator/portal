'use strict';

const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

const HOST = '0.0.0.0';
const PORT = Number.parseInt(process.env.PORT || '8080', 10);
const ROOT = path.join(__dirname, 'public');
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon'
};

function decodeHtml(value) {
  return value
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([\da-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)));
}

function cleanHtml(value) {
  return decodeHtml(value
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim());
}

async function searchWeb(query) {
  const endpoint = 'https://html.duckduckgo.com/html/?q=' + encodeURIComponent(query);
  const response = await fetch(endpoint, {
    headers: {
      'user-agent': 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/120 Safari/537.36',
      'accept': 'text/html,application/xhtml+xml',
      'accept-language': 'es-PE,es;q=0.9,en;q=0.7'
    },
    signal: AbortSignal.timeout(15000)
  });

  if (!response.ok) throw new Error('Proveedor de búsqueda HTTP ' + response.status);
  const html = await response.text();
  if (/anomaly-modal|bots use duckduckgo|select all squares/i.test(html)) {
    throw new Error('El proveedor limitó temporalmente la consulta.');
  }

  const results = [];
  const pattern = /<a\b(?=[^>]*class=["'][^"']*result__a)[^>]*>([\s\S]*?)<\/a>/gi;

  for (const match of html.matchAll(pattern)) {
    const hrefMatch = match[0].match(/href=["']([^"']+)["']/i);
    if (!hrefMatch) continue;

    try {
      const rawHref = decodeHtml(hrefMatch[1]);
      const parsedHref = new URL(rawHref, 'https://html.duckduckgo.com');
      const destination = parsedHref.searchParams.get('uddg') || parsedHref.href;
      const target = new URL(destination);

      if (!['http:', 'https:'].includes(target.protocol)) continue;
      if (/(^|\.)duckduckgo\.com$/i.test(target.hostname)) continue;

      const title = cleanHtml(match[1]);
      if (!title || results.some(item => item.url === target.href)) continue;

      const tail = html.slice(match.index + match[0].length, match.index + match[0].length + 3000);
      const snippetMatch = tail.match(/class=["'][^"']*result__snippet[^"']*["'][^>]*>([\s\S]*?)<\/div>/i);
      results.push({
        title,
        url: target.href,
        snippet: snippetMatch ? cleanHtml(snippetMatch[1]) : ''
      });
      if (results.length >= 10) break;
    } catch (_) {
      // Ignora enlaces malformados del proveedor y conserva los demás resultados.
    }
  }

  return results;
}

const server = http.createServer(async (req, res) => {
  const requestUrl = new URL(req.url, 'http://localhost');
  const pathname = requestUrl.pathname;

  if (req.method === 'GET' && pathname === '/healthz') {
    res.writeHead(200, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
    return res.end(JSON.stringify({ ok: true, service: 'homedroid-browser', version: '1.3.0' }));
  }

  if (req.method === 'GET' && pathname === '/api/search') {
    const query = (requestUrl.searchParams.get('q') || '').trim().slice(0, 200);
    if (!query) {
      res.writeHead(400, { 'content-type': 'application/json; charset=utf-8' });
      return res.end(JSON.stringify({ error: 'Escribe algo para buscar.' }));
    }

    try {
      const results = await searchWeb(query);
      res.writeHead(200, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
      return res.end(JSON.stringify({ query, results }));
    } catch (error) {
      console.error('Search error:', error.message);
      res.writeHead(502, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
      return res.end(JSON.stringify({
        error: 'No se pudo consultar el buscador. Comprueba la conexión a Internet de HomeDroid e inténtalo nuevamente.'
      }));
    }
  }

  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, { allow: 'GET, HEAD', 'content-type': 'text/plain; charset=utf-8' });
    return res.end('Method not allowed');
  }

  let requested;
  try {
    requested = pathname === '/' ? '/index.html' : decodeURIComponent(pathname);
  } catch (_) {
    res.writeHead(400, { 'content-type': 'text/plain; charset=utf-8' });
    return res.end('Bad request');
  }

  const file = path.resolve(ROOT, '.' + requested);
  if (file !== ROOT && !file.startsWith(ROOT + path.sep)) {
    res.writeHead(403);
    return res.end('Forbidden');
  }

  fs.readFile(file, (error, body) => {
    if (error) {
      res.writeHead(error.code === 'ENOENT' ? 404 : 500, { 'content-type': 'text/plain; charset=utf-8' });
      return res.end(error.code === 'ENOENT' ? 'Not found' : 'Server error');
    }

    res.writeHead(200, {
      'content-type': TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream',
      'cache-control': path.extname(file) === '.html' ? 'no-cache' : 'public, max-age=3600',
      'x-content-type-options': 'nosniff',
      'referrer-policy': 'no-referrer'
    });
    if (req.method === 'HEAD') return res.end();
    res.end(body);
  });
});

server.listen(PORT, HOST, () => {
  console.log(`HomeDroid Browser listening on http://${HOST}:${PORT}`);
});

function shutdown() {
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(1), 5000).unref();
}
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);

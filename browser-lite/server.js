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

async function searchBing(query, page = 1) {
  const endpoint = 'https://www.bing.com/search?format=rss&first=' + (((page - 1) * 20) + 1) + '&q=' + encodeURIComponent(query);
  const response = await fetch(endpoint, {
    headers: {
      'user-agent': 'Mozilla/5.0 (Linux; Android 10) AppleWebKit/537.36 Chrome/120 Mobile Safari/537.36',
      'accept': 'application/rss+xml,application/xml,text/xml;q=0.9,*/*;q=0.8',
      'accept-language': 'es-PE,es;q=0.9,en;q=0.7'
    },
    signal: AbortSignal.timeout(12000)
  });
  if (!response.ok) throw new Error('Bing HTTP ' + response.status);
  const xml = await response.text();
  const items = [...xml.matchAll(/<item\b[^>]*>([\s\S]*?)<\/item>/gi)];
  const results = [];
  const tag = (block, name) => {
    const match = block.match(new RegExp('<' + name + '(?:\\s[^>]*)?>([\\s\\S]*?)<\\/' + name + '>', 'i'));
    if (!match) return '';
    return match[1].replace(/^<!\[CDATA\[([\s\S]*)\]\]>$/, '$1').trim();
  };
  for (const item of items) {
    const block = item[1];
    const title = cleanHtml(tag(block, 'title'));
    const url = decodeHtml(tag(block, 'link')).trim();
    const snippet = cleanHtml(tag(block, 'description'));
    try {
      const parsed = new URL(url);
      if (!title || !['http:', 'https:'].includes(parsed.protocol)) continue;
      if (results.some(result => result.url === parsed.href)) continue;
      results.push({ title, url: parsed.href, snippet });
      if (results.length >= 20) break;
    } catch (_) {}
  }
  if (results.length < 20) {
    try {
      const htmlResponse = await fetch('https://www.bing.com/search?q=' + encodeURIComponent(query) + '&count=20&first=' + (((page - 1) * 20) + 1), {
        headers: {
          'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131 Safari/537.36',
          'accept': 'text/html,application/xhtml+xml',
          'accept-language': 'es-PE,es;q=0.9,en;q=0.7'
        },
        signal: AbortSignal.timeout(12000)
      });
      if (htmlResponse.ok) {
        const html = await htmlResponse.text();
        const blocks = [...html.matchAll(/<li\b[^>]*class=["'][^"']*b_algo[^"']*["'][^>]*>([\s\S]*?)<\/li>/gi)];
        for (const match of blocks) {
          const block = match[1];
          const link = block.match(/<h2[^>]*>\s*<a[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/i);
          if (!link) continue;
          try {
            const parsed = new URL(decodeHtml(link[1]));
            if (!['http:', 'https:'].includes(parsed.protocol)) continue;
            const title = cleanHtml(link[2]);
            const snippetMatch = block.match(/<p[^>]*>([\s\S]*?)<\/p>/i);
            if (title && !results.some(item => item.url === parsed.href)) {
              results.push({ title, url: parsed.href, snippet: snippetMatch ? cleanHtml(snippetMatch[1]) : '' });
            }
          } catch (_) {}
        }
      }
    } catch (error) {
      console.error('Bing HTML fallback error:', error.message);
    }
  }
  if (!results.length) throw new Error('Bing no devolvió resultados RSS ni HTML válidos');
  return results.slice(0, 20);
}

async function searchDuckDuckGo(query, page = 1) {
  const endpoint = 'https://html.duckduckgo.com/html/?s=' + ((page - 1) * 20) + '&q=' + encodeURIComponent(query);
  const response = await fetch(endpoint, {
    headers: {
      'user-agent': 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/120 Safari/537.36',
      'accept': 'text/html,application/xhtml+xml',
      'accept-language': 'es-PE,es;q=0.9,en;q=0.7'
    },
    signal: AbortSignal.timeout(12000)
  });
  if (!response.ok) throw new Error('DuckDuckGo HTTP ' + response.status);
  const html = await response.text();
  if (/anomaly-modal|bots use duckduckgo|select all squares/i.test(html)) {
    throw new Error('DuckDuckGo limitó temporalmente la consulta');
  }
  const results = [];
  const pattern = /<a\b(?=[^>]*class=["'][^"']*result__a)[^>]*>([\s\S]*?)<\/a>/gi;
  for (const match of html.matchAll(pattern)) {
    const hrefMatch = match[0].match(/href=["']([^"']+)["']/i);
    if (!hrefMatch) continue;
    try {
      const parsedHref = new URL(decodeHtml(hrefMatch[1]), 'https://html.duckduckgo.com');
      const destination = parsedHref.searchParams.get('uddg') || parsedHref.href;
      const target = new URL(destination);
      if (!['http:', 'https:'].includes(target.protocol) || /(^|\.)duckduckgo\.com$/i.test(target.hostname)) continue;
      const title = cleanHtml(match[1]);
      if (!title || results.some(item => item.url === target.href)) continue;
      const tail = html.slice(match.index + match[0].length, match.index + match[0].length + 3000);
      const snippetMatch = tail.match(/class=["'][^"']*result__snippet[^"']*["'][^>]*>([\s\S]*?)<\/div>/i);
      results.push({ title, url: target.href, snippet: snippetMatch ? cleanHtml(snippetMatch[1]) : '' });
      if (results.length >= 20) break;
    } catch (_) {}
  }
  if (!results.length) throw new Error('DuckDuckGo no devolvió resultados válidos');
  return results;
}

async function searchWikipedia(query, page = 1) {
  const endpoint = 'https://es.wikipedia.org/w/api.php?action=query&list=search&srsearch='
    + encodeURIComponent(query) + '&srlimit=20&sroffset=' + ((page - 1) * 20) + '&format=json&utf8=1';
  const response = await fetch(endpoint, {
    headers: {
      'user-agent': 'HomeDroidBrowser/1.5 (integrated web search)',
      'accept': 'application/json'
    },
    signal: AbortSignal.timeout(12000)
  });
  if (!response.ok) throw new Error('Wikipedia API HTTP ' + response.status);
  const data = await response.json();
  const items = data && data.query && Array.isArray(data.query.search) ? data.query.search : [];
  const results = items.map(item => ({
    title: cleanHtml(item.title || ''),
    url: 'https://es.wikipedia.org/wiki/' + encodeURIComponent((item.title || '').replace(/ /g, '_')),
    snippet: cleanHtml(item.snippet || '')
  })).filter(item => item.title);
  if (!results.length) throw new Error('Wikipedia no devolvió resultados');
  return results;
}

const MALWARE_FEED_URL = 'https://urlhaus.abuse.ch/downloads/hostfile/';
const MALWARE_REFRESH_MS = 6 * 60 * 60 * 1000;
let blockedHosts = new Set();
let malwareFeedUpdatedAt = 0;
let malwareFeedAvailable = false;

async function refreshMalwareFeed() {
  try {
    const response = await fetch(MALWARE_FEED_URL, {
      headers: { 'user-agent': 'HomeDroidBrowser/1.6 (URLhaus threat feed)' },
      signal: AbortSignal.timeout(15000)
    });
    if (!response.ok) throw new Error('URLhaus HTTP ' + response.status);
    const body = await response.text();
    const next = new Set();
    for (const line of body.split(/\r?\n/)) {
      const value = line.trim();
      if (!value || value.startsWith('#')) continue;
      const parts = value.split(/\s+/);
      const host = (parts.length > 1 ? parts[parts.length - 1] : parts[0]).toLowerCase().replace(/^\*\./, '');
      if (host.includes('.') && !host.includes('/') && !host.includes(':')) next.add(host);
    }
    if (!next.size) throw new Error('El feed no contiene dominios válidos');
    blockedHosts = next;
    malwareFeedUpdatedAt = Date.now();
    malwareFeedAvailable = true;
    console.log('URLhaus threat feed loaded:', blockedHosts.size, 'hosts');
  } catch (error) {
    malwareFeedAvailable = false;
    console.error('URLhaus feed unavailable:', error.message);
  }
}

function isBlockedHost(hostname) {
  const host = hostname.toLowerCase().replace(/\.$/, '');
  for (const badHost of blockedHosts) {
    if (host === badHost || host.endsWith('.' + badHost)) return true;
  }
  return false;
}

async function searchWeb(query, page = 1) {
  const providers = [['Bing', searchBing], ['DuckDuckGo', searchDuckDuckGo], ['Wikipedia', searchWikipedia]];
  const settled = await Promise.allSettled(providers.map(([, search]) => search(query, page)));
  const results = [], used = [], errors = [];
  for (let index = 0; index < settled.length; index++) {
    const outcome = settled[index];
    if (outcome.status === 'fulfilled') {
      used.push(providers[index][0]);
      for (const item of outcome.value) {
        let url; try { url = new URL(item.url).href; } catch (_) { continue; }
        if (!results.some(existing => existing.url === url)) results.push({ ...item, url });
      }
    } else { errors.push(providers[index][0] + ': ' + outcome.reason.message); console.error('Search provider error:', errors[errors.length - 1]); }
  }
  if (!results.length) throw new Error(errors.join(' | ') || 'Ningún proveedor devolvió resultados.');
  return { results, providers: used, hasMore: page < 20 && settled.some(outcome => outcome.status === 'fulfilled' && outcome.value.length >= 20), pageSize: results.length, totalProviders: used.length, providerErrors: errors };
}

const server = http.createServer(async (req, res) => {
  const requestUrl = new URL(req.url, 'http://localhost');
  const pathname = requestUrl.pathname;

  if (req.method === 'GET' && pathname === '/api/check-url') {
    const raw = requestUrl.searchParams.get('url') || '';
    let target;
    try {
      target = new URL(raw);
      if (!['http:', 'https:'].includes(target.protocol)) throw new Error('Solo se permiten HTTP y HTTPS.');
    } catch (error) {
      res.writeHead(400, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
      return res.end(JSON.stringify({ safe: false, blocked: true, reason: error.message || 'URL no válida.' }));
    }
    if (isBlockedHost(target.hostname)) {
      res.writeHead(200, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
      return res.end(JSON.stringify({ safe: false, blocked: true, reason: 'El dominio figura en el feed de amenazas URLhaus.' }));
    }
    res.writeHead(200, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
    return res.end(JSON.stringify({
      safe: true,
      blocked: false,
      protection: malwareFeedAvailable ? 'active' : 'unavailable',
      checkedAt: malwareFeedUpdatedAt || null
    }));
  }

  if (req.method === 'GET' && pathname === '/healthz') {
    res.writeHead(200, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
    return res.end(JSON.stringify({ ok: true, service: 'homedroid-browser', version: '1.6.0', malwareProtection: malwareFeedAvailable ? 'active' : 'unavailable', blockedHosts: blockedHosts.size }));
  }

  if (req.method === 'GET' && pathname === '/api/search') {
    const query = (requestUrl.searchParams.get('q') || '').trim().slice(0, 200);
    if (!query) {
      res.writeHead(400, { 'content-type': 'application/json; charset=utf-8' });
      return res.end(JSON.stringify({ error: 'Escribe algo para buscar.' }));
    }

    try {
      const page = Math.max(1, Math.min(20, Number.parseInt(requestUrl.searchParams.get('page') || '1', 10) || 1));
      const search = await searchWeb(query, page);
      res.writeHead(200, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
      return res.end(JSON.stringify({ query, page, results: search.results, providers: search.providers, providerErrors: search.providerErrors, totalProviders: search.totalProviders, pageSize: search.pageSize, hasMore: search.hasMore }));
    } catch (error) {
      console.error('Search error:', error.message);
      res.writeHead(502, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
      return res.end(JSON.stringify({
        error: 'No se pudo conectar con los proveedores de búsqueda desde el servidor HomeDroid. Detalle: ' + error.message + '. Verifica DNS y salida HTTPS (TCP 443) desde el dispositivo.'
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

refreshMalwareFeed();
setInterval(refreshMalwareFeed, MALWARE_REFRESH_MS).unref();

server.listen(PORT, HOST, () => {
  console.log(`HomeDroid Browser listening on http://${HOST}:${PORT}`);
});

function shutdown() {
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(1), 5000).unref();
}
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);

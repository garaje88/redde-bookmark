import * as dns from 'node:dns';
import * as http from 'node:http';
import * as https from 'node:https';
import * as net from 'node:net';
import type { LookupFunction } from 'node:net';

/**
 * Error lanzado cuando una URL (o un redirect) apunta a un destino no permitido.
 */
export class UnsafeUrlError extends Error {}

// Rangos privados, loopback, link-local (incluye 169.254.169.254, metadata de GCP),
// CGNAT, multicast y reservados. Nunca deben ser alcanzables desde las funciones.
const blockedRanges = new net.BlockList();
for (const [network, prefix] of [
  ['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8],
  ['169.254.0.0', 16], ['172.16.0.0', 12], ['192.0.0.0', 24], ['192.0.2.0', 24],
  ['192.168.0.0', 16], ['198.18.0.0', 15], ['198.51.100.0', 24], ['203.0.113.0', 24],
  ['224.0.0.0', 4], ['240.0.0.0', 4]
] as const) {
  blockedRanges.addSubnet(network, prefix, 'ipv4');
}
for (const [network, prefix] of [
  ['::', 128], ['::1', 128], ['64:ff9b::', 96], ['100::', 64],
  ['2001:db8::', 32], ['fc00::', 7], ['fe80::', 10], ['ff00::', 8]
] as const) {
  blockedRanges.addSubnet(network, prefix, 'ipv6');
}

export function isPublicIp(address: string): boolean {
  const family = net.isIP(address);
  if (family === 0) return false;
  // IPv4 mapeada en IPv6 (::ffff:a.b.c.d): se evalúa como la IPv4 embebida.
  // No se usa ::ffff:0:0/96 en BlockList porque Node lo aplica también a toda IPv4.
  const mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/i.exec(address);
  if (mapped) return isPublicIp(mapped[1]);
  if (family === 6 && /^::ffff:/i.test(address)) return false;
  return !blockedRanges.check(address, family === 4 ? 'ipv4' : 'ipv6');
}

/**
 * Valida esquema, puerto y host literal. La resolución DNS se valida al conectar
 * (safeLookup), así que un DNS que cambie entre validación y conexión no sirve de bypass.
 */
export function assertSafeUrl(raw: string): URL {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new UnsafeUrlError('URL inválida');
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw new UnsafeUrlError('Esquema no permitido');
  }
  if (url.username || url.password) {
    throw new UnsafeUrlError('Credenciales en la URL no permitidas');
  }
  if (url.port && url.port !== '80' && url.port !== '443') {
    throw new UnsafeUrlError('Puerto no permitido');
  }
  const host = url.hostname.replace(/^\[|\]$/g, '');
  if (net.isIP(host) && !isPublicIp(host)) {
    throw new UnsafeUrlError('Destino no permitido');
  }
  return url;
}

export function isSafeHttpUrl(raw: unknown): raw is string {
  if (typeof raw !== 'string') return false;
  try {
    assertSafeUrl(raw);
    return true;
  } catch {
    return false;
  }
}

const safeLookup: LookupFunction = (hostname, options, callback) => {
  dns.lookup(hostname, { ...options, all: true }, (err, addresses) => {
    if (err) return callback(err, '', 0);
    const list = addresses as dns.LookupAddress[];
    if (!list.length || list.some((a) => !isPublicIp(a.address))) {
      return callback(new UnsafeUrlError('Destino no permitido'), '', 0);
    }
    if (options.all) return (callback as any)(null, list);
    callback(null, list[0].address, list[0].family);
  });
};

export interface SafeFetchOptions {
  timeoutMs?: number;
  maxBytes?: number;
  maxRedirects?: number;
}

export interface SafeFetchResult {
  finalUrl: string;
  contentType: string;
  body: string;
}

function requestOnce(url: URL, timeoutMs: number, maxBytes: number) {
  return new Promise<{ status: number; location?: string; contentType: string; body: string }>((resolve, reject) => {
    const client = url.protocol === 'https:' ? https : http;
    const req = client.request(url, {
      method: 'GET',
      lookup: safeLookup,
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; ReddeBookmark/1.0)',
        Accept: 'text/html,application/xhtml+xml'
      }
    }, (res) => {
      const status = res.statusCode ?? 0;
      const contentType = String(res.headers['content-type'] || '');
      if (status >= 300 && status < 400) {
        res.resume();
        return resolve({ status, location: res.headers.location, contentType, body: '' });
      }
      // Solo leemos HTML; el <head> está al principio, así que truncar es suficiente
      if (!/text\/html|application\/xhtml\+xml/i.test(contentType)) {
        res.destroy();
        return resolve({ status, contentType, body: '' });
      }
      const chunks: Buffer[] = [];
      let size = 0;
      const finish = () => resolve({ status, contentType, body: Buffer.concat(chunks).toString('utf8') });
      res.on('data', (chunk: Buffer) => {
        const remaining = maxBytes - size;
        chunks.push(remaining < chunk.length ? chunk.subarray(0, remaining) : chunk);
        size += chunk.length;
        if (size >= maxBytes) {
          res.destroy();
          finish();
        }
      });
      res.on('end', finish);
      res.on('error', reject);
    });
    req.setTimeout(timeoutMs, () => req.destroy(new Error('Tiempo de espera agotado')));
    req.on('error', reject);
    req.end();
  });
}

/**
 * GET de una URL pública con validación de destino en cada salto, límite de tiempo
 * por petición, tamaño máximo de respuesta y redirects manuales acotados.
 */
export async function safeFetch(raw: string, options: SafeFetchOptions = {}): Promise<SafeFetchResult> {
  const { timeoutMs = 8000, maxBytes = 1_000_000, maxRedirects = 3 } = options;
  let url = assertSafeUrl(raw);
  for (let hop = 0; hop <= maxRedirects; hop++) {
    const res = await requestOnce(url, timeoutMs, maxBytes);
    if (res.status >= 300 && res.status < 400) {
      if (!res.location) return { finalUrl: url.toString(), contentType: res.contentType, body: '' };
      url = assertSafeUrl(new URL(res.location, url).toString());
      continue;
    }
    return { finalUrl: url.toString(), contentType: res.contentType, body: res.body };
  }
  throw new Error('Demasiados redirects');
}

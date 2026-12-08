import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Response, SidecarApp } from 'sidecar_sdk';
import {
  getStatus,
  listArtifacts,
  readArtifact,
  setEnabled,
  setMode,
} from './state-manager.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const NO_STORE_HEADERS = { 'Cache-Control': 'no-store, no-cache, must-revalidate' };
const LOCAL_HOST_RE = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i;

function isLocalRequest(req) {
  const headers = req?.headers;
  if (!headers) return true;
  const host = String(headers.host || headers.Host || '').trim();
  if (host && !LOCAL_HOST_RE.test(host)) return false;
  const origin = String(headers.origin || headers.Origin || '').trim();
  if (origin) {
    try {
      const parsed = new URL(origin);
      if (!LOCAL_HOST_RE.test(parsed.host)) return false;
    } catch {
      return false;
    }
  }
  return true;
}

function jsonResponse(payload, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    contentType: 'application/json; charset=utf-8',
    headers: NO_STORE_HEADERS,
  });
}

async function readAsset(filename) {
  return fs.readFile(path.join(__dirname, filename), 'utf8');
}

function withLocalGuard(handler) {
  return async (data, req) => {
    if (!isLocalRequest(req)) {
      return jsonResponse({ error: 'Forbidden host or origin' }, 403);
    }
    try {
      const result = await handler(data, req);
      return jsonResponse(result, 200);
    } catch (err) {
      const status = Number.isInteger(err?.statusCode) ? err.statusCode : 500;
      return jsonResponse({ error: err?.message || 'Internal error' }, status);
    }
  };
}

const app = new SidecarApp();

app.page('/', async () => new Response(await readAsset('index.html'), {
  contentType: 'text/html; charset=utf-8',
  headers: NO_STORE_HEADERS,
}));

app.page('/styles.css', async () => new Response(await readAsset('styles.css'), {
  contentType: 'text/css; charset=utf-8',
  headers: NO_STORE_HEADERS,
}));

app.page('/app.js', async () => new Response(await readAsset('app.js'), {
  contentType: 'application/javascript; charset=utf-8',
  headers: NO_STORE_HEADERS,
}));

app.api('/api/status', withLocalGuard(async () => getStatus()), 'GET');
app.api('/api/toggle', withLocalGuard(async (data) => setEnabled(Boolean(data?.enabled))), 'POST');
app.api('/api/mode', withLocalGuard(async (data) => setMode(data?.mode)), 'POST');
app.api('/api/artifacts', withLocalGuard(async () => ({ items: await listArtifacts() })), 'GET');
app.api('/api/artifact', withLocalGuard(async (data) => readArtifact(data?.id)), 'GET');

app.run();

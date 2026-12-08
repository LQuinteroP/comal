// COMAL · base de datos compartida (Netlify Functions + Netlify Blobs)
// Todos los dispositivos leen y escriben el mismo estado. Los cambios llegan como
// altas/bajas por elemento y se fusionan con escritura condicional (etag), así dos
// pedidos hechos al mismo tiempo desde celulares distintos no se pisan.
import { getStore } from '@netlify/blobs';

const KEY = 'state';
// colección → campo que identifica a cada elemento (null = objeto clave/valor)
const COLLECTIONS = { users: 'id', products: 'id', branches: 'id', coupons: 'code', orders: 'id', outbox: 'id', locks: null };
const MAX_BODY = 512 * 1024;
const MAX_STATE = 4 * 1024 * 1024;

let storeName = 'comal';
const json = (body, status = 200) => new Response(JSON.stringify(body), {
  status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-comal-store': storeName }
});

function clean(data) {
  const out = {};
  for (const k of Object.keys(COLLECTIONS)) {
    const v = data && data[k];
    out[k] = COLLECTIONS[k] ? (Array.isArray(v) ? v : []) : (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
  }
  return out;
}

function applyChanges(data, changes, conflicts) {
  for (const [k, ch] of Object.entries(changes || {})) {
    if (!(k in COLLECTIONS) || !ch || typeof ch !== 'object') continue;
    const idf = COLLECTIONS[k];
    if (!idf) {
      const obj = Object.assign({}, data[k]);
      for (const [kk, vv] of Object.entries(ch.set || {})) obj[kk] = vv;
      for (const kk of ch.del || []) delete obj[kk];
      data[k] = obj;
      continue;
    }
    let list = data[k].slice();
    const del = new Set((ch.del || []).map(String));
    if (del.size) list = list.filter(x => !del.has(String(x[idf])));
    const front = [];
    for (const item of ch.up || []) {
      if (!item || typeof item !== 'object' || Array.isArray(item) || item[idf] == null) continue;
      const { _front, _prev, ...val } = item;
      const i = list.findIndex(x => String(x[idf]) === String(val[idf]));
      const same = i >= 0 && JSON.stringify(list[i]) === JSON.stringify(val);
      if (same) continue;
      // Concurrencia optimista: el cambio se hizo sobre una versión del elemento (_prev).
      // Si otro dispositivo lo cambió antes, se rechaza y el cliente recibe la versión vigente.
      const stale = typeof _prev === 'string' ? (i < 0 || hash(JSON.stringify(list[i])) !== _prev) : i >= 0;
      if (stale) { conflicts.push(k + ':' + val[idf]); continue; }
      if (i >= 0) list[i] = val; else if (_front) front.push(val); else list.push(val);
    }
    data[k] = front.concat(list);
  }
  return data;
}

// FNV-1a de 32 bits: el cliente calcula el mismo valor sobre el mismo JSON
function hash(s) {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  return (h >>> 0).toString(36);
}

export default async (req, context) => {
  // Las versiones de prueba (draft) usan su propia base para no tocar la del sitio publicado
  const prod = context && context.deploy ? context.deploy.context === 'production' : true;
  storeName = prod ? 'comal' : 'comal-test';
  const store = getStore({ name: storeName, consistency: 'strong' });

  if (req.method === 'GET') {
    const since = new URL(req.url).searchParams.get('rev');
    if (since) {
      const meta = await store.getMetadata(KEY);
      const rev = meta && meta.metadata ? meta.metadata.rev : 0;
      if (String(rev) === since) return json({ rev, same: true });
    }
    const cur = await store.getWithMetadata(KEY, { type: 'json' });
    if (!cur) return json({ rev: 0, data: null });
    return json({ rev: cur.metadata.rev, data: cur.data });
  }

  if (req.method !== 'POST') return json({ error: 'Método no permitido' }, 405);
  const text = await req.text();
  if (text.length > MAX_BODY) return json({ error: 'Solicitud demasiado grande' }, 413);
  let body; try { body = JSON.parse(text); } catch { return json({ error: 'JSON inválido' }, 400); }

  if (body.op === 'init' || body.op === 'reset') {
    const data = clean(body.data);
    const rev = Date.now();
    if (JSON.stringify(data).length > MAX_STATE) return json({ error: 'Estado demasiado grande' }, 413);
    const res = await store.setJSON(KEY, data, body.op === 'init' ? { onlyIfNew: true, metadata: { rev } } : { metadata: { rev } });
    if (res.modified) return json({ rev, data });
    const cur = await store.getWithMetadata(KEY, { type: 'json' });
    return json({ rev: cur.metadata.rev, data: cur.data });
  }

  if (body.op === 'patch') {
    for (let attempt = 0; attempt < 25; attempt++) {
      const cur = await store.getWithMetadata(KEY, { type: 'json' });
      if (!cur) return json({ error: 'La base aún no está inicializada' }, 409);
      const conflicts = [];
      const data = applyChanges(clean(cur.data), body.changes, conflicts);
      if (JSON.stringify(data).length > MAX_STATE) return json({ error: 'Estado demasiado grande' }, 413);
      const rev = Math.max(Date.now(), (cur.metadata.rev || 0) + 1);
      if (!conflicts.length || JSON.stringify(data) !== JSON.stringify(clean(cur.data))) {
        const res = await store.setJSON(KEY, data, { onlyIfMatch: cur.etag, metadata: { rev } });
        if (!res.modified) { await new Promise(r => setTimeout(r, 30 + Math.random() * (60 + attempt * 40))); continue; }
        return json({ rev, data, conflicts });
      }
      return json({ rev: cur.metadata.rev, data, conflicts });
    }
    return json({ error: 'Demasiados cambios simultáneos, intenta de nuevo' }, 409);
  }

  return json({ error: 'Operación desconocida' }, 400);
};

export const config = { path: '/api/db' };

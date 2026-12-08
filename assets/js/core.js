/* COMAL · núcleo: almacenamiento, cifrado, sesión, carrito, cupones, pedidos y máquina de estados */
(function () {
  'use strict';
  const C = (window.C = window.C || {});
  const NS = 'comal.v1.';
  const VERSION = 6;
  const DAY = 864e5;

  /* ---------- almacenamiento + eventos entre pestañas ---------- */
  const subs = {};
  const fire = k => (subs[k] || []).concat(subs['*'] || []).forEach(fn => { try { fn(k); } catch (e) { console.error(e); } });
  C.on = (k, fn) => { (subs[k] = subs[k] || []).push(fn); };
  window.addEventListener('storage', e => { if (e.key && e.key.indexOf(NS) === 0) fire(e.key.slice(NS.length)); });
  C.get = (k, d) => { try { const v = localStorage.getItem(NS + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } };
  C.set = (k, v) => {
    const shared = remote.on && k in SHARED;
    const prev = shared ? C.get(k, null) : null;
    localStorage.setItem(NS + k, JSON.stringify(v)); fire(k);
    if (shared) push(k, diff(k, prev, v));
  };

  /* ---------- base compartida (Netlify Functions + Blobs) ----------
     localStorage queda como copia local; los datos compartidos se envían a /api/db
     y cada pocos segundos se revisa si otro dispositivo cambió algo. Sin conexión
     (o abriendo el archivo directo) el sitio sigue funcionando solo en este navegador. */
  const SHARED = { users: 'id', products: 'id', branches: 'id', coupons: 'code', orders: 'id', outbox: 'id', locks: null };
  const remote = { on: false, rev: 0, pending: 0 };
  C.remote = remote;
  async function api(method, body, query) {
    if (location.protocol === 'file:') return null;
    const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 8000);
    try {
      const r = await fetch('/api/db' + (query || ''), { method, signal: ctl.signal, cache: 'no-store',
        headers: body ? { 'content-type': 'application/json' } : undefined, body: body ? JSON.stringify(body) : undefined });
      if (!r.ok || !/json/.test(r.headers.get('content-type') || '')) return null;
      return await r.json();
    } catch (e) { return null; } finally { clearTimeout(t); }
  }
  function diff(k, prev, next) {
    const idf = SHARED[k];
    if (!idf) {
      const a = prev || {}, b = next || {}, set = {}, del = [];
      Object.keys(b).forEach(x => { if (JSON.stringify(a[x]) !== JSON.stringify(b[x])) set[x] = b[x]; });
      Object.keys(a).forEach(x => { if (!(x in b)) del.push(x); });
      return { set, del };
    }
    const before = {}; (prev || []).forEach(x => { before[x[idf]] = JSON.stringify(x); });
    const ids = {}; const up = [];
    let seenOld = false;
    (next || []).forEach(x => {
      const id = x[idf]; ids[id] = 1;
      if (id in before) { seenOld = true; if (before[id] !== JSON.stringify(x)) up.push(Object.assign({ _prev: fnv(before[id]) }, x)); }
      else up.push(seenOld ? x : Object.assign({ _front: true }, x));
    });
    const del = Object.keys(before).filter(id => !ids[id]);
    return { up, del };
  }
  function fnv(str) { let h = 0x811c9dc5; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193); } return (h >>> 0).toString(36); }
  function applyRemote(data, rev) {
    if (!data) return;
    remote.rev = rev;
    Object.keys(SHARED).forEach(k => {
      if (!(k in data)) return;
      const s = JSON.stringify(data[k]);
      if (localStorage.getItem(NS + k) !== s) { localStorage.setItem(NS + k, s); fire(k); }
    });
  }
  let chain = Promise.resolve();
  function push(k, ch) {
    if (!(ch.up && ch.up.length) && !(ch.del && ch.del.length) && !(ch.set && Object.keys(ch.set).length)) return;
    remote.pending++;
    chain = chain.then(async () => {
      let r = null;
      for (let i = 0; i < 3 && !r; i++) { r = await api('POST', { op: 'patch', changes: { [k]: ch } }); if (!r) await new Promise(res => setTimeout(res, 1200)); }
      remote.pending--;
      if (r && r.conflicts && r.conflicts.length) {
        remote.conflicts = (remote.conflicts || 0) + r.conflicts.length;
        if (C.ui && C.ui.toast) C.ui.toast('Otro dispositivo cambió esto al mismo tiempo. Te mostramos la versión más reciente.');
      }
      if (r && r.data && !remote.pending) applyRemote(r.data, r.rev);
    });
  }
  async function poll() {
    if (!remote.on || remote.pending || document.visibilityState === 'hidden') return;
    const r = await api('GET', null, '?rev=' + encodeURIComponent(remote.rev));
    if (r && !r.same && r.data && !remote.pending) applyRemote(r.data, r.rev);
  }
  const sharedSnapshot = () => { const d = {}; Object.keys(SHARED).forEach(k => { d[k] = C.get(k, SHARED[k] ? [] : {}); }); return d; };

  /* ---------- utilidades ---------- */
  C.$ = (s, r) => (r || document).querySelector(s);
  C.$$ = (s, r) => Array.prototype.slice.call((r || document).querySelectorAll(s));
  C.esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const nf = new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN', minimumFractionDigits: 0, maximumFractionDigits: 2 });
  C.money = n => nf.format(Math.round((+n || 0) * 100) / 100);
  C.rid = (p, n) => (p || '') + Array.from(crypto.getRandomValues(new Uint8Array(n || 6))).map(b => (b % 36).toString(36)).join('');
  C.time = ts => new Date(ts).toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' });
  C.date = ts => new Date(ts).toLocaleDateString('es-MX', { day: 'numeric', month: 'short', year: 'numeric' });
  C.dateTime = ts => C.date(ts) + ' · ' + C.time(ts);
  C.ago = ts => {
    const m = Math.round((Date.now() - ts) / 6e4);
    if (m < 1) return 'ahora';
    if (m < 60) return 'hace ' + m + ' min';
    const h = Math.floor(m / 60);
    if (h < 24) return 'hace ' + h + ' h';
    return C.date(ts);
  };
  C.param = k => new URLSearchParams(location.search).get(k);
  C.initials = n => String(n || '?').split(/\s+/).slice(0, 2).map(w => w[0] || '').join('').toUpperCase();

  /* ---------- cifrado de contraseñas (RNF03) ---------- */
  const ror = (x, n) => (x >>> n) | (x << (32 - n));
  const primes = []; for (let n = 2; primes.length < 64; n++) if (primes.every(p => n % p)) primes.push(n);
  const frac = x => ((x - Math.floor(x)) * 0x100000000) | 0;
  const K = primes.map(p => frac(Math.cbrt(p)));
  const H0 = primes.slice(0, 8).map(p => frac(Math.sqrt(p)));
  function sha256(str) {
    const bytes = new TextEncoder().encode(str);
    const l = bytes.length, total = Math.ceil((l + 9) / 64) * 64;
    const m = new Uint8Array(total); m.set(bytes); m[l] = 0x80;
    const dv = new DataView(m.buffer);
    dv.setUint32(total - 4, (l * 8) >>> 0); dv.setUint32(total - 8, Math.floor(l / 0x20000000));
    const h = H0.slice(), w = new Int32Array(64);
    for (let i = 0; i < total; i += 64) {
      for (let t = 0; t < 16; t++) w[t] = dv.getInt32(i + t * 4);
      for (let t = 16; t < 64; t++) {
        const a = w[t - 15], b = w[t - 2];
        w[t] = (w[t - 16] + (ror(a, 7) ^ ror(a, 18) ^ (a >>> 3)) + w[t - 7] + (ror(b, 17) ^ ror(b, 19) ^ (b >>> 10))) | 0;
      }
      let [a, b, c, d, e, f, g, hh] = h;
      for (let t = 0; t < 64; t++) {
        const t1 = (hh + (ror(e, 6) ^ ror(e, 11) ^ ror(e, 25)) + ((e & f) ^ (~e & g)) + K[t] + w[t]) | 0;
        const t2 = ((ror(a, 2) ^ ror(a, 13) ^ ror(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) | 0;
        hh = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b; b = a; a = (t1 + t2) | 0;
      }
      h[0] = (h[0] + a) | 0; h[1] = (h[1] + b) | 0; h[2] = (h[2] + c) | 0; h[3] = (h[3] + d) | 0;
      h[4] = (h[4] + e) | 0; h[5] = (h[5] + f) | 0; h[6] = (h[6] + g) | 0; h[7] = (h[7] + hh) | 0;
    }
    return h.map(x => (x >>> 0).toString(16).padStart(8, '0')).join('');
  }
  const hex = buf => Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('');
  async function derive(pw, salt, alg) {
    if (alg === 'pbkdf2') {
      const enc = new TextEncoder();
      const key = await crypto.subtle.importKey('raw', enc.encode(pw), 'PBKDF2', false, ['deriveBits']);
      const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: enc.encode(salt), iterations: 120000, hash: 'SHA-256' }, key, 256);
      return hex(bits);
    }
    let h = salt + pw; for (let i = 0; i < 2000; i++) h = sha256(salt + h); return h;
  }
  C.hashPassword = async pw => {
    const alg = window.crypto && crypto.subtle ? 'pbkdf2' : 'sha256x2000';
    const salt = C.rid('', 16);
    return alg + '$' + salt + '$' + (await derive(pw, salt, alg));
  };
  C.verifyPassword = async (pw, stored) => {
    const [alg, salt, h] = String(stored).split('$');
    if (alg === 'pbkdf2' && !(window.crypto && crypto.subtle)) return false;
    return (await derive(pw, salt, alg)) === h;
  };

  /* ---------- catálogo ---------- */
  C.ING = C.SEED.ingredients;
  C.categories = () => C.SEED.categories;
  C.products = () => C.get('products', []);
  C.product = id => C.products().find(p => p.id === id);
  C.saveProducts = list => C.set('products', list);
  C.branches = () => C.get('branches', []);
  C.branch = id => C.branches().find(b => b.id === id);
  C.saveBranches = list => C.set('branches', list);
  C.coupons = () => C.get('coupons', []);
  C.saveCoupons = list => C.set('coupons', list);
  C.isBurgerLike = p => !!(p && (p.stack || p.burger));
  C.baseBurger = p => (p.burger ? C.product(p.burger) || C.SEED.products.find(x => x.id === p.burger) : p);
  C.drink = id => C.SEED.drinks.find(d => d.id === id);

  C.removables = p => {
    const b = C.baseBurger(p); if (!b || !b.stack) return [];
    return b.stack.filter((id, i, a) => a.indexOf(id) === i && !C.ING[id].fixed);
  };
  C.composeStack = (p, custom) => {
    const b = C.baseBurger(p); if (!b || !b.stack) return [];
    custom = custom || {};
    const removed = custom.removed || [];
    const stack = b.stack.filter(id => removed.indexOf(id) < 0);
    Object.keys(custom.added || {}).forEach(id => {
      for (let i = 0; i < custom.added[id]; i++) {
        if (C.ING[id].fixed) {
          let at = -1; stack.forEach((s, j) => { if (C.ING[s].fixed) at = j; });
          stack.splice(at < 0 ? stack.length : at, 0, id);
        } else if (/^sauce/.test(C.ING[id].layer)) stack.unshift(id);
        else stack.splice(stack.length && /^sauce/.test(C.ING[stack[0]].layer) ? 1 : 0, 0, id);
      }
    });
    return stack;
  };

  /* ---------- carrito ---------- */
  const normCustom = c => {
    c = c || {};
    const out = {};
    if (c.removed && c.removed.length) out.removed = c.removed.slice().sort();
    const added = {}; Object.keys(c.added || {}).sort().forEach(k => { if (c.added[k] > 0) added[k] = c.added[k]; });
    if (Object.keys(added).length) out.added = added;
    if (c.drink) out.drink = c.drink;
    if (c.note && c.note.trim()) out.note = c.note.trim().slice(0, 140);
    return out;
  };
  C.cart = () => C.get('cart', []);
  C.saveCart = c => C.set('cart', c);
  C.unitPrice = (p, custom) => {
    if (!p) return 0;
    custom = custom || {};
    const mult = p.burgers || 1;
    let u = p.price;
    Object.keys(custom.added || {}).forEach(id => { u += (C.ING[id] ? C.ING[id].extra : 0) * custom.added[id] * mult; });
    if (custom.drink) { const d = C.drink(custom.drink); if (d) u += d.extra * mult; }
    return u;
  };
  C.addToCart = (pid, custom, qty, replaceKey) => {
    const c = normCustom(custom);
    const key = pid + '|' + JSON.stringify(c);
    let cart = C.cart();
    if (replaceKey) cart = cart.filter(l => l.key !== replaceKey);
    const line = cart.find(l => l.key === key);
    if (line) line.qty = Math.min(20, line.qty + (qty || 1));
    else cart.push({ key, pid, custom: c, qty: Math.min(20, qty || 1) });
    C.saveCart(cart);
    return key;
  };
  C.setQty = (key, qty) => {
    let cart = C.cart();
    if (qty <= 0) cart = cart.filter(l => l.key !== key);
    else cart.forEach(l => { if (l.key === key) l.qty = Math.min(20, qty); });
    C.saveCart(cart);
  };
  C.removeLine = key => C.saveCart(C.cart().filter(l => l.key !== key));
  C.describe = (p, custom) => {
    custom = custom || {};
    const parts = [];
    (custom.removed || []).forEach(id => parts.push('Sin ' + C.ING[id].name.toLowerCase()));
    Object.keys(custom.added || {}).forEach(id => parts.push('+' + (custom.added[id] > 1 ? custom.added[id] + '× ' : '') + C.ING[id].name.toLowerCase()));
    if (custom.drink) { const d = C.drink(custom.drink); if (d) parts.push(d.name); }
    if (custom.note) parts.push('“' + custom.note + '”');
    return parts;
  };
  C.cartSummary = cart => {
    cart = cart || C.cart();
    const lines = cart.map(l => {
      const p = C.product(l.pid);
      const unit = C.unitPrice(p, l.custom);
      return Object.assign({}, l, { product: p, unit, total: unit * l.qty, unavailable: !p || p.available === false });
    });
    return { lines, count: lines.reduce((s, l) => s + l.qty, 0), subtotal: lines.reduce((s, l) => s + l.total, 0) };
  };

  /* ---------- cupones y promociones (RF06) ---------- */
  C.DELIVERY_FEE = 29;
  C.validateCoupon = (code, subtotal, mode, user) => {
    code = String(code || '').trim().toUpperCase();
    if (!code) return { ok: false, msg: '' };
    const c = C.coupons().find(x => x.code === code);
    const now = Date.now();
    if (!c) return { ok: false, msg: 'No encontramos el cupón ' + code + '. Seguimos sin descuento.' };
    if (!c.active) return { ok: false, msg: 'El cupón ' + code + ' está pausado. Seguimos sin descuento.' };
    if (c.to && now > c.to) return { ok: false, msg: 'El cupón ' + code + ' venció el ' + C.date(c.to) + '. Seguimos sin descuento.' };
    if (c.from && now < c.from) return { ok: false, msg: 'El cupón ' + code + ' empieza el ' + C.date(c.from) + '.' };
    if (c.min && subtotal < c.min) return { ok: false, msg: code + ' aplica desde ' + C.money(c.min) + '. Te faltan ' + C.money(c.min - subtotal) + '.' };
    if (c.type === 'delivery' && mode !== 'domicilio') return { ok: false, msg: code + ' solo aplica en entregas a domicilio.' };
    if (c.firstOrder && user && C.orders().some(o => o.userId === user.id && o.status !== 'cancelado'))
      return { ok: false, msg: code + ' es solo para tu primer pedido.' };
    let discount = 0;
    if (c.type === 'fixed') discount = Math.min(c.value, subtotal);
    if (c.type === 'percent') discount = Math.min(Math.round(subtotal * c.value / 100), c.maxDiscount || Infinity);
    if (c.type === 'delivery') discount = C.DELIVERY_FEE;
    return { ok: true, coupon: c, discount, msg: c.desc };
  };
  C.quote = (opts) => {
    const s = C.cartSummary();
    const delivery = opts.mode === 'domicilio' ? C.DELIVERY_FEE : 0;
    const cr = opts.coupon ? C.validateCoupon(opts.coupon, s.subtotal, opts.mode, C.me()) : { ok: false, msg: '' };
    const discount = cr.ok ? cr.discount : 0;
    return Object.assign(s, { delivery, discount, coupon: cr.ok ? cr.coupon.code : null, couponResult: cr, total: Math.max(0, s.subtotal + delivery - discount) });
  };

  /* ---------- usuarios y sesión (RF03) ---------- */
  C.users = () => C.get('users', []);
  C.me = () => { const id = C.get('session', null); return id ? C.users().find(u => u.id === id) || null : null; };
  C.publicUser = u => u && { id: u.id, name: u.name, email: u.email, role: u.role, branchId: u.branchId };
  const emailRx = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  C.register = async ({ name, email, password, phone, privacy }) => {
    const errs = {};
    name = String(name || '').trim(); email = String(email || '').trim().toLowerCase();
    if (name.length < 2) errs.name = 'Escribe tu nombre.';
    if (!emailRx.test(email)) errs.email = 'Revisa el correo: falta algo.';
    else if (C.users().some(u => u.email === email)) errs.email = 'Ya hay una cuenta con ese correo. Inicia sesión.';
    if (String(password || '').length < 8) errs.password = 'Usa al menos 8 caracteres.';
    else if (!/\d/.test(password) || !/[a-zA-Z]/.test(password)) errs.password = 'Combina letras y números.';
    if (!privacy) errs.privacy = 'Necesitamos que aceptes el aviso de privacidad.';
    if (Object.keys(errs).length) { const e = new Error('invalid'); e.fields = errs; throw e; }
    const user = { id: C.rid('u-'), role: 'cliente', name, email, phone: String(phone || '').trim(), hash: await C.hashPassword(password), createdAt: Date.now(), privacyAcceptedAt: Date.now() };
    C.set('users', C.users().concat(user));
    C.set('session', user.id);
    C.sendEmail(email, 'Bienvenida a Comal', C.mailTemplates.welcome(user));
    return user;
  };
  C.login = async (email, password) => {
    email = String(email || '').trim().toLowerCase();
    const u = C.users().find(x => x.email === email);
    const locks = C.get('locks', {});
    const lk = locks[email];
    if (lk && lk.until > Date.now()) { const e = new Error('Demasiados intentos. Espera ' + Math.ceil((lk.until - Date.now()) / 6e4) + ' min.'); throw e; }
    const ok = u && (await C.verifyPassword(password, u.hash));
    if (!ok) {
      const n = ((lk && lk.n) || 0) + 1;
      locks[email] = { n, until: n >= 5 ? Date.now() + 5 * 6e4 : 0 };
      C.set('locks', locks);
      throw new Error('Correo o contraseña incorrectos.');
    }
    delete locks[email]; C.set('locks', locks);
    C.set('session', u.id);
    return u;
  };
  C.logout = () => C.set('session', null);
  C.updateUser = (id, patch) => C.set('users', C.users().map(u => (u.id === id ? Object.assign({}, u, patch) : u)));
  C.changePassword = async (id, current, next) => {
    const u = C.users().find(x => x.id === id);
    if (!(await C.verifyPassword(current, u.hash))) throw new Error('La contraseña actual no coincide.');
    if (String(next).length < 8 || !/\d/.test(next) || !/[a-zA-Z]/.test(next)) throw new Error('La nueva debe tener 8 caracteres con letras y números.');
    C.updateUser(id, { hash: await C.hashPassword(next) });
  };

  /* ---------- correo (RF11): bandeja simulada ---------- */
  C.outbox = () => C.get('outbox', []);
  C.sendEmail = (to, subject, html, orderId) => {
    const list = C.outbox();
    list.unshift({ id: C.rid('m-'), to, subject, html, orderId: orderId || null, at: Date.now(), read: false });
    C.set('outbox', list.slice(0, 80));
  };

  /* ---------- pedidos y máquina de estados ---------- */
  C.STATES = {
    pendiente_pago: { label: 'Pendiente de pago', tone: 'warn', desc: 'Esperamos la confirmación del pago.' },
    pagado:         { label: 'Pagado', tone: 'info', desc: 'Tu pedido está en la fila de la sucursal.' },
    en_preparacion: { label: 'En preparación', tone: 'hot', desc: 'Tu carne ya está en el comal.' },
    listo:          { label: 'Listo', tone: 'ok', desc: 'Tu pedido está empacado.' },
    en_camino:      { label: 'En camino', tone: 'hot', desc: 'Tu repartidor va hacia ti.' },
    entregado:      { label: 'Entregado', tone: 'ok', desc: 'Buen provecho.' },
    cancelado:      { label: 'Cancelado', tone: 'bad', desc: 'Este pedido se detuvo.' }
  };
  C.TRANSITIONS = {
    pendiente_pago: ['pagado', 'cancelado'],
    pagado: ['en_preparacion', 'cancelado'],
    en_preparacion: ['listo'],
    listo: ['en_camino', 'entregado'],
    en_camino: ['entregado'],
    entregado: [],
    cancelado: []
  };
  C.stateLabel = o => {
    if (o.status === 'pagado' && o.payment && o.payment.method === 'efectivo') return 'Confirmado';
    if (o.status === 'listo' && o.mode === 'sucursal') return 'Listo para recoger';
    if (o.status === 'entregado' && o.mode === 'sucursal') return 'Recogido';
    return C.STATES[o.status].label;
  };
  C.path = o => o.mode === 'domicilio'
    ? ['pagado', 'en_preparacion', 'listo', 'en_camino', 'entregado']
    : ['pagado', 'en_preparacion', 'listo', 'entregado'];
  C.orders = () => C.get('orders', []);
  C.order = id => C.orders().find(o => o.id === id);
  const saveOrder = o => C.set('orders', C.orders().map(x => (x.id === o.id ? o : x)));
  C.canCancel = o => o && (o.status === 'pendiente_pago' || o.status === 'pagado');

  C.transition = (id, to, meta) => {
    meta = meta || {};
    const o = C.order(id);
    if (!o) throw new Error('No existe el pedido ' + id + '.');
    if (C.TRANSITIONS[o.status].indexOf(to) < 0) throw new Error('Un pedido «' + C.stateLabel(o) + '» no puede pasar a «' + C.STATES[to].label + '».');
    if (to === 'en_camino' && o.mode !== 'domicilio') throw new Error('Solo los pedidos a domicilio salen con repartidor.');
    if (o.status === 'listo' && to === 'entregado' && o.mode === 'domicilio') throw new Error('Un pedido a domicilio se entrega a través del repartidor.');
    o.status = to;
    o.history.push({ status: to, at: meta.at || Date.now(), by: meta.by || 'sistema', note: meta.note || '' });
    if (to === 'pagado') o.eta = Date.now() + (o.mode === 'domicilio' ? 35 : 20) * 6e4;
    if (meta.patch) Object.assign(o, meta.patch);
    saveOrder(o);
    const user = C.users().find(u => u.id === o.userId);
    if (user && !meta.silent) {
      if (to === 'pagado') C.sendEmail(user.email, 'Pedido ' + o.id + ' confirmado', C.mailTemplates.confirm(o, user), o.id);
      if (to === 'cancelado') C.sendEmail(user.email, 'Pedido ' + o.id + ' cancelado', C.mailTemplates.cancel(o, user), o.id);
      if (to === 'en_camino') C.sendEmail(user.email, 'Tu pedido ' + o.id + ' va en camino', C.mailTemplates.status(o, user), o.id);
    }
    return o;
  };

  C.createOrder = ({ mode, branchId, address, coupon, payMethod, cashFor }) => {
    const user = C.me();
    if (!user) throw Object.assign(new Error('Inicia sesión para pedir.'), { code: 'auth' });
    const q = C.quote({ mode, coupon });
    if (!q.lines.length) throw Object.assign(new Error('Tu carrito está vacío.'), { code: 'empty' });
    const missing = q.lines.filter(l => l.unavailable);
    if (missing.length) throw Object.assign(new Error('Algunos productos ya no están disponibles.'), { code: 'unavailable', items: missing.map(l => l.product ? l.product.name : 'Producto retirado') });
    const br = C.branch(branchId);
    if (!br) throw new Error('Elige una sucursal.');
    if (!br.open) throw Object.assign(new Error(br.name + ' no está recibiendo pedidos ahora.'), { code: 'closed' });
    let id; do { id = 'CM-' + (10000 + Math.floor(Math.random() * 89999)); } while (C.order(id));
    const o = {
      id, userId: user.id, customer: user.name, email: user.email, mode, branchId, address: mode === 'domicilio' ? address : null,
      items: q.lines.map(l => ({ pid: l.pid, name: l.product.name, qty: l.qty, unit: l.unit, custom: l.custom, desc: C.describe(l.product, l.custom) })),
      subtotal: q.subtotal, delivery: q.delivery, discount: q.discount, coupon: q.coupon, total: q.total,
      payment: { method: payMethod, status: 'pendiente', attempts: 0, cashFor: cashFor || null },
      status: 'pendiente_pago', createdAt: Date.now(), code: String(1000 + Math.floor(Math.random() * 9000)),
      history: [{ status: 'pendiente_pago', at: Date.now(), by: 'cliente', note: 'Pedido creado' }]
    };
    C.set('orders', C.orders().concat(o));
    return o;
  };

  const luhn = n => { let s = 0, alt = false; for (let i = n.length - 1; i >= 0; i--) { let d = +n[i]; if (alt) { d *= 2; if (d > 9) d -= 9; } s += d; alt = !alt; } return s % 10 === 0; };
  C.cardBrand = n => (/^4/.test(n) ? 'Visa' : /^(5[1-5]|2[2-7])/.test(n) ? 'Mastercard' : /^3[47]/.test(n) ? 'Amex' : 'Tarjeta');
  C.validateCard = ({ number, exp, cvc, name }) => {
    const errs = {}; const n = String(number || '').replace(/\D/g, '');
    if (n.length < 15 || n.length > 16 || !luhn(n)) errs.number = 'Ese número de tarjeta no es válido.';
    const m = String(exp || '').match(/^(\d{2})\s*\/\s*(\d{2})$/);
    if (!m || +m[1] < 1 || +m[1] > 12) errs.exp = 'Usa el formato MM/AA.';
    else if (new Date(2000 + +m[2], +m[1], 1) <= new Date()) errs.exp = 'Esta tarjeta ya venció.';
    if (!/^\d{3,4}$/.test(String(cvc || ''))) errs.cvc = 'Son 3 o 4 dígitos al reverso.';
    if (String(name || '').trim().length < 3) errs.name = 'Como aparece en la tarjeta.';
    return errs;
  };

  /* Pasarela de pago simulada (actor externo). Recibe la tarjeta, responde con un token;
     el sistema nunca guarda el número, la fecha ni el CVV (RNF03). */
  const gateway = card => new Promise(res => setTimeout(() => {
    const n = String(card.number).replace(/\D/g, '');
    if (/0002$/.test(n)) return res({ ok: false, msg: 'El banco emisor rechazó la tarjeta.' });
    if (/9995$/.test(n)) return res({ ok: false, msg: 'Fondos insuficientes.' });
    res({ ok: true, token: 'tok_' + C.rid('', 14), auth: String(100000 + Math.floor(Math.random() * 899999)), brand: C.cardBrand(n), last4: n.slice(-4) });
  }, 1300));

  C.payOrder = async (id, method, card, cashFor) => {
    const o = C.order(id);
    if (!o || o.status !== 'pendiente_pago') throw new Error('Este pedido ya no espera pago.');
    if (method === 'efectivo') {
      return C.transition(id, 'pagado', { by: 'cliente', note: 'Pago en efectivo al recibir', patch: { payment: { method: 'efectivo', status: 'por cobrar', cashFor: cashFor || null, attempts: o.payment.attempts } } });
    }
    const r = await gateway(card);
    const fresh = C.order(id);
    if (!r.ok) {
      fresh.payment.attempts++;
      fresh.payment.method = 'tarjeta';
      fresh.history.push({ status: 'pendiente_pago', at: Date.now(), by: 'pasarela', note: 'Pago rechazado: ' + r.msg });
      saveOrder(fresh);
      if (fresh.payment.attempts >= 3) {
        C.transition(id, 'cancelado', { by: 'pasarela', note: 'Tres pagos rechazados' });
        return { ok: false, final: true, msg: r.msg };
      }
      return { ok: false, msg: r.msg, left: 3 - fresh.payment.attempts };
    }
    C.transition(id, 'pagado', { by: 'pasarela', note: 'Pago aprobado · autorización ' + r.auth, patch: { payment: { method: 'tarjeta', status: 'aprobado', brand: r.brand, last4: r.last4, token: r.token, auth: r.auth, attempts: fresh.payment.attempts } } });
    return { ok: true };
  };

  C.cancelOrder = (id, by) => {
    const o = C.order(id);
    if (!C.canCancel(o)) throw new Error('Ya empezamos a prepararlo: no se puede cancelar.');
    const refund = o.status === 'pagado' && o.payment.method === 'tarjeta';
    const p = Object.assign({}, o.payment, refund ? { status: 'reembolsado', refundedAt: Date.now() } : {});
    return C.transition(id, 'cancelado', { by: by || 'cliente', note: refund ? 'Cancelado por el cliente · reembolso de ' + C.money(o.total) : 'Cancelado por el cliente', patch: { payment: p } });
  };
  C.rateOrder = (id, stars, comment) => {
    const o = C.order(id);
    if (!o || o.status !== 'entregado') throw new Error('Solo puedes calificar pedidos entregados.');
    o.rating = { stars: Math.max(1, Math.min(5, stars)), comment: String(comment || '').slice(0, 280), at: Date.now() };
    saveOrder(o);
  };

  /* Pedido pendiente de pago por más de 15 min → cancelado por tiempo agotado */
  C.sweep = () => {
    C.orders().filter(o => o.status === 'pendiente_pago' && Date.now() - o.createdAt > 15 * 6e4)
      .forEach(o => C.transition(o.id, 'cancelado', { by: 'sistema', note: 'Tiempo de pago agotado' }));
  };

  /* ---------- plantillas de correo ---------- */
  const mailShell = (title, body) => `<!doctype html><html lang="es"><body style="margin:0;background:#F2EBDF;font-family:Helvetica,Arial,sans-serif;color:#17120E">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:32px 16px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#FBF7F0;border-radius:14px;overflow:hidden">
<tr><td style="background:#17120E;padding:22px 28px;color:#F2EBDF;font-weight:900;letter-spacing:.04em;font-size:22px">COMAL<span style="color:#F1B31C">.</span></td></tr>
<tr><td style="padding:28px"><h1 style="font-size:24px;margin:0 0 12px">${title}</h1>${body}</td></tr>
<tr><td style="padding:18px 28px;border-top:1px solid #E5DccE;font-size:12px;color:#7A6E63">Recibiste este correo porque tienes una cuenta en Comal. Consulta nuestro aviso de privacidad en el sitio.</td></tr>
</table></td></tr></table></body></html>`;
  const itemsTable = o => `<table role="presentation" width="100%" style="border-collapse:collapse;font-size:14px;margin:16px 0">
${o.items.map(i => `<tr><td style="padding:8px 0;border-bottom:1px dashed #DCCFBC"><b>${i.qty}× ${C.esc(i.name)}</b>${i.desc.length ? '<br><span style="color:#7A6E63;font-size:12px">' + C.esc(i.desc.join(' · ')) + '</span>' : ''}</td><td align="right" style="padding:8px 0;border-bottom:1px dashed #DCCFBC">${C.money(i.unit * i.qty)}</td></tr>`).join('')}
<tr><td style="padding:6px 0;color:#7A6E63">Subtotal</td><td align="right">${C.money(o.subtotal)}</td></tr>
${o.delivery ? `<tr><td style="padding:6px 0;color:#7A6E63">Envío</td><td align="right">${C.money(o.delivery)}</td></tr>` : ''}
${o.discount ? `<tr><td style="padding:6px 0;color:#2E5E3E">Cupón ${C.esc(o.coupon)}</td><td align="right" style="color:#2E5E3E">−${C.money(o.discount)}</td></tr>` : ''}
<tr><td style="padding:10px 0;font-weight:700;font-size:16px">Total</td><td align="right" style="font-weight:700;font-size:16px">${C.money(o.total)}</td></tr></table>`;
  C.mailTemplates = {
    welcome: u => mailShell('Hola, ' + C.esc(u.name.split(' ')[0]), `<p style="line-height:1.6">Tu cuenta está lista. Usa el cupón <b>BIENVENIDA</b> y te descontamos $50 en tu primer pedido desde $200.</p>`),
    confirm: (o, u) => {
      const br = C.branch(o.branchId);
      return mailShell('Pedido ' + o.id + ' confirmado', `<p style="line-height:1.6">Gracias, ${C.esc(u.name.split(' ')[0])}. ${br ? C.esc(br.name) : 'La sucursal'} ya lo tiene en fila.
${o.mode === 'domicilio' ? 'Llega a <b>' + C.esc(o.address.street) + ', ' + C.esc(o.address.colonia) + '</b> cerca de las <b>' + C.time(o.eta) + '</b>. Tu código de entrega es <b>' + o.code + '</b>.' : 'Pasa por él a <b>' + (br ? C.esc(br.street + ', ' + br.district) : '') + '</b> a partir de las <b>' + C.time(o.eta) + '</b>.'}</p>
${itemsTable(o)}<p style="font-size:13px;color:#7A6E63">Pago: ${o.payment.method === 'tarjeta' ? C.esc(o.payment.brand) + ' terminación ' + o.payment.last4 : 'efectivo al recibir'}</p>`);
    },
    cancel: (o) => mailShell('Pedido ' + o.id + ' cancelado', `<p style="line-height:1.6">${C.esc(o.history[o.history.length - 1].note)}.${o.payment.status === 'reembolsado' ? ' El reembolso de ' + C.money(o.total) + ' aparece en tu estado de cuenta en 3 a 5 días hábiles.' : ''}</p>`),
    status: (o) => mailShell('Va en camino', `<p style="line-height:1.6">Tu pedido ${o.id} salió de la sucursal. Ten a la mano tu código de entrega: <b style="font-size:20px">${o.code}</b>.</p>`)
  };

  /* ---------- siembra de datos demo ---------- */
  function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
  function seedOrders() {
    const r = rng(20261129);
    const pick = a => a[Math.floor(r() * a.length)];
    const prods = C.SEED.products;
    const names = ['Sofía M.', 'Diego R.', 'Valeria T.', 'Emilio C.', 'Renata G.', 'Tomás P.', 'Ximena L.', 'Bruno A.', 'Camila S.', 'Iker V.', 'Paula N.', 'Mateo F.'];
    const branches = C.SEED.branches;
    const out = [];
    const now = Date.now();
    const mk = (createdAt, status, userId, customer) => {
      const n = 1 + Math.floor(r() * 3);
      const items = [];
      for (let i = 0; i < n; i++) {
        const p = r() < 0.55 ? pick(prods.filter(x => x.cat === 'hamburguesas' || x.cat === 'combos')) : pick(prods);
        const custom = {};
        if (p.drinkChoice) custom.drink = pick(C.SEED.drinks).id;
        if (C.isBurgerLike(p) && r() < 0.3) custom.added = { tocino: 1 };
        const unit = C.unitPrice(p, custom);
        const qty = r() < 0.8 ? 1 : 2;
        items.push({ pid: p.id, name: p.name, qty, unit, custom, desc: C.describe(p, custom) });
      }
      const br = pick(branches);
      const mode = r() < 0.62 ? 'domicilio' : 'sucursal';
      const subtotal = items.reduce((s, i) => s + i.unit * i.qty, 0);
      const delivery = mode === 'domicilio' ? C.DELIVERY_FEE : 0;
      const discount = r() < 0.12 ? Math.min(50, subtotal) : 0;
      const card = r() < 0.7;
      const path = mode === 'domicilio' ? ['pendiente_pago', 'pagado', 'en_preparacion', 'listo', 'en_camino', 'entregado'] : ['pendiente_pago', 'pagado', 'en_preparacion', 'listo', 'entregado'];
      let history = [];
      if (status === 'cancelado') history = [{ status: 'pendiente_pago', at: createdAt, by: 'cliente' }, { status: 'cancelado', at: createdAt + 4e5, by: r() < 0.5 ? 'pasarela' : 'cliente', note: r() < 0.5 ? 'Pago rechazado' : 'Cancelado por el cliente' }];
      else { const upto = path.indexOf(status); history = path.slice(0, upto + 1).map((s, i) => ({ status: s, at: createdAt + i * (3 + r() * 6) * 6e4, by: i ? 'sucursal' : 'cliente' })); }
      const o = {
        id: 'CM-' + (10000 + Math.floor(r() * 89999)), userId: userId || 'invitado', customer: customer || pick(names), email: '',
        mode, branchId: br.id, address: mode === 'domicilio' ? { street: pick(['Calle Tabasco', 'Calle Medellín', 'Calle Zacatecas', 'Calle Uxmal', 'Calle Petén', 'Calle Xicoténcatl', 'Calle Mérida', 'Calle Amores']), colonia: pick(br.colonias), refs: pick(['', 'Portón gris', 'Depto. interior', 'Tocar el timbre 2']) } : null,
        items, subtotal, delivery, discount, coupon: discount ? 'BIENVENIDA' : null, total: subtotal + delivery - discount,
        payment: card ? { method: 'tarjeta', status: 'aprobado', brand: r() < 0.6 ? 'Visa' : 'Mastercard', last4: String(1000 + Math.floor(r() * 8999)), attempts: 0 } : { method: 'efectivo', status: 'por cobrar', attempts: 0 },
        status, createdAt, code: String(1000 + Math.floor(r() * 9000)), history, eta: createdAt + (mode === 'domicilio' ? 35 : 20) * 6e4
      };
      if (status === 'entregado' && r() < 0.55) o.rating = { stars: r() < 0.7 ? 5 : r() < 0.6 ? 4 : 3, comment: '', at: createdAt + 50 * 6e4 };
      return o;
    };
    for (let d = 29; d >= 1; d--) {
      const day = new Date(now - d * DAY); day.setHours(12, 0, 0, 0);
      const wd = day.getDay();
      const n = 5 + Math.floor(r() * 6) + (wd === 5 || wd === 6 ? 5 : 0);
      for (let i = 0; i < n; i++) out.push(mk(day.getTime() + r() * 10 * 36e5, r() < 0.07 ? 'cancelado' : 'entregado'));
    }
    // historial del cliente demo
    [21, 12, 6, 2].forEach((d, i) => {
      const o = mk(now - d * DAY - 3 * 36e5, 'entregado', 'u-cliente', 'Luis Quintero');
      o.branchId = 'roma'; o.email = 'cliente@comal.example';
      if (o.mode === 'domicilio') o.address = { street: 'Calle Durango', colonia: 'Roma Norte', refs: 'Portón negro' };
      if (i < 3) o.rating = { stars: [5, 4, 5][i], comment: ['La costra de la carne, perfecta.', 'Llegó en 30 min. Papas un poco tibias.', 'La de pastor es otra cosa.'][i], at: o.createdAt + 60 * 6e4 };
      else delete o.rating;
      out.push(o);
    });
    // pedidos activos hoy en la sucursal Roma para que el panel tenga trabajo
    [['pagado', 6], ['pagado', 3], ['en_preparacion', 11], ['listo', 16], ['en_camino', 24]].forEach(([s, mins]) => {
      const o = mk(now - mins * 6e4, s);
      o.branchId = 'roma';
      if (s === 'en_camino') { o.mode = 'domicilio'; o.delivery = C.DELIVERY_FEE; o.address = { street: 'Calle Orizaba', colonia: 'Roma Norte', refs: 'Depto. interior' }; o.total = o.subtotal + o.delivery - o.discount; }
      const p = C.path(o);
      o.history = ['pendiente_pago'].concat(p.slice(0, p.indexOf(s) + 1)).map((st, i) => ({ status: st, at: o.createdAt + i * 2.5 * 6e4, by: i ? 'sucursal' : 'cliente' }));
      out.push(o);
    });
    const seen = {}; return out.filter(o => (seen[o.id] ? false : (seen[o.id] = true)));
  }

  async function seed() {
    const now = Date.now();
    const users = [];
    for (const u of C.SEED.users) {
      const copy = Object.assign({}, u); delete copy.password;
      copy.hash = await C.hashPassword(u.password);
      copy.createdAt = now - 60 * DAY; copy.privacyAcceptedAt = copy.createdAt;
      users.push(copy);
    }
    localStorage.setItem(NS + 'users', JSON.stringify(users));
    localStorage.setItem(NS + 'products', JSON.stringify(C.SEED.products.map(p => Object.assign({ available: true }, p))));
    localStorage.setItem(NS + 'branches', JSON.stringify(C.SEED.branches));
    localStorage.setItem(NS + 'coupons', JSON.stringify([
      { code: 'BIENVENIDA', type: 'fixed', value: 50, min: 200, firstOrder: true, desc: '$50 menos en tu primer pedido desde $200', active: true, featured: true, from: now - 30 * DAY, to: now + 90 * DAY },
      { code: 'COMAL20', type: 'percent', value: 20, min: 300, maxDiscount: 120, desc: '20% en pedidos desde $300 (tope $120)', active: true, featured: true, from: now - 10 * DAY, to: now + 45 * DAY },
      { code: 'ENVIOGRATIS', type: 'delivery', value: 0, min: 180, desc: 'Envío sin costo desde $180', active: true, featured: true, from: now - 5 * DAY, to: now + 20 * DAY },
      { code: 'VERANO25', type: 'percent', value: 25, min: 0, desc: '25% de verano', active: true, featured: false, from: now - 160 * DAY, to: now - 70 * DAY }
    ]));
    localStorage.setItem(NS + 'orders', JSON.stringify(seedOrders()));
    ['cart', 'outbox', 'session', 'locks'].forEach(k => localStorage.removeItem(NS + k));
    localStorage.setItem(NS + 'version', JSON.stringify(VERSION));
  }
  C.resetDemo = async () => {
    localStorage.removeItem(NS + 'version'); await seed();
    if (remote.on) await api('POST', { op: 'reset', data: sharedSnapshot() });
    location.reload();
  };

  C.ready = (async () => {
    const r = await api('GET');
    if (r) {
      remote.on = true;
      if (C.get('version', 0) !== VERSION) {
        ['cart', 'checkout', 'pendingCoupon', 'session'].forEach(k => localStorage.removeItem(NS + k));
        localStorage.setItem(NS + 'version', JSON.stringify(VERSION));
      }
      if (r.data) applyRemote(r.data, r.rev);
      else {
        await seed();
        const init = await api('POST', { op: 'init', data: sharedSnapshot() });
        if (init) applyRemote(init.data, init.rev);
      }
      setInterval(poll, 2500);
      document.addEventListener('visibilitychange', poll);
    } else if (C.get('version', 0) !== VERSION) await seed();
    C.sweep();
  })();
})();

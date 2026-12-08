// Batería de pruebas de COMAL con base compartida. Uso: node suite.mjs <URL base> [--local <carpeta del sitio>]
import puppeteer from 'puppeteer-core';
import { spawn } from 'child_process';
const BASE = process.argv[2];
const LOCAL = process.argv.indexOf('--local') > 0 ? process.argv[process.argv.indexOf('--local') + 1] : null;
const wait = ms => new Promise(r => setTimeout(r, ms));
const results = []; let section = '';
const ok = (name, cond, info) => { results.push({ section, name, pass: !!cond, info }); console.log((cond ? '  PASS ' : '  FAIL ') + name + (info !== undefined && !cond ? '  → ' + JSON.stringify(info).slice(0, 300) : '')); };
const sec = s => { section = s; console.log('\n# ' + s); };
const errors = [];

const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new' });
async function device(name, mobile) {
  const ctx = await b.createBrowserContext();
  const p = await ctx.newPage();
  if (mobile) await p.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true });
  p.on('pageerror', e => errors.push(name + ' pageerror: ' + e.message));
  p.on('console', m => { if (m.type() === 'error' && !/favicon|Failed to load resource.*(404|net::ERR_INTERNET_DISCONNECTED)/.test(m.text())) errors.push(name + ' console: ' + m.text()); });
  p.name = name;
  return p;
}
async function open(p, path) { await p.goto(BASE + '/' + path, { waitUntil: 'networkidle0' }); await p.evaluate(() => C.ready); }
const ev = (p, fn, ...a) => p.evaluate(fn, ...a);
async function until(p, fn, arg, ms = 12000) { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await p.evaluate(fn, arg)) return Date.now() - t0; await wait(300); } return -1; }
async function settle(p) { await until(p, () => !C.remote.pending, null, 15000); }
async function api(method, body, q = '') {
  const r = await fetch(BASE + '/api/db' + q, { method, headers: body ? { 'content-type': 'application/json' } : {}, body: typeof body === 'string' ? body : body ? JSON.stringify(body) : undefined });
  let j = null; try { j = await r.json(); } catch {}
  return { status: r.status, j };
}
const orderFn = async ({ pid, qty, mode, coupon, pay, card, custom }) => {
  if (pid) C.addToCart(pid, custom || null, qty || 1);
  const br = C.branches().find(x => x.open);
  const address = mode === 'domicilio' ? { street: 'Calle de prueba', colonia: br.colonias[0], refs: '' } : null;
  const o = C.createOrder({ mode: mode || 'sucursal', branchId: br.id, address, coupon: coupon || '', payMethod: pay || 'efectivo', cashFor: '' });
  let r = null;
  if (pay !== 'none') r = await C.payOrder(o.id, pay || 'efectivo', card || null, '');
  C.saveCart([]);
  return { id: o.id, total: o.total, discount: o.discount, coupon: o.coupon, r, status: C.order(o.id).status };
};
const card = n => ({ number: n, exp: '12/30', cvc: '123', name: 'Prueba Comal' });

/* ===================================================================== */
sec('0. Arranque limpio');
const ADMIN = await device('admin');
await open(ADMIN, 'index.html');
await ev(ADMIN, () => C.resetDemo().catch(() => {}));
await wait(4000); await open(ADMIN, 'index.html');
const base0 = await ev(ADMIN, () => ({ on: C.remote.on, orders: C.orders().length, users: C.users().length, products: C.products().length, branches: C.branches().length, coupons: C.coupons().length }));
ok('la página usa la base compartida', base0.on, base0);
ok('datos de ejemplo: 4 usuarios, 21 productos, 3 sucursales, 4 cupones', base0.users === 4 && base0.products === 21 && base0.branches === 3 && base0.coupons === 4, base0);
ok('hay pedidos de ejemplo', base0.orders > 100, base0.orders);
const g0 = await api('GET');
ok('GET /api/db responde 200 con datos', g0.status === 200 && g0.j && g0.j.data && g0.j.data.orders.length === base0.orders, g0.status);
const same = await api('GET', null, '?rev=' + g0.j.rev);
ok('consulta con la misma versión responde "same" (sin descargar todo)', same.j && same.j.same === true, same.j);

/* ===================================================================== */
sec('1. Cuentas entre dispositivos');
const A = await device('celularA', true), B = await device('celularB', true);
await open(A, 'index.html'); await open(B, 'index.html');
const emailA = 'compa' + Date.now() + '@comal.example';
const regA = await ev(A, async e => { const u = await C.register({ name: 'Compañero Uno', email: e, password: 'prueba123', phone: '5511111111', privacy: true }); return { id: u.id, me: C.me() && C.me().email }; }, emailA);
ok('registro en celular A inicia sesión ahí', regA.me === emailA, regA);
await settle(A);
ok('la cuenta nueva aparece en celular B', await until(B, e => C.users().some(u => u.email === e), emailA) >= 0);
ok('la sesión NO se comparte: B sigue sin sesión', await ev(B, () => C.me() === null));
const dup = await ev(B, async e => { try { await C.register({ name: 'Otro', email: e, password: 'prueba123', phone: '', privacy: true }); return 'creada'; } catch (x) { return x.fields && x.fields.email; } }, emailA);
ok('B no puede registrar el mismo correo', /Ya hay una cuenta/.test(dup), dup);
const loginB = await ev(B, async e => { try { await C.login(e, 'prueba123'); return C.me().email; } catch (x) { return 'ERR ' + x.message; } }, emailA);
ok('B puede iniciar sesión con la cuenta creada en A (contraseña compartida)', loginB === emailA, loginB);
await ev(B, () => C.logout());
const badPw = await ev(B, async e => { try { await C.login(e, 'incorrecta1'); return 'entró'; } catch (x) { return x.message; } }, emailA);
ok('contraseña incorrecta se rechaza', /incorrectos/.test(badPw), badPw);
for (let i = 0; i < 5; i++) await ev(B, async e => { try { await C.login(e, 'mal' + Math.random()); } catch (x) {} }, emailA);
await settle(B);
const lockedOnA = await until(A, e => { const l = C.get('locks', {})[e]; return l && l.until > Date.now(); }, emailA);
ok('bloqueo por 5 intentos fallidos llega a A', lockedOnA >= 0);
await ev(A, () => C.logout());
const lockMsg = await ev(A, async e => { try { await C.login(e, 'prueba123'); return 'entró'; } catch (x) { return x.message; } }, emailA);
ok('A también ve la cuenta bloqueada', /Demasiados intentos/.test(lockMsg), lockMsg);
// desbloquear para seguir: el admin borra el bloqueo
await ev(ADMIN, e => { const l = C.get('locks', {}); delete l[e]; C.set('locks', l); }, emailA);
await settle(ADMIN);
await until(A, e => !C.get('locks', {})[e], emailA);
const relog = await ev(A, async e => { try { await C.login(e, 'prueba123'); return C.me().email; } catch (x) { return x.message; } }, emailA);
ok('tras desbloquear, A inicia sesión', relog === emailA, relog);
const emailB = 'compb' + Date.now() + '@comal.example';
await ev(B, async e => { await C.register({ name: 'Compañero Dos', email: e, password: 'prueba456', phone: '', privacy: true }); }, emailB);
await settle(B); await settle(A);

/* ===================================================================== */
sec('2. Pedidos y pagos');
const o1 = await ev(A, orderFn, { pid: 'pastor', qty: 2, mode: 'sucursal', pay: 'efectivo' });
ok('pedido en efectivo queda pagado/confirmado', o1.status === 'pagado', o1);
await settle(A);
await open(ADMIN, 'index.html');
await ev(ADMIN, () => C.login('admin@comal.example', 'comal123'));
await open(ADMIN, 'admin.html#pedidos');
const t1 = await until(ADMIN, id => !!C.order(id) && document.body.innerText.includes(id), o1.id);
ok('el pedido de A aparece en el panel de admin (texto en pantalla)', t1 >= 0, t1);
console.log('    (llegó al admin en ' + t1 + ' ms después de abrir)');
const o2 = await ev(B, orderFn, { pid: 'la-comal', qty: 1, mode: 'domicilio', pay: 'tarjeta', card: card('4242424242424242') });
ok('pago con tarjeta aprobada', o2.r && o2.r.ok && o2.status === 'pagado', o2);
const o3 = await ev(B, orderFn, { pid: 'pastor', qty: 1, mode: 'sucursal', pay: 'tarjeta', card: card('4000000000000002') });
ok('tarjeta rechazada deja el pedido pendiente de pago', o3.r && !o3.r.ok && o3.status === 'pendiente_pago', o3);
const o3b = await ev(B, async id => { await C.payOrder(id, 'tarjeta', { number: '4000000000000002', exp: '12/30', cvc: '123', name: 'X Y' }); const r = await C.payOrder(id, 'tarjeta', { number: '4000000000000002', exp: '12/30', cvc: '123', name: 'X Y' }); return { r, st: C.order(id).status }; }, o3.id);
ok('tres rechazos cancelan el pedido', o3b.st === 'cancelado' && o3b.r.final, o3b);
await settle(B);
ok('el pedido cancelado por rechazos se ve cancelado en admin', await until(ADMIN, id => C.order(id) && C.order(id).status === 'cancelado', o3.id) >= 0);
const tok = await ev(ADMIN, id => C.order(id).payment, o2.id);
ok('el admin ve token y últimos 4, nunca el número completo', tok.last4 === '4242' && !JSON.stringify(tok).includes('4242424242424242'), tok);
const val = await ev(A, () => C.validateCard({ number: '1234', exp: '13/20', cvc: '1', name: '' }));
ok('validación de tarjeta inválida marca los 4 campos', Object.keys(val).length === 4, val);
await ev(A, () => C.saveCart([]));
const empty = await ev(A, () => { try { C.createOrder({ mode: 'sucursal', branchId: 'roma', coupon: '', payMethod: 'efectivo' }); return 'creado'; } catch (x) { return x.code; } });
ok('no se puede pedir con carrito vacío', empty === 'empty', empty);
const anon = await device('anonimo', true); await open(anon, 'index.html');
const anonR = await ev(anon, () => { C.addToCart('pastor', null, 1); try { C.createOrder({ mode: 'sucursal', branchId: 'roma', coupon: '', payMethod: 'efectivo' }); return 'creado'; } catch (x) { return x.code; } });
ok('sin sesión no se puede pedir', anonR === 'auth', anonR);
ok('el carrito NO se comparte entre dispositivos', await ev(A, () => C.cart().length === 0) && await ev(anon, () => C.cart().length === 1));

/* ===================================================================== */
sec('3. Cupones');
const firstUser = await device('nuevo', true); await open(firstUser, 'index.html');
const emailC = 'compc' + Date.now() + '@comal.example';
await ev(firstUser, async e => { await C.register({ name: 'Compañero Tres', email: e, password: 'prueba789', phone: '', privacy: true }); }, emailC);
const cp = await ev(firstUser, () => {
  C.addToCart('la-comal', null, 3);
  const sub = C.cartSummary().subtotal, me = C.me();
  return {
    sub, bien: C.validateCoupon('BIENVENIDA', sub, 'domicilio', me),
    bienLow: C.validateCoupon('BIENVENIDA', 100, 'domicilio', me),
    c20: C.validateCoupon('comal20', sub, 'sucursal', me),
    envioSuc: C.validateCoupon('ENVIOGRATIS', sub, 'sucursal', me),
    envioDom: C.validateCoupon('ENVIOGRATIS', sub, 'domicilio', me),
    ver: C.validateCoupon('VERANO25', sub, 'domicilio', me),
    bad: C.validateCoupon('NOEXISTE', sub, 'domicilio', me)
  };
});
ok('BIENVENIDA aplica $50 en primer pedido', cp.bien.ok && cp.bien.discount === 50, cp.bien);
ok('BIENVENIDA respeta el mínimo de $200', !cp.bienLow.ok, cp.bienLow.msg);
ok('cupones sin distinguir mayúsculas (comal20)', cp.c20.ok, cp.c20.msg);
ok('COMAL20 respeta el tope de $120', cp.c20.discount <= 120, cp.c20.discount);
ok('ENVIOGRATIS no aplica en recoger en sucursal', !cp.envioSuc.ok, cp.envioSuc.msg);
ok('ENVIOGRATIS sí aplica a domicilio', cp.envioDom.ok, cp.envioDom.msg);
ok('VERANO25 vencido se rechaza', !cp.ver.ok && /venci/.test(cp.ver.msg), cp.ver.msg);
ok('cupón inexistente se rechaza', !cp.bad.ok, cp.bad.msg);
const oc = await ev(firstUser, orderFn, { mode: 'domicilio', coupon: 'BIENVENIDA', pay: 'efectivo' });
ok('el pedido guarda el descuento de BIENVENIDA', oc.coupon === 'BIENVENIDA' && oc.discount === 50, oc);
await settle(firstUser);
const again = await ev(firstUser, () => { C.addToCart('la-comal', null, 3); return C.validateCoupon('BIENVENIDA', C.cartSummary().subtotal, 'domicilio', C.me()); });
ok('BIENVENIDA ya no aplica en el segundo pedido', !again.ok, again.msg);
// admin crea un cupón y el cliente lo puede usar en otro dispositivo
await ev(ADMIN, () => C.saveCoupons(C.coupons().concat({ code: 'EQUIPO5', type: 'percent', value: 10, min: 0, desc: '10% de prueba', active: true, featured: false, from: Date.now() - 1000, to: Date.now() + 864e5 })));
await settle(ADMIN);
ok('cupón creado por el admin llega a otro celular', await until(firstUser, () => C.validateCoupon('EQUIPO5', 300, 'sucursal', C.me()).ok) >= 0);
await ev(ADMIN, () => C.saveCoupons(C.coupons().map(c => c.code === 'EQUIPO5' ? Object.assign({}, c, { active: false }) : c)));
await settle(ADMIN);
ok('pausar el cupón desde admin lo desactiva en el celular', await until(firstUser, () => /pausado/.test(C.validateCoupon('EQUIPO5', 300, 'sucursal', C.me()).msg)) >= 0);

/* ===================================================================== */
sec('4. Estados del pedido entre cliente, sucursal, repartidor y admin');
const STAFF = await device('sucursal'); await open(STAFF, 'index.html');
await ev(STAFF, () => C.login('sucursal@comal.example', 'comal123'));
const RIDER = await device('repartidor', true); await open(RIDER, 'index.html');
await ev(RIDER, () => C.login('reparto@comal.example', 'comal123'));
await open(A, 'pedido.html?id=' + o2.id); // A mira un pedido de B? usar el de B en su propio celular
await open(B, 'pedido.html?id=' + o2.id);
await open(STAFF, 'sucursal.html');
ok('la cocina ve el pedido nuevo en su tablero', await until(STAFF, id => document.body.innerText.includes(id.replace('CM-', '#')), o2.id) >= 0);
const steps = [['STAFF', 'en_preparacion', /preparaci/i], ['STAFF', 'listo', /listo/i], ['STAFF', 'en_camino', /camino/i], ['RIDER', 'entregado', /entregado/i]];
for (const [who, to, rx] of steps) {
  const dev = who === 'STAFF' ? STAFF : RIDER;
  await until(dev, id => !!C.order(id), o2.id);
  const r = await ev(dev, ([id, to]) => { try { C.transition(id, to, { by: 'prueba' }); return 'ok'; } catch (x) { return x.message; } }, [o2.id, to]);
  await settle(dev);
  const t = await until(B, ([id, to]) => C.order(id).status === to, [o2.id, to]);
  const shown = rx.test(await ev(B, () => document.body.innerText));
  ok(`${who === 'STAFF' ? 'sucursal' : 'repartidor'} → ${to}: el cliente lo ve sin recargar (${t} ms)`, r === 'ok' && t >= 0 && shown, { r, t, shown });
}
const ilegal = await ev(STAFF, id => { try { C.transition(id, 'en_preparacion'); return 'permitido'; } catch (x) { return x.message; } }, o2.id);
ok('no se puede regresar un pedido entregado a preparación', /no puede pasar/.test(ilegal), ilegal);
const hist = await ev(ADMIN, id => C.order(id) && C.order(id).history.map(h => h.status), o2.id);
await until(ADMIN, id => C.order(id).status === 'entregado', o2.id);
const hist2 = await ev(ADMIN, id => C.order(id).history.map(h => h.status), o2.id);
ok('el admin ve el historial completo del pedido', JSON.stringify(hist2.slice(-5)) === JSON.stringify(['pagado', 'en_preparacion', 'listo', 'en_camino', 'entregado']), hist2);
const mails = await ev(B, id => C.outbox().filter(m => m.orderId === id).map(m => m.subject), o2.id);
ok('B recibe los correos de confirmación y "en camino" aunque los generó otro dispositivo', mails.some(s => /confirmado/.test(s)) && mails.some(s => /camino/.test(s)), mails);
const rate = await ev(B, id => { C.rateOrder(id, 5, 'Excelente prueba'); return C.order(id).rating; }, o2.id);
await settle(B);
ok('calificación del cliente llega al admin', await until(ADMIN, id => C.order(id).rating && C.order(id).rating.stars === 5, o2.id) >= 0, rate);
const rateBad = await ev(A, id => { try { C.rateOrder(id, 5, ''); return 'ok'; } catch (x) { return x.message; } }, o1.id);
ok('no se puede calificar un pedido que no se ha entregado', /Solo puedes calificar/.test(rateBad), rateBad);
// cancelación por el cliente
const o4 = await ev(A, orderFn, { pid: 'pastor', qty: 1, mode: 'sucursal', pay: 'tarjeta', card: card('4242424242424242') });
await ev(A, id => C.cancelOrder(id), o4.id); await settle(A);
const c4 = await until(STAFF, id => C.order(id) && C.order(id).status === 'cancelado', o4.id);
ok('cancelación del cliente llega a la sucursal', c4 >= 0);
ok('cancelar un pedido pagado con tarjeta lo marca reembolsado', await ev(STAFF, id => C.order(id).payment.status === 'reembolsado', o4.id));
const o5 = await ev(A, orderFn, { pid: 'pastor', qty: 1, mode: 'sucursal', pay: 'efectivo' });
await settle(A); await until(STAFF, id => !!C.order(id), o5.id);
await ev(STAFF, id => C.transition(id, 'en_preparacion', { by: 'sucursal' }), o5.id); await settle(STAFF);
await until(A, id => C.order(id).status === 'en_preparacion', o5.id);
const noCancel = await ev(A, id => { try { C.cancelOrder(id); return 'cancelado'; } catch (x) { return x.message; } }, o5.id);
ok('ya en preparación, el cliente no puede cancelar', /no se puede cancelar/.test(noCancel), noCancel);

/* ===================================================================== */
sec('5. Cambios del admin llegan a los clientes');
const price0 = await ev(A, () => C.product('pastor').price);
await ev(ADMIN, () => C.saveProducts(C.products().map(p => p.id === 'pastor' ? Object.assign({}, p, { price: p.price + 11 }) : p)));
await settle(ADMIN);
await open(A, 'index.html');
ok('cambio de precio llega al celular', await until(A, p0 => C.product('pastor').price === p0 + 11, price0) >= 0);
ok('el menú en pantalla muestra el precio nuevo', await until(A, p => document.body.innerText.replace(/\s/g, '').includes('$' + (p + 11)), price0) >= 0);
await ev(A, () => C.addToCart('pastor', null, 1));
await ev(ADMIN, () => C.saveProducts(C.products().map(p => p.id === 'pastor' ? Object.assign({}, p, { available: false }) : p)));
await settle(ADMIN);
await until(A, () => C.product('pastor').available === false);
const unav = await ev(A, () => { try { C.createOrder({ mode: 'sucursal', branchId: 'roma', coupon: '', payMethod: 'efectivo' }); return 'creado'; } catch (x) { return x.code; } });
ok('producto agotado por el admin impide pedirlo', unav === 'unavailable', unav);
await ev(ADMIN, () => C.saveProducts(C.products().map(p => p.id === 'pastor' ? Object.assign({}, p, { available: true, price: p.price - 11 }) : p)));
await ev(ADMIN, () => C.saveBranches(C.branches().map(b => Object.assign({}, b, { open: false }))));
await settle(ADMIN);
await until(A, () => C.branches().every(b => !b.open));
const closed = await ev(A, () => { try { C.createOrder({ mode: 'sucursal', branchId: 'roma', coupon: '', payMethod: 'efectivo' }); return 'creado'; } catch (x) { return x.code; } });
ok('sucursal pausada por el admin no recibe pedidos', closed === 'closed', closed);
await ev(ADMIN, () => C.saveBranches(C.branches().map(b => Object.assign({}, b, { open: true }))));
await settle(ADMIN);
await until(A, () => C.branches().every(b => b.open) && C.product('pastor').available);
await ev(A, () => C.saveCart([]));

/* ===================================================================== */
sec('6. Muchos dispositivos al mismo tiempo');
const crowd = [];
for (let i = 0; i < 8; i++) {
  const p = await device('multi' + i, true); await open(p, 'index.html');
  await ev(p, async ([i, t]) => { await C.register({ name: 'Multi ' + i, email: `multi${i}-${t}@comal.example`, password: 'prueba123', phone: '', privacy: true }); }, [i, Date.now()]);
  crowd.push(p);
}
await Promise.all(crowd.map(settle));
const users8 = (await api('GET')).j.data.users.filter(u => /^Multi /.test(u.name)).length;
ok('8 registros desde 8 dispositivos: ninguno se pierde', users8 === 8, users8);
const many = (await Promise.all(crowd.map(p => ev(p, async (orderFnSrc) => {
  const f = eval('(' + orderFnSrc + ')'); const ids = [];
  for (let k = 0; k < 3; k++) ids.push((await f({ pid: 'la-comal', qty: 1, mode: 'sucursal', pay: 'efectivo' })).id);
  return ids;
}, orderFn.toString())))).flat();
await Promise.all(crowd.map(settle));
const srv = (await api('GET')).j.data;
const missing = many.filter(id => !srv.orders.some(o => o.id === id));
ok(`24 pedidos simultáneos (8 celulares × 3): todos en el servidor`, missing.length === 0, missing);
ok('todos quedaron pagados en el servidor', many.every(id => (srv.orders.find(o => o.id === id) || {}).status === 'pagado'));
ok('no hay pedidos duplicados', new Set(srv.orders.map(o => o.id)).size === srv.orders.length);
const tAll = await until(ADMIN, ids => ids.every(id => !!C.order(id)), many, 15000);
ok('el admin ve los 24 pedidos', tAll >= 0, tAll);
// muchas transiciones simultáneas sobre pedidos distintos
await until(STAFF, ids => ids.every(id => !!C.order(id)), many, 15000);
await ev(STAFF, ids => ids.slice(0, 12).forEach(id => C.transition(id, 'en_preparacion', { by: 'sucursal' })), many);
await Promise.all(crowd.slice(0, 4).map(p => ev(p, () => { const mine = C.orders().filter(o => o.userId === C.me().id && o.status === 'pagado'); mine.slice(-1).forEach(o => { try { C.cancelOrder(o.id); } catch (x) {} }); })));
await settle(STAFF); await Promise.all(crowd.map(settle));
await wait(3000);
const srv2 = (await api('GET')).j.data;
const st = many.map(id => srv2.orders.find(o => o.id === id).status);
ok('preparaciones y cancelaciones simultáneas: cada pedido termina en un estado válido', st.every(s => ['en_preparacion', 'cancelado', 'pagado'].includes(s)), st);
const incoherent = srv2.orders.filter(o => many.includes(o.id)).filter(o => o.history[o.history.length - 1].status !== o.status);
ok('el historial de cada pedido coincide con su estado', incoherent.length === 0, incoherent.map(o => o.id));

/* ===================================================================== */
sec('7. Conflicto: dos dispositivos cambian el mismo pedido');
const oc1 = await ev(A, orderFn, { pid: 'la-comal', qty: 1, mode: 'sucursal', pay: 'efectivo' });
await settle(A); await until(STAFF, id => !!C.order(id), oc1.id);
// la sucursal pierde conexión, el cliente cancela, la sucursal (con datos viejos) intenta prepararlo
await STAFF.setOfflineMode(true);
await ev(A, id => C.cancelOrder(id), oc1.id); await settle(A);
await ev(STAFF, id => C.transition(id, 'en_preparacion', { by: 'sucursal' }), oc1.id);
await wait(500); await STAFF.setOfflineMode(false);
await settle(STAFF);
const fin = (await api('GET')).j.data.orders.find(o => o.id === oc1.id);
ok('gana el primer cambio (cancelado): el cambio viejo de la sucursal se rechaza', fin.status === 'cancelado', fin.status);
ok('la sucursal se corrige sola y ve el pedido cancelado', await until(STAFF, id => C.order(id).status === 'cancelado', oc1.id) >= 0);
ok('la sucursal recibe el aviso de conflicto', await ev(STAFF, () => (C.remote.conflicts || 0) > 0));
const conf = await api('POST', { op: 'patch', changes: { orders: { up: [Object.assign({}, fin, { _prev: 'versionvieja', status: 'entregado' })] } } });
ok('API: cambio con versión vieja devuelve conflicto y no se aplica', conf.j.conflicts.length === 1 && conf.j.data.orders.find(o => o.id === oc1.id).status === 'cancelado', conf.j.conflicts);
const dupNew = await api('POST', { op: 'patch', changes: { orders: { up: [Object.assign({}, fin, { status: 'entregado' })] } } });
ok('API: crear un pedido con un id que ya existe se rechaza', dupNew.j.conflicts.length === 1, dupNew.j.conflicts);

/* ===================================================================== */
sec('8. Sin conexión y reconexión');
const oOff = await ev(B, orderFn, { pid: 'la-comal', qty: 1, mode: 'sucursal', pay: 'efectivo' });
await settle(B); await until(A, id => !!C.order(id), oOff.id);
await A.setOfflineMode(true);
await until(STAFF, id => !!C.order(id), oOff.id);
await ev(STAFF, id => C.transition(id, 'en_preparacion', { by: 'sucursal' }), oOff.id); await settle(STAFF);
await wait(3500);
ok('sin conexión, A conserva lo último que tenía y la página no truena', await ev(A, id => C.order(id).status === 'pagado', oOff.id));
await A.setOfflineMode(false);
ok('al reconectar, A recibe el cambio solo', await until(A, id => C.order(id).status === 'en_preparacion', oOff.id, 15000) >= 0);

/* ===================================================================== */
sec('9. Tiempo agotado, borrar cuenta y restablecer');
const pend = await ev(A, orderFn, { pid: 'la-comal', qty: 1, mode: 'sucursal', pay: 'none' });
await settle(A);
await ev(A, id => C.set('orders', C.orders().map(o => o.id === id ? Object.assign({}, o, { createdAt: Date.now() - 16 * 6e4 }) : o)), pend.id); await settle(A);
await until(B, id => C.order(id) && C.order(id).createdAt < Date.now() - 15 * 6e4, pend.id);
await ev(B, () => C.sweep()); await settle(B);
ok('pedido sin pagar por 15 min se cancela y se ve en todos', await until(ADMIN, id => C.order(id).status === 'cancelado', pend.id) >= 0);
const delMe = await device('borrar', true); await open(delMe, 'index.html');
const emailD = 'borrar' + Date.now() + '@comal.example';
const oD = await ev(delMe, async ([e, f]) => { await C.register({ name: 'Para Borrar', email: e, password: 'prueba123', phone: '', privacy: true }); const fn = eval('(' + f + ')'); return (await fn({ pid: 'la-comal', qty: 1, mode: 'sucursal', pay: 'efectivo' })).id; }, [emailD, orderFn.toString()]);
await settle(delMe);
await ev(delMe, () => { const u = C.me(); C.set('orders', C.orders().map(o => (o.userId === u.id ? Object.assign({}, o, { userId: 'eliminado', customer: 'Cliente eliminado', email: '' }) : o))); C.set('outbox', C.outbox().filter(m => m.to !== u.email)); C.set('users', C.users().filter(x => x.id !== u.id)); C.logout(); });
await settle(delMe);
ok('cuenta eliminada (ARCO) desaparece en el admin', await until(ADMIN, e => !C.users().some(u => u.email === e), emailD) >= 0);
ok('sus pedidos quedan anónimos para el admin', await until(ADMIN, id => C.order(id) && C.order(id).customer === 'Cliente eliminado', oD) >= 0);
const reset = await device('reset'); await open(reset, 'index.html');
await Promise.all([reset.waitForNavigation({ waitUntil: 'networkidle0' }), ev(reset, () => C.resetDemo())]);
ok('restablecer desde un dispositivo regresa la base a los datos de ejemplo', await until(A, () => C.users().length === 4 && !C.orders().some(o => /Multi|Compañero/.test(o.customer)), null, 15000) >= 0);
ok('tras restablecer, la sesión de una cuenta borrada se cierra', await ev(A, () => C.me() === null));

/* ===================================================================== */
sec('10. API: entradas malas');
ok('JSON inválido → 400', (await api('POST', '{malo')).status === 400);
ok('operación desconocida → 400', (await api('POST', { op: 'borrar-todo' })).status === 400);
ok('método no permitido (PUT) → 405', (await api('PUT', { op: 'patch' })).status === 405);
ok('cuerpo demasiado grande → 413', (await api('POST', { op: 'patch', changes: { outbox: { up: [{ id: 'x', html: 'a'.repeat(600000) }] } } })).status === 413);
const before = (await api('GET')).j.data;
const junk = await api('POST', { op: 'patch', changes: { hackeo: { up: [{ id: 1 }] }, orders: { up: [null, 5, 'x', [], { sinId: true }] }, locks: { set: { 'x@y.z': { n: 1, until: 0 } } } } });
const after = junk.j.data;
ok('colecciones desconocidas y elementos sin id se ignoran', junk.status === 200 && !('hackeo' in after) && after.orders.length === before.orders.length, junk.status);
await api('POST', { op: 'patch', changes: { locks: { del: ['x@y.z'] } } });
const initAgain = await api('POST', { op: 'init', data: { users: [] } });
ok('"init" no puede sobrescribir una base que ya existe', initAgain.j.data.users.length === 4, initAgain.j.data.users.length);

/* ===================================================================== */
sec('11. Todas las páginas cargan sin errores, en celular y por rol');
const pages = ['index.html', 'checkout.html', 'pedido.html', 'cuenta.html', 'sucursal.html', 'admin.html', 'marca.html', 'requerimientos.html', 'privacidad.html'];
const roles = [['visitante', null], ['cliente', 'cliente@comal.example'], ['sucursal', 'sucursal@comal.example'], ['admin', 'admin@comal.example']];
for (const [role, email] of roles) {
  const p = await device('pag-' + role, true); await open(p, 'index.html');
  if (email) await ev(p, e => C.login(e, 'comal123'), email);
  const before = errors.length; let blank = [];
  for (const pg of pages) { await open(p, pg); const txt = await ev(p, () => document.body.innerText.trim().length); if (txt < 40) blank.push(pg); }
  ok(`${role}: 9 páginas sin errores de JavaScript y con contenido`, errors.length === before && !blank.length, { errors: errors.slice(before), blank });
}

/* ===================================================================== */
if (LOCAL) {
  sec('12. Modo local (sin internet, node servidor.mjs)');
  const srvp = spawn(process.execPath, [LOCAL + '/servidor.mjs'], { env: Object.assign({}, process.env, { PORT: '5599' }), stdio: 'ignore' });
  await wait(1200);
  const L = await device('local'); await L.goto('http://localhost:5599/index.html', { waitUntil: 'networkidle0' }); await ev(L, () => C.ready);
  const lo = await ev(L, () => ({ on: C.remote.on, orders: C.orders().length, products: C.products().length }));
  ok('en local no hay base compartida y el sitio funciona igual', lo.on === false && lo.orders > 100 && lo.products === 21, lo);
  await ev(L, () => C.login('cliente@comal.example', 'comal123'));
  const lo2 = await ev(L, async f => { const fn = eval('(' + f + ')'); return fn({ pid: 'la-comal', qty: 1, mode: 'sucursal', pay: 'efectivo' }); }, orderFn.toString());
  ok('en local se puede pedir y pagar', lo2.status === 'pagado', lo2);
  const L2 = await L.browserContext().newPage(); await L2.goto('http://localhost:5599/sucursal.html', { waitUntil: 'networkidle0' });
  ok('en local, otra pestaña del mismo navegador ve el pedido', await until(L2, id => !!C.order(id), lo2.id) >= 0);
  srvp.kill();
}

await b.close();
const fail = results.filter(r => !r.pass);
console.log('\n================================');
console.log(`TOTAL: ${results.length} pruebas · ${results.length - fail.length} pasaron · ${fail.length} fallaron`);
console.log('Errores de JavaScript en páginas: ' + (errors.length ? '\n  ' + errors.join('\n  ') : 'ninguno'));
fail.forEach(f => console.log('FALLÓ [' + f.section + '] ' + f.name));

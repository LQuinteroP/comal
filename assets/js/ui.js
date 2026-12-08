/* COMAL · interfaz compartida: encabezado, pie, carrito, acceso, personalizador, avisos */
(function () {
  'use strict';
  const C = window.C;
  const { $, $$, esc, money } = C;
  const ui = (C.ui = {});

  /* ---------- avisos ---------- */
  ui.toast = (msg, tone) => {
    let box = $('.toasts');
    if (!box) { box = document.createElement('div'); box.className = 'toasts'; box.setAttribute('role', 'status'); box.setAttribute('aria-live', 'polite'); document.body.appendChild(box); }
    const t = document.createElement('div');
    t.className = 'toast' + (tone ? ' toast--' + tone : '');
    t.innerHTML = msg;
    box.appendChild(t);
    setTimeout(() => { t.classList.add('is-out'); setTimeout(() => t.remove(), 300); }, 3600);
  };

  /* ---------- diálogo genérico ---------- */
  let lastFocus = null;
  ui.openLayer = (el) => {
    lastFocus = document.activeElement;
    el.hidden = false;
    document.documentElement.classList.add('is-locked');
    requestAnimationFrame(() => el.classList.add('is-open'));
    const f = el.querySelector('[autofocus], input, button, [href]');
    if (f) setTimeout(() => f.focus(), 60);
  };
  ui.closeLayer = (el) => {
    el.classList.remove('is-open');
    setTimeout(() => { el.hidden = true; if (!$('.layer.is-open')) document.documentElement.classList.remove('is-locked'); }, 260);
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  };
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') { const open = $$('.layer.is-open').pop(); if (open) ui.closeLayer(open); }
    if (e.key === 'Tab') {
      const open = $$('.layer.is-open').pop(); if (!open) return;
      const f = $$('a[href], button:not([disabled]), input:not([disabled]), select, textarea, [tabindex="0"]', open).filter(x => x.offsetParent !== null);
      if (!f.length) return;
      if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
      else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
    }
  });
  ui.confirm = (title, body, okLabel, tone) => new Promise(res => {
    const el = document.createElement('div');
    el.className = 'layer layer--center'; el.hidden = true;
    el.innerHTML = `<div class="layer__scrim" data-x></div><div class="dialog" role="alertdialog" aria-modal="true" aria-labelledby="cf-t">
<h2 id="cf-t" class="dialog__title">${title}</h2><p class="dialog__body">${body}</p>
<div class="dialog__act"><button class="btn btn--ghost" data-x>Volver</button><button class="btn ${tone === 'bad' ? 'btn--bad' : 'btn--primary'}" data-ok>${okLabel}</button></div></div>`;
    document.body.appendChild(el);
    const done = v => { ui.closeLayer(el); setTimeout(() => el.remove(), 300); res(v); };
    el.addEventListener('click', e => { if (e.target.closest('[data-ok]')) done(true); else if (e.target.closest('[data-x]')) done(false); });
    ui.openLayer(el);
  });

  /* ---------- encabezado ---------- */
  const NAV = [
    { href: 'index.html#menu', label: 'Menú', id: 'menu' },
    { href: 'index.html#promos', label: 'Promociones', id: 'promos' },
    { href: 'index.html#sucursales', label: 'Sucursales', id: 'sucursales' },
    { href: 'pedido.html', label: 'Rastrear pedido', id: 'rastrear' }
  ];
  ui.header = (opts) => {
    const host = $('#site-header'); if (!host) return;
    const me = C.me();
    const panel = me && me.role === 'admin' ? '<a class="menu__item" href="admin.html">Panel de administración</a><a class="menu__item" href="sucursal.html">Panel de sucursal</a>'
      : me && (me.role === 'sucursal' || me.role === 'repartidor') ? '<a class="menu__item" href="sucursal.html">' + (me.role === 'repartidor' ? 'Panel de reparto' : 'Panel de sucursal') + '</a>' : '';
    host.innerHTML = `<a class="skip" href="#main">Saltar al contenido</a>
<header class="hdr${opts.solid ? ' is-solid' : ''}" data-hdr>
  <div class="wrap hdr__in">
    <a class="hdr__brand" href="index.html" aria-label="Comal, inicio">${C.logo({ accent: '#D63A1F' })}</a>
    <nav class="hdr__nav" aria-label="Principal">${NAV.map(n => `<a class="hdr__link${opts.active === n.id ? ' is-active' : ''}" href="${n.href}">${n.label}</a>`).join('')}</nav>
    <div class="hdr__act">
      ${me ? `<div class="acct"><button class="acct__btn" aria-haspopup="menu" aria-expanded="false" data-acct><span class="avatar">${esc(C.initials(me.name))}</span><span class="acct__name">${esc(me.name.split(' ')[0])}</span></button>
        <div class="menu" role="menu" hidden data-acct-menu><p class="menu__head">${esc(me.email)}</p>
        ${me.role === 'cliente' ? '<a class="menu__item" href="cuenta.html">Mis pedidos</a><a class="menu__item" href="cuenta.html#correos">Correos</a><a class="menu__item" href="cuenta.html#perfil">Perfil</a>' : ''}${panel}
        <button class="menu__item" data-logout>Cerrar sesión</button></div></div>`
      : `<button class="hdr__login" data-login>Iniciar sesión</button>`}
      <button class="cartbtn" data-cart-open aria-label="Abrir carrito"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16l-1.4 11.2a2 2 0 0 1-2 1.8H7.4a2 2 0 0 1-2-1.8L4 7Z" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M9 7V6a3 3 0 0 1 6 0v1" fill="none" stroke="currentColor" stroke-width="1.8"/></svg><span class="cartbtn__label">Carrito</span><b class="cartbtn__n" data-cart-count>0</b></button>
      <button class="hdr__menu" aria-expanded="false" aria-controls="mnav" data-mnav-btn><span></span><span></span><span class="sr">Abrir menú</span></button>
    </div>
  </div>
  <nav class="mnav" id="mnav" hidden aria-label="Menú móvil"><div class="wrap">${NAV.map(n => `<a href="${n.href}">${n.label}</a>`).join('')}${me ? (me.role === 'cliente' ? '<a href="cuenta.html">Mis pedidos</a>' : '') : '<button data-login>Iniciar sesión</button>'}</div></nav>
</header>`;
    const hdr = $('[data-hdr]');
    const onScroll = () => hdr.classList.toggle('is-scrolled', window.scrollY > 8);
    window.addEventListener('scroll', onScroll, { passive: true }); onScroll();
    const mb = $('[data-mnav-btn]'), mn = $('#mnav');
    mb.addEventListener('click', () => { const o = mb.getAttribute('aria-expanded') !== 'true'; mb.setAttribute('aria-expanded', o); mn.hidden = !o; hdr.classList.toggle('is-menu', o); });
    mn.addEventListener('click', e => { if (e.target.closest('a')) { mb.setAttribute('aria-expanded', 'false'); mn.hidden = true; hdr.classList.remove('is-menu'); } });
    const ab = $('[data-acct]');
    if (ab) {
      const m = $('[data-acct-menu]');
      ab.addEventListener('click', () => { const o = m.hidden; m.hidden = !o; ab.setAttribute('aria-expanded', o); });
      document.addEventListener('click', e => { if (!e.target.closest('.acct')) { m.hidden = true; ab.setAttribute('aria-expanded', 'false'); } });
    }
    $$('[data-login]').forEach(b => b.addEventListener('click', () => ui.auth()));
    const lo = $('[data-logout]'); if (lo) lo.addEventListener('click', () => { C.logout(); location.href = 'index.html'; });
    $$('[data-cart-open]').forEach(b => b.addEventListener('click', () => ui.cart()));
    ui.syncCount();
  };
  ui.syncCount = () => {
    const n = C.cartSummary().count;
    $$('[data-cart-count]').forEach(el => { el.textContent = n; el.classList.toggle('is-empty', !n); });
  };

  /* ---------- pie ---------- */
  ui.footer = () => {
    const host = $('#site-footer'); if (!host) return;
    const br = C.branches();
    host.innerHTML = `<footer class="ftr">
  <div class="wrap">
    <div class="ftr__top">
      <div class="ftr__lead"><p class="ftr__claim">Aplastada en el comal.<br><em>Pedida desde tu casa.</em></p>
        <a class="btn btn--primary" href="index.html#menu">Ver el menú</a></div>
      <div class="ftr__cols">
        <div><h2 class="ftr__h">Menú</h2>${C.categories().map(c => `<a href="index.html?cat=${c.id}#menu">${c.name}</a>`).join('')}</div>
        <div><h2 class="ftr__h">Sucursales</h2>${br.map(b => `<a href="index.html#sucursales">${esc(b.district)}</a>`).join('')}</div>
        <div><h2 class="ftr__h">Ayuda</h2><a href="pedido.html">Rastrear pedido</a><a href="cuenta.html">Mi cuenta</a><a href="privacidad.html">Aviso de privacidad</a><a href="marca.html">Manual de marca</a><a href="requerimientos.html">Requerimientos</a></div>
        <div><h2 class="ftr__h">Equipo</h2><a href="sucursal.html">Panel de sucursal</a><a href="sucursal.html#reparto">Panel de reparto</a><a href="admin.html">Administración</a></div>
      </div>
    </div>
    <div class="ftr__word" aria-hidden="true">COMAL</div>
    <div class="ftr__bottom"><span>© 2026 Comal · Proyecto académico, UPIICSA IPN · Ingeniería de Requerimientos 3NV30</span>
      <span><a href="privacidad.html">Privacidad</a> · <button class="linkbtn" data-reset>Restablecer demo</button></span></div>
  </div></footer>`;
    $('[data-reset]', host).addEventListener('click', async () => {
      if (await ui.confirm('¿Restablecer la demo?', C.remote && C.remote.on ? 'Se borran los pedidos y cuentas nuevas de todos los dispositivos y se cargan los datos de ejemplo.' : 'Se borran pedidos, cuentas nuevas y carrito de este navegador y se cargan los datos de ejemplo.', 'Restablecer', 'bad')) C.resetDemo();
    });
  };

  /* ---------- aviso de privacidad (RNF06) ---------- */
  ui.privacyNotice = () => {
    if (C.get('privacyNotice', false)) return;
    const el = document.createElement('div');
    el.className = 'pnotice';
    el.setAttribute('role', 'region'); el.setAttribute('aria-label', 'Aviso de privacidad');
    el.innerHTML = `<p>Usamos tus datos solo para preparar y entregar tus pedidos, conforme a la Ley Federal de Protección de Datos Personales. Este sitio guarda tu carrito y sesión en tu navegador; no usamos cookies de publicidad. <a href="privacidad.html">Leer el aviso de privacidad</a></p><button class="btn btn--ink btn--sm" data-ok>Entendido</button>`;
    document.body.appendChild(el);
    $('[data-ok]', el).addEventListener('click', () => { C.set('privacyNotice', Date.now()); el.remove(); });
  };

  /* ---------- acceso: iniciar sesión / crear cuenta (RF03) ---------- */
  ui.auth = (opts) => {
    opts = opts || {};
    let el = $('#auth');
    if (el) el.remove();
    el = document.createElement('div');
    el.id = 'auth'; el.className = 'layer layer--center'; el.hidden = true;
    el.innerHTML = `<div class="layer__scrim" data-x></div>
<div class="dialog dialog--auth" role="dialog" aria-modal="true" aria-labelledby="auth-t">
  <button class="iconbtn dialog__close" data-x aria-label="Cerrar"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg></button>
  <div class="auth__side">${C.logo({ color: '#F2EBDF', accent: '#F1B31C' })}<p class="auth__pitch">${opts.reason ? esc(opts.reason) : 'Guarda tus direcciones, sigue tus pedidos y estrena el cupón BIENVENIDA.'}</p><div class="auth__art">${C.burgerSVG(['salsa', 'queso', 'carne', 'pepinillo'], { label: 'Hamburguesa' })}</div></div>
  <div class="auth__main">
    <div class="seg" role="tablist"><button role="tab" class="seg__b" aria-selected="${opts.mode !== 'register'}" data-tab="login">Iniciar sesión</button><button role="tab" class="seg__b" aria-selected="${opts.mode === 'register'}" data-tab="register">Crear cuenta</button></div>
    <h2 id="auth-t" class="sr">Acceso</h2>
    <form class="form" data-form="login" novalidate ${opts.mode === 'register' ? 'hidden' : ''}>
      <div class="field"><label for="li-e">Correo</label><input id="li-e" name="email" type="email" autocomplete="email" required><p class="field__err" data-err="email"></p></div>
      <div class="field"><label for="li-p">Contraseña</label><input id="li-p" name="password" type="password" autocomplete="current-password" required><p class="field__err" data-err="password"></p></div>
      <p class="form__err" data-err="form" role="alert"></p>
      <button class="btn btn--primary btn--block" type="submit">Entrar</button>
      <div class="demo"><p class="demo__t">Cuentas de prueba · contraseña <code>comal123</code></p>
        <div class="demo__list">${[['cliente', 'Cliente'], ['sucursal', 'Sucursal'], ['reparto', 'Repartidor'], ['admin', 'Admin']].map(([u, l]) => `<button type="button" class="chip" data-demo="${u}@comal.example">${l}</button>`).join('')}</div></div>
    </form>
    <form class="form" data-form="register" novalidate ${opts.mode === 'register' ? '' : 'hidden'}>
      <div class="field"><label for="rg-n">Nombre</label><input id="rg-n" name="name" autocomplete="name" required><p class="field__err" data-err="name"></p></div>
      <div class="field"><label for="rg-e">Correo</label><input id="rg-e" name="email" type="email" autocomplete="email" required><p class="field__err" data-err="email"></p></div>
      <div class="field"><label for="rg-t">Teléfono <span class="opt">opcional</span></label><input id="rg-t" name="phone" type="tel" autocomplete="tel" inputmode="tel"></div>
      <div class="field"><label for="rg-p">Contraseña</label><input id="rg-p" name="password" type="password" autocomplete="new-password" minlength="8" required aria-describedby="rg-ph"><p class="field__hint" id="rg-ph">8 caracteres o más, con letras y números. La guardamos cifrada.</p><p class="field__err" data-err="password"></p></div>
      <label class="check"><input type="checkbox" name="privacy"><span>Leí y acepto el <a href="privacidad.html" target="_blank" rel="noopener">aviso de privacidad</a>.</span></label><p class="field__err" data-err="privacy"></p>
      <button class="btn btn--primary btn--block" type="submit">Crear mi cuenta</button>
    </form>
  </div>
</div>`;
    document.body.appendChild(el);
    const tabs = $$('[data-tab]', el);
    tabs.forEach(t => t.addEventListener('click', () => {
      tabs.forEach(x => x.setAttribute('aria-selected', x === t));
      $$('[data-form]', el).forEach(f => { f.hidden = f.dataset.form !== t.dataset.tab; });
      const first = $(`[data-form="${t.dataset.tab}"] input`, el); if (first) first.focus();
    }));
    el.addEventListener('click', e => {
      if (e.target.closest('[data-x]')) ui.closeLayer(el);
      const d = e.target.closest('[data-demo]');
      if (d) { $('#li-e', el).value = d.dataset.demo; $('#li-p', el).value = 'comal123'; $('[data-form="login"] [type=submit]', el).focus(); }
    });
    const clearErr = f => $$('[data-err]', f).forEach(p => { p.textContent = ''; }) || $$('input', f).forEach(i => i.removeAttribute('aria-invalid'));
    const showErr = (f, errs) => Object.keys(errs).forEach(k => {
      const p = $(`[data-err="${k}"]`, f); if (p) p.textContent = errs[k];
      const i = $(`[name="${k}"]`, f); if (i) i.setAttribute('aria-invalid', 'true');
    });
    const after = u => {
      ui.closeLayer(el);
      ui.toast('Hola, <b>' + esc(u.name.split(' ')[0]) + '</b>.', 'ok');
      if (opts.then) opts.then(u);
      else if (u.role === 'admin') location.href = 'admin.html';
      else if (u.role === 'sucursal' || u.role === 'repartidor') location.href = 'sucursal.html' + (u.role === 'repartidor' ? '#reparto' : '');
      else setTimeout(() => location.reload(), 400);
    };
    $('[data-form="login"]', el).addEventListener('submit', async e => {
      e.preventDefault(); const f = e.target; clearErr(f);
      const errs = {};
      if (!f.email.value.trim()) errs.email = 'Escribe tu correo.';
      if (!f.password.value) errs.password = 'Escribe tu contraseña.';
      if (Object.keys(errs).length) return showErr(f, errs);
      const b = $('[type=submit]', f); b.disabled = true; b.classList.add('is-busy');
      try { after(await C.login(f.email.value, f.password.value)); }
      catch (err) { $('[data-err="form"]', f).textContent = err.message; }
      finally { b.disabled = false; b.classList.remove('is-busy'); }
    });
    $('[data-form="register"]', el).addEventListener('submit', async e => {
      e.preventDefault(); const f = e.target; clearErr(f);
      const b = $('[type=submit]', f); b.disabled = true; b.classList.add('is-busy');
      try { after(await C.register({ name: f.name.value, email: f.email.value, phone: f.phone.value, password: f.password.value, privacy: f.privacy.checked })); }
      catch (err) { if (err.fields) showErr(f, err.fields); else ui.toast(esc(err.message), 'bad'); }
      finally { b.disabled = false; b.classList.remove('is-busy'); }
    });
    ui.openLayer(el);
  };

  /* ---------- carrito lateral (RF05) ---------- */
  ui.lineHTML = (l, compact) => `<li class="line${l.unavailable ? ' is-out' : ''}" data-key="${esc(l.key)}">
  <div class="line__art">${l.product ? C.art(l.product, l.custom) : ''}</div>
  <div class="line__body">
    <div class="line__top"><p class="line__name">${l.product ? esc(l.product.name) : 'Producto retirado'}</p><p class="line__price">${money(l.total)}</p></div>
    ${C.describe(l.product, l.custom).length ? `<p class="line__desc">${esc(C.describe(l.product, l.custom).join(' · '))}</p>` : ''}
    ${l.unavailable ? '<p class="line__warn">Ya no está disponible. Quítalo para continuar.</p>' : ''}
    <div class="line__act">
      ${l.unavailable ? '' : `<div class="step" aria-label="Cantidad"><button class="step__b" data-dec aria-label="Quitar uno">−</button><span class="step__n" aria-live="polite">${l.qty}</span><button class="step__b" data-inc aria-label="Agregar uno">+</button></div>`}
      ${!compact && l.product && (C.isBurgerLike(l.product)) && !l.unavailable ? '<button class="linkbtn" data-edit>Editar</button>' : ''}
      <button class="linkbtn linkbtn--muted" data-del>Quitar</button>
    </div>
  </div></li>`;
  ui.bindLines = (root, onChange) => {
    root.addEventListener('click', e => {
      const li = e.target.closest('[data-key]'); if (!li) return;
      const key = li.dataset.key; const line = C.cart().find(l => l.key === key); if (!line) return;
      if (e.target.closest('[data-inc]')) C.setQty(key, line.qty + 1);
      else if (e.target.closest('[data-dec]')) C.setQty(key, line.qty - 1);
      else if (e.target.closest('[data-del]')) { C.removeLine(key); ui.toast('Quitamos ' + esc(C.product(line.pid) ? C.product(line.pid).name : 'el producto') + '.'); }
      else if (e.target.closest('[data-edit]')) { ui.product(line.pid, line); return; }
      else return;
      if (onChange) onChange();
    });
  };
  ui.cart = () => {
    let el = $('#cart');
    if (!el) {
      el = document.createElement('div');
      el.id = 'cart'; el.className = 'layer layer--side'; el.hidden = true;
      el.innerHTML = `<div class="layer__scrim" data-x></div><aside class="drawer" role="dialog" aria-modal="true" aria-labelledby="cart-t">
<div class="drawer__head"><h2 id="cart-t" class="drawer__title">Tu pedido</h2><button class="iconbtn" data-x aria-label="Cerrar carrito"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg></button></div>
<div class="drawer__body" data-body></div><div class="drawer__foot" data-foot></div></aside>`;
      document.body.appendChild(el);
      el.addEventListener('click', e => { if (e.target.closest('[data-x]')) ui.closeLayer(el); });
      ui.bindLines($('[data-body]', el));
      C.on('cart', () => { if (!el.hidden) ui.renderCart(); });
    }
    ui.renderCart();
    ui.openLayer(el);
  };
  ui.renderCart = () => {
    const el = $('#cart'); if (!el) return;
    const s = C.cartSummary();
    const body = $('[data-body]', el), foot = $('[data-foot]', el);
    if (!s.lines.length) {
      body.innerHTML = `<div class="empty"><div class="empty__art">${C.logo({ mark: true })}</div><p class="empty__t">Tu comal está vacío.</p><p class="empty__s">Elige algo del menú y aquí aparece.</p><a class="btn btn--ink" href="index.html#menu" data-x>Ver el menú</a></div>`;
      foot.innerHTML = '';
      return;
    }
    body.innerHTML = `<ul class="lines">${s.lines.map(l => ui.lineHTML(l)).join('')}</ul>`;
    const blocked = s.lines.some(l => l.unavailable);
    foot.innerHTML = `<div class="sum"><span>Subtotal · ${s.count} ${s.count === 1 ? 'producto' : 'productos'}</span><b>${money(s.subtotal)}</b></div>
<p class="drawer__note">Envío, cupones y método de pago en el siguiente paso.</p>
<button class="btn btn--primary btn--block btn--lg" data-go ${blocked ? 'disabled' : ''}>Realizar pedido <span class="btn__price">${money(s.subtotal)}</span></button>`;
    $('[data-go]', foot).addEventListener('click', () => ui.goCheckout());
  };
  ui.goCheckout = () => {
    if (C.me()) { location.href = 'checkout.html'; return; }
    ui.auth({ reason: 'Inicia sesión o crea tu cuenta para terminar tu pedido. Tu carrito se queda como está.', then: () => { location.href = 'checkout.html'; } });
  };

  /* ---------- ficha de producto y personalización (RF04) ---------- */
  ui.product = (pid, editLine) => {
    const p = C.product(pid); if (!p) return;
    const burger = C.isBurgerLike(p);
    const st = {
      removed: editLine && editLine.custom.removed ? editLine.custom.removed.slice() : [],
      added: editLine && editLine.custom.added ? Object.assign({}, editLine.custom.added) : {},
      drink: editLine && editLine.custom.drink || (p.drinkChoice ? 'jamaica' : null),
      note: editLine && editLine.custom.note || '',
      qty: editLine ? editLine.qty : 1
    };
    let prevStack = burger ? C.composeStack(p, st) : [];
    let el = $('#pdlg'); if (el) el.remove();
    el = document.createElement('div');
    el.id = 'pdlg'; el.className = 'layer layer--center'; el.hidden = true;
    const extras = burger ? C.SEED.extrasOrder.filter(id => !(id === 'carne' && C.baseBurger(p).stack.indexOf('carne_veg') >= 0)) : [];
    el.innerHTML = `<div class="layer__scrim" data-x></div>
<div class="dialog dialog--product" role="dialog" aria-modal="true" aria-labelledby="pd-t">
  <button class="iconbtn dialog__close" data-x aria-label="Cerrar"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg></button>
  <div class="pd__stage" style="--tone:${p.tone || '#F1B31C'}"><div class="pd__disc"></div><div class="pd__art" data-art></div></div>
  <div class="pd__main">
    <div class="pd__scroll">
      ${p.tag ? `<p class="tag">${esc(p.tag)}</p>` : ''}
      <h2 id="pd-t" class="pd__name">${esc(p.name)}</h2>
      <p class="pd__desc">${esc(p.desc)}</p>
      <p class="pd__base">${money(p.price)}</p>
      ${p.available === false ? '<p class="notice notice--bad">Este producto no está disponible por ahora.</p>' : ''}
      ${burger && C.removables(p).length ? `<fieldset class="opt-group"><legend>Quitar ingredientes</legend><div class="chips">${C.removables(p).map(id => `<button type="button" class="chip chip--rm" aria-pressed="${st.removed.indexOf(id) >= 0}" data-rm="${id}">${esc(C.ING[id].name)}</button>`).join('')}</div></fieldset>` : ''}
      ${burger ? `<fieldset class="opt-group"><legend>Agregar extras${p.burgers > 1 ? ' <span class="opt">se aplican a las dos</span>' : ''}</legend><ul class="extras">${extras.map(id => `<li class="extra"><span class="extra__n">${esc(C.ING[id].name)}</span><span class="extra__p">+${money(C.ING[id].extra * (p.burgers || 1))}</span>
        <div class="step step--sm"><button type="button" class="step__b" data-sub="${id}" aria-label="Quitar ${esc(C.ING[id].name)}">−</button><span class="step__n" data-cnt="${id}">${st.added[id] || 0}</span><button type="button" class="step__b" data-add="${id}" aria-label="Agregar ${esc(C.ING[id].name)}">+</button></div></li>`).join('')}</ul></fieldset>` : ''}
      ${p.drinkChoice ? `<fieldset class="opt-group"><legend>Bebida${p.burgers > 1 ? 's' : ''}</legend><div class="radios">${C.SEED.drinks.map(d => `<label class="radio"><input type="radio" name="drink" value="${d.id}" ${st.drink === d.id ? 'checked' : ''}><span>${esc(d.name)}${d.extra ? ' <em>+' + money(d.extra * (p.burgers || 1)) + '</em>' : ''}</span></label>`).join('')}</div></fieldset>` : ''}
      <div class="field"><label for="pd-note">Indicaciones <span class="opt">opcional</span></label><input id="pd-note" maxlength="140" value="${esc(st.note)}" placeholder="Bien cocida, salsa aparte…"></div>
    </div>
    <div class="pd__foot">
      <div class="step"><button class="step__b" data-qdec aria-label="Uno menos">−</button><span class="step__n" data-qty>${st.qty}</span><button class="step__b" data-qinc aria-label="Uno más">+</button></div>
      <button class="btn btn--primary btn--lg pd__add" data-addcart ${p.available === false ? 'disabled' : ''}><span class="pd__lbl" data-short="${editLine ? 'Guardar' : 'Agregar'}">${editLine ? 'Guardar cambios' : 'Agregar al pedido'}</span><span class="btn__price" data-total></span></button>
    </div>
  </div>
</div>`;
    document.body.appendChild(el);
    const art = $('[data-art]', el);
    if (C.photo(p)) art.style.setProperty('--ph', 'url(' + C.photo(p) + ')');
    const render = (dropAt) => {
      const h = C.art(p, st, { drop: dropAt, eager: true }); if (h !== art._h) { art.innerHTML = h; art._h = h; }
      $('[data-total]', el).textContent = money(C.unitPrice(p, st) * st.qty);
      $('[data-qty]', el).textContent = st.qty;
      extras.forEach(id => { const c = $(`[data-cnt="${id}"]`, el); if (c) c.textContent = st.added[id] || 0; });
    };
    const restack = () => {
      const next = C.composeStack(p, st);
      let drop;
      if (next.length > prevStack.length) { let i = 0; while (i < prevStack.length && prevStack[i] === next[i]) i++; drop = i + 1; }
      prevStack = next; render(drop);
    };
    el.addEventListener('click', e => {
      if (e.target.closest('[data-x]')) return ui.closeLayer(el);
      const rm = e.target.closest('[data-rm]');
      if (rm) { const id = rm.dataset.rm; const i = st.removed.indexOf(id); if (i >= 0) st.removed.splice(i, 1); else st.removed.push(id); rm.setAttribute('aria-pressed', i < 0); return restack(); }
      const add = e.target.closest('[data-add]');
      if (add) { const id = add.dataset.add; const n = st.added[id] || 0; if (n >= C.ING[id].max) { ui.toast('Máximo ' + C.ING[id].max + ' de ' + esc(C.ING[id].name.toLowerCase()) + '.'); return; } st.added[id] = n + 1; return restack(); }
      const sub = e.target.closest('[data-sub]');
      if (sub) { const id = sub.dataset.sub; if (st.added[id]) { st.added[id]--; if (!st.added[id]) delete st.added[id]; } return restack(); }
      if (e.target.closest('[data-qinc]')) { st.qty = Math.min(20, st.qty + 1); return render(); }
      if (e.target.closest('[data-qdec]')) { st.qty = Math.max(1, st.qty - 1); return render(); }
      if (e.target.closest('[data-addcart]')) {
        st.note = $('#pd-note', el).value;
        C.addToCart(p.id, st, st.qty, editLine && editLine.key);
        ui.closeLayer(el);
        ui.toast((editLine ? 'Guardamos los cambios en ' : 'Agregamos ') + '<b>' + esc(p.name) + '</b>. <button class="linkbtn" data-open-cart>Ver carrito</button>', 'ok');
        if (editLine && $('#cart') && !$('#cart').hidden) ui.renderCart();
      }
    });
    el.addEventListener('change', e => { if (e.target.name === 'drink') { st.drink = e.target.value; render(); } });
    render();
    ui.openLayer(el);
  };
  document.addEventListener('click', e => { if (e.target.closest('[data-open-cart]')) ui.cart(); });

  /* ---------- puerta de acceso para paneles ---------- */
  ui.gate = (roles, title) => {
    const me = C.me();
    if (me && roles.indexOf(me.role) >= 0) return me;
    const main = $('#main');
    main.innerHTML = `<section class="gate"><div class="wrap gate__in"><p class="eyebrow">Acceso restringido</p><h1 class="h2">${title}</h1>
<p class="lead">${me ? 'Tu cuenta (' + esc(me.email) + ') no tiene permiso para esta sección.' : 'Inicia sesión con una cuenta del equipo para continuar.'}</p>
<button class="btn btn--primary" data-login-gate>Iniciar sesión con otra cuenta</button></div></section>`;
    $('[data-login-gate]').addEventListener('click', () => { if (me) C.logout(); ui.auth({ reason: 'Usa una cuenta del equipo: sucursal, reparto o admin.', then: () => location.reload() }); });
    return null;
  };

  /* ---------- arranque común ---------- */
  ui.init = (opts) => {
    opts = opts || {};
    ui.header(opts);
    ui.footer();
    if (!opts.noNotice) ui.privacyNotice();
    C.on('cart', ui.syncCount);
    window.addEventListener('storage', e => { if (e.key === 'comal.v1.session') location.reload(); });
  };
})();

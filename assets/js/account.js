/* COMAL · cuenta del cliente: historial y calificación (RF12), correos (RF11), perfil y derechos ARCO (RNF06) */
(function () {
  'use strict';
  const C = window.C;
  const { $, $$, esc, money } = C;

  C.ready.then(() => {
    C.ui.init({});
    const host = $('[data-acct-page]');
    const me = C.me();
    if (!me) {
      host.innerHTML = `<div class="lookup"><h1 class="h1">Tu cuenta.</h1><p class="lead">Inicia sesión para ver tus pedidos, tus correos y tu perfil.</p><button class="btn btn--primary" data-li>Iniciar sesión</button></div>`;
      $('[data-li]').addEventListener('click', () => C.ui.auth({ then: () => location.reload() }));
      return;
    }
    if (me.role !== 'cliente') { location.href = me.role === 'admin' ? 'admin.html' : 'sucursal.html'; return; }

    const TABS = [['pedidos', 'Pedidos'], ['correos', 'Correos'], ['perfil', 'Perfil']];
    const tab = () => (TABS.find(t => '#' + t[0] === location.hash) || TABS[0])[0];
    host.innerHTML = `<div class="app__head"><div><p class="eyebrow">Mi cuenta</p><h1 class="h2">Hola, ${esc(me.name.split(' ')[0])}.</h1></div>
<nav class="tabs" aria-label="Secciones de la cuenta">${TABS.map(([id, l]) => `<a class="tabs__a" href="#${id}" data-tab="${id}">${l}<span data-badge="${id}"></span></a>`).join('')}</nav></div><div data-pane></div>`;
    const pane = $('[data-pane]');

    function badges() {
      const unread = C.outbox().filter(m => m.to === me.email && !m.read).length;
      $('[data-badge="correos"]').textContent = unread ? unread : '';
      $$('[data-tab]').forEach(a => a.setAttribute('aria-current', a.dataset.tab === tab() ? 'page' : 'false'));
    }

    function pedidos() {
      const mine = C.orders().filter(o => o.userId === me.id).sort((a, b) => b.createdAt - a.createdAt);
      const done = mine.filter(o => o.status === 'entregado');
      const count = {}; done.forEach(o => o.items.forEach(i => { count[i.name] = (count[i.name] || 0) + i.qty; }));
      const fav = Object.keys(count).sort((a, b) => count[b] - count[a])[0];
      const active = mine.filter(o => ['entregado', 'cancelado'].indexOf(o.status) < 0);
      const past = mine.filter(o => ['entregado', 'cancelado'].indexOf(o.status) >= 0);
      const row = o => `<article class="ocard" data-oid="${o.id}">
  <div class="ocard__top"><a class="ocard__id" href="pedido.html?id=${o.id}">${o.id}</a><span class="badge badge--${C.STATES[o.status].tone}">${esc(C.stateLabel(o))}</span></div>
  <p class="ocard__meta">${C.dateTime(o.createdAt)} · ${o.mode === 'domicilio' ? 'A domicilio' : 'Recogido en sucursal'}</p>
  <p class="ocard__items">${o.items.map(i => i.qty + '× ' + esc(i.name)).join(', ')}</p>
  <div class="ocard__foot"><b>${money(o.total)}</b>
    <div class="ocard__act">${o.rating ? C.starsHTML(o.rating.stars) : ''}
      ${o.status === 'entregado' && !o.rating ? '<button class="linkbtn" data-rate>Calificar</button>' : ''}
      ${['entregado', 'cancelado'].indexOf(o.status) >= 0 ? '<button class="linkbtn" data-again>Volver a pedir</button>' : ''}
      <a class="linkbtn" href="pedido.html?id=${o.id}">${['entregado', 'cancelado'].indexOf(o.status) >= 0 ? 'Ver detalle' : 'Rastrear'}</a></div></div>
  <div data-rateslot></div></article>`;
      pane.innerHTML = `<dl class="kpis kpis--3"><div class="kpi"><dt>Pedidos entregados</dt><dd>${done.length}</dd></div><div class="kpi"><dt>Total gastado</dt><dd>${money(done.reduce((s, o) => s + o.total, 0))}</dd></div><div class="kpi"><dt>Tu favorita</dt><dd class="kpi__txt">${fav ? esc(fav) : '—'}</dd></div></dl>
${active.length ? `<h2 class="h3 sec-t">En curso</h2><div class="ogrid">${active.map(row).join('')}</div>` : ''}
<h2 class="h3 sec-t">Historial</h2>${past.length ? `<div class="ogrid">${past.map(row).join('')}</div>` : '<div class="empty"><p class="empty__t">Aún no tienes pedidos terminados.</p><a class="btn btn--primary" href="index.html#menu">Pedir ahora</a></div>'}`;
    }
    pane.addEventListener('click', e => {
      const card = e.target.closest('[data-oid]'); if (!card) return;
      const o = C.order(card.dataset.oid);
      if (e.target.closest('[data-again]')) C.reorder(o);
      if (e.target.closest('[data-rate]')) {
        const slot = $('[data-rateslot]', card);
        if (!slot.firstChild) { slot.appendChild(C.rateForm(o, () => route())); const f = $('input', slot); if (f) f.focus(); }
      }
    });

    function correos(openId) {
      const mails = C.outbox().filter(m => m.to === me.email);
      if (!mails.length) { pane.innerHTML = '<div class="empty"><p class="empty__t">Sin correos todavía.</p><p class="empty__s">Cuando confirmes un pedido, aquí llega la confirmación.</p></div>'; return; }
      const cur = mails.find(m => m.id === openId) || mails[0];
      pane.innerHTML = `<div class="mail"><ul class="mail__list">${mails.map(m => `<li><button class="mail__item ${m.id === cur.id ? 'is-cur' : ''} ${m.read ? '' : 'is-unread'}" data-mail="${m.id}"><b>${esc(m.subject)}</b><span>${C.dateTime(m.at)}</span></button></li>`).join('')}</ul>
<div class="mail__view"><div class="mail__hdr"><p><span class="muted">De</span> pedidos@comal.example</p><p><span class="muted">Para</span> ${esc(m2(cur.to))}</p><h2 class="h3">${esc(cur.subject)}</h2></div><iframe class="mail__frame" title="${esc(cur.subject)}" sandbox="" srcdoc="${esc(cur.html)}"></iframe></div></div>`;
      if (!cur.read) C.set('outbox', C.outbox().map(m => (m.id === cur.id ? Object.assign({}, m, { read: true }) : m)));
      badges();
    }
    const m2 = s => s;
    pane.addEventListener('click', e => { const b = e.target.closest('[data-mail]'); if (b) correos(b.dataset.mail); });

    function perfil() {
      const u = C.me();
      pane.innerHTML = `<div class="cols2">
<form class="panel" data-pf novalidate><h2 class="h3">Tus datos</h2>
  <div class="field"><label for="p-n">Nombre</label><input id="p-n" name="name" value="${esc(u.name)}" autocomplete="name"><p class="field__err" data-err="name"></p></div>
  <div class="field"><label for="p-e">Correo</label><input id="p-e" value="${esc(u.email)}" disabled></div>
  <div class="field"><label for="p-t">Teléfono <span class="opt">opcional</span></label><input id="p-t" name="phone" value="${esc(u.phone || '')}" autocomplete="tel" inputmode="tel"></div>
  <div class="field"><label for="p-s">Dirección guardada</label><input id="p-s" name="street" value="${esc(u.street || '')}" placeholder="Calle y número"></div>
  <div class="field"><label for="p-c">Colonia</label><select id="p-c" name="colonia"><option value="">Sin colonia</option>${C.branches().map(b => b.colonias.map(c => `<option ${u.colonia === c ? 'selected' : ''}>${esc(c)}</option>`).join('')).join('')}</select></div>
  <button class="btn btn--ink" type="submit">Guardar cambios</button></form>
<div class="stackcol">
<form class="panel" data-pw novalidate><h2 class="h3">Contraseña</h2>
  <div class="field"><label for="pw-c">Actual</label><input id="pw-c" name="cur" type="password" autocomplete="current-password"></div>
  <div class="field"><label for="pw-n">Nueva</label><input id="pw-n" name="next" type="password" autocomplete="new-password"><p class="field__hint">8 caracteres o más, con letras y números.</p></div>
  <p class="field__err" data-err="pw"></p><button class="btn btn--ink" type="submit">Cambiar contraseña</button></form>
<div class="panel"><h2 class="h3">Privacidad</h2><p class="muted">Aceptaste el aviso de privacidad el ${C.date(u.privacyAcceptedAt || u.createdAt)}. Puedes ejercer tus derechos ARCO: acceder a tus datos, corregirlos o cancelar tu cuenta.</p>
  <div class="btnrow"><button class="btn btn--ghost btn--sm" data-export>Descargar mis datos</button><button class="btn btn--ghost btn--sm btn--danger" data-delete>Eliminar mi cuenta</button></div>
  <p class="small"><a href="privacidad.html">Leer el aviso de privacidad</a></p></div>
</div></div>`;
      $('[data-pf]').addEventListener('submit', e => {
        e.preventDefault(); const f = e.target;
        if (f.name.value.trim().length < 2) { $('[data-err="name"]', f).textContent = 'Escribe tu nombre.'; return; }
        C.updateUser(u.id, { name: f.name.value.trim(), phone: f.phone.value.trim(), street: f.street.value.trim(), colonia: f.colonia.value });
        C.ui.toast('Guardamos tus datos.', 'ok');
      });
      $('[data-pw]').addEventListener('submit', async e => {
        e.preventDefault(); const f = e.target; const err = $('[data-err="pw"]', f); err.textContent = '';
        try { await C.changePassword(u.id, f.cur.value, f.next.value); f.reset(); C.ui.toast('Cambiamos tu contraseña.', 'ok'); } catch (x) { err.textContent = x.message; }
      });
      $('[data-export]').addEventListener('click', () => {
        const data = { cuenta: C.publicUser(u), telefono: u.phone, direccion: { calle: u.street, colonia: u.colonia }, pedidos: C.orders().filter(o => o.userId === u.id), correos: C.outbox().filter(m => m.to === u.email).map(m => ({ asunto: m.subject, fecha: new Date(m.at).toISOString() })) };
        const a = document.createElement('a');
        a.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
        a.download = 'comal-mis-datos.json'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
      });
      $('[data-delete]').addEventListener('click', async () => {
        if (!(await C.ui.confirm('¿Eliminar tu cuenta?', 'Borramos tu nombre, correo, teléfono y dirección. Tus pedidos se conservan sin datos personales para la contabilidad de la sucursal.', 'Eliminar cuenta', 'bad'))) return;
        C.set('orders', C.orders().map(o => (o.userId === u.id ? Object.assign({}, o, { userId: 'eliminado', customer: 'Cliente eliminado', email: '', address: o.address ? { street: '—', colonia: o.address.colonia, refs: '' } : null }) : o)));
        C.set('outbox', C.outbox().filter(m => m.to !== u.email));
        C.set('users', C.users().filter(x => x.id !== u.id));
        C.logout(); location.href = 'index.html';
      });
    }

    function route() { badges(); ({ pedidos, correos, perfil })[tab()](); }
    window.addEventListener('hashchange', route);
    C.on('orders', () => { if (tab() === 'pedidos' && !$('[data-rateslot] form')) pedidos(); });
    C.on('outbox', badges);
    route();
  });
})();

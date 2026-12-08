/* COMAL · panel de sucursal (RF13) y de reparto (confirmar entrega) */
(function () {
  'use strict';
  const C = window.C;
  const { $, $$, esc, money } = C;

  C.ready.then(() => {
    $('[data-logo]').innerHTML = C.logo({ color: '#F2EBDF', accent: '#F1B31C' });
    const me = C.ui.gate(['sucursal', 'repartidor', 'admin'], 'Panel de sucursal');
    renderMe(me);
    if (!me) return;

    const canKitchen = me.role !== 'repartidor';
    const st = {
      view: !canKitchen || location.hash === '#reparto' ? 'reparto' : 'cocina',
      branch: me.branchId || C.get('staffBranch', 'roma')
    };
    let known = null;

    function renderMe(u) {
      $('[data-me]').innerHTML = u ? `<span class="avatar avatar--dark">${esc(C.initials(u.name))}</span><span class="cbar__who"><b>${esc(u.name)}</b><small>${{ sucursal: 'Cocina', repartidor: 'Reparto', admin: 'Administración' }[u.role]}</small></span><button class="cbtn cbtn--ghost" data-out>Salir</button>` : '';
      const o = $('[data-out]'); if (o) o.addEventListener('click', () => { C.logout(); location.href = 'index.html'; });
    }

    function bar() {
      const br = C.branch(st.branch);
      const today = new Date(); today.setHours(0, 0, 0, 0);
      const todays = C.orders().filter(o => o.branchId === st.branch && o.createdAt >= today.getTime());
      const delivered = todays.filter(o => o.status === 'entregado');
      $('[data-bar]').innerHTML = `
${me.role === 'admin' ? `<label class="sr" for="brsel">Sucursal</label><select id="brsel" class="csel">${C.branches().map(b => `<option value="${b.id}" ${b.id === st.branch ? 'selected' : ''}>${esc(b.name)}</option>`).join('')}</select>` : `<span class="cbar__branch">${esc(br.name)}</span>`}
${canKitchen ? `<div class="cseg" role="tablist" aria-label="Vista"><button role="tab" aria-selected="${st.view === 'cocina'}" data-view="cocina">Cocina</button><button role="tab" aria-selected="${st.view === 'reparto'}" data-view="reparto">Reparto</button></div>` : ''}
${canKitchen ? `<label class="cswitch"><input type="checkbox" data-open ${br.open ? 'checked' : ''}><span></span>${br.open ? 'Recibiendo pedidos' : 'Pedidos en pausa'}</label>` : ''}
<span class="cbar__stat">Hoy <b>${delivered.length}</b> entregados · <b>${money(delivered.reduce((s, o) => s + o.total, 0))}</b></span>
<span class="cbar__clock" data-clock>${C.time(Date.now())}</span>`;
    }
    $('[data-bar]').addEventListener('click', e => {
      const v = e.target.closest('[data-view]');
      if (v) { st.view = v.dataset.view; history.replaceState(null, '', st.view === 'reparto' ? '#reparto' : '#'); render(); }
    });
    $('[data-bar]').addEventListener('change', e => {
      if (e.target.id === 'brsel') { st.branch = e.target.value; C.set('staffBranch', st.branch); known = null; render(); }
      if (e.target.matches('[data-open]')) { C.saveBranches(C.branches().map(b => (b.id === st.branch ? Object.assign({}, b, { open: e.target.checked }) : b))); C.ui.toast(e.target.checked ? 'La sucursal vuelve a recibir pedidos.' : 'Pausamos los pedidos en línea de esta sucursal.'); render(); }
    });

    const mins = ts => Math.max(0, Math.floor((Date.now() - ts) / 6e4));
    const since = o => { const h = o.history.filter(x => x.status === o.status).pop(); return h ? h.at : o.createdAt; };
    const itemsHTML = o => `<ul class="kt__items">${o.items.map(i => `<li><b>${i.qty}</b><span>${esc(i.name)}${i.desc.length ? `<small>${i.desc.map(d => `<i class="${/^Sin /.test(d) ? 'rm' : /^\+/.test(d) ? 'ad' : ''}">${esc(d)}</i>`).join('')}</small>` : ''}</span></li>`).join('')}</ul>`;
    const payHTML = o => o.payment.method === 'efectivo' ? `<p class="kt__pay kt__pay--cash">Cobrar ${money(o.total)}${o.payment.cashFor ? ' · paga con ' + money(o.payment.cashFor) + ' · cambio ' + money(o.payment.cashFor - o.total) : ''}</p>` : `<p class="kt__pay">Pagado con ${esc(o.payment.brand || 'tarjeta')}</p>`;

    function ticket(o, action) {
      const m = mins(since(o));
      const late = (o.status === 'pagado' && m >= 5) || (o.status === 'en_preparacion' && m >= 15);
      return `<article class="kt ${late ? 'is-late' : ''} ${known && !known.has(o.id) ? 'is-new' : ''}" data-id="${o.id}">
  <header class="kt__head"><span class="kt__id">${o.id.replace('CM-', '#')}</span><span class="kt__mode kt__mode--${o.mode}">${o.mode === 'domicilio' ? 'Domicilio' : 'Recoge'}</span><span class="kt__age" title="Tiempo en este estado">${m} min</span></header>
  <p class="kt__cust">${esc(o.customer)}</p>
  ${itemsHTML(o)}
  <footer class="kt__foot">${payHTML(o)}${action}</footer></article>`;
    }

    function cocina(list) {
      const col = (title, s, items, act) => `<section class="kcol" aria-labelledby="kc-${s}"><header class="kcol__h"><h2 id="kc-${s}">${title}</h2><span class="kcol__n">${items.length}</span></header><div class="kcol__list">${items.length ? items.map(o => ticket(o, act(o))).join('') : '<p class="kcol__empty">Sin pedidos</p>'}</div></section>`;
      const by = s => list.filter(o => o.status === s).sort((a, b) => a.createdAt - b.createdAt);
      const pending = by('pendiente_pago').length;
      const done = list.filter(o => o.status === 'entregado').sort((a, b) => b.createdAt - a.createdAt).slice(0, 6);
      return `<div class="board">
${col('Nuevos', 'pagado', by('pagado'), () => '<button class="cbtn cbtn--go" data-to="en_preparacion">Aceptar y preparar</button>')}
${col('En preparación', 'en_preparacion', by('en_preparacion'), () => '<button class="cbtn cbtn--ok" data-to="listo">Marcar listo</button>')}
${col('Listos', 'listo', by('listo'), o => o.mode === 'sucursal' ? `<button class="cbtn cbtn--ok" data-to="entregado">${o.payment.method === 'efectivo' ? 'Cobrar y entregar' : 'Entregar en mostrador'}</button>` : '<span class="kt__wait">Esperando repartidor</span>')}
<section class="kcol kcol--done" aria-labelledby="kc-done"><header class="kcol__h"><h2 id="kc-done">Entregados</h2><span class="kcol__n">${done.length}</span></header><div class="kcol__list">${done.map(o => `<div class="kmini"><b>${o.id.replace('CM-', '#')}</b><span>${esc(o.customer)}</span><span>${C.time(o.history[o.history.length - 1].at)}</span></div>`).join('') || '<p class="kcol__empty">Aún nada hoy</p>'}
${pending ? `<p class="kcol__note">${pending} ${pending === 1 ? 'pedido espera' : 'pedidos esperan'} confirmación de pago</p>` : ''}</div></section></div>`;
    }

    function reparto(list) {
      const ready = list.filter(o => o.status === 'listo' && o.mode === 'domicilio').sort((a, b) => a.createdAt - b.createdAt);
      const road = list.filter(o => o.status === 'en_camino' && (me.role !== 'repartidor' || !o.driverId || o.driverId === me.id));
      const card = (o, act) => `<article class="kt kt--ride" data-id="${o.id}">
  <header class="kt__head"><span class="kt__id">${o.id.replace('CM-', '#')}</span><span class="kt__age">${mins(since(o))} min</span></header>
  <p class="kt__cust">${esc(o.customer)}</p>
  <p class="kt__addr">${esc(o.address.street)}<br>${esc(o.address.colonia)}${o.address.refs ? '<small>' + esc(o.address.refs) + '</small>' : ''}</p>
  <p class="kt__n">${o.items.reduce((s, i) => s + i.qty, 0)} productos</p>
  <footer class="kt__foot">${payHTML(o)}${act}</footer></article>`;
      return `<div class="board board--2">
<section class="kcol" aria-labelledby="rc-1"><header class="kcol__h"><h2 id="rc-1">Listos para salir</h2><span class="kcol__n">${ready.length}</span></header><div class="kcol__list">${ready.map(o => card(o, '<button class="cbtn cbtn--go" data-to="en_camino">Recoger y salir</button>')).join('') || '<p class="kcol__empty">Nada por recoger</p>'}</div></section>
<section class="kcol" aria-labelledby="rc-2"><header class="kcol__h"><h2 id="rc-2">En camino</h2><span class="kcol__n">${road.length}</span></header><div class="kcol__list">${road.map(o => card(o, `<form class="kt__code" data-deliver novalidate><label for="cd-${o.id}">Código del cliente</label><div><input id="cd-${o.id}" name="code" inputmode="numeric" maxlength="4" placeholder="0000" autocomplete="off"><button class="cbtn cbtn--ok" type="submit">Confirmar entrega</button></div><p class="kt__err" data-err></p></form>
  <a class="cbtn cbtn--ghost cbtn--sm" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(o.address.street + ', ' + o.address.colonia + ', Ciudad de México')}" target="_blank" rel="noopener">Abrir en mapas</a>`)).join('') || '<p class="kcol__empty">Sin entregas en curso</p>'}</div></section></div>`;
    }

    function chime() {
      try {
        const a = new (window.AudioContext || window.webkitAudioContext)();
        [880, 1320].forEach((f, i) => { const o = a.createOscillator(), g = a.createGain(); o.frequency.value = f; g.gain.setValueAtTime(0.0001, a.currentTime + i * 0.16); g.gain.exponentialRampToValueAtTime(0.2, a.currentTime + i * 0.16 + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + i * 0.16 + 0.3); o.connect(g).connect(a.destination); o.start(a.currentTime + i * 0.16); o.stop(a.currentTime + i * 0.16 + 0.32); });
      } catch (e) { /* sin audio */ }
    }

    function render() {
      const codes = {}; $$('[data-deliver] input').forEach(i => { codes[i.id] = i.value; });
      const today = new Date(); today.setHours(0, 0, 0, 0);
      const list = C.orders().filter(o => o.branchId === st.branch && (o.createdAt >= today.getTime() || ['pagado', 'en_preparacion', 'listo', 'en_camino'].indexOf(o.status) >= 0));
      const fresh = list.filter(o => o.status === 'pagado').map(o => o.id);
      if (known && fresh.some(id => !known.has(id))) { chime(); C.ui.toast('Entró un pedido nuevo.', 'ok'); }
      bar();
      $('[data-console]').innerHTML = st.view === 'cocina' ? cocina(list) : reparto(list);
      known = new Set(fresh.concat(known ? Array.from(known) : []));
      Object.keys(codes).forEach(k => { const i = document.getElementById(k); if (i) i.value = codes[k]; });
    }

    $('[data-console]').addEventListener('click', e => {
      const b = e.target.closest('[data-to]'); if (!b) return;
      const id = b.closest('[data-id]').dataset.id;
      try {
        C.transition(id, b.dataset.to, { by: me.role === 'repartidor' ? 'repartidor' : 'sucursal', note: b.dataset.to === 'en_camino' ? 'Salió con ' + me.name : '', patch: b.dataset.to === 'en_camino' ? { driverId: me.id } : b.dataset.to === 'entregado' ? { payment: Object.assign({}, C.order(id).payment, C.order(id).payment.method === 'efectivo' ? { status: 'cobrado' } : {}) } : null });
        C.ui.toast(id + ' → ' + C.STATES[b.dataset.to].label, 'ok');
      } catch (err) { C.ui.toast(esc(err.message), 'bad'); }
      render();
    });
    $('[data-console]').addEventListener('submit', e => {
      const f = e.target.closest('[data-deliver]'); if (!f) return;
      e.preventDefault();
      const id = f.closest('[data-id]').dataset.id; const o = C.order(id);
      if (f.code.value.trim() !== o.code) { $('[data-err]', f).textContent = 'El código no coincide. Pídeselo al cliente.'; f.code.focus(); return; }
      C.transition(id, 'entregado', { by: 'repartidor', note: 'Entrega confirmada con código', patch: { payment: Object.assign({}, o.payment, o.payment.method === 'efectivo' ? { status: 'cobrado' } : {}) } });
      C.ui.toast('Entrega de ' + id + ' confirmada.', 'ok');
      render();
    });

    render();
    C.on('orders', render);
    C.on('branches', bar);
    setInterval(() => { C.sweep(); render(); }, 30000);
    setInterval(() => { const c = $('[data-clock]'); if (c) c.textContent = C.time(Date.now()); }, 10000);
  });
})();

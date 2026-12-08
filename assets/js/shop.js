/* COMAL · tienda: menú por categorías (RF01), búsqueda y filtros (RF02), cupones visibles (RF06) */
(function () {
  'use strict';
  const C = window.C;
  const { $, $$, esc, money } = C;

  C.ready.then(() => {
    C.ui.init({ active: null });

    /* hero: la hamburguesa se arma capa por capa */
    const hb = $('[data-hero-burger]');
    const hp = C.product('la-comal');
    if (hb) hb.innerHTML = '<img class="comal__photo" src="assets/img/hero-comal.webp" alt="" width="900" height="900" fetchpriority="high" decoding="async">';

    /* cupones vigentes */
    const now = Date.now();
    const list = C.coupons().filter(c => c.active && c.featured && (!c.to || c.to > now) && (!c.from || c.from <= now));
    $('[data-coupons]').innerHTML = list.map(c => `<article class="coupon">
      <div class="coupon__l"><p class="coupon__code">${esc(c.code)}</p><p class="coupon__desc">${esc(c.desc)}</p></div>
      <div class="coupon__r"><p class="coupon__until">Hasta el ${C.date(c.to)}</p><button class="btn btn--sm btn--paper" data-copy="${esc(c.code)}">Copiar código</button></div>
    </article>`).join('') || '<p>Sin cupones activos por ahora.</p>';
    $('[data-coupons]').addEventListener('click', e => {
      const b = e.target.closest('[data-copy]'); if (!b) return;
      const code = b.dataset.copy;
      (navigator.clipboard ? navigator.clipboard.writeText(code) : Promise.reject()).then(
        () => C.ui.toast('Copiamos <b>' + esc(code) + '</b>. Pégalo al revisar tu pedido.', 'ok'),
        () => C.ui.toast('Tu código: <b>' + esc(code) + '</b>'));
      C.set('pendingCoupon', code);
    });

    /* menú */
    const st = { cat: C.param('cat') || 'todo', q: '', max: 400, sort: 'rec' };
    const catsEl = $('[data-cats]'), menuEl = $('[data-menu]'), resEl = $('[data-results]');
    const card = p => {
      const out = p.available === false;
      return `<article class="pcard${out ? ' is-out' : ''}" style="--tone:${p.tone || '#F1B31C'}">
  <button class="pcard__hit" data-open="${p.id}" aria-label="Ver ${esc(p.name)}"></button>
  <div class="pcard__art"><div class="pcard__disc"></div>${C.art(p)}</div>
  <div class="pcard__body">
    <div class="pcard__meta">${p.tag ? `<span class="tag">${esc(p.tag)}</span>` : ''}${out ? '<span class="tag tag--bad">Agotado</span>' : ''}</div>
    <h3 class="pcard__name">${esc(p.name)}</h3>
    <p class="pcard__desc">${esc(p.desc)}</p>
    <div class="pcard__foot"><span class="pcard__price">${money(p.price)}</span>
      <button class="addbtn" data-quick="${p.id}" ${out ? 'disabled' : ''} aria-label="Agregar ${esc(p.name)} al pedido"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg></button></div>
  </div></article>`;
    };
    const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
    const render = () => {
      const all = C.products();
      const q = norm(st.q);
      let items = all.filter(p => (st.cat === 'todo' || p.cat === st.cat) && p.price <= st.max &&
        (!q || norm(p.name + ' ' + p.desc + ' ' + (p.tag || '') + ' ' + C.categories().find(c => c.id === p.cat).name).indexOf(q) >= 0));
      const sorters = { asc: (a, b) => a.price - b.price, desc: (a, b) => b.price - a.price, az: (a, b) => a.name.localeCompare(b.name, 'es') };
      if (sorters[st.sort]) items = items.slice().sort(sorters[st.sort]);

      catsEl.innerHTML = [{ id: 'todo', name: 'Todo' }].concat(C.categories()).map(c => {
        const n = c.id === 'todo' ? all.length : all.filter(p => p.cat === c.id).length;
        return `<button role="tab" class="cat" aria-selected="${st.cat === c.id}" data-cat="${c.id}">${c.name}<span>${n}</span></button>`;
      }).join('');

      const filtered = st.q || st.max < 400 || st.sort !== 'rec';
      resEl.textContent = filtered ? (items.length === 1 ? '1 resultado' : items.length + ' resultados') : '';
      if (!items.length) {
        menuEl.innerHTML = `<div class="empty empty--wide"><p class="empty__t">Nada con “${esc(st.q)}” ${st.max < 400 ? 'hasta ' + money(st.max) : ''}.</p><p class="empty__s">Prueba con otra palabra o sube el precio máximo.</p><button class="btn btn--ink" data-clear>Limpiar filtros</button></div>`;
        return;
      }
      if (st.cat === 'todo' && !filtered) {
        menuEl.innerHTML = C.categories().map(c => {
          const ps = items.filter(p => p.cat === c.id); if (!ps.length) return '';
          return `<div class="catblock" id="cat-${c.id}"><div class="catblock__head"><h3 class="catblock__t">${c.name}</h3><span class="catblock__n">${String(ps.length).padStart(2, '0')}</span></div><div class="grid">${ps.map(card).join('')}</div></div>`;
        }).join('');
      } else menuEl.innerHTML = `<div class="grid">${items.map(card).join('')}</div>`;
    };
    render();

    catsEl.addEventListener('click', e => { const b = e.target.closest('[data-cat]'); if (!b) return; st.cat = b.dataset.cat; render(); });
    catsEl.addEventListener('keydown', e => {
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
      const tabs = $$('[data-cat]', catsEl); const i = tabs.indexOf(document.activeElement); if (i < 0) return;
      const n = tabs[(i + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length]; st.cat = n.dataset.cat; render(); $(`[data-cat="${st.cat}"]`, catsEl).focus();
    });
    let t; $('#q').addEventListener('input', e => { clearTimeout(t); t = setTimeout(() => { st.q = e.target.value.trim(); render(); }, 120); });
    $('#pmax').addEventListener('input', e => { st.max = +e.target.value; $('[data-pmax-out]').textContent = money(st.max); render(); });
    $('#sort').addEventListener('change', e => { st.sort = e.target.value; render(); });
    menuEl.addEventListener('click', e => {
      if (e.target.closest('[data-clear]')) { st.q = ''; st.max = 400; st.sort = 'rec'; $('#q').value = ''; $('#pmax').value = 400; $('[data-pmax-out]').textContent = '$400'; $('#sort').value = 'rec'; return render(); }
      const q = e.target.closest('[data-quick]');
      if (q) {
        const p = C.product(q.dataset.quick);
        if (C.isBurgerLike(p)) return C.ui.product(p.id);
        C.addToCart(p.id, {}, 1);
        q.classList.add('is-added'); setTimeout(() => q.classList.remove('is-added'), 700);
        return C.ui.toast('Agregamos <b>' + esc(p.name) + '</b>. <button class="linkbtn" data-open-cart>Ver carrito</button>', 'ok');
      }
      const o = e.target.closest('[data-open]'); if (o) C.ui.product(o.dataset.open);
    });
    C.on('products', render);

    /* arma la tuya */
    const ex = $('[data-exploded]');
    if (ex) ex.innerHTML = '<img class="build__photo" src="assets/img/arma-capas.webp" alt="" width="900" height="900" loading="lazy" decoding="async">';
    $('[data-pricelist]').innerHTML = ['carne', 'tocino', 'aguacate', 'queso', 'jalapeno', 'huevo'].map(id => `<li><span>${esc(C.ING[id].name)}</span><i></i><b>+${money(C.ING[id].extra)}</b></li>`).join('');
    $$('[data-build]').forEach(b => b.addEventListener('click', () => C.ui.product(b.dataset.build)));

    /* sucursales */
    $('[data-stores]').innerHTML = C.branches().map(b => `<article class="store">
  <p class="store__district">${esc(b.district.split(',')[0])}</p>
  <div class="store__body">
    <p class="store__status ${b.open ? 'is-open' : ''}">${b.open ? 'Recibe pedidos en línea' : 'Pausada por ahora'}</p>
    <dl class="store__dl"><div><dt>Dirección</dt><dd>${esc(b.street)}, ${esc(b.district)}</dd></div><div><dt>Horario</dt><dd data-assumed>${esc(b.hours)} · todos los días</dd></div>
    <div><dt>Entregamos en</dt><dd>${b.colonias.map(esc).join(', ')}</dd></div></dl>
    <a class="btn btn--ghost btn--sm" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(b.street + ', ' + b.district + ', Ciudad de México')}" target="_blank" rel="noopener">Cómo llegar</a>
  </div></article>`).join('');

    if (location.hash === '#carrito') C.ui.cart();
  });
})();

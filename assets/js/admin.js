/* COMAL · panel administrativo (RF14): reportes, pedidos, menú y precios, promociones, sucursales */
(function () {
  'use strict';
  const C = window.C;
  const { $, $$, esc, money } = C;
  const DAY = 864e5;
  const ART_TYPES = [['fries', 'Papas'], ['friesCheese', 'Papas con queso'], ['friesSweet', 'Papas de camote'], ['rings', 'Aros'], ['cup', 'Vaso'], ['bottle', 'Botella'], ['shake', 'Malteada'], ['pie', 'Rebanada'], ['churros', 'Churros']];
  const STACK_ORDER = ['salsa', 'chipotle', 'verde', 'tocino', 'aguacate', 'pina', 'hongos', 'cebolla', 'huevo', 'oaxaca', 'jalapeno', 'pepinillo', 'lechuga', 'jitomate'];

  C.ready.then(() => {
    $('[data-logo]').innerHTML = C.logo({ color: '#F2EBDF', accent: '#F1B31C' });
    const me = C.ui.gate(['admin'], 'Panel de administración');
    if (!me) return;
    const SECTIONS = [['resumen', 'Reportes'], ['pedidos', 'Pedidos'], ['menu', 'Menú y precios'], ['promos', 'Promociones'], ['sucursales', 'Sucursales']];
    const cur = () => (SECTIONS.find(s => '#' + s[0] === location.hash) || SECTIONS[0])[0];
    $('[data-me]').innerHTML = `<span class="avatar avatar--dark">${esc(C.initials(me.name))}</span><span><b>${esc(me.name)}</b><small>${esc(me.email)}</small></span><button class="cbtn cbtn--ghost cbtn--sm" data-out>Salir</button>`;
    $('[data-out]').addEventListener('click', () => { C.logout(); location.href = 'index.html'; });
    const main = $('[data-main]');
    const st = { range: 14, oStatus: '', oBranch: '', oQ: '' };

    function nav() { $('[data-nav]').innerHTML = SECTIONS.map(([id, l]) => `<a href="#${id}" ${cur() === id ? 'aria-current="page"' : ''}>${l}</a>`).join('') + '<a href="sucursal.html">Panel de sucursal ↗</a>'; }

    /* ---------- diálogo de formulario ---------- */
    function formDialog(title, body, onSubmit, submitLabel) {
      const el = document.createElement('div');
      el.className = 'layer layer--center'; el.hidden = true;
      el.innerHTML = `<div class="layer__scrim" data-x></div><form class="dialog dialog--form" role="dialog" aria-modal="true" aria-labelledby="fd-t" novalidate>
<button type="button" class="iconbtn dialog__close" data-x aria-label="Cerrar"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg></button>
<h2 id="fd-t" class="dialog__title">${title}</h2><div class="fields">${body}</div><p class="form__err" data-ferr role="alert"></p>
<div class="dialog__act"><button type="button" class="btn btn--ghost" data-x>Cancelar</button><button class="btn btn--primary" type="submit">${submitLabel || 'Guardar'}</button></div></form>`;
      document.body.appendChild(el);
      const close = () => { C.ui.closeLayer(el); setTimeout(() => el.remove(), 300); };
      el.addEventListener('click', e => { if (e.target.closest('[data-x]')) close(); });
      $('form', el).addEventListener('submit', e => {
        e.preventDefault();
        const err = onSubmit(e.target);
        if (err) { $('[data-ferr]', el).textContent = err; return; }
        close();
      });
      C.ui.openLayer(el);
      return el;
    }
    const fld = (label, html, wide) => `<div class="field${wide ? ' field--wide' : ''}"><label>${label}${html}</label></div>`;

    /* ---------- reportes ---------- */
    function resumen() {
      const now = Date.now();
      const start = new Date(now - (st.range - 1) * DAY); start.setHours(0, 0, 0, 0);
      const prevStart = start.getTime() - st.range * DAY;
      const all = C.orders();
      const inR = all.filter(o => o.createdAt >= start.getTime());
      const prev = all.filter(o => o.createdAt >= prevStart && o.createdAt < start.getTime());
      const ok = l => l.filter(o => o.status !== 'cancelado' && o.status !== 'pendiente_pago');
      const sales = l => ok(l).reduce((s, o) => s + o.total, 0);
      const delta = (a, b) => (b ? Math.round(((a - b) / b) * 100) : 0);
      const rated = inR.filter(o => o.rating);
      const avgR = rated.length ? rated.reduce((s, o) => s + o.rating.stars, 0) / rated.length : 0;
      const cancel = inR.length ? Math.round((inR.filter(o => o.status === 'cancelado').length / inR.length) * 100) : 0;
      const ticketAvg = ok(inR).length ? sales(inR) / ok(inR).length : 0;
      const days = [];
      for (let i = 0; i < st.range; i++) {
        const d0 = start.getTime() + i * DAY;
        const dayO = ok(inR).filter(o => o.createdAt >= d0 && o.createdAt < d0 + DAY);
        days.push({ d: new Date(d0), v: dayO.reduce((s, o) => s + o.total, 0), n: dayO.length });
      }
      const prodCount = {}; ok(inR).forEach(o => o.items.forEach(i => { prodCount[i.name] = (prodCount[i.name] || 0) + i.qty; }));
      const top = Object.keys(prodCount).map(k => ({ k, v: prodCount[k] })).sort((a, b) => b.v - a.v).slice(0, 6);
      const byBr = C.branches().map(b => ({ k: b.name, v: sales(inR.filter(o => o.branchId === b.id)) })).sort((a, b) => b.v - a.v);
      const dom = ok(inR).filter(o => o.mode === 'domicilio').length, pick = ok(inR).length - dom;
      const card = ok(inR).filter(o => o.payment.method === 'tarjeta').length, cash = ok(inR).length - card;
      const dTxt = n => `<span class="delta ${n >= 0 ? 'up' : 'down'}">${n >= 0 ? '▲' : '▼'} ${Math.abs(n)}%</span>`;

      main.innerHTML = `<header class="adm__head"><div><p class="eyebrow">Reportes</p><h1 class="h2">Ventas de los últimos ${st.range} días</h1></div>
<div class="adm__tools"><div class="seg seg--sm" role="radiogroup" aria-label="Periodo">${[7, 14, 30].map(r => `<button class="seg__b" role="radio" aria-checked="${st.range === r}" aria-selected="${st.range === r}" data-range="${r}">${r} días</button>`).join('')}</div><button class="btn btn--ghost btn--sm" data-csv>Exportar CSV</button></div></header>
<dl class="kpis">
  <div class="kpi"><dt>Ventas</dt><dd>${money(sales(inR))}</dd>${dTxt(delta(sales(inR), sales(prev)))}</div>
  <div class="kpi"><dt>Pedidos</dt><dd>${ok(inR).length}</dd>${dTxt(delta(ok(inR).length, ok(prev).length))}</div>
  <div class="kpi"><dt>Ticket promedio</dt><dd>${money(Math.round(ticketAvg))}</dd></div>
  <div class="kpi"><dt>Cancelación</dt><dd>${cancel}%</dd></div>
  <div class="kpi"><dt>Calificación</dt><dd>${avgR ? avgR.toFixed(1) : '—'}<small>/5 · ${rated.length}</small></dd></div>
</dl>
<div class="rgrid">
  <section class="rcard rcard--wide"><h2 class="rcard__t">Ventas por día</h2>${barChart(days)}</section>
  <section class="rcard"><h2 class="rcard__t">Lo más pedido</h2>${hbars(top.map(t => ({ k: t.k, v: t.v, l: t.v + ' u' })))}</section>
  <section class="rcard"><h2 class="rcard__t">Ventas por sucursal</h2>${hbars(byBr.map(t => ({ k: t.k, v: t.v, l: money(t.v) })))}</section>
  <section class="rcard"><h2 class="rcard__t">Tipo de entrega</h2>${split([['A domicilio', dom], ['Recoger', pick]])}<h2 class="rcard__t rcard__t--2">Método de pago</h2>${split([['Tarjeta', card], ['Efectivo', cash]])}</section>
</div>`;
      main.querySelectorAll('[data-range]').forEach(b => b.addEventListener('click', () => { st.range = +b.dataset.range; resumen(); }));
      $('[data-csv]').addEventListener('click', () => {
        const rows = [['pedido', 'fecha', 'sucursal', 'entrega', 'pago', 'estado', 'subtotal', 'envio', 'descuento', 'total']].concat(inR.map(o => [o.id, new Date(o.createdAt).toISOString(), o.branchId, o.mode, o.payment.method, o.status, o.subtotal, o.delivery, o.discount, o.total]));
        const a = document.createElement('a');
        a.href = URL.createObjectURL(new Blob(['﻿' + rows.map(r => r.join(',')).join('\n')], { type: 'text/csv' }));
        a.download = 'comal-ventas-' + st.range + 'd.csv'; a.click();
      });
    }
    function barChart(days) {
      const W = 720, H = 240, pl = 48, pb = 28, pt = 12;
      const max = Math.max(1, ...days.map(d => d.v));
      const step = Math.pow(10, Math.floor(Math.log10(max))) / 2;
      const top = Math.ceil(max / step) * step;
      const bw = (W - pl) / days.length;
      const y = v => pt + (H - pt - pb) * (1 - v / top);
      const ticks = [0, top / 2, top];
      return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Ventas por día">
${ticks.map(t => `<line x1="${pl}" x2="${W}" y1="${y(t)}" y2="${y(t)}" class="chart__grid"/><text x="${pl - 8}" y="${y(t) + 4}" class="chart__ax" text-anchor="end">${t >= 1000 ? '$' + (t / 1000).toFixed(t % 1000 ? 1 : 0) + 'k' : '$' + t}</text>`).join('')}
${days.map((d, i) => { const x = pl + i * bw + bw * 0.18, w = bw * 0.64, h = H - pb - y(d.v); const wk = d.d.getDay() === 0 || d.d.getDay() === 6;
  return `<g class="chart__bar"><rect x="${x}" y="${y(d.v)}" width="${w}" height="${Math.max(0, h)}" rx="3" class="${wk ? 'is-wk' : ''}"><title>${d.d.toLocaleDateString('es-MX', { weekday: 'long', day: 'numeric', month: 'short' })}: ${money(d.v)} · ${d.n} pedidos</title></rect>
${days.length <= 14 || i % 3 === 0 ? `<text x="${x + w / 2}" y="${H - 8}" class="chart__ax" text-anchor="middle">${d.d.getDate()}</text>` : ''}</g>`; }).join('')}
</svg><p class="chart__legend"><span class="sw"></span>Entre semana <span class="sw sw--wk"></span>Fin de semana</p>`;
    }
    function hbars(rows) {
      const max = Math.max(1, ...rows.map(r => r.v));
      return `<ul class="hbars">${rows.map(r => `<li><span class="hbars__k">${esc(r.k)}</span><span class="hbars__bar"><i style="width:${(r.v / max) * 100}%"></i></span><b>${r.l}</b></li>`).join('')}</ul>`;
    }
    function split(parts) {
      const tot = parts.reduce((s, p) => s + p[1], 0) || 1;
      return `<div class="split"><div class="split__bar">${parts.map((p, i) => `<i class="s${i}" style="flex:${p[1] || 0.0001}"></i>`).join('')}</div><ul>${parts.map((p, i) => `<li><span class="sw s${i}"></span>${p[0]}<b>${Math.round((p[1] / tot) * 100)}%</b><span class="muted">${p[1]}</span></li>`).join('')}</ul></div>`;
    }

    /* ---------- pedidos ---------- */
    function pedidos() {
      const q = st.oQ.toLowerCase();
      const list = C.orders().filter(o => (!st.oStatus || o.status === st.oStatus) && (!st.oBranch || o.branchId === st.oBranch) && (!q || (o.id + ' ' + o.customer).toLowerCase().indexOf(q) >= 0)).sort((a, b) => b.createdAt - a.createdAt);
      main.innerHTML = `<header class="adm__head"><div><p class="eyebrow">Pedidos</p><h1 class="h2">${list.length} pedidos</h1></div>
<div class="adm__tools"><label class="sr" for="oq">Buscar</label><input id="oq" class="in" placeholder="Número o cliente" value="${esc(st.oQ)}">
<label class="sr" for="os">Estado</label><select id="os" class="in"><option value="">Todos los estados</option>${Object.keys(C.STATES).map(s => `<option value="${s}" ${st.oStatus === s ? 'selected' : ''}>${C.STATES[s].label}</option>`).join('')}</select>
<label class="sr" for="ob">Sucursal</label><select id="ob" class="in"><option value="">Todas las sucursales</option>${C.branches().map(b => `<option value="${b.id}" ${st.oBranch === b.id ? 'selected' : ''}>${esc(b.name)}</option>`).join('')}</select></div></header>
<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Pedido</th><th>Fecha</th><th>Cliente</th><th>Sucursal</th><th>Entrega</th><th>Pago</th><th class="num">Total</th><th>Estado</th></tr></thead>
<tbody>${list.slice(0, 120).map(o => `<tr><td><a href="pedido.html?id=${o.id}" class="mono">${o.id}</a></td><td>${C.dateTime(o.createdAt)}</td><td>${esc(o.customer)}</td><td>${esc((C.branch(o.branchId) || {}).name || '')}</td><td>${o.mode === 'domicilio' ? 'Domicilio' : 'Recoge'}</td><td>${o.payment.method === 'tarjeta' ? 'Tarjeta' : 'Efectivo'}</td><td class="num">${money(o.total)}</td><td><span class="badge badge--${C.STATES[o.status].tone}">${esc(C.stateLabel(o))}</span></td></tr>`).join('')}</tbody></table></div>
${list.length > 120 ? '<p class="muted small">Mostrando los 120 más recientes.</p>' : ''}`;
      let t; $('#oq').addEventListener('input', e => { clearTimeout(t); t = setTimeout(() => { st.oQ = e.target.value; pedidos(); $('#oq').focus(); const v = $('#oq').value; $('#oq').setSelectionRange(v.length, v.length); }, 250); });
      $('#os').addEventListener('change', e => { st.oStatus = e.target.value; pedidos(); });
      $('#ob').addEventListener('change', e => { st.oBranch = e.target.value; pedidos(); });
    }

    /* ---------- menú y precios ---------- */
    function menu() {
      const ps = C.products();
      main.innerHTML = `<header class="adm__head"><div><p class="eyebrow">Menú y precios</p><h1 class="h2">${ps.length} productos</h1></div><div class="adm__tools"><button class="btn btn--primary btn--sm" data-new>Nuevo producto</button></div></header>
<div class="tbl-wrap"><table class="tbl tbl--menu"><thead><tr><th></th><th>Producto</th><th>Categoría</th><th class="num">Precio</th><th>Disponible</th><th></th></tr></thead><tbody>
${ps.map(p => `<tr data-pid="${p.id}"><td class="thumb" style="--tone:${p.tone || '#E9C99A'}">${C.art(p)}</td><td><b>${esc(p.name)}</b>${p.tag ? ` <span class="tag">${esc(p.tag)}</span>` : ''}<br><span class="muted small">${esc(p.desc)}</span></td>
<td>${esc(C.categories().find(c => c.id === p.cat).name)}</td>
<td class="num"><label class="sr" for="pr-${p.id}">Precio de ${esc(p.name)}</label><span class="money-in">$<input id="pr-${p.id}" type="number" min="1" step="1" value="${p.price}" data-price></span></td>
<td><label class="switch"><input type="checkbox" data-avail ${p.available !== false ? 'checked' : ''}><span></span><span class="sr">Disponible</span></label></td>
<td class="rowact"><button class="linkbtn" data-edit>Editar</button><button class="linkbtn linkbtn--muted" data-del>Eliminar</button></td></tr>`).join('')}
</tbody></table></div>`;
    }
    main.addEventListener('change', e => {
      const row = e.target.closest('[data-pid]'); if (!row) return;
      const id = row.dataset.pid;
      if (e.target.matches('[data-price]')) {
        const v = Math.round(+e.target.value);
        if (!(v > 0)) { C.ui.toast('El precio debe ser mayor a cero.', 'bad'); menu(); return; }
        C.saveProducts(C.products().map(p => (p.id === id ? Object.assign({}, p, { price: v }) : p)));
        C.ui.toast('Nuevo precio de ' + esc(C.product(id).name) + ': ' + money(v), 'ok');
      }
      if (e.target.matches('[data-avail]')) {
        C.saveProducts(C.products().map(p => (p.id === id ? Object.assign({}, p, { available: e.target.checked }) : p)));
        C.ui.toast(esc(C.product(id).name) + (e.target.checked ? ' vuelve al menú.' : ' marcado como agotado.'), 'ok');
      }
    });
    main.addEventListener('click', async e => {
      if (cur() !== 'menu') return;
      if (e.target.closest('[data-new]')) return productForm(null);
      const row = e.target.closest('[data-pid]'); if (!row) return;
      const p = C.product(row.dataset.pid);
      if (e.target.closest('[data-edit]')) productForm(p);
      if (e.target.closest('[data-del]') && await C.ui.confirm('¿Eliminar ' + esc(p.name) + '?', 'Sale del menú de inmediato. Los carritos que lo tengan pedirán quitarlo.', 'Eliminar', 'bad')) {
        C.saveProducts(C.products().filter(x => x.id !== p.id)); menu();
      }
    });
    function productForm(p) {
      const isNew = !p;
      p = p || { cat: 'hamburguesas', price: 120, tone: '#F1B31C', stack: ['salsa', 'queso', 'carne', 'lechuga'] };
      const burger = p.cat === 'hamburguesas';
      const carnes = p.stack ? p.stack.filter(x => x === 'carne').length : 1;
      const el = formDialog(isNew ? 'Nuevo producto' : 'Editar ' + esc(p.name), `
${fld('Nombre', `<input name="name" value="${esc(p.name || '')}" required>`, true)}
${fld('Categoría', `<select name="cat" ${isNew ? '' : 'disabled'}>${C.categories().map(c => `<option value="${c.id}" ${p.cat === c.id ? 'selected' : ''}>${c.name}</option>`).join('')}</select>`)}
${fld('Precio (MXN)', `<input name="price" type="number" min="1" value="${p.price}" required>`)}
${fld('Descripción', `<textarea name="desc" rows="2" maxlength="180">${esc(p.desc || '')}</textarea>`, true)}
${fld('Etiqueta <span class="opt">opcional</span>', `<input name="tag" value="${esc(p.tag || '')}" placeholder="Nueva, Picante…">`)}
${fld('Color de fondo', `<input name="tone" type="color" value="${p.tone || '#F1B31C'}">`)}
<div class="field field--wide" data-burger-only ${burger ? '' : 'hidden'}><fieldset class="opt-group"><legend>Ingredientes</legend><div class="chips">${STACK_ORDER.map(id => `<label class="chip chip--check"><input type="checkbox" name="ing" value="${id}" ${p.stack && p.stack.indexOf(id) >= 0 ? 'checked' : ''}>${esc(C.ING[id].name)}</label>`).join('')}</div></fieldset>
<label class="inline">Carnes <select name="carnes">${[1, 2, 3].map(n => `<option ${carnes === n ? 'selected' : ''}>${n}</option>`).join('')}</select></label> <label class="inline"><input type="checkbox" name="queso" ${!p.stack || p.stack.indexOf('queso') >= 0 ? 'checked' : ''}> Queso americano en cada carne</label></div>
<div class="field" data-art-only ${burger || p.burger ? 'hidden' : ''}><label>Ilustración<select name="art">${ART_TYPES.map(([v, l]) => `<option value="${v}" ${p.art === v ? 'selected' : ''}>${l}</option>`).join('')}</select></label></div>
<div class="field field--wide"><p class="opt">Vista previa</p><div class="preview" data-prev style="--tone:${p.tone || '#F1B31C'}"></div></div>`, f => {
        const name = f.name.value.trim(); const price = Math.round(+f.price.value);
        if (name.length < 3) return 'Escribe un nombre de al menos 3 letras.';
        if (!(price > 0)) return 'El precio debe ser mayor a cero.';
        const data = build(f);
        if (isNew) {
          let id = name.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
          while (C.product(id)) id += '-2';
          C.saveProducts(C.products().concat(Object.assign({ id, available: true }, data)));
        } else C.saveProducts(C.products().map(x => (x.id === p.id ? Object.assign({}, x, data) : x)));
        C.ui.toast(isNew ? 'Agregamos ' + esc(name) + ' al menú.' : 'Guardamos ' + esc(name) + '.', 'ok');
        setTimeout(menu, 10);
      }, isNew ? 'Agregar al menú' : 'Guardar');
      const form = $('form', el);
      function build(f) {
        const cat = f.cat.value;
        const d = { name: f.name.value.trim(), cat, price: Math.round(+f.price.value) || 0, desc: f.desc.value.trim(), tag: f.tag.value.trim() || undefined, tone: f.tone.value };
        if (cat === 'hamburguesas') {
          const ings = $$('[name=ing]:checked', f).map(i => i.value);
          const top = ings.filter(id => STACK_ORDER.indexOf(id) < STACK_ORDER.indexOf('oaxaca') + 1);
          const bottom = ings.filter(id => top.indexOf(id) < 0);
          const mid = []; for (let i = 0; i < +f.carnes.value; i++) { if (f.queso.checked) mid.push('queso'); mid.push('carne'); }
          d.stack = top.concat(mid, bottom); d.art = undefined;
        } else if (!p.burger) { d.art = f.art.value; if (d.art === 'cup') d.liquid = p.liquid || '#9E1B32'; }
        return d;
      }
      const prev = () => { const d = build(form); const pp = Object.assign({}, p, d); $('[data-prev]', el).style.setProperty('--tone', d.tone); $('[data-prev]', el).innerHTML = C.art(pp); };
      form.addEventListener('input', prev);
      form.addEventListener('change', e => {
        if (e.target.name === 'cat') { const b = e.target.value === 'hamburguesas'; $('[data-burger-only]', el).hidden = !b; $('[data-art-only]', el).hidden = b || !!p.burger; }
        prev();
      });
      prev();
    }

    /* ---------- promociones ---------- */
    function promos() {
      const list = C.coupons(), now = Date.now();
      const uses = code => C.orders().filter(o => o.coupon === code && o.status !== 'cancelado').length;
      const status = c => !c.active ? ['Pausado', 'warn'] : c.to && c.to < now ? ['Vencido', 'bad'] : c.from && c.from > now ? ['Programado', 'info'] : ['Vigente', 'ok'];
      main.innerHTML = `<header class="adm__head"><div><p class="eyebrow">Promociones</p><h1 class="h2">Cupones</h1></div><div class="adm__tools"><button class="btn btn--primary btn--sm" data-newc>Nuevo cupón</button></div></header>
<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Código</th><th>Beneficio</th><th>Mínimo</th><th>Vigencia</th><th class="num">Usos</th><th>En portada</th><th>Activo</th><th>Estado</th><th></th></tr></thead><tbody>
${list.map(c => { const s = status(c); return `<tr data-code="${esc(c.code)}"><td class="mono"><b>${esc(c.code)}</b></td><td>${esc(c.desc)}</td><td>${c.min ? money(c.min) : '—'}</td><td>${c.from ? C.date(c.from) : '—'} → ${c.to ? C.date(c.to) : 'sin fin'}</td><td class="num">${uses(c.code)}</td>
<td><label class="switch"><input type="checkbox" data-feat ${c.featured ? 'checked' : ''}><span></span><span class="sr">En portada</span></label></td>
<td><label class="switch"><input type="checkbox" data-act ${c.active ? 'checked' : ''}><span></span><span class="sr">Activo</span></label></td>
<td><span class="badge badge--${s[1]}">${s[0]}</span></td><td class="rowact"><button class="linkbtn" data-editc>Editar</button><button class="linkbtn linkbtn--muted" data-delc>Eliminar</button></td></tr>`; }).join('')}
</tbody></table></div>`;
    }
    main.addEventListener('change', e => {
      const row = e.target.closest('[data-code]'); if (!row) return;
      const code = row.dataset.code;
      const key = e.target.matches('[data-feat]') ? 'featured' : e.target.matches('[data-act]') ? 'active' : null; if (!key) return;
      C.saveCoupons(C.coupons().map(c => (c.code === code ? Object.assign({}, c, { [key]: e.target.checked }) : c)));
      promos();
    });
    main.addEventListener('click', async e => {
      if (cur() !== 'promos') return;
      if (e.target.closest('[data-newc]')) return couponForm(null);
      const row = e.target.closest('[data-code]'); if (!row) return;
      const c = C.coupons().find(x => x.code === row.dataset.code);
      if (e.target.closest('[data-editc]')) couponForm(c);
      if (e.target.closest('[data-delc]') && await C.ui.confirm('¿Eliminar ' + esc(c.code) + '?', 'Deja de funcionar en todos los carritos.', 'Eliminar', 'bad')) { C.saveCoupons(C.coupons().filter(x => x.code !== c.code)); promos(); }
    });
    const isoDay = ts => (ts ? new Date(ts - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10) : '');
    function couponForm(c) {
      const isNew = !c; c = c || { type: 'percent', value: 10, min: 0, active: true, from: Date.now(), to: Date.now() + 30 * DAY };
      formDialog(isNew ? 'Nuevo cupón' : 'Editar ' + esc(c.code), `
${fld('Código', `<input name="code" value="${esc(c.code || '')}" ${isNew ? '' : 'disabled'} placeholder="MARTES2X1" autocapitalize="characters">`)}
${fld('Tipo', `<select name="type"><option value="percent" ${c.type === 'percent' ? 'selected' : ''}>Porcentaje</option><option value="fixed" ${c.type === 'fixed' ? 'selected' : ''}>Monto fijo</option><option value="delivery" ${c.type === 'delivery' ? 'selected' : ''}>Envío gratis</option></select>`)}
${fld('Valor', `<input name="value" type="number" min="0" value="${c.value || 0}">`)}
${fld('Compra mínima', `<input name="min" type="number" min="0" value="${c.min || 0}">`)}
${fld('Tope de descuento <span class="opt">opcional</span>', `<input name="maxDiscount" type="number" min="0" value="${c.maxDiscount || ''}">`)}
${fld('Descripción para el cliente', `<input name="desc" value="${esc(c.desc || '')}" maxlength="80">`, true)}
${fld('Desde', `<input name="from" type="date" value="${isoDay(c.from)}">`)}
${fld('Hasta', `<input name="to" type="date" value="${isoDay(c.to)}">`)}
<label class="check field--wide"><input type="checkbox" name="firstOrder" ${c.firstOrder ? 'checked' : ''}><span>Solo primer pedido</span></label>`, f => {
        const code = isNew ? f.code.value.trim().toUpperCase() : c.code;
        if (!/^[A-Z0-9]{4,16}$/.test(code)) return 'El código lleva de 4 a 16 letras o números, sin espacios.';
        if (isNew && C.coupons().some(x => x.code === code)) return 'Ya existe un cupón ' + code + '.';
        const type = f.type.value, value = +f.value.value;
        if (type === 'percent' && !(value > 0 && value <= 90)) return 'El porcentaje va de 1 a 90.';
        if (type === 'fixed' && !(value > 0)) return 'El monto debe ser mayor a cero.';
        if (!f.desc.value.trim()) return 'Escribe la descripción que verá el cliente.';
        const from = f.from.value ? new Date(f.from.value + 'T00:00').getTime() : null, to = f.to.value ? new Date(f.to.value + 'T23:59').getTime() : null;
        if (from && to && to < from) return 'La fecha final es antes de la inicial.';
        const d = { code, type, value, min: +f.min.value || 0, maxDiscount: +f.maxDiscount.value || undefined, desc: f.desc.value.trim(), from, to, firstOrder: f.firstOrder.checked, active: c.active !== false, featured: !!c.featured };
        C.saveCoupons(isNew ? C.coupons().concat(d) : C.coupons().map(x => (x.code === code ? d : x)));
        C.ui.toast('Guardamos el cupón ' + esc(code) + '.', 'ok'); setTimeout(promos, 10);
      });
    }

    /* ---------- sucursales ---------- */
    function sucursales() {
      main.innerHTML = `<header class="adm__head"><div><p class="eyebrow">Sucursales</p><h1 class="h2">${C.branches().length} sucursales</h1></div><div class="adm__tools"><button class="btn btn--primary btn--sm" data-newb>Nueva sucursal</button></div></header>
<div class="bgrid">${C.branches().map(b => { const act = C.orders().filter(o => o.branchId === b.id && ['pagado', 'en_preparacion', 'listo', 'en_camino'].indexOf(o.status) >= 0).length;
  return `<article class="bcard" data-bid="${b.id}"><header><h2 class="h3">${esc(b.name)}</h2><label class="switch"><input type="checkbox" data-bopen ${b.open ? 'checked' : ''}><span></span><span class="sr">Recibe pedidos</span></label></header>
<p>${esc(b.street)}, ${esc(b.district)}</p><p class="muted">${esc(b.hours)} · ${act} pedidos activos</p><p class="small"><b>Cobertura:</b> ${b.colonias.map(esc).join(', ')}</p><button class="linkbtn" data-editb>Editar</button></article>`; }).join('')}</div>`;
    }
    main.addEventListener('change', e => {
      const card = e.target.closest('[data-bid]'); if (!card || !e.target.matches('[data-bopen]')) return;
      C.saveBranches(C.branches().map(b => (b.id === card.dataset.bid ? Object.assign({}, b, { open: e.target.checked }) : b)));
      C.ui.toast(e.target.checked ? 'La sucursal recibe pedidos.' : 'Pedidos en línea pausados para esa sucursal.', 'ok');
    });
    main.addEventListener('click', e => {
      if (cur() !== 'sucursales') return;
      const isNew = !!e.target.closest('[data-newb]');
      const card = e.target.closest('[data-bid]');
      if (!isNew && !(card && e.target.closest('[data-editb]'))) return;
      const b = isNew ? { name: 'Comal ', street: '', district: '', hours: '12:00 – 22:00', colonias: [], open: false } : C.branch(card.dataset.bid);
      formDialog(isNew ? 'Nueva sucursal' : 'Editar ' + esc(b.name), `
${fld('Nombre', `<input name="name" value="${esc(b.name)}">`, true)}${fld('Calle', `<input name="street" value="${esc(b.street)}">`)}${fld('Colonia', `<input name="district" value="${esc(b.district)}">`)}
${fld('Horario', `<input name="hours" value="${esc(b.hours)}">`)}${fld('Colonias con entrega (separadas por coma)', `<textarea name="colonias" rows="3">${esc(b.colonias.join(', '))}</textarea>`, true)}`, f => {
        if (f.name.value.trim().length < 4 || !f.street.value.trim() || !f.district.value.trim()) return 'Completa nombre, calle y colonia.';
        const d = { name: f.name.value.trim(), street: f.street.value.trim(), district: f.district.value.trim(), hours: f.hours.value.trim(), colonias: f.colonias.value.split(',').map(s => s.trim()).filter(Boolean) };
        if (isNew) C.saveBranches(C.branches().concat(Object.assign({ id: C.rid('b-'), open: false }, d)));
        else C.saveBranches(C.branches().map(x => (x.id === b.id ? Object.assign({}, x, d) : x)));
        setTimeout(sucursales, 10);
      });
    });

    function route() { nav(); ({ resumen, pedidos, menu, promos, sucursales })[cur()](); main.focus && main.setAttribute('tabindex', '-1'); }
    window.addEventListener('hashchange', route);
    C.on('orders', () => { if (cur() === 'resumen' || cur() === 'pedidos') { if (!document.activeElement || document.activeElement.id !== 'oq') route(); } });
    route();
  });
})();

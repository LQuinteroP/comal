/* COMAL · seguimiento del pedido (RF09), cancelación (RF10) y calificación (RF12) */
(function () {
  'use strict';
  const C = window.C;
  const { $, esc, money } = C;

  C.reorder = (o) => {
    let n = 0;
    o.items.forEach(i => { const p = C.product(i.pid); if (p && p.available !== false) { C.addToCart(i.pid, i.custom, i.qty); n++; } });
    if (n) { C.ui.toast('Agregamos ' + n + (n === 1 ? ' producto' : ' productos') + ' a tu carrito.', 'ok'); C.ui.cart(); }
    else C.ui.toast('Ninguno de esos productos está disponible hoy.', 'bad');
  };

  C.starsHTML = (n) => '<span class="stars" aria-label="' + n + ' de 5">' + [1, 2, 3, 4, 5].map(i => `<svg viewBox="0 0 24 24" class="${i <= n ? 'on' : ''}" aria-hidden="true"><path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.5 2.9 1-6.1-4.4-4.3 6.1-.9z"/></svg>`).join('') + '</span>';

  C.rateForm = (o, onDone) => {
    const el = document.createElement('form');
    el.className = 'rate'; el.noValidate = true;
    el.innerHTML = `<fieldset><legend>¿Qué tal estuvo?</legend><div class="rate__stars">${[1, 2, 3, 4, 5].map(i => `<label><input type="radio" name="stars" value="${i}"><span class="sr">${i} estrellas</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.5 2.9 1-6.1-4.4-4.3 6.1-.9z"/></svg></label>`).join('')}</div></fieldset>
<div class="field"><label for="rc-${o.id}">Comentario <span class="opt">opcional</span></label><textarea id="rc-${o.id}" name="comment" rows="2" maxlength="280" placeholder="Cuéntanos de la carne, el empaque, el tiempo…"></textarea></div>
<p class="field__err" data-err></p><button class="btn btn--ink btn--sm" type="submit">Enviar calificación</button>`;
    el.addEventListener('change', e => {
      if (e.target.name !== 'stars') return;
      const v = +e.target.value;
      el.querySelectorAll('.rate__stars label').forEach((l, i) => l.classList.toggle('on', i < v));
    });
    el.addEventListener('submit', e => {
      e.preventDefault();
      const s = el.querySelector('[name=stars]:checked');
      if (!s) { el.querySelector('[data-err]').textContent = 'Elige de 1 a 5 estrellas.'; return; }
      C.rateOrder(o.id, +s.value, el.comment.value);
      C.ui.toast('Gracias. Tu calificación llegó a la sucursal.', 'ok');
      if (onDone) onDone();
    });
    return el;
  };

  C.ready.then(() => {
    const host = $('[data-track]');
    if (!host) return;
    C.ui.init({ active: 'rastrear' });
    const id = C.param('id');
    const me = C.me();

    if (!id) return lookup();

    function lookup(msg) {
      const mine = me ? C.orders().filter(o => o.userId === me.id && ['entregado', 'cancelado'].indexOf(o.status) < 0).sort((a, b) => b.createdAt - a.createdAt) : [];
      host.innerHTML = `<div class="lookup"><h1 class="h1">Rastrea tu pedido.</h1>
<p class="lead">Escribe el número que te dimos al confirmar (empieza con CM-).</p>
<form class="lookup__f" data-lf novalidate><label for="oid" class="sr">Número de pedido</label><input id="oid" name="id" placeholder="CM-12345" autocomplete="off" required><button class="btn btn--primary" type="submit">Buscar pedido</button></form>
<p class="field__err" data-err role="alert">${msg ? esc(msg) : ''}</p>
${mine.length ? `<h2 class="h3 lookup__h">Tus pedidos en curso</h2><ul class="olist">${mine.map(o => `<li><a class="orow" href="pedido.html?id=${o.id}"><span class="orow__id">${o.id}</span><span class="badge badge--${C.STATES[o.status].tone}">${esc(C.stateLabel(o))}</span><span class="orow__meta">${C.ago(o.createdAt)} · ${money(o.total)}</span><span class="orow__go" aria-hidden="true">→</span></a></li>`).join('')}</ul>` : ''}
${!me ? '<p class="muted">¿Tienes cuenta? <button class="linkbtn" data-li>Inicia sesión</button> para ver todos tus pedidos.</p>' : ''}</div>`;
      $('[data-lf]').addEventListener('submit', e => {
        e.preventDefault();
        let v = e.target.id.value.trim().toUpperCase(); if (/^\d{5}$/.test(v)) v = 'CM-' + v;
        if (!/^CM-\d{5}$/.test(v)) { $('[data-err]').textContent = 'El número tiene la forma CM-12345.'; return; }
        location.href = 'pedido.html?id=' + v;
      });
      const li = $('[data-li]'); if (li) li.addEventListener('click', () => C.ui.auth({ then: () => location.reload() }));
    }

    function render() {
      const o = C.order(id);
      if (!o) return lookup('No encontramos el pedido ' + id + '. Revisa el número.');
      const allowed = me && (me.id === o.userId || me.role !== 'cliente');
      if (!allowed) {
        host.innerHTML = `<div class="lookup"><h1 class="h2">Pedido ${esc(o.id)}</h1><p class="lead">Por tu privacidad, inicia sesión con la cuenta que hizo este pedido para ver los detalles.</p><button class="btn btn--primary" data-li>Iniciar sesión</button></div>`;
        $('[data-li]').addEventListener('click', () => C.ui.auth({ then: () => location.reload() }));
        return;
      }
      const br = C.branch(o.branchId);
      const path = C.path(o);
      const idx = path.indexOf(o.status);
      const terminal = o.status === 'entregado' || o.status === 'cancelado';
      const fresh = C.param('nuevo') === '1' && o.status !== 'cancelado';
      const reached = s => o.history.find(h => h.status === s);
      const etaTxt = o.status === 'cancelado' ? 'Pedido detenido' : o.status === 'entregado' ? 'Entregado a las ' + C.time(o.history[o.history.length - 1].at)
        : o.status === 'pendiente_pago' ? 'Esperando pago' : (o.mode === 'domicilio' ? 'Llega cerca de las ' : 'Listo cerca de las ') + C.time(o.eta || Date.now());

      host.innerHTML = `${fresh ? `<div class="confirm" role="status"><ol class="stepper stepper--done" aria-label="Pasos del pedido">${['Carrito', 'Entrega', 'Resumen', 'Pago', 'Confirmación'].map((s, i) => `<li class="stepper__i ${i < 4 ? 'is-done' : 'is-cur'}"><span><span class="stepper__n">${i < 4 ? '✓' : 5}</span><span class="stepper__l">${s}</span></span></li>`).join('')}</ol>
<p class="confirm__t">Pedido confirmado. Te mandamos los detalles a <b>${esc(o.email)}</b>. <a href="cuenta.html#correos">Ver el correo</a></p></div>` : ''}
<div class="track">
  <section class="status status--${C.STATES[o.status].tone}" aria-labelledby="st-t">
    <p class="status__id"><span>Pedido</span> ${esc(o.id)}</p>
    <h1 id="st-t" class="status__t">${esc(C.stateLabel(o))}</h1>
    <p class="status__d">${o.status === 'cancelado' ? esc(o.history[o.history.length - 1].note || C.STATES.cancelado.desc) : esc(C.STATES[o.status].desc)}</p>
    <p class="status__eta">${etaTxt}</p>
    ${o.status !== 'cancelado' && o.status !== 'pendiente_pago' ? `<ol class="rail" style="--p:${idx / (path.length - 1)}">${path.map((s, i) => `<li class="rail__s ${i < idx ? 'is-done' : i === idx ? 'is-cur' : ''}"><span class="rail__dot"></span><span class="rail__l">${s === 'pagado' ? (o.payment.method === 'efectivo' ? 'Confirmado' : 'Pagado') : s === 'listo' && o.mode === 'sucursal' ? 'Listo para recoger' : s === 'entregado' && o.mode === 'sucursal' ? 'Recogido' : C.STATES[s].label}</span><span class="rail__t">${reached(s) ? C.time(reached(s).at) : ''}</span></li>`).join('')}</ol>` : ''}
    ${o.mode === 'domicilio' && !terminal && o.status !== 'pendiente_pago' ? `<div class="code"><p>Código de entrega</p><b>${o.code}</b><span>Dáselo al repartidor al recibir.</span></div>` : ''}
    ${!terminal && o.status !== 'pendiente_pago' ? `<p class="status__live"><span class="pulse"></span>Se actualiza solo</p>` : ''}
  </section>

  <section class="tside" aria-label="Detalle del pedido">
    <div class="receipt">
      <div class="receipt__head">${C.logo({ mark: true })}<div><p class="receipt__t">${esc(br ? br.name : 'Comal')}</p><p class="receipt__s">${C.dateTime(o.createdAt)}</p></div></div>
      <div class="receipt__where"><p class="recap__k">${o.mode === 'domicilio' ? 'Entrega en' : 'Recoges en'}</p><p>${o.mode === 'domicilio' ? esc(o.address.street) + ', ' + esc(o.address.colonia) : esc(br.street + ', ' + br.district)}</p></div>
      <ul class="receipt__items">${o.items.map(i => `<li><span>${i.qty}× ${esc(i.name)}${i.desc.length ? '<small>' + esc(i.desc.join(' · ')) + '</small>' : ''}</span><b>${money(i.unit * i.qty)}</b></li>`).join('')}</ul>
      <dl class="receipt__tot"><div><dt>Subtotal</dt><dd>${money(o.subtotal)}</dd></div>
        <div><dt>Envío</dt><dd>${o.delivery ? money(o.delivery) : 'Sin costo'}</dd></div>
        ${o.discount ? `<div class="is-ok"><dt>Cupón ${esc(o.coupon)}</dt><dd>−${money(o.discount)}</dd></div>` : ''}
        <div class="receipt__total"><dt>Total</dt><dd>${money(o.total)}</dd></div></dl>
      <p class="receipt__foot">${o.payment.method === 'tarjeta' ? (o.payment.last4 ? esc(o.payment.brand) + ' ···· ' + o.payment.last4 + ' · ' : 'Tarjeta · ') + ({ aprobado: 'pagado', reembolsado: 'reembolsado', pendiente: 'sin cobrar' }[o.payment.status] || o.payment.status) : 'Efectivo al ' + (o.mode === 'domicilio' ? 'recibir' : 'recoger') + (o.payment.cashFor ? ' · pagas con ' + money(o.payment.cashFor) : '')}</p>
    </div>
    <div class="tside__act">
      ${C.canCancel(o) && me.id === o.userId ? `<button class="btn btn--ghost btn--block" data-cancel>Cancelar pedido</button><p class="muted small">Puedes cancelar hasta que la cocina empiece a prepararlo.${o.payment.method === 'tarjeta' && o.status === 'pagado' ? ' Te reembolsamos el total.' : ''}</p>` : ''}
      ${terminal && me.id === o.userId ? '<button class="btn btn--ink btn--block" data-reorder>Volver a pedir</button>' : ''}
      ${o.status === 'pendiente_pago' && me.id === o.userId ? '<a class="btn btn--primary btn--block" href="checkout.html">Terminar el pago</a>' : ''}
    </div>
    <div data-rate></div>
    <details class="hist"><summary>Historial del pedido</summary><ol>${o.history.map(h => `<li><time>${C.time(h.at)}</time><span>${esc(C.STATES[h.status].label)}${h.note ? ' · ' + esc(h.note) : ''}</span></li>`).join('')}</ol></details>
    ${!terminal && me.role === 'cliente' ? '<p class="demo-hint">¿Probando la demo? Abre el <a href="sucursal.html" target="_blank" rel="noopener">panel de sucursal</a> en otra pestaña con <code>sucursal@comal.example</code> y avanza este pedido: aquí cambia solo.</p>' : ''}
  </section>
</div>`;
      const cb = $('[data-cancel]');
      if (cb) cb.addEventListener('click', async () => {
        const ok = await C.ui.confirm('¿Cancelar el pedido ' + o.id + '?', o.payment.method === 'tarjeta' && o.status === 'pagado' ? 'Te reembolsamos ' + money(o.total) + ' a la tarjeta con la que pagaste.' : 'La sucursal deja de prepararlo.', 'Sí, cancelar', 'bad');
        if (!ok) return;
        try { C.cancelOrder(o.id, 'cliente'); C.ui.toast('Cancelamos tu pedido.', 'ok'); } catch (e) { C.ui.toast(esc(e.message), 'bad'); render(); }
      });
      const rb = $('[data-reorder]'); if (rb) rb.addEventListener('click', () => C.reorder(o));
      const rh = $('[data-rate]');
      if (o.status === 'entregado' && me.id === o.userId) {
        if (o.rating) rh.innerHTML = `<div class="rated"><p class="recap__k">Tu calificación</p>${C.starsHTML(o.rating.stars)}${o.rating.comment ? '<p>“' + esc(o.rating.comment) + '”</p>' : ''}</div>`;
        else rh.appendChild(C.rateForm(o, render));
      }
    }
    let last = JSON.stringify(C.order(id) || null);
    render();
    C.on('orders', () => { const s = JSON.stringify(C.order(id) || null); if (s !== last) { last = s; render(); } });
    setInterval(() => { C.sweep(); }, 30000);
  });
})();

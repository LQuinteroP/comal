/* COMAL · caso de uso «Realizar pedido»: carrito → entrega → resumen y cupón → pago → confirmación (RNF04: 5 pasos) */
(function () {
  'use strict';
  const C = window.C;
  const { $, $$, esc, money } = C;
  const STEPS = ['Carrito', 'Entrega', 'Resumen', 'Pago', 'Confirmación'];

  C.ready.then(() => {
    C.ui.init({});
    const me = C.me();
    const main = $('[data-step]'), aside = $('[data-aside]');
    if (!me) {
      main.innerHTML = `<div class="panel"><h2 class="h3">Inicia sesión para pedir</h2><p class="muted">Tu carrito se queda guardado mientras entras o creas tu cuenta.</p><button class="btn btn--primary" data-login-now>Iniciar sesión</button></div>`;
      $('[data-login-now]').addEventListener('click', () => C.ui.auth({ reason: 'Inicia sesión para terminar tu pedido.', then: () => location.reload() }));
      renderStepper(1); return;
    }
    if (me.role !== 'cliente') {
      main.innerHTML = `<div class="panel"><h2 class="h3">Esta cuenta es del equipo</h2><p class="muted">Para hacer un pedido entra con una cuenta de cliente.</p><a class="btn btn--ink" href="sucursal.html">Ir a mi panel</a></div>`;
      renderStepper(1); return;
    }

    const saved = C.get('checkout', {});
    const st = Object.assign({ step: 1, mode: 'domicilio', street: me.street || '', colonia: me.colonia || '', refs: me.refs || '', branchId: null, coupon: C.get('pendingCoupon', '') || '', pay: 'tarjeta', cashFor: '', orderId: null }, saved);
    const save = () => C.set('checkout', Object.assign({}, st));
    const branchFor = col => C.branches().find(b => b.colonias.indexOf(col) >= 0);
    const q = () => C.quote({ mode: st.mode, coupon: st.coupon });

    function dropPending() {
      if (!st.orderId) return;
      const o = C.order(st.orderId);
      if (o && o.status === 'pendiente_pago') C.transition(o.id, 'cancelado', { by: 'cliente', note: 'El cliente modificó su pedido antes de pagar', silent: true });
      st.orderId = null;
    }
    function go(n) {
      if (n < 4) dropPending();
      st.step = n; save(); render();
      window.scrollTo({ top: 0, behavior: 'smooth' });
      const h = $('[data-step] h2'); if (h) { h.setAttribute('tabindex', '-1'); h.focus({ preventScroll: true }); }
    }

    function renderStepper(cur) {
      $('[data-stepper]').innerHTML = STEPS.map((s, i) => {
        const n = i + 1, done = n < cur;
        const inner = `<span class="stepper__n">${done ? '✓' : n}</span><span class="stepper__l">${s}</span>`;
        return `<li class="stepper__i${done ? ' is-done' : ''}${n === cur ? ' is-cur' : ''}" ${n === cur ? 'aria-current="step"' : ''}>${done && n < 5 ? `<button data-goto="${n}">${inner}</button>` : `<span>${inner}</span>`}</li>`;
      }).join('');
    }
    $('[data-stepper]').addEventListener('click', e => { const b = e.target.closest('[data-goto]'); if (b) go(+b.dataset.goto); });

    function renderAside() {
      const s = q();
      const br = st.mode === 'domicilio' ? branchFor(st.colonia) : C.branch(st.branchId);
      aside.innerHTML = `<div class="receipt">
  <div class="receipt__head">${C.logo({ mark: true })}<div><p class="receipt__t">Tu pedido</p><p class="receipt__s">${s.count} ${s.count === 1 ? 'producto' : 'productos'}${br ? ' · ' + esc(br.name) : ''}</p></div></div>
  <ul class="receipt__items">${s.lines.map(l => `<li><span>${l.qty}× ${l.product ? esc(l.product.name) : 'Producto retirado'}</span><b>${money(l.total)}</b></li>`).join('')}</ul>
  <dl class="receipt__tot">
    <div><dt>Subtotal</dt><dd>${money(s.subtotal)}</dd></div>
    <div><dt>${st.mode === 'domicilio' ? 'Envío a domicilio' : 'Recoger en sucursal'}</dt><dd>${s.delivery ? money(s.delivery) : 'Sin costo'}</dd></div>
    ${s.discount ? `<div class="is-ok"><dt>Cupón ${esc(s.coupon)}</dt><dd>−${money(s.discount)}</dd></div>` : ''}
    <div class="receipt__total"><dt>Total</dt><dd>${money(s.total)}</dd></div>
  </dl>
  <p class="receipt__foot">IVA incluido · Precios en pesos mexicanos</p>
</div>`;
    }

    function render() {
      renderStepper(st.step);
      renderAside();
      ({ 1: step1, 2: step2, 3: step3, 4: step4 })[st.step]();
    }

    /* Paso 1 · carrito */
    function step1() {
      const s = C.cartSummary();
      if (!s.lines.length) {
        main.innerHTML = `<div class="panel"><h2 class="h3">Tu carrito está vacío</h2><p class="muted">Agrega algo del menú para empezar.</p><a class="btn btn--primary" href="index.html#menu">Ver el menú</a></div>`;
        return;
      }
      const bad = s.lines.filter(l => l.unavailable);
      main.innerHTML = `<div class="panel"><h2 class="h3">Revisa tu carrito</h2>
${bad.length ? `<p class="notice notice--bad" role="alert">${bad.length === 1 ? 'Un producto ya no está disponible' : bad.length + ' productos ya no están disponibles'}. Quítalos para continuar.</p>` : ''}
<ul class="lines lines--page" data-lines>${s.lines.map(l => C.ui.lineHTML(l)).join('')}</ul>
<div class="panel__foot"><a class="btn btn--ghost" href="index.html#menu">Agregar más</a><button class="btn btn--primary btn--lg" data-next ${bad.length ? 'disabled' : ''}>Continuar a la entrega</button></div></div>`;
      $('[data-next]').addEventListener('click', () => go(2));
    }
    C.on('cart', () => { if (st.step === 1) render(); else renderAside(); C.ui.syncCount(); });
    main.addEventListener('click', () => {}, true);
    C.ui.bindLines(main, () => {});

    /* Paso 2 · tipo de entrega (RF07) */
    function step2() {
      const groups = C.branches().map(b => `<optgroup label="${esc(b.name)}${b.open ? '' : ' (pausada)'}">${b.colonias.map(c => `<option ${st.colonia === c ? 'selected' : ''} ${b.open ? '' : 'disabled'}>${esc(c)}</option>`).join('')}</optgroup>`).join('');
      const br = branchFor(st.colonia);
      main.innerHTML = `<form class="panel" data-f novalidate><h2 class="h3">¿Cómo lo quieres?</h2>
<div class="choice" role="radiogroup" aria-label="Tipo de entrega">
  <label class="choice__c"><input type="radio" name="mode" value="domicilio" ${st.mode === 'domicilio' ? 'checked' : ''}><span class="choice__b"><b>A domicilio</b><span>Envío ${money(C.DELIVERY_FEE)} · llega en unos 35 min</span></span></label>
  <label class="choice__c"><input type="radio" name="mode" value="sucursal" ${st.mode === 'sucursal' ? 'checked' : ''}><span class="choice__b"><b>Recoger en sucursal</b><span>Sin costo · listo en unos 20 min</span></span></label>
</div>
${st.mode === 'domicilio' ? `<div class="fields">
  <div class="field field--wide"><label for="f-st">Calle y número</label><input id="f-st" name="street" autocomplete="street-address" value="${esc(st.street)}" required><p class="field__err" data-err="street"></p></div>
  <div class="field"><label for="f-col">Colonia</label><select id="f-col" name="colonia" required><option value="">Elige tu colonia</option>${groups}<option value="__none" ${st.colonia === '__none' ? 'selected' : ''}>Mi colonia no aparece</option></select><p class="field__err" data-err="colonia"></p></div>
  <div class="field"><label for="f-ref">Referencias <span class="opt">opcional</span></label><input id="f-ref" name="refs" value="${esc(st.refs)}" placeholder="Portón negro, timbre 3"></div>
</div>
<p class="coverage" data-cov>${st.colonia === '__none' ? '<span class="notice notice--warn">Por ahora entregamos solo cerca de cada sucursal. Puedes recoger tu pedido sin costo.</span>' : br ? 'Te lo prepara <b>' + esc(br.name) + '</b>, a unos minutos de tu colonia.' : 'Entregamos en las colonias cercanas a nuestras tres sucursales.'}</p>`
  : `<div class="branches" role="radiogroup" aria-label="Sucursal">${C.branches().map(b => `<label class="choice__c ${b.open ? '' : 'is-off'}"><input type="radio" name="branch" value="${b.id}" ${st.branchId === b.id ? 'checked' : ''} ${b.open ? '' : 'disabled'}><span class="choice__b"><b>${esc(b.name)}</b><span>${esc(b.street)}, ${esc(b.district)}</span><span>${b.open ? esc(b.hours) : 'No recibe pedidos ahora'}</span></span></label>`).join('')}</div><p class="field__err" data-err="branch"></p>`}
<div class="panel__foot"><button type="button" class="btn btn--ghost" data-back>Volver</button><button class="btn btn--primary btn--lg" type="submit">Ver resumen</button></div></form>`;
      const f = $('[data-f]');
      f.addEventListener('change', e => {
        if (e.target.name === 'mode') { st.mode = e.target.value; save(); render(); }
        if (e.target.name === 'colonia') { st.colonia = e.target.value; save(); render(); }
        if (e.target.name === 'branch') { st.branchId = e.target.value; save(); renderAside(); }
      });
      f.addEventListener('input', e => { if (e.target.name === 'street' || e.target.name === 'refs') { st[e.target.name] = e.target.value; save(); } });
      $('[data-back]', f).addEventListener('click', () => go(1));
      f.addEventListener('submit', e => {
        e.preventDefault();
        $$('[data-err]', f).forEach(p => (p.textContent = ''));
        let ok = true;
        const err = (k, m) => { ok = false; const p = $(`[data-err="${k}"]`, f); if (p) p.textContent = m; };
        if (st.mode === 'domicilio') {
          if (st.street.trim().length < 4) err('street', 'Escribe tu calle y número.');
          if (!st.colonia) err('colonia', 'Elige tu colonia.');
          else if (st.colonia === '__none') err('colonia', 'Esa zona aún no tiene reparto. Cambia a «Recoger en sucursal».');
          if (ok) { st.branchId = branchFor(st.colonia).id; C.updateUser(me.id, { street: st.street, colonia: st.colonia, refs: st.refs }); }
        } else if (!st.branchId) err('branch', 'Elige la sucursal donde vas a recoger.');
        if (ok) go(3); else { const first = $('[aria-invalid], .field__err:not(:empty)', f); if (first) first.scrollIntoView({ block: 'center' }); }
      });
    }

    /* Paso 3 · resumen + cupón (RF06) */
    function step3() {
      const s = q(), br = C.branch(st.branchId), cr = s.couponResult;
      const now = Date.now();
      const sug = C.coupons().filter(c => c.active && c.featured && (!c.to || c.to > now));
      main.innerHTML = `<div class="panel"><h2 class="h3">Revisa antes de pagar</h2>
<div class="recap"><div><p class="recap__k">${st.mode === 'domicilio' ? 'Entrega a domicilio' : 'Recoges en'}</p>
<p class="recap__v">${st.mode === 'domicilio' ? esc(st.street) + ', ' + esc(st.colonia) + (st.refs ? '<br><span class="muted">' + esc(st.refs) + '</span>' : '') : esc(br.name) + '<br><span class="muted">' + esc(br.street) + ', ' + esc(br.district) + '</span>'}</p></div><button class="linkbtn" data-goto2>Cambiar</button></div>
<ul class="mini">${s.lines.map(l => `<li><span class="mini__q">${l.qty}×</span><span class="mini__n">${esc(l.product.name)}${C.describe(l.product, l.custom).length ? '<small>' + esc(C.describe(l.product, l.custom).join(' · ')) + '</small>' : ''}</span><b>${money(l.total)}</b></li>`).join('')}</ul>
<form class="coupon-f" data-cf novalidate><label for="cp">Cupón</label><div class="coupon-f__row"><input id="cp" name="coupon" value="${esc(st.coupon)}" autocomplete="off" autocapitalize="characters" placeholder="BIENVENIDA"><button class="btn btn--ink" type="submit">Aplicar</button>${st.coupon ? '<button type="button" class="linkbtn linkbtn--muted" data-rmc>Quitar</button>' : ''}</div>
<p class="coupon-f__msg ${cr.ok ? 'is-ok' : cr.msg ? 'is-bad' : ''}" role="status">${cr.ok ? '✓ ' + esc(cr.msg) + ' · −' + money(s.discount) : esc(cr.msg)}</p>
${!st.coupon && sug.length ? `<p class="coupon-f__sug">Prueba: ${sug.map(c => `<button type="button" class="chip chip--sm" data-sug="${esc(c.code)}">${esc(c.code)}</button>`).join(' ')}</p>` : ''}</form>
<div class="panel__foot"><button class="btn btn--ghost" data-back>Volver</button><button class="btn btn--primary btn--lg" data-next>Continuar al pago <span class="btn__price">${money(s.total)}</span></button></div></div>`;
      $('[data-goto2]').addEventListener('click', () => go(2));
      $('[data-back]').addEventListener('click', () => go(2));
      $('[data-next]').addEventListener('click', () => {
        // Si el cupón no es válido el flujo continúa sin descuento (flujo alterno)
        if (st.coupon && !q().couponResult.ok) { st.coupon = ''; C.set('pendingCoupon', ''); }
        go(4);
      });
      const cf = $('[data-cf]');
      cf.addEventListener('submit', e => { e.preventDefault(); st.coupon = cf.coupon.value.trim().toUpperCase(); save(); render(); });
      cf.addEventListener('click', e => {
        const s2 = e.target.closest('[data-sug]'); if (s2) { st.coupon = s2.dataset.sug; save(); render(); }
        if (e.target.closest('[data-rmc]')) { st.coupon = ''; C.set('pendingCoupon', ''); save(); render(); }
      });
    }

    /* Paso 4 · pago (RF08) con pasarela externa simulada */
    function step4() {
      const s = q();
      const pending = st.orderId && C.order(st.orderId);
      const attempts = pending ? pending.payment.attempts : 0;
      main.innerHTML = `<form class="panel" data-pf novalidate><h2 class="h3">¿Cómo pagas?</h2>
<div class="choice" role="radiogroup" aria-label="Método de pago">
  <label class="choice__c"><input type="radio" name="pay" value="tarjeta" ${st.pay === 'tarjeta' ? 'checked' : ''}><span class="choice__b"><b>Tarjeta en línea</b><span>Visa, Mastercard o American Express</span></span></label>
  <label class="choice__c"><input type="radio" name="pay" value="efectivo" ${st.pay === 'efectivo' ? 'checked' : ''}><span class="choice__b"><b>Efectivo al ${st.mode === 'domicilio' ? 'recibir' : 'recoger'}</b><span>${st.mode === 'domicilio' ? 'El repartidor lleva cambio' : 'Pagas en caja al recoger'}</span></span></label>
</div>
<div class="notice notice--bad" data-payerr role="alert" ${attempts ? '' : 'hidden'}>${attempts ? 'Tu pago anterior fue rechazado. Te quedan ' + (3 - attempts) + ' intentos; prueba otra tarjeta o paga en efectivo.' : ''}</div>
${st.pay === 'tarjeta' ? `<div class="card-f">
  <div class="field field--wide"><label for="cc-n">Número de tarjeta</label><div class="cc"><input id="cc-n" name="number" inputmode="numeric" autocomplete="cc-number" placeholder="0000 0000 0000 0000" maxlength="19"><span class="cc__brand" data-brand></span></div><p class="field__err" data-err="number"></p></div>
  <div class="field field--wide"><label for="cc-name">Nombre en la tarjeta</label><input id="cc-name" name="name" autocomplete="cc-name" value="${esc(me.name)}"><p class="field__err" data-err="name"></p></div>
  <div class="field"><label for="cc-e">Vence</label><input id="cc-e" name="exp" inputmode="numeric" autocomplete="cc-exp" placeholder="MM/AA" maxlength="5"><p class="field__err" data-err="exp"></p></div>
  <div class="field"><label for="cc-c">CVV</label><input id="cc-c" name="cvc" inputmode="numeric" autocomplete="cc-csc" placeholder="123" maxlength="4"><p class="field__err" data-err="cvc"></p></div>
</div>
<div class="secure"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="10" width="14" height="10" rx="2" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M8 10V7a4 4 0 0 1 8 0v3" fill="none" stroke="currentColor" stroke-width="1.8"/></svg>
<p>Cobra una pasarela externa; Comal no guarda el número, la fecha ni el CVV. <span class="muted">Demo: 4242 4242 4242 4242 se aprueba, 4000 0000 0000 0002 se rechaza.</span></p></div>`
  : `<div class="fields"><div class="field"><label for="cash">¿Con cuánto pagas? <span class="opt">opcional</span></label><input id="cash" name="cash" inputmode="numeric" value="${esc(st.cashFor)}" placeholder="${Math.ceil(s.total / 100) * 100}"><p class="field__hint">Para llevar el cambio exacto.</p><p class="field__err" data-err="cash"></p></div></div>`}
<div class="panel__foot"><button type="button" class="btn btn--ghost" data-back>Volver</button><button class="btn btn--primary btn--lg" type="submit" data-paybtn>${st.pay === 'tarjeta' ? 'Pagar' : 'Confirmar pedido'} <span class="btn__price">${money(s.total)}</span></button></div></form>`;
      const f = $('[data-pf]');
      $('[data-back]', f).addEventListener('click', () => go(3));
      f.addEventListener('change', e => { if (e.target.name === 'pay') { st.pay = e.target.value; save(); render(); } });
      if (st.pay === 'tarjeta') {
        const n = $('#cc-n'), ex = $('#cc-e'), b = $('[data-brand]');
        n.addEventListener('input', () => { const d = n.value.replace(/\D/g, '').slice(0, 16); n.value = d.replace(/(.{4})/g, '$1 ').trim(); b.textContent = d.length > 1 ? C.cardBrand(d) : ''; });
        ex.addEventListener('input', e => { let d = ex.value.replace(/\D/g, '').slice(0, 4); if (d.length > 2) d = d.slice(0, 2) + '/' + d.slice(2); if (e.inputType !== 'deleteContentBackward' && d.length === 2) d += '/'; ex.value = d; });
        $('#cc-c').addEventListener('input', e => { e.target.value = e.target.value.replace(/\D/g, '').slice(0, 4); });
      } else $('#cash').addEventListener('input', e => { st.cashFor = e.target.value.replace(/[^\d]/g, ''); e.target.value = st.cashFor; save(); });

      f.addEventListener('submit', async e => {
        e.preventDefault();
        $$('[data-err]', f).forEach(p => (p.textContent = ''));
        $$('[aria-invalid]', f).forEach(i => i.removeAttribute('aria-invalid'));
        const total = q().total;
        let card = null;
        if (st.pay === 'tarjeta') {
          card = { number: f.number.value, exp: f.exp.value, cvc: f.cvc.value, name: f.name.value };
          const errs = C.validateCard(card);
          if (Object.keys(errs).length) { Object.keys(errs).forEach(k => { $(`[data-err="${k}"]`, f).textContent = errs[k]; f[k].setAttribute('aria-invalid', 'true'); }); f[Object.keys(errs)[0]].focus(); return; }
        } else if (st.cashFor && +st.cashFor < total) { $('[data-err="cash"]', f).textContent = 'Debe ser al menos ' + money(total) + '.'; return; }

        const btn = $('[data-paybtn]', f);
        btn.disabled = true; btn.classList.add('is-busy');
        btn.innerHTML = st.pay === 'tarjeta' ? 'Conectando con la pasarela…' : 'Enviando a la sucursal…';
        try {
          let o = st.orderId && C.order(st.orderId);
          if (!o || o.status !== 'pendiente_pago') {
            o = C.createOrder({ mode: st.mode, branchId: st.branchId, address: st.mode === 'domicilio' ? { street: st.street, colonia: st.colonia, refs: st.refs } : null, coupon: st.coupon, payMethod: st.pay, cashFor: st.cashFor });
            st.orderId = o.id; save();
          }
          const r = await C.payOrder(o.id, st.pay, card, st.cashFor ? +st.cashFor : null);
          if (r && r.ok === false) {
            if (r.final) { st.orderId = null; save(); }
            const pe = $('[data-payerr]', f); pe.hidden = false;
            pe.textContent = r.final ? 'Se rechazaron tres pagos y cancelamos este intento. Tu carrito sigue aquí: vuelve a intentar con otro método.' : 'Pago no realizado: ' + r.msg + ' Intenta con otra tarjeta o paga en efectivo (te quedan ' + r.left + ').';
            btn.disabled = false; btn.classList.remove('is-busy'); btn.innerHTML = 'Intentar de nuevo <span class="btn__price">' + money(total) + '</span>';
            pe.scrollIntoView({ block: 'center', behavior: 'smooth' });
            return;
          }
          C.saveCart([]); C.set('checkout', {}); C.set('pendingCoupon', '');
          location.href = 'pedido.html?id=' + encodeURIComponent(o.id) + '&nuevo=1';
        } catch (err) {
          btn.disabled = false; btn.classList.remove('is-busy'); btn.innerHTML = 'Pagar <span class="btn__price">' + money(total) + '</span>';
          if (err.code === 'unavailable') { C.ui.toast('Ya no hay: ' + esc(err.items.join(', ')) + '. Modifica tu carrito.', 'bad'); go(1); }
          else if (err.code === 'closed') { C.ui.toast(esc(err.message), 'bad'); go(2); }
          else C.ui.toast(esc(err.message), 'bad');
        }
      });
    }

    if (!C.cartSummary().lines.length && st.step > 1) st.step = 1;
    render();
  });
})();

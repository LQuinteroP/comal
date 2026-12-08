/* COMAL · sistema de ilustración: hamburguesas por capas (se arman con la personalización) y piezas del menú */
(function () {
  'use strict';
  const C = (window.C = window.C || {});
  const P = {
    bun: '#E39A4C', bunHi: '#F6C07E', bunLo: '#B96E2C', seed: '#FFF1D6',
    patty: '#4A2414', pattyHi: '#7A4126', crust: '#2B130A',
    veg: '#5A4128', vegHi: '#7E6040',
    cheese: '#F4B223', cheeseLo: '#DB9516', oaxaca: '#FFF3DC', oaxacaLo: '#EAD9B8',
    bacon: '#B2402B', baconFat: '#F0A48D',
    lettuce: '#74AC4B', lettuceLo: '#4E8434',
    tomato: '#D9381E', tomatoHi: '#F26B4E',
    onion: '#9C5A26', onionHi: '#D59A57',
    pickle: '#7D9A3A', pickleHi: '#B7CB6A',
    pine: '#F6C744', pineLo: '#D9A22A',
    avo: '#86AC4A', avoHi: '#D3E49A',
    jala: '#3E7D3A', jalaHi: '#A9C86E',
    egg: '#FFF8EC', yolk: '#F5A916',
    mush: '#8A6142', mushHi: '#C7A27F',
    sauce: '#E8743B', chipotle: '#C9481F', verde: '#4F8E3A',
    ink: '#17120E'
  };
  const rng = seed => { let s = (seed * 2654435761) >>> 0 || 7; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); };
  const f = n => n.toFixed(1);

  function lace(y, h, x0, x1, r, amp, side) {
    const n = 22; let d = `M${f(x0 - r() * side)} ${f(y + h / 2)}`;
    for (let i = 0; i <= n; i++) d += ` L${f(x0 + 6 + (x1 - x0 - 12) * i / n)} ${f(y + r() * amp)}`;
    d += ` L${f(x1 + r() * side)} ${f(y + h / 2)}`;
    for (let i = n; i >= 0; i--) d += ` L${f(x0 + 6 + (x1 - x0 - 12) * i / n)} ${f(y + h - r() * amp)}`;
    return d + 'Z';
  }
  function wave(y, x0, x1, amp, period, phase) {
    let d = ''; for (let x = x0; x <= x1; x += 6) d += (d ? ' L' : 'M') + f(x) + ' ' + f(y + Math.sin((x + phase) / period) * amp);
    return d;
  }

  /* Cada capa: h = alto, ov = cuánto se encima con la siguiente, d(y, r) = SVG */
  const L = {
    bunTop: { h: 82, ov: 8, d: (y) => {
      const seeds = [[96, 30, -20], [128, 17, 10], [162, 15, -8], [198, 25, 18], [224, 44, -25], [76, 48, 15], [142, 38, -5], [180, 42, 12], [112, 58, -12], [210, 62, 8], [250, 62, -18], [52, 64, 22]];
      return `<path d="M30 ${y + 76} C30 ${y + 22} 88 ${y} 150 ${y} C212 ${y} 270 ${y + 22} 270 ${y + 76} Q270 ${y + 84} 260 ${y + 84} H40 Q30 ${y + 84} 30 ${y + 76}Z" fill="${P.bun}"/>
<path d="M30 ${y + 66} Q150 ${y + 80} 270 ${y + 66} L270 ${y + 76} Q270 ${y + 84} 260 ${y + 84} H40 Q30 ${y + 84} 30 ${y + 76}Z" fill="${P.bunLo}" opacity=".55"/>
<ellipse cx="108" cy="${y + 26}" rx="44" ry="11" fill="${P.bunHi}" opacity=".75" transform="rotate(-14 108 ${y + 26})"/>
${seeds.map(([x, dy, a]) => `<ellipse cx="${x}" cy="${y + dy}" rx="4.6" ry="2.2" fill="${P.seed}" transform="rotate(${a} ${x} ${y + dy})"/>`).join('')}`;
    } },
    bunBottom: { h: 34, ov: 0, d: (y) => `<path d="M34 ${y} H266 Q268 ${y + 30} 236 ${y + 34} H64 Q32 ${y + 30} 34 ${y}Z" fill="${P.bun}"/><rect x="34" y="${y}" width="232" height="8" rx="3" fill="${P.bunLo}"/>` },
    patty: { h: 30, ov: 4, d: (y, r) => `<path d="${lace(y, 30, 26, 274, r, 5, 8)}" fill="${P.patty}"/>
<path d="${wave(y + 9, 50, 250, 2, 14, r() * 40)}" stroke="${P.pattyHi}" stroke-width="2.4" fill="none" stroke-linecap="round" opacity=".8"/>
<path d="${wave(y + 18, 70, 230, 2, 11, r() * 40)}" stroke="${P.crust}" stroke-width="2" fill="none" stroke-linecap="round" opacity=".7"/>` },
    pattyVeg: { h: 30, ov: 4, d: (y, r) => `<path d="${lace(y, 30, 30, 270, r, 4, 4)}" fill="${P.veg}"/>
${[60, 92, 130, 168, 205, 240].map(x => `<circle cx="${x}" cy="${f(y + 10 + r() * 12)}" r="2.6" fill="${P.lettuce}"/><circle cx="${x + 14}" cy="${f(y + 9 + r() * 12)}" r="2" fill="${P.vegHi}"/>`).join('')}` },
    cheese: { h: 10, ov: 2, d: (y, r) => `<rect x="32" y="${y}" width="236" height="10" rx="3" fill="${P.cheese}"/>
${[58, 100, 152, 214, 250].map(x => { const l = 8 + r() * 16; return `<path d="M${x - 10} ${y + 8} Q${x - 9} ${f(y + 8 + l)} ${x} ${f(y + 8 + l)} Q${x + 9} ${f(y + 8 + l)} ${x + 10} ${y + 8}Z" fill="${P.cheese}"/>`; }).join('')}
<path d="M32 ${y + 3} L22 ${y + 16} L40 ${y + 9}Z M268 ${y + 3} L280 ${y + 18} L262 ${y + 9}Z" fill="${P.cheeseLo}"/>` },
    oaxaca: { h: 11, ov: 2, d: (y) => `<rect x="36" y="${y}" width="228" height="11" rx="5" fill="${P.oaxaca}"/>
<path d="${wave(y + 5, 46, 254, 2.5, 9, 0)}" stroke="${P.oaxacaLo}" stroke-width="2" fill="none"/>
<path d="M70 ${y + 10} Q74 ${y + 22} 80 ${y + 10} M180 ${y + 10} Q186 ${y + 26} 192 ${y + 10}" stroke="${P.oaxaca}" stroke-width="5" stroke-linecap="round" fill="none"/>` },
    bacon: { h: 14, ov: 3, d: (y) => [0, 1].map(i => {
      const yy = y + i * 5, ph = i * 30, x0 = 28 + i * 10, x1 = 262 + i * 8;
      const top = [], bot = [];
      for (let x = x0; x <= x1; x += 6) { const s = Math.sin((x + ph) / 15) * 3; top.push(f(x) + ' ' + f(yy + 2 + s)); bot.unshift(f(x) + ' ' + f(yy + 10 + s)); }
      return `<path d="M${top.join(' L')} L${bot.join(' L')}Z" fill="${P.bacon}"/>
<path d="${wave(yy + 6, x0 + 12, x1 - 12, 3, 15, ph)}" stroke="${P.baconFat}" stroke-width="2.2" fill="none" stroke-linecap="round"/>`;
    }).join('') },
    lettuce: { h: 16, ov: 6, d: (y) => {
      let d = `M24 ${y + 14}`; for (let x = 24; x < 276; x += 18) d += ` Q${x + 4} ${y - 2} ${x + 9} ${y + 6} Q${x + 13} ${y + 14} ${x + 18} ${y + 4}`;
      d += ` L276 ${y + 16} H24Z`;
      return `<path d="${d}" fill="${P.lettuce}"/><path d="${wave(y + 10, 40, 260, 1.5, 20, 0)}" stroke="${P.lettuceLo}" stroke-width="1.8" fill="none"/>`;
    } },
    tomato: { h: 12, ov: 2, d: (y) => [40, 115, 190].map(x => `<rect x="${x}" y="${y}" width="72" height="12" rx="6" fill="${P.tomato}"/><rect x="${x + 8}" y="${y + 3}" width="56" height="5" rx="2.5" fill="${P.tomatoHi}"/><circle cx="${x + 22}" cy="${y + 6}" r="1.6" fill="#FFE1C8"/><circle cx="${x + 50}" cy="${y + 6}" r="1.6" fill="#FFE1C8"/>`).join('') },
    onion: { h: 9, ov: 3, d: (y) => `<path d="${wave(y + 3, 36, 264, 2.5, 8, 0)}" stroke="${P.onion}" stroke-width="4.5" stroke-linecap="round" fill="none"/><path d="${wave(y + 6, 44, 256, 2.5, 7, 9)}" stroke="${P.onionHi}" stroke-width="3.5" stroke-linecap="round" fill="none"/>` },
    pickles: { h: 9, ov: 2, d: (y) => [64, 112, 160, 208, 248].map(x => `<ellipse cx="${x}" cy="${y + 4.5}" rx="22" ry="4.5" fill="${P.pickle}"/><ellipse cx="${x}" cy="${y + 4}" rx="15" ry="2.2" fill="${P.pickleHi}"/>`).join('') },
    pineapple: { h: 12, ov: 3, d: (y) => [92, 208].map(x => `<ellipse cx="${x}" cy="${y + 6}" rx="56" ry="6" fill="${P.pine}"/><ellipse cx="${x}" cy="${y + 6}" rx="56" ry="6" fill="none" stroke="${P.pineLo}" stroke-width="2"/><ellipse cx="${x}" cy="${y + 5}" rx="12" ry="2.4" fill="${P.pineLo}"/>`).join('') },
    avocado: { h: 10, ov: 2, d: (y) => [66, 122, 178, 234].map(x => `<ellipse cx="${x}" cy="${y + 5}" rx="32" ry="5" fill="${P.avo}"/><ellipse cx="${x}" cy="${y + 4.5}" rx="24" ry="3" fill="${P.avoHi}"/>`).join('') },
    jalapeno: { h: 9, ov: 2, d: (y) => [62, 96, 130, 164, 198, 232].map((x, i) => `<ellipse cx="${x}" cy="${y + 4.5 + (i % 2)}" rx="12" ry="4.5" fill="${P.jalaHi}" stroke="${P.jala}" stroke-width="3.5"/>`).join('') },
    egg: { h: 18, ov: 4, d: (y) => `<path d="M40 ${y + 14} Q34 ${y + 2} 70 ${y + 4} Q110 ${y - 4} 150 ${y + 2} Q200 ${y - 3} 236 ${y + 4} Q268 ${y + 4} 260 ${y + 16} Q150 ${y + 22} 40 ${y + 14}Z" fill="${P.egg}"/>
<ellipse cx="158" cy="${y + 7}" rx="26" ry="8" fill="${P.yolk}"/><ellipse cx="150" cy="${y + 5}" rx="8" ry="2.5" fill="#FFD27A"/>` },
    mushroom: { h: 10, ov: 2, d: (y) => [58, 100, 142, 184, 226].map(x => `<path d="M${x - 20} ${y + 9} Q${x - 18} ${y - 1} ${x} ${y} Q${x + 18} ${y - 1} ${x + 20} ${y + 9}Z" fill="${P.mush}"/><path d="M${x - 12} ${y + 8} Q${x} ${y + 3} ${x + 12} ${y + 8}" stroke="${P.mushHi}" stroke-width="2" fill="none"/>`).join('') },
    sauce: { h: 7, ov: 4, d: (y) => sauceD(y, P.sauce) },
    sauceChipotle: { h: 7, ov: 4, d: (y) => sauceD(y, P.chipotle) },
    sauceVerde: { h: 7, ov: 4, d: (y) => sauceD(y, P.verde) }
  };
  function sauceD(y, c) {
    return `<path d="M36 ${y + 2} Q90 ${y - 3} 150 ${y + 1} Q210 ${y - 3} 264 ${y + 2} L262 ${y + 6} Q238 ${y + 7} 228 ${y + 6} Q224 ${y + 16} 218 ${y + 6} Q150 ${y + 9} 98 ${y + 6} Q92 ${y + 14} 86 ${y + 6} L38 ${y + 6}Z" fill="${c}"/>`;
  }

  /* stack: ids de ingredientes de arriba hacia abajo (sin panes) */
  C.burgerSVG = (stack, opts) => {
    opts = opts || {};
    const gap = opts.gap || 0;
    const layers = ['bunTop'].concat(stack.map(id => C.ING[id].layer), ['bunBottom']);
    const pos = []; let y = 14;
    layers.forEach((k, i) => { pos.push(y); y += L[k].h - L[k].ov + (i < layers.length - 1 ? gap : 0); });
    const H = y + 20;
    let out = '';
    for (let i = layers.length - 1; i >= 0; i--) {
      const r = rng(i * 31 + layers[i].length * 7 + (opts.seed || 1));
      const cls = 'ly' + (opts.drop === i ? ' ly--drop' : '');
      out += `<g class="${cls}" style="--i:${layers.length - 1 - i}">${L[layers[i]].d(pos[i], r)}</g>`;
    }
    const shadow = `<ellipse cx="150" cy="${H - 14}" rx="${118 + gap}" ry="7" fill="${P.ink}" opacity=".16"/>`;
    return `<svg class="burger${opts.animate ? ' burger--build' : ''}" viewBox="0 0 300 ${H}" role="img" aria-label="${C.esc(opts.label || 'Hamburguesa')}" xmlns="http://www.w3.org/2000/svg">${shadow}${out}</svg>`;
  };

  /* una sola capa, para el manual de marca */
  C.layerSVG = (id) => {
    const k = C.ING[id].layer, l = L[k];
    return `<svg viewBox="14 4 272 ${l.h + 30}" role="img" aria-label="${C.esc(C.ING[id].name)}" xmlns="http://www.w3.org/2000/svg">${l.d(10, rng(5))}</svg>`;
  };

  /* ---------- otras piezas del menú (viewBox 300x300) ---------- */
  const wrap = (body, label) => `<svg class="piece" viewBox="0 0 300 300" role="img" aria-label="${C.esc(label)}" xmlns="http://www.w3.org/2000/svg"><ellipse cx="150" cy="276" rx="96" ry="8" fill="${P.ink}" opacity=".16"/>${body}</svg>`;
  const carton = (c) => `<path d="M88 150 H212 L198 272 H102Z" fill="${c}"/><path d="M88 150 H212 L209 172 H91Z" fill="#000" opacity=".12"/>
<g transform="translate(150 218)"><ellipse rx="26" ry="9" fill="none" stroke="#FBF7F0" stroke-width="4"/><path d="M-10 -14 q4 -8 0 -14 M0 -14 q4 -8 0 -14 M10 -14 q4 -8 0 -14" stroke="#FBF7F0" stroke-width="3.5" stroke-linecap="round" fill="none"/></g>`;
  const fries = (col, hi) => {
    const sticks = [[96, 70, -9], [112, 52, -5], [128, 62, -2], [144, 44, 1], [160, 58, 3], [176, 48, 6], [192, 66, 9], [120, 86, -4], [168, 80, 5], [150, 74, 0]];
    return sticks.map(([x, y, a]) => `<rect x="${x - 7}" y="${y}" width="14" height="${152 - y + 20}" rx="3" fill="${col}" transform="rotate(${a} ${x} 160)"/><rect x="${x - 3}" y="${y + 4}" width="4" height="${152 - y}" rx="2" fill="${hi}" transform="rotate(${a} ${x} 160)" opacity=".7"/>`).join('');
  };
  const ART = {
    fries: () => fries('#F4C04A', '#FFE29A') + carton('#D63A1F'),
    friesSweet: () => fries('#EE8A3A', '#F8B979') + carton('#2E5E3E'),
    friesCheese: () => fries('#F4C04A', '#FFE29A') + carton('#17120E') +
      `<path d="M86 140 Q100 118 122 132 Q140 112 160 130 Q182 114 200 134 Q218 132 214 150 Q190 168 170 152 Q150 172 128 154 Q104 170 86 150Z" fill="${P.cheese}"/>
${[[112, 132], [150, 124], [186, 136]].map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="10" ry="5" fill="${P.jalaHi}" stroke="${P.jala}" stroke-width="3.5"/>`).join('')}`,
    rings: () => [[150, 236, 70], [140, 196, 64], [160, 158, 58]].map(([x, y, r]) =>
      `<ellipse cx="${x}" cy="${y}" rx="${r}" ry="${r * 0.42}" fill="none" stroke="#C9833A" stroke-width="22"/><ellipse cx="${x}" cy="${y}" rx="${r}" ry="${r * 0.42}" fill="none" stroke="#E8A954" stroke-width="12"/><path d="M${x - r * 0.7} ${y - r * 0.28} q${r * 0.3} -10 ${r * 0.6} -6" stroke="#F8D08A" stroke-width="5" fill="none" stroke-linecap="round"/>`).join(''),
    cup: (p) => `<path d="M96 96 H204 L190 272 H110Z" fill="#FBF7F0" opacity=".9"/><path d="M100 126 H200 L189 268 H111Z" fill="${p.liquid || '#9E1B32'}"/>
<rect x="124" y="140" width="24" height="22" rx="4" fill="#fff" opacity=".45" transform="rotate(-12 136 151)"/><rect x="156" y="160" width="22" height="20" rx="4" fill="#fff" opacity=".4" transform="rotate(14 167 170)"/>
<path d="M96 96 H204 L190 272 H110Z" fill="none" stroke="${P.ink}" stroke-width="3" opacity=".25"/><rect x="168" y="38" width="10" height="120" rx="5" fill="#D63A1F" transform="rotate(14 173 98)"/>
<rect x="106" y="196" width="88" height="26" fill="${P.ink}"/><text x="150" y="214" text-anchor="middle" font-family="Archivo, sans-serif" font-weight="900" font-size="13" letter-spacing="2" fill="#F2EBDF">COMAL</text>`,
    bottle: () => `<path d="M136 40 H164 V92 Q196 120 196 160 V260 Q196 274 182 274 H118 Q104 274 104 260 V160 Q104 120 136 92Z" fill="#3B1D12"/>
<rect x="134" y="30" width="32" height="14" rx="3" fill="#D63A1F"/><rect x="104" y="176" width="92" height="52" fill="#F1B31C"/><text x="150" y="208" text-anchor="middle" font-family="Archivo, sans-serif" font-weight="900" font-size="15" fill="${P.ink}">COLA</text>
<path d="M120 112 Q114 140 116 168" stroke="#fff" stroke-width="5" opacity=".25" fill="none" stroke-linecap="round"/>`,
    shake: () => `<path d="M102 116 H198 L184 272 H116Z" fill="#E0A96A"/><path d="M102 116 H198 L196 134 H104Z" fill="#B8742E"/>
<path d="M96 118 Q90 92 116 90 Q118 64 150 66 Q182 62 186 90 Q212 92 204 118Z" fill="#FFF8EC"/><path d="M122 92 Q150 104 178 90" stroke="#B8742E" stroke-width="5" fill="none" stroke-linecap="round"/>
<circle cx="150" cy="58" r="10" fill="#D63A1F"/><rect x="164" y="20" width="10" height="110" rx="5" fill="#2E5E3E" transform="rotate(12 169 75)"/>
<rect x="116" y="198" width="68" height="24" fill="${P.ink}"/><text x="150" y="215" text-anchor="middle" font-family="Archivo, sans-serif" font-weight="900" font-size="12" letter-spacing="2" fill="#F2EBDF">COMAL</text>`,
    pie: () => `<path d="M60 220 L240 176 L250 214 L70 262Z" fill="#C98A4B"/><path d="M60 220 L240 176 L236 160 L62 196Z" fill="#E7EE9C"/>
<path d="M62 196 Q80 160 110 176 Q130 150 156 168 Q180 140 204 160 Q226 140 236 160 L62 196Z" fill="#FFF5E2"/><path d="M110 176 Q122 168 132 172 M170 156 Q182 150 192 154" stroke="#E0A96A" stroke-width="5" stroke-linecap="round" fill="none"/>
<path d="M60 220 L70 262" stroke="#A86E33" stroke-width="6"/>`,
    churros: () => [[120, -10], [150, 0], [180, 10]].map(([x, a]) => `<g transform="rotate(${a} ${x} 200)"><rect x="${x - 11}" y="70" width="22" height="160" rx="10" fill="#C9833A"/>${[0, 1, 2].map(k => `<rect x="${x - 7 + k * 6}" y="76" width="2.5" height="148" rx="1" fill="#8C5420" opacity=".6"/>`).join('')}${[90, 120, 150, 180].map(yy => `<circle cx="${x - 4}" cy="${yy}" r="2" fill="#FFF1D6"/><circle cx="${x + 5}" cy="${yy + 12}" r="2" fill="#FFF1D6"/>`).join('')}</g>`).join('') +
      `<path d="M96 180 H204 L190 270 H110Z" fill="#D63A1F"/><path d="M96 180 H204 L202 196 H98Z" fill="#000" opacity=".15"/><text x="150" y="240" text-anchor="middle" font-family="Archivo, sans-serif" font-weight="900" font-size="14" letter-spacing="2" fill="#FBF7F0">COMAL</text>`
  };

  /* Fotografías del menú. Si el cliente modifica los ingredientes,
     se vuelve a la ilustración por capas para que el dibujo refleje su pedido. */
  const PHOTOS = ['la-comal', 'chipotle', 'pastor', 'triple', 'huerta', 'clasica', 'combo-comal', 'combo-pastor', 'combo-clasico', 'combo-dos',
    'papas', 'papas-queso', 'aros', 'camote', 'jamaica', 'horchata', 'refresco', 'limonada', 'malteada', 'pay', 'churros'];
  C.photo = (p) => p && PHOTOS.indexOf(p.id) >= 0 ? 'assets/img/menu/' + p.id + '.webp' : null;
  const modified = (c) => !!c && ((c.removed && c.removed.length) || Object.keys(c.added || {}).some(k => c.added[k] > 0));

  C.art = (p, custom, opts) => {
    if (!p) return '';
    opts = opts || {};
    const src = !opts.svg && !modified(custom) && C.photo(p);
    if (src) return `<img class="photo" src="${src}" alt="${C.esc(p.name)}" width="720" height="720" loading="${opts.eager ? 'eager' : 'lazy'}" decoding="async">`;
    if (p.stack) return C.burgerSVG(C.composeStack(p, custom), Object.assign({ label: p.name }, opts));
    if (p.art === 'combo' || p.art === 'duo') {
      const stack = C.composeStack(p, custom);
      const b = C.burgerSVG(stack, { label: '' }).replace('<svg ', '<svg x="18" y="66" width="196" height="200" ');
      const b2 = p.art === 'duo' ? C.burgerSVG(stack, { label: '', seed: 3 }).replace('<svg ', '<svg x="-6" y="98" width="150" height="160" ') : '';
      const drink = custom && custom.drink ? C.product(custom.drink) : null;
      const cup = (drink && ART[drink.art] ? ART[drink.art](drink) : ART.cup({ liquid: '#9E1B32' }));
      const side = p.art === 'duo' ? ART.friesCheese() : ART.fries();
      return `<svg class="piece" viewBox="0 0 300 300" role="img" aria-label="${C.esc(p.name)}" xmlns="http://www.w3.org/2000/svg"><ellipse cx="150" cy="278" rx="130" ry="8" fill="${P.ink}" opacity=".16"/>
<g transform="translate(150 0) scale(.6)">${cup}</g><g transform="translate(136 104) scale(.58)">${side}</g>${b2}${b}</svg>`;
    }
    return wrap((ART[p.art] || ART.fries)(p), p.name);
  };

  /* Logotipo: comal con vapor + palabra */
  C.logo = (opts) => {
    opts = opts || {};
    const c = opts.color || 'currentColor', a = opts.accent || '#F1B31C';
    const mark = `<g><path d="M6 21 H40" stroke="${c}" stroke-width="3.2" stroke-linecap="round"/><path d="M2 21 H6 M40 21 H44" stroke="${c}" stroke-width="3.2" stroke-linecap="round"/>
<path d="M8 21 Q23 34 38 21Z" fill="${c}"/><path d="M15 6 q3 3 0 6 t0 6 M23 3 q3 3 0 6 t0 6 M31 6 q3 3 0 6 t0 6" stroke="${a}" stroke-width="2.6" fill="none" stroke-linecap="round"/></g>`;
    if (opts.mark) return `<svg viewBox="0 0 46 32" aria-hidden="true" class="logo-mark">${mark}</svg>`;
    return `<svg viewBox="0 0 172 32" class="logo" role="img" aria-label="Comal">${mark}<text x="54" y="27" font-family="Archivo, sans-serif" font-weight="900" font-stretch="125%" font-size="26" letter-spacing="-.5" fill="${c}">COMAL</text></svg>`;
  };
})();

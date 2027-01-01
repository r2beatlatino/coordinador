'use strict';
/* ══════════════════════════════════════════════════════════════════════════════════════════════
   panel.js — el Coordinador Eñeños, FASE A (19-nov-2026). El diseño es el del prototipo aprobado por Eñeños;
   los datos son los de verdad (servidor/coordinador.py). ⛔ Nada inventado: si un dato no existe, no se muestra.
     #/entrar          sólo Discord o Google vinculados a un Eñeños ID con rol
     #/juegos          las tarjetas de juegos.json, con PROD / TEST
     #/red             personas, invitaciones, lanzamientos, moderadores y permisos, auditoría
     #/persona/<uid>   vínculos, estado y permisos por juego (★ 20-nov: banear en varios juegos, con tiempo y motivo)
     #/j/<juego>/<live|test>/<parte>   ★ fase B (20-nov): el contenido dinámico del launcher de ese juego
                       (asistencia · ruleta · avisos del lobby · lanzamiento). ★ fase C: la GESTIÓN, antes del contenido:
                       resumen (el tablero) · personas (y personas/<uid>: la ficha de un personaje) · ★ torneos
     #/novedades       ★ fase B: el acordeón de noticias de todos los launchers
   ══════════════════════════════════════════════════════════════════════════════════════════════ */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const ic = (n, c = '') => `<svg class="i ${c}" aria-hidden="true"><use href="#i-${n}"/></svg>`;
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const dos = n => String(n).padStart(2, '0');
const DIAS_L = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
function hashStr(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const iniciales = n => { const l = String(n).replace(/[^A-Za-zÁÉÍÓÚÑáéíóúñ0-9]/g, ' ').trim().split(/\s+|(?=[A-Z][a-z])/); return ((l[0] || '?')[0] + ((l[1] || l[0] || '')[l[1] ? 0 : 1] || '')).toUpperCase(); };
const ava = (n, c = '') => `<span class="ava ${c}" style="--h:${hashStr(String(n)) % 360}" aria-hidden="true">${esc(iniciales(n))}</span>`;
const okColor = c => /^\d{1,3},\d{1,3},\d{1,3}$/.test(String(c || '')) ? c : '81,216,229';
const okPos = p => /^[\d.]+% [\d.]+%$/.test(String(p || '')) ? p : '50% 50%';
const okArte = a => /^arte\/[A-Za-z0-9][A-Za-z0-9._-]*$/.test(String(a || '')) ? a : '';
function fmtDur(min) {
  min = Math.max(0, Math.round(min));
  if (min < 60) return `${min} min`;
  if (min < 1440) { const h = Math.floor(min / 60), m = min % 60; return m ? `${h} h ${m} min` : `${h} h`; }
  const d = Math.floor(min / 1440), h = Math.floor((min % 1440) / 60);
  if (d >= 60 || (d >= 30 && d % 30 === 0)) { const me = Math.floor(d / 30), r = d % 30; return `${me} ${me === 1 ? 'mes' : 'meses'}${r ? ` ${r} d` : ''}`; }
  return h ? `${d} d ${h} h` : `${d} ${d === 1 ? 'día' : 'días'}`;
}
/* ★ 20-nov: el tiempo de un baneo, de los segundos que faltan (los da el servidor: no depende del reloj de esta PC) */
const venceTxt = s => s == null ? 'permanente' : `vence en ${fmtDur(Math.ceil(Number(s) / 60))}`;
const haceSeg = s => { const min = (Date.now() / 1000 - Number(s)) / 60; return min < 1 ? 'ahora' : `hace ${fmtDur(min)}`; };
const fechaEpoch = s => { const d = new Date(Number(s) * 1000); return `${DIAS_L[d.getDay()]} ${d.getDate()} ${MESES[d.getMonth()]} · ${dos(d.getHours())}:${dos(d.getMinutes())}`; };
/* «2026-11-19 21:40:05» (hora del servidor) -> «19 nov 21:40» */
const fechaTxt = t => { const m = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})/.exec(String(t || '')); return m ? `${Number(m[3])} ${MESES[Number(m[2]) - 1]} ${m[4]}:${m[5]}` : esc(t || ''); };
const SVG_DISCORD = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M20.32 4.37a19.8 19.8 0 0 0-4.89-1.52.07.07 0 0 0-.08.04c-.21.38-.44.87-.61 1.25a18.27 18.27 0 0 0-5.49 0 12.6 12.6 0 0 0-.62-1.25.08.08 0 0 0-.08-.04 19.74 19.74 0 0 0-4.88 1.52.07.07 0 0 0-.03.03C.53 9.05-.32 13.58.1 18.06a.08.08 0 0 0 .03.06 19.9 19.9 0 0 0 5.99 3.03.08.08 0 0 0 .09-.03c.46-.63.87-1.3 1.22-2a.08.08 0 0 0-.04-.1 13.1 13.1 0 0 1-1.87-.9.08.08 0 0 1 0-.12l.37-.3a.07.07 0 0 1 .08 0c3.93 1.8 8.18 1.8 12.06 0a.07.07 0 0 1 .08 0l.37.3a.08.08 0 0 1 0 .12c-.6.35-1.22.65-1.88.9a.08.08 0 0 0-.04.1c.36.7.77 1.37 1.23 2a.08.08 0 0 0 .08.03 19.84 19.84 0 0 0 6-3.03.08.08 0 0 0 .03-.06c.5-5.18-.84-9.67-3.55-13.66a.06.06 0 0 0-.03-.03zM8.02 15.33c-1.18 0-2.16-1.08-2.16-2.42 0-1.33.96-2.42 2.16-2.42 1.21 0 2.18 1.1 2.16 2.42 0 1.34-.96 2.42-2.16 2.42zm7.97 0c-1.18 0-2.15-1.08-2.15-2.42 0-1.33.95-2.42 2.15-2.42 1.21 0 2.18 1.1 2.16 2.42 0 1.34-.94 2.42-2.16 2.42z"/></svg>';
const SVG_GOOGLE = '<svg viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg>';
const PROV = { discord: 'Discord', google: 'Google' };
const logoProv = (p, w = 15) => p === 'discord' ? `<span style="width:${w}px;display:flex;color:#8b95ff">${SVG_DISCORD}</span>` : `<span style="width:${w - 1}px;display:flex">${SVG_GOOGLE}</span>`;
const ENV_TXT = { live: 'PROD', test: 'TEST', extra: 'EXTRA' };

/* ══════════════════════════════════════════════════════════════════════════════════════════════
   Estado y API (todo POST lleva X-R2: 1; la sesión es una cookie HttpOnly que JS no ve)
   ══════════════════════════════════════════════════════════════════════════════════════════════ */
const S = { sesion: null, proveedores: {}, configurado: false, catalogo: [], juegos: [], ruta: '#/juegos', errorLogin: null, tabRed: 'inv', equipo: null };
const esAdmin = () => !!(S.sesion && S.sesion.rol === 'admin');
const raiz = $('#raiz'), capas = $('#capas');

async function api(ruta, datos) {
  const op = { method: datos ? 'POST' : 'GET', credentials: 'same-origin', cache: 'no-store', headers: {} };
  if (datos) { op.headers = { 'Content-Type': 'application/json', 'X-R2': '1' }; op.body = JSON.stringify(datos); }
  let r, d = {};
  try { r = await fetch('api/' + ruta, op); } catch (e) { return { ok: false, status: 0, d: { error: 'red', texto: 'No hay conexión con el Coordinador.' } }; }
  try { d = await r.json(); } catch (e) { d = {}; }
  if (r.status === 401 && S.sesion && ruta !== 'estado') {
    S.sesion = null; S.jc = null; S.nov = null; toast({ t: 'La sesión terminó', sub: 'Vuelva a entrar con Discord o Google.', tipo: 'info' }); go('#/entrar', true, true);
  }
  return { ok: r.ok, status: r.status, d };
}
const errTxt = r => esc((r.d && (r.d.texto || r.d.error)) || `Error ${r.status}`);

/* ══════════════════════════════════════════════════════════════════════════════════════════════
   Toasts, capas, menús
   ══════════════════════════════════════════════════════════════════════════════════════════════ */
function toast({ t, sub = '', tipo = 'ok', ms = 5000 }) {
  const cont = $('#toasts');
  while (cont.children.length > 3) cont.firstElementChild.remove();
  const el = document.createElement('div');
  el.className = 'toast ' + tipo;
  const icono = { ok: 'check', err: 'alert', info: 'info' }[tipo] || 'check';
  el.innerHTML = `<span class="ic">${ic(icono, 's16')}</span><div class="t">${t}${sub ? `<small>${sub}</small>` : ''}</div>` +
    `<button type="button" class="btn icono chico fantasma" aria-label="Cerrar aviso">${ic('x', 's14')}</button>`;
  const fuera = () => { if (!el.isConnected) return; el.classList.add('sale'); setTimeout(() => el.remove(), 200); };
  el.querySelector('button').addEventListener('click', fuera);
  cont.appendChild(el);
  setTimeout(fuera, ms);
}
let focoPrevio = null;
function abrirCapa(html) {
  if (!capas.innerHTML) focoPrevio = document.activeElement;
  capas.innerHTML = `<div class="velo-capa" data-accion="cerrar-capa"></div>${html}`;
  const panel = capas.children[1];
  const primero = panel.querySelector('[autofocus]') || panel.querySelector('input:not(:disabled), button:not(:disabled), a[href]');
  if (primero) setTimeout(() => primero.focus(), 30);
  return panel;
}
function cerrarCapa() {
  if (!capas.innerHTML) return;
  capas.innerHTML = '';
  if (focoPrevio && document.body.contains(focoPrevio)) focoPrevio.focus();
  focoPrevio = null;
}
let pop = null;
function abrirPop(ancla, html, ancho = 280) {
  cerrarPop();
  const r = ancla.getBoundingClientRect();
  pop = document.createElement('div');
  pop.className = 'menu-juegos';
  pop.setAttribute('role', 'menu');
  Object.assign(pop.style, { position: 'fixed', width: ancho + 'px', top: (r.bottom + 6) + 'px', right: 'auto',
    left: Math.max(8, Math.min(window.innerWidth - ancho - 8, r.right - ancho)) + 'px' });
  pop.innerHTML = html;
  document.body.appendChild(pop);
  ancla.setAttribute('aria-expanded', 'true');
  pop._ancla = ancla;
  const b = pop.querySelector('button, a'); if (b) b.focus();
}
function cerrarPop() { if (!pop) return; if (pop._ancla) pop._ancla.setAttribute('aria-expanded', 'false'); pop.remove(); pop = null; }
function confirmar({ titulo, txt, ok = 'Confirmar', icono = 'alert', peligro = true, extra = '', alAceptar, soloOk = false }) {
  const p = abrirCapa(`<div class="modal" role="alertdialog" aria-modal="true" aria-labelledby="mdTit">
    <div class="modal-cab"><span class="ic" ${peligro ? '' : 'style="background:rgba(81,216,229,.12);color:var(--cyan)"'}>${ic(icono, 's20')}</span><div><h2 id="mdTit">${titulo}</h2><p>${txt}</p></div></div>
    ${extra ? `<div class="modal-cuerpo">${extra}</div>` : ''}
    <div class="modal-pie">${soloOk ? '' : '<button type="button" class="btn" data-accion="cerrar-capa">Cancelar</button>'}<button type="button" class="btn ${peligro ? 'peligro lleno' : 'prim'}" id="mdOk">${ok}</button></div></div>`);
  $('#mdOk', p).addEventListener('click', () => { const v = $('#mdExtra', p); cerrarCapa(); alAceptar(v ? v.value : ''); });
}
function ilus() {
  return `<svg class="ilus" viewBox="0 0 120 90" aria-hidden="true"><rect x="18" y="40" width="70" height="18" rx="5" fill="var(--panel-2)" stroke="var(--line-2)"/><rect x="18" y="62" width="70" height="18" rx="5" fill="var(--panel-2)" stroke="var(--line-2)"/>
    <circle cx="28" cy="49" r="2.5" fill="var(--cyan)" opacity=".8"/><circle cx="28" cy="71" r="2.5" fill="var(--tx-4)"/><path d="M38 49h22M38 71h30" stroke="var(--line-2)" stroke-width="3" stroke-linecap="round"/>
    <circle cx="84" cy="27" r="17" fill="var(--bg)" stroke="var(--line)"/><circle cx="84" cy="27" r="9" stroke="var(--cyan)" stroke-width="2" fill="none"/><path d="m91 34 6 6" stroke="var(--cyan)" stroke-width="2.2" stroke-linecap="round"/></svg>`;
}
const vacio = (titulo, txt, acc = '') => `<div class="vacio">${ilus()}<b>${titulo}</b><p>${txt}</p>${acc}</div>`;

/* ══════════════════════════════════════════════════════════════════════════════════════════════
   Las tarjetas de juego (login: sólo para mirar · elegir: con lo que se sabe de cada servidor)
   ══════════════════════════════════════════════════════════════════════════════════════════════ */
function arte2027() {
  const r = rng(2027); let rects = '';
  for (let c = 0; c < 40; c++) {
    const h = Math.floor(2 + r() * 5 + 6 * Math.pow(Math.sin(c / 4.2), 2) * (0.6 + r() * 0.6));
    const col = c < 14 ? '#f32686' : c < 27 ? '#51d8e5' : '#6fdc9c';
    for (let k = 0; k < h; k++) rects += `<rect x="${c * 8 + 1}" y="${130 - k * 8}" width="6" height="6" rx="1" fill="${k === h - 1 ? '#e3bb67' : col}" opacity="${(0.18 + 0.62 * (k / h)).toFixed(2)}"/>`;
  }
  return `<svg class="fondo" viewBox="0 0 320 138" preserveAspectRatio="xMidYMax slice" style="width:100%;height:100%;display:block" aria-hidden="true"><defs><linearGradient id="g27" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#1b1229"/><stop offset="1" stop-color="#071318"/></linearGradient></defs><rect width="320" height="138" fill="url(#g27)"/>${rects}</svg>`;
}
/* sin arte en la carpeta del servidor: el color del juego (el arte de terceros no va al repo público) */
const arteColor = x => `<div style="width:100%;height:100%;background:radial-gradient(circle at 30% 30%,rgba(${okColor(x.color)},.55),transparent 60%),radial-gradient(circle at 75% 75%,rgba(${okColor(x.color)},.25),transparent 55%),#121623"></div>`;
const arteDe = x => okArte(x.arte) ? `<img src="${esc(x.arte)}" style="object-position:${okPos(x.pos)}" alt="" loading="lazy">` : x.id === 'r2beat-moderno' ? arte2027() : arteColor(x);
function nombreTarjeta(x) {
  if (okArte(x.logo)) return `<img class="gc-logo" src="${esc(x.logo)}" alt="${esc(x.nombre)}">`;
  const anio = /^(.*\S)\s+(\d{4})$/.exec(x.nombre || '');
  const sub = String(x.nombre_largo || '').split(' · ')[1];
  if (anio) return `<b class="gc-nom">${esc(anio[1])}<small>${esc(anio[2])}</small></b>`;
  return `<b class="gc-nom">${esc(x.nombre)}${sub ? `<small>${esc(sub)}</small>` : ''}</b>`;
}
function estadoSrv(s) {
  if (!s) return '<span class="estado tenue">sin datos</span>';
  return s.estado === 'en_linea' ? '<span class="estado"><span class="punto vivo"></span>En línea</span>' : '<span class="estado"><span class="punto caido"></span>Sin respuesta</span>';
}
function tarjetaJuego(x, modo, i) {
  let top = x.etiqueta ? `<span class="chip mayus gc-etq">${esc(x.etiqueta)}</span>` : '<span></span>';
  let extra = '';
  if (modo === 'elegir') {
    if (x.invitaciones) top += `<a class="chip oro gc-alertas" href="#/red" title="Invitaciones anticipadas por aprobar">${ic('mail', 's14')}${x.invitaciones} por aprobar</a>`;
    const live = (x.servidores || {}).live, lz = x.lanzamiento;
    const n = live && typeof live.jugando === 'number' ? live.jugando : null;
    if (n !== null) extra += `<div class="gc-dato"><b class="num">${n}</b><span>jugando ahora</span></div>`;
    if (x.tiene_servidor) {
      extra += `<div class="gc-srvs">${['live', 'test'].filter(e => x.pases && x.pases[e]).map(e => { const s = x.servidores[e];
        return `<span class="gc-srv"><span class="etq-env ${e}">${ENV_TXT[e]}</span>${estadoSrv(s)}${s && typeof s.jugando === 'number' ? `<span class="tenue num">· ${s.jugando}</span>` : ''}</span>`; }).join('')}</div>`;
      if (lz && !lz.libre) extra += `<div class="gc-srvs"><span class="gc-srv tenue" title="Abre el ${fechaEpoch(lz.desde)}">${ic('clock', 's14')}Abre en <span data-cuenta="${lz.desde * 1000}">--</span></span></div>`;
      extra += `<div class="gc-botones"><a class="btn prim gc-btn" href="#/j/${esc(x.id)}/live/resumen" aria-label="Entrar a ${esc(x.nombre)} en PROD, con jugadores reales">${ic('radio', 's16')}PROD</a>` +
        (x.pases && x.pases.test ? `<a class="btn gc-btn gc-test" href="#/j/${esc(x.id)}/test/resumen" aria-label="Entrar a ${esc(x.nombre)} en TEST, el servidor de prueba">${ic('flask', 's16')}TEST</a>` : `<span class="btn gc-btn gc-test" aria-disabled="true" title="Todavía no tiene servidor de prueba" style="opacity:.45">${ic('flask', 's16')}TEST</span>`) + '</div>';
    } else {
      extra += `<div class="gc-srvs"><span class="gc-srv tenue">${ic('info', 's14')}Se conecta cuando tenga servidor</span></div>`;
    }
  }
  return `<article class="gc ${modo} ${x.tiene_servidor ? '' : 'prox apagada'}" style="--g:${okColor(x.color)};animation-delay:${i * 70}ms" data-fx-id="${esc(x.id)}" ${modo === 'login' ? 'tabindex="-1"' : ''}>
    <div class="gc-arte">${arteDe(x)}</div><div class="gc-velo"></div>
    <div class="gc-top">${top}</div>
    <div class="gc-cuerpo">${nombreTarjeta(x)}<span class="gc-gen">${esc(x.genero)}</span><p class="gc-desc">${esc(x.desc)}</p>${extra}</div>
  </article>`;
}
function fondoFx(lista, inicial) {
  inicial = inicial || (lista[0] && lista[0].id);
  const capasFx = lista.map(x => `<div class="fx-capa ${x.id === inicial ? 'on' : ''}" data-fx="${esc(x.id)}" style="${okArte(x.arte) ? `background-image:url('${esc(x.arte)}');background-position:${okPos(x.pos)}` : `background:radial-gradient(circle at 30% 40%,rgb(${okColor(x.color)}),transparent 55%),radial-gradient(circle at 70% 60%,#51d8e5,transparent 55%),#1b1229`}"></div>`).join('');
  const r = rng(77); let est = '';
  for (let i = 0; i < 24; i++) {
    const s = (3 + r() * 8).toFixed(1), c = ['#f32686', '#51d8e5', '#e3bb67', '#ffffff'][i % 4];
    est += `<svg class="fx-est" style="left:${(r() * 100).toFixed(1)}%;top:${(r() * 100).toFixed(1)}%;width:${s * 2}px;height:${s * 2}px;animation-delay:-${(r() * 6).toFixed(1)}s;--o:${(.12 + r() * .28).toFixed(2)}" viewBox="-10 -10 20 20"><path d="M0-10C1-1 1-1 10 0C1 1 1 1 0 10C-1 1-1 1-10 0C-1-1-1-1 0-10Z" fill="${c}"/></svg>`;
  }
  return `<div class="fx" aria-hidden="true">${capasFx}<div class="fx-brillos"></div><div class="fx-rayas"><i></i><i></i><i></i></div>${est}<div class="fx-vineta"></div></div>`;
}
const setFx = id => $$('.fx-capa').forEach(c => c.classList.toggle('on', c.dataset.fx === id));
function carrusel(html, cls, etiqueta) {
  return `<div class="gc-carrusel ${cls}"><button type="button" class="gc-flecha izq" data-accion="carrusel-mover" data-dir="-1" aria-label="Ver las anteriores">${ic('left', 's16')}</button>
    <section class="gc-fila" aria-label="${etiqueta}"><div class="gc-pista"><div class="gc-grupo">${html}</div></div></section>
    <button type="button" class="gc-flecha der" data-accion="carrusel-mover" data-dir="1" aria-label="Ver las siguientes">${ic('right', 's16')}</button></div>`;
}
/* el carrusel infinito: dos copias del grupo, -50 %; quieto y centrado si todas entran; con «reducir movimiento», flechas */
function montarCarrusel(fila) {
  const caja = fila.closest('.gc-carrusel'), pista = fila.querySelector('.gc-pista'), grupo = fila.querySelector('.gc-grupo');
  $$('.gc-grupo.copia', pista).forEach(g => pista.removeChild(g));
  fila.classList.remove('anda', 'centrado', 'flechas'); caja.classList.remove('con-flechas');
  if (grupo.scrollWidth <= fila.clientWidth + 2) { fila.classList.add('centrado'); return; }
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) { fila.classList.add('flechas'); caja.classList.add('con-flechas'); return; }
  const copia = grupo.cloneNode(true);
  copia.classList.add('copia'); copia.setAttribute('aria-hidden', 'true'); copia.inert = true;
  pista.appendChild(copia);
  pista.style.setProperty('--dur', Math.round(grupo.children.length * 9) + 's');
  fila.classList.add('anda');
}
const montarCarruseles = () => $$('.gc-fila').forEach(montarCarrusel);
/* «Elegir juego»: todas en una fila mientras cada tarjeta mida al menos 175 px; si no, filas parejas */
function ajustarGrilla() {
  const g = $('.gc-grilla'); if (!g) return;
  const n = g.children.length, W = g.clientWidth, gap = parseFloat(getComputedStyle(g).columnGap) || 14;
  let filas = 1, cols = n;
  while (cols > 1 && (W - gap * (cols - 1)) / cols < 175) { filas++; cols = Math.ceil(n / filas); }
  g.style.setProperty('--cols', cols);
}

/* ══════════════════════════════════════════════════════════════════════════════════════════════
   Página 1 · ENTRAR
   ══════════════════════════════════════════════════════════════════════════════════════════════ */
function botonProv(p) {
  const on = S.configurado && S.proveedores[p];
  return `<button type="button" class="lg-prov ${p}" data-prov="${p}" ${on ? '' : 'disabled title="Todavía no está disponible"'}><span class="logo">${p === 'discord' ? SVG_DISCORD : SVG_GOOGLE}</span>Continuar con ${PROV[p]}<span class="fl">${on ? ic('arrow', 's16') : '<small class="tenue">pronto</small>'}</span></button>`;
}
function resultadoLogin(e) {
  if (!e) return '';
  const N = PROV[e.proveedor] || 'el proveedor';
  if (e.error === 'no_vinculada') return `<div class="lg-resultado" role="alert">
    <div class="cab">${ic('link', 's16')}<div><b>Esta cuenta de ${N} no está vinculada a ningún Eñeños-ID</b><span>${N} la reconoció, pero ningún Eñeños-ID tiene este ${N} vinculado.</span></div></div>
    ${e.nombre ? `<div class="lg-quien">${logoProv(e.proveedor, 18)}<span class="t"><b>${esc(e.nombre)}</b><span>cuenta de ${N}</span></span></div>` : ''}
    <div class="lg-como">Para vincularla:
      <ol><li><span>En el <b>launcher Eñeños</b>: su perfil → <code>Cuentas vinculadas</code> → Vincular ${N}.</span></li>
      <li><span>Vuelva aquí y toque «Continuar con ${N}» otra vez.</span></li></ol></div>
    <div class="acc"><button type="button" class="btn chico" data-accion="lg-otra">Probar con otra cuenta</button></div></div>`;
  if (e.error === 'sin_permisos') return `<div class="lg-resultado sin-permiso" role="alert">
    <div class="cab">${ic('lock', 's16')}<div><b>Su Eñeños-ID no tiene permisos en el Coordinador</b><span>La cuenta existe y está vinculada, pero nadie le dio un rol del equipo.</span></div></div>
    <div class="lg-quien">${ava(e.nombre || String(e.eid), 'redondo')}<span class="t"><b>${esc(e.nombre)}</b><span>Eñeños-ID ${esc(e.eid)} · vinculado con ${N}</span></span></div>
    <div class="lg-como">Si es del equipo:
      <ol><li><span>Pídale a un Admin que lo agregue en <b>Moderadores y permisos</b> con su Eñeños-ID <code>${esc(e.eid)}</code>.</span></li>
      <li><span>Cuando le asigne un juego, vuelva a entrar. No hace falta nada más.</span></li></ol></div>
    <div class="acc"><button type="button" class="btn chico" data-accion="lg-otra">Usar otra cuenta</button><button type="button" class="btn chico fantasma" data-accion="lg-copiar" data-txt="${esc(e.eid)}">${ic('copy', 's14')}Copiar mi Eñeños-ID</button></div></div>`;
  return `<div class="lg-resultado" role="alert"><div class="cab">${ic('alert', 's16')}<div><b>No se pudo entrar</b><span>${esc(e.texto || 'Vuelva a intentarlo.')}</span></div></div>
    <div class="acc"><button type="button" class="btn chico" data-accion="lg-otra">Volver a intentar</button></div></div>`;
}
function vistaLogin() {
  document.body.className = '';
  document.title = 'Coordinador Eñeños';
  raiz.innerHTML = `<div id="vLogin">${fondoFx(S.catalogo)}
    <div class="lg-bloque">
      <aside class="lg-col">
        <div class="lg-marca"><img src="assets/enenos-team.png" alt="Eñeños Team"><span class="coord">COORDINADOR</span></div>
        <div class="lg-form">
          <span class="rayas" aria-hidden="true"><i></i><i></i><i></i></span>
          <h1 style="margin-top:14px">Entre al Coordinador</h1>
          <p class="lg-sub">Con el Discord o el Google que vinculó a su Eñeños-ID.</p>
          <div class="lg-proveedores" id="lgProv">${botonProv('discord')}${botonProv('google')}</div>
          <div class="lg-esperando" id="lgEsp" aria-live="polite">${S.configurado ? '' : 'El ingreso todavía no está configurado en este servidor.'}</div>
          <div id="lgRes" aria-live="assertive">${resultadoLogin(S.errorLogin)}</div>
          <div class="lg-equipo">${ic('lock', 's14')}<span>Acceso sólo para el equipo de Eñeños. Cada ingreso queda registrado en la auditoría.</span></div>
        </div>
      </aside>
      ${S.catalogo.length ? carrusel(S.catalogo.map((x, i) => tarjetaJuego(x, 'login', i)).join(''), 'login', 'Los juegos de la red Eñeños') : ''}
    </div>
  </div>`;
  montarCarruseles();
}
async function entrarCon(prov) {
  const cont = $('#lgProv');
  if (!cont || cont.classList.contains('esperando')) return;
  const btn = $(`.lg-prov[data-prov="${prov}"]`);
  cont.classList.add('esperando'); btn.classList.add('activo');
  $$('.lg-prov').forEach(b => { b.disabled = true; });
  const fl = btn.querySelector('.fl'); if (fl) fl.outerHTML = '<span class="giro" aria-hidden="true"></span>';
  $('#lgEsp').textContent = `Lo llevamos a ${PROV[prov]}…`;
  $('#lgRes').innerHTML = '';
  S.errorLogin = null;
  const r = await api('oauth', { proveedor: prov });
  if (r.ok && r.d.url && /^https:\/\//.test(r.d.url)) { location.assign(r.d.url); return; }
  S.errorLogin = { error: 'fallo', texto: (r.d && r.d.error) || 'No se pudo empezar.' };
  vistaLogin();
}
async function canjearTicket(ticket) {
  const r = await api('canjear', { ticket });
  if (r.ok) { toast({ t: `Hola, ${esc(r.d.nombre)}`, sub: `Entró con ${PROV[r.d.via] || ''} · Eñeños-ID ${esc(r.d.uid)}` }); return true; }
  S.errorLogin = r.d || { error: 'fallo' };
  return false;
}

/* ══════════════════════════════════════════════════════════════════════════════════════════════
   La barra de arriba
   ══════════════════════════════════════════════════════════════════════════════════════════════ */
function rolTxt() {
  if (esAdmin()) return 'Admin · toda la red';
  if (S.sesion.lista_vieja) return 'Moderador · todos los juegos';
  const ns = (S.sesion.juegos || []).map(id => (S.catalogo.find(j => j.id === id) || { nombre: id }).nombre);
  return 'Moderador · ' + (ns.join(', ') || 'sin juegos');
}
function barraHub(activa) {
  const nav = (id, t) => `<a href="#/${id}" class="${activa === id ? 'on' : ''}" ${activa === id ? 'aria-current="page"' : ''}>${t}</a>`;
  return `<header class="barra">
    <a class="marca-chica" href="#/juegos" aria-label="Coordinador Eñeños, elegir juego"><img src="assets/enenos-team.png" alt=""><span class="coord">COORDINADOR</span></a>
    <nav class="barra-nav" aria-label="Secciones">${nav('juegos', 'Juegos')}${nav('red', 'La red')}<a href="#/novedades" class="pill-nov ${activa === 'novedades' ? 'on' : ''}" ${activa === 'novedades' ? 'aria-current="page"' : ''}>${ic('mega', 's14')}Novedades${novSucio() ? '<span class="pt" title="Hay cambios sin publicar"></span>' : ''}</a></nav>
    <span class="esp"></span>
    <button type="button" class="yo" data-accion="yo" aria-haspopup="true" aria-expanded="false">${ava(S.sesion.nombre, 'm')}<span class="t"><b>${esc(S.sesion.nombre)}</b><span>${esAdmin() ? 'Admin' : 'Moderador'}</span></span>${ic('down', 's14 tenue')}</button>
  </header>`;
}
const etqJuego = jid => { const j = S.catalogo.find(x => x.id === jid); return j ? `<span class="etq-juego" style="--g:${okColor(j.color)}">${esc(j.nombre)}</span>` : ''; };

/* ══════════════════════════════════════════════════════════════════════════════════════════════
   Página 2 · ELEGIR JUEGO
   ══════════════════════════════════════════════════════════════════════════════════════════════ */
async function vistaJuegos(silencioso) {
  document.body.classList.remove('test', 'menu-abierto');
  document.title = 'Elegir juego · Coordinador Eñeños';
  const r = await api('juegos');
  if (!r.ok) { if (r.status !== 401) toast({ t: 'No se pudieron leer los juegos', sub: errTxt(r), tipo: 'err' }); return; }
  if (S.ruta !== '#/juegos') return;
  const vis = S.juegos = r.d.juegos || [];
  const h = new Date().getHours(), sal = h < 12 ? 'Buenos días' : h < 20 ? 'Buenas tardes' : 'Buenas noches';
  const nums = vis.map(j => j.servidores && j.servidores.live && typeof j.servidores.live.jugando === 'number' ? j.servidores.live.jugando : null).filter(n => n !== null);
  const invs = vis.reduce((a, j) => a + (j.invitaciones || 0), 0);
  const y = window.scrollY;
  raiz.innerHTML = barraHub('juegos') + fondoFx(vis.length ? vis : S.catalogo) + `<main class="pag-elegir" id="contenido">
    <header class="el-cab">
      <span class="rayas" aria-hidden="true"><i></i><i></i><i></i></span>
      <h1>${sal}, ${esc(S.sesion.nombre)}</h1>
      <p><span class="rol ${esAdmin() ? '' : 'mod'}">${ic(esAdmin() ? 'crown' : 'shieldok', 's14')}${esc(rolTxt())}</span><span>Elija un juego: <b style="color:var(--tx)">PROD</b> es el servidor real y <b style="color:var(--amber)">TEST</b>, el de prueba.</span></p>
    </header>
    ${vis.length ? `<section class="gc-grilla" style="--n:${vis.length}" aria-label="Sus juegos">${vis.map((j, i) => tarjetaJuego(j, 'elegir', i)).join('')}</section>`
      : `<section class="caja" style="max-width:520px;margin:0 auto">${vacio('Todavía no tiene juegos asignados', 'Cuando un Admin le asigne un juego en «Moderadores y permisos», aparece aquí.')}</section>`}
    <footer class="el-pie">
      ${nums.length ? `<span><span class="punto vivo"></span> <b class="num">${nums.reduce((a, b) => a + b, 0)}</b> jugando ahora${nums.length < vis.filter(j => j.tiene_servidor).length ? ' <span class="tenue">(de los juegos que lo informan)</span>' : ''}</span>` : ''}
      <span>${ic('mail', 's14')} <b class="num">${invs}</b> ${invs === 1 ? 'invitación' : 'invitaciones'} por aprobar</span>
      <a class="btn chico" href="#/red">${ic('globe', 's14')}La red: personas, invitaciones${esAdmin() ? ', equipo' : ''} y auditoría ${ic('arrow', 's14')}</a>
    </footer>
  </main>`;
  if (silencioso) window.scrollTo(0, y);
  tic();
  ajustarGrilla();
}

/* ══════════════════════════════════════════════════════════════════════════════════════════════
   Página 3 · LA RED
   ══════════════════════════════════════════════════════════════════════════════════════════════ */
const ACC_TXT = { aprobar: ['aprobó a', 'check', 'verde'], quitar: ['le quitó la aprobación a', 'x', ''], banear: ['baneó a', 'ban', 'rojo'],
  desbanear: ['desbaneó a', 'check', 'verde'], 'rechazar invitación': ['rechazó la invitación de', 'x', ''],
  'entrar al Coordinador': ['entró al Coordinador', 'logout', 'verde'], 'entrar al panel': ['entró al panel chico', 'logout', 'verde'],
  'equipo: agregar moderador': ['sumó al equipo a', 'shieldok', 'rosa'], 'equipo: juegos del moderador': ['cambió los juegos de', 'shieldok', 'rosa'],
  'equipo: quitar moderador': ['sacó del equipo a', 'shieldok', 'rosa'], 'equipo: permisos del moderador': ['cambió los permisos de', 'shieldok', 'rosa'],
  'equipo: hacer admin': ['hizo admin a', 'crown', 'oro'], 'equipo: quitar admin': ['le quitó el admin a', 'crown', ''],
  'restablecer-clave': ['le cambió la contraseña a', 'lock', 'rojo'],
  'gestión · aviso': ['mandó un aviso', 'mega', 'cian'], 'gestión · echar': ['echó del juego a un jugador', 'logout', 'rojo'], 'gestión · mute': ['cambió el chat de un jugador', 'micoff', 'oro'],
  'gestión · rcoin': ['movió Rcoin', 'coins', 'oro'], 'gestión · exp': ['movió EXP', 'sparkle', 'oro'],
  'gestión · item/dar': ['dio un ítem', 'gift', 'rosa'], 'gestión · item/quitar': ['quitó un ítem', 'gift', ''],
  'gestión · apodo': ['cambió el apodo de un jugador', 'user', 'cian'], 'gestión · gorila': ['cambió las monedas gorila de un jugador', 'coins', 'oro'],
  'gestión · licencia': ['cambió la licencia', 'star', 'oro'], 'gestión · cupones': ['generó cupones', 'ticket', 'rosa'],
  'gestión · moneda': ['cambió las monedas de un jugador', 'coins', 'oro'],
  'torneos · crear': ['creó un torneo', 'trophy', 'oro'], 'torneos · editar': ['editó un torneo', 'trophy', ''], 'torneos · estado': ['cambió el estado de un torneo', 'trophy', 'rosa'],
  'torneos · fijar_hora': ['fijó la hora de un torneo', 'clock', 'cian'], 'torneos · resultado': ['cargó un resultado', 'sword', 'oro'], 'torneos · reiniciar': ['reinició un cruce', 'refresh', ''],
  'torneos · cancion': ['eligió la canción de un cruce', 'music', 'cian'], 'torneos · jugando': ['marcó un cruce en juego', 'play', 'rosa'], 'torneos · tercero': ['marcó el tercer puesto', 'trophy', 'oro'],
  'torneos · quitar': ['quitó a un inscrito', 'x', ''],
  'antitrampa · falta': ['detectó una falta de', 'alert', 'oro'], 'antitrampa · baneo': ['baneó por antitrampa a', 'ban', 'rojo'] };
/* ★ fase C: «usuario/101/rcoin» -> «personaje #101 · rcoin» */
const detGestion = d => esc(String(d || '').replace(/^usuario\/(\d+)\/?/, 'personaje #$1 · ').replace(/ · $/, ''));
function tlItem(a) {
  const [txt, icono, c] = ACC_TXT[a.accion] || [esc(a.accion), 'history', 'cian'];
  const quien = a.persona ? ` <b>${a.uid ? `<a href="#/persona/${esc(a.uid)}">${esc(a.persona)}</a>` : esc(a.persona)}</b>${a.usuario ? ` <span class="tenue">(${esc(a.usuario)})</span>` : ''}` : '';
  const det = a.detalle && a.detalle !== a.accion.replace(/^gestión · /, '') ? (/^gestión/.test(a.accion) ? ` · <span class="tenue">${detGestion(a.detalle)}</span>` : ` · <span class="tenue">«${esc(a.detalle)}»</span>`) : '';
  const env = a.pase && a.juego ? (/-prueba$/.test(a.pase) ? '<span class="etq-env test">TEST</span>' : '') : '';
  return `<li><span class="ic ${c}">${ic(icono, 's14')}</span><div class="txt"><b>${esc(a.quien)}</b> ${txt}${quien}${det}<div class="meta">${a.juego ? etqJuego(a.juego) : '<span class="etq-juego" style="--g:81,216,229">Red</span>'}${env}</div></div><span class="cuando">${fechaTxt(a.cuando)}</span></li>`;
}
function vistaRed() {
  document.body.classList.remove('test', 'menu-abierto');
  document.title = 'La red · Coordinador Eñeños';
  raiz.innerHTML = barraHub('red') + `<main class="hub" id="contenido">
    <section class="red-cab" aria-label="La red ahora">
      <h1>La red</h1>
      <span class="rol ${esAdmin() ? '' : 'mod'}">${ic(esAdmin() ? 'crown' : 'shieldok', 's14')}${esc(rolTxt())}</span>
      <span class="dato">${ic('mail', 's14')}<b id="kpiInv">…</b> invitaciones</span>
    </section>
    <section class="red">
      <div style="display:flex;flex-direction:column;gap:16px;min-width:0">
        <section class="caja" id="cajaCuentas" aria-labelledby="tCuentas">
          <div class="caja-cab"><h3 id="tCuentas">${ic('globe', 's16')}Personas</h3><span class="sub">un Eñeños-ID, sus vínculos y sus permisos</span></div>
          <div class="caja-cuerpo"><label class="campo">${ic('search', 's16')}<span class="sr">Buscar persona</span><input id="qCuenta" placeholder="${esAdmin() ? 'Eñeños-ID, Ñ2-ID (apodo) o usuario…' : 'Eñeños-ID, Ñ2-ID (apodo) o usuario exacto…'}" autocomplete="off" spellcheck="false"></label></div>
          <ul class="lista" id="resCuentas"><li style="justify-content:center;padding:18px 16px;color:var(--tx-3);font-size:13px">Escriba para buscar.</li></ul>
        </section>
        <section class="caja" aria-labelledby="tBan">
          <div class="caja-cab"><h3 id="tBan">${ic('ban', 's16')}Baneos vigentes <span class="n rosa" id="nBan">…</span></h3><span class="sub">cuánto falta para que venza cada uno</span></div>
          <ul class="lista" id="listaBan"><li><div class="t tenue">Cargando…</div></li></ul>
        </section>
        <section class="caja" aria-labelledby="tAud">
          <div class="caja-cab"><h3 id="tAud">${ic('history', 's16')}Auditoría ${esAdmin() ? 'de la red' : ''}</h3><span class="sub">${esAdmin() ? 'todo lo que hizo el equipo' : 'los movimientos en sus juegos'}</span></div>
          <div class="chips aud-tipos" role="group" aria-label="Qué mostrar">${AUD_TIPOS.map(([k, t]) => `<button type="button" class="chipb" data-accion="aud-tipo" data-k="${k}" aria-pressed="${k === (S.audTipo || 'acciones')}">${t}</button>`).join('')}</div>
          <ul class="tl" id="tlRed"><li><div class="txt tenue">Cargando…</div></li></ul>
        </section>
      </div>
      <div style="display:flex;flex-direction:column;gap:16px;min-width:0">
        <section class="caja" id="cajaLanz" aria-label="Lanzamientos e invitaciones">
          <div class="pest" role="tablist">
            <button type="button" role="tab" data-tab="inv" aria-selected="${S.tabRed !== 'lanz'}">${ic('mail', 's14')}Invitaciones <span class="n rosa" id="nInv">…</span></button>
            <button type="button" role="tab" data-tab="lanz" aria-selected="${S.tabRed === 'lanz'}">${ic('rocket', 's14')}Lanzamientos <span class="n" id="nLanz">…</span></button>
          </div>
          <div id="panInv" ${S.tabRed === 'lanz' ? 'hidden' : ''}></div>
          <div id="panLanz" ${S.tabRed === 'lanz' ? '' : 'hidden'}></div>
        </section>
        ${esAdmin() ? `<section class="caja" aria-labelledby="tMods">
          <div class="caja-cab"><h3 id="tMods">${ic('shieldok', 's16')}Moderadores y permisos</h3><span class="sub" id="subMods"></span>
            <div class="der"><button type="button" class="btn chico" data-accion="agregar-mod">${ic('plus', 's14')}Agregar</button></div></div>
          <ul class="lista" id="listaMods"></ul>
          <div class="tenue" style="padding:10px 16px 14px;border-top:1px solid var(--line);font-size:12px">Toque un juego para asignarlo o quitarlo. Cada moderador ve sólo sus juegos, y ahí puede aprobar, quitar y banear por juego. En «Permisos», lo que además puede hacer dentro de cada juego (dar Rcoin, EXP, ítems, monedas…) y cuánto.</div>
        </section>` : `<section class="caja"><div class="caja-cab"><h3>${ic('shieldok', 's16')}Sus permisos</h3></div>
          <div class="caja-cuerpo" style="font-size:13px;color:var(--tx-2);display:flex;flex-direction:column;gap:8px">${tusPermisos()}</div></section>`}
      </div>
    </section>
  </main>`;
  pintarInvitaciones(); pintarLanzamientos(); pintarAuditoria(); pintarBaneos();
  if (esAdmin()) { pintarMods(); cargarPermisos(); } else pintarMisPermisos();
}
function tusPermisos() {
  const ns = (S.sesion.juegos || []).map(id => (S.catalogo.find(j => j.id === id) || { nombre: id }).nombre).join(', ');
  if (S.sesion.lista_vieja) return `<span>${ic('check', 's14')} Buscar personas y aprobar o quitar el acceso en todos los juegos</span>
    <span class="tenue">${ic('lock', 's14')} Banear, y las cuentas del equipo: sólo Admin</span>`;
  return `<span>${ic('check', 's14')} Ver y buscar personas en ${esc(ns) || '—'}</span>
    <span>${ic('check', 's14')} Aprobar, quitar, banear y desbanear por juego en ${esc(ns) || '—'}</span>
    <span>${ic('check', 's14')} Decidir las invitaciones anticipadas de sus juegos</span>
    <span id="misPermisosG" style="display:contents"></span>
    <span class="tenue">${ic('lock', 's14')} Las cuentas del equipo y la red entera: sólo Admin</span>`;
}
let reqBuscar = 0;
async function pintarCuentas(q) {
  const ul = $('#resCuentas'); if (!ul) return;
  q = q.trim();
  if (!q) { ul.innerHTML = '<li style="justify-content:center;padding:18px 16px;color:var(--tx-3);font-size:13px">Escriba para buscar.</li>'; return; }
  const n = ++reqBuscar;
  const r = await api('personas?q=' + encodeURIComponent(q));
  if (n !== reqBuscar || !$('#resCuentas')) return;
  if (!r.ok) { ul.innerHTML = `<li style="justify-content:center;padding:18px 16px;color:var(--tx-3);font-size:13px">${errTxt(r)}</li>`; return; }
  const ps = r.d.personas || [];
  ul.innerHTML = ps.length ? ps.map(p => `<li class="click" tabindex="0" role="link" data-ir="#/persona/${esc(p.uid)}">
      ${ava(p.nombre, 'redondo')}
      <div class="t"><b>${esc(p.nombre)} ${p.estado !== 'activa' ? `<span class="chip rojo" style="height:18px;font-size:10px;margin-left:4px">${p.estado === 'baneada' ? 'SUSPENDIDA' : esc(p.estado.toUpperCase())}</span>` : ''}${p.rol ? `<span class="chip" style="height:18px;font-size:10px;margin-left:4px">${p.rol === 'admin' ? 'ADMIN' : 'MODERADOR'}</span>` : ''}</b>
        <span>Eñeños-ID ${esc(p.uid)}${p.usuario ? ` · usuario ${esc(p.usuario)}` : ''}</span></div>
      <span class="mini-juegos">${(p.vias || []).map(v => `<span class="mj on" title="${PROV[v] || esc(v)} vinculado">${logoProv(v, 14)}</span>`).join('')}</span>
    </li>`).join('') : `<li style="justify-content:center;padding:22px 16px;color:var(--tx-3);font-size:13px">Ninguna persona coincide con «${esc(q)}».</li>`;
}
async function pintarInvitaciones() {
  const pan = $('#panInv'); if (!pan) return;
  const r = await api('invitaciones');
  if (!$('#panInv')) return;
  if (!r.ok) { pan.innerHTML = `<div class="caja-cuerpo tenue">${errTxt(r)}</div>`; return; }
  const invs = r.d.invitaciones || [];
  $('#nInv').textContent = invs.length; $('#kpiInv').textContent = invs.length;
  pan.innerHTML = invs.length ? `<ul class="lista">${invs.map(v => `<li data-inv="${esc(v.id)}">${ava(v.nombre, 'redondo')}
      <div class="t"><b><a href="#/persona/${esc(v.uid)}">${esc(v.nombre)}</a> <span class="tenue" style="font-weight:500">Eñeños-ID ${esc(v.uid)}${v.usuario ? ` · ${esc(v.usuario)}` : ''}</span></b><span style="margin-top:3px">${etqJuego(v.juego)} <span class="chip mayus" style="height:18px;font-size:10px">${esc(v.etiqueta)}</span> <span class="muy-tenue">· ${haceSeg(v.creada)}</span></span></div>
      ${v.puede === false ? `<span class="tenue" style="font-size:12px" title="Lo asigna un ADMIN en los permisos del juego">${ic('lock', 's14')} Sin permiso para decidir</span>` : `<button type="button" class="btn chico" data-accion="inv-decidir" data-dec="aprobar" data-id="${esc(v.id)}" aria-label="Aprobar a ${esc(v.nombre)}">${ic('check', 's14')}<span>Aprobar</span></button>
      <button type="button" class="btn icono chico fantasma" data-accion="inv-decidir" data-dec="rechazar" data-id="${esc(v.id)}" aria-label="Rechazar a ${esc(v.nombre)}" title="Rechazar">${ic('x', 's14')}</button>`}</li>`).join('')}</ul>`
    : vacio('Nada por aprobar', 'Las solicitudes llegan desde el botón «Solicitar invitación anticipada» del launcher.');
}
async function pintarLanzamientos() {
  const pan = $('#panLanz'); if (!pan) return;
  const r = await api('lanzamientos');
  if (!$('#panLanz')) return;
  if (!r.ok) { pan.innerHTML = `<div class="caja-cuerpo tenue">${errTxt(r)}</div>`; return; }
  const ls = r.d.lanzamientos || [];
  $('#nLanz').textContent = ls.length;
  pan.innerHTML = ls.length ? ls.map(l => `<div class="lanz">
      <span class="ic">${okArte(l.arte) ? `<img src="${esc(l.arte)}" style="object-position:${okPos(l.pos)}" alt="">` : l.juego === 'r2beat-moderno' ? arte2027() : arteColor(l)}</span>
      <div style="min-width:0"><b style="font-weight:600">${esc(l.nombre)}</b> <span class="chip mayus" style="margin-left:4px;--g:0">${esc(l.etiqueta)}</span>
        <div class="tenue" style="font-size:12.5px;margin-top:3px">${l.libre ? 'Abierto desde el' : 'Abre el'} ${fechaEpoch(l.desde)} (su hora)${l.pendientes ? ` · ${l.pendientes} por aprobar` : ''}</div></div>
      <div class="reloj">${l.libre ? `<span style="color:var(--green)">Abierto</span>` : `<span data-cuenta="${l.desde * 1000}">--</span><small>para abrir</small>`}</div></div>`).join('')
    + `<div class="tenue" style="padding:10px 16px 14px;border-top:1px solid var(--line);font-size:12px">${ic('info', 's14')} Antes de la fecha sólo entran el equipo y los aprobados. La fecha la cambia un Admin en la página de cada juego, en «Lanzamiento».</div>`
    : vacio('Sin lanzamientos', 'Ningún juego suyo tiene una fecha de apertura programada.');
  tic();
}
// ★ 06-dic (Eñeños: «que la red muestre acciones como echar, cambio de contraseña, dar ítem, EXP, licencia o Rcoin»): las
//   entradas al Coordinador tapaban todo. Arranca en «Acciones» (lo que se le hizo a alguien); el servidor filtra.
const AUD_TIPOS = [['acciones', 'Acciones'], ['equipo', 'Equipo'], ['entradas', 'Entradas'], ['todo', 'Todo']];
async function pintarAuditoria() {
  const ul = $('#tlRed'); if (!ul) return;
  const r = await api('auditoria?tipo=' + encodeURIComponent(S.audTipo || 'acciones'));
  if (!$('#tlRed')) return;
  if (!r.ok) { ul.innerHTML = `<li><div class="txt tenue">${errTxt(r)}</div></li>`; return; }
  const as = (r.d.auditoria || []).slice(0, 25);
  ul.innerHTML = as.length ? as.map(tlItem).join('') : `<li><div class="txt tenue">Todavía nada.</div></li>`;
}
async function pintarMods(datos) {
  const ul = $('#listaMods'); if (!ul) return;
  let d = datos;
  if (!d) { const r = await api('equipo'); if (!r.ok) { ul.innerHTML = `<li class="tenue">${errTxt(r)}</li>`; return; } d = r.d; }
  S.equipo = d;
  if (!$('#listaMods')) return;
  $('#subMods').textContent = `${d.admins.length + d.moderadores.length} personas · ${d.juegos.length} juegos`;
  const fila = (m, i) => {
    const admin = m.rol === 'admin', vieja = !admin && m.juegos === null;
    const tiene = jid => admin || vieja || (m.juegos || []).includes(jid);
    return `<li>${ava(m.nombre, 'redondo')}
      <div class="t"><b><a href="#/persona/${esc(m.uid)}">${esc(m.nombre)}</a>${m.yo ? ' <span class="tenue" style="font-weight:500">(usted)</span>' : ''}</b>${resumenPermisos(m)}<span>${admin ? (m.dueno ? '<b class="rol-dueno">Dueño</b>' : 'Admin') : 'Moderador'} · Eñeños-ID ${esc(m.uid)}${m.usuario ? ` · ${esc(m.usuario)}` : ''}${m.vias.length ? '' : ' · <span style="color:var(--gold)">sin Discord ni Google: no puede entrar</span>'}${vieja ? ' · <span class="tenue">formato viejo: todos los juegos, sin banear</span>' : ''}</span></div>
      <span class="mini-juegos" role="group" aria-label="Juegos de ${esc(m.nombre)}">${d.juegos.map(j => `<button type="button" class="mj ${tiene(j.id) ? 'on' : ''}" style="--g:${okColor(j.color)}" data-accion="mod-juego" data-i="${i}" data-j="${esc(j.id)}" aria-pressed="${tiene(j.id)}" ${admin ? 'disabled title="Un Admin ve todos los juegos"' : ''}><span class="p"></span>${esc(j.nombre)}</button>`).join('')}
      ${admin || vieja || !S.permisos ? '' : `<button type="button" class="btn chico" data-accion="mod-permisos" data-i="${i}" ${(m.juegos || []).some(j => S.permisos.gestionables.includes(j)) || ((S.permisos.asignables_red || []).length && (m.juegos || []).length) ? '' : 'disabled title="Ninguno de sus juegos tiene gestión todavía"'}>${ic('shieldok', 's14')}Permisos</button>`}
      ${d.soy_dueno && !admin ? `<button type="button" class="btn chico" data-accion="hacer-admin" data-i="${i}" title="Admin: todo lo de un admin, menos dar o quitar admins y tocar al dueño">${ic('crown', 's14')}Hacer admin</button>` : ''}
      ${d.soy_dueno && admin && !m.dueno ? `<button type="button" class="btn chico fantasma" data-accion="quitar-admin" data-i="${i}">${ic('x', 's14')}Quitar admin</button>` : ''}
      ${admin ? '' : `<button type="button" class="btn icono chico fantasma" data-accion="quitar-mod" data-i="${i}" aria-label="Sacar a ${esc(m.nombre)} del equipo" title="Sacar del equipo">${ic('x', 's14')}</button>`}</span></li>`;
  };
  const todos = [...d.admins, ...d.moderadores];
  S.equipoLista = todos;
  ul.innerHTML = todos.map(fila).join('') || `<li class="tenue">Sin nadie todavía.</li>`;
}
async function cambiarJuegosMod(i, jid) {
  const m = S.equipoLista[i]; if (!m || m.rol === 'admin') return;
  const ids = S.equipo.juegos.map(j => j.id);
  const actual = m.juegos === null ? ids : m.juegos;
  const nuevo = actual.includes(jid) ? actual.filter(x => x !== jid) : [...actual, jid];
  const hacer = async () => {
    const r = await api('equipo', { accion: 'juegos', uid: m.uid, juegos: nuevo });
    if (!r.ok) { toast({ t: 'No se pudo cambiar', sub: errTxt(r), tipo: 'err' }); return; }
    pintarMods(r.d);
    const j = S.equipo.juegos.find(x => x.id === jid);
    toast({ t: nuevo.includes(jid) ? `${esc(m.nombre)} ahora modera ${esc(j.nombre)}` : `${esc(m.nombre)} ya no modera ${esc(j.nombre)}`, sub: 'Vale desde su próximo pedido. Quedó en la auditoría.' });
  };
  if (m.juegos === null) confirmar({ titulo: `¿Asignarle juegos a ${esc(m.nombre)}?`, icono: 'shieldok', peligro: false, ok: 'Asignar',
    txt: 'Hoy está en el formato viejo (todos los juegos, sólo aprobar y quitar). Con juegos asignados ve <b>sólo esos juegos</b> y ahí también puede <b>banear y desbanear</b> por juego.', alAceptar: hacer });
  else hacer();
}

/* ══════════════════════════════════════════════════════════════════════════════════════════════
   La PERSONA (#/persona/<uid>)
   ══════════════════════════════════════════════════════════════════════════════════════════════ */
const ESTADO_CTA = { activa: ['verde', 'check', 'Activa'], baneada: ['rojo', 'ban', 'Suspendida en toda la red'], fusionada: ['', 'link', 'Unida a otra cuenta'] };
async function vistaPersona(uid) {
  document.body.classList.remove('test', 'menu-abierto');
  const r = await api('persona/' + encodeURIComponent(uid));
  if (!r.ok) { if (r.status !== 401) { toast({ t: 'No se puede abrir esa persona', sub: errTxt(r), tipo: 'err' }); go('#/red', true); } return; }
  if (S.ruta !== '#/persona/' + uid) return;
  pintarPersona(r.d.persona);
}
function pintarPersona(p) {
  document.title = `${p.nombre} · Coordinador Eñeños`;
  const [cc, ci, ct] = ESTADO_CTA[p.estado] || ['', 'info', p.estado];
  const fila = (j, x) => {
    const botones = [];
    const puede = a => p.acciones.includes(a);
    if (puede('aprobar') && !x.aprobada) botones.push(`<button type="button" class="btn chico" data-accion="persona-accion" data-acc="aprobar" data-pase="${esc(x.pase)}">${ic('check', 's14')}Aprobar</button>`);
    if (puede('quitar') && x.aprobada) botones.push(`<button type="button" class="btn chico fantasma" data-accion="persona-accion" data-acc="quitar" data-pase="${esc(x.pase)}">${ic('x', 's14')}Quitar aprobación</button>`);
    if (puede('banear') && !x.baneada) botones.push(`<button type="button" class="btn chico fantasma" data-accion="persona-accion" data-acc="banear" data-pase="${esc(x.pase)}">${ic('ban', 's14')}Banear</button>`);
    if (puede('desbanear') && x.baneada) botones.push(`<button type="button" class="btn chico" data-accion="persona-accion" data-acc="desbanear" data-pase="${esc(x.pase)}">${ic('check', 's14')}Desbanear</button>`);
    const atFaltas = Number(x.antitrampa_faltas) > 0 ? ` · <span class="tenue">Antitrampa: ${esc(x.antitrampa_faltas)} ${Number(x.antitrampa_faltas) === 1 ? 'falta' : 'faltas'}</span>` : '';
    return `<li><span class="etq-env ${x.entorno === 'test' ? 'test' : 'live'}">${x.entorno === 'extra' ? 'OTRO' : ENV_TXT[x.entorno]}</span>
      <div class="t"><b>${esc(x.nombre)}</b><span>${x.permitido ? '<span style="color:var(--green)">Puede entrar</span>' : '<span style="color:var(--red)">No puede entrar</span>'}${x.abierto ? (!x.permitido && !x.baneada ? ' · todavía no abrió (lanzamiento): sólo el equipo y las aprobadas' : ' · para toda cuenta activa') : ' · sólo aprobadas'}${x.aprobada ? ' · aprobada' : ''}${x.baneada ? ` · <b style="color:var(--red)">baneada</b> <span style="color:var(--gold)">(${venceTxt(x.restante_seg)})</span>${x.motivo ? ` «${esc(x.motivo)}»` : ''}` : ''}${atFaltas}</span></div>
      <span style="display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end">${botones.join('')}</span></li>`;
  };
  raiz.innerHTML = barraHub('red') + `<main class="hub" id="contenido">
    <a class="volver" href="#/red" style="margin-bottom:12px;display:inline-flex">${ic('left', 's14')}La red</a>
    <section class="ficha-cab persona-cab"><div class="dentro">
      ${ava(p.nombre, 'g redondo')}
      <div style="min-width:0;flex:1">
        <div class="tenue" style="font:800 10.5px var(--sans);letter-spacing:1.5px;color:var(--cyan)">PERSONA · EÑEÑOS-ID ${esc(p.uid)}</div>
        <h1 style="margin-top:4px">${esc(p.nombre)} <span class="chip ${cc}">${ic(ci, 's14')}${esc(ct)}</span>${p.rol ? ` <span class="chip">${p.rol === 'admin' ? 'ADMIN' : 'MODERADOR'}</span>` : ''}</h1>
        <div class="ids"><span>Eñeños-ID <b>${esc(p.uid)}</b></span>${p.usuario ? `<span>usuario <b>${esc(p.usuario)}</b></span>` : ''}${p.creada ? `<span>alta <b>${fechaTxt(p.creada)}</b></span>` : ''}${p.visto ? `<span>visto ${haceSeg(p.visto)}</span>` : ''}</div>
        <div class="persona-vinc" style="display:flex;gap:6px;flex-wrap:wrap;margin-top:10px">${p.vinculos.length ? p.vinculos.map(v => `<span class="chip" style="height:26px;padding:0 10px">${logoProv(v.proveedor)}${PROV[v.proveedor] || esc(v.proveedor)} vinculado${v.nombre ? ` · ${esc(v.nombre)}` : ''}</span>`).join('') : '<span class="tenue" style="font-size:13px">Sin Discord ni Google vinculado.</span>'}</div>
      </div>
      ${p.puede_clave ? `<div style="align-self:flex-start"><button type="button" class="btn chico fantasma" data-accion="persona-clave">${ic('lock', 's14')}Restablecer contraseña</button></div>` : ''}
    </div></section>
    <div class="titulo-sec"><h2>Permisos por juego</h2><span class="tenue">${p.acciones.length === 4 ? 'Aprobar, quitar, banear y desbanear, por servidor.' : 'Aprobar y quitar, por servidor.'}</span>${p.acciones.includes('banear') && p.juegos.some(j => j.pases.length) ? `<button type="button" class="btn chico" data-accion="banear-varios" style="margin-left:auto">${ic('ban', 's14')}Banear en varios juegos…</button>` : ''}</div>
    ${p.juegos.length ? p.juegos.map(j => `<section class="caja" style="margin-bottom:14px"><div class="caja-cab"><h3>${etqJuego(j.id)} ${esc(j.nombre)}</h3>${j.invitacion ? `<span class="sub">invitación anticipada: ${esc(j.invitacion)}</span>` : ''}</div>
      ${j.pases.length ? `<ul class="lista">${j.pases.map(x => fila(j, x)).join('')}</ul>` : '<div class="caja-cuerpo tenue" style="font-size:13px">Todavía no tiene servidor con pase.</div>'}</section>`).join('')
      : `<section class="caja">${vacio('Sin juegos para mostrar', 'No tiene juegos asignados en el Coordinador.')}</section>`}
    <section id="perPjs" class="g-per-pjs" aria-live="polite"></section>
  </main>`;
  S.persona = p;
  personajesDePersona(p);
}
/* ★ 20-nov (Eñeños: «cambiar la contraseña de un jugador»): ADMIN. El server genera una provisoria al azar y cierra sus
   sesiones; se muestra UNA vez para pasársela al jugador, que la cambia después en el launcher. Nadie la escribe. */
function restablecerClave() {
  const p = S.persona; if (!p) return;
  confirmar({
    titulo: `¿Restablecer la contraseña de ${esc(p.nombre)}?`, ok: 'Restablecer', icono: 'lock',
    txt: `Se genera una contraseña provisoria al azar${p.usuario ? ` para el usuario <b>${esc(p.usuario)}</b>` : ''} y se cierra su sesión en el launcher. La contraseña de ahora deja de funcionar.`,
    alAceptar: async () => {
      const r = await api('restablecer-clave', { uid: p.uid });
      if (!r.ok) { toast({ t: 'No se pudo', sub: errTxt(r), tipo: 'err' }); return; }
      confirmar({
        titulo: 'Contraseña provisoria', ok: 'Listo', icono: 'lock', peligro: false, soloOk: true,
        txt: `Pásele estos datos al jugador. <b>Se muestran una sola vez</b>: al cerrar esta ventana ya no se pueden volver a ver.`,
        extra: `<div class="clave-prov" style="display:grid;gap:8px;margin-top:12px">
          <div>Usuario: <code style="font-size:15px">${esc(r.d.usuario)}</code></div>
          <div style="display:flex;gap:8px;align-items:center">Contraseña: <code style="font-size:18px;letter-spacing:1px">${esc(r.d.clave)}</code>
            <button type="button" class="btn chico" data-accion="lg-copiar" data-txt="${esc(r.d.clave)}">${ic('copy', 's14')}Copiar</button></div>
          <div class="tenue" style="font-size:12.5px">Que entre con ella y la cambie en el launcher. Quedó en la auditoría (sin la contraseña).</div></div>`,
        alAceptar: () => {},
      });
    },
  });
}
function accionPersona(acc, pase) {
  const p = S.persona; if (!p) return;
  const x = p.juegos.flatMap(j => j.pases).find(y => y.pase === pase); if (!x) return;
  const hacer = async motivo => {
    const r = await api('accion', { accion: acc, uid: p.uid, pase, detalle: motivo || '' });
    if (!r.ok) { toast({ t: 'No se pudo', sub: errTxt(r), tipo: 'err' }); return; }
    pintarPersona(r.d.persona);
    toast({ t: { aprobar: 'Aprobada', quitar: 'Aprobación quitada', banear: 'Baneada', desbanear: 'Desbaneada' }[acc] + ` en ${esc(x.nombre)}`, sub: 'Quedó en la auditoría.' });
  };
  if (acc === 'banear') formBaneo(pase);
  else if (acc === 'quitar') confirmar({ titulo: `¿Quitarle la aprobación en ${esc(x.nombre)}?`, ok: 'Quitar', icono: 'x', txt: 'Si el servidor es sólo para aprobadas, deja de poder entrar.', alAceptar: hacer });
  else hacer('');
}

/* ★ 20-nov — EL FORMULARIO DEL BANEO. `pase` = un solo servidor (el botón de la fila); sin él, casillas con los juegos
   (cada uno con TODOS sus servidores). Duración: horas / días / meses (30 d) / permanente (sólo Admin); un moderador, hasta su tope.
   El motivo es obligatorio (≤ 200): lo ve la persona en el launcher al apretar «Jugar». El servidor exige lo mismo. */
function formBaneo(pase) {
  const p = S.persona; if (!p) return;
  const lim = p.sancion || { permanente: false, red: false, tope_seg: null, motivo_max: 200 };
  const uno = pase ? p.juegos.flatMap(j => j.pases).find(y => y.pase === pase) : null;
  if (pase && !uno) return;
  const juegos = p.juegos.filter(j => j.pases.length);
  const pn = abrirCapa(`<div class="modal ancho" role="dialog" aria-modal="true" aria-labelledby="bnTit">
    <div class="modal-cab"><span class="ic">${ic('ban', 's20')}</span><div><h2 id="bnTit">Banear a ${esc(p.nombre)}</h2>
      <p>${uno ? `En ${esc(uno.nombre)}.` : 'Cada juego que marque, con todos sus servidores (PROD y TEST).'} Al apretar «Jugar», el launcher le muestra el motivo y cuánto falta.</p></div></div>
    <div class="modal-cuerpo" style="display:flex;flex-direction:column;gap:16px">
      ${uno ? '' : `<div><span class="lab">Juegos</span><div class="alcance" id="bnJuegos">${juegos.map(j => `<label class="radio"><input type="checkbox" value="${esc(j.id)}"><span><b>${esc(j.nombre)}</b><span>${j.pases.map(x => x.entorno === 'extra' ? 'OTRO' : ENV_TXT[x.entorno]).join(' · ')}${j.pases.some(x => x.baneada) ? ' · ya tiene un baneo (se reemplaza)' : ''}</span></span></label>`).join('')}
        ${lim.red ? `<label class="radio"><input type="checkbox" id="bnRed"><span><b>Toda la red</b><span>Todos los juegos de Eñeños, con todos sus servidores (sólo Admin)</span></span></label>` : ''}</div></div>`}
      <div><span class="lab">Duración</span>
        <div class="chips" role="group" aria-label="Duración"><button type="button" class="chipb" data-bn="horas" aria-pressed="true">Horas</button><button type="button" class="chipb" data-bn="dias" aria-pressed="false">Días</button><button type="button" class="chipb" data-bn="meses" aria-pressed="false">Meses</button>${lim.permanente ? '<button type="button" class="chipb" data-bn="permanente" aria-pressed="false">Permanente</button>' : ''}</div>
        <label class="campo" id="bnCantCampo" style="margin-top:8px;max-width:200px"><span class="sr">Cantidad</span><input id="bnCant" type="number" min="1" step="1" value="24" inputmode="numeric"><span class="tenue" id="bnUnidad" style="font-size:13px">horas</span></label>
        ${lim.tope_seg ? `<div class="tenue" style="font-size:12px;margin-top:6px">Como moderador puede banear hasta ${fmtDur(lim.tope_seg / 60)}. Más largo, o permanente: un Admin.</div>` : ''}</div>
      <div><span class="lab">Motivo (lo ve la persona y queda en la auditoría)</span>
        <label class="campo"><span class="sr">Motivo</span><input id="bnMotivo" maxlength="${Number(lim.motivo_max) || 200}" autocomplete="off" placeholder="Por ejemplo: insultos en el chat"></label>
        <div class="cuenta-txt"><span id="bnErr" style="color:var(--red)"></span><span id="bnCuenta">0/${Number(lim.motivo_max) || 200}</span></div></div>
    </div>
    <div class="modal-pie"><button type="button" class="btn" data-accion="cerrar-capa">Cancelar</button><button type="button" class="btn peligro lleno" id="bnOk">Banear</button></div></div>`);
  let tipo = 'horas';
  const UNI = { horas: { txt: 'horas', min: 60 }, dias: { txt: 'días', min: 1440 }, meses: { txt: 'meses (30 días)', min: 43200 } };
  const err = t => { $('#bnErr', pn).textContent = t || ''; };
  $$('[data-bn]', pn).forEach(b => b.addEventListener('click', () => {
    tipo = b.dataset.bn;
    $$('[data-bn]', pn).forEach(x => x.setAttribute('aria-pressed', x === b));
    $('#bnCantCampo', pn).hidden = tipo === 'permanente';
    $('#bnUnidad', pn).textContent = UNI[tipo] ? UNI[tipo].txt : '';
    err('');
  }));
  const red = $('#bnRed', pn);
  if (red) red.addEventListener('change', () => $$('#bnJuegos input[type=checkbox]:not(#bnRed)', pn).forEach(c => { c.disabled = red.checked; c.closest('.radio').classList.toggle('off', red.checked); }));
  const mot = $('#bnMotivo', pn);
  mot.addEventListener('input', () => { $('#bnCuenta', pn).textContent = `${mot.value.length}/${Number(lim.motivo_max) || 200}`; err(''); });
  $('#bnOk', pn).addEventListener('click', async () => {
    const cuerpo = { accion: 'banear', uid: p.uid, motivo: mot.value.trim() };
    if (uno) cuerpo.pase = pase;
    else if (red && red.checked) cuerpo.red = true;
    else {
      cuerpo.juegos = $$('#bnJuegos input[type=checkbox]:checked:not(#bnRed)', pn).map(c => c.value);
      if (!cuerpo.juegos.length) return err('Marque al menos un juego.');
    }
    if (tipo === 'permanente') cuerpo.permanente = true;
    else {
      const n = Number($('#bnCant', pn).value);
      if (!Number.isInteger(n) || n < 1) return err('La duración tiene que ser un número entero, 1 o más.');
      if (lim.tope_seg && n * UNI[tipo].min * 60 > lim.tope_seg) return err(`Como moderador, hasta ${fmtDur(lim.tope_seg / 60)}.`);
      cuerpo[tipo] = n;
    }
    if (!cuerpo.motivo) { mot.focus(); return err('Escriba el motivo.'); }
    const b = $('#bnOk', pn); b.disabled = true;
    const r = await api('accion', cuerpo);
    b.disabled = false;
    if (!r.ok) return err((r.d && (r.d.texto || r.d.error)) || `Error ${r.status}`);
    cerrarCapa();
    pintarPersona(r.d.persona);
    const dur = tipo === 'permanente' ? 'de forma permanente' : `por ${fmtDur(Number(cuerpo[tipo]) * UNI[tipo].min)}`;
    toast({ t: `Baneada ${dur}`, sub: (uno ? esc(uno.nombre) : cuerpo.red ? 'En toda la red' : esc(cuerpo.juegos.map(id => (juegos.find(j => j.id === id) || { nombre: id }).nombre).join(', '))) + ' · quedó en la auditoría.' });
  });
}

/* ★ 20-nov: los baneos VIGENTES de sus juegos, en la red: quién, dónde, cuánto falta, y desbanear antes de tiempo */
async function pintarBaneos() {
  const ul = $('#listaBan'); if (!ul) return;
  const r = await api('baneos');
  if (!$('#listaBan')) return;
  if (!r.ok) { ul.innerHTML = `<li><div class="t tenue">${errTxt(r)}</div></li>`; return; }
  const bs = r.d.baneos || [];
  S.baneos = bs;
  $('#nBan').textContent = bs.length;
  ul.innerHTML = bs.length ? bs.slice(0, 60).map((b, i) => `<li>${ava(b.persona, 'redondo')}
      <div class="t"><b><a href="#/persona/${esc(b.uid)}">${esc(b.persona)}</a>${b.usuario ? ` <span class="tenue" style="font-weight:500">${esc(b.usuario)}</span>` : ''}</b>
        <span style="margin-top:3px">${etqJuego(b.juego)} <span class="tenue">${esc(b.nombre)}</span> · <b style="color:${b.restante_seg == null ? 'var(--red)' : 'var(--gold)'};font-weight:600">${venceTxt(b.restante_seg)}</b> · «${esc(b.motivo)}» <span class="muy-tenue">· ${esc(b.quien)}</span></span></div>
      <button type="button" class="btn chico" data-accion="ban-levantar" data-i="${i}" aria-label="Desbanear a ${esc(b.persona)} en ${esc(b.nombre)}">${ic('check', 's14')}<span>Desbanear</span></button></li>`).join('')
    : `<li style="justify-content:center;padding:18px 16px;color:var(--tx-3);font-size:13px">Nadie está baneado ahora en sus juegos.</li>`;
}
function levantarBaneo(i) {
  const b = (S.baneos || [])[i]; if (!b) return;
  confirmar({ titulo: `¿Desbanear a ${esc(b.persona)} en ${esc(b.nombre)}?`, ok: 'Desbanear', icono: 'check', peligro: false,
    txt: `Hoy está baneada (${esc(venceTxt(b.restante_seg))}). Vuelve a poder entrar al instante; el baneo queda en la auditoría.`,
    alAceptar: async () => {
      const r = await api('accion', { accion: 'desbanear', uid: b.uid, pase: b.pase });
      if (!r.ok) { toast({ t: 'No se pudo', sub: errTxt(r), tipo: 'err' }); return; }
      toast({ t: `Desbaneada en ${esc(b.nombre)}`, sub: 'Quedó en la auditoría.' });
      pintarBaneos(); pintarAuditoria();
    } });
}

/* ══════════════════════════════════════════════════════════════════════════════════════════════
   ★ 20-nov · FASE B — lo de adentro de cada juego: el CONTENIDO DINÁMICO del launcher (#/j/<juego>/<live|test>/<parte>)
   asistencia · ruleta · tira (avisos del lobby) · lanzamiento. El diseño es el del prototipo aprobado (v5); los
   modelos son los REALES (servidor/contenido.py → contenido_interno.py del juego). ⛔ Lo que el juego no soporta no
   se muestra. Cada parte es un BORRADOR hasta «Publicar»; «Descartar» vuelve a lo último que se leyó.
   ══════════════════════════════════════════════════════════════════════════════════════════════ */
const MESES_L = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const DIAS_PL = ['domingos', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábados'];
const DIAS_C = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
const ORD_SEM = ['', 'primera', 'segunda', 'tercera', 'cuarta', 'quinta'];
const JC_TABS = { pagina: ['Página', 'mega'], asistencia: ['Asistencia', 'ticket'], ruleta: ['Ruleta', 'refresh'], tira: ['Avisos del lobby', 'mega'], lanzamiento: ['Lanzamiento', 'rocket'] };
const miles = n => String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
const corto = n => { n = Number(n) || 0; return n >= 1000 ? (n % 1000 ? (n / 1000).toFixed(1).replace('.', ',') : n / 1000) + 'k' : String(n); };
const clon = x => JSON.parse(JSON.stringify(x));
/* el borrador se compara SIN las claves internas (`_k`): ésas no viajan */
const ser = x => JSON.stringify(x, (k, v) => (k && k[0] === '_' ? undefined : v));
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
const dis = ro => (ro ? ' disabled' : '');
const entre = (v, a, b) => Math.max(a, Math.min(b, Math.round(Number(v) || 0)));
const isoLocal = d => `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}T${dos(d.getHours())}:${dos(d.getMinutes())}`;
const hoyIso = () => { const d = new Date(); return `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}`; };
const cambiadoTxt = c => (c && c.cambiado ? `Cambiado por ${esc(c.quien || 'alguien')} · ${haceSeg(c.cambiado)}` : 'Sin cambios: rige lo de fábrica.');
/* «AAAA-MM-DDTHH:MM» en hora de Perú (UTC−5, sin horario de verano) -> epoch */
const epochPeru = s => { const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(s || ''); return m ? Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4] + 5, +m[5]) / 1000 : null; };
const pct = (p, tot) => { if (!tot) return '0 %'; const x = 100 * p / tot; return (x > 0 && x < 1 ? x.toFixed(2) : x.toFixed(1)).replace('.', ',').replace(/,0+$/, '') + ' %'; };
const errBox = t => (t ? `<div class="conclusion raro" role="alert">${ic('alert', 's20')}<div>${esc(t)}<small>Corríjalo para poder publicar.</small></div></div>` : '');

/* el arte del launcher (no va al repo: lo sirve /arte/). Sin él, las vistas previas usan colores. */
const ARTE = { asis: null };
function probarArte(lista, alTerminar) {
  let n = lista.length, ok = true;
  const uno = bien => { ok = ok && bien; if (!--n) alTerminar(ok); };
  lista.forEach(src => { const im = new Image(); im.addEventListener('load', () => uno(true)); im.addEventListener('error', () => uno(false)); im.src = src; });
}
/* un <img data-fallo="…"> que no carga se cambia por su ícono (ver el listener de 'error') */
const FALLO = {
  rcoin: c => `<span class="ip svg ${c}" style="--c:227,187,103">${ic('coins')}</span>`,
  gorila: c => `<span class="ip svg ${c}" style="--c:61,220,132">${ic('coins')}</span>`,
  npc: c => `<span class="ip svg ${c}" style="--c:81,216,229">${ic('mega')}</span>`,
};
const imgRcoin = (c = '') => `<img class="ip ${c}" src="arte/moneda-rcoin.png" alt="" data-fallo="rcoin">`;
const imgGorila = (c = '') => `<img class="ip ${c}" src="arte/moneda-gorila.png" alt="" data-fallo="gorila">`;

/* ── los premios de la asistencia: {rcoin} · {item, cant} · {item, dias} ── */
function nomItem(id, nombre) {
  if (nombre) return nombre;
  const J = S.jc;
  return (J && J.nombres[id]) || `Ítem ${id}`;
}
function icPremio(p, c = '') {
  if (!p) return '';
  if (p.rcoin != null) return imgRcoin(c);
  const col = hashStr(String(p.item)) % 2 ? '243,38,134' : '179,139,255';
  return `<span class="ip svg ${c}" style="--c:${col}">${ic(p.dias != null ? 'shirt' : 'gift')}</span>`;
}
function premioTxt(p) {
  if (!p) return '';
  if (p.rcoin != null) return `${miles(p.rcoin)} Rcoin`;
  const n = nomItem(p.item, p.nombre);
  if (p.dias != null) return `${n} · ${p.dias ? p.dias + ' días' : 'permanente'}`;
  return `${p.cant > 1 ? p.cant + '× ' : ''}${n}`;
}
const premioCorto = p => (!p ? '' : p.rcoin != null ? corto(p.rcoin) : p.dias != null ? (p.dias ? p.dias + 'd' : '∞') : '×' + (p.cant || 1));

/* ══════════════ el estado de la página del juego ══════════════ */
function nuevoJc(d, jid, env) {
  const J = { jid, env, d, tab: null, borr: {}, orig: {}, err: {}, nombres: {}, filas: {}, mes: null, mesVer: null, dia: null, alcance: null,
              modoRueda: 'gorila', seq: 0, publicando: false, rrSexo: 1, rrPegar: '', rrPegarInf: '', seqK: {} };
  const s = d.servidor;
  if (s) {
    ponerAsis(J, s.asistencia, s.asistencia_mes);
    J.borr.ruleta = clon(s.ruleta || {});
    ponerTira(J, s.tira);
    /* ★ 02-dic: sólo si el server las trae (uno viejo no las manda: la sección no aparece) */
    if (s.ruleta_ropa) J.borr.ruleta_ropa = ponerRopa(J, s.ruleta_ropa);
    if (s.ruleta_mayor) J.borr.ruleta_mayor = ponerMayor(J, s.ruleta_mayor);
    if (s.lucky_star) J.borr.lucky_star = ponerLucky(J, s.lucky_star);
    if (s.horario_bonus) J.borr.horario_bonus = ponerHB(J, s.horario_bonus);      // ★ 05-dic Eventos x2
  }
  if (d.lanzamiento) J.borr.lanzamiento = { desde_peru: d.lanzamiento.desde_peru, etiqueta: d.lanzamiento.etiqueta || '' };
  Object.keys(J.borr).forEach(k => { J.orig[k] = ser(J.borr[k]); });
  return J;
}
function ponerAsis(J, a, mes) {
  const A = clon(a || {});
  A.semana = A.semana || {}; A.semana_mes = A.semana_mes || {}; A.fechas = A.fechas || {};
  if (A.activa === undefined) A.activa = true;
  if (A.tardias_mes === undefined) A.tardias_mes = 5;
  J.borr.asistencia = A;
  J.mes = mes || null;
  J.mesVer = mes ? `${mes.anio}-${dos(mes.mes)}` : null;
  nombresDe(J, mes);
  if (mes && !mes.dias.some(x => x.fecha === J.dia)) J.dia = ((mes.dias.find(x => x.hoy) || mes.dias[0]) || {}).fecha || null;
}
function ponerTira(J, filas) {
  J.filas = {};
  (filas || []).forEach(f => { J.filas[f.id] = f; });
  J.borr.tira = (filas || []).map(f => ({ id: f.id, texto: f.texto, siempre: !!f.siempre, vence: f.siempre ? null : f.vence, activo: !!f.activo, _k: 'f' + f.id }));
}
function nombresDe(J, mes) {
  if (!mes) return;
  mes.dias.forEach(x => [...(x.premios || []), ...(x.si_no || [])].forEach(p => { if (p.item != null && p.nombre) J.nombres[p.item] = p.nombre; }));
}
const tabsC = J => [...(J.d.pagina_local ? ['pagina'] : []), ...(J.d.servidor ? ['asistencia', 'ruleta', 'lucky_star', ...(J.d.servidor.horario_bonus ? ['horario_bonus'] : []), 'tira'] : []), ...(J.d.lanzamiento ? ['lanzamiento'] : [])];
const tabsJc = J => [...(J.g && J.g.ok ? ['resumen', 'personas', ...(tieneSeg(J) ? ['seguridad'] : []), ...(tieneCirc(J) ? ['circulos'] : []), ...(tieneCup(J) ? ['cupones'] : []), ...(tieneGmn(J) ? ['gmnpc'] : []), ...(tieneHor(J) ? ['horario'] : [])] : []), ...(J.t ? ['torneos'] : []), ...tabsC(J)];      // ★ fase C: la gestión, primero (★ y los torneos)
const puedeJc = (J, k) => (k === 'resumen' || k === 'personas' || k === 'seguridad' || k === 'circulos' || k === 'cupones' || k === 'gmnpc' || k === 'horario' ? false : k === 'lanzamiento' ? !!J.d.es_admin : k === 'horario_bonus' ? hbPuede(J) : !!J.d.puede_editar);
const suciasJc = J => Object.keys(J.borr).filter(k => puedeJc(J, k) && ser(J.borr[k]) !== J.orig[k]);
const juegoCat = jid => S.catalogo.find(x => x.id === jid) || S.juegos.find(x => x.id === jid) || { id: jid, nombre: jid, color: '' };
const envTxt = env => ENV_TXT[env] || 'PROD';

/* ══════════════ la página ══════════════ */
async function vistaJuego(jid, env, tab, sel) {
  document.body.classList.remove('menu-abierto');
  document.body.classList.toggle('test', env === 'test');
  const j = juegoCat(jid);
  document.title = `${j.nombre} · ${envTxt(env)} · Coordinador Eñeños`;
  const ruta0 = S.ruta;
  raiz.innerHTML = barraHub('juegos') + `<main class="hub jc" id="contenido">${cabJuego(j, env)}
    <div class="caja jc-carga" aria-live="polite"><span class="esq" style="height:14px;width:40%"></span><span class="esq" style="height:180px"></span><span class="tenue">Cargando el juego…</span></div></main>`;
  if (ARTE.asis === null) { ARTE.asis = false; probarArte(['arte/asistencia-ticket_gris.png', 'arte/asistencia-digitos.png'], ok => { ARTE.asis = ok; if (ok && S.jc && S.jc.tab === 'asistencia') pintarPreviaJ(); }); }
  const [r, jr, mr, tr] = await Promise.all([api(`contenido?juego=${encodeURIComponent(jid)}&entorno=${env}`), S.juegos.length ? null : api('juegos'),
    api(`gestion/mios?juego=${encodeURIComponent(jid)}`), api(`torneos?juego=${encodeURIComponent(jid)}&entorno=${env}`)]);
  if (S.ruta !== ruta0) return;
  if (jr && jr.ok) S.juegos = jr.d.juegos || [];
  /* ★ fase C: ¿este servidor se gestiona desde el Coordinador? `entornos` lo dice por PROD y TEST; /salud lo confirma */
  let g = null;
  const sinEste = mr && mr.ok && mr.d.entornos && mr.d.entornos[env] === false;
  if (mr && mr.ok && mr.d.gestionable && !sinEste && (mr.d.acciones || []).includes('ver')) {
    g = nuevoG(mr.d);
    /* ★ contrato: lo que el juego sabe hacer (`capacidades`) se pide UNA vez por página y queda guardado */
    const [s, cp] = await Promise.all([api(`gestion/${encodeURIComponent(jid)}/${env}/salud`),
      g.tipo === 'contrato1' ? api(`gestion/${encodeURIComponent(jid)}/${env}/capacidades`) : null]);
    if (S.ruta !== ruta0) return;
    g.ok = s.status !== 404 && s.status !== 403 && !(cp && (cp.status === 404 || cp.status === 403));
    if (cp && cp.ok) { g.cap = cp.d; S.capJuego[`${jid}/${env}`] = cp.d; }
    if (g.ok) { g.salud = s.ok ? s.d : null; g.saludErr = s.ok ? null : errTxt(s); }
  } else if (mr && mr.ok) g = Object.assign(nuevoG(mr.d), { ok: false });
  if (r.status === 401 || (mr && mr.status === 401)) return;
  const tOk = !!(tr && tr.ok && tr.d.con_fuente);             // ★ 20-nov: los torneos, si este servidor tiene la fuente
  if (!r.ok && !(g && g.ok) && !tOk) {
    $('#contenido').innerHTML = `<a class="volver" href="#/juegos" style="margin-bottom:12px;display:inline-flex">${ic('left', 's14')}Juegos</a>
      <section class="caja" style="max-width:560px;margin:24px auto">${vacio('No se puede abrir este juego', errTxt(r), '<a class="btn chico" href="#/juegos">Volver a los juegos</a>')}</section>`;
    return;
  }
  S.jc = nuevoJc(r.ok ? r.d : {}, jid, env);
  if (S.jc.d.pagina_local) {
    const pr = await api(`pagina?juego=${encodeURIComponent(jid)}`);
    if (S.ruta !== ruta0) return;
    if (!S.jc) return;
    if (pr.ok) ponerPagina(S.jc, pr.d); else S.jc.err.pagina = (pr.d && pr.d.error) || `Error ${pr.status}`;
  }
  S.jc.g = g;
  S.jc.t = tOk ? nuevoT(tr.d) : null;
  if (!r.ok) S.jc.cErr = (r.d && (r.d.error || r.d.texto)) || `Error ${r.status}`;
  const ts = tabsJc(S.jc);
  S.jc.tab = ts.includes(tab) ? tab : ts[0] || null;
  S.jc.sel = (S.jc.tab === 'personas' && selOk(S.jc, sel)) || (S.jc.tab === 'circulos' && /^\d{1,12}$/.test(String(sel || ''))) ? sel : null;   // ★ 11-dic: y la ficha de un círculo
  pintarJ();
}
function cabJuego(j, env, J) {
  const pases = (S.juegos.find(x => x.id === j.id) || {}).pases || {};
  const envBtn = (e, icono) => {
    if (e === env) return `<span class="jc-envb on ${e}" aria-current="page">${ic(icono, 's14')}${envTxt(e)}</span>`;
    if (!pases[e]) return `<span class="jc-envb off" title="${e === 'test' ? 'Todavía no tiene servidor de prueba' : 'Sin servidor'}">${ic(icono, 's14')}${envTxt(e)}</span>`;
    return `<a class="jc-envb ${e}" href="#/j/${esc(j.id)}/${e}/${esc((J && J.tab) || 'resumen')}">${ic(icono, 's14')}${envTxt(e)}</a>`;
  };
  const mini = okArte(j.arte) ? `<img src="${esc(j.arte)}" style="object-position:${okPos(j.pos)}" alt="">` : j.id === 'r2beat-moderno' ? arte2027() : arteColor(j);
  return `<a class="volver" href="#/juegos">${ic('left', 's14')}Juegos</a>
    <section class="jc-cab" style="--g:${okColor(j.color)}">
      <span class="jc-min" aria-hidden="true">${mini}</span>
      <div class="jc-t"><span class="jc-sup">${J && esG(J.tab) ? 'Gestión del juego' : 'Contenido del launcher'}</span>
        <h1>${esc(j.nombre)} <span class="pill-env"><span class="punto"></span>${envTxt(env)}</span></h1>
        <p>${env === 'test' ? 'Servidor de PRUEBA: lo que haga aquí no les llega a los jugadores de PROD.' : J && J.tab === 'torneos' ? 'Los torneos del launcher: la votación de la hora, la inscripción y la llave. El servidor del juego guarda todo; aquí se cargan los resultados.' : J && esG(J.tab) ? 'Lo que pasa ahora en el servidor, y cada jugador con todos sus personajes.' : 'Lo que ve el jugador en el launcher. Al publicar llega en vivo: no hace falta un launcher nuevo.'}</p></div>
      <nav class="jc-envs" aria-label="Servidor">${envBtn('live', 'radio')}${envBtn('test', 'flask')}</nav>
    </section>`;
}
function pintarJ(foco) {
  const J = S.jc, main = $('#contenido'); if (!J || !main) return;
  const j = juegoCat(J.jid), ts = tabsJc(J);
  const avisos = [], enG = esG(J.tab);
  if (!enG && J.cErr) avisos.push(`<div class="conclusion mirar jc-aviso">${ic('info', 's20')}<div>No se pudo leer el contenido del launcher.<small>${esc(J.cErr)}</small></div></div>`);
  if (!enG && !J.d.puede_editar && J.d.servidor) avisos.push(`<div class="conclusion mirar jc-aviso">${ic('lock', 's20')}<div>Su cuenta puede mirar este juego, pero no cambiar su contenido.</div></div>`);
  if (!enG && !J.d.servidor && !J.d.pagina_local && J.d.sin_servidor) avisos.push(`<div class="conclusion mirar jc-aviso">${ic('info', 's20')}<div>${esc(J.d.sin_servidor)}${ts.length ? '<small>Por ahora, de este servidor sólo se puede ver el lanzamiento.</small>' : ''}</div></div>`);
  main.innerHTML = cabJuego(j, J.env, J) + avisos.join('') +
    (ts.length ? `<div class="jc-barra"><div class="pest jc-pest" role="tablist" aria-label="Partes del juego" id="jcTabs"></div><div class="jc-acc" id="jcAcc"></div></div>
      <div id="jcCuerpo"></div>` : `<section class="caja" style="max-width:560px;margin:8px auto 0">${vacio('Todavía no hay nada para manejar aquí', J.g && J.g.mios && J.g.mios.gestionable ? `El servidor ${envTxt(J.env)} todavía no está conectado al Coordinador: ni su gestión (tablero y personas) ni el contenido del launcher.` : esc(J.d.sin_servidor || 'Este servidor todavía no tiene gestión ni contenido dinámico en el Coordinador.'), '<a class="btn chico" href="#/juegos">Volver a los juegos</a>')}</section>`) +
    (ts.length && !(J.g && J.g.ok) ? `<p class="jc-fase">${ic('info', 's14')}<span>${J.g && J.g.mios && J.g.mios.gestionable ? `El servidor ${envTxt(J.env)} de este juego todavía no se puede gestionar desde el Coordinador: por ahora, sólo el contenido del launcher.` : 'La gestión de este juego (tablero y personas) todavía no está conectada al Coordinador: por ahora, sólo el contenido del launcher.'}</span></p>` : '');
  if (!ts.length) return;
  const h = `#/j/${J.jid}/${J.env}/${J.tab}${(J.tab === 'personas' || J.tab === 'circulos') && J.sel ? '/' + J.sel : ''}`;
  if (S.ruta !== h) { S.ruta = h; try { history.replaceState(null, '', h); } catch (err) { /* nada */ } }
  pintarAccJ();
  pintarCuerpoJ(foco);
}
function pintarAccJ() {
  const J = S.jc, tabs = $('#jcTabs'), acc = $('#jcAcc'); if (!J || !tabs) return;
  const sucias = suciasJc(J);
  $$('[data-accion="jc-pg-importar"], [data-accion="jc-pg-version"]').forEach(b => { b.disabled = !puedeJc(J, 'pagina') || J.publicando || sucias.includes('pagina'); });
  const boton = k => `<button type="button" role="tab" id="jcTab-${k}" aria-controls="jcCuerpo" aria-selected="${J.tab === k}" tabindex="${J.tab === k ? 0 : -1}" data-accion="jc-tab" data-k="${k}">${ic(JC_TABS[k][1], 's14')}${JC_TABS[k][0]}${sucias.some(x => tabDe(x) === k) || (k === 'horario' && horSucio(J)) ? '<span class="lc-pt" title="Sin publicar"></span><span class="sr"> (sin publicar)</span>' : ''}</button>`;
  const tg = tabsJc(J).filter(esG), tc = tabsC(J);
  /* ★ fase C: dos grupos — Gestión | Launcher (el contenido dinámico) */
  tabs.innerHTML = (tg.length ? `<span class="jc-grupo" aria-hidden="true">Gestión</span>${tg.map(boton).join('')}${tc.length ? '<span class="jc-sep" aria-hidden="true"></span><span class="jc-grupo" aria-hidden="true">Launcher</span>' : ''}` : '') + tc.map(boton).join('');
  if (esG(J.tab)) { acc.innerHTML = accG(J); return; }
  const alguno = tc.some(k => puedeJc(J, k));
  if (!alguno) { acc.innerHTML = `<span class="chip">${ic('eye', 's14')}Sólo lectura</span>`; return; }
  const n = sucias.length, env = envTxt(J.env);
  acc.innerHTML = `<span class="chip ${n ? 'oro' : 'verde'}" role="status">${ic(n ? 'clock' : 'check', 's14')}${n ? `${n} ${n === 1 ? 'parte' : 'partes'} sin publicar` : 'Todo publicado'}</span>
    <button type="button" class="btn fantasma" data-accion="jc-descartar" ${n && !J.publicando ? '' : 'disabled'}>Descartar</button>
    <button type="button" class="btn prim" data-accion="jc-publicar" ${n && !J.publicando ? '' : 'disabled'}>${J.publicando ? '<span class="giro-btn" aria-hidden="true"></span>Publicando…' : `${ic('send', 's16')}Publicar<span class="vc-largo"> en ${env}</span>`}</button>`;
}
function pintarCuerpoJ(foco) {
  const J = S.jc, c = $('#jcCuerpo'); if (!J || !c) return;
  if (J.tab === 'torneos') {                               // ★ 20-nov: los torneos
    c.innerHTML = edTorneos(J);
    if (Date.now() - J.t.t > 15000) cargarTorneos(J, true);
    if (foco) { const f = $(foco); if (f) f.focus(); }
    return;
  }
  if (esG(J.tab)) {                                        // ★ fase C
    c.innerHTML = J.tab === 'resumen' ? edTablero(J) : J.tab === 'seguridad' ? edSeguridad(J) : J.tab === 'circulos' ? edCirculos(J) : J.tab === 'cupones' ? edCupones(J) : J.tab === 'gmnpc' ? edGmNpc(J) : J.tab === 'horario' ? edHorarioC(J) : edPersonas(J);
    if (J.tab === 'cupones') { montarCupones(J); if (!J.g.cup || !J.g.cup.lt || Date.now() - J.g.cup.lt > 30000) cargarCupones(J); }      // ★ 27-nov
    if (J.tab === 'gmnpc' && (!J.g.gmn || !J.g.gmn.lt || Date.now() - J.g.gmn.lt > 30000)) cargarGmNpc(J);      // ★ 27-nov: GM NPC
    if (J.tab === 'horario' && !horSucio(J) && Date.now() - horEstado(J).t > 30000) cargarHorario(J);      // ★ 15-dic: el horario de bonos
    if (J.tab === 'resumen') { pintarTableroCab(J); if (Date.now() - J.g.t > 10000) cargarTablero(J); }
    if (J.tab === 'seguridad' && (!J.g.seg || Date.now() - (J.g.seg.t || 0) > 15000)) cargarSeguridad(J);      // ★ 26-nov
    if (J.tab === 'circulos') {                              // ★ 11-dic: los círculos (la lista o la ficha de uno)
      const C = circEstado(J), F = J.sel ? C.fichas[String(J.sel)] : null;
      if (J.sel) { if (!F || !F.k || Date.now() - (F.t || 0) > 30000) cargarCirculo(J, J.sel); }
      else if (!C.t || Date.now() - C.t > 30000) cargarCirculos(J);
    }
    if (J.tab === 'personas' && J.sel) { const F = J.g.fichas[String(J.sel)]; if (!F || !F.f || F.dias !== J.g.dias) cargarFicha(J, J.sel); }
    if (J.tab === 'personas' && !J.sel && J.g.q && !J.g.res) buscarPersonas(J, J.g.q);
    if (foco) { const f = $(foco); if (f) f.focus(); } else if (J.tab === 'personas' && !J.sel) { const f = $('#gBusq'); if (f) { f.focus(); f.setSelectionRange(f.value.length, f.value.length); } }
    return;
  }
  const ed = { pagina: edPagina, asistencia: edAsistencia, ruleta: edRuleta, lucky_star: edLucky, horario_bonus: edHorario, tira: edTira, lanzamiento: edLanz }[J.tab](J);
  c.innerHTML = `<div class="lc-grid" role="tabpanel" aria-labelledby="jcTab-${J.tab}"><div class="lc-ed">${ed}</div>
    <aside class="lc-previa" aria-label="Vista previa"><div class="lc-previa-cab">${ic('eye', 's14')}Así lo ve el jugador <span class="etq-env ${J.env === 'test' ? 'test' : 'live'}">${envTxt(J.env)}</span></div><div id="jcPrevia">${previaJ(J)}</div></aside></div>`;
  if (foco) { const f = $(foco); if (f) f.focus(); }
  tic();
}
const previaJ = J => ({ pagina: previaPagina, asistencia: previaAsis, ruleta: previaRuleta, lucky_star: previaLucky, horario_bonus: previaHorario, tira: previaTira, lanzamiento: previaLanz }[J.tab](J));
function pintarPreviaJ() { const J = S.jc, p = $('#jcPrevia'); if (J && p && !esG(J.tab)) { p.innerHTML = previaJ(J); tic(); } }
function cambioJ() { pintarAccJ(); pintarPreviaJ(); }

/* ══════════════ PÁGINA LOCAL (PROD, juegos sin fuente propia) ══════════════ */
function paginaVacia(jid) {
  return { banner: { sello: '', titulo: '' }, version_actual: '', versiones: [], cajas: [],
    idiomas: jid === 'eda' ? [{ id: 'es', nombre: 'Español' }, { id: 'en', nombre: 'English' }] : [] };
}
function ponerPagina(J, d) {
  J.pagina = d;
  J.borr.pagina = clon(d.publicada || paginaVacia(J.jid));
  J.orig.pagina = ser(J.borr.pagina);
  J.err.pagina = null;
}
function edPagina(J) {
  const P = J.borr.pagina, ro = !puedeJc(J, 'pagina') || J.publicando;
  if (!P) return `<section class="caja"><div class="caja-cuerpo">${errBox(J.err.pagina)}<button class="btn" data-accion="jc-pg-recargar">Recargar página</button></div></section>`;
  const presentacion = P.presentacion || { titulo: '', texto: '', arte: '1' }, voces = P.voces || [];
  const campo = (lab, k, v, max, i = '') => `<label class="lc-campo"><span class="lab">${lab}</span><input class="lc-in" data-jc="pg-${k}" data-i="${i}" maxlength="${max}" value="${esc(v)}"${dis(ro)}></label>`;
  const quitar = (tipo, i) => `<button class="btn chico" data-accion="jc-pg-quitar" data-t="${tipo}" data-i="${i}"${dis(ro)}>Quitar</button>`;
  const lista = (titulo, tipo, limite, filas) => `<section class="caja"><div class="caja-cab"><h3>${titulo}</h3><span class="sub">${(P[tipo] || []).length}/${limite}</span></div><div class="caja-cuerpo jc-cfg pg-cfg">${filas}<button class="btn chico" data-accion="jc-pg-agregar" data-t="${tipo}"${dis(ro || (P[tipo] || []).length >= limite)}>Agregar</button></div></section>`;
  return `${errBox(J.err.pagina)}<section class="caja"><div class="caja-cab"><h3>${ic('mega', 's16')}Banner</h3><span class="sub">${J.pagina.publicada ? 'Publicado' : 'Sin página publicada'}</span></div>
    <div class="caja-cuerpo jc-cfg pg-cfg">${campo('Sello · hasta 24 caracteres', 'sello', P.banner.sello, 24)}${campo('Título · hasta 48 caracteres', 'titulo', P.banner.titulo, 48)}
    <p class="jc-nota">Todo es texto plano. Los cambios llegan al launcher al publicar esta parte.</p>
    <button class="btn chico" data-accion="jc-pg-recargar"${dis(J.publicando)}>Recargar página y descartar cambios</button></div></section>
    <section class="caja"><div class="caja-cab"><h3>Presentación</h3></div><div class="caja-cuerpo jc-cfg pg-cfg">
      ${campo('Título · hasta 60 caracteres', 'presentacion-titulo', presentacion.titulo, 60)}
      <label class="lc-campo"><span class="lab">Texto · <span id="pgPresentacionCuenta">${esc(presentacion.texto.length)}</span>/1200 caracteres</span><textarea class="lc-in" data-jc="pg-presentacion-texto" maxlength="1200" rows="8"${dis(ro)}>${esc(presentacion.texto)}</textarea></label>
      <p class="jc-nota">Una línea en blanco empieza un párrafo nuevo.</p>
      <label class="lc-campo"><span class="lab">Arte</span><select class="lc-in" data-jc="pg-presentacion-arte"${dis(ro)}>${['1', '2', '3'].map(x => `<option value="${esc(x)}"${presentacion.arte === x ? ' selected' : ''}>${esc(x)}</option>`).join('')}</select></label>
      <button id="pgQuitarPresentacion" class="btn chico" data-accion="jc-pg-sin-presentacion"${P.presentacion ? '' : ' hidden'}${dis(ro)}>Quitar presentación</button>
    </div></section>
    ${lista('Cajas', 'cajas', 4, P.cajas.map((x, i) => `<div class="jc-cfg">${campo('Título · hasta 40 caracteres', 'caja-titulo', x.titulo, 40, i)}${campo('Texto · hasta 200 caracteres', 'caja-texto', x.texto, 200, i)}${quitar('cajas', i)}</div>`).join(''))}
    ${lista('Idiomas del selector', 'idiomas', 8, P.idiomas.map((x, i) => `<div class="lc-fila">${campo('ID · 2 a 8 letras a-z', 'idioma-id', x.id, 8, i)}${campo('Nombre · hasta 24 caracteres', 'idioma-nombre', x.nombre, 24, i)}${campo('Traducido % · opcional', 'idioma-avance', x.avance ?? '', 3, i)}${quitar('idiomas', i)}</div>`).join(''))}
    ${lista('Voces del selector', 'voces', 8, voces.map((x, i) => `<div class="lc-fila">${campo('ID · 2 a 10 letras a-z', 'voz-id', x.id, 10, i)}${campo('Nombre · hasta 24 caracteres', 'voz-nombre', x.nombre, 24, i)}${quitar('voces', i)}</div>`).join(''))}
    <section class="caja"><div class="caja-cab"><h3>Borradores</h3></div><div class="caja-cuerpo jc-cfg pg-cfg">
      <p class="jc-nota">Importar sólo agrega borradores. Publicar una versión la lleva al historial y la marca como actual. Publique o descarte los cambios de esta página antes de importar o publicar una versión.</p>
      <button class="btn chico" data-accion="jc-pg-importar"${dis(ro || suciasJc(J).includes('pagina'))}>Importar de NOVEDADES.json</button>
      <div id="pgInforme" role="status">${(J.pgInforme || []).map(x => `<p class="jc-nota">${esc(x)}</p>`).join('')}</div>
      ${(J.pagina.borradores || []).map((x, i) => `<article><h4>${esc(x.version)} · ${esc(x.fecha)}</h4>${detalleVersion(x)}<button class="btn chico" data-accion="jc-pg-version" data-i="${i}"${dis(ro || suciasJc(J).includes('pagina'))}>Publicar</button></article>`).join('') || '<p class="tenue">No hay borradores.</p>'}
    </div></section>
    <section class="caja"><div class="caja-cab"><h3>Versiones publicadas · hasta 10</h3></div><div class="caja-cuerpo jc-cfg pg-cfg"><p>Versión actual: <b>${esc(P.version_actual) || '—'}</b></p>
      ${P.versiones.map((x, i) => `<article><h4>${esc(x.version)} · ${esc(x.fecha)}</h4>${detalleVersion(x)}${quitar('versiones', i)}</article>`).join('') || '<p class="tenue">Todavía no se publicó ninguna versión.</p>'}</div></section>`;
}
function detalleVersion(v) {
  return `<p>${esc(v.resumen)}</p>${['corregidos', 'mejoras', 'avisos'].map(k => (v[k] || []).length ? `<b>${cap(k)}</b><ul>${v[k].map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : '').join('')}`;
}
function previaPagina(J) {
  const P = J.borr.pagina;
  if (!P) return '<p class="tenue">Sin página disponible.</p>';
  return `<div class="caja-cuerpo jc-cfg pg-cfg"><span class="chip">${esc(P.banner.sello)}</span><h2>${esc(P.banner.titulo)}</h2>
    <p>Versión actual: <b>${esc(P.version_actual) || '—'}</b></p><p>${P.idiomas.map(x => esc(x.nombre)).join(' · ')}</p>
    ${P.presentacion ? `<article><h3>${esc(P.presentacion.titulo)}</h3><span class="chip">Arte ${esc(P.presentacion.arte)}</span>${P.presentacion.texto.split('\n\n').map(p => `<p>${esc(p).replace(/\n/g, '<br>')}</p>`).join('')}</article>` : ''}
    ${(P.voces || []).length ? `<p>Voces: ${P.voces.map(x => esc(x.nombre)).join(' · ')}</p>` : ''}
    ${P.cajas.map(x => `<article><h3>${esc(x.titulo)}</h3><p>${esc(x.texto)}</p></article>`).join('')}
    ${P.versiones.map(x => `<details${x.version === P.version_actual ? ' open' : ''}><summary>${esc(x.version)} · ${esc(x.fecha)}</summary>${detalleVersion(x)}</details>`).join('')}</div>`;
}
async function operacionPagina(J, accion, version) {
  if (J.publicando || (accion !== 'recargar' && suciasJc(J).includes('pagina'))) return;
  J.publicando = true; pintarJ();
  const r = accion === 'recargar' ? await api(`pagina?juego=${encodeURIComponent(J.jid)}`)
    : await api(`pagina/${accion}`, { juego: J.jid, base: J.pagina.base, version });
  if (S.jc !== J) return;
  J.publicando = false;
  if (r.ok) {
    ponerPagina(J, r.d);
    if (accion === 'importar') J.pgInforme = [`${r.d.importadas} versiones importadas.`, ...(r.d.invalidas || []).map(x => `Entrada ${x.entrada}: ${x.error}`)];
    toast({ t: accion === 'importar' ? 'Importación terminada' : accion === 'recargar' ? 'Página recargada' : 'Versión publicada' });
  } else J.err.pagina = (r.d && r.d.error) || `Error ${r.status}`;
  pintarJ();
}
function accionPagina(J, a) {
  const k = a.dataset.accion, tipo = a.dataset.t, i = Number(a.dataset.i), P = J.borr.pagina;
  if (k === 'jc-pg-recargar') return confirmar({ titulo: '¿Recargar la página?', txt: 'Se descartan los cambios de esta página y se lee lo publicado.', ok: 'Recargar', icono: 'refresh', alAceptar: () => operacionPagina(J, 'recargar') });
  if (!puedeJc(J, 'pagina') || J.publicando || !P) return;
  if (k === 'jc-pg-importar') return operacionPagina(J, 'importar');
  if (k === 'jc-pg-version') {
    const v = J.pagina.borradores[i]; if (!v) return;
    return confirmar({ titulo: `¿Publicar ${esc(v.version)}?`, txt: 'Llega al launcher como versión actual y queda en la auditoría.', ok: 'Publicar', icono: 'send', alAceptar: () => operacionPagina(J, 'publicar', v.version) });
  }
  if (k === 'jc-pg-agregar' && tipo === 'cajas' && P.cajas.length < 4) P.cajas.push({ titulo: '', texto: '' });
  else if (k === 'jc-pg-agregar' && tipo === 'idiomas' && P.idiomas.length < 8) P.idiomas.push({ id: '', nombre: '' });
  else if (k === 'jc-pg-agregar' && tipo === 'voces' && (P.voces || []).length < 8) (P.voces ||= []).push({ id: '', nombre: '' });
  else if (k === 'jc-pg-sin-presentacion') delete P.presentacion;
  else if (k === 'jc-pg-quitar' && ['cajas', 'idiomas', 'voces', 'versiones'].includes(tipo)) {
    const quitada = P[tipo].splice(i, 1)[0];
    if (tipo === 'versiones' && quitada && P.version_actual === quitada.version) P.version_actual = (P.versiones[0] || {}).version || '';
  } else return;
  pintarCuerpoJ(); cambioJ();
}

/* ══════════════ ASISTENCIA ══════════════ */
/* «semana_mes 2» -> «semana_mes:2». ⛔ Sólo valores conocidos (va a clases y atributos) */
const claveOrigen = o => { const m = /^semana_mes (\d|ultima)$/.exec(String(o || '')); return m ? 'semana_mes:' + m[1] : ['fecha', 'semana', 'base'].includes(o) ? o : 'base'; };
function alcances(x, L) {
  const pl = DIAS_PL[x.dow], n = Math.floor((x.dia - 1) / 7) + 1;
  const out = [{ k: 'fecha', t: 'Sólo este día', s: `El ${x.dia} de ${MESES_L[Number(x.fecha.slice(5, 7)) - 1]}` }];
  if (x.dia > L - 7) out.push({ k: 'semana_mes:ultima', t: `Los ${pl} de la última semana`, s: 'Los últimos 7 días de cada mes' });
  out.push({ k: `semana_mes:${n}`, t: `Los ${pl} de la ${ORD_SEM[n]} semana`, s: `Días ${7 * n - 6} al ${Math.min(7 * n, 31)} de cada mes` });
  out.push({ k: 'semana', t: `Todos los ${pl}`, s: 'Todo el mes, si no hay una regla más precisa' });
  out.push({ k: 'base', t: 'Todos los días', s: 'Los días que no tienen otra regla' });
  return out;
}
function pagaTxt(k, x) {
  const pl = DIAS_PL[x.dow];
  if (k === 'fecha') return 'una regla sólo para este día';
  if (k === 'semana_mes:ultima') return `la regla de los ${pl} de la última semana`;
  if (k.startsWith('semana_mes:')) return `la regla de los ${pl} de la ${ORD_SEM[Number(k.split(':')[1])] || ''} semana`;
  if (k === 'semana') return `la regla de los ${pl}`;
  return 'la regla de todos los días';
}
function regla(A, k, x) {
  if (k === 'base') return A.base;
  if (k === 'fecha') return A.fechas[x.fecha];
  if (k === 'semana') return A.semana[String(x.dow)];
  return (A.semana_mes[k.split(':')[1]] || {})[String(x.dow)];
}
function fijarRegla(A, k, x, r) {
  if (k === 'base') { if (r) A.base = r; return; }
  let obj, key = String(x.dow);
  if (k === 'fecha') { obj = A.fechas; key = x.fecha; } else if (k === 'semana') obj = A.semana;
  else { const n = k.split(':')[1]; obj = A.semana_mes[n] = A.semana_mes[n] || {}; }
  if (r) obj[key] = r; else delete obj[key];
  Object.keys(A.semana_mes).forEach(n => { if (!Object.keys(A.semana_mes[n]).length) delete A.semana_mes[n]; });
}
function diaSel(J) { return J.mes ? J.mes.dias.find(x => x.fecha === J.dia) || null : null; }
function alcanceSel(J, x) {
  const o = claveOrigen(x.origen), ks = alcances(x, J.mes.dias.length).map(a => a.k);
  return J.alcance && ks.includes(J.alcance) ? J.alcance : ks.includes(o) ? o : 'base';
}
function edAsistencia(J) {
  const A = J.borr.asistencia, ro = !J.d.puede_editar, s = J.d.servidor;
  return `<section class="caja"><div class="caja-cab"><h3>${ic('ticket', 's16')}Asistencia</h3><span class="sub">${cambiadoTxt((s.cambiado || {}).asistencia)}</span></div>
    <div class="caja-cuerpo jc-cfg">
      <label class="lc-check en-linea"><input type="checkbox" data-jc="as-activa" ${A.activa !== false ? 'checked' : ''}${dis(ro)}><span><b>Asistencia activa</b></span></label>
      <label class="lc-mini">Asistencias tardías por mes <input type="number" class="lc-num" min="0" max="31" inputmode="numeric" data-jc="as-tardias" value="${entre(A.tardias_mes, 0, 31)}"${dis(ro)}></label>
      ${A.activa === false ? '<p class="jc-nota">Apagada: los jugadores no pueden marcar asistencia.</p>' : ''}
    </div></section>
    <section class="caja" id="asCal">${calAsis(J)}</section>
    <div id="asErr">${errBox(J.err.asistencia)}</div>
    <section class="caja" id="asDia">${diaAsis(J)}</section>`;
}
function calAsis(J) {
  const M = J.mes;
  if (!M || !M.dias || !M.dias.length) return `<div class="caja-cuerpo tenue" style="padding-top:16px">El servidor no mandó el calendario de este mes.</div>`;
  const pri = M.dias[0].dow || 0;
  const celdas = Array.from({ length: pri }, () => '<span aria-hidden="true"></span>').concat(M.dias.map(x => {
    const o = claveOrigen(x.origen).split(':')[0], p = (x.premios || [])[0];
    return `<button type="button" class="lc-dia o-${o} ${x.fecha === J.dia ? 'sel' : ''} ${x.hoy ? 'hoy' : ''}" data-accion="jc-dia" data-f="${esc(x.fecha)}" aria-pressed="${x.fecha === J.dia}" aria-label="${x.dia}${x.hoy ? ', hoy' : ''}: ${esc((x.premios || []).map(premioTxt).join(' + '))}${x.racha ? ', pide racha' : ''}">
      <span class="n">${x.dia}</span>${icPremio(p, 'chico')}<span class="c">${esc(premioCorto(p))}${x.premios.length > 1 ? `<b>+${x.premios.length - 1}</b>` : ''}</span>${x.racha ? '<span class="lc-racha" aria-hidden="true"></span>' : ''}</button>`;
  }));
  return `<div class="caja-cab"><h3>${ic('target', 's16')}<span>${cap(MESES_L[M.mes - 1])} ${M.anio}</span></h3><span class="sub" id="asEst">toque un día para ver qué paga</span>
      <div class="der"><button type="button" class="btn icono chico" data-accion="jc-mes" data-d="-1" aria-label="Mes anterior">${ic('left', 's14')}</button><button type="button" class="btn icono chico" data-accion="jc-mes" data-d="1" aria-label="Mes siguiente">${ic('right', 's14')}</button></div></div>
    <div class="caja-cuerpo"><div class="lc-cal">${DIAS_C.map(x => `<span class="cab">${x}</span>`).join('')}${celdas.join('')}</div>
      <div class="jc-ley"><span><i class="o-fecha"></i>Sólo ese día</span><span><i class="o-semana_mes"></i>Semana del mes</span><span><i class="o-semana"></i>Día de la semana</span><span><i class="o-base"></i>Todos los días</span><span><i class="racha"></i>Pide racha</span></div></div>`;
}
function pagaHtml(J, x) {
  const k = claveOrigen(x.origen);
  return `<div class="jc-paga-p">${(x.premios || []).map(p => `<span class="jc-prem">${icPremio(p, 'chico')}${esc(premioTxt(p))}</span>`).join('')}</div>
    <p>${x.titulo ? `<b>«${esc(x.titulo)}»</b> · ` : ''}Lo paga ${pagaTxt(k, x)}.${x.racha && x.si_no ? ` Pide racha: si el jugador no marcó todos los días anteriores del mes, cobra ${esc(x.si_no.map(premioTxt).join(' + '))}.` : ''}</p>`;
}
function diaAsis(J) {
  const x = diaSel(J);
  if (!x) return `<div class="caja-cuerpo tenue" style="padding-top:16px">Elija un día del calendario.</div>`;
  const A = J.borr.asistencia, M = J.mes, o = claveOrigen(x.origen), al = alcanceSel(J, x), r = regla(A, al, x), ro = !J.d.puede_editar;
  const ops = alcances(x, M.dias.length).map(a => {
    const tiene = !!regla(A, a.k, x);
    return `<label class="radio ${a.k === al ? 'on' : ''}"><input type="radio" name="asAl" value="${a.k}" data-jc="as-alcance" ${a.k === al ? 'checked' : ''}>
      <span><b>${a.t}${a.k === o ? ' <span class="chip verde jc-chipc">paga este día</span>' : ''}</b><span>${a.s} · ${tiene ? 'tiene regla' : '<i>sin regla propia</i>'}</span></span></label>`;
  }).join('');
  return `<div class="caja-cab"><h3>${ic('gift', 's16')}${cap(DIAS_L[x.dow])} ${x.dia} de ${MESES_L[M.mes - 1]}</h3>${x.hoy ? '<span class="chip cian">hoy</span>' : ''}</div>
    <div class="caja-cuerpo lc-form">
      <div class="jc-paga" id="asPaga">${pagaHtml(J, x)}</div>
      <div><span class="lab" id="lbAl">${ro ? 'Las reglas que tocan este día' : 'Cambiar la regla de'}</span><div class="alcance" role="radiogroup" aria-labelledby="lbAl">${ops}</div></div>
      ${r ? edRegla(J, r, al) : sinRegla(J, al, x, o)}
    </div>`;
}
function edRegla(J, r, al) {
  const ro = !J.d.puede_editar, base = al === 'base', n = r.premios.length;
  return `<div class="jc-regla">
    <span class="lab">Premios <span class="muy-tenue">(${n} de 6)</span></span>
    <div class="jc-premios">${r.premios.map((p, i) => filaPremio(p, i, n, ro)).join('')}</div>
    ${!ro && n < 6 ? `<button type="button" class="btn chico" data-accion="jc-p-agregar">${ic('plus', 's14')}Agregar premio</button>` : ''}
    <label class="lc-campo"><span class="lab">Título del día · opcional</span><input class="lc-in" maxlength="40" data-jc="as-titulo" value="${esc(r.titulo || '')}" placeholder="Por ejemplo: Miércoles de plata"${dis(ro)}></label>
    ${base ? '' : `<label class="lc-check"><input type="checkbox" data-jc="as-racha" ${r.racha ? 'checked' : ''}${dis(ro)}><span><b>Sólo con racha</b><span>La cobra quien marcó todos los días anteriores del mes. Si no, paga la regla siguiente.</span></span></label>`}
    ${base || ro ? '' : `<div><button type="button" class="btn chico peligro" data-accion="jc-regla-quitar">${ic('x', 's14')}Quitar esta regla</button></div>`}
  </div>`;
}
function filaPremio(p, i, n, ro) {
  const item = p.rcoin == null;
  let det;
  if (!item) det = `<label class="jc-unid"><span class="sr">Rcoin del premio ${i + 1}</span>${imgRcoin('chico')}<input type="number" class="lc-in jc-rc" min="1" max="1000000" inputmode="numeric" data-jc="as-p-rcoin" data-i="${i}" value="${Number(p.rcoin) || 0}"${dis(ro)}><span>Rcoin</span></label>`;
  else {
    det = `<button type="button" class="jc-item" data-accion="jc-p-buscar" data-i="${i}" aria-haspopup="true" aria-expanded="false" aria-label="${p.item ? `Cambiar el ítem del premio ${i + 1}: ${esc(nomItem(p.item))}` : `Elegir el ítem del premio ${i + 1}`}"${dis(ro)}>${p.item ? icPremio(p, 'chico') : ''}<span>${p.item ? `${esc(nomItem(p.item))} <small>#${Number(p.item)}</small>` : 'Elegir ítem…'}</span>${ro ? '' : ic('search', 's14')}</button>`;
    /* lo que se gasta va POR CANTIDAD; la ropa, las alas y los sets, POR DÍAS. El servidor lo corrige solo si sabe;
       si el ítem pide días puntuales (7 / 30…), lo dice en el error y aquí se elige «Días». */
    if (p.item) det += `<div class="seg jc-forma" role="group" aria-label="Cómo se da el premio ${i + 1}"><button type="button" data-accion="jc-p-forma" data-i="${i}" data-f="cant" aria-pressed="${p.dias == null}"${dis(ro)}>Cantidad</button><button type="button" data-accion="jc-p-forma" data-i="${i}" data-f="dias" aria-pressed="${p.dias != null}"${dis(ro)}>Días</button></div>` + (p.dias != null
      ? `<label class="jc-unid"><span class="sr">Días que dura el premio ${i + 1}</span><input type="number" class="lc-num" min="0" max="365" inputmode="numeric" data-jc="as-p-dias" data-i="${i}" value="${Number(p.dias) || 0}"${dis(ro)}><span>días</span><small class="muy-tenue">0 = permanente</small></label>`
      : `<label class="jc-unid"><span class="sr">Cantidad del premio ${i + 1}</span><span aria-hidden="true">×</span><input type="number" class="lc-num" min="1" max="999" inputmode="numeric" data-jc="as-p-cant" data-i="${i}" value="${Number(p.cant) || 1}"${dis(ro)}></label>`);
  }
  return `<div class="jc-premio">
    <div class="seg" role="group" aria-label="Tipo del premio ${i + 1}"><button type="button" data-accion="jc-p-tipo" data-i="${i}" data-t="rcoin" aria-pressed="${!item}"${dis(ro)}>Rcoin</button><button type="button" data-accion="jc-p-tipo" data-i="${i}" data-t="item" aria-pressed="${item}"${dis(ro)}>Ítem</button></div>
    <div class="jc-premio-d">${det}</div>
    ${!ro && n > 1 ? `<button type="button" class="btn icono chico fantasma" data-accion="jc-p-quitar" data-i="${i}" aria-label="Quitar el premio ${i + 1}" title="Quitar">${ic('x', 's14')}</button>` : ''}
  </div>`;
}
function sinRegla(J, al, x, o) {
  const ro = !J.d.puede_editar, a = alcances(x, J.mes.dias.length).find(y => y.k === al);
  return `<div class="jc-sin">${ic('info', 's16')}<div><b>«${a ? a.t : ''}» no tiene regla propia.</b><span>Este día lo paga ${pagaTxt(o, x)}.</span>
    ${ro ? '' : `<div class="jc-sin-acc"><button type="button" class="btn chico prim" data-accion="jc-regla-crear">${ic('plus', 's14')}Crear esta regla</button><small>Empieza con los premios que paga hoy; después se cambian.</small></div>`}</div></div>`;
}
/* después de la previa: un ítem que el juego da POR DÍAS (ropa) o POR CANTIDAD lo decide el servidor */
function adoptarForma(A, L) {
  let cambio = false;
  const par = (ra, rl) => {
    if (!ra || !rl) return;
    (ra.premios || []).forEach((p, i) => {
      const q = (rl.premios || [])[i];
      if (!q || p.item == null || Number(p.item) !== Number(q.item)) return;
      if ('dias' in q && !('dias' in p)) { delete p.cant; p.dias = q.dias; cambio = true; } else if ('cant' in q && !('cant' in p)) { delete p.dias; p.cant = q.cant; cambio = true; }
    });
  };
  par(A.base, L.base);
  Object.keys(A.semana).forEach(k => par(A.semana[k], (L.semana || {})[k]));
  Object.keys(A.semana_mes).forEach(n => Object.keys(A.semana_mes[n]).forEach(k => par(A.semana_mes[n][k], ((L.semana_mes || {})[n] || {})[k])));
  Object.keys(A.fechas).forEach(f => par(A.fechas[f], (L.fechas || {})[f]));
  return cambio;
}
let asisReloj = null;
function programarPreviaAsis(ms = 450) {
  clearTimeout(asisReloj);
  const e = $('#asEst'); if (e) e.textContent = 'actualizando…';
  asisReloj = setTimeout(previaAsistencia, ms);
}
async function previaAsistencia() {
  const J = S.jc; if (!J || !J.borr.asistencia) return;
  const n = ++J.seq, mesAntes = J.mesVer;
  const r = await api('contenido/previa', { juego: J.jid, entorno: J.env, clave: 'asistencia', valor: J.borr.asistencia, mes: J.mesVer });
  if (S.jc !== J || n !== J.seq) return;
  let forma = false;
  if (!r.ok) {
    J.err.asistencia = (r.d && (r.d.error || r.d.texto)) || `Error ${r.status}`;
    if (J.mesVer !== (J.mes ? `${J.mes.anio}-${dos(J.mes.mes)}` : null) && J.mes) J.mesVer = `${J.mes.anio}-${dos(J.mes.mes)}`;
  } else {
    J.err.asistencia = null;
    forma = adoptarForma(J.borr.asistencia, r.d.valor || {});
    J.mes = r.d.mes; J.mesVer = `${r.d.mes.anio}-${dos(r.d.mes.mes)}`;
    nombresDe(J, r.d.mes);
    if (!J.mes.dias.some(x => x.fecha === J.dia)) { J.dia = ((J.mes.dias.find(x => x.hoy) || J.mes.dias[0]) || {}).fecha; J.alcance = null; forma = true; }
  }
  if (J.tab !== 'asistencia') return;
  const cal = $('#asCal'); if (cal) cal.innerHTML = calAsis(J);
  const er = $('#asErr'); if (er) er.innerHTML = errBox(J.err.asistencia);
  if (forma || mesAntes !== J.mesVer) repintarDia(J);
  else { const x = diaSel(J), p = $('#asPaga'); if (x && p) p.innerHTML = pagaHtml(J, x); }
  cambioJ();
}
/* repinta la caja del día sin perder el foco del campo donde se estaba escribiendo */
function repintarDia(J) {
  const c = $('#asDia'); if (!c) return;
  const a = document.activeElement, sel = a && c.contains(a) && a.dataset ? (a.dataset.jc ? `[data-jc="${a.dataset.jc}"]${a.dataset.i ? `[data-i="${a.dataset.i}"]` : ''}${a.type === 'radio' ? `[value="${a.value}"]` : ''}` : a.dataset.accion ? `[data-accion="${a.dataset.accion}"]${a.dataset.i ? `[data-i="${a.dataset.i}"]` : ''}${a.dataset.t ? `[data-t="${a.dataset.t}"]` : ''}${a.dataset.f ? `[data-f="${a.dataset.f}"]` : ''}` : null) : null;
  c.innerHTML = diaAsis(J);
  if (sel) { const f = c.querySelector(sel); if (f) f.focus(); }
}
function reglaActual(J) {
  const x = diaSel(J); if (!x) return {};
  const al = alcanceSel(J, x);
  return { x, al, r: regla(J.borr.asistencia, al, x) };
}
function previaAsis(J) {
  const M = J.mes, A = J.borr.asistencia;
  if (!M || !M.dias || !M.dias.length) return '<div class="lp-vacia">Sin calendario.</div>';
  const pri = M.dias[0].dow || 0, arte = ARTE.asis === true;
  const num = n => (arte ? `<span class="lp-num" aria-hidden="true">${String(n).split('').map(c => `<i style="background-position:${-10 * Number(c)}px 0"></i>`).join('')}</span>` : `<span class="lp-num txt">${n}</span>`);
  const celdas = Array.from({ length: pri }, () => '<span></span>').concat(M.dias.map(x => {
    const esp = !!(x.titulo || x.racha), p = (x.premios || [])[0];
    const pasado = !x.hoy && x.fecha < M.hoy, estado = x.hoy ? (esp ? 'amarillo_vivo' : 'naranja_vivo') : pasado ? 'oscuro' : esp ? 'oliva' : 'gris';
    return `<div class="lp-dia t-${estado} ${x.hoy ? 'hoy' : ''} ${x.fecha === J.dia ? 'sel' : ''}"${arte ? ` style="background-image:url('arte/asistencia-ticket_${estado}.png')"` : ''} title="${x.dia}: ${esc((x.premios || []).map(premioTxt).join(' + '))}">
      <div class="lp-cuerpo">${num(x.dia)}${x.racha ? '<span class="lp-fuego" aria-hidden="true"></span>' : ''}</div>
      <div class="lp-talon">${icPremio(p, 'mini')}<span>${esc(premioCorto(p))}</span></div></div>`;
  }));
  const x = diaSel(J);
  return `<div class="lp-asis ${arte ? 'con-arte' : 'sin-arte'} ${A.activa === false ? 'apagada' : ''}">
      <div class="lp-cab"><div><b>ASISTENCIA <span>· ${MESES_L[M.mes - 1]} ${M.anio}</span></b>
        <div class="lp-chips"><span>Tardías <b>${entre(A.tardias_mes, 0, 31)}</b> por mes</span>${A.activa === false ? '<span>Apagada</span>' : ''}</div></div></div>
      <div class="lp-sem">${DIAS_C.map(d => `<span>${d}</span>`).join('')}</div>
      <div class="lp-grilla">${celdas.join('')}</div>
      <div class="lp-pie"><span class="lp-btn">Marcar asistencia tardía</span><span class="lp-btn lleno">Marcar hoy</span></div>
    </div>
    ${x ? `<div class="lp-detalle"><small>DÍA ${x.dia}${x.titulo ? ` · ${esc(x.titulo)}` : ''}${x.racha ? ' · PIDE RACHA' : ''}</small>${(x.premios || []).map(p => `<span class="jc-prem">${icPremio(p, 'chico')}${esc(premioTxt(p))}</span>`).join('')}</div>` : ''}
    <p class="lp-nota">El mes como lo ve un jugador que todavía no marcó ningún día.</p>`;
}

/* ══════════════ RULETA ══════════════ */
const pesoTotal = R => (R.casillas || []).reduce((a, c) => a + (Number(c.prob) || 0), 0) + (Number((R.mayor || {}).prob) || 0);
function edRuleta(J) {
  const R = J.borr.ruleta, ro = !J.d.puede_editar, s = J.d.servidor, tot = pesoTotal(R), rc = R.precio_rcoin > 0;
  let kRopa = 0;
  const filas = (R.casillas || []).map((c, i) => filaCasilla(R, c, i, tot, ro, c.tipo === 'ropa' ? kRopa++ : -1)).join('');
  const m = R.mayor || {};
  return `<section class="caja"><div class="caja-cab"><h3>${ic('refresh', 's16')}Ruleta</h3><span class="sub">${cambiadoTxt((s.cambiado || {}).ruleta)}</span></div>
    <div class="caja-cuerpo lc-form">
      <label class="lc-check en-linea" style="align-self:flex-start"><input type="checkbox" data-jc="ru-activa" ${R.activa !== false ? 'checked' : ''}${dis(ro)}><span><b>Ruleta abierta</b></span></label>
      <div class="lc-fila">
        <label class="lc-campo"><span class="lab">Precio por giro</span><span class="jc-unid">${imgGorila('chico')}<input type="number" class="lc-in" min="1" max="100" inputmode="numeric" data-jc="ru-precio" value="${entre(R.precio, 1, 100)}"${dis(ro)}><span>monedas</span></span></label>
        <label class="lc-campo"><span class="lab">Sin monedas, el giro cuesta</span><span class="jc-unid">${imgRcoin('chico')}<input type="number" class="lc-in" min="0" max="1000000" inputmode="numeric" data-jc="ru-precio_rcoin" value="${entre(R.precio_rcoin, 0, 1000000)}"${dis(ro)}><span>Rcoin</span></span><small class="jc-hint">0 = sin monedas gorila no se gira</small></label>
        <label class="lc-campo"><span class="lab">La ropa dura</span><span class="jc-unid"><input type="number" class="lc-in" min="0" max="365" inputmode="numeric" data-jc="ru-dias_ropa" value="${entre(R.dias_ropa, 0, 365)}"${dis(ro)}><span>días</span></span><small class="jc-hint">0 = permanente</small></label>
      </div>
    </div></section>
    ${statsRuleta(s.ruleta_resumen)}
    <section class="caja"><div class="caja-cab"><h3>${ic('target', 's16')}Casillas <span class="muy-tenue" style="font:500 12.5px var(--sans)">${(R.casillas || []).length} de 16</span></h3>
      <span class="sub">El <b>peso</b> decide cuánto sale cada una: su porcentaje es el peso sobre el total.</span></div>
      <div class="jc-cas" role="list">
        <div class="jc-cas-cab ${rc ? 'con-rc' : ''}" aria-hidden="true"><span>#</span><span>Premio</span><span>Peso</span><span>Sale</span>${rc ? '<span>Modo Rcoin</span>' : ''}<span></span></div>
        ${filas}
        <div class="jc-casilla mayor ${rc ? 'con-rc' : ''}" role="listitem"><span class="jc-cn">★</span>
          <div class="jc-cd"><b>Premio mayor</b><small>${J.borr.ruleta_mayor ? `${J.borr.ruleta_mayor.piezas.length} premios en la lista (auras, monturas…): se cambian abajo, en «Premios mayores»` : `${Number(s.ruleta_mayor_total) || 0} premios en la lista (auras, monturas…): se cambian en el juego`}</small></div>
          <label class="jc-peso"><span class="sr">Peso del premio mayor</span><input type="number" class="lc-in corto" min="0" max="1000" inputmode="numeric" data-jc="ru-mayor-prob" value="${entre(m.prob, 0, 1000)}"${dis(ro)}></label>
          <span class="jc-pct" data-pct="mayor">${pct(m.prob, tot)}</span>${rc ? '<span></span>' : ''}<span class="jc-ord"></span></div>
      </div>
      <div class="pie-tabla">${ro ? '<span></span>' : `<button type="button" class="btn chico" data-accion="jc-ru-agregar" ${(R.casillas || []).length >= 16 ? 'disabled' : ''}>${ic('plus', 's14')}Agregar casilla</button>`}<span id="ruTot">${totRuleta(R)}</span></div>
      ${rc ? `<p class="jc-nota" style="margin:0 16px 14px">${ic('info', 's14')} <b>Modo Rcoin:</b> cuando el jugador gira con Rcoin, la casilla marcada se vuelve una prenda simple más (con su mismo peso).</p>` : ''}
    </section>
    <section class="caja"><div class="caja-cab"><h3>${ic('crown', 's16')}Premio mayor</h3><span class="sub">${Number(m.prob) > 0 ? `sale ${pct(m.prob, tot)} de las veces, sin contar la suerte` : 'apagado: peso 0'}</span></div>
      <div class="caja-cuerpo lc-form">
        <div class="lc-fila">
          <label class="lc-campo"><span class="lab">El premio mayor dura</span><span class="jc-unid"><input type="number" class="lc-in" min="0" max="365" inputmode="numeric" data-jc="ru-mayor-dias" value="${entre(m.dias, 0, 365)}"${dis(ro)}><span>días</span></span><small class="jc-hint">0 = permanente</small></label>
          <label class="lc-campo"><span class="lab">La suerte sube desde</span><span class="jc-unid">${imgRcoin('chico')}<input type="number" class="lc-in" min="0" max="10000000" inputmode="numeric" data-jc="ru-mayor-suerte_desde" value="${entre(m.suerte_desde, 0, 10000000)}"${dis(ro)}><span>Rcoin</span></span></label>
          <label class="lc-campo"><span class="lab">Y sale seguro en</span><span class="jc-unid">${imgRcoin('chico')}<input type="number" class="lc-in" min="0" max="10000000" inputmode="numeric" data-jc="ru-mayor-suerte_tope" value="${entre(m.suerte_tope, 0, 10000000)}"${dis(ro)}><span>Rcoin</span></span><small class="jc-hint">0 = sin suerte creciente</small></label>
        </div>
        <p class="jc-nota">${ic('info', 's14')} La <b>suerte creciente</b> cuenta el Rcoin que cada personaje pagó en la ruleta desde su último premio mayor (las monedas gorila no cuentan). Pasado el primer número, su probabilidad sube hasta que el premio sale seguro.</p>
      </div></section>
    <div id="ruErr">${errBox(J.err.ruleta)}</div>
    ${edRopa(J)}${edMayor(J)}`;
}
function filaCasilla(R, c, i, tot, ro, k) {
  const rc = R.precio_rcoin > 0, n = R.casillas.length;
  const montos = Array.isArray(R.rcoin_sin_ropa) && R.rcoin_sin_ropa.length ? R.rcoin_sin_ropa : [0];
  const tipo = c.tipo === 'rcoin' ? 'rcoin' : c.nivel === 'detallada' ? 'detallada' : 'simple';
  const det = c.tipo === 'rcoin'
    ? `<label class="jc-unid"><span class="sr">Rcoin de la casilla ${i + 1}</span>${imgRcoin('chico')}<input type="number" class="lc-in corto" min="1" max="100000" inputmode="numeric" data-jc="ru-monto" data-i="${i}" value="${entre(c.monto, 0, 100000)}"${dis(ro)}><span>Rcoin</span></label>`
    : `<label class="jc-unid jc-sinropa" title="Lo que paga esta casilla cuando el personaje ya tiene toda la ropa"><span>Sin ropa para darle, paga</span><input type="number" class="lc-in corto" min="1" max="100000" inputmode="numeric" data-jc="ru-sinropa" data-k="${k}" value="${entre(montos[Math.min(k, montos.length - 1)], 0, 100000)}"${dis(ro || k >= 8)} aria-label="Rcoin que paga la casilla ${i + 1} cuando el personaje ya tiene toda la ropa"><span>Rcoin</span></label>`;
  return `<div class="jc-casilla ${c.tipo} ${rc ? 'con-rc' : ''}" role="listitem">
    <span class="jc-cn">${i + 1}</span>
    <div class="jc-cd"><label class="jc-tipo"><span class="sr">Qué da la casilla ${i + 1}</span><select class="sel" data-jc="ru-tipo" data-i="${i}"${dis(ro)}><option value="rcoin" ${tipo === 'rcoin' ? 'selected' : ''}>Rcoin</option><option value="simple" ${tipo === 'simple' ? 'selected' : ''}>Ropa simple</option><option value="detallada" ${tipo === 'detallada' ? 'selected' : ''}>Ropa detallada</option></select></label>${det}</div>
    <label class="jc-peso"><span class="sr">Peso de la casilla ${i + 1}</span><input type="number" class="lc-in corto" min="0" max="1000" inputmode="numeric" data-jc="ru-prob" data-i="${i}" value="${entre(c.prob, 0, 1000)}"${dis(ro)}></label>
    <span class="jc-pct" data-pct="${i}">${pct(c.prob, tot)}</span>
    ${rc ? (c.tipo === 'rcoin' ? `<label class="jc-rcm"><input type="radio" name="ruRc" data-jc="ru-rc" value="${i}" ${R.rcoin_casilla === i ? 'checked' : ''}${dis(ro)}><span class="sr">En el modo Rcoin, la casilla ${i + 1} se vuelve ropa</span><span aria-hidden="true" class="rc-corto">${R.rcoin_casilla === i ? 'ropa' : ''}</span><span aria-hidden="true" class="rc-largo">${R.rcoin_casilla === i ? 'En el modo Rcoin se vuelve ropa' : 'Volverla ropa en el modo Rcoin'}</span></label>` : '<span></span>') : ''}
    <span class="jc-ord">${ro ? '' : `<button type="button" class="btn icono chico fantasma" data-accion="jc-ru-mover" data-i="${i}" data-d="-1" aria-label="Subir la casilla ${i + 1}" ${i ? '' : 'disabled'}>${ic('up', 's14')}</button><button type="button" class="btn icono chico fantasma" data-accion="jc-ru-mover" data-i="${i}" data-d="1" aria-label="Bajar la casilla ${i + 1}" ${i < n - 1 ? '' : 'disabled'}>${ic('down', 's14')}</button><button type="button" class="btn icono chico fantasma" data-accion="jc-ru-quitar" data-i="${i}" aria-label="Quitar la casilla ${i + 1}" ${n > 2 ? '' : 'disabled'}>${ic('x', 's14')}</button>`}</span>
  </div>`;
}
const totRuleta = R => { const t = pesoTotal(R); return t ? `Peso total: <b class="num">${miles(t)}</b>` : '<b style="color:var(--red)">Todas las casillas tienen peso 0</b>'; };
function statsRuleta(rs) {
  rs = rs || {};
  const t = rs.total || {}, d = rs.ultimas_24h || {}, ropa = rs.ropa || {};
  const it = [['Giros', 'giros'], ['Monedas gorila gastadas', 'monedas'], ['Rcoin cobrado por giros', 'rcoin_cobrado'], ['Rcoin entregado en premios', 'rcoin'], ['Prendas entregadas', 'prendas']];
  return `<section class="jc-stats" aria-label="La ruleta en números">${it.map(([n, k]) => `<div><span>${n}</span><b class="num">${miles(t[k])}</b><small>${miles(d[k])} en las últimas 24 h</small></div>`).join('')}</section>
    ${ropa.chico != null ? `<p class="jc-nota" style="margin:-4px 2px 14px">${ic('shirt', 's14')} Ropa en la ruleta: <b>${miles(ropa.chico)}</b> prendas para chico y <b>${miles(ropa.chica)}</b> para chica.</p>` : ''}`;
}
function actualizarPcts(J) {
  const R = J.borr.ruleta, tot = pesoTotal(R);
  $$('[data-pct]').forEach(el => { const k = el.dataset.pct; el.textContent = pct(k === 'mayor' ? (R.mayor || {}).prob : (R.casillas[Number(k)] || {}).prob, tot); });
  const t = $('#ruTot'); if (t) t.innerHTML = totRuleta(R);
}
/* la rueda como la arma el juego (ruleta.rueda): casillas IGUALES; en el modo Rcoin la marcada es una prenda más; el mayor al final */
function ruedaDe(R, modo) {
  const cas = (R.casillas || []).map(c => Object.assign({}, c));
  if (modo === 'rcoin' && R.precio_rcoin > 0 && cas[R.rcoin_casilla] && cas[R.rcoin_casilla].tipo === 'rcoin') cas[R.rcoin_casilla] = { tipo: 'ropa', nivel: 'simple', prob: cas[R.rcoin_casilla].prob, extra: true };
  if (Number((R.mayor || {}).prob) > 0) cas.push({ tipo: 'mayor', prob: Number(R.mayor.prob) });
  return cas;
}
function previaRuleta(J) {
  const R = J.borr.ruleta, modo = R.precio_rcoin > 0 ? J.modoRueda : 'gorila', cas = ruedaDe(R, modo), n = cas.length || 1;
  const W = 300, c0 = W / 2, rr = 136, paso = 360 / n, tot = cas.reduce((a, c) => a + (Number(c.prob) || 0), 0);
  const rad = g => (g - 90) * Math.PI / 180, pt = (g, r) => `${(c0 + r * Math.cos(rad(g))).toFixed(1)} ${(c0 + r * Math.sin(rad(g))).toFixed(1)}`;
  const fs = n <= 8 ? 1 : n <= 12 ? .8 : .66;
  let segs = '', txt = '';
  cas.forEach((c, i) => {
    const a0 = i * paso - paso / 2, a1 = a0 + paso;
    const col = c.tipo === 'mayor' ? '#a8740f' : c.tipo === 'ropa' ? (c.nivel === 'detallada' ? '#7a2d6b' : '#5c2a63') : (i % 2 ? '#2b1f45' : '#3a2a5c');
    segs += `<path d="M${c0} ${c0}L${pt(a0, rr)}A${rr} ${rr} 0 0 1 ${pt(a1, rr)}Z" fill="${col}" stroke="rgba(255,215,106,.55)" stroke-width="2"/>`;
    const g = `transform="rotate(${(i * paso).toFixed(2)} ${c0} ${c0})"`;
    if (c.tipo === 'rcoin') txt += `<g ${g}><text x="${c0}" y="${c0 - rr + 30 * fs}" class="lp-r-monto" style="font-size:${20 * fs}px">${esc(corto(c.monto))}</text><image href="arte/moneda-rcoin.png" x="${c0 - 9 * fs}" y="${c0 - rr + 36 * fs}" width="${18 * fs}" height="${18 * fs}"/></g>`;
    else txt += `<g ${g}><use href="#i-${c.tipo === 'mayor' ? 'crown' : 'shirt'}" x="${c0 - 12 * fs}" y="${c0 - rr + 12 * fs}" width="${24 * fs}" height="${24 * fs}" fill="none" stroke="${c.tipo === 'mayor' ? '#fff1a8' : '#ff9ccb'}" stroke-width="1.6"/><text x="${c0}" y="${c0 - rr + 50 * fs}" class="lp-r-ropa ${c.tipo === 'mayor' ? 'mayor' : ''}" style="font-size:${(c.tipo === 'mayor' ? 9 : 10.5) * fs}px">${c.tipo === 'mayor' ? '★ MAYOR' : c.nivel === 'detallada' ? '★ ROPA' : 'ROPA'}</text></g>`;
  });
  const etiqueta = c => (c.tipo === 'mayor' ? '★ Premio mayor' : c.tipo === 'ropa' ? (c.extra ? 'Ropa simple (modo Rcoin)' : c.nivel === 'detallada' ? 'Ropa detallada' : 'Ropa simple') : `${miles(c.monto)} Rcoin`);
  return `<div class="lp-ruleta ${R.activa === false ? 'cerrada' : ''}">
      <div class="lp-r-titulo">RULETA <span>${modo === 'rcoin' ? `${imgRcoin('mini')} ${miles(R.precio_rcoin)} / giro` : `${imgGorila('mini')} ${entre(R.precio, 1, 100)} / giro`}</span></div>
      ${R.precio_rcoin > 0 ? `<div class="seg lp-r-modo" role="group" aria-label="Ver la rueda"><button type="button" data-accion="jc-ru-modo" data-m="gorila" aria-pressed="${modo === 'gorila'}">Con monedas gorila</button><button type="button" data-accion="jc-ru-modo" data-m="rcoin" aria-pressed="${modo === 'rcoin'}">Con Rcoin</button></div>` : ''}
      <svg viewBox="0 0 ${W} ${W + 8}" class="lp-rueda" role="img" aria-label="La rueda con ${cas.length} casillas"><circle cx="${c0}" cy="${c0}" r="${rr + 5}" fill="#ffd76a"/>${segs}${txt}
        <circle cx="${c0}" cy="${c0}" r="27" fill="#0b0e14" stroke="#e3bb67" stroke-width="3"/><text x="${c0}" y="${c0 + 4}" text-anchor="middle" class="lp-r-girar">GIRAR</text>
        <path d="M${c0 - 10} 2 L${c0 + 10} 2 L${c0} 22 Z" fill="#fff" stroke="#0b0e14" stroke-width="1.5"/></svg>
      ${R.activa === false ? '<div class="lp-r-cerrada">Cerrada por ahora</div>' : ''}
      <ul class="lp-r-ley">${cas.map((c, i) => `<li><i style="background:${c.tipo === 'mayor' ? '#a8740f' : c.tipo === 'ropa' ? (c.nivel === 'detallada' ? '#7a2d6b' : '#5c2a63') : (i % 2 ? '#2b1f45' : '#3a2a5c')}"></i>${etiqueta(c)}<b class="num">${pct(c.prob, tot)}</b></li>`).join('')}</ul>
    </div>
    <p class="lp-nota">Las casillas se ven del mismo tamaño; lo que sale lo decide el peso. Cada casilla de ropa muestra la próxima prenda que ese personaje todavía no tiene.</p>`;
}
let ruReloj = null;
function programarPreviaRuleta() {
  clearTimeout(ruReloj);
  ruReloj = setTimeout(async () => {
    const J = S.jc; if (!J || !J.borr.ruleta) return;
    const local = errRuleta(J.borr.ruleta);
    if (local) { J.err.ruleta = local; } else {
      const n = ++J.seq;
      const r = await api('contenido/previa', { juego: J.jid, entorno: J.env, clave: 'ruleta', valor: J.borr.ruleta });
      if (S.jc !== J || n !== J.seq) return;
      J.err.ruleta = r.ok ? null : (r.d && (r.d.error || r.d.texto)) || `Error ${r.status}`;
    }
    const e = $('#ruErr'); if (e) e.innerHTML = errBox(J.err.ruleta);
  }, 500);
}
function errRuleta(R) {
  const cs = R.casillas || [];
  if (cs.length < 2 || cs.length > 16) return 'La ruleta necesita entre 2 y 16 casillas.';
  if (!cs.reduce((a, c) => a + (Number(c.prob) || 0), 0)) return 'Todas las casillas tienen peso 0: alguna tiene que poder salir.';
  if (R.precio_rcoin > 0 && (cs[R.rcoin_casilla] || {}).tipo !== 'rcoin') return 'En el modo Rcoin, la casilla que se vuelve ropa tiene que ser una de Rcoin.';
  const m = R.mayor || {};
  if (m.suerte_tope && m.suerte_tope <= m.suerte_desde) return 'Premio mayor: «sale seguro en» tiene que ser más que «la suerte sube desde» (o 0).';
  return null;
}

/* ══════════════ ★ 02-dic · ESCALERA DE ROPA y PREMIOS MAYORES (en la pestaña Ruleta) y la LUCKY STAR ══════════════
   Tres claves nuevas del juego (`ruleta_ropa`, `ruleta_mayor`, `lucky_star`), cada una su propia parte del borrador:
   se publica sola y su error se ve debajo de ella. Lo que el GET agrega para mirar (los nombres y los % de la Lucky
   Star) no entra al borrador: el % se calcula aquí, en vivo. `fuera` del premio mayor viaja tal cual.
   Un server sin estas claves no las muestra; sin Lucky Star, su pestaña lo dice. */
const CLAVES_NUEVAS = ['ruleta_ropa', 'ruleta_mayor', 'lucky_star'];
const tabDe = k => (k === 'ruleta_ropa' || k === 'ruleta_mayor' ? 'ruleta' : k);
JC_TABS.ruleta_ropa = ['Escalera de ropa', 'shirt'];
JC_TABS.ruleta_mayor = ['Premios mayores', 'crown'];
JC_TABS.lucky_star = ['Lucky Star', 'star'];
const RR_MAX = 600;
const RR_NIVELES = [['simple', 'Simple'], ['detallada', 'Detallada']];
const sexoRr = x => (x === 2 ? 'chica' : 'chico');
const RM_TIPOS = ['aura', 'montura', 'largada', 'pareja', 'sala'];
const LK_NIVELES = [['bronce', '🥉', 'Bronce'], ['plata', '🥈', 'Plata'], ['oro', '🥇', 'Oro']];
const LK_TIPOS = [['rcoin', 'Rcoin'], ['exp', 'EXP'], ['item', 'Prenda'], ['set', 'Set']];
const LK_SEXOS = [[-1, 'Cualquiera'], [0, 'Chico'], [1, 'Chica']];

function ponerRopa(J, v) {
  return { piezas: ((v && v.piezas) || []).map(p => {
    const item = Number(p.item) || 0;
    if (item && p.nombre) J.nombres[item] = p.nombre;
    return { item, sexo: Number(p.sexo) === 2 ? 2 : 1, nombre: String(p.nombre || ''), nivel: p.nivel === 'detallada' ? 'detallada' : 'simple' };
  }) };
}
function ponerMayor(J, v) {
  const M = { piezas: ((v && v.piezas) || []).map(p => {
    const item = Number(p.item) || 0;
    if (item && p.nombre && !J.nombres[item]) J.nombres[item] = p.nombre;
    return { item, nombre: String(p.nombre || ''), tipo: String(p.tipo || '') };
  }) };
  if (v && v.fuera !== undefined) M.fuera = clon(v.fuera);
  return M;
}
/* una fila de la Lucky Star con SÓLO lo que se edita (y lo que pide su tipo) */
function limpioLk(p) {
  const tipo = LK_TIPOS.some(t => t[0] === p.tipo) ? p.tipo : 'rcoin', f = { tipo };
  if (tipo === 'rcoin' || tipo === 'exp') f.valor = Math.max(0, Math.round(Number(p.valor) || 0));
  else if (tipo === 'item') f.item = Number(p.item) || 0;
  else f.items = (Array.isArray(p.items) ? p.items : []).map(Number).filter(Boolean);
  f.dias = Math.max(0, Math.round(Number(p.dias) || 0));
  const sx = Number(p.sexo);
  f.sexo = sx === 0 || sx === 1 ? sx : -1;
  f.chance = Math.max(0, Math.round(Number(p.chance) || 0));
  return f;
}
function ponerLucky(J, v) {
  const L = {};
  LK_NIVELES.forEach(([n]) => {
    L[n] = (Array.isArray(v && v[n]) ? v[n] : []).map(p => {
      if (p.item && p.nombre) J.nombres[Number(p.item)] = p.nombre;
      if (Array.isArray(p.items) && Array.isArray(p.nombres)) p.items.forEach((it, i) => { if (p.nombres[i]) J.nombres[Number(it)] = p.nombres[i]; });
      return limpioLk(p);
    });
  });
  return L;
}
const tipoMayor = nom => (/montura/i.test(nom) ? 'montura' : /pareja/i.test(nom) ? 'pareja' : /ceremonia|largada/i.test(nom) ? 'largada' : /\bsala\b/i.test(nom) ? 'sala' : 'aura');
const botonesOrden = (accion, i, arriba, abajo, que) => `<span class="jc-ord">
    <button type="button" class="btn icono chico fantasma" data-accion="${accion}-mover" data-i="${i}" data-d="-1" aria-label="Subir ${que}" ${arriba ? '' : 'disabled'}>${ic('up', 's14')}</button>
    <button type="button" class="btn icono chico fantasma" data-accion="${accion}-mover" data-i="${i}" data-d="1" aria-label="Bajar ${que}" ${abajo ? '' : 'disabled'}>${ic('down', 's14')}</button>
    <button type="button" class="btn icono chico fantasma" data-accion="${accion}-quitar" data-i="${i}" aria-label="Quitar ${que}">${ic('x', 's14')}</button></span>`;

/* ── la escalera de ropa: por sexo (chico 1 · chica 2) y nivel; arriba = se da primero ── */
function edRopa(J) {
  const E = J.borr.ruleta_ropa, s = J.d.servidor || {};
  if (!E) return '';
  const ro = !J.d.puede_editar, sx = J.rrSexo === 2 ? 2 : 1;
  const cuenta = x => E.piezas.filter(p => p.sexo === x).length;
  const lista = n => {
    const filas = [];
    E.piezas.forEach((p, i) => { if (p.sexo === sx && p.nivel === n) filas.push([p, i]); });
    return `<div class="jc-rr-col"><div class="jc-rr-cab"><b>${n === 'detallada' ? 'Detallada' : 'Simple'}</b><span class="muy-tenue">${filas.length} ${filas.length === 1 ? 'prenda' : 'prendas'}</span></div>
      ${filas.length ? `<ol class="jc-rr-lista">${filas.map(([p, i], k) => filaRopa(p, i, k, filas.length, ro)).join('')}</ol>` : '<p class="tenue jc-rr-vacia">Ninguna prenda en este nivel.</p>'}
      ${ro ? '' : `<div><button type="button" class="btn chico" data-accion="jc-rr-agregar" data-n="${n}" aria-haspopup="true" aria-expanded="false"${E.piezas.length >= RR_MAX ? ' disabled' : ''}>${ic('plus', 's14')}Agregar prenda</button></div>`}</div>`;
  };
  return `<section class="caja" id="rrCaja"><div class="caja-cab"><h3>${ic('shirt', 's16')}Escalera de ropa <span class="muy-tenue" style="font:500 12.5px var(--sans)">${E.piezas.length} de ${RR_MAX}</span></h3><span class="sub">${cambiadoTxt((s.cambiado || {}).ruleta_ropa)}</span></div>
    <div class="caja-cuerpo lc-form">
      <p class="jc-nota">${ic('info', 's14')} Una casilla de ropa da la <b>primera</b> prenda de su nivel que el personaje todavía no tiene: el orden importa (arriba = se da primero). A cada personaje sólo le tocan las de su sexo.</p>
      <div class="seg" role="group" aria-label="Escalera de">${[1, 2].map(x => `<button type="button" data-accion="jc-rr-sexo" data-v="${x}" aria-pressed="${x === sx}">${cap(sexoRr(x))} <small class="muy-tenue">${cuenta(x)}</small></button>`).join('')}</div>
      <div class="jc-rr-cols">${lista('simple')}${lista('detallada')}</div>
      ${ro ? '' : `<details class="jc-rr-pegar"${J.rrPegar ? ' open' : ''}><summary>Reemplazar toda la escalera de ${sexoRr(sx)}</summary>
        <p class="jc-nota">Un código de ítem por línea, en orden. Una línea «simple» o «detallada» cambia el nivel de las que siguen (también vale «300150 d» en la misma línea). Reemplaza <b>sólo</b> las de ${sexoRr(sx)}; llega a los jugadores al publicar.</p>
        <label><span class="sr">Códigos de la escalera nueva</span><textarea class="area" rows="6" data-jc="rr-pegar" spellcheck="false" placeholder="simple&#10;300101&#10;300102&#10;detallada&#10;300150">${esc(J.rrPegar || '')}</textarea></label>
        <div class="jc-rr-pegar-acc"><button type="button" class="btn chico prim" data-accion="jc-rr-pegar"${J.rrPegando ? ' disabled' : ''}>${J.rrPegando ? 'Buscando los nombres…' : 'Reemplazar'}</button><span id="rrPegarInf" role="status">${esc(J.rrPegarInf || '')}</span></div>
      </details>`}
      <div id="err-ruleta_ropa">${errBox(J.err.ruleta_ropa)}</div>
    </div></section>`;
}
function filaRopa(p, i, k, n, ro) {
  const nom = p.nombre || nomItem(p.item);
  return `<li class="jc-rr-fila"><span class="n">${k + 1}</span>${icPremio({ item: p.item, dias: 0 }, 'chico')}<span class="nom" title="${esc(nom)}">${esc(nom)} <small>#${Number(p.item)}</small></span>
    ${ro ? '' : `<label><span class="sr">Nivel de ${esc(nom)}</span><select class="sel" data-jc="rr-nivel" data-i="${i}">${RR_NIVELES.map(([v, t]) => `<option value="${v}"${p.nivel === v ? ' selected' : ''}>${t}</option>`).join('')}</select></label>${botonesOrden('jc-rr', i, k > 0, k < n - 1, esc(nom))}`}</li>`;
}
/* «300101», «300150 d», y las líneas «simple» / «detallada» que cambian el nivel de las que siguen */
function leerPegado(txt) {
  let nivel = 'simple';
  const out = [], malas = [];
  String(txt || '').split(/\r?\n/).forEach((l, n) => {
    const t = l.trim().toLowerCase();
    if (!t || t[0] === '#') return;
    if (/^(simples?|s)\s*:?$/.test(t)) { nivel = 'simple'; return; }
    if (/^(detalladas?|d)\s*:?$/.test(t)) { nivel = 'detallada'; return; }
    const m = /^(\d{1,9})(?:[\s,;]+(simples?|detalladas?|s|d))?(?:[\s,;].*)?$/.exec(t);
    if (!m || !Number(m[1])) { malas.push(n + 1); return; }
    out.push({ item: Number(m[1]), nivel: m[2] ? (m[2][0] === 'd' ? 'detallada' : 'simple') : nivel });
  });
  return { out, malas };
}
async function pegarRopa(J) {
  const E = J.borr.ruleta_ropa; if (!E || J.rrPegando) return;
  const sx = J.rrSexo === 2 ? 2 : 1, { out, malas } = leerPegado(J.rrPegar);
  const avisar = t => { J.rrPegarInf = t; const e = $('#rrPegarInf'); if (e) e.textContent = t; };
  if (malas.length) return avisar(`No entiendo ${malas.length === 1 ? 'la línea' : 'las líneas'} ${malas.slice(0, 8).join(', ')}${malas.length > 8 ? '…' : ''}: cada una lleva un código de ítem.`);
  if (!out.length) return avisar('Pegue al menos un código de ítem.');
  const vistos = new Set(), rep = out.filter(x => vistos.has(x.item) || !vistos.add(x.item)).map(x => x.item);
  if (rep.length) return avisar(`Repetido: ${[...new Set(rep)].slice(0, 8).join(', ')}. Cada prenda va una sola vez.`);
  const otros = E.piezas.filter(p => p.sexo !== sx);
  if (otros.length + out.length > RR_MAX) return avisar(`Con las de ${sexoRr(3 - sx)} serían ${otros.length + out.length}: el máximo es ${RR_MAX}.`);
  /* el nombre de cada código, del catálogo del juego (también confirma que existe) */
  J.rrPegando = true; pintarCuerpoJ();
  const faltan = [...vistos].filter(it => !J.nombres[it]), noEsta = [];
  let idx = 0, fallo = null;
  const uno = async () => {
    while (idx < faltan.length && !fallo) {
      const it = faltan[idx++];
      const r = await api(`contenido/items?juego=${encodeURIComponent(J.jid)}&entorno=${J.env}&q=${it}`);
      if (!r.ok) { fallo = errTxt(r); return; }
      const x = (r.d.items || []).find(y => Number(y.item) === it);
      if (x) J.nombres[it] = x.nombre; else noEsta.push(it);
    }
  };
  await Promise.all([uno(), uno(), uno(), uno()]);
  if (S.jc !== J) return;
  J.rrPegando = false;
  if (fallo) J.rrPegarInf = `No se pudieron buscar los nombres: ${fallo}`;
  else if (noEsta.length) J.rrPegarInf = `No están en el catálogo del juego: ${noEsta.slice(0, 8).join(', ')}${noEsta.length > 8 ? '…' : ''}. No se cambió nada.`;
  else {
    E.piezas = otros.concat(out.map(x => ({ item: x.item, sexo: sx, nombre: J.nombres[x.item] || '', nivel: x.nivel })));
    const d = out.filter(x => x.nivel === 'detallada').length;
    J.rrPegarInf = `Listo: ${out.length} prendas de ${sexoRr(sx)} (${out.length - d} ${out.length - d === 1 ? 'simple' : 'simples'}, ${d} ${d === 1 ? 'detallada' : 'detalladas'}). Falta publicar.`;
    J.rrPegar = '';
    programarPreviaClave('ruleta_ropa', 0);
  }
  pintarCuerpoJ('[data-accion="jc-rr-pegar"]');
  cambioJ();
}

/* ── los premios mayores: la lista en orden (el primero que el personaje no tiene) ── */
function edMayor(J) {
  const M = J.borr.ruleta_mayor, s = J.d.servidor || {};
  if (!M) return '';
  const ro = !J.d.puede_editar, n = M.piezas.length, nf = M.fuera && typeof M.fuera === 'object' ? Object.keys(M.fuera).length : 0;
  const tipos = [...new Set([...RM_TIPOS, ...M.piezas.map(p => p.tipo).filter(Boolean)])];
  return `<section class="caja" id="rmCaja"><div class="caja-cab"><h3>${ic('crown', 's16')}Premios mayores <span class="muy-tenue" style="font:500 12.5px var(--sans)">${n}</span></h3><span class="sub">${cambiadoTxt((s.cambiado || {}).ruleta_mayor)}</span></div>
    <div class="caja-cuerpo lc-form">
      <p class="jc-nota">${ic('info', 's14')} Cuando sale el premio mayor, el personaje recibe el primero de esta lista que todavía no tiene (es la misma para chicos y chicas).${nf ? ` Hay ${nf} ${nf === 1 ? 'premio' : 'premios'} fuera de la lista (ya no salen): quedan como están.` : ''}</p>
      ${n ? `<ol class="jc-rm-lista">${M.piezas.map((p, i) => filaMayor(p, i, n, ro, tipos)).join('')}</ol>` : '<p class="tenue">La lista está vacía: el premio mayor no tiene nada para dar.</p>'}
      ${ro ? '' : `<div><button type="button" class="btn chico" data-accion="jc-rm-agregar" aria-haspopup="true" aria-expanded="false">${ic('plus', 's14')}Agregar premio mayor</button></div>`}
      <div id="err-ruleta_mayor">${errBox(J.err.ruleta_mayor)}</div>
    </div></section>`;
}
function filaMayor(p, i, n, ro, tipos) {
  return `<li class="jc-rm-fila"><span class="n">${i + 1}</span>
    <button type="button" class="jc-item" data-accion="jc-rm-buscar" data-i="${i}" aria-haspopup="true" aria-expanded="false" aria-label="Cambiar el ítem del premio mayor ${i + 1}: ${esc(nomItem(p.item))}"${dis(ro)}>${icPremio({ item: p.item }, 'chico')}<span>${esc(nomItem(p.item))} <small>#${Number(p.item)}</small></span>${ro ? '' : ic('search', 's14')}</button>
    <label class="jc-rm-nom"><span class="sr">Nombre que se ve del premio mayor ${i + 1}</span><input class="lc-in" maxlength="60" data-jc="rm-nombre" data-i="${i}" value="${esc(p.nombre)}" placeholder="Nombre que se ve"${dis(ro)}></label>
    <label><span class="sr">Tipo del premio mayor ${i + 1}</span><select class="sel" data-jc="rm-tipo" data-i="${i}"${dis(ro)}>${tipos.map(t => `<option value="${esc(t)}"${p.tipo === t ? ' selected' : ''}>${esc(cap(t))}</option>`).join('')}</select></label>
    ${ro ? '' : botonesOrden('jc-rm', i, i > 0, i < n - 1, `el premio mayor ${i + 1}`)}</li>`;
}

/* ── la Lucky Star: bronce · plata · oro; en cada nivel sale UNO, por su chance (un peso) ── */
const lkVe = (p, sx) => p.sexo === -1 || p.sexo === sx;
const lkPcts = (F, sx) => { const tot = F.reduce((a, p) => a + (lkVe(p, sx) ? p.chance : 0), 0); return F.map(p => (lkVe(p, sx) ? pct(p.chance, tot) : '—')); };
const lkF = (J, n) => (J.borr.lucky_star && LK_NIVELES.some(x => x[0] === n) ? J.borr.lucky_star[n] : null);
const pctLkHtml = (pc, pa) => `<span>Chico <b class="num">${pc}</b></span><span>Chica <b class="num">${pa}</b></span>`;
function totLk(F) {
  const t = sx => F.reduce((a, p) => a + (lkVe(p, sx) ? p.chance : 0), 0), c = t(0), a = t(1);
  if (!F.length) return 'Sin premios: este nivel no da nada.';
  if (!c || !a) return `<b style="color:var(--red)">A ${!c && !a ? 'nadie' : !c ? 'un chico' : 'una chica'} no le puede salir nada en este nivel</b>`;
  return `Chance total: chico <b class="num">${miles(c)}</b> · chica <b class="num">${miles(a)}</b>`;
}
function lkTxt(p) {
  const d = p.dias ? ` · ${p.dias} días` : ' · permanente';
  if (p.tipo === 'rcoin') return `${miles(p.valor)} Rcoin`;
  if (p.tipo === 'exp') return `${miles(p.valor)} EXP`;
  if (p.tipo === 'item') return (p.item ? nomItem(p.item) : 'Prenda sin elegir') + d;
  return `Set de ${p.items.length} ${p.items.length === 1 ? 'prenda' : 'prendas'}` + d;
}
function edLucky(J) {
  const L = J.borr.lucky_star, s = J.d.servidor || {};
  if (!L) return `<section class="caja" style="max-width:640px">${vacio('La Lucky Star no está en este server', `El servidor ${envTxt(J.env)} de este juego todavía no tiene la Lucky Star. Cuando la tenga, sus premios se editan aquí.`)}</section>`;
  const ro = !J.d.puede_editar;
  return `<section class="caja"><div class="caja-cab"><h3>${ic('star', 's16')}Lucky Star</h3><span class="sub">${cambiadoTxt((s.cambiado || {}).lucky_star)}</span></div>
      <div class="caja-cuerpo"><p class="jc-nota">${ic('info', 's14')} En cada nivel sale <b>uno</b> de sus premios. La <b>chance</b> es un peso: el % es esa chance sobre el total de lo que le puede salir a ese personaje (un premio «sólo chica» no cuenta para un chico). Días: 0 = permanente.</p></div></section>
    ${LK_NIVELES.map(([n, em, t]) => seccionLk(J, n, em, t, ro)).join('')}
    <div id="err-lucky_star">${errBox(J.err.lucky_star)}</div>`;
}
function seccionLk(J, n, em, t, ro) {
  const F = J.borr.lucky_star[n], pc = lkPcts(F, 0), pa = lkPcts(F, 1);
  return `<section class="caja" id="lk-${n}"><div class="caja-cab"><h3><span aria-hidden="true">${em}</span> ${t} <span class="muy-tenue" style="font:500 12.5px var(--sans)">${F.length} ${F.length === 1 ? 'premio' : 'premios'}</span></h3><span class="sub" data-lk-tot="${n}">${totLk(F)}</span></div>
    <div class="caja-cuerpo jc-lk">${F.length ? F.map((p, i) => filaLkHtml(n, p, i, ro, pc[i], pa[i])).join('') : '<p class="tenue">Sin premios en este nivel.</p>'}
      ${ro ? '' : `<div><button type="button" class="btn chico" data-accion="jc-lk-agregar" data-t="${n}">${ic('plus', 's14')}Agregar premio</button></div>`}</div></section>`;
}
function filaLkHtml(n, p, i, ro, pc, pa) {
  const id = ` data-t="${n}" data-i="${i}"`, q = `del premio ${i + 1} (${n})`;
  let det;
  if (p.tipo === 'rcoin' || p.tipo === 'exp') det = `<label class="jc-unid">${p.tipo === 'rcoin' ? imgRcoin('chico') : ''}<span class="sr">Cuánto da el premio ${i + 1} (${n})</span><input type="number" class="lc-in corto" min="1" max="100000000" inputmode="numeric" data-jc="lk-valor"${id} value="${p.valor}"${dis(ro)}><span>${p.tipo === 'rcoin' ? 'Rcoin' : 'EXP'}</span></label>`;
  else if (p.tipo === 'item') det = `<button type="button" class="jc-item" data-accion="jc-lk-buscar"${id} aria-haspopup="true" aria-expanded="false" aria-label="${p.item ? `Cambiar la prenda ${q}: ${esc(nomItem(p.item))}` : `Elegir la prenda ${q}`}"${dis(ro)}>${p.item ? icPremio({ item: p.item, dias: 0 }, 'chico') : ''}<span>${p.item ? `${esc(nomItem(p.item))} <small>#${Number(p.item)}</small>` : 'Elegir prenda…'}</span>${ro ? '' : ic('search', 's14')}</button>`;
  else det = `<span class="jc-lk-set">${p.items.map((it, j) => `<span class="chip">${esc(nomItem(it))} <small>#${Number(it)}</small>${ro ? '' : `<button type="button" class="btn icono chico fantasma" data-accion="jc-lk-set-quitar"${id} data-j="${j}" aria-label="Quitar ${esc(nomItem(it))} del set">${ic('x', 's14')}</button>`}</span>`).join('') || '<span class="tenue">Set vacío</span>'}${ro ? '' : `<button type="button" class="btn chico" data-accion="jc-lk-set-agregar"${id} aria-haspopup="true" aria-expanded="false">${ic('plus', 's14')}Prenda</button>`}</span>`;
  return `<div class="jc-lk-fila">
    <label><span class="sr">Tipo ${q}</span><select class="sel" data-jc="lk-tipo"${id}${dis(ro)}>${LK_TIPOS.map(([v, t]) => `<option value="${v}"${p.tipo === v ? ' selected' : ''}>${t}</option>`).join('')}</select></label>
    <div class="jc-lk-det">${det}</div>
    ${p.tipo === 'item' || p.tipo === 'set' ? `<label class="jc-unid"><span class="sr">Días ${q}</span><input type="number" class="lc-num" min="0" max="365" inputmode="numeric" data-jc="lk-dias"${id} value="${p.dias}"${dis(ro)}><span>días</span></label>` : ''}
    <label><span class="sr">Para quién es el premio ${i + 1} (${n})</span><select class="sel" data-jc="lk-sexo"${id}${dis(ro)}>${LK_SEXOS.map(([v, t]) => `<option value="${v}"${p.sexo === v ? ' selected' : ''}>${t}</option>`).join('')}</select></label>
    <label class="jc-unid"><span>Chance</span><input type="number" class="lc-num" min="0" max="1000000" inputmode="numeric" data-jc="lk-chance"${id} value="${p.chance}"${dis(ro)}></label>
    <span class="jc-lk-pct" data-lk-pct="${n}:${i}">${pctLkHtml(pc, pa)}</span>
    ${ro ? '' : `<button type="button" class="btn icono chico fantasma" data-accion="jc-lk-quitar"${id} aria-label="Quitar el premio ${i + 1} (${n})" title="Quitar">${ic('x', 's14')}</button>`}
  </div>`;
}
function actualizarLk(J, n) {
  const F = lkF(J, n); if (!F) return;
  const pc = lkPcts(F, 0), pa = lkPcts(F, 1);
  F.forEach((p, i) => { const el = $(`[data-lk-pct="${n}:${i}"]`); if (el) el.innerHTML = pctLkHtml(pc[i], pa[i]); });
  const t = $(`[data-lk-tot="${n}"]`); if (t) t.innerHTML = totLk(F);
}
function previaLucky(J) {
  const L = J.borr.lucky_star;
  if (!L) return '<div class="lp-vacia">Este server no tiene Lucky Star.</div>';
  return `${LK_NIVELES.map(([n, em, t]) => {
    const F = L[n], pc = lkPcts(F, 0), pa = lkPcts(F, 1);
    return `<div class="jc-lk-prev"><b><span aria-hidden="true">${em}</span> ${t.toUpperCase()}</b>${F.length ? `<table><thead><tr><th>Premio</th><th>Chico</th><th>Chica</th></tr></thead><tbody>${F.map((p, i) => `<tr><td>${esc(lkTxt(p))}</td><td class="num">${pc[i]}</td><td class="num">${pa[i]}</td></tr>`).join('')}</tbody></table>` : '<p class="tenue">Sin premios.</p>'}</div>`;
  }).join('')}<p class="lp-nota">La probabilidad de cada premio dentro de su nivel, para un chico y para una chica.</p>`;
}

/* ── la previa del juego (valida sin guardar), una por clave, con su propio turno ── */
const previaReloj = {};
function programarPreviaClave(k, ms = 500) {
  clearTimeout(previaReloj[k]);
  previaReloj[k] = setTimeout(async () => {
    const J = S.jc; if (!J || !J.borr[k]) return;
    const local = errNuevo(J, k);
    if (local) J.err[k] = local;
    else {
      const n = J.seqK[k] = (J.seqK[k] || 0) + 1;
      const r = await api('contenido/previa', { juego: J.jid, entorno: J.env, clave: k, valor: JSON.parse(ser(J.borr[k])) });
      if (S.jc !== J || n !== J.seqK[k]) return;
      J.err[k] = r.ok ? null : (r.d && (r.d.error || r.d.texto)) || `Error ${r.status}`;
    }
    const e = $(`#err-${k}`); if (e) e.innerHTML = errBox(J.err[k]);
  }, ms);
}
function errNuevo(J, k) {
  const v = J.borr[k]; if (!v) return null;
  if (k === 'ruleta_ropa') {
    if (v.piezas.length < 1 || v.piezas.length > RR_MAX) return `La escalera de ropa necesita entre 1 y ${RR_MAX} prendas.`;
    const vistos = {};
    for (const p of v.piezas) {
      if (!p.item) return 'Hay una prenda sin ítem en la escalera.';
      const c = `${p.sexo}:${p.item}`;
      if (vistos[c]) return `«${p.nombre || p.item}» está dos veces en la escalera de ${sexoRr(p.sexo)}.`;
      vistos[c] = 1;
    }
    return null;
  }
  if (k === 'ruleta_mayor') {
    const m = v.piezas.findIndex(p => !p.item || !String(p.nombre || '').trim() || !p.tipo);
    return m >= 0 ? `Al premio mayor ${m + 1} le falta el ítem, el nombre o el tipo.` : null;
  }
  if (k === 'horario_bonus') return v.x >= 1 && v.x <= 10 ? null : 'El multiplicador va de ×1 a ×10.';      // ★ 05-dic
  if (k === 'lucky_star') {
    for (const [n, , t] of LK_NIVELES) {
      for (let i = 0; i < v[n].length; i++) {
        const p = v[n][i];
        if ((p.tipo === 'rcoin' || p.tipo === 'exp') && !(p.valor > 0)) return `${t}, premio ${i + 1}: falta cuánto da.`;
        if (p.tipo === 'item' && !p.item) return `${t}, premio ${i + 1}: falta elegir la prenda.`;
        if (p.tipo === 'set' && !p.items.length) return `${t}, premio ${i + 1}: el set no tiene prendas.`;
      }
    }
  }
  return null;
}

/* ── los clics y los cambios de las tres partes nuevas ── */
function accionNuevo(J, a) {
  const k = a.dataset.accion, i = Number(a.dataset.i), t = a.dataset.t, E = J.borr.ruleta_ropa, M = J.borr.ruleta_mayor;
  const listo = (clave, foco) => { pintarCuerpoJ(foco); programarPreviaClave(clave); cambioJ(); };
  switch (k) {
    case 'jc-rr-agregar': {
      const n = a.dataset.n === 'detallada' ? 'detallada' : 'simple', sx = J.rrSexo === 2 ? 2 : 1;
      return abrirBuscarItem(a, null, id => {
        if (!E || E.piezas.length >= RR_MAX) return;
        let pos = -1;
        E.piezas.forEach((p, j) => { if (p.sexo === sx && p.nivel === n) pos = j; });
        const pz = { item: id, sexo: sx, nombre: J.nombres[id] || '', nivel: n };
        if (pos < 0) E.piezas.push(pz); else E.piezas.splice(pos + 1, 0, pz);
        listo('ruleta_ropa', `[data-accion="jc-rr-agregar"][data-n="${n}"]`);
      });
    }
    case 'jc-rr-mover': {
      const p = E && E.piezas[i], d = Number(a.dataset.d); if (!p) return;
      let j = i + d;
      while (j >= 0 && j < E.piezas.length && (E.piezas[j].sexo !== p.sexo || E.piezas[j].nivel !== p.nivel)) j += d;
      if (j < 0 || j >= E.piezas.length) return;
      [E.piezas[i], E.piezas[j]] = [E.piezas[j], E.piezas[i]];
      return listo('ruleta_ropa', `[data-accion="jc-rr-mover"][data-i="${j}"][data-d="${a.dataset.d}"]`);
    }
    case 'jc-rr-quitar': if (!E || !E.piezas[i]) return; E.piezas.splice(i, 1); return listo('ruleta_ropa');
    case 'jc-rr-pegar': return pegarRopa(J);
    case 'jc-rm-agregar': return abrirBuscarItem(a, null, id => {
      if (!M) return;
      const nom = J.nombres[id] || '';
      M.piezas.push({ item: id, nombre: nom, tipo: tipoMayor(nom) });
      listo('ruleta_mayor', `[data-jc="rm-nombre"][data-i="${M.piezas.length - 1}"]`);
    });
    case 'jc-rm-buscar': return abrirBuscarItem(a, i, id => {
      const p = M && M.piezas[i]; if (!p) return;
      const viejo = J.nombres[p.item];
      if (!p.nombre.trim() || p.nombre === viejo) p.nombre = J.nombres[id] || p.nombre;      // el nombre a mano se respeta
      p.item = id;
      listo('ruleta_mayor', `[data-accion="jc-rm-buscar"][data-i="${i}"]`);
    });
    case 'jc-rm-mover': {
      const j = i + Number(a.dataset.d); if (!M || j < 0 || j >= M.piezas.length) return;
      [M.piezas[i], M.piezas[j]] = [M.piezas[j], M.piezas[i]];
      return listo('ruleta_mayor', `[data-accion="jc-rm-mover"][data-i="${j}"][data-d="${a.dataset.d}"]`);
    }
    case 'jc-rm-quitar': if (!M || !M.piezas[i]) return; M.piezas.splice(i, 1); return listo('ruleta_mayor');
    case 'jc-lk-agregar': {
      const F = lkF(J, t); if (!F) return;
      F.push(limpioLk({ tipo: 'rcoin', valor: 100, chance: 1 }));
      return listo('lucky_star', `[data-jc="lk-valor"][data-t="${t}"][data-i="${F.length - 1}"]`);
    }
    case 'jc-lk-quitar': { const F = lkF(J, t); if (!F || !F[i]) return; F.splice(i, 1); return listo('lucky_star'); }
    case 'jc-lk-buscar': return abrirBuscarItem(a, i, id => {
      const p = (lkF(J, t) || [])[i]; if (!p || p.tipo !== 'item') return;
      p.item = id;
      listo('lucky_star', `[data-accion="jc-lk-buscar"][data-t="${t}"][data-i="${i}"]`);
    });
    case 'jc-lk-set-agregar': return abrirBuscarItem(a, i, id => {
      const p = (lkF(J, t) || [])[i]; if (!p || p.tipo !== 'set') return;
      if (!p.items.includes(id)) p.items.push(id);
      listo('lucky_star', `[data-accion="jc-lk-set-agregar"][data-t="${t}"][data-i="${i}"]`);
    });
    case 'jc-lk-set-quitar': {
      const p = (lkF(J, t) || [])[i]; if (!p || p.tipo !== 'set') return;
      p.items.splice(Number(a.dataset.j), 1);
      return listo('lucky_star', `[data-accion="jc-lk-set-agregar"][data-t="${t}"][data-i="${i}"]`);
    }
    default:
  }
}
function cambioNuevo(J, el, final) {
  const k = el.dataset.jc, i = Number(el.dataset.i), t = el.dataset.t, v = el.value;
  const num = (a, b) => { if (v === '' && !final) return null; const n = entre(v, a, b); if (final && String(n) !== String(el.value)) el.value = n; return n; };
  if (k === 'rr-pegar') { J.rrPegar = v; return; }                       // no es borrador: se aplica con «Reemplazar»
  if (k === 'rr-nivel') {
    const E = J.borr.ruleta_ropa, p = E && E.piezas[i], nv = v === 'detallada' ? 'detallada' : 'simple';
    if (!p || p.nivel === nv) return;
    E.piezas.splice(i, 1); p.nivel = nv;                                   // pasa al FINAL del otro nivel
    let pos = -1;
    E.piezas.forEach((q, j) => { if (q.sexo === p.sexo && q.nivel === nv) pos = j; });
    if (pos < 0) E.piezas.push(p); else E.piezas.splice(pos + 1, 0, p);
    pintarCuerpoJ(); programarPreviaClave('ruleta_ropa'); cambioJ(); return;
  }
  if (k === 'rm-nombre' || k === 'rm-tipo') {
    const p = J.borr.ruleta_mayor && J.borr.ruleta_mayor.piezas[i]; if (!p) return;
    p[k.slice(3)] = v; programarPreviaClave('ruleta_mayor'); cambioJ(); return;
  }
  const F = lkF(J, t), p = F && F[i]; if (!p) return;
  if (k === 'lk-tipo') {
    F[i] = limpioLk(Object.assign({}, p, { tipo: v, valor: p.valor || 100 }));
    pintarCuerpoJ(`[data-jc="lk-tipo"][data-t="${t}"][data-i="${i}"]`);
  } else if (k === 'lk-sexo') { const sx = Number(v); p.sexo = sx === 0 || sx === 1 ? sx : -1; actualizarLk(J, t); }
  else {
    const campo = k.slice(3);
    if (!['valor', 'dias', 'chance'].includes(campo)) return;
    const n = num(campo === 'valor' ? 1 : 0, campo === 'valor' ? 100000000 : campo === 'dias' ? 365 : 1000000);
    if (n === null) return;
    p[campo] = n;
    if (campo === 'chance') actualizarLk(J, t);
  }
  programarPreviaClave('lucky_star'); cambioJ();
}

/* ══════════════ ★ 05-dic · EVENTOS x2 — el HORARIO BONUS (EXP x2 / RCoin x2 solos, por franjas, hora de Perú) ══════════════
   Eñeños: «el horario del bonus deberá ser seteable desde el Coordinador». En el juego es `horario_bonus.py` (el PR #49):
   mueve las mismas perillas que `.rate`. La grilla de la semana, como la pestaña «Eventos x2» del tablero del juego: cada
   hora es nada · EXP · RCoin · ambos y se pinta con el pincel elegido. Viaja en franjas {activo, x, dias: {lunes: [[desde,
   hasta, qué]]}}; «Volver al de fábrica» manda "fabrica". ⛔ Mueve la economía de todo el server: ADMIN, o el moderador con
   el permiso asignable «Eventos x2» (`puede_horario`, ★ 05-dic). */
const hbPuede = J => !!(J.d.puede_horario || J.d.es_admin);
CLAVES_NUEVAS.push('horario_bonus');
JC_TABS.horario_bonus = ['Eventos x2', 'clock'];
const HB_DIAS = [['lunes', 'Lun', 'lunes'], ['martes', 'Mar', 'martes'], ['miercoles', 'Mié', 'miércoles'], ['jueves', 'Jue', 'jueves'],
                 ['viernes', 'Vie', 'viernes'], ['sabado', 'Sáb', 'sábado'], ['domingo', 'Dom', 'domingo']];
const HB_QUE = [['exp', 'EXP'], ['rcoin', 'RCoin'], ['ambos', 'Ambos'], ['', 'Borrar']];
const hbTxt = q => (q === 'exp' ? 'EXP' : q === 'rcoin' ? 'RCoin' : q === 'ambos' ? 'Ambos' : '');
const hbMin = h => { if (typeof h === 'string') { const [a, b] = h.split(':'); return Number(a) * 60 + Number(b || 0); } return Math.round(Number(h) * 60); };
/* el estado del juego → la grilla (J.hb) y el borrador en franjas (siempre armado desde la grilla: así no hay «cambios» falsos) */
function ponerHB(J, e) {
  const G = {}; let medias = false;
  HB_DIAS.forEach(([d]) => {
    G[d] = Array(24).fill('');
    ((e && e.dias && e.dias[d]) || []).forEach(f => {
      const a = hbMin(f[0]), b = hbMin(f[1]);
      if (a % 60 || b % 60) medias = true;
      for (let h = Math.floor(a / 60); h < Math.ceil(b / 60) && h < 24; h++) G[d][h] = f[2];
    });
  });
  J.hb = { G, medias, pincel: (J.hb && J.hb.pincel) || 'ambos' };
  return { activo: e ? e.activo !== false : true, x: e && e.x ? Number(e.x) : 2, dias: hbFranjas(G) };
}
function hbFranjas(G) {
  const out = {};
  HB_DIAS.forEach(([d]) => {
    const fs = []; let h = 0;
    while (h < 24) { const q = G[d][h]; if (!q) { h++; continue; } let f = h; while (f < 24 && G[d][f] === q) f++; fs.push([h, f, q]); h = f; }
    out[d] = fs;
  });
  return out;
}
function hbHoras(G) {
  let e = 0, c = 0, a = 0;
  HB_DIAS.forEach(([d]) => G[d].forEach(q => { if (q) a++; if (q === 'exp' || q === 'ambos') e++; if (q === 'rcoin' || q === 'ambos') c++; }));
  return { e, c, a };
}
function edHorario(J) {
  const H = J.borr.horario_bonus, s = J.d.servidor || {}, e = s.horario_bonus || {};
  if (!H) return `<section class="caja" style="max-width:640px">${vacio('El horario bonus no está en este server', `El servidor ${envTxt(J.env)} de este juego todavía no tiene el horario bonus. Cuando lo tenga, se edita aquí.`)}</section>${edBonosAzar(J)}`;
  const ro = !hbPuede(J), G = J.hb.G, hs = hbHoras(G);
  const origen = e.de_fabrica ? 'Rige el horario de fábrica.' : `Cambiado por ${esc(e.por || 'alguien')} · ${esc(e.cuando || '')}`;
  const cab = `<tr><th scope="col">Hora</th>${HB_DIAS.map(([, c]) => `<th scope="col">${c}</th>`).join('')}</tr>`;
  const filas = Array.from({ length: 24 }, (_, h) => `<tr><th scope="row">${dos(h)}:00</th>${HB_DIAS.map(([d, , nom]) => {
    const q = G[d][h], t = (HB_QUE.find(x => x[0] === q) || ['', 'sin bonus'])[1];
    return `<td><button type="button" class="hb-c hb-${q || 'no'}" data-accion="jc-hb-celda" data-d="${d}" data-h="${h}" aria-label="${nom} ${dos(h)}:00: ${q ? t : 'sin bonus'}"${dis(ro)}>${hbTxt(q)}</button></td>`;
  }).join('')}</tr>`).join('');
  return `<section class="caja"><div class="caja-cab"><h3>${ic('clock', 's16')}Eventos x2 · Bonus Time</h3><span class="sub">${origen}</span></div>
    <div class="caja-cuerpo">
      <p class="jc-nota">${ic('info', 's14')} EXP y RCoin multiplicados <b>solos</b>, por horario, en <b>hora de Perú</b>. Mueve lo mismo que <code>.rate</code>: un GM puede cambiarlo a mano y manda hasta la próxima franja. El x2 de una sala se multiplica encima.${ro ? ' <b>Para cambiarlo hace falta el permiso «Eventos x2», que asigna un ADMIN.</b>' : ''}</p>
      <div class="hb-barra">
        <label class="lc-check"><input type="checkbox" data-jc="hb-activo"${H.activo ? ' checked' : ''}${dis(ro)}><span><b>Activo</b><span>Si se apaga, no corre ningún Bonus Time.</span></span></label>
        <label class="jc-unid"><span>Multiplicador ×</span><input type="number" class="lc-num" min="1" max="10" step="0.5" data-jc="hb-x" value="${H.x}"${dis(ro)}></label>
        ${ro ? '' : `<span class="hb-pinceles" role="group" aria-label="Pincel">${HB_QUE.map(([q, t]) => `<button type="button" class="btn chico ${J.hb.pincel === q ? '' : 'fantasma'} hb-p hb-${q || 'no'}" data-accion="jc-hb-pincel" data-q="${q}" aria-pressed="${J.hb.pincel === q}">${t}</button>`).join('')}</span>`}
      </div>
      <p class="sub">Por semana: <b>${hs.e} h</b> de EXP ×${H.x} · <b>${hs.c} h</b> de RCoin ×${H.x} · <b>${hs.a} h</b> con algún bonus${H.activo ? '' : ' · <b>APAGADO</b>: no corre ninguno'}</p>
      ${J.hb.medias ? `<p class="jc-nota">${ic('alert', 's14')} El horario guardado tiene medias horas: aquí se ven por hora entera y al publicar se redondean.</p>` : ''}
      <div class="hb-grilla"><table>${cab}${filas}</table></div>
      ${ro ? '' : `<p><button type="button" class="btn fantasma chico" data-accion="jc-hb-fabrica">${ic('refresh', 's14')}Volver al horario de fábrica</button></p>`}
    </div>
    <div id="err-horario_bonus">${errBox(J.err.horario_bonus)}</div></section>${edBonosAzar(J)}`;
}
/* ══ ★ 06-dic · los BONOS AL AZAR en «Eventos x2» — Eñeños: «que la sección "Eventos x2" también incluya los nuevos bonos,
   para prender o apagar así como ya se hace clic para los eventos de EXP o RCoin». El Bono Soplón y el Bono Sapo de Hysteria
   (`bonos_azar.py` del juego): +EXP fija a UN jugador al azar de cada carrera, en su horario (hora de Perú). Un clic en
   «Prendido / Apagado» lo guarda YA; la EXP, las horas y los días, con «Guardar los bonos». Mismo permiso que el horario. ══ */
const BA_BONOS = [['soplon', 'Bono Soplón'], ['sapo', 'Bono Sapo']];
const baClon = e => Object.fromEntries(BA_BONOS.map(([k]) => [k, Object.assign({}, (e || {})[k] || {}, { dias: [...(((e || {})[k] || {}).dias || [])] })]));
const baIgual = (a, b) => JSON.stringify(baClon(a)) === JSON.stringify(baClon(b));
/* el borrador de los bonos: se rearma de lo guardado cuando el server trae algo nuevo (o tras «Deshacer») */
function baBorr(J) {
  const e = (J.d.servidor || {}).bonos_azar;
  if (e && (!J.ba || J.baDe !== e)) { J.ba = baClon(e); J.baDe = e; }
  return e ? J.ba : null;
}
function edBonosAzar(J) {
  const s = J.d.servidor || {}, e = s.bonos_azar;
  if (!s.bonos_azar_hay || !e) return s.bonos_azar_hay === false ? `<section class="caja ba-caja" style="max-width:640px">${vacio('Los bonos al azar no están en este server', `El servidor ${envTxt(J.env)} todavía no tiene el Bono Soplón ni el Bono Sapo.`)}</section>` : '';
  const B = baBorr(J), ro = !hbPuede(J), ahora = e.ahora || [], nombres = s.bonos_azar_nombres || {};
  const origen = e.de_fabrica ? 'Rige lo de fábrica.' : `Cambiado por ${esc(e.por || 'alguien')} · ${esc(e.cuando || '')}`;
  const horas = (k, campo, v) => `<select data-jc="ba-${campo}" data-k="${k}"${dis(ro)}>${Array.from({ length: campo === 'desde' ? 24 : 24 }, (_, i) => campo === 'desde' ? i : i + 1).map(h => `<option value="${h}"${Number(v) === h ? ' selected' : ''}>${dos(h % 24)}:00${campo === 'hasta' && h === 24 ? ' (medianoche)' : ''}</option>`).join('')}</select>`;
  const tarjeta = ([k, nom]) => {
    const b = B[k] || {}, vivo = ahora.includes(k), guardado = (e[k] || {}).activo === true;
    return `<div class="ba-bono ${guardado ? 'on' : ''}">
      <div class="ba-cab"><b>${esc(nombres[k] || nom)}</b>${vivo ? '<span class="chip verde">corriendo ahora</span>' : ''}
        <button type="button" class="btn chico ba-sw ${guardado ? 'prim' : 'fantasma'}" data-accion="jc-ba-sw" data-k="${k}" aria-pressed="${guardado}"${dis(ro || J.baGuardando)}>${ic(guardado ? 'check' : 'x', 's14')}${guardado ? 'Prendido' : 'Apagado'}</button></div>
      <p class="sub">+<b>${miles(Number(b.exp) || 0)}</b> EXP a un jugador al azar de cada carrera · de ${dos(Number(b.desde) || 0)}:00 a ${dos(Number(b.hasta) % 24 || 0)}:00 (Perú)</p>
      <div class="ba-campos">
        <label class="jc-unid"><span>EXP</span><input type="number" class="lc-num" min="1" max="65535" data-jc="ba-exp" data-k="${k}" value="${Number(b.exp) || 1}"${dis(ro)}></label>
        <label class="jc-unid"><span>Desde</span>${horas(k, 'desde', b.desde)}</label>
        <label class="jc-unid"><span>Hasta</span>${horas(k, 'hasta', b.hasta)}</label>
      </div>
      <div class="chips" role="group" aria-label="Días del ${esc(nom)}">${HB_DIAS.map(([d, c, n]) => `<button type="button" class="chipb" data-accion="jc-ba-dia" data-k="${k}" data-d="${d}" aria-pressed="${(b.dias || []).includes(d)}" aria-label="${n}"${dis(ro)}>${c}</button>`).join('')}</div>
    </div>`;
  };
  const sucio = !baIgual(B, e);
  return `<section class="caja ba-caja"><div class="caja-cab"><h3>${ic('sparkle', 's16')}Bonos al azar · Soplón y Sapo</h3><span class="sub">${origen}</span></div>
    <div class="caja-cuerpo">
      <p class="jc-nota">${ic('info', 's14')} Al terminar cada carrera, si el bono está prendido y en su horario, se sortea <b>un</b> jugador entre los que llegaron y se le suma la EXP (el x2 no la dobla). Con menos de 2 jugadores no hay sorteo.${ro ? ' <b>Para cambiarlos hace falta el permiso «Eventos x2», que asigna un ADMIN.</b>' : ''}</p>
      <div class="ba-grilla">${BA_BONOS.map(tarjeta).join('')}</div>
      ${ro ? '' : `<p class="accs"><button type="button" class="btn prim chico" data-accion="jc-ba-guardar"${sucio && !J.baGuardando ? '' : ' disabled'}>${ic('check', 's14')}Guardar los bonos</button>
        <button type="button" class="btn fantasma chico" data-accion="jc-ba-deshacer"${sucio ? '' : ' disabled'}>Deshacer</button>
        <button type="button" class="btn fantasma chico" data-accion="jc-ba-fabrica"${e.de_fabrica ? ' disabled' : ''}>${ic('refresh', 's14')}Volver a lo de fábrica</button></p>`}
    </div>
    <div id="err-bonos_azar">${errBox(J.err.bonos_azar)}</div></section>`;
}
async function guardarBonos(J, valor, txt) {
  J.baGuardando = true; J.err.bonos_azar = null; pintarCuerpoJ();
  const r = await api('contenido', { juego: J.jid, entorno: J.env, clave: 'bonos_azar', valor });
  if (S.jc !== J) return;
  J.baGuardando = false;
  if (!r.ok) { J.err.bonos_azar = (r.d && (r.d.error || r.d.texto)) || `Error ${r.status}`; pintarCuerpoJ(); return; }
  const s = J.d.servidor;
  ['bonos_azar', 'bonos_azar_hay', 'bonos_azar_nombres'].forEach(x => { if (r.d[x] !== undefined) s[x] = r.d[x]; });
  J.ba = null; pintarCuerpoJ();
  toast({ t: txt, sub: 'Rige ya, y quedó en la auditoría.', tipo: J.env === 'test' ? 'test' : 'ok' });
}
function accionBA(J, a) {
  const k = a.dataset.accion, e = (J.d.servidor || {}).bonos_azar, B = baBorr(J), b = B && B[a.dataset.k];
  if (!B || !e || !hbPuede(J) || J.baGuardando) return;
  if (k === 'jc-ba-sw') {           // ★ un clic: prende o apaga ESE bono tal como está guardado (lo demás del borrador no viaja)
    const v = baClon(e), nom = (BA_BONOS.find(x => x[0] === a.dataset.k) || [])[1] || 'Bono';
    if (!v[a.dataset.k]) return;
    v[a.dataset.k].activo = !v[a.dataset.k].activo;
    return guardarBonos(J, v, `${nom}: ${v[a.dataset.k].activo ? 'prendido' : 'apagado'}`);
  }
  if (k === 'jc-ba-dia' && b) { const d = a.dataset.d; b.dias = b.dias.includes(d) ? b.dias.filter(x => x !== d) : [...b.dias, d]; pintarCuerpoJ(`[data-accion="jc-ba-dia"][data-k="${a.dataset.k}"][data-d="${d}"]`); return; }
  if (k === 'jc-ba-deshacer') { J.ba = null; pintarCuerpoJ(); return; }
  if (k === 'jc-ba-guardar') {
    for (const [kk, nom] of BA_BONOS) { const x = J.ba[kk]; if (!(Number(x.desde) < Number(x.hasta))) { J.err.bonos_azar = `${nom}: «desde» tiene que ser antes que «hasta».`; pintarCuerpoJ(); return; } }
    return guardarBonos(J, baClon(J.ba), 'Bonos al azar guardados');
  }
  if (k === 'jc-ba-fabrica') confirmar({ titulo: '¿Volver los bonos a lo de fábrica?', icono: 'refresh', ok: 'Volver a lo de fábrica',
    txt: `Se borra lo guardado y rige lo de fábrica (los dos apagados), ya mismo, en ${J.env === 'test' ? 'el servidor de prueba' : 'el servidor de los jugadores'}.`,
    alAceptar: () => guardarBonos(J, 'fabrica', 'Bonos al azar: lo de fábrica') });
}
function cambioBA(J, el, final) {
  const B = baBorr(J), b = B && B[el.dataset.k], k = el.dataset.jc;
  if (!b || !hbPuede(J)) return;
  if (k === 'ba-exp') { if (el.value === '' && !final) return; let n = Math.round(Number(el.value) || 1); n = Math.max(1, Math.min(65535, n)); if (final && String(n) !== el.value) el.value = n; b.exp = n; }
  else if (k === 'ba-desde' || k === 'ba-hasta') b[k.slice(3)] = Number(el.value);
  if (final) pintarCuerpoJ(`[data-jc="${k}"][data-k="${el.dataset.k}"]`);
}
function previaHorario(J) {
  const H = J.borr.horario_bonus, e = (J.d.servidor || {}).horario_bonus || {};
  if (!H) return '<div class="lp-vacia">Este server no tiene horario bonus.</div>';
  const a = e.ahora || {}, x = v => (v && v > 1 ? `×${v}` : 'normal');
  const ahora = `<p><b>Ahora</b> (${esc(e.hora || 'hora de Perú')}): EXP ${x(a.exp)} · RCoin ${x(a.coin)}</p>`;
  if (!H.activo) return ahora + '<p><b>Apagado</b>: no hay Bonus Time.</p>';
  const nom = { exp: 'EXP', rcoin: 'RCoin', ambos: 'EXP y RCoin' };
  return ahora + HB_DIAS.map(([d, , n]) => {
    const fs = H.dias[d] || [];
    return `<p><b>${n[0].toUpperCase() + n.slice(1)}</b>: ${fs.length ? fs.map(f => `${dos(f[0])}–${dos(f[1])} ${nom[f[2]]} ×${H.x}`).join(' · ') : '—'}</p>`;
  }).join('');
}
function accionHB(J, a) {
  const k = a.dataset.accion, H = J.borr.horario_bonus;
  if (!H || !hbPuede(J)) return;
  if (k === 'jc-hb-pincel') { J.hb.pincel = a.dataset.q || ''; pintarCuerpoJ(`[data-accion="jc-hb-pincel"][data-q="${J.hb.pincel}"]`); return; }
  if (k === 'jc-hb-celda') {
    const d = a.dataset.d, h = Number(a.dataset.h), G = J.hb.G;
    if (!G[d] || !(h >= 0 && h < 24)) return;
    G[d][h] = G[d][h] === J.hb.pincel ? '' : J.hb.pincel;      // tocar con el mismo pincel la borra
    H.dias = hbFranjas(G);
    pintarCuerpoJ(`[data-accion="jc-hb-celda"][data-d="${d}"][data-h="${h}"]`);
    programarPreviaClave('horario_bonus'); cambioJ(); return;
  }
  if (k === 'jc-hb-fabrica') {
    confirmar({ titulo: '¿Volver al horario de fábrica?', icono: 'refresh', ok: 'Volver al de fábrica',
      txt: `Se borra el horario guardado y rige el de fábrica, ya mismo, en ${J.env === 'test' ? 'el servidor de prueba' : 'el servidor de los jugadores'}.`,
      alAceptar: async () => {
        const r = await api('contenido', { juego: J.jid, entorno: J.env, clave: 'horario_bonus', valor: 'fabrica' });
        if (S.jc !== J) return;
        if (!r.ok) { J.err.horario_bonus = (r.d && (r.d.error || r.d.texto)) || `Error ${r.status}`; pintarCuerpoJ(); return; }
        refrescarClave(J, 'horario_bonus', r.d); pintarJ();
        toast({ t: 'Horario bonus: el de fábrica', sub: 'Quedó en la auditoría.', tipo: J.env === 'test' ? 'test' : 'ok' });
      } });
  }
}
function cambioHB(J, el, final) {
  const H = J.borr.horario_bonus, k = el.dataset.jc;
  if (!H || !hbPuede(J)) return;
  if (k === 'hb-activo') { H.activo = !!el.checked; pintarCuerpoJ('[data-jc="hb-activo"]'); }
  else if (k === 'hb-x') {
    if (el.value === '' && !final) return;
    let n = Math.round((Number(el.value) || 2) * 2) / 2; n = Math.max(1, Math.min(10, n));
    if (final && String(n) !== String(el.value)) el.value = n;
    H.x = n;
  }
  programarPreviaClave('horario_bonus'); cambioJ();
}

/* ══════════════ TIRA (los avisos del lobby) ══════════════ */
/* como el juego la dibuja: en ASCII (sin tildes ni ñ) — aproximado; lo exacto lo da el servidor (`se_ve`) */
const aAscii = t => String(t || '').replace(/[·•]/g, '-').replace(/[«»“”]/g, '"').replace(/[‘’]/g, "'").replace(/[—–]/g, '-')
  .normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[^\x20-\x7e]/g, '').replace(/\s+/g, ' ').trim();
function seVe(J, f) { const o = f.id != null ? J.filas[f.id] : null; return o && o.texto === f.texto ? o.se_ve : aAscii(f.texto); }
const vencida = f => !f.siempre && (!f.vence || f.vence <= Date.now() / 1000);
const enTira = f => f.activo && !vencida(f) && String(f.texto || '').trim();
function edTira(J) {
  const L = J.borr.tira, s = J.d.servidor, ro = !J.d.puede_editar, max = Number(s.tira_texto_max) || 300;
  return `<section class="caja"><div class="caja-cab"><h3>${ic('mega', 's16')}Avisos del lobby</h3><span class="sub">${L.length ? `${L.length} ${L.length === 1 ? 'aviso' : 'avisos'} · la tira que pasa arriba en el lobby del juego` : 'la tira que pasa arriba en el lobby del juego'}</span></div>
      <div class="caja-cuerpo"><p class="jc-cambiado" style="margin:0 0 12px">${(s.cambiado || {}).tira ? cambiadoTxt(s.cambiado.tira) : ''}</p><div id="tiMedidor">${medidorTira(J)}</div></div>
      ${L.length ? `<ol class="jc-tiras">${L.map((f, i) => filaTira(J, f, i, ro, max)).join('')}</ol>` : `<div style="border-top:1px solid var(--line)">${vacio('Sin avisos', 'La tira del lobby no muestra nada. Agregue uno para anunciar un evento o un mantenimiento.')}</div>`}
      ${ro ? '' : `<div class="pie-tabla"><button type="button" class="btn chico" data-accion="jc-ti-agregar" ${L.length >= 50 ? 'disabled' : ''}>${ic('plus', 's14')}Agregar aviso</button><span>Hasta 50 avisos · ${max} letras cada uno</span></div>`}
    </section>`;
}
function estadoTira(f) { return !f.activo ? ['Pausado', ''] : vencida(f) ? ['Venció', 'rojo'] : !String(f.texto || '').trim() ? ['Vacío', 'oro'] : ['Se ve', 'verde']; }
function filaTira(J, f, i, ro, max) {
  const o = f.id != null ? J.filas[f.id] : null, [t, c] = estadoTira(f), sv = seVe(J, f);
  return `<li class="jc-tira ${f.activo ? '' : 'off'} ${vencida(f) && f.activo ? 'venc' : ''}" data-fila="${i}">
    <div class="jc-tira-cab"><span class="chip ${c}" data-ti-est="${i}">${t}</span>${o ? `<span class="muy-tenue jc-quien">${esc(o.quien || '')}${o.creado ? ` · ${haceSeg(o.creado)}` : ''}</span>` : '<span class="chip cian">nuevo</span>'}
      <span class="esp"></span>
      <label class="lc-check en-linea"><input type="checkbox" data-jc="ti-activo" data-i="${i}" ${f.activo ? 'checked' : ''}${dis(ro)}><span><b>Activo</b></span></label>
      ${ro ? '' : `<button type="button" class="btn icono chico fantasma" data-accion="jc-ti-quitar" data-i="${i}" aria-label="Quitar el aviso ${i + 1}" title="Quitar">${ic('x', 's14')}</button>`}</div>
    <label class="lc-campo"><span class="sr">Texto del aviso ${i + 1}</span><textarea class="area jc-ti-txt" rows="2" maxlength="${max}" data-jc="ti-texto" data-i="${i}" placeholder="Por ejemplo: Evento de Halloween esta noche a las 21:00"${dis(ro)}>${esc(f.texto)}</textarea></label>
    <div class="cuenta-txt"><span data-ti-ascii="${i}">${sv && sv !== String(f.texto || '').replace(/\s+/g, ' ').trim() ? `En el juego se ve: «${esc(sv)}»` : ''}</span><span data-ti-cuenta="${i}">${String(f.texto || '').length}/${max}</span></div>
    <div class="jc-vence"><div class="seg" role="group" aria-label="Hasta cuándo se ve el aviso ${i + 1}"><button type="button" data-accion="jc-ti-siempre" data-i="${i}" data-v="1" aria-pressed="${f.siempre}"${dis(ro)}>Siempre</button><button type="button" data-accion="jc-ti-siempre" data-i="${i}" data-v="0" aria-pressed="${!f.siempre}"${dis(ro)}>Hasta una fecha</button></div>
      ${f.siempre ? '' : `<label class="jc-unid"><span>Vence</span><input type="datetime-local" class="lc-in" data-jc="ti-vence" data-i="${i}" value="${f.vence ? isoLocal(new Date(f.vence * 1000)) : ''}"${dis(ro)}><small class="muy-tenue">su hora</small></label>`}</div>
  </li>`;
}
function medidorTira(J) {
  const s = J.d.servidor, totMax = Number(s.tira_total_max) || 1800;
  const vis = J.borr.tira.filter(enTira), n = vis.reduce((a, f) => a + seVe(J, f).length + 9, 0), p = Math.min(100, Math.round(100 * n / totMax));
  return `<div class="jc-medidor ${n > totMax ? 'pasa' : ''}"><div class="medidor"><i style="width:${p}%"></i></div>
    <span><b class="num">${miles(n)}</b> de ${miles(totMax)} letras en la tira (${vis.length} ${vis.length === 1 ? 'aviso se ve' : 'avisos se ven'}, con sus espacios)</span></div>
    ${n > totMax ? `<p class="jc-nota" style="color:var(--gold)">${ic('alert', 's14')} Pasa del máximo de la tira. Conviene acortar o pausar algún aviso.</p>` : ''}`;
}
function previaTira(J) {
  const vis = J.borr.tira.filter(enTira).map(f => seVe(J, f));
  const txt = vis.join(' '.repeat(9)), seg = Math.max(12, Math.round(txt.length * 0.14));
  return `<div class="lp-lobby"><div class="lp-lobby-cab"><span>LOBBY</span><i></i><i></i><i></i></div>
      <div class="tira-previa jc-tira-prev">${vis.length ? `<span style="animation-duration:${seg}s;animation-delay:-${Math.round(seg * .3)}s">${esc(txt)}</span>` : '<em>La tira está vacía.</em>'}</div>
      <div class="lp-lobby-salas" aria-hidden="true"><i></i><i></i><i></i><i></i></div></div>
    <p class="lp-nota">${vis.length ? `Pasan ${vis.length} ${vis.length === 1 ? 'aviso' : 'avisos'}, uno detrás del otro, sin tildes (el juego dibuja sólo ASCII).` : 'Los avisos pausados o vencidos no se ven.'}</p>`;
}
function errTira(J) {
  const max = Number(J.d.servidor.tira_texto_max) || 300;
  if (J.borr.tira.length > 50) return 'Hasta 50 avisos.';
  for (let i = 0; i < J.borr.tira.length; i++) {
    const f = J.borr.tira[i];
    if (!aAscii(f.texto)) return `El aviso ${i + 1} está vacío (o sólo tiene letras que el juego no dibuja).`;
    if (f.texto.length > max) return `El aviso ${i + 1} pasa de ${max} letras.`;
    if (!f.siempre && !f.vence) return `Al aviso ${i + 1} le falta la fecha de vencimiento.`;
    if (vencida(f)) return `El aviso ${i + 1} ya venció: póngale «Siempre», otra fecha, o quítelo.`;
  }
  return null;
}
function refrescarFilaTira(J, i) {
  const f = J.borr.tira[i]; if (!f) return;
  const [t, c] = estadoTira(f), e = $(`[data-ti-est="${i}"]`);
  if (e) { e.className = 'chip ' + c; e.textContent = t; }
  const li = $(`[data-fila="${i}"]`); if (li) { li.classList.toggle('off', !f.activo); li.classList.toggle('venc', vencida(f) && f.activo); }
  const max = Number(J.d.servidor.tira_texto_max) || 300, sv = seVe(J, f);
  const a = $(`[data-ti-ascii="${i}"]`); if (a) a.textContent = sv && sv !== String(f.texto || '').replace(/\s+/g, ' ').trim() ? `En el juego se ve: «${sv}»` : '';
  const k = $(`[data-ti-cuenta="${i}"]`); if (k) k.textContent = `${f.texto.length}/${max}`;
  const m = $('#tiMedidor'); if (m) m.innerHTML = medidorTira(J);
}

/* ══════════════ LANZAMIENTO ══════════════ */
function edLanz(J) {
  const L = J.borr.lanzamiento, d = J.d.lanzamiento, ro = !J.d.es_admin, t = epochPeru(L.desde_peru);
  return `<section class="caja"><div class="caja-cab"><h3>${ic('rocket', 's16')}Lanzamiento</h3><span class="sub">${d.libre ? 'Ya abrió para todos.' : 'Hasta la fecha sólo entran el equipo y los aprobados.'}</span></div>
    <div class="caja-cuerpo lc-form">
      ${ro ? `<p class="jc-nota">${ic('lock', 's14')} La fecha de apertura la cambia un Admin.</p>` : ''}
      <div class="lc-fila">
        <label class="lc-campo"><span class="lab">Abre para todos el (hora de Perú)</span><input type="datetime-local" class="lc-in" data-jc="lz-desde" value="${esc(L.desde_peru)}"${dis(ro)}>
          <small class="jc-hint" id="lzSu">${t ? `En su hora: ${fechaEpoch(t)}` : 'Falta el día y la hora.'}</small></label>
        <div class="lc-campo"><span class="lab" id="lbEtq">Etiqueta</span><div class="seg" role="group" aria-labelledby="lbEtq">${['BETA', 'ALPHA', ''].map(e => `<button type="button" data-accion="jc-lz-etq" data-v="${e}" aria-pressed="${L.etiqueta === e}"${dis(ro)}>${e || 'Ninguna'}</button>`).join('')}</div></div>
      </div>
      <div class="conclusion ok" style="margin:0">${ic('mail', 's20')}<div>Las invitaciones anticipadas se aprueban en La red.<small><a href="#/red">Ir a La red</a></small></div></div>
    </div></section>`;
}
function previaLanz(J) {
  const L = J.borr.lanzamiento, t = epochPeru(L.desde_peru), j = juegoCat(J.jid), abierto = t && t * 1000 <= Date.now();
  return `<div class="lp-lz"><span class="lp-lz-pill">${esc(L.etiqueta)}</span><span class="lp-lz-txt">${esc(j.nombre)} ${abierto ? 'ya abrió' : 'abre el'} ${t ? fechaEpoch(t) : '—'}</span>
      ${t && !abierto ? `<span class="lp-lz-cuenta num" data-cuenta="${t * 1000}">--</span>` : ''}</div>
    <div class="lp-lz-jugar ${abierto ? 'abierto' : ''}">${abierto ? `<span>${ic('play', 's16')} JUGAR</span><small>Abierto para toda cuenta activa.</small>` : `<span>${ic('lock', 's16')} PRÓXIMAMENTE</span><small>El botón de jugar se libera solo en la fecha.</small>`}</div>
    <p class="lp-nota">La fecha se muestra en la hora de quien mira.</p>`;
}

/* ══════════════ publicar y descartar ══════════════ */
function errLocal(J, k) {
  if (CLAVES_NUEVAS.includes(k)) return errNuevo(J, k) || J.err[k] || null;      // ★ 02-dic
  if (k === 'tira') return errTira(J);
  if (k === 'ruleta') return errRuleta(J.borr.ruleta) || J.err.ruleta || null;
  if (k === 'asistencia') return J.err.asistencia || null;
  if (k === 'lanzamiento') return epochPeru(J.borr.lanzamiento.desde_peru) ? null : 'Falta el día y la hora de apertura.';
  return null;
}
function publicarJ() {
  const J = S.jc; if (!J || J.publicando) return;
  const partes = suciasJc(J), env = envTxt(J.env), j = juegoCat(J.jid);
  if (!partes.length) return;
  for (const k of partes) {
    const e = errLocal(J, k);
    if (e) { J.err[k] = e; if (J.tab !== tabDe(k)) { J.tab = tabDe(k); pintarJ(); } else pintarCuerpoJ(); toast({ t: `${JC_TABS[k][0]}: falta corregir algo`, sub: esc(e), tipo: 'err' }); return; }
  }
  confirmar({ titulo: `¿Publicar en ${env}?`, icono: 'send', peligro: false, ok: `Publicar en ${env}`,
    txt: `Llega en vivo a ${J.env === 'test' ? 'el servidor de prueba' : 'los launchers de los jugadores'} de <b>${esc(j.nombre)}</b>.`,
    extra: `<span class="lab">Se publica</span><ul class="lc-cambios">${partes.map(k => `<li>${ic(JC_TABS[k][1], 's14')}${JC_TABS[k][0]}</li>`).join('')}</ul>`,
    alAceptar: async () => {
      J.publicando = true; pintarAccJ();
      if (J.tab === 'pagina') pintarCuerpoJ();
      const hechas = [];
      for (const k of partes) {
        const valor = k === 'tira' ? JSON.parse(ser(J.borr.tira)).map(f => (f.siempre ? Object.assign(f, { vence: null }) : f)) : JSON.parse(ser(J.borr[k]));
        const r = k === 'pagina' ? await api('pagina', { juego: J.jid, base: J.pagina.base, publicada: valor })
          : await api('contenido', { juego: J.jid, entorno: J.env, clave: k, valor });
        if (S.jc !== J) return;
        if (!r.ok) {
          J.publicando = false; J.err[k] = (r.d && (r.d.error || r.d.texto)) || `Error ${r.status}`;
          J.tab = tabDe(k); pintarJ();
          toast({ t: `No se pudo publicar: ${JC_TABS[k][0].toLowerCase()}`, sub: errTxt(r) + (hechas.length ? ` · Sí se publicó: ${hechas.join(', ').toLowerCase()}.` : ''), tipo: 'err', ms: 9000 });
          return;
        }
        refrescarClave(J, k, r.d);
        hechas.push(JC_TABS[k][0]);
      }
      J.publicando = false;
      pintarJ();
      toast({ t: `Publicado en ${env} · ${esc(j.nombre)}`, sub: `${esc(hechas.join(', '))}. Quedó en la auditoría.`, tipo: J.env === 'test' ? 'test' : 'ok' });
    } });
}
function refrescarClave(J, k, d) {
  J.err[k] = null;
  if (k === 'pagina') {
    ponerPagina(J, d);
  } else if (k === 'lanzamiento') {
    J.d.lanzamiento = d.lanzamiento || J.d.lanzamiento;
    J.borr.lanzamiento = { desde_peru: J.d.lanzamiento.desde_peru, etiqueta: J.d.lanzamiento.etiqueta || '' };
  } else {
    const s = J.d.servidor;
    ['cambiado', 'ruleta_resumen', 'ruleta_mayor_total', 'tira_texto_max', 'tira_total_max'].forEach(x => { if (d[x] !== undefined) s[x] = d[x]; });
    if (k === 'asistencia') { s.asistencia = d.asistencia; s.asistencia_mes = d.asistencia_mes; ponerAsis(J, d.asistencia, d.asistencia_mes); J.alcance = null; }
    if (k === 'ruleta') { s.ruleta = d.ruleta; J.borr.ruleta = clon(d.ruleta); }
    if (k === 'tira') { s.tira = d.tira; ponerTira(J, d.tira); }
    if (k === 'ruleta_ropa' && d.ruleta_ropa) { s.ruleta_ropa = d.ruleta_ropa; J.borr.ruleta_ropa = ponerRopa(J, d.ruleta_ropa); J.rrPegarInf = ''; }
    if (k === 'ruleta_mayor' && d.ruleta_mayor) { s.ruleta_mayor = d.ruleta_mayor; J.borr.ruleta_mayor = ponerMayor(J, d.ruleta_mayor); }
    if (k === 'lucky_star' && d.lucky_star) { s.lucky_star = d.lucky_star; J.borr.lucky_star = ponerLucky(J, d.lucky_star); }
    if (k === 'horario_bonus' && d.horario_bonus) { s.horario_bonus = d.horario_bonus; J.borr.horario_bonus = ponerHB(J, d.horario_bonus); }
  }
  J.orig[k] = ser(J.borr[k]);
}
function descartarJ() {
  const J = S.jc; if (!J) return;
  confirmar({ titulo: '¿Descartar los cambios?', icono: 'refresh', ok: 'Descartar', txt: 'Todo vuelve a lo que está publicado ahora. Lo que cambió aquí se pierde.',
    alAceptar: () => {
      const s = J.d.servidor;
      suciasJc(J).forEach(k => {
        J.err[k] = null;
        if (k === 'asistencia') { ponerAsis(J, s.asistencia, s.asistencia_mes); J.alcance = null; } else if (k === 'tira') ponerTira(J, s.tira);
        else if (k === 'horario_bonus') J.borr.horario_bonus = ponerHB(J, s.horario_bonus);      // (la grilla también)
        else J.borr[k] = JSON.parse(J.orig[k]);
      });
      J.rrPegarInf = '';
      if (s && !suciasJc(J).includes('asistencia') && J.mesVer !== `${s.asistencia_mes.anio}-${dos(s.asistencia_mes.mes)}`) ponerAsis(J, J.borr.asistencia, s.asistencia_mes);
      pintarJ();
      toast({ t: 'Cambios descartados', tipo: 'info' });
    } });
}

/* ══════════════ los clics y los cambios del editor ══════════════ */
function accionJc(a) {
  const J = S.jc; if (!J) return;
  const i = Number(a.dataset.i), k = a.dataset.accion;
  if (k.startsWith('jc-pg-')) return accionPagina(J, a);
  if (k === 'jc-tab') { if (J.tab !== a.dataset.k || ((J.tab === 'personas' || J.tab === 'circulos') && J.sel)) { J.tab = a.dataset.k; J.sel = null; const tecla = document.activeElement && document.activeElement.matches('[role="tab"]:focus-visible'); pintarJ(tecla || !esG(J.tab) ? `#jcTab-${J.tab}` : null); } return; }
  if (k === 'jc-publicar') return publicarJ();
  if (k === 'jc-descartar') return descartarJ();
  if (k === 'jc-dia') { J.dia = a.dataset.f; J.alcance = null; $$('.lc-dia').forEach(b => { const on = b.dataset.f === J.dia; b.classList.toggle('sel', on); b.setAttribute('aria-pressed', on); }); repintarDia(J); pintarPreviaJ(); return; }
  if (k === 'jc-mes') { const [y, m] = J.mesVer.split('-').map(Number), d = new Date(y, m - 1 + Number(a.dataset.d), 1); J.mesVer = `${d.getFullYear()}-${dos(d.getMonth() + 1)}`; programarPreviaAsis(0); return; }
  if (k === 'jc-ru-modo') { J.modoRueda = a.dataset.m; pintarPreviaJ(); return; }
  if (k === 'jc-rr-sexo') { J.rrSexo = Number(a.dataset.v) === 2 ? 2 : 1; J.rrPegarInf = ''; pintarCuerpoJ(`[data-accion="jc-rr-sexo"][data-v="${J.rrSexo}"]`); return; }
  if (!puedeJc(J, J.tab)) return;
  if (k.startsWith('jc-rr-') || k.startsWith('jc-rm-') || k.startsWith('jc-lk-')) return accionNuevo(J, a);      // ★ 02-dic
  if (k.startsWith('jc-hb-')) return accionHB(J, a);      // ★ 05-dic Eventos x2
  if (k.startsWith('jc-ba-')) return accionBA(J, a);      // ★ 06-dic los bonos al azar (Eventos x2)
  const A = J.borr.asistencia, R = J.borr.ruleta, T = J.borr.tira;
  switch (k) {
    case 'jc-p-tipo': { const { r } = reglaActual(J); if (!r) return; r.premios[i] = a.dataset.t === 'rcoin' ? { rcoin: 1000 } : { item: 0, cant: 1 }; repintarDia(J); if (a.dataset.t === 'item') abrirBuscarItem($(`[data-accion="jc-p-buscar"][data-i="${i}"]`), i); else programarPreviaAsis(); break; }
    case 'jc-p-agregar': { const { r } = reglaActual(J); if (!r || r.premios.length >= 6) return; r.premios.push({ rcoin: 1000 }); repintarDia(J); const f = $(`[data-jc="as-p-rcoin"][data-i="${r.premios.length - 1}"]`); if (f) f.focus(); programarPreviaAsis(); break; }
    case 'jc-p-quitar': { const { r } = reglaActual(J); if (!r || r.premios.length < 2) return; r.premios.splice(i, 1); repintarDia(J); programarPreviaAsis(); break; }
    case 'jc-p-buscar': abrirBuscarItem(a, i); return;
    case 'jc-p-forma': { const { r } = reglaActual(J); const p = r && r.premios[i]; if (!p || p.item == null) return;
      if (a.dataset.f === 'dias') { if (p.dias == null) { delete p.cant; p.dias = 30; } } else if (p.cant == null) { delete p.dias; p.cant = 1; }
      repintarDia(J); programarPreviaAsis(0); break; }
    case 'jc-regla-crear': { const { x, al } = reglaActual(J); if (!x) return; fijarRegla(A, al, x, { premios: (x.premios || []).map(p => { const q = Object.assign({}, p); delete q.nombre; return q; }) }); repintarDia(J); programarPreviaAsis(0); break; }
    case 'jc-regla-quitar': { const { x, al } = reglaActual(J); if (!x || al === 'base') return; fijarRegla(A, al, x, null); J.alcance = null; repintarDia(J); programarPreviaAsis(0); break; }
    case 'jc-ru-agregar': if (R.casillas.length < 16) { R.casillas.push({ tipo: 'rcoin', monto: 100, prob: 0 }); pintarCuerpoJ(`[data-jc="ru-prob"][data-i="${R.casillas.length - 1}"]`); programarPreviaRuleta(); } break;
    case 'jc-ru-quitar': if (R.casillas.length > 2) {
      R.casillas.splice(i, 1);
      if (R.rcoin_casilla === i) { const p = R.casillas.findIndex(c => c.tipo === 'rcoin'); R.rcoin_casilla = p < 0 ? 0 : p; } else if (R.rcoin_casilla > i) R.rcoin_casilla--;
      pintarCuerpoJ(); programarPreviaRuleta();
    } break;
    case 'jc-ru-mover': { const d = i + Number(a.dataset.d); if (d < 0 || d >= R.casillas.length) return; [R.casillas[i], R.casillas[d]] = [R.casillas[d], R.casillas[i]];
      if (R.rcoin_casilla === i) R.rcoin_casilla = d; else if (R.rcoin_casilla === d) R.rcoin_casilla = i;
      pintarCuerpoJ(`[data-accion="jc-ru-mover"][data-i="${d}"][data-d="${a.dataset.d}"]`); programarPreviaRuleta(); break; }
    case 'jc-ti-agregar': if (T.length < 50) { T.push({ id: null, texto: '', siempre: true, vence: null, activo: true, _k: 'n' + Date.now() }); pintarCuerpoJ(`[data-jc="ti-texto"][data-i="${T.length - 1}"]`); } break;
    case 'jc-ti-quitar': T.splice(i, 1); pintarCuerpoJ(); break;
    case 'jc-ti-siempre': { const f = T[i]; if (!f) return; f.siempre = a.dataset.v === '1'; if (f.siempre) f.vence = null; else if (!f.vence) f.vence = Math.floor(Date.now() / 1000 / 3600 + 24 * 7) * 3600;
      pintarCuerpoJ(`[data-accion="jc-ti-siempre"][data-i="${i}"][data-v="${a.dataset.v}"]`); break; }
    case 'jc-lz-etq': J.borr.lanzamiento.etiqueta = a.dataset.v; $$('[data-accion="jc-lz-etq"]').forEach(b => b.setAttribute('aria-pressed', b === a)); break;
    default: return;
  }
  cambioJ();
}
function cambioJc(el, final) {
  const J = S.jc; if (!J) return;
  const k = el.dataset.jc, i = Number(el.dataset.i), v = el.type === 'checkbox' ? el.checked : el.value;
  if (k === 'as-alcance') { J.alcance = v; repintarDia(J); return; }
  if (!puedeJc(J, J.tab)) return;
  if (k.startsWith('pg-')) {
    if (J.publicando || !J.borr.pagina) return;
    const P = J.borr.pagina;
    if (k === 'pg-sello' || k === 'pg-titulo') P.banner[k.slice(3)] = v;
    else if (['pg-presentacion-titulo', 'pg-presentacion-texto', 'pg-presentacion-arte'].includes(k)) {
      const p = P.presentacion ||= { titulo: '', texto: '', arte: '1' };
      p[k.slice(16)] = v;
      const contador = $('#pgPresentacionCuenta'); if (contador) contador.textContent = String(p.texto.length);
      const quitar = $('#pgQuitarPresentacion'); if (quitar) quitar.hidden = false;
    }
    else if (k === 'pg-caja-titulo' || k === 'pg-caja-texto') P.cajas[i][k.slice(8)] = v;
    else if (k === 'pg-idioma-id' || k === 'pg-idioma-nombre') P.idiomas[i][k.slice(10)] = v;
    else if (k === 'pg-idioma-avance') {           // ★ 23-nov: el % de traducción (vacío = no se muestra)
      const n = String(v).trim() === '' ? null : Math.max(0, Math.min(100, parseInt(v, 10) || 0));
      if (n === null) delete P.idiomas[i].avance; else P.idiomas[i].avance = n;
    }
    else if (k === 'pg-voz-id' || k === 'pg-voz-nombre') P.voces[i][k.slice(7)] = v;
    cambioJ(); return;
  }
  const A = J.borr.asistencia, R = J.borr.ruleta, T = J.borr.tira;
  if (k.startsWith('rr-') || k.startsWith('rm-') || k.startsWith('lk-')) return cambioNuevo(J, el, final);      // ★ 02-dic
  if (k.startsWith('hb-')) return cambioHB(J, el, final);      // ★ 05-dic Eventos x2
  if (k.startsWith('ba-')) return cambioBA(J, el, final);      // ★ 06-dic los bonos al azar
  const num = (a, b) => { if (v === '' && !final) return null; const n = entre(v, a, b); if (final && String(n) !== String(el.value)) el.value = n; return n; };
  switch (k) {
    case 'as-activa': A.activa = v; pintarCuerpoJ('[data-jc="as-activa"]'); break;
    case 'as-tardias': { const n = num(0, 31); if (n === null) return; A.tardias_mes = n; break; }
    case 'as-titulo': { const { r } = reglaActual(J); if (!r) return; if (String(v).trim()) r.titulo = v; else delete r.titulo; programarPreviaAsis(); break; }
    case 'as-racha': { const { r } = reglaActual(J); if (!r) return; if (v) r.racha = true; else delete r.racha; programarPreviaAsis(); break; }
    case 'as-p-rcoin': case 'as-p-cant': case 'as-p-dias': {
      const { r } = reglaActual(J); if (!r || !r.premios[i]) return;
      const campo = k.slice(5), n = num(campo === 'rcoin' ? 1 : campo === 'cant' ? 1 : 0, campo === 'rcoin' ? 1000000 : campo === 'cant' ? 999 : 365);
      if (n === null) return; r.premios[i][campo] = n; programarPreviaAsis(); break; }
    case 'ru-activa': R.activa = v; pintarCuerpoJ('[data-jc="ru-activa"]'); programarPreviaRuleta(); break;
    case 'ru-precio': { const n = num(1, 100); if (n === null) return; R.precio = n; programarPreviaRuleta(); break; }
    case 'ru-precio_rcoin': { const n = num(0, 1000000); if (n === null) return; const antes = R.precio_rcoin > 0; R.precio_rcoin = n;
      if (n > 0 && (R.casillas[R.rcoin_casilla] || {}).tipo !== 'rcoin') { const p = R.casillas.findIndex(c => c.tipo === 'rcoin'); if (p >= 0) R.rcoin_casilla = p; }
      if (antes !== n > 0) pintarCuerpoJ('[data-jc="ru-precio_rcoin"]'); programarPreviaRuleta(); break; }
    case 'ru-dias_ropa': { const n = num(0, 365); if (n === null) return; R.dias_ropa = n; programarPreviaRuleta(); break; }
    case 'ru-monto': { const n = num(1, 100000); if (n === null) return; R.casillas[i].monto = n; programarPreviaRuleta(); break; }
    case 'ru-tipo': { const c = R.casillas[i]; if (!c) return;
      R.casillas[i] = v === 'rcoin' ? { tipo: 'rcoin', monto: c.tipo === 'rcoin' ? c.monto : 100, prob: c.prob } : { tipo: 'ropa', nivel: v === 'detallada' ? 'detallada' : 'simple', prob: c.prob };
      if (R.precio_rcoin > 0 && (R.casillas[R.rcoin_casilla] || {}).tipo !== 'rcoin') { const q = R.casillas.findIndex(x => x.tipo === 'rcoin'); if (q >= 0) R.rcoin_casilla = q; }
      pintarCuerpoJ(`[data-jc="ru-tipo"][data-i="${i}"]`); programarPreviaRuleta(); break; }
    case 'ru-prob': { const n = num(0, 1000); if (n === null) return; R.casillas[i].prob = n; actualizarPcts(J); programarPreviaRuleta(); break; }
    case 'ru-mayor-prob': case 'ru-mayor-dias': case 'ru-mayor-suerte_desde': case 'ru-mayor-suerte_tope': {
      const campo = k.slice(9), n = num(0, campo === 'prob' ? 1000 : campo === 'dias' ? 365 : 10000000); if (n === null) return;
      R.mayor = R.mayor || {}; R.mayor[campo] = n; if (campo === 'prob') actualizarPcts(J); programarPreviaRuleta(); break; }
    case 'ru-sinropa': { const n = num(1, 100000), kk = Number(el.dataset.k); if (n === null || kk >= 8) return;
      const m = Array.isArray(R.rcoin_sin_ropa) && R.rcoin_sin_ropa.length ? R.rcoin_sin_ropa : [n];
      while (m.length <= kk) m.push(m[m.length - 1]);
      m[kk] = n; R.rcoin_sin_ropa = m; programarPreviaRuleta(); break; }
    case 'ru-rc': R.rcoin_casilla = Number(v); pintarCuerpoJ(`[data-jc="ru-rc"][value="${v}"]`); programarPreviaRuleta(); break;
    case 'ti-texto': T[i].texto = v; refrescarFilaTira(J, i); break;
    case 'ti-activo': T[i].activo = v; refrescarFilaTira(J, i); break;
    case 'ti-vence': { const t = v ? Math.floor(new Date(v).getTime() / 1000) : null; T[i].vence = Number.isFinite(t) ? t : null; refrescarFilaTira(J, i); break; }
    case 'lz-desde': { J.borr.lanzamiento.desde_peru = v; const t = epochPeru(v), s = $('#lzSu'); if (s) s.textContent = t ? `En su hora: ${fechaEpoch(t)}` : 'Falta el día y la hora.'; break; }
    default: return;
  }
  cambioJ();
}
/* buscar un ítem para un premio (por número o por nombre, en el catálogo del juego) */
let busqReloj = null;
function abrirBuscarItem(ancla, i, alElegir) {
  if (!ancla) return;
  abrirPop(ancla, `<div class="jc-buscar"><label class="campo">${ic('search', 's16')}<span class="sr">Buscar ítem</span><input id="jcBusq" placeholder="Número o nombre del ítem" autocomplete="off" spellcheck="false"></label>
    <div id="jcBusRes" class="jc-bus-res" aria-live="polite"><p>Escriba el número o parte del nombre.</p></div></div>`, 320);
  pop._i = i;
  pop._alElegir = alElegir || null;
  pop.setAttribute('role', 'dialog'); pop.setAttribute('aria-label', 'Buscar ítem');
  const inp = $('#jcBusq'); if (inp) inp.focus();
}
async function buscarItem(q) {
  const J = S.jc, res = $('#jcBusRes'); if (!J || !res) return;
  q = q.trim();
  if (!q) { res.innerHTML = '<p>Escriba el número o parte del nombre.</p>'; return; }
  res.innerHTML = '<p>Buscando…</p>';
  const r = await api(`contenido/items?juego=${encodeURIComponent(J.jid)}&entorno=${J.env}&q=${encodeURIComponent(q)}`);
  if (!$('#jcBusRes') || $('#jcBusq').value.trim() !== q) return;
  if (!r.ok) { res.innerHTML = `<p>${errTxt(r)}</p>`; return; }
  const its = r.d.items || [];
  its.forEach(x => { J.nombres[x.item] = x.nombre; });
  res.innerHTML = its.length ? its.map(x => `<button type="button" data-accion="jc-item-elegir" data-item="${Number(x.item)}"><span class="ip svg chico" style="--c:${hashStr(String(x.item)) % 2 ? '243,38,134' : '179,139,255'}">${ic('gift')}</span><span>${esc(x.nombre)}</span><small>#${Number(x.item)}</small></button>`).join('')
    : `<p>Ningún ítem coincide con «${esc(q)}».</p>`;
}
function elegirItem(id) {
  const J = S.jc, i = pop ? pop._i : null, fn = pop ? pop._alElegir : null; cerrarPop();
  if (fn) { if (J) fn(Number(id)); return; }
  const { r } = reglaActual(J); if (!r || i == null || !r.premios[i]) return;
  const p = r.premios[i], antes = p.dias != null ? { dias: p.dias } : { cant: p.cant || 1 };
  r.premios[i] = Object.assign({ item: Number(id) }, antes);
  repintarDia(J);
  const b = $(`[data-accion="jc-p-buscar"][data-i="${i}"]`); if (b) b.focus();
  programarPreviaAsis(0);
  cambioJ();
}

/* ══════════════════════════════════════════════════════════════════════════════════════════════
   ★ 20-nov · FASE C — la GESTIÓN de cada juego, en la MISMA página del juego (#/j/<juego>/<live|test>/<parte>):
     resumen    el TABLERO: ¿anda el servidor?, quién está, las salas, los que están sin chat y lo que hay para mirar
     personas   buscar (apodo, Eñeños-ID, usuario) → las personas con TODOS sus personajes juntos → la ficha de uno
                (#/j/<juego>/<env>/personas/<uid>): datos, actividad en preguntas con su respuesta, y las acciones
   Los datos son los del panel viejo del juego, a través de servidor/gestion.py (lista cerrada). Lo que su cuenta puede
   hacer lo dice `gestion/mios` (acciones y cupos): un botón que no puede usar se ve apagado, con «Lo asigna un ADMIN».
   ⛔ A un moderador el Coordinador le saca IP, login y «misma IP»: nada de esto se rompe si faltan.
   ══════════════════════════════════════════════════════════════════════════════════════════════ */
const G_TABS = ['resumen', 'personas', 'seguridad', 'circulos', 'cupones', 'gmnpc', 'horario'];
JC_TABS.resumen = ['Tablero', 'dash'];
JC_TABS.personas = ['Personas', 'users'];
const esG = k => G_TABS.includes(k);
const ASIG_TIP = 'Lo asigna un ADMIN';
/* ★ 20-nov · el CONTRATO común (GunBound, EDA y los que vengan, `documentacion/CONTRATO_PANEL.md`): la gestión se arma
   con lo que el juego DECLARA en `capacidades` (acciones y monedas). Un botón aparece sólo si el juego lo sabe hacer Y
   la cuenta tiene permiso. Cuando el juego aprende algo nuevo, aparece solo. */
const esC = J => !!(J && (J.c || (J.g && J.g.mios && J.g.mios.tipo === 'contrato1')));
const capC = (J, a) => !!(J && J.g && J.g.cap && (J.g.cap.acciones || []).includes(a));
const puedeG = (J, a) => !!(J && J.g && J.g.mios && (J.g.mios.acciones || []).includes(a) && (!esC(J) || capC(J, a)));
/* ★ 11-dic (Love Ritmo): el permiso de la cuenta solo, y lo que el juego declara con OTRO nombre que la acción del
   Coordinador: «cuerpo» se hace con el permiso «apodo»; vestir (`ropa/poner`) con «item/dar» */
const tieneG = (J, a) => !!(J && J.g && J.g.mios && (J.g.mios.acciones || []).includes(a));
const capAlguna = (J, ...as) => as.some(a => capC(J, a));
const sabePoner = J => capAlguna(J, 'ropa/poner', 'ropa', 'item/dar');
const puedeCuerpo = J => capC(J, 'cuerpo') && tieneG(J, 'apodo');
const puedePoner = J => sabePoner(J) && tieneG(J, 'item/dar');
const gRuta = (J, r) => `gestion/${encodeURIComponent(J.jid)}/${J.env}/${r}`;
const ID_C = /^[A-Za-z0-9_.-]{1,40}$/;
const selOk = (J, s) => (esC(J) ? ID_C : /^\d+$/).test(String(s || ''));
const urlPj = (J, uid) => `#/j/${esc(J.jid)}/${J.env}/personas/${esC(J) ? (ID_C.test(String(uid)) ? esc(uid) : '') : Number(uid)}`;
S.capJuego = {};
const monedasC = J => (J.g && J.g.cap && Array.isArray(J.g.cap.monedas) ? J.g.cap.monedas : []).filter(m => m && m.id != null);
const nomMoneda = (J, id) => (monedasC(J).find(m => String(m.id) === String(id)) || {}).nombre || cap(String(id));
const cuandoTxt = c => (typeof c === 'number' || /^\d{9,11}$/.test(String(c || '')) ? fechaEpoch(c) : fechaTxt(c));
const valorTxt = v => (typeof v === 'number' ? miles(v) : v === true ? 'Sí' : v === false ? 'No' : v == null || v === '' ? '—' : esc(v));
const signo = n => (n > 0 ? '+' : n < 0 ? '−' : '') + miles(Math.abs(n));
const compacto = n => { n = Math.abs(Number(n) || 0); if (n >= 1e6) return (n / 1e6).toFixed(n >= 1e7 ? 0 : 1).replace('.', ',').replace(/,0$/, '') + ' M'; if (n >= 1e4) return Math.round(n / 1e3) + ' k'; return miles(n); };
const diaCorto = f => { const d = new Date(f + 'T12:00:00'); return `${DIAS_C[d.getDay()].toLowerCase()} ${d.getDate()} ${MESES[d.getMonth()]}`; };
const horasTxt = min => (min < 1 ? '0 min' : fmtDur(min));
async function gPost(J, ruta, cuerpo) {
  const r = await api('gestion', { juego: J.jid, entorno: J.env, ruta, cuerpo: cuerpo || {} });
  if (r.ok && r.d && r.d.cupos && J.g) J.g.mios.cupos = r.d.cupos;
  return r;
}
/* un botón de acción que respeta los permisos: apagado (con candado y el porqué) si su cuenta no lo tiene */
function gBtn(J, accion, { acc, icono, txt, datos = '', cls = 'btn chico', off = '' }) {
  if (!puedeG(J, accion)) return `<button type="button" class="${cls} g-sin" disabled title="${ASIG_TIP}">${ic('lock', 's14')}${txt}<span class="sr"> (${ASIG_TIP.toLowerCase()})</span></button>`;
  if (off) return `<button type="button" class="${cls}" disabled title="${esc(off)}">${ic(icono, 's14')}${txt}</button>`;
  return `<button type="button" class="${cls}" data-accion="${acc}" ${datos}>${ic(icono, 's14')}${txt}</button>`;
}
function nuevoG(mios) {
  return { mios, tipo: mios.tipo || 'r2beat', cap: null, ok: false, dias: 14, q: '', res: null, fichas: {}, filtro: '', estado: 'todos', t: 0, verTabla: false };
}

/* ══════════════ ★ 26-nov · SEGURIDAD (R2Beat 2013) — lo de Hysteria: el antitrampa central, la PC de cada cuenta
   (la máquina / HWID) y los interruptores de los topes, que valen AL INSTANTE (sin reiniciar el juego). Rutas del
   juego: `servidor/seguridad_panel.py`. La acción «seguridad» se asigna a moderadores; los interruptores son SÓLO de
   ADMIN («seguridad/ajustes»). ⛔ A un moderador el Coordinador le saca el login de las cuentas (va como `login`). ══ */
JC_TABS.seguridad = ['Seguridad', 'lock'];
const RIESGO_EV = { informativo: ['Info', ''], bajo: ['Bajo', ''], medio: ['Medio', 'oro'], alto: ['Alto', 'rojo'], critico: ['Crítico', 'rojo'] };
const ESTADO_EV = { nuevo: 'Nuevo', revisado: 'Revisado', confirmado: 'Confirmado', descartado: 'Descartado', sancionado: 'Sancionado', permitido: 'Permitido' };
/* ★ 29-nov · EL REDISEÑO (Eñeños: «switches activar desactivar castigos de exp rcoin + lista de usuarios, + en la fila del
   usuario su falta + sancionar o ignorar o marcar a la lista de permitidos, lista de permitidos editable, todo puede ir
   o volver a un estado pasado»; boceto aprobado). Tres partes y el historial:
     1 · Castigos de EXP y Rcoin   un switch para todos y uno por grupo (ToolBit, bots…), AL INSTANTE (sólo ADMIN)
     2 · Jugadores detectados      una fila por cuenta: su falta, cuántas lleva, y Sancionar · Ignorar · Permitir
     3 · Permitidos                lo permitido para todos, con su nota (editable) y Quitar
         Lo que se hizo            cada cambio, con «Deshacer»
   Los eventos uno por uno (lo de antes) quedan abajo, para mirar el detalle. Un juego sin el rediseño (prod viejo)
   sigue mostrando los eventos como antes. */
const VISTAS_SEG = [['abierto', 'Por decidir'], ['sancionado', 'Sancionados'], ['ignorado', 'Ignorados'], ['permitido', 'Permitidos'], ['todo', 'Todos']];
const ESTADO_FILA = { abierto: ['Por decidir', ''], sancionado: ['Sancionado', 'rojo'], ignorado: ['Ignorado', ''], permitido: ['Permitido', 'verde'] };
// la «firma» en criollo: una zona de memoria se dice como rango; lo demás va como código
const ZONA_RE = /^zona:0x([0-9A-Fa-f]{8})$/;
const firmaTxt = f => { const m = ZONA_RE.exec(String(f || '')); if (!m) return f ? `<code>${esc(f)}</code>` : '<span class="tenue">la regla entera</span>';
  const ini = parseInt(m[1], 16); return `zona de memoria <code>0x${m[1].toUpperCase()}</code>–<code>0x${(ini + 0xFFF).toString(16).toUpperCase().padStart(8, '0')}</code>`; };
// ★ 28-nov: qué cosa se permite (la firma del evento: el md5 de la dll, el módulo…); sin firma = la regla entera
const queEv = e => `${esc(e.que || e.regla)} · ${firmaTxt(e.firma)}`;
const EV_ID = /^[0-9a-f]{8,64}$/;
const tieneSeg = J => !!(J && J.g && J.g.ok && !esC(J) && puedeG(J, 'seguridad'));
async function cargarSeguridad(J) {
  const G = J.g; if (!G || G.segCargando) return;
  G.seg = G.seg || { estado: 'nuevo', riesgo: '', jugador: '', vista: 'abierto' };
  const s = G.seg;
  G.segCargando = true;
  const q = new URLSearchParams({ limite: '100' });
  if (s.estado) q.set('estado', s.estado);
  if (s.riesgo) q.set('riesgo_min', s.riesgo);
  if (s.jugador) q.set('jugador', s.jugador);
  const qj = new URLSearchParams({ estado: s.vista || 'abierto' });
  if (s.jugador) qj.set('jugador', s.jugador);
  const [r, e, p, j, h] = await Promise.all([api(gRuta(J, 'seguridad')), api(gRuta(J, 'seguridad/eventos?' + q)),
    api(gRuta(J, 'seguridad/permitidos')), api(gRuta(J, 'seguridad/jugadores?' + qj)), api(gRuta(J, 'seguridad/historial'))]);
  G.segCargando = false;
  if (S.jc !== J) return;
  s.perm = p.ok ? p.d : null;
  s.r = r.ok ? r.d : null; s.err = r.ok ? null : errTxt(r);
  s.ev = e.ok ? e.d.eventos || [] : null; s.everr = e.ok ? null : errTxt(e);
  s.jug = j.ok ? j.d : null;                                     // null = el juego todavía no tiene el rediseño
  s.hist = h.ok ? h.d.historial || [] : null;
  s.t = Date.now();
  pintarSeguridad(J);
}
function pintarSeguridad(J) { if (J.tab === 'seguridad') { const c = $('#gSeg'); if (c) c.innerHTML = cuerpoSeguridad(J); } }
function edSeguridad(J) { return `<div id="gSeg" role="tabpanel" aria-labelledby="jcTab-seguridad">${cuerpoSeguridad(J)}</div>`; }
const topeTxt = n => (Number(n) ? `<b>${Number(n)}</b> a la vez` : '<b>sin tope</b>');
// un switch: prendido / apagado; sin permiso, apagado con candado
function swSeg(J, k, on, etiqueta, puede) {
  return `<button type="button" class="g-sw" role="switch" aria-checked="${!!on}" aria-label="${esc(etiqueta)}"${puede ? ` data-accion="g-seg-castigo" data-k="${esc(k)}"` : ' disabled title="Sólo ADMIN"'}><span class="g-sw-bola"></span></button>`;
}
function bloqueCastigos(J) {
  const s = J.g.seg, c = (s.r && s.r.castigos) || {}, a = (s.r && s.r.ajustes) || {}, m = (s.r && s.r.maquina) || {};
  const puede = puedeG(J, 'seguridad/castigos');
  const nc = Number((s.r && s.r.no_cobran) || 0), esp = Number((s.r && s.r.esperan) || 0);
  const ahora = `<p class="g-seg-ahora">${nc ? `<b>${miles(nc)} ${nc === 1 ? 'jugador no cobra' : 'jugadores no cobran'}</b> ahora` : 'Ahora <b>todos cobran</b>'}
    · ${esp ? `<b>${miles(esp)} ${esp === 1 ? 'cuenta espera' : 'cuentas esperan'}</b> que se decida su sanción` : 'nadie espera sanción'}</p>`;
  const cab = `<div class="caja-cab"><h3 id="gSegCas">${ic('coins', 's16')}Castigos de EXP y Rcoin</h3><span class="sub">prendido = esa carrera no le paga EXP ni Rcoin · vale al instante, sin reiniciar</span></div>`;
  const fila = (k, on, t, d, extra = '') => `<li${extra}><div class="g-sw-txt"><b>${esc(t)}</b><small>${d}</small></div>
    <span class="g-sw-est ${on ? 'on' : ''}">${k === 'todos' ? (on ? 'Prendidos' : 'Apagados') : on ? 'No cobra' : 'Sólo anota'}</span>${swSeg(J, k, on, t, puede)}</li>`;
  const grupos = (c.grupos || []).map(g => fila(g.k, g.on, g.t, esc(g.d))).join('');
  const baneo = Number(c.baneo_en) ? `a la <b>${Number(c.baneo_en)}.ª</b> falta, baneo para siempre (1.ª fuera · 2.ª fuera con advertencia)` : '<b>nunca</b> banea solo';
  const mas = `<details class="g-seg-mas"${c.disponible ? '' : ' open'}><summary>${c.disponible ? 'Más ajustes: cómo se sanciona, cuentas por PC e IP' : 'Cuentas por PC e IP'}</summary>
    <ul class="g-seg-lista">
      ${c.disponible ? `<li><span>Sancionar en silencio<small>prendido: el jugador no se entera y la sanción la decide un ADMIN abajo; apagado: lo echa en el momento</small></span>
        <span class="g-sw-est ${c.silencioso ? 'on' : ''}">${c.silencioso ? 'En silencio' : 'Al instante'}</span>${swSeg(J, 'silencioso', c.silencioso, 'Sancionar en silencio', puede)}</li>
      <li><span>La escalera de faltas<small>${c.faltas_en === 'coordinador' ? 'la lleva Cuenta Eñeños (vale para toda la cuenta)' : 'la lleva el juego'}</small></span><span>${baneo}</span></li>` : ''}
      <li><span>Cuentas por PC</span>${topeTxt(a.max_cuentas_maquina)}</li>
      <li><span>Baneo por PC<small>banear una cuenta banea también sus PC</small></span><b>${a.baneo_maquina ? 'Prendido' : 'Apagado'}</b></li>
      <li><span>Cuentas por IP</span>${topeTxt(a.max_cuentas_ip)}</li>
    </ul>
    ${!Number(a.max_cuentas_maquina) && !a.baneo_maquina ? `<p class="tenue g-nota">${ic('info', 's14')} La máquina sólo <b>anota</b>: registra qué cuentas entran desde cada PC, pero todavía no rechaza a nadie.</p>` : ''}
    <p class="tenue g-nota"><span>${miles(m.pcs)} PC anotadas · ${miles(m.pcs_compartidas)} con más de una cuenta (la que más, ${miles(m.max_cuentas_en_una_pc)}) · ${miles(m.pcs_baneadas)} baneadas. Quién comparte PC se ve en la ficha de cada personaje.</span></p>
    <div class="accs">${puedeG(J, 'seguridad/ajustes') ? `<button type="button" class="btn chico" data-accion="g-seg-ajustes">${ic('lock', 's14')}Cambiar topes</button>`
      : `<button type="button" class="btn chico g-sin" disabled title="Sólo ADMIN">${ic('lock', 's14')}Cambiar topes<span class="sr"> (sólo ADMIN)</span></button>`}</div></details>`;
  if (!c.disponible) {
    return `<section class="caja" aria-labelledby="gSegCas">${cab}<p class="tenue g-nota">${ic('info', 's14')} Este servidor todavía no sabe prender y apagar los castigos en vivo: llega con la próxima actualización del juego.</p>${mas}</section>`;
  }
  return `<section class="caja${c.todos ? '' : ' g-seg-apagados'}" aria-labelledby="gSegCas">${cab}${ahora}
    <ul class="g-sws">${fila('todos', c.todos, 'Todos los castigos', c.todos ? 'Prendidos: cada uno hace lo que dice abajo.' : '<b>Apagados: todos cobran.</b> Se sigue anotando todo.', ' class="g-sw-todos"')}${grupos}</ul>
    ${puede ? '' : `<p class="tenue g-nota">${ic('lock', 's14')} Prender y apagar castigos es sólo de ADMIN.</p>`}${mas}</section>`;
}
function proximaFalta(n, baneo) {
  const k = Number(n || 0) + 1, b = Number(baneo || 0);
  if (b && k >= b) return `sería su ${k}.ª falta: <b class="g-rojo">baneo</b>`;
  if (b && k === b - 1) return `sería su ${k}.ª falta: fuera con advertencia`;
  return `sería su ${k}.ª falta: fuera`;
}
function bloqueJugadores(J) {
  const s = J.g.seg, d = s.jug;
  if (!d) return '';
  const boton = (k, t) => `<button type="button" class="chipb" data-accion="g-seg-vista" data-k="${k}" aria-pressed="${(s.vista || 'abierto') === k}">${t}</button>`;
  const filtros = `<div class="g-seg-filtros"><div class="chips" role="group" aria-label="Qué jugadores">${VISTAS_SEG.map(([k, t]) => boton(k, t)).join('')}</div>
    <label class="campo g-seg-q"><span class="sr">Jugador</span><input id="gSegQ" maxlength="60" autocomplete="off" placeholder="Apodo o usn" value="${esc(s.jugador || '')}"></label>
    <button type="button" class="btn chico" data-accion="g-seg-buscar">${ic('search', 's14')}Buscar</button>
    <button type="button" class="btn chico fantasma" data-accion="g-seg-recargar">${ic('refresh', 's14')}Actualizar</button></div>`;
  const L = d.jugadores || [], baneo = d.baneo_en;
  const filas = !L.length ? vacio('Nadie acá', (s.vista || 'abierto') === 'abierto' ? 'No hay nada por decidir: todo lo detectado ya fue visto.' : 'Pruebe con otro filtro.')
    : `<ul class="g-seg-jug">${L.map((f, i) => {
      const quien = f.uid != null ? `<a href="${urlPj(J, f.uid)}">${esc(f.nick || '#' + f.uid)}</a>` : `<b>${esc(f.nick || '—')}</b>`;
      const est = ESTADO_FILA[f.estado] || ESTADO_FILA.abierto;
      const ok = EV_ID.test(String(f.evento || ''));
      const faltas = f.faltas == null ? '' : `<span class="tenue">${Number(f.faltas) ? `lleva ${miles(f.faltas)} ${Number(f.faltas) === 1 ? 'falta' : 'faltas'}` : 'sin faltas'}</span>`;
      const firma = f.firma ? ` <span class="tenue">· ${firmaTxt(f.firma)}</span>` : '';
      const det = [f.descripcion ? esc(f.descripcion) : '', `${fechaTxt(f.ultimo || f.cuando)}${Number(f.veces) > 1 ? ` · ${miles(f.veces)} veces` : ''}`,
        f.otras && f.otras.length ? `también: ${f.otras.map(esc).join(', ').toLowerCase()}` : '',
        f.estado === 'abierto' && f.faltas != null ? proximaFalta(f.faltas, baneo) : '',
        f.estado !== 'abierto' && (f.revisado_por || f.nota) ? `${f.revisado_por ? `por ${esc(f.revisado_por)}` : ''}${f.nota ? ` · «${esc(f.nota)}»` : ''}` : ''].filter(Boolean).join(' · ');
      const acc = !ok ? '' : f.estado === 'abierto'
        ? `${gBtn(J, 'seguridad/sancionar', { acc: 'g-seg-sancionar', icono: 'gavel', txt: 'Sancionar', datos: `data-i="${i}"`, cls: 'btn chico peligro' })}
           ${gBtn(J, 'seguridad', { acc: 'g-seg-ignorar', icono: 'check', txt: 'Ignorar', datos: `data-i="${i}"`, cls: 'btn chico fantasma' })}
           ${f.firma != null && f.firma !== '' ? gBtn(J, 'seguridad/permitir', { acc: 'g-seg-permitir-j', icono: 'shieldok', txt: 'Permitir', datos: `data-i="${i}"`, cls: 'btn chico fantasma' }) : ''}`
        : f.deshacer ? `<button type="button" class="btn chico g-desh" data-accion="g-seg-deshacer" data-h="${Number(f.deshacer)}">${ic('history', 's14')}Deshacer</button>` : '';
      return `<li><div class="g-seg-jug-txt"><div class="g-seg-ev-cab">${quien}${f.estado !== 'abierto' ? `<span class="chip ${est[1]}">${est[0]}</span>` : ''}${f.no_cobra ? '<span class="chip oro">no cobra</span>' : ''}${faltas}</div>
          <p class="g-seg-falta"><b>${esc(f.que || f.regla)}</b>${firma}</p>${det ? `<p class="tenue">${det}</p>` : ''}</div>
        ${acc ? `<div class="accs">${acc}</div>` : ''}</li>`;
    }).join('')}</ul>`;
  return `<section class="caja" aria-labelledby="gSegJug"><div class="caja-cab"><h3 id="gSegJug">${ic('users', 's16')}Jugadores detectados</h3><span class="sub">uno por fila, con su falta · lo más grave primero${Number(d.total) > L.length ? ` · ${miles(L.length)} de ${miles(d.total)}` : ''}</span></div>
    ${filtros}${filas}
    <p class="tenue g-nota">${ic('info', 's14')}<span><b>Sancionar</b> suma una falta (o advierte, suspende, banea). <b>Ignorar</b> = fue un error: vuelve a cobrar y no suma nada. <b>Permitir</b> = eso que usa queda bien para todos. Todo se puede deshacer.</span></p></section>`;
}
function bloquePermitidos(J) {
  const s = J.g.seg, p = s.perm;
  if (!p || !p.disponible) return '';
  const puedeP = puedeG(J, 'seguridad/permitir');
  const filas = !p.permitidos.length ? `<p class="tenue">Nada permitido todavía. «Permitir» en un jugador lo manda acá.</p>`
    : `<ul class="g-seg-perm-l">${p.permitidos.map((x, i) => `<li><div><p><b>${esc(x.que || x.regla)}</b> · ${firmaTxt(x.firma)}</p>
        <p class="tenue">${x.por ? `por ${esc(x.por)} · ` : ''}${fechaTxt(x.cuando)}${x.nota ? ` · «${esc(x.nota)}»` : ''}</p></div>
        <div class="accs">${puedeP && p.nota_editable ? `<button type="button" class="btn chico fantasma" data-accion="g-seg-nota" data-i="${i}">${ic('msg', 's14')}Nota</button>` : ''}
          ${puedeP ? `<button type="button" class="btn chico fantasma" data-accion="g-seg-quitar" data-regla="${esc(x.regla)}" data-firma="${esc(x.firma || '')}">${ic('x', 's14')}Quitar</button>` : ''}</div></li>`).join('')}</ul>`;
  return `<section class="caja" aria-labelledby="gSegPerm"><div class="caja-cab"><h3 id="gSegPerm">${ic('shieldok', 's16')}Permitidos</h3><span class="sub">lo que se puede usar sin castigo, para todos</span></div>${filas}</section>`;
}
function bloqueHistorial(J) {
  const h = J.g.seg.hist;
  if (!h) return '';
  const admin = puedeG(J, 'seguridad/castigos');
  const filas = !h.length ? '<p class="tenue">Todavía no se hizo nada desde acá.</p>'
    : `<ul class="g-seg-hist">${h.slice(0, 15).map(x => `<li><span class="tenue">${fechaEpoch(x.cuando)}</span><span><span class="${x.deshecho_cuando ? 'g-deshecho' : ''}">${esc(x.por || '')} · ${esc(x.que)}</span>${x.deshecho_cuando ? ` <span class="tenue">(deshecho por ${esc(x.deshecho_por || '')})</span>` : ''}</span>
        ${x.puede_deshacer ? (x.solo_admin && !admin ? `<button type="button" class="btn chico g-sin" disabled title="Sólo ADMIN">${ic('lock', 's14')}Deshacer</button>`
          : `<button type="button" class="btn chico g-desh" data-accion="g-seg-deshacer" data-h="${Number(x.id)}">${ic('history', 's14')}Deshacer</button>`) : ''}</li>`).join('')}</ul>`;
  return `<section class="caja" aria-labelledby="gSegHist"><div class="caja-cab"><h3 id="gSegHist">${ic('history', 's16')}Lo que se hizo</h3><span class="sub">cada cambio, con quién y cuándo · se deshace de lo último a lo primero</span></div>${filas}</section>`;
}
function bloqueEventos(J) {
  const s = J.g.seg, rh = ((s.r && s.r.eventos_hoy) || {}).riesgo || {}, h = (s.r && s.r.eventos_hoy) || {};
  const boton = (acc, k, v, t) => `<button type="button" class="chipb" data-accion="${acc}" data-k="${k}" aria-pressed="${v === k}">${t}</button>`;
  const filtros = `<div class="g-seg-filtros">
    <div class="chips" role="group" aria-label="Estado">${boton('g-seg-estado', 'nuevo', s.estado, 'Sin revisar')}${boton('g-seg-estado', 'permitido', s.estado, 'Permitidos')}${boton('g-seg-estado', '', s.estado, 'Todos')}</div>
    <div class="chips" role="group" aria-label="Riesgo">${boton('g-seg-riesgo', '', s.riesgo, 'Cualquier riesgo')}${boton('g-seg-riesgo', 'medio', s.riesgo, 'Medio o más')}${boton('g-seg-riesgo', 'alto', s.riesgo, 'Alto o más')}</div>
    ${s.jug ? '' : `<label class="campo g-seg-q"><span class="sr">Jugador</span><input id="gSegQ" maxlength="60" autocomplete="off" placeholder="Apodo o usn" value="${esc(s.jugador || '')}"></label>
    <button type="button" class="btn chico" data-accion="g-seg-buscar">${ic('search', 's14')}Buscar</button>
    <button type="button" class="btn chico fantasma" data-accion="g-seg-recargar">${ic('refresh', 's14')}Actualizar</button>`}</div>`;
  const evs = s.ev;
  const filasEv = !evs ? vacio('No se pudieron leer los eventos', s.everr || '')
    : !evs.length ? vacio('No hay eventos con ese filtro', s.estado === 'nuevo' ? 'Todo lo que detectó el antitrampa ya fue revisado.'
      : s.estado === 'permitido' ? 'Nada fue permitido todavía.' : 'Pruebe con otro filtro.')
    : `<ul class="g-seg-ev">${evs.map(e => {
      const r = RIESGO_EV[e.riesgo] || [esc(e.riesgo), ''];
      const quien = e.uid != null ? `<a href="${urlPj(J, e.uid)}">${esc(e.nick || '#' + e.uid)}</a>` : esc(e.nick || (e.usn != null ? 'usn ' + e.usn : '—'));
      const abierto = e.estado === 'nuevo' || e.estado === 'revisado' || e.estado === 'confirmado';
      const ok = EV_ID.test(String(e.evento || ''));
      return `<li><div class="g-seg-ev-cab"><span class="chip ${r[1]}">${r[0]}</span><b>${esc(e.regla)}</b><span class="tenue">${esc(e.categoria || '')}</span>
          <span class="g-seg-ev-quien">${quien}</span><span class="tenue">${fechaTxt(e.cuando)}${Number(e.repeticiones) > 1 ? ` · ×${miles(e.repeticiones)}` : ''}</span>
          <span class="chip">${ESTADO_EV[e.estado] || esc(e.estado)}</span></div>
        ${e.descripcion ? `<p>${esc(e.descripcion)}</p>` : ''}
        ${e.nota || e.revisado_por ? `<p class="tenue">${e.revisado_por ? `por ${esc(e.revisado_por)}` : ''}${e.nota ? ` · «${esc(e.nota)}»` : ''}</p>` : ''}
        ${abierto && ok ? `<div class="accs">${e.estado === 'nuevo' ? gBtn(J, 'seguridad', { acc: 'g-seg-ev', icono: 'eye', txt: 'Revisado', datos: `data-k="revisar" data-ev="${esc(e.evento)}"` }) : ''}
          ${gBtn(J, 'seguridad', { acc: 'g-seg-ev', icono: 'check', txt: 'Falso positivo', datos: `data-k="descartar" data-ev="${esc(e.evento)}"`, cls: 'btn chico fantasma' })}
          ${'firma' in e ? gBtn(J, 'seguridad/permitir', { acc: 'g-seg-permitir', icono: 'shieldok', txt: 'Permitido', datos: `data-ev="${esc(e.evento)}"`, cls: 'btn chico fantasma' }) : ''}</div>` : ''}</li>`;
    }).join('')}</ul>`;
  const sub = `${miles(h.total)} ${Number(h.total) === 1 ? 'evento' : 'eventos'} hoy · ${miles(h.cuentas)} ${Number(h.cuentas) === 1 ? 'cuenta' : 'cuentas'}`;
  const chips = `<div class="chips">${Object.keys(RIESGO_EV).filter(k => rh[k]).map(k => `<span class="chip ${RIESGO_EV[k][1]}">${RIESGO_EV[k][0]} <b>${miles(rh[k])}</b></span>`).join('') || '<span class="tenue">Nada hoy.</span>'}</div>`;
  const cuerpo = `${chips}${filtros}${filasEv}`;
  // con el rediseño, los eventos uno por uno quedan plegados (el detalle a pedido); sin él, a la vista como antes
  return s.jug ? `<details class="caja g-seg-detalle"${s.evAbierto ? ' open' : ''}><summary><b>${ic('eye', 's16')}Los eventos uno por uno</b> <span class="tenue">${sub} · el detalle técnico</span></summary>${cuerpo}</details>`
    : `<section class="caja" aria-labelledby="gSegEv"><div class="caja-cab"><h3 id="gSegEv">${ic('eye', 's16')}Eventos del antitrampa</h3><span class="sub">${sub} · el más nuevo primero · revisar no sanciona a nadie</span></div>${cuerpo}</section>`;
}
function cuerpoSeguridad(J) {
  const G = J.g, s = G.seg;
  if (!s || !s.t) return `<div class="caja g-cargando"><span class="esq" style="height:120px"></span><span class="esq" style="height:240px"></span><span class="tenue">Cargando la seguridad…</span></div>`;
  if (!s.r) return `<section class="caja">${vacio('No se pudo leer la seguridad del juego', s.err || 'Pruebe en un rato.')}</section>`;
  return `<div class="g-seg-col">${bloqueCastigos(J)}${bloqueJugadores(J)}${bloquePermitidos(J)}${bloqueHistorial(J)}${bloqueEventos(J)}</div>`;
}
/* ══════════════ ★ 27-nov · CUPONES DE ROPA (R2Beat 2013) — Eñeños: «la sección de cupones del panel viejo era muy
   confusa: escribir nombre o código del ítem, el ítem seleccionado, cuántos cupones y cuántos usos tendrá cada uno;
   sólo para ropa». Rutas del juego: `cupones` (cupon.py). El Coordinador REARMA el pedido (`gestion._cupon_de_ropa`):
   una prenda, por uno de sus plazos de la tienda, sin Rcoin. La acción «cupones» se asigna a moderadores. ══ */
JC_TABS.cupones = ['Cupones', 'ticket'];
const CUP_MAX = 1000, CUP_USOS_MAX = 1000;
const PLAZO_DIAS = { P7: 7, P30: 30, P365: 365, PI: 0 };
const plazoTxt = d => (Number(d) === 0 ? 'Permanente' : `${Number(d)} días`);
const ROPA_FAM = ['fullset', 'head_accessory'];             // ★ igual que gestion.es_ropa: wardrobe_*, trajes enteros, accesorios de cabeza
// ★ 27-nov: además de la ROPA, los ítems COLLAB del Excel (`colab` lo marca el Coordinador en el catálogo): tarjetas,
//   slots, poses, auras, monturas, anillos… por sus plazos; los de uso único, una unidad (permanente). Nada con cargas.
const esPrenda = x => /^wardrobe_/.test(String(x.familia || '')) || ROPA_FAM.includes(x.familia);
// ★ 06-dic (Eñeños: «que cupones pueda generar ese y otros ítems que fueron creados» → «todo lo que no se gasta»): cualquier
//   ítem por sus plazos (o uso único), menos lo que va por cargas. Lo decide de nuevo el servidor (`gestion._cupon_de_ropa`).
const esRopa = x => !!(x && !x.cargas && plazosDe(x).length);
const plazosDe = x => { const p = [...new Set((x.duraciones || []).filter(k => k in PLAZO_DIAS).map(k => PLAZO_DIAS[k]))].sort((a, b) => (a === 0) - (b === 0) || b - a); return p.length ? p : ((x.duraciones || []).includes('PN') ? [0] : []); };
const icCup = x => (x && !esPrenda(x) ? 'sparkle' : 'shirt');
const tieneCup = J => !!(J && J.g && J.g.ok && !esC(J) && puedeG(J, 'cupones'));
const cupEstado = J => (J.g.cup = J.g.cup || { q: '', filas: null, elegido: null, dias: 0, cantidad: 1, usos: 1, nota: '', hecho: null, lista: null, lt: 0 });
function edCupones(J) { return `<div id="gCup" role="tabpanel" aria-labelledby="jcTab-cupones">${cuerpoCupones(J)}</div>`; }
function cuerpoCupones(J) {
  const C = cupEstado(J), it = C.elegido;
  const paso = (n, t, sub = '') => `<div class="caja-cab"><h3><span class="g-cup-n" aria-hidden="true">${n}</span>${t}</h3>${sub ? `<span class="sub">${sub}</span>` : ''}</div>`;
  const prenda = it
    ? `<div class="g-item-elegido"><span class="ip svg" style="--c:243,38,134">${ic(icCup(it))}</span><div><b>${esc(it.nombre)}</b><small>#${Number(it.id)}</small></div><button type="button" class="btn chico fantasma" data-accion="g-cup-otra">Elegir otra</button></div>`
    : `<label class="campo">${ic('search', 's16')}<span class="sr">Nombre o código del ítem</span><input id="gCupQ" value="${esc(C.q)}" placeholder="Nombre o código del ítem…" autocomplete="off" spellcheck="false"></label>
      <div class="jc-bus-res g-items" id="gCupRes" role="listbox" aria-label="Ítems">${resCupones(C)}</div>`;
  const ps = it ? plazosDe(it) : [];
  const total = (Number(C.cantidad) || 0) * (Number(C.usos) || 0);
  const listo = it && ps.includes(C.dias) && C.cantidad >= 1 && C.cantidad <= CUP_MAX && C.usos >= 1 && C.usos <= CUP_USOS_MAX;
  const form = `<section class="caja g-cup">${paso(1, 'El ítem', 'cualquiera que no se gaste')}${prenda}</section>
    <section class="caja g-cup"${it ? '' : ' aria-disabled="true"'}>${paso(2, 'Por cuánto tiempo', 'los plazos con que la vende la tienda')}
      ${it ? `<div class="chips" role="group" aria-label="Duración">${ps.map(d => `<button type="button" class="chipb" data-accion="g-cup-dias" data-k="${d}" aria-pressed="${d === C.dias}">${plazoTxt(d)}</button>`).join('')}</div>`
        : '<p class="tenue">Primero elija el ítem.</p>'}</section>
    <section class="caja g-cup"${it ? '' : ' aria-disabled="true"'}>${paso(3, 'Cuántos cupones')}
      <div class="g-cup-num">
        <label class="campo"><span>Cupones</span><input id="gCupN" type="number" min="1" max="${CUP_MAX}" inputmode="numeric" value="${Number(C.cantidad) || 1}"${it ? '' : ' disabled'}></label>
        <label class="campo"><span>Usos de cada cupón</span><input id="gCupU" type="number" min="1" max="${CUP_USOS_MAX}" inputmode="numeric" value="${Number(C.usos) || 1}"${it ? '' : ' disabled'}></label>
        <label class="campo g-cup-nota"><span>Nota <small class="tenue">(opcional: para qué es)</small></span><input id="gCupNota" maxlength="200" value="${esc(C.nota)}" placeholder="Ej.: sorteo del Discord"${it ? '' : ' disabled'}></label>
      </div>
      <p class="g-cup-resumen" id="gCupRes2" role="status">${it ? resumenCup(C, total) : ''}</p>
      <div class="accs"><button type="button" class="btn prim" data-accion="g-cup-generar"${listo && !C.generando ? '' : ' disabled'}>${C.generando ? '<span class="giro-btn" aria-hidden="true"></span>Generando…' : `${ic('ticket', 's16')}Generar ${it ? miles(C.cantidad) + ' ' + (Number(C.cantidad) === 1 ? 'cupón' : 'cupones') : 'cupones'}`}</button>
        <span id="gCupErr" class="g-cup-err" role="alert">${C.err ? esc(C.err) : ''}</span></div></section>`;
  const h = C.hecho;
  const hecho = h ? `<section class="caja g-cup-hecho" aria-labelledby="gCupHecho"><div class="caja-cab"><h3 id="gCupHecho">${ic('check', 's16')}Listo: ${miles(h.codigos.length)} ${h.codigos.length === 1 ? 'cupón' : 'cupones'}</h3><span class="sub">${esc(h.txt)}</span></div>
      <textarea class="g-cup-codigos" readonly rows="${Math.min(10, Math.max(2, h.codigos.length))}" aria-label="Los códigos">${esc(h.codigos.join('\n'))}</textarea>
      <div class="accs"><button type="button" class="btn" data-accion="g-cup-copiar">${ic('copy', 's14')}Copiar todos</button><span class="tenue">Se canjean en el lobby del juego, en «Ingresar cupón».</span></div></section>` : '';
  return `<div class="g-cup-grid"><div>${form}</div><div>${hecho}${registroCupones(J)}${listaCupones(J)}</div></div>`;
}
function resumenCup(C, total) {
  const n = Number(C.cantidad) || 0, u = Number(C.usos) || 0;
  if (n < 1 || n > CUP_MAX) return `<span class="g-cup-err">Los cupones van de 1 a ${miles(CUP_MAX)}.</span>`;
  if (u < 1 || u > CUP_USOS_MAX) return `<span class="g-cup-err">Los usos van de 1 a ${miles(CUP_USOS_MAX)}.</span>`;
  return `Se generan <b>${miles(n)}</b> ${n === 1 ? 'código' : 'códigos'}; cada uno se puede usar <b>${miles(u)}</b> ${u === 1 ? 'vez' : 'veces'} (en total, hasta <b>${miles(total)}</b> ${total === 1 ? 'persona' : 'personas'}). Cada canje da «<b>${esc(C.elegido.nombre)}</b>» · ${plazoTxt(C.dias).toLowerCase()}.`;
}
function resCupones(C) {
  if (!C.q) return '<p class="tenue g-nada">Escriba para buscar en el catálogo.</p>';
  if (C.err_q) return `<p class="tenue g-nada">${esc(C.err_q)}</p>`;
  if (!C.filas) return '<p class="tenue g-nada">Buscando…</p>';
  const ropa = C.filas.filter(esRopa);
  if (!ropa.length) return `<p class="tenue g-nada">No hay ítems para cupón con «${esc(C.q)}»${C.filas.length ? ` (hay ${miles(C.filas.length)} que se gastan por cargas o no tienen un plazo: no van por cupón)` : ''}.</p>`;
  return ropa.slice(0, 40).map(x => `<button type="button" data-cup-it="${Number(x.id)}"><span class="ip svg chico" style="--c:243,38,134">${ic(icCup(x))}</span><span>${esc(x.nombre)}${x.colab && !esPrenda(x) ? ' <span class="chip violeta g-cup-colab">collab</span>' : ''}</span><small>#${Number(x.id)}</small></button>`).join('');
}
/* ★ 27-nov (Eñeños: «que salga quién los ha creado, más remarcado; los demás no ven el código entero, pero sí su estado y
   nota; cancelar los no reclamados; los usados no desaparecen: van a su categoría, con quién los usó»). El servidor del
   Coordinador manda cada cupón con su `ref`, su `estado` y si se ve el código (`ve_codigo` = lo creó usted, o es ADMIN):
   acá sólo se dibuja. Las acciones viajan por `ref`, nunca por código. */
const CUP_CATS = [['por_canjear', 'Por canjear'], ['usado', 'Usados'], ['cancelado', 'Cancelados']];
const creadorTxt = c => String(c.creador || '—').replace(/^coordinador:/, '');
// ★ 06-dic (Eñeños: «que los cupones tengan un log más visible de quién los generó, quién generó de último, quién usó»).
//   El REGISTRO lo arma el servidor del Coordinador (`gestion._cupones_registro`) con la lista del juego: acá sólo se dibuja.
function registroCupones(J) {
  const R = J.g.cup.registro;
  if (!R) return '';
  const qPrem = x => (x.rcoin && !x.item ? `${miles(x.rcoin)} Rcoin` : `${esc(String(x.item || '—'))}${x.dias != null ? ' · ' + plazoTxt(x.dias).toLowerCase() : ''}`);
  const u = R.ultima, up = u && (u.premios || [])[0];
  const ultima = u ? `<p class="g-cup-reg-ult">${ic('ticket', 's16')}<span>Generó de último <b class="g-cup-reg-quien">${esc(creadorTxt(u))}</b>: ${miles(u.codigos)} ${Number(u.codigos) === 1 ? 'cupón' : 'cupones'} de «${up ? esc(up.nombre || '#' + up.item) : (u.rcoin ? miles(u.rcoin) + ' Rcoin' : '—')}»${up ? ' · ' + plazoTxt(up.dias).toLowerCase() : ''} <span class="tenue">· ${u.creado ? `${fechaEpoch(u.creado)} (${haceSeg(u.creado)})` : ''}</span></span></p>`
    : '<p class="tenue">Todavía no se generó ningún cupón.</p>';
  const quienes = (R.por_creador || []).length ? `<div class="g-cup-reg-bloque"><b>Quién generó</b><ul class="g-cup-reg-creadores">${R.por_creador.slice(0, 12).map(x =>
    `<li><span class="chip violeta g-cup-creador">${ic('user', 's14')}${esc(creadorTxt(x))}</span><span>${miles(x.codigos)} ${Number(x.codigos) === 1 ? 'cupón' : 'cupones'} en ${miles(x.tandas)} ${Number(x.tandas) === 1 ? 'tanda' : 'tandas'}</span><span class="tenue">${x.ultimo ? haceSeg(x.ultimo) : ''}</span></li>`).join('')}</ul></div>` : '';
  const canjes = `<div class="g-cup-reg-bloque"><b>Quién los usó</b>${(R.canjes || []).length ? `<ul class="g-cup-reg-canjes">${R.canjes.map(x =>
    `<li><b>${esc(x.apodo || '#' + x.uid)}</b><span>canjeó ${qPrem(x)}</span><span class="tenue">de ${esc(creadorTxt(x))} · ${x.cuando ? haceSeg(x.cuando) : ''}</span></li>`).join('')}</ul>`
    : '<p class="tenue">Nadie canjeó todavía.</p>'}${Number(R.usados) > Number(R.de_cupones) ? `<p class="tenue">De los ${miles(R.de_cupones)} cupones usados más nuevos (hay ${miles(R.usados)}).</p>` : ''}</div>`;
  return `<section class="caja g-cup-registro" aria-labelledby="gCupReg"><div class="caja-cab"><h3 id="gCupReg">${ic('history', 's16')}Registro</h3><span class="sub">quién generó, el último y quién los usó</span></div>${ultima}<div class="g-cup-reg-cols">${quienes}${canjes}</div></section>`;
}
function listaCupones(J) {
  const C = J.g.cup, L = C.lista, cat = C.cat || 'por_canjear';
  const cab = `<div class="caja-cab"><h3>${ic('history', 's16')}Cupones</h3><button type="button" class="btn icono fantasma" data-accion="g-cup-recargar" aria-label="Actualizar" title="Actualizar">${ic('refresh', 's16')}</button></div>`;
  if (!L) return `<section class="caja">${cab}${C.lerr ? vacio('No se pudo leer la lista', esc(C.lerr)) : '<span class="esq" style="height:120px"></span>'}</section>`;
  const n = k => L.filter(c => (c.estado || 'por_canjear') === k).length;
  const chips = `<div class="chips g-cup-cats" role="group" aria-label="Categoría">${CUP_CATS.map(([k, t]) =>
    `<button type="button" class="chipb" data-accion="g-cup-cat" data-k="${k}" aria-pressed="${k === cat}">${t} <b>${miles(n(k))}</b></button>`).join('')}</div>`;
  const ver = L.filter(c => (c.estado || 'por_canjear') === cat);
  const ayuda = cat === 'usado' ? '<p class="tenue g-cup-ayuda">Los que se usaron del todo salen solos de «Por canjear» y quedan acá, con quién los canjeó.</p>'
    : cat === 'cancelado' ? '<p class="tenue g-cup-ayuda">Apagados o vencidos: no se borran, y los suyos se pueden reactivar si no vencieron.</p>' : '';
  if (!ver.length) return `<section class="caja">${cab}${chips}${ayuda}${vacio('No hay cupones acá', cat === 'por_canjear' ? 'Los que genere aparecen acá.' : '')}</section>`;
  return `<section class="caja">${cab}${chips}${ayuda}<ul class="g-cup-lista">${ver.slice(0, 60).map(c => {
    const p = (c.premios || [])[0], que = p ? `${esc(p.nombre || '#' + p.item)} · ${plazoTxt(p.dias).toLowerCase()}` : (c.rcoin ? `${miles(c.rcoin)} Rcoin` : '—');
    const usos = Number(c.usos) ? `${miles(c.usados)}/${miles(c.usos)} usos` : `${miles(c.usados)} usos (sin tope)`;
    const vencido = c.vence && Number(c.vence) * 1000 <= Date.now();
    const codigo = c.ve_codigo ? `<code>${esc(c.codigo)}</code>` : `<code class="g-cup-tapado" title="Sólo lo ve quien lo creó">${esc(c.codigo)}</code>`;
    const creador = `<span class="chip ${c.mio ? 'oro' : 'violeta'} g-cup-creador" title="Lo creó">${ic(c.mio ? 'crown' : 'user', 's14')}${esc(creadorTxt(c))}${c.mio ? ' · usted' : ''}</span>`;
    const accs = [];
    if (c.ve_codigo && c.estado === 'por_canjear') accs.push(`<button type="button" class="btn chico fantasma" data-accion="g-cup-cancelar" data-k="${esc(c.ref)}">Cancelar</button>`);
    if (c.ve_codigo && c.estado === 'cancelado' && !vencido) accs.push(`<button type="button" class="btn chico fantasma" data-accion="g-cup-reactivar" data-k="${esc(c.ref)}">Reactivar</button>`);
    if (Number(c.usados) > 0) accs.push(`<button type="button" class="btn chico fantasma" data-accion="g-cup-quien" data-k="${esc(c.ref)}" aria-expanded="${!!(C.canjes && C.canjes[c.ref])}">¿Quién lo canjeó?</button>`);
    const cj = C.canjes && C.canjes[c.ref];
    const quien = !cj ? '' : cj.err ? `<small class="g-cup-err">${esc(cj.err)}</small>`
      : !cj.filas ? '<small class="tenue">Buscando…</small>'
      : `<ul class="g-cup-canjes">${cj.filas.map(x => `<li><b>${esc(x.apodo || '#' + x.uid)}</b> <span class="tenue">${x.cuando ? fechaEpoch(x.cuando) : ''}</span></li>`).join('') || '<li class="tenue">Nadie todavía.</li>'}</ul>`;
    const usaron = (c.canjeado_por || []).length && !cj ? `<small class="g-cup-usaron">${ic('check', 's14')}Lo usó: ${c.canjeado_por.map(x => `<b>${esc(x.apodo || '#' + x.uid)}</b>`).join(', ')}${Number(c.usados) > c.canjeado_por.length ? ` y ${miles(Number(c.usados) - c.canjeado_por.length)} más` : ''}</small>` : '';
    return `<li>${codigo}${creador}<span>${que}</span><span class="tenue">${usos}${vencido ? ' · vencido' : ''}</span><small class="tenue">Lo generó ${esc(creadorTxt(c))} · ${c.creado ? fechaEpoch(c.creado) : ''}${c.nota ? ' · «' + esc(c.nota) + '»' : ''}</small>${usaron}${accs.length ? `<div class="accs">${accs.join('')}</div>` : ''}${quien}</li>`;
  }).join('')}</ul>${ver.length > 60 ? `<p class="tenue">Se muestran los 60 más nuevos de ${miles(ver.length)}.</p>` : ''}</section>`;
}
async function canjesCupon(J, ref) {
  const C = cupEstado(J); C.canjes = C.canjes || {};
  if (C.canjes[ref]) { delete C.canjes[ref]; pintarCupones(J); return; }
  C.canjes[ref] = {}; pintarCupones(J);
  const r = await api(gRuta(J, 'cupones/canjes?ref=' + encodeURIComponent(ref)));
  if (S.jc !== J) return;
  C.canjes[ref] = r.ok ? { filas: r.d.canjes || [] } : { err: errTxt(r) };
  pintarCupones(J);
}
function cambiarCupon(J, ref, accion) {
  const C = cupEstado(J), c = (C.lista || []).find(x => x.ref === ref); if (!c) return;
  const cancelar = accion === 'cancelar';
  confirmar({ titulo: cancelar ? '¿Cancelar este cupón?' : '¿Reactivar este cupón?', icono: 'ticket', peligro: cancelar, ok: cancelar ? 'Cancelar cupón' : 'Reactivar',
    txt: cancelar ? `<b>${esc(c.codigo)}</b> deja de poder canjearse. No se borra: queda en «Cancelados» y se puede reactivar.` : `<b>${esc(c.codigo)}</b> se vuelve a poder canjear.`,
    alAceptar: async () => {
      const r = await gPost(J, 'cupones/cancelar', { refs: [ref], accion });
      if (!r.ok) { toast({ t: 'No se pudo', sub: esc((r.d && r.d.error) || `Error ${r.status}`), tipo: 'error' }); return; }
      toast({ t: cancelar ? 'Cupón cancelado' : 'Cupón reactivado', sub: esc(c.codigo) });
      C.lt = 0; cargarCupones(J);
    } });
}
function pintarCupones(J, foco) {
  const c = $('#gCup'); if (!c || J.tab !== 'cupones') return;
  c.innerHTML = cuerpoCupones(J); montarCupones(J);
  if (foco) { const f = $(foco); if (f) { f.focus(); if (f.setSelectionRange && f.type !== 'number') f.setSelectionRange(f.value.length, f.value.length); } }
}
let cupReloj = null, cupN = 0;
function montarCupones(J) {
  const C = cupEstado(J), q = $('#gCupQ'), res = $('#gCupRes');
  if (q) q.addEventListener('input', () => {
    C.q = q.value.trim().slice(0, 40); C.filas = null; C.err_q = null; clearTimeout(cupReloj);
    if (!C.q) { res.innerHTML = resCupones(C); return; }
    cupReloj = setTimeout(async () => {
      const n = ++cupN, r = await api(gRuta(J, 'catalogo?q=' + encodeURIComponent(C.q)));
      if (n !== cupN || S.jc !== J) return;
      C.filas = r.ok ? r.d.filas || [] : []; C.err_q = r.ok ? null : errTxt(r);
      const rr = $('#gCupRes'); if (rr) rr.innerHTML = resCupones(C);
    }, 250);
  });
  if (res) res.addEventListener('click', e => {
    const b = e.target.closest('[data-cup-it]'); if (!b) return;
    const x = (C.filas || []).find(f => Number(f.id) === Number(b.dataset.cupIt)); if (!esRopa(x)) return;
    const ps = plazosDe(x);
    C.elegido = x; C.dias = ps.includes(0) ? 0 : ps[0]; C.hecho = null; C.err = null;
    pintarCupones(J, '#gCupN');
  });
  const num = (id, k) => {
    const i = $(id); if (!i) return;
    i.addEventListener('input', () => {
      C[k] = Math.floor(Number(i.value) || 0); C.err = null;
      const r2 = $('#gCupRes2'); if (r2 && C.elegido) r2.innerHTML = resumenCup(C, C.cantidad * C.usos);
      const b = $('[data-accion="g-cup-generar"]');
      if (b) {
        const ok = C.cantidad >= 1 && C.cantidad <= CUP_MAX && C.usos >= 1 && C.usos <= CUP_USOS_MAX;
        b.disabled = !ok || !!C.generando;
        b.innerHTML = `${ic('ticket', 's16')}Generar ${miles(C.cantidad)} ${C.cantidad === 1 ? 'cupón' : 'cupones'}`;
      }
    });
  };
  num('#gCupN', 'cantidad'); num('#gCupU', 'usos');
  const nota = $('#gCupNota'); if (nota) nota.addEventListener('input', () => { C.nota = nota.value.slice(0, 200); });
}
async function cargarCupones(J) {
  const C = cupEstado(J); if (C.lcargando) return;
  C.lcargando = true;
  const r = await api(gRuta(J, 'cupones'));
  C.lcargando = false; if (S.jc !== J) return;
  C.lista = r.ok ? r.d.cupones || [] : null; C.registro = r.ok ? r.d.registro || null : C.registro; C.lerr = r.ok ? null : errTxt(r); C.lt = Date.now();
  pintarCupones(J);
}
function generarCupones(J) {
  const C = cupEstado(J), it = C.elegido; if (!it || !puedeG(J, 'cupones') || C.generando) return;
  const n = C.cantidad, u = C.usos;
  if (!(n >= 1 && n <= CUP_MAX && u >= 1 && u <= CUP_USOS_MAX) || !plazosDe(it).includes(C.dias)) return;
  confirmar({ titulo: `¿Generar ${miles(n)} ${n === 1 ? 'cupón' : 'cupones'}?`, icono: 'ticket', peligro: false, ok: 'Generar',
    txt: `«<b>${esc(it.nombre)}</b>» · ${plazoTxt(C.dias).toLowerCase()} · ${miles(u)} ${u === 1 ? 'uso' : 'usos'} cada uno.`,
    alAceptar: async () => {
      C.generando = true; C.err = null; pintarCupones(J);
      const r = await gPost(J, 'cupones', { item: it.id, dias: C.dias, cantidad: n, usos: u, nota: C.nota });
      C.generando = false;
      if (!r.ok) { C.err = (r.d && r.d.error) || `Error ${r.status}`; pintarCupones(J); return; }
      C.hecho = { codigos: r.d.codigos || [], txt: `«${it.nombre}» · ${plazoTxt(C.dias).toLowerCase()} · ${u} ${u === 1 ? 'uso' : 'usos'} cada uno` };
      toast({ t: `${miles(C.hecho.codigos.length)} ${C.hecho.codigos.length === 1 ? 'cupón generado' : 'cupones generados'}`, sub: esc(it.nombre) });
      C.lt = 0; cargarCupones(J);
    } });
}

/* ══════════════ ★ 27-nov · CUENTAS «GM NPC» (R2Beat 2013) — Eñeños: «cuentas desechables […] de poder npc, rate exp o
   rate rcoin o tocar campanas […] con los nombres o ropas del rar […] de 1 solo uso y sus acciones quedan registradas
   como que moderador generó y usó la cuenta». Ruta del juego: `gmnpc` (servidor/gm_npc.py), que crea TODO: la cuenta
   Eñeños, el personaje con el traje puesto y las campanas. La clave llega UNA vez y sólo vive en esta pantalla.
   La acción «gm_npc» se asigna a moderadores. ══ */
JC_TABS.gmnpc = ['GM NPC', 'crown'];
const GMN_NPCS = [['king', 'King', 'chico'], ['silver', 'Silver', 'chico'], ['lindsey', 'Lindsey', 'chica'],
  ['marie', 'Marie', 'chica'], ['nari', 'Nari', 'chica'], ['sue', 'Sue', 'chica']];
const GMN_ESTADO = { 'sin usar': ['Sin usar', 'azul'], 'en uso': ['En uso', 'verde'], cerrada: ['Cerrada', ''], vencida: ['Vencida', ''] };
const tieneGmn = J => !!(J && J.g && J.g.ok && !esC(J) && puedeG(J, 'gm_npc'));
const gmnEstado = J => (J.g.gmn = J.g.gmn || { npc: 'king', hecho: null, lista: null, lt: 0, h: 12 });
function edGmNpc(J) { return `<div id="gGmn" role="tabpanel" aria-labelledby="jcTab-gmnpc">${cuerpoGmNpc(J)}</div>`; }
function cuerpoGmNpc(J) {
  const G = gmnEstado(J), h = G.hecho;
  const npcs = `<div class="g-gmn-npcs" role="radiogroup" aria-label="El NPC">${GMN_NPCS.map(([k, n, s]) =>
    `<button type="button" class="g-gmn-npc" role="radio" data-accion="g-gmn-npc" data-k="${k}" aria-checked="${G.npc === k}"><span class="g-gmn-ini" aria-hidden="true">${n[0]}</span><b>${n}</b><small>${s}</small></button>`).join('')}</div>`;
  const nombre = (GMN_NPCS.find(x => x[0] === G.npc) || [, ''])[1];
  const form = `<section class="caja"><div class="caja-cab"><h3>${ic('crown', 's16')}Crear una cuenta GM NPC</h3><span class="sub">de UNA sesión</span></div>
      ${npcs}
      <ul class="g-gmn-poderes">
        <li>${ic('users', 's14')}<span><b>Llenar la sala con NPC</b> · <code>.npc full</code> · <code>.npc 3</code> · <code>.npc off</code></span></li>
        <li>${ic('coins', 's14')}<span><b>Rates de EXP y Rcoin</b> · <code>.rate exp 2</code> · <code>.rate coin 1.5</code> · <code>.rate off</code></span></li>
        <li>${ic('bell', 's14')}<span><b>Tocar campanas</b> · trae de oro y de plata (normales y «+») en el inventario</span></li>
        <li>${ic('mega', 's14')}<span><b>Anuncios</b> · <code>.aviso texto</code> · <code>.gm1 texto</code></span></li>
      </ul>
      <p class="tenue">Todo lo que haga queda en la auditoría <b>a su nombre</b>. Se cierra sola al salir del juego (cambiar de canal no la cierra) o si nadie entra en ${Number(G.h) || 12} h.</p>
      <div class="accs"><button type="button" class="btn prim" data-accion="g-gmn-crear"${G.creando ? ' disabled' : ''}>${G.creando ? '<span class="giro-btn" aria-hidden="true"></span>Creando…' : `${ic('plus', 's16')}Crear GM-${esc(nombre)}`}</button>
        <span class="g-cup-err" role="alert">${G.err ? esc(G.err) : ''}</span></div></section>`;
  const listo = h ? `<section class="caja g-gmn-hecho" aria-labelledby="gGmnHecho"><div class="caja-cab"><h3 id="gGmnHecho">${ic('check', 's16')}Lista: ${esc(h.nick)}</h3><span class="sub">anótela ahora: la clave no se vuelve a mostrar</span></div>
      <dl class="g-gmn-datos"><dt>Usuario</dt><dd><code>${esc(h.usuario)}</code></dd><dt>Clave</dt><dd><code>${esc(h.clave)}</code></dd></dl>
      <div class="accs"><button type="button" class="btn" data-accion="g-gmn-copiar">${ic('copy', 's14')}Copiar usuario y clave</button>
        <button type="button" class="btn fantasma" data-accion="g-gmn-anotada">Ya la anoté</button></div>
      <p class="tenue">Se entra con el launcher, como cualquier cuenta. Sirve para una sola sesión.</p></section>` : '';
  return `<div class="g-cup-grid"><div>${form}</div><div>${listo}${listaGmNpc(J)}</div></div>`;
}
function listaGmNpc(J) {
  const G = gmnEstado(J), L = G.lista;
  const cab = `<div class="caja-cab"><h3>${ic('history', 's16')}Últimas cuentas GM NPC</h3><button type="button" class="btn icono fantasma" data-accion="g-gmn-recargar" aria-label="Actualizar" title="Actualizar">${ic('refresh', 's16')}</button></div>`;
  if (!L) return `<section class="caja">${cab}${G.lerr ? vacio('No se pudo leer la lista', esc(G.lerr)) : '<span class="esq" style="height:120px"></span>'}</section>`;
  if (!L.length) return `<section class="caja">${cab}${vacio('Todavía no hay cuentas GM NPC', 'Las que cree aparecen acá.')}</section>`;
  return `<section class="caja">${cab}<ul class="g-cup-lista">${L.slice(0, 30).map(c => {
    const [t, tipo] = GMN_ESTADO[c.estado] || [c.estado, 'tenue'];
    const abierta = c.estado === 'sin usar' || c.estado === 'en uso';
    return `<li><b>${esc(c.nick)}</b><span class="chip ${tipo}">${esc(t)}</span><span class="tenue">${c.motivo ? esc(c.motivo) : ''}</span>
      <small class="tenue">${c.creado ? fechaEpoch(c.creado) : ''}${c.creado_por ? ' · ' + esc(String(c.creado_por).replace(/^coordinador:/, '')) : ''}</small>
      ${abierta ? `<button type="button" class="btn chico fantasma" data-accion="g-gmn-cerrar" data-k="${Number(c.usn)}">Cerrar ya</button>` : ''}</li>`;
  }).join('')}</ul></section>`;
}
function pintarGmNpc(J) { const c = $('#gGmn'); if (c && J.tab === 'gmnpc') c.innerHTML = cuerpoGmNpc(J); }
async function cargarGmNpc(J) {
  const G = gmnEstado(J); if (G.lcargando) return;
  G.lcargando = true;
  const r = await api(gRuta(J, 'gmnpc'));
  G.lcargando = false; if (S.jc !== J) return;
  G.lista = r.ok ? r.d.cuentas || [] : null; G.lerr = r.ok ? null : errTxt(r); G.lt = Date.now();
  if (r.ok && r.d.sin_usar_h) G.h = r.d.sin_usar_h;
  pintarGmNpc(J);
}
function crearGmNpc(J) {
  const G = gmnEstado(J), npc = GMN_NPCS.find(x => x[0] === G.npc);
  if (!npc || !puedeG(J, 'gm_npc') || G.creando) return;
  confirmar({ titulo: `¿Crear la cuenta GM-${npc[1]}?`, icono: 'crown', peligro: false, ok: 'Crear',
    txt: 'Es de una sola sesión, y lo que haga queda a su nombre en la auditoría.',
    alAceptar: async () => {
      G.creando = true; G.err = null; G.hecho = null; pintarGmNpc(J);
      const r = await gPost(J, 'gmnpc', { npc: npc[0] });
      G.creando = false;
      if (!r.ok) { G.err = (r.d && r.d.error) || `Error ${r.status}`; pintarGmNpc(J); return; }
      G.hecho = { usuario: r.d.usuario, clave: r.d.clave, nick: r.d.nick };
      toast({ t: 'Cuenta GM NPC creada', sub: esc(r.d.nick) });
      G.lt = 0; cargarGmNpc(J);
    } });
}
function cerrarGmNpc(J, usn) {
  const G = gmnEstado(J), c = (G.lista || []).find(x => Number(x.usn) === Number(usn)); if (!c) return;
  confirmar({ titulo: `¿Cerrar ${esc(c.nick)}?`, icono: 'lock', peligro: true, ok: 'Cerrar',
    txt: 'No se puede volver a usar. Si está jugando, sale del juego.',
    alAceptar: async () => {
      const r = await gPost(J, 'gmnpc/cerrar', { usn: Number(usn) });
      if (!r.ok) { toast({ t: 'No se pudo cerrar', sub: esc((r.d && r.d.error) || `Error ${r.status}`), tipo: 'error' }); return; }
      G.lista = r.d.cuentas || G.lista; G.lt = Date.now(); pintarGmNpc(J);
    } });
}

/* ★ 28-nov · PERMITIR (sólo ADMIN): la cosa de ese evento queda permitida PARA TODOS y el evento va a «Permitidos» */
function permitirEvento(J, ev) {
  if (!puedeG(J, 'seguridad/permitir') || !EV_ID.test(String(ev || ''))) return;
  const e = ((J.g.seg && J.g.seg.ev) || []).find(x => x.evento === ev); if (!e) return;
  permitirModal(J, ev, e);
}
/* ★ 29-nov · permitir desde la fila de un jugador. Si lo detectado es una DIRECCIÓN de memoria, se elige: sólo esa
   dirección (lo más seguro) o toda su zona de 4 KB (Eñeños: «¿podríamos permitir por sección de memoria?») */
function permitirJug(J, i) {
  const f = ((J.g.seg.jug || {}).jugadores || [])[Number(i)];
  if (!f || !puedeG(J, 'seguridad/permitir') || !EV_ID.test(String(f.evento || ''))) return;
  permitirModal(J, f.evento, f);
}
function permitirModal(J, ev, e) {
  const zona = ZONA_RE.test(String(e.zona || '')) ? e.zona : null;
  const elegir = zona ? `<span class="lab">¿Qué se permite?</span><div class="chips" role="group" aria-label="Qué se permite">
      <button type="button" class="chipb" data-pz="0" aria-pressed="true">Sólo esta dirección (${esc(e.firma)})</button>
      <button type="button" class="chipb" data-pz="1" aria-pressed="false">Toda la zona</button></div>
      <p class="tenue g-nota" id="pzTxt">Lo más seguro: si cambia exactamente lo mismo, ya no avisa.</p>` : '';
  const pn = abrirCapa(`<div class="modal" role="dialog" aria-modal="true" aria-labelledby="pmTit">
    <div class="modal-cab"><span class="ic" style="background:rgba(81,216,229,.12);color:var(--cyan)">${ic('shieldok', 's20')}</span><div><h2 id="pmTit">¿Permitirlo para todos?</h2>
      <p>${queEv(e)}<br>Deja de vigilarse en <b>todas</b> las cuentas: lo abierto pasa a «Permitidos» y lo que se detecte después entra ahí, sin castigo. Se puede deshacer.</p></div></div>
    <div class="modal-cuerpo" style="display:flex;flex-direction:column;gap:10px">${elegir}
      <span class="lab">Nota (opcional: por qué se permite)</span><label class="campo"><span class="sr">Nota</span><input id="pmNota" maxlength="300" autocomplete="off" placeholder="p. ej. es el ReShade de…"></label></div>
    <div class="modal-pie"><button type="button" class="btn" data-accion="cerrar-capa">Cancelar</button><button type="button" class="btn prim" id="pmOk">Permitir</button></div></div>`);
  let porZona = false;
  $$('[data-pz]', pn).forEach(b => b.addEventListener('click', () => {
    porZona = b.dataset.pz === '1';
    $$('[data-pz]', pn).forEach(x => x.setAttribute('aria-pressed', x === b));
    $('#pzTxt', pn).innerHTML = porZona ? `Toda la ${firmaTxt(zona)}: cualquier cambio en esos 4 KB deja de avisar. ⚠ Una trampa en esa misma zona tampoco avisaría.`
      : 'Lo más seguro: si cambia exactamente lo mismo, ya no avisa.';
  }));
  $('#pmOk', pn).addEventListener('click', async () => {
    const nota = String($('#pmNota', pn).value || '').trim();
    cerrarCapa();
    const r = await gPost(J, `seguridad/permitir/${ev}`, porZona ? { nota, zona: true } : { nota });
    toast(r.ok ? { t: 'Permitido para todos', sub: 'Se puede deshacer en «Lo que se hizo».' } : { t: 'No se pudo', sub: errTxt(r), tipo: 'err' });
    cargarSeguridad(J);
  });
}
function quitarPermiso(J, regla, firma) {
  if (!puedeG(J, 'seguridad/permitir') || !/^[a-z0-9_]{1,60}$/.test(String(regla || ''))) return;
  const x = (((J.g.seg || {}).perm || {}).permitidos || []).find(p => p.regla === regla && (p.firma || '') === (firma || '')) || { regla, firma };
  confirmar({ titulo: '¿Quitar el permiso?', icono: 'shield', ok: 'Quitar permiso',
    txt: `${queEv(x)}<br>Lo próximo que se detecte vuelve a «Por decidir». Lo ya anotado queda como está. Se puede deshacer.`,
    alAceptar: async () => {
      const r = await gPost(J, 'seguridad/permitido/quitar', { regla, firma: firma || '' });
      toast(r.ok ? { t: 'Permiso quitado', sub: 'Se puede deshacer en «Lo que se hizo».' } : { t: 'No se pudo', sub: errTxt(r), tipo: 'err' });
      cargarSeguridad(J);
    } });
}
/* ★ 29-nov · la NOTA de algo permitido (editable, sólo ADMIN) */
function notaPermitido(J, i) {
  const x = (((J.g.seg || {}).perm || {}).permitidos || [])[Number(i)];
  if (!x || !puedeG(J, 'seguridad/permitir')) return;
  confirmar({ titulo: 'La nota de lo permitido', icono: 'msg', peligro: false, ok: 'Guardar', txt: queEv(x),
    extra: `<span class="lab">Nota (por qué se permite)</span><label class="campo"><span class="sr">Nota</span><input id="mdExtra" maxlength="300" autocomplete="off" value="${esc(x.nota || '')}"></label>`,
    alAceptar: async nota => {
      const r = await gPost(J, 'seguridad/permitido/nota', { regla: x.regla, firma: x.firma || '', nota: String(nota || '').trim() });
      toast(r.ok ? { t: 'Nota guardada' } : { t: 'No se pudo', sub: errTxt(r), tipo: 'err' });
      cargarSeguridad(J);
    } });
}
/* ★ 29-nov · los CASTIGOS: un switch, al instante. Apagar TODOS pide confirmar (todos vuelven a cobrar) */
function castigoSeg(J, k) {
  const c = (J.g.seg && J.g.seg.r && J.g.seg.r.castigos) || {};
  if (!puedeG(J, 'seguridad/castigos') || !c.disponible) return;
  const mandar = async (cuerpo, t) => {
    const r = await gPost(J, 'seguridad/castigos', cuerpo);
    toast(r.ok ? { t: esc((r.d && r.d.mensaje) || t), sub: 'Ya vale en el juego. Se puede deshacer en «Lo que se hizo».' } : { t: 'No se pudo', sub: errTxt(r), tipo: 'err' });
    cargarSeguridad(J);
  };
  if (k === 'todos') {
    if (!c.todos) return mandar({ todos: true }, 'Castigos prendidos');
    const nc = Number(J.g.seg.r.no_cobran || 0);
    return confirmar({ titulo: '¿Apagar todos los castigos?', icono: 'coins', peligro: false, ok: 'Sí, sólo anotar',
      txt: `Desde su próxima carrera <b>cobran todos</b>${nc ? ` (vuelven a cobrar los ${miles(nc)} que hoy no cobran)` : ''} y nadie suma faltas. Se sigue anotando todo y se puede deshacer.`,
      alAceptar: () => mandar({ todos: false }, 'Castigos apagados') });
  }
  if (k === 'silencioso') return mandar({ silencioso: !c.silencioso }, 'Listo');
  const g = (c.grupos || []).find(x => x.k === k); if (!g) return;
  mandar({ grupo: k, on: !g.on }, 'Listo');
}
/* ★ 29-nov · SANCIONAR (sólo ADMIN): sumar una falta de la escalera, o advertir, suspender o banear */
function sancionarJug(J, i) {
  const f = ((J.g.seg.jug || {}).jugadores || [])[Number(i)];
  if (!f || !puedeG(J, 'seguridad/sancionar') || !EV_ID.test(String(f.evento || ''))) return;
  const baneo = (J.g.seg.jug || {}).baneo_en;
  const ops = [['falta', 'Sumar una falta', f.faltas != null ? proximaFalta(f.faltas, baneo) : 'la escalera: 1.ª fuera, 2.ª advertencia, después baneo'],
    ['advertir', 'Sólo advertirle', 'le llega un aviso si está conectado; no suma falta'],
    ['suspender', 'Suspender 24 h', 'no puede entrar por un día'],
    ['banear', 'Banear la cuenta', 'para siempre (se puede deshacer)']];
  const pn = abrirCapa(`<div class="modal" role="dialog" aria-modal="true" aria-labelledby="snTit">
    <div class="modal-cab"><span class="ic">${ic('gavel', 's20')}</span><div><h2 id="snTit">Sancionar a ${esc(f.nick || f.login || '#' + f.uid)}</h2><p><b>${esc(f.que || f.regla)}</b>${f.descripcion ? `<br><span class="tenue">${esc(f.descripcion)}</span>` : ''}</p></div></div>
    <div class="modal-cuerpo"><div class="g-sn-ops" role="radiogroup" aria-label="Qué sanción">${ops.map(([k, t, d], n) => `<button type="button" class="g-sn-op" role="radio" data-sn="${k}" aria-checked="${n === 0}"><b>${t}</b><small>${d}</small></button>`).join('')}</div>
      <p class="tenue g-nota">Todo lo abierto de esta cuenta pasa a «Sancionados». Se puede deshacer.</p></div>
    <div class="modal-pie"><button type="button" class="btn" data-accion="cerrar-capa">Cancelar</button><button type="button" class="btn peligro lleno" id="snOk">Sancionar</button></div></div>`);
  let k = 'falta';
  $$('[data-sn]', pn).forEach(b => b.addEventListener('click', () => { k = b.dataset.sn; $$('[data-sn]', pn).forEach(x => x.setAttribute('aria-checked', x === b)); }));
  $('#snOk', pn).addEventListener('click', async () => {
    cerrarCapa();
    const r = await gPost(J, `seguridad/jugador/${f.evento}/sancionar`, k === 'suspender' ? { accion: k, horas: 24 } : { accion: k });
    toast(r.ok ? { t: esc((r.d && r.d.mensaje) || 'Sancionado'), sub: 'Se puede deshacer en «Lo que se hizo».' } : { t: 'No se pudo', sub: errTxt(r), tipo: 'err' });
    cargarSeguridad(J);
  });
}
/* ★ 29-nov · IGNORAR (con «seguridad»): fue un error — lo abierto de la cuenta, descartado; vuelve a cobrar */
function ignorarJug(J, i) {
  const f = ((J.g.seg.jug || {}).jugadores || [])[Number(i)];
  if (!f || !puedeG(J, 'seguridad') || !EV_ID.test(String(f.evento || ''))) return;
  confirmar({ titulo: `¿Ignorar a ${esc(f.nick || '#' + f.uid)}?`, icono: 'check', peligro: false, ok: 'Ignorar',
    txt: `<b>${esc(f.que || f.regla)}</b><br>Fue un error: todo lo abierto de esta cuenta queda descartado, no suma falta y vuelve a cobrar desde su próxima carrera. Se puede deshacer.`,
    extra: '<span class="lab">Nota (opcional)</span><label class="campo"><span class="sr">Nota</span><input id="mdExtra" maxlength="300" autocomplete="off"></label>',
    alAceptar: async nota => {
      const r = await gPost(J, `seguridad/jugador/${f.evento}/ignorar`, { nota: String(nota || '').trim() });
      toast(r.ok ? { t: esc((r.d && r.d.mensaje) || 'Ignorado'), sub: 'Se puede deshacer en «Lo que se hizo».' } : { t: 'No se pudo', sub: errTxt(r), tipo: 'err' });
      cargarSeguridad(J);
    } });
}
/* ★ 29-nov · DESHACER: cualquier cosa vuelve a como estaba (lo de un ADMIN, sólo un ADMIN; lo último primero) */
function deshacerSeg(J, h) {
  const n = Number(h); if (!Number.isInteger(n) || n <= 0 || !puedeG(J, 'seguridad')) return;
  const x = ((J.g.seg && J.g.seg.hist) || []).find(y => Number(y.id) === n);
  confirmar({ titulo: '¿Deshacer?', icono: 'history', peligro: false, ok: 'Deshacer',
    txt: x ? `«${esc(x.que)}» vuelve atrás: todo queda como estaba antes.` : 'Vuelve atrás lo último que se hizo con este jugador.',
    alAceptar: async () => {
      const r = await gPost(J, `seguridad/deshacer/${n}`, {});
      toast(r.ok ? { t: esc((r.d && r.d.mensaje) || 'Deshecho') } : { t: 'No se pudo', sub: errTxt(r), tipo: 'err' });
      cargarSeguridad(J);
    } });
}
function accionEvento(J, ev, k) {
  if (!puedeG(J, 'seguridad') || !EV_ID.test(String(ev || ''))) return;
  const T = { revisar: ['¿Marcar como revisado?', 'Queda anotado que lo miró una persona. No sanciona a nadie.', 'Marcar revisado', 'eye'],
    descartar: ['¿Es un falso positivo?', 'El evento queda descartado y, si esperaba la tanda de sanciones, no suma falta.', 'Descartar', 'check'] }[k];
  if (!T) return;
  confirmar({ titulo: T[0], txt: T[1], ok: T[2], icono: T[3], peligro: false,
    extra: '<span class="lab">Nota (opcional, queda en la auditoría)</span><label class="campo"><span class="sr">Nota</span><input id="mdExtra" maxlength="300" autocomplete="off"></label>',
    alAceptar: async nota => {
      const r = await gPost(J, `seguridad/evento/${ev}`, { accion: k, nota: String(nota || '').trim() });
      toast(r.ok ? { t: esc((r.d && r.d.mensaje) || 'Listo') } : { t: 'No se pudo', sub: errTxt(r), tipo: 'err' });
      cargarSeguridad(J);
    } });
}
function formAjustesSeg(J) {
  const s = J.g.seg; if (!puedeG(J, 'seguridad/ajustes') || !s || !s.r) return;
  const a = s.r.ajustes || {};
  const num = (id, t, v, sub) => `<div><span class="lab">${t}</span><label class="campo" style="max-width:220px"><span class="sr">${t}</span><input id="${id}" type="number" min="0" max="20" step="1" value="${Number(v) || 0}" inputmode="numeric"><span class="tenue" style="font-size:13px">0 = sin tope</span></label><p class="tenue g-nota">${sub}</p></div>`;
  const pn = abrirCapa(`<div class="modal ancho" role="dialog" aria-modal="true" aria-labelledby="sgTit">
    <div class="modal-cab"><span class="ic">${ic('lock', 's20')}</span><div><h2 id="sgTit">Interruptores de seguridad</h2><p>Valen al instante en el juego, sin reiniciar, y quedan guardados.</p></div></div>
    <div class="modal-cuerpo" style="display:flex;flex-direction:column;gap:16px">
      ${num('sgMaq', 'Cuentas a la vez por PC', a.max_cuentas_maquina, 'Desde la misma PC (aunque cambien de IP). La que pasa el tope no entra al lobby.')}
      <div><span class="lab">Baneo por PC</span><div class="chips" role="group" aria-label="Baneo por PC">
        <button type="button" class="chipb" data-sg="1" aria-pressed="${!!a.baneo_maquina}">Prendido</button><button type="button" class="chipb" data-sg="0" aria-pressed="${!a.baneo_maquina}">Apagado</button></div>
        <p class="tenue g-nota">Prendido: banear una cuenta banea también las PC desde las que entró.</p></div>
      ${num('sgIp', 'Cuentas a la vez por IP', a.max_cuentas_ip, 'Los cibers y las IP de la lista libre no tienen tope.')}
      <div class="cuenta-txt"><span id="sgErr" style="color:var(--red)"></span></div>
    </div>
    <div class="modal-pie"><button type="button" class="btn" data-accion="cerrar-capa">Cancelar</button><button type="button" class="btn prim" id="sgOk">Guardar</button></div></div>`);
  let ban = !!a.baneo_maquina;
  const err = t => { $('#sgErr', pn).textContent = t || ''; };
  $$('[data-sg]', pn).forEach(b => b.addEventListener('click', () => { ban = b.dataset.sg === '1'; $$('[data-sg]', pn).forEach(x => x.setAttribute('aria-pressed', x === b)); err(''); }));
  $('#sgOk', pn).addEventListener('click', async () => {
    const maq = Number($('#sgMaq', pn).value), ip = Number($('#sgIp', pn).value);
    if (![maq, ip].every(n => Number.isInteger(n) && n >= 0 && n <= 20)) return err('Los topes van de 0 a 20 (0 = sin tope).');
    const cambios = {};
    if (maq !== (Number(a.max_cuentas_maquina) || 0)) cambios.max_cuentas_maquina = maq;
    if (ban !== !!a.baneo_maquina) cambios.baneo_maquina = ban;
    if (ip !== (Number(a.max_cuentas_ip) || 0)) cambios.max_cuentas_ip = ip;
    if (!Object.keys(cambios).length) return err('No cambió nada.');
    const b = $('#sgOk', pn); b.disabled = true;
    const r = await gPost(J, 'seguridad/ajustes', cambios);
    b.disabled = false;
    if (!r.ok) return err((r.d && r.d.error) || `Error ${r.status}`);
    cerrarCapa();
    toast({ t: 'Interruptores guardados', sub: 'Ya valen en el juego.' });
    cargarSeguridad(J);
  });
}
/* en la FICHA: las PC de esta cuenta y quién más entró desde ellas */
function pcHtml(J, F) {
  if (!tieneSeg(J)) return '';
  const p = F.pc;
  const cab = `<div class="caja-cab"><h3 id="gTPc">${ic('users', 's16')}Sus PC</h3><span class="sub">la máquina (HWID)</span></div>`;
  if (!p) return `<section class="caja" aria-labelledby="gTPc">${cab}<p class="tenue">${F.pcErr ? esc(F.pcErr) : 'Cargando…'}</p></section>`;
  if (!p.pcs.length) return `<section class="caja" aria-labelledby="gTPc">${cab}<p class="tenue">Todavía no se anotó ninguna PC de esta cuenta.</p></section>`;
  return `<section class="caja" aria-labelledby="gTPc">${cab}
    <ul class="g-seg-pc">${p.pcs.map(x => `<li><div><b>PC ${esc(x.pc)}…</b>${x.baneada ? ` <span class="chip rojo">${ic('ban', 's14')}Baneada</span>` : ''}
        <span class="tenue">desde ${fechaTxt(x.primera)} · última ${fechaTxt(x.ultima)} · ${miles(x.veces)} ${Number(x.veces) === 1 ? 'vez' : 'veces'}</span></div>
      ${x.otras_cuentas.length ? `<p>También entraron: ${x.otras_cuentas.map(o => o.uid != null ? `<a href="${urlPj(J, o.uid)}">${esc(o.nick || '#' + o.uid)}</a>` : esc(o.nick || '—')).join(', ')}</p>` : '<p class="tenue">Nadie más entró desde esta PC.</p>'}</li>`).join('')}</ul>
    ${p.alguna_baneada ? `<div class="accs">${gBtn(J, 'seguridad', { acc: 'g-pc-perdonar', icono: 'check', txt: 'Perdonar sus PC' })}</div>` : ''}</section>`;
}
function perdonarPc(J) {
  const f = fichaSel(J); if (!f || !puedeG(J, 'seguridad')) return;
  confirmar({ titulo: `¿Perdonar las PC de ${esc(f.nick)}?`, txt: 'Saca el baneo de las PC desde las que entró esta cuenta: otras cuentas vuelven a poder entrar desde ellas. No desbanea la cuenta.', ok: 'Perdonar', icono: 'check', peligro: false,
    alAceptar: async () => {
      const r = await gPost(J, `usuario/${f.uid}/maquina/perdonar`, {});
      toast(r.ok ? { t: `PC perdonadas: ${miles(r.d.pcs_perdonadas)}` } : { t: 'No se pudo', sub: errTxt(r), tipo: 'err' });
      cargarPcs(J, f.uid);
    } });
}
async function cargarPcs(J, uid) {
  if (!tieneSeg(J)) return;
  const k = String(uid), r = await api(gRuta(J, `usuario/${uid}/maquinas`));
  if (S.jc !== J) return;
  const F = J.g.fichas[k] = J.g.fichas[k] || {};
  F.pc = r.ok ? r.d : null; F.pcErr = r.ok ? null : errTxt(r);
  if (J.tab === 'personas' && String(J.sel) === k) repintarFicha(J);
}

/* ══════════════ ★ 11-dic · CÍRCULOS (R2Beat 2013) — Eñeños: «el panel viejo tenía gestión de círculos… para ver si hacen
   trampa donándose con cuentas nuevas o revertir ciertos casos de EXP de círculo por donación con base a trampa». El abuso:
   crear cuentas NUEVAS y donarle al propio círculo para subirlo de nivel. Rutas del juego: `panel_admin.circulos_panel` (la
   lista), `circulo_panel` (la ficha), `quitar_aporte` y `imagen_circulo`. MIRAR es de BASE; quitar la EXP («circulos») y
   tocar la imagen («circulo/imagen») se asignan. Quitar SIEMPRE calcula primero (`simular`) y recién después confirma.
   ⛔ «misma IP» (`comparte_ip`) le llega sólo a un ADMIN de R2_VEN_IPS: todo anda sin ella. ══ */
JC_TABS.circulos = ['Círculos', 'circles'];
const tieneCirc = J => !!(J && J.g && J.g.ok && !esC(J));
const circEstado = J => (J.g.circ = J.g.circ || { q: '', filtro: '', orden: 'exp', filas: null, dias: 7, t: 0, err: null, fichas: {} });
const urlCirc = (J, id) => `#/j/${esc(J.jid)}/${J.env}/circulos${id != null ? '/' + Number(id) : ''}`;
const pctDe = (a, b) => (b > 0 ? Math.min(100, Math.round((100 * a) / b)) : 0);
const plural = (n, uno, varios) => `${miles(n)} ${Number(n) === 1 ? uno : varios}`;
/* cuánto «huele»: las cuentas nuevas pesan más que lo donado por los que se fueron.
   ★ 11-dic: la EXP que no sale de las donaciones (`exp_sin_explicar` del juego) NO es señal: desde el 05-dic los
   círculos también suben con las CARRERAS de sus miembros (`circulos.exp_por_ronda`) y el juego no la guarda aparte.
   En prod marcaba 35 de 51 círculos. Se muestra como «de carreras», sin sospecha. */
const sospecha = k => (Number(k.nuevos) || 0) * 4 + (k.donado_ex > 0 ? 1 : 0);
const CIRC_FILTROS = [['', 'Todos'], ['nuevas', 'Con cuentas nuevas'], ['afuera', 'Donado por ex-miembros']];
const circFiltra = (k, f) => (f === 'nuevas' ? k.nuevos > 0 : f === 'afuera' ? k.donado_ex > 0 : true);

async function cargarCirculos(J) {
  const C = circEstado(J); if (C.cargando) return;
  C.cargando = true;
  const r = await api(gRuta(J, 'circulos' + (C.q ? '?q=' + encodeURIComponent(C.q) : '')));
  C.cargando = false;
  if (S.jc !== J) return;
  C.filas = r.ok ? r.d.filas || [] : null; C.err = r.ok ? null : errTxt(r);
  if (r.ok) C.dias = Number(r.d.cuenta_nueva_dias) || 7;
  C.t = Date.now();
  pintarCirculos(J);
}
async function cargarCirculo(J, id) {
  const C = circEstado(J), k = String(Number(id));
  const F = C.fichas[k] = C.fichas[k] || { k: null, err: null, marcados: new Set(), bajar: true, dinero: false, plan: null, ver: false };
  if (F.cargando) return;
  F.cargando = true;
  const r = await api(gRuta(J, 'circulo/' + Number(id)));
  F.cargando = false;
  if (S.jc !== J) return;
  F.k = r.ok ? r.d : null;
  F.err = r.ok ? null : r.status === 404 ? 'No existe ese círculo (o ya se disolvió).' : errTxt(r);
  F.t = Date.now();
  if (F.k) {                                                 // (los marcados que ya no donaron nada, fuera)
    const donaron = new Set([...F.k.miembros, ...F.k.exmiembros].filter(m => m.donado > 0).map(m => Number(m.uid)));
    F.marcados = new Set([...F.marcados].filter(u => donaron.has(u)));
  }
  pintarCirculos(J);
}
function edCirculos(J) { return `<div id="gCirc" role="tabpanel" aria-labelledby="jcTab-circulos">${cuerpoCirculos(J)}</div>`; }
function pintarCirculos(J, foco) {
  const c = $('#gCirc'); if (!c || J.tab !== 'circulos') return;
  const y = window.scrollY;
  c.innerHTML = cuerpoCirculos(J);
  window.scrollTo(0, y);
  if (foco) { const f = $(foco); if (f) f.focus(); }
}
const cuerpoCirculos = J => (J.sel ? fichaCirculo(J) : listaCirculos(J));
const esqueleto = txt => `<div class="caja g-cargando"><span class="esq" style="height:90px"></span><span class="esq" style="height:280px"></span><span class="tenue">${txt}</span></div>`;

/* ── la LISTA ─────────────────────────────────────────────────────────────────────────────────── */
function listaCirculos(J) {
  const C = circEstado(J);
  const chip = (acc, k, v, t, n) => `<button type="button" class="chipb" data-accion="${acc}" data-k="${k}" aria-pressed="${v === k}">${t}${n != null ? ` <b>${miles(n)}</b>` : ''}</button>`;
  const todas = C.filas || [];
  const cuenta = f => todas.filter(k => circFiltra(k, f)).length;
  const barra = `<div class="g-circ-barra">
      <label class="campo g-circ-q">${ic('search', 's14')}<span class="sr">Buscar círculo</span><input id="gCircQ" maxlength="30" autocomplete="off" placeholder="Nombre, líder o número" value="${esc(C.q)}"></label>
      <button type="button" class="btn chico" data-accion="g-circ-buscar">Buscar</button>
      ${C.q ? `<button type="button" class="btn chico fantasma" data-accion="g-circ-limpiar">${ic('x', 's14')}Todos</button>` : ''}
      <span class="g-circ-sep" aria-hidden="true"></span>
      <div class="chips" role="group" aria-label="Orden">${chip('g-circ-orden', 'exp', C.orden, 'Más EXP')}${chip('g-circ-orden', 'sospecha', C.orden, 'Más sospechosos')}</div>
    </div>
    <div class="chips g-circ-filtros" role="group" aria-label="Mostrar">${CIRC_FILTROS.map(([k, t]) => chip('g-circ-filtro', k, C.filtro, t, C.filas ? cuenta(k) : null)).join('')}</div>`;
  const cab = `<div class="caja-cab"><h3 id="gCircT">${ic('circles', 's16')}Círculos</h3><span class="sub">¿la EXP de cada círculo cuadra con lo que donaron sus miembros?</span>
      <div class="der"><button type="button" class="btn icono fantasma" data-accion="g-circ-recargar" aria-label="Actualizar" title="Actualizar">${ic('refresh', 's16')}</button></div></div>`;
  if (!C.t) return `<section class="caja" aria-labelledby="gCircT">${cab}${barra}</section>${esqueleto('Leyendo los círculos…')}`;
  if (!C.filas) return `<section class="caja" aria-labelledby="gCircT">${cab}${barra}${vacio('No se pudieron leer los círculos', C.err || 'Pruebe en un rato.')}</section>`;
  const kpi = (icono, k, v, d, cls = '') => `<div class="kpi"><div class="k">${ic(icono, 's14')}${k}</div><div class="v ${cls}">${v}</div><div class="d">${d}</div></div>`;
  const nN = cuenta('nuevas'), nA = cuenta('afuera'), donadoTot = todas.reduce((s, k) => s + (Number(k.donado) || 0), 0);
  const kpis = `<div class="kpis g-kpis">
      ${kpi('circles', 'Círculos', miles(todas.length), C.q ? `con «${esc(C.q)}»` : todas.length >= 300 ? 'los 300 con más EXP' : 'todos')}
      ${kpi('user', 'Con cuentas nuevas', miles(nN), `miembros con la cuenta de menos de ${C.dias} días`, nN ? 'g-oro' : '')}
      ${kpi('coins', 'Donado en total', compacto(donadoTot), 'Rcoin, entre estos círculos')}
      ${kpi('logout', 'Donado por ex-miembros', miles(nA), 'donaron y después se fueron')}</div>`;
  let filas = todas.filter(k => circFiltra(k, C.filtro));
  if (C.orden === 'sospecha') filas = [...filas].sort((a, b) => sospecha(b) - sospecha(a) || b.exp - a.exp);
  const fila = k => {
    const s = sospecha(k);
    const senas = [k.nuevos ? `<span class="chip oro">${ic('user', 's14')}${plural(k.nuevos, 'cuenta nueva', 'cuentas nuevas')}</span>` : '',
      k.donado_ex > 0 ? `<span class="chip" title="Rcoin donado por jugadores que ya no están en el círculo">${ic('logout', 's14')}${compacto(k.donado_ex)} de afuera</span>` : '',
      k.logo_bloqueado ? `<span class="chip" title="El líder no puede subir imagen">${ic('lock', 's14')}imagen bloqueada</span>` : ''].filter(Boolean).join('');
    return `<tr class="click${s >= 6 ? ' marca-raro' : ''}" tabindex="0" role="link" data-ir="${urlCirc(J, k.id)}" aria-label="Abrir el círculo ${esc(k.nombre)}">
      <td><div class="g-circ-nom">${ava(k.nombre, 'cuad')}<div><b>${esc(k.nombre)}</b><small class="tenue">#${Number(k.id)}${k.lider ? ` · líder ${esc(k.lider)}` : ''}</small></div></div></td>
      <td class="der num">${Number(k.nivel)}</td>
      <td class="der num">${miles(k.exp)}</td>
      <td class="der num">${miles(k.miembros)}</td>
      <td class="der num">${miles(k.donado)}</td>
      <td><div class="g-circ-senas">${senas || '<span class="muy-tenue">—</span>'}</div></td></tr>`;
  };
  const tabla = filas.length ? `<div class="g-tabla-caja"><table class="t compacta g-circ-tabla"><thead><tr><th>Círculo</th><th class="der">Nivel</th><th class="der">EXP</th><th class="der">Miembros</th><th class="der">Donado (Rcoin)</th><th>Señales</th></tr></thead>
      <tbody>${filas.map(fila).join('')}</tbody></table></div>`
    : vacio(C.q ? `Ningún círculo con «${esc(C.q)}»` : 'Ningún círculo con ese filtro', C.filtro ? 'Bien: no hay nada de eso ahora.' : 'Pruebe con otro nombre o con el número.');
  return `<section class="caja" aria-labelledby="gCircT">${cab}${barra}</section>${kpis}
    <section class="caja" aria-label="La lista de círculos"><div class="caja-cuerpo">${tabla}
      <p class="tenue g-nota">${ic('info', 's14')}<span>La EXP de un círculo sube con las donaciones y también con las carreras de sus miembros: lo que delata la trampa es QUIÉN donó (cuentas nuevas, misma IP). Toque un círculo para verlo.</span></p></div></section>`;
}

/* ── la FICHA de un círculo ───────────────────────────────────────────────────────────────────── */
function fichaCirculo(J) {
  const C = circEstado(J), F = C.fichas[String(J.sel)];
  const volver = `<a class="volver g-circ-volver" href="${urlCirc(J)}">${ic('left', 's14')}Todos los círculos</a>`;
  if (!F || (!F.k && !F.err)) return volver + esqueleto('Leyendo el círculo…');
  if (!F.k) return volver + `<section class="caja">${vacio('No se pudo abrir el círculo', esc(F.err))}</section>`;
  const k = F.k, todos = [...k.miembros, ...k.exmiembros];
  const nuevas = k.miembros.filter(m => m.nueva), nuevasDon = nuevas.filter(m => m.donado > 0);
  const apNuevas = nuevasDon.reduce((s, m) => s + (Number(m.aporte_exp) || 0), 0);
  const sinExp = Math.max(0, k.exp - k.exp_explicada);
  const ip = k.miembros.filter(m => (m.comparte_ip || []).length).length;
  /* el veredicto, en una frase: lo primero que se lee */
  const motivos = [];
  if (nuevasDon.length) motivos.push(`<b>${plural(nuevasDon.length, 'cuenta nueva donó', 'cuentas nuevas donaron')}</b> ${miles(nuevasDon.reduce((s, m) => s + m.donado, 0))} Rcoin: hasta el <b>${pctDe(apNuevas, k.exp)} %</b> de la EXP del círculo.`);
  if (k.nivel_por_exp < k.nivel) motivos.push(`Está en <b>nivel ${k.nivel}</b>, pero con su EXP le alcanzaría sólo para el ${k.nivel_por_exp}.`);
  if (ip) motivos.push(`<b>${plural(ip, 'miembro comparte', 'miembros comparten')} IP</b> con otro del mismo círculo.`);
  const veredicto = motivos.length
    ? `<div class="conclusion ${nuevasDon.length ? 'raro' : 'mirar'}" role="status">${ic('alert', 's20')}<div><b>Hay algo para mirar.</b>${motivos.map(m => `<small>${m}</small>`).join('')}</div></div>`
    : `<div class="conclusion ok" role="status">${ic('check', 's20')}<div><b>Nada raro.</b><small>Ninguna cuenta nueva donó y nadie comparte IP con otro miembro.</small></div></div>`;
  const i = k.imagen;
  const logo = i ? `<button type="button" class="g-circ-logo${F.ver ? '' : ' borrosa'}" data-accion="g-circ-ver" title="${F.ver ? 'Toque para volver a taparla' : 'Está borrosa por si es ofensiva: toque para verla'}" aria-pressed="${F.ver}">
        <img src="api/gestion/${encodeURIComponent(J.jid)}/${J.env}/circulo/${Number(k.id)}/logo?v=${Number(i.version)}" alt="La imagen del círculo"><span class="g-circ-ojo">${ic(F.ver ? 'eyeoff' : 'eye', 's16')}</span></button>`
    : `<span class="g-circ-logo vacia">${ava(k.nombre, 'g cuad')}</span>`;
  const lider = k.lider_uid ? `<a href="${urlPj(J, k.lider_uid)}">${esc(k.lider || '#' + k.lider_uid)}</a>` : '—';
  const hero = `<section class="caja g-circ-hero">${logo}<div class="g-circ-tit">
      <h2>${esc(k.nombre)}</h2>
      <p class="tenue">#${Number(k.id)} · puesto <b>${miles(k.puesto)}º</b> del ranking · líder ${lider} · creado ${fechaTxt(k.creado)}</p>
      ${k.aviso ? `<p class="g-circ-aviso">«${esc(k.aviso)}»</p>` : ''}</div>
      <div class="der"><button type="button" class="btn icono fantasma" data-accion="g-circ-recargar" aria-label="Actualizar" title="Actualizar">${ic('refresh', 's16')}</button></div></section>`;
  const kpi = (icono, t, v, d, cls = '') => `<div class="kpi"><div class="k">${ic(icono, 's14')}${t}</div><div class="v ${cls}">${v}</div><div class="d">${d}</div></div>`;
  const barraExp = `<span class="g-circ-barrita" role="img" aria-label="${pctDe(k.exp, k.tope)} % del tope del nivel"><i style="width:${pctDe(k.exp, k.tope)}%"></i></span>`;
  const kpis = `<div class="kpis g-kpis g-circ-kpis">
      ${kpi('trophy', 'Nivel', Number(k.nivel), k.nivel_por_exp < k.nivel ? `<span class="baja">con su EXP: nivel ${k.nivel_por_exp}</span>` : 'cuadra con su EXP', k.nivel_por_exp < k.nivel ? 'g-rojo' : '')}
      ${kpi('sparkle', 'EXP', miles(k.exp), `${barraExp}tope del nivel: ${miles(k.tope)}`)}
      ${kpi('coins', 'Donado', `${miles(k.donado)}<small>Rcoin</small>`, sinExp > 0 ? `explica ${miles(k.exp_explicada)} de EXP · ${miles(sinExp)} vinieron de las carreras` : `explica ${miles(k.exp_explicada)} de EXP`)}
      ${kpi('users', 'Miembros', miles(k.miembros.length), nuevas.length ? `<span class="g-oro">${plural(nuevas.length, 'con cuenta nueva', 'con cuenta nueva')}</span> (menos de ${k.cuenta_nueva_dias} días)` : 'ninguna cuenta nueva')}
      ${kpi('coins', 'Dinero de círculo', miles(k.dinero), 'para la tienda del círculo')}</div>`;
  return `${volver}${hero}${veredicto}${kpis}${miembrosCirculo(J, F)}${quitarCirculo(J, F)}${imagenCirculo(J, F)}`;
}
function miembrosCirculo(J, F) {
  const k = F.k, puede = puedeG(J, 'circulos');
  const fila = (m, ex) => {
    const ap = Number(m.aporte_exp) || 0, p = pctDe(ap, k.exp), marcado = F.marcados.has(Number(m.uid));
    const quien = `<a href="${urlPj(J, m.uid)}">${esc(m.nick)}</a>`;
    const senas = [m.conectado ? '<span class="chip verde">conectado</span>' : '', m.nueva ? `<span class="chip oro">${ic('user', 's14')}cuenta nueva</span>` : '',
      ex ? '<span class="chip">ya no está</span>' : '',
      (m.comparte_ip || []).length ? `<span class="chip rojo" title="Misma IP que: ${esc(m.comparte_ip.map(o => o.nick).join(', '))}">misma IP ×${m.comparte_ip.length}</span>` : ''].filter(Boolean).join('');
    const chk = !puede ? '' : `<td class="g-circ-chk">${m.donado > 0 ? `<input type="checkbox" data-circ-uid="${Number(m.uid)}" ${marcado ? 'checked' : ''} aria-label="Marcar a ${esc(m.nick)}">` : ''}</td>`;
    return `<tr class="${ex ? 'g-circ-ex' : ''}${marcado ? ' g-circ-marcado' : ''}">${chk}
      <td><div class="g-circ-nom">${ava(m.nick)}<div><b>${quien}</b><small class="tenue">${ex ? 'donó y se fue' : `${esc(m.rango)} · nivel ${Number(m.nivel)}`}</small></div></div></td>
      <td>${ex ? '<span class="muy-tenue">—</span>' : m.cuenta ? fechaEpoch(m.cuenta) : '—'}</td>
      <td class="der num"><b>${miles(m.donado)}</b></td>
      <td class="der num">${miles(ap)}</td>
      <td><div class="g-circ-pct"><span class="g-circ-barrita"><i style="width:${p}%"></i></span><span class="num">${k.exp ? p + ' %' : '—'}</span></div></td>
      <td class="tenue">${m.ultima_donacion ? fechaTxt(m.ultima_donacion) : '—'}</td>
      <td><div class="g-circ-senas">${senas}</div></td></tr>`;
  };
  const nDon = k.miembros.filter(m => m.nueva && m.donado > 0).length;
  const herr = puede ? `<div class="der">
      <button type="button" class="btn chico" data-accion="g-circ-marcar-nuevas" ${nDon ? '' : 'disabled title="Ninguna cuenta nueva donó"'}>${ic('user', 's14')}Marcar las cuentas nuevas</button>
      ${F.marcados.size ? `<button type="button" class="btn chico fantasma" data-accion="g-circ-desmarcar">Desmarcar</button>` : ''}</div>` : '';
  return `<section class="caja" aria-labelledby="gCircM"><div class="caja-cab"><h3 id="gCircM">${ic('users', 's16')}Quién donó cuánto</h3><span class="sub">ordenados por lo donado${k.exmiembros.length ? ` · ${plural(k.exmiembros.length, 'ex-miembro', 'ex-miembros')} al final` : ''}</span>${herr}</div>
    <div class="g-tabla-caja g-circ-tabla-caja"><table class="t compacta g-circ-miembros"><thead><tr>${puede ? '<th class="g-circ-chk"><span class="sr">Marcar</span></th>' : ''}<th>Jugador</th><th>Cuenta creada</th><th class="der">Donó (Rcoin)</th><th class="der">EXP que aportó</th><th>De la EXP del círculo</th><th>Última donación</th><th>Señales</th></tr></thead>
      <tbody>${k.miembros.map(m => fila(m, false)).join('')}${k.exmiembros.map(m => fila(m, true)).join('')}</tbody></table></div></section>`;
}
/* la caja de QUITAR: lo marcado, las opciones, el cálculo (simulado) y recién ahí «Aplicar» */
function quitarCirculo(J, F) {
  if (!puedeG(J, 'circulos')) return `<section class="caja g-circ-quitar"><div class="caja-cab"><h3>${ic('lock', 's16')}Quitarle al círculo la EXP de unos jugadores</h3><span class="sub">${ASIG_TIP}</span></div></section>`;
  const k = F.k, todos = [...k.miembros, ...k.exmiembros];
  const marc = todos.filter(m => F.marcados.has(Number(m.uid)));
  const rc = marc.reduce((s, m) => s + m.donado, 0), ap = marc.reduce((s, m) => s + (Number(m.aporte_exp) || 0), 0);
  const p = F.plan;
  const cambio = (t, a, b) => `<div class="g-circ-cambio"><span>${t}</span><b class="num">${miles(a)}</b>${a === b ? '<span class="tenue">sin cambio</span>' : `${ic('right', 's14')}<b class="num g-rojo">${miles(b)}</b>`}</div>`;
  const plan = !p ? '' : `<div class="g-circ-plan" role="status">
      <p>Se le quitan <b>${miles(p.exp_quitada)} de EXP</b> por lo que donaron ${p.nicks.map(n => `<b>${esc(n)}</b>`).join(', ')} (${miles(p.rcoin_donado)} Rcoin).</p>
      <div class="g-circ-cambios">${cambio('EXP', p.antes.exp, p.despues.exp)}${cambio('Nivel', p.antes.nivel, p.despues.nivel)}${cambio('Dinero de círculo', p.antes.dinero, p.despues.dinero)}</div>
      <div class="accs"><button type="button" class="btn peligro lleno" data-accion="g-circ-aplicar">${ic('check', 's14')}Aplicar</button><button type="button" class="btn fantasma" data-accion="g-circ-plan-x">Cancelar</button></div></div>`;
  return `<section class="caja g-circ-quitar" aria-labelledby="gCircQ2"><div class="caja-cab"><h3 id="gCircQ2">${ic('gavel', 's16')}Quitarle al círculo la EXP de los marcados</h3><span class="sub">primero se calcula, después se aplica</span></div>
    <div class="caja-cuerpo">
      <p class="g-circ-sel">${marc.length ? `<b>${plural(marc.length, 'jugador marcado', 'jugadores marcados')}</b> · donaron ${miles(rc)} Rcoin (hasta ${miles(ap)} de EXP)` : '<span class="tenue">Marque en la lista de arriba a los que donaron con trampa.</span>'}</p>
      <div class="g-circ-opc">
        <label class="radio${F.bajar ? ' on' : ''}"><input type="checkbox" data-circ-opc="bajar" ${F.bajar ? 'checked' : ''}><span><b>Bajar el nivel</b><span>si la EXP que queda ya no alcanza para el que tiene</span></span></label>
        <label class="radio${F.dinero ? ' on' : ''}"><input type="checkbox" data-circ-opc="dinero" ${F.dinero ? 'checked' : ''}><span><b>Quitar también el dinero de círculo</b><span>el que dieron esas donaciones</span></span></label>
        <label class="campo g-circ-exp"><span class="tenue">EXP a mano</span><input id="gCircExp" inputmode="numeric" maxlength="12" autocomplete="off" placeholder="la que aportaron" value="${esc(F.expMano || '')}"></label>
      </div>
      ${plan || `<div class="accs"><button type="button" class="btn prim" data-accion="g-circ-calcular" ${marc.length ? '' : 'disabled'}>${ic('target', 's14')}Calcular</button></div>`}
      <p class="tenue g-nota">${ic('info', 's14')}<span>A lo donado de esos jugadores se lo pone en 0 y ⛔ <b>no se les devuelve el Rcoin</b> (es justamente la trampa). Sin número a mano se quita lo MENOR entre lo que donaron (pasado a EXP) y su parte de la EXP del círculo: al llegar al tope del nivel las donaciones dejan de sumar, y restar todo lo donado se llevaría también la EXP de los demás. Queda en la auditoría del juego y del Coordinador.</span></p>
    </div></section>`;
}
function imagenCirculo(J, F) {
  const k = F.k, i = k.imagen, b = k.imagen_bloqueada, puede = puedeG(J, 'circulo/imagen');
  const estado = i ? `La subió <a href="${urlPj(J, i.subido_por)}">${esc(i.nick || '#' + i.subido_por)}</a> el ${fechaTxt(i.fecha)} · ${miles(Math.max(1, Math.round(i.bytes / 1024)))} KB.`
    : 'El líder no subió ninguna imagen: en el juego se ve la de siempre.';
  const candado = b ? `<div class="conclusion mirar">${ic('lock', 's20')}<div><b>Subida bloqueada</b><small>por ${esc(b.por)} el ${fechaTxt(b.fecha)}${b.motivo ? ` · «${esc(b.motivo)}»` : ''}: el líder no puede subir otra.</small></div></div>` : '';
  const acciones = !puede ? `<p class="tenue g-nota">${ic('lock', 's14')} Quitar o bloquear la imagen: lo asigna un ADMIN.</p>`
    : `<div class="g-circ-img-acc">
        <label class="campo g-circ-mot"><span class="sr">Motivo</span><input id="gCircMot" maxlength="200" autocomplete="off" placeholder="Motivo (queda en la auditoría)"></label>
        ${i ? `<label class="radio on g-circ-bloq"><input type="checkbox" id="gCircBloq" ${b ? 'checked disabled' : 'checked'}><span><b>Y no dejarle subir otra</b><span>sin esto la vuelve a subir en un minuto</span></span></label>` : ''}
        <div class="accs">${i ? `<button type="button" class="btn peligro" data-accion="g-circ-img" data-k="quitar">${ic('x', 's14')}Quitar la imagen</button>` : ''}
          ${!i && !b ? `<button type="button" class="btn" data-accion="g-circ-img" data-k="bloquear">${ic('lock', 's14')}Bloquear la subida</button>` : ''}
          ${b ? `<button type="button" class="btn fantasma" data-accion="g-circ-img" data-k="desbloquear">${ic('check', 's14')}Volver a dejarle subir</button>` : ''}</div></div>`;
  return `<section class="caja" aria-labelledby="gCircI"><div class="caja-cab"><h3 id="gCircI">${ic('eye', 's16')}La imagen del círculo</h3><span class="sub">por si suben algo ofensivo</span></div>
    <div class="caja-cuerpo g-circ-img"><p>${estado}</p>${candado}${acciones}</div></section>`;
}

/* ── las acciones ─────────────────────────────────────────────────────────────────────────────── */
function fichaCircActual(J) { const C = circEstado(J); return J.sel ? C.fichas[String(J.sel)] : null; }
function pedidoQuitar(F, simular) {
  const v = String((($('#gCircExp') || {}).value) || F.expMano || '').replace(/\D/g, '');
  F.expMano = v;
  return { uids: [...F.marcados], simular, bajar_nivel: F.bajar, quitar_dinero: F.dinero, exp: v === '' ? null : Number(v) };
}
async function calcularQuitar(J) {
  const F = fichaCircActual(J); if (!F || !F.k || !F.marcados.size) return;
  const p = pedidoQuitar(F, true);
  const r = await gPost(J, `circulo/${Number(F.k.id)}/quitar_aporte`, p);
  if (!r.ok) { toast({ t: 'No se pudo calcular', sub: errTxt(r), tipo: 'error' }); return; }
  F.plan = Object.assign({}, r.d, { pedido: p });
  pintarCirculos(J, '[data-accion="g-circ-aplicar"]');
}
function aplicarQuitar(J) {
  const F = fichaCircActual(J); if (!F || !F.plan) return;
  const p = F.plan, nombre = F.k.nombre, id = Number(F.k.id);
  confirmar({ titulo: `¿Quitarle ${miles(p.exp_quitada)} de EXP a «${esc(nombre)}»?`, icono: 'gavel', ok: 'Quitar la EXP',
    txt: `Queda en ${miles(p.despues.exp)} de EXP, nivel ${p.despues.nivel}. Lo donado por ${p.nicks.map(esc).join(', ')} queda en 0 y no se les devuelve el Rcoin. No se deshace solo: queda en la auditoría.`,
    alAceptar: async () => {
      const r = await gPost(J, `circulo/${id}/quitar_aporte`, Object.assign({}, p.pedido, { simular: false }));
      if (!r.ok) { toast({ t: 'No se pudo', sub: errTxt(r), tipo: 'error' }); return; }
      toast({ t: `Listo: EXP ${miles(r.d.antes.exp)} → ${miles(r.d.despues.exp)}`, sub: `nivel ${r.d.antes.nivel} → ${r.d.despues.nivel} · quedó en la auditoría` });
      F.plan = null; F.marcados = new Set(); F.expMano = '';
      const C = circEstado(J); C.t = 0; C.filas = null;          // (la lista también cambió)
      cargarCirculo(J, id);
    } });
}
function imagenAccion(J, que) {
  const F = fichaCircActual(J); if (!F || !F.k || !puedeG(J, 'circulo/imagen')) return;
  const motivo = String((($('#gCircMot') || {}).value) || '').trim().slice(0, 200);
  const bq = $('#gCircBloq');
  const cuerpo = que === 'quitar' ? { quitar: true, bloquear: bq && !bq.disabled ? bq.checked : null, motivo } : { bloquear: que === 'bloquear', motivo };
  const nombre = esc(F.k.nombre);
  const [titulo, txt, ok] = que === 'quitar' ? [`¿Quitar la imagen de «${nombre}»?`, `Se borra (no se guarda).${cuerpo.bloquear ? ' Y el líder no va a poder subir otra hasta que alguien lo desbloquee.' : ''}`, 'Quitar la imagen']
    : que === 'bloquear' ? [`¿Bloquearle la subida de imagen a «${nombre}»?`, 'El líder no va a poder subir una imagen hasta que alguien lo desbloquee.', 'Bloquear']
    : [`¿Volver a dejar que «${nombre}» suba una imagen?`, 'El líder va a poder subir otra.', 'Dejarle subir'];
  confirmar({ titulo, txt, ok, icono: que === 'desbloquear' ? 'check' : 'lock', peligro: que !== 'desbloquear',
    alAceptar: async () => {
      const r = await gPost(J, `circulo/${Number(F.k.id)}/imagen`, cuerpo);
      if (!r.ok) { toast({ t: 'No se pudo', sub: errTxt(r), tipo: 'error' }); return; }
      toast({ t: que === 'quitar' ? 'Imagen quitada' : que === 'bloquear' ? 'Subida bloqueada' : 'Ya puede subir otra', sub: 'Quedó en la auditoría.' });
      F.ver = false; cargarCirculo(J, F.k.id);
    } });
}
function accionCirc(J, a) {
  const C = circEstado(J), F = fichaCircActual(J);
  switch (a.dataset.accion) {
    case 'g-circ-recargar': if (J.sel) cargarCirculo(J, J.sel); else { C.t = 0; pintarCirculos(J); cargarCirculos(J); } break;
    case 'g-circ-buscar': { const i = $('#gCircQ'); C.q = i ? i.value.trim().slice(0, 30) : ''; C.t = 0; pintarCirculos(J); cargarCirculos(J); break; }
    case 'g-circ-limpiar': C.q = ''; C.t = 0; pintarCirculos(J); cargarCirculos(J); break;
    case 'g-circ-orden': C.orden = a.dataset.k; pintarCirculos(J); break;
    case 'g-circ-filtro': C.filtro = a.dataset.k; pintarCirculos(J); break;
    case 'g-circ-ver': if (F) { F.ver = !F.ver; pintarCirculos(J, '[data-accion="g-circ-ver"]'); } break;
    case 'g-circ-marcar-nuevas': if (F && F.k) { F.marcados = new Set(F.k.miembros.filter(m => m.nueva && m.donado > 0).map(m => Number(m.uid))); F.plan = null; pintarCirculos(J); } break;
    case 'g-circ-desmarcar': if (F) { F.marcados = new Set(); F.plan = null; pintarCirculos(J); } break;
    case 'g-circ-calcular': calcularQuitar(J); break;
    case 'g-circ-plan-x': if (F) { F.plan = null; pintarCirculos(J, '[data-accion="g-circ-calcular"]'); } break;
    case 'g-circ-aplicar': aplicarQuitar(J); break;
    case 'g-circ-img': imagenAccion(J, a.dataset.k); break;
    default: return false;
  }
  return true;
}
/* marcar / opciones: cualquier cambio invalida el cálculo (lo que se aplica es SIEMPRE lo que se calculó) */
document.addEventListener('change', e => {
  const J = S.jc, t = e.target; if (!J || !J.g || J.tab !== 'circulos' || !t.dataset) return;
  const F = fichaCircActual(J); if (!F) return;
  if (t.dataset.circUid) { const u = Number(t.dataset.circUid); if (t.checked) F.marcados.add(u); else F.marcados.delete(u); }
  else if (t.dataset.circOpc) { F[t.dataset.circOpc] = t.checked; }
  else return;
  F.plan = null;
  pintarCirculos(J, t.dataset.circUid ? `[data-circ-uid="${t.dataset.circUid}"]` : `[data-circ-opc="${t.dataset.circOpc}"]`);
});
document.addEventListener('input', e => { if (e.target.id === 'gCircExp') { const F = S.jc && S.jc.g && fichaCircActual(S.jc); if (F) { F.expMano = e.target.value.replace(/\D/g, ''); if (F.plan) { F.plan = null; pintarCirculos(S.jc, '#gCircExp'); } } } });
document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.id === 'gCircQ') { e.preventDefault(); const b = $('[data-accion="g-circ-buscar"]'); if (b) b.click(); } });

/* ══════════════ ★ 15-dic · el HORARIO DE BONOS (Love Bit, contrato1) — la grilla de «Eventos x2» con los bonos de este juego
   ══════════════ Eñeños: «empieza con la cuadrícula usando "Eventos x2" como base». En el juego es `bonus_schedule.py`: EXP y
   Beat suben solos, por franjas, en hora de Perú. Viaja por la puerta del contrato (GET / POST `horario`), no por el contenido
   del launcher. Los tipos (EXP, Beat, Golden Time, fin de semana) y sus topes los dice EL JUEGO. Mirar es de BASE; cambiarlo,
   con el permiso «horario». A diferencia de «Eventos x2», las medias horas no se redondean: pintar una hora toca sólo esa. ══ */
JC_TABS.horario = ['Horario de bonos', 'clock'];
const tieneHor = J => !!(J && J.g && J.g.ok && esC(J) && capC(J, 'horario'));
const horPuede = J => puedeG(J, 'horario');
const horEstado = J => (J.g.hor = J.g.hor || { d: null, B: null, orig: '', t: 0, err: null, errG: null, pincel: null, cargando: false, guardando: false });
const horSucio = J => !!(J && J.g && J.g.hor && J.g.hor.B && horPuede(J) && ser(J.g.hor.B) !== J.g.hor.orig);
const HOR_ID = /^[a-z0-9_]{1,20}$/;
/* ★ 31-dic: cantidades FIJAS por canción (Golden Time): sólo en los tipos en que el juego las manda */
const HOR_FIJO = [['exp_fijo', 'EXP'], ['beat_fijo', 'Beat'], ['estrellas', 'Estrellas']];
const HOR_VER = { exp: ['EXP', 'exp'], beat: ['Beat', 'beat'], golden: ['Golden', 'golden'], finde: ['Finde', 'ambos'] };      // id → texto corto, color
const horCorto = (E, q) => (HOR_VER[q] || [String((E.d.tipos[q] || {}).nombre || q).slice(0, 8)])[0];
const horColor = q => (HOR_VER[q] || ['', 'ambos'])[1];
const horNombre = (E, q) => cap(String((E.d.tipos[q] || {}).nombre || q));
const horHora = m => (m % 60 ? `${dos(Math.floor(m / 60))}:${dos(m % 60)}` : m / 60);      // 720 → 12 · 750 → «12:30»
const horReloj = h => { const m = hbMin(h); return `${dos(Math.floor(m / 60))}:${dos(m % 60)}`; };
/* franjas en minutos, en orden y con las pegadas del mismo tipo juntas: siempre la misma forma (así no hay «cambios» falsos) */
function horUnir(fs) {
  const out = [];
  fs.slice().sort((x, y) => x[0] - y[0]).forEach(([a, b, q]) => {
    const u = out[out.length - 1];
    if (u && u[2] === q && u[1] === a) u[1] = b; else out.push([a, b, q]);
  });
  return out;
}
const horMin = fs => fs.map(([a, b, q]) => [hbMin(a), hbMin(b), q]);
const horViaje = fs => horUnir(fs).map(([a, b, q]) => [horHora(a), horHora(b), q]);
/* pinta (o borra, con q = '') UNA hora; lo que hay antes y después de esa hora queda como estaba */
function horPintar(fs, h, q) {
  const a = h * 60, b = a + 60, out = [];
  horMin(fs).forEach(([x, y, t]) => {
    if (y <= a || x >= b) { out.push([x, y, t]); return; }
    if (x < a) out.push([x, a, t]);
    if (y > b) out.push([b, y, t]);
  });
  if (q) out.push([a, b, q]);
  return horViaje(out);
}
/* lo que se ve en la celda de esa hora: el tipo que más la ocupa, y si está a medias */
function horCelda(fs, h) {
  const a = h * 60, b = a + 60, hay = horMin(fs).filter(f => f[0] < b && f[1] > a).map(f => [Math.max(a, f[0]), Math.min(b, f[1]), f[2]]);
  if (!hay.length) return { q: '', media: false, txt: '' };
  const mayor = hay.reduce((m, f) => (f[1] - f[0] > m[1] - m[0] ? f : m));
  return { q: mayor[2], media: mayor[1] - mayor[0] < 60, txt: hay.map(f => `${horReloj(horHora(f[0]))} a ${horReloj(horHora(f[1]))}`).join(' y ') };
}
function horHoras(B) {
  const t = { exp: 0, beat: 0, algo: 0 };
  HB_DIAS.forEach(([d]) => horMin(B.dias[d]).forEach(([a, b, q]) => {
    const p = B.tipos[q] || {}, n = (b - a) / 60;
    const e = p.exp || p.exp_fijo, b2 = p.beat || p.beat_fijo;
    if (e) t.exp += n; if (b2) t.beat += n; if (e || b2 || p.estrellas) t.algo += n;
  }));
  return t;
}
const horNum = n => String(Math.round(n * 10) / 10).replace('.', ',');
const horPct = p => {
  const pct = [p.exp ? `EXP +${Number(p.exp)} %` : '', p.beat ? `Beat +${Number(p.beat)} %` : ''].filter(Boolean).join(' y ');
  const fijo = HOR_FIJO.filter(([c]) => p[c]).map(([c, nom]) => `+${Number(p[c])} ${nom}`).join(', ');
  return [pct, fijo ? `${fijo} por canción` : ''].filter(Boolean).join(' · ') || 'sin bono';
};
/* lo que contestó el juego → el estado y el borrador (sólo los campos que viajan) */
function horPoner(E, d) {
  const tipos = {}, dias = {};
  Object.keys(d.tipos || {}).filter(k => HOR_ID.test(k)).forEach(k => { tipos[k] = { exp: Number(d.tipos[k].exp) || 0, beat: Number(d.tipos[k].beat) || 0 };
    HOR_FIJO.forEach(([c]) => { if (c in d.tipos[k]) tipos[k][c] = Number(d.tipos[k][c]) || 0; }); });
  HB_DIAS.forEach(([x]) => { dias[x] = horViaje(horMin((d.dias || {})[x] || [])); });
  E.d = Object.assign({}, d, { tipos: d.tipos || {} });
  E.B = { activo: d.activo !== false, tipos, dias };
  E.orig = ser(E.B);
  if (E.pincel === null || (E.pincel && !tipos[E.pincel])) E.pincel = Object.keys(tipos)[0] || '';
}
async function cargarHorario(J) {
  const E = horEstado(J); if (E.cargando || E.guardando) return;
  E.cargando = true;
  const r = await api(gRuta(J, 'horario'));
  E.cargando = false;
  if (S.jc !== J) return;
  E.t = Date.now();
  E.err = r.ok ? null : errTxt(r);
  if (r.ok && !E.guardando) {
    if (horSucio(J)) { ['ahora', 'hora'].forEach(k => { E.d[k] = r.d[k]; }); return; }      // (no se pisa lo que está pintando)
    horPoner(E, r.d);
  }
  pintarHorario(J);
}
function edHorarioC(J) { return `<div id="gHor" role="tabpanel" aria-labelledby="jcTab-horario">${cuerpoHorario(J)}</div>`; }
function pintarHorario(J, foco) {
  const c = $('#gHor'); if (!c || J.tab !== 'horario') return;
  const y = window.scrollY, g = $('.hb-grilla', c), x = g ? g.scrollLeft : 0;
  c.innerHTML = cuerpoHorario(J);
  const g2 = $('.hb-grilla', c); if (g2) g2.scrollLeft = x;
  window.scrollTo(0, y);
  if (foco) { const f = $(foco); if (f) f.focus(); }
}
const horResumen = B => { const h = horHoras(B); return `Por semana: <b>${horNum(h.exp)} h</b> con más EXP · <b>${horNum(h.beat)} h</b> con más Beat · <b>${horNum(h.algo)} h</b> con algún bono${B.activo ? '' : ' · <b>APAGADO</b>: no corre ninguno'}`; };
function cuerpoHorario(J) {
  const E = horEstado(J), d = E.d, B = E.B;
  if (!B) return E.err ? `<section class="caja" style="max-width:640px">${vacio('No se pudo leer el horario', E.err, '<button type="button" class="btn chico" data-accion="g-hor-recargar">Reintentar</button>')}</section>` : esqueleto('Leyendo el horario de bonos…');
  const ro = !horPuede(J) || E.guardando, sucio = horSucio(J), max = d.maximos || {}, ids = Object.keys(B.tipos), a = d.ahora;
  const origen = d.de_fabrica ? 'Rige el horario de fábrica.' : `Cambiado por ${quienTxt(d.por)}${d.cuando ? ` · ${fechaEpoch(Number(d.cuando))}` : ''}`;
  const vivo = a ? `<div class="conclusion ok">${ic('check', 's20')}<div><b>Ahora corre: ${esc(cap(String(a.nombre || a.tipo)))}.</b> ${esc(horPct(a))}${a.hasta ? ` hasta las ${esc(a.hasta)}` : ''}.<small>En el juego es ${esc(d.hora || '')} (${esc(d.zona || 'hora de Perú')}).</small></div></div>`
    : `<div class="conclusion mirar">${ic('clock', 's20')}<div><b>${d.activo === false ? 'Los bonos están apagados.' : 'Ahora no corre ningún bono.'}</b><small>En el juego es ${esc(d.hora || '')} (${esc(d.zona || 'hora de Perú')}).</small></div></div>`;
  const pincel = (q, t) => `<button type="button" class="btn chico ${E.pincel === q ? '' : 'fantasma'} hb-p hb-${q ? horColor(q) : 'no'}" data-accion="g-hor-pincel" data-q="${esc(q)}" aria-pressed="${E.pincel === q}">${esc(t)}</button>`;
  const num = (k, c, nom, fijo) => `<label class="jc-unid"><span>${nom} +</span><input type="number" class="lc-num" min="0" max="${Number(max[c]) || 1000}" step="1" inputmode="numeric" data-hor="pct" data-k="${esc(k)}" data-c="${c}" value="${B.tipos[k][c]}" aria-label="${esc(horNombre(E, k))}: ${fijo ? `${nom} por canción` : `% de ${nom}`}"${dis(ro)}><span>${fijo ? 'por canción' : '%'}</span></label>`;
  const filas = Array.from({ length: 24 }, (_, h) => `<tr><th scope="row">${dos(h)}:00</th>${HB_DIAS.map(([dia, , nom]) => {
    const c = horCelda(B.dias[dia], h), que = c.q ? horNombre(E, c.q) + (c.media ? ` (${c.txt})` : '') : 'sin bono';
    return `<td><button type="button" class="hb-c hb-${c.q ? horColor(c.q) : 'no'}${c.media ? ' hb-media' : ''}" data-accion="g-hor-celda" data-d="${dia}" data-h="${h}" aria-label="${nom} ${dos(h)}:00: ${esc(que)}"${c.media ? ` title="${esc(c.txt)}"` : ''}${dis(ro)}>${c.q ? esc(horCorto(E, c.q)) : ''}</button></td>`;
  }).join('')}</tr>`).join('');
  const medias = HB_DIAS.some(([x]) => horMin(B.dias[x]).some(f => f[0] % 60 || f[1] % 60));
  return `${vivo}<section class="caja" aria-labelledby="gHorTit"><div class="caja-cab"><h3 id="gHorTit">${ic('clock', 's16')}Horario de bonos</h3><span class="sub">${origen}</span></div>
    <div class="caja-cuerpo">
      <p class="jc-nota">${ic('info', 's14')} La EXP y el Beat suben <b>solos</b> en estas horas, para todos, en <b>${esc(d.zona || 'hora de Perú')}</b>. Cuenta la hora en que empieza la canción, y el juego avisa a los conectados cuando un bono empieza o termina.${horPuede(J) ? '' : ' <b>Para cambiarlo hace falta el permiso «Cambiar el horario de bonos», que asigna un ADMIN.</b>'}</p>
      <div class="hb-barra"><label class="lc-check"><input type="checkbox" data-hor="activo"${B.activo ? ' checked' : ''}${dis(ro)}><span><b>Activo</b><span>Si se apaga, no corre ningún bono.</span></span></label></div>
      <div class="hor-tipos">${ids.map(k => `<div class="hor-tipo"><span class="hor-m hb-${horColor(k)}" aria-hidden="true"></span><b>${esc(horNombre(E, k))}</b>${HOR_FIJO.filter(([c]) => c in B.tipos[k]).map(([c, nom]) => num(k, c, nom, true)).join('')}${num(k, 'exp', 'EXP')}${num(k, 'beat', 'Beat')}</div>`).join('')}</div>
      ${ro ? '' : `<div class="hb-barra"><span class="tenue">Pinte con:</span><span class="hb-pinceles" role="group" aria-label="Pincel">${ids.map(k => pincel(k, horNombre(E, k))).join('')}${pincel('', 'Borrar')}</span></div>`}
      <p class="sub" id="gHorRes">${horResumen(B)}</p>
      ${medias ? `<p class="jc-nota">${ic('info', 's14')} Las celdas rayadas tienen el bono sólo una parte de la hora (pase el mouse para ver cuál). Si las pinta, pasan a la hora entera; las demás no cambian.</p>` : ''}
      <div class="hb-grilla"><table><tr><th scope="col">Hora</th>${HB_DIAS.map(([, c]) => `<th scope="col">${c}</th>`).join('')}</tr>${filas}</table></div>
      ${horPuede(J) ? `<p class="accs hor-accs"><button type="button" class="btn prim" data-accion="g-hor-guardar"${sucio && !ro ? '' : ' disabled'}>${E.guardando ? '<span class="giro-btn" aria-hidden="true"></span>Guardando…' : `${ic('check', 's16')}Guardar en ${envTxt(J.env)}`}</button>
        <button type="button" class="btn fantasma" data-accion="g-hor-deshacer"${sucio && !ro ? '' : ' disabled'}>Deshacer</button>
        <button type="button" class="btn fantasma" data-accion="g-hor-fabrica"${ro || (d.de_fabrica && !sucio) ? ' disabled' : ''}>${ic('refresh', 's14')}Volver al de fábrica</button></p>` : ''}
      <div aria-live="polite">${E.errG ? `<div class="conclusion raro" role="alert">${ic('alert', 's20')}<div><b>No se guardó.</b> ${E.errG}</div></div>` : ''}</div>
    </div></section>`;
}
/* tras escribir un porcentaje: el resumen y los botones, sin rehacer la pantalla (si no, se pierde el clic en «Guardar») */
function horRefrescar(J) {
  const E = horEstado(J), s = horSucio(J), r = $('#gHorRes'); if (r) r.innerHTML = horResumen(E.B);
  $$('[data-accion="g-hor-guardar"], [data-accion="g-hor-deshacer"]').forEach(b => { b.disabled = !s || E.guardando; });
  $$('[data-accion="g-hor-fabrica"]').forEach(b => { b.disabled = E.guardando || !!(E.d.de_fabrica && !s); });
  pintarAccJ();
}
async function guardarHorario(J, cuerpo, txt) {
  const E = horEstado(J); if (E.guardando || !horPuede(J)) return;
  E.guardando = true; E.errG = null; pintarHorario(J);
  const r = await gPost(J, 'horario', cuerpo);
  E.guardando = false;
  if (S.jc !== J) return;
  if (!r.ok) E.errG = errTxt(r);
  else { horPoner(E, r.d); E.t = Date.now(); toast({ t: txt, sub: 'Rige ya, y quedó en la auditoría.', tipo: J.env === 'test' ? 'test' : 'ok' }); }
  pintarHorario(J); pintarAccJ();
}
function accionHor(J, a) {
  const k = a.dataset.accion, E = horEstado(J), B = E.B, donde = J.env === 'test' ? 'el servidor de prueba' : 'el servidor de los jugadores';
  if (k === 'g-hor-recargar') { E.err = null; E.t = 0; pintarHorario(J); cargarHorario(J); return; }
  if (!B || !horPuede(J) || E.guardando) return;
  if (k === 'g-hor-pincel') { E.pincel = B.tipos[a.dataset.q] ? a.dataset.q : ''; pintarHorario(J, `[data-accion="g-hor-pincel"][data-q="${E.pincel}"]`); return; }
  if (k === 'g-hor-celda') {
    const d = a.dataset.d, h = Number(a.dataset.h); if (!B.dias[d] || !(h >= 0 && h < 24)) return;
    const c = horCelda(B.dias[d], h);
    B.dias[d] = horPintar(B.dias[d], h, c.q === E.pincel && !c.media ? '' : E.pincel);      // tocar con el mismo pincel la borra
    E.errG = null;
    pintarHorario(J, `[data-accion="g-hor-celda"][data-d="${d}"][data-h="${h}"]`); pintarAccJ(); return;
  }
  if (k === 'g-hor-deshacer') { horPoner(E, E.d); E.errG = null; pintarHorario(J); pintarAccJ(); return; }
  if (k === 'g-hor-guardar') {
    if (!horSucio(J)) return;
    confirmar({ titulo: `¿Guardar el horario en ${envTxt(J.env)}?`, icono: 'clock', ok: 'Guardar', peligro: false,
      txt: `Cambia la EXP y el Beat que ganan <b>todos</b> en ${donde}, ya mismo. ${horResumen(B)}.`,
      alAceptar: () => guardarHorario(J, clon(B), 'Horario de bonos guardado') });
    return;
  }
  if (k === 'g-hor-fabrica') confirmar({ titulo: '¿Volver al horario de fábrica?', icono: 'refresh', ok: 'Volver al de fábrica',
    txt: `Se borra el horario guardado y rige el de fábrica, ya mismo, en ${donde}.`,
    alAceptar: () => guardarHorario(J, { restablecer: true }, 'Horario de bonos: el de fábrica') });
}
function cambioHor(J, el, final) {
  const E = horEstado(J), B = E.B, k = el.dataset.hor; if (!B || !horPuede(J) || E.guardando) return;
  if (k === 'activo') { if (!final) return; B.activo = !!el.checked; E.errG = null; pintarHorario(J, '[data-hor="activo"]'); pintarAccJ(); return; }
  const t = B.tipos[el.dataset.k], c = el.dataset.c; if (k !== 'pct' || !t || !(c === 'exp' || c === 'beat' || (c in t && HOR_FIJO.some(f => f[0] === c)))) return;
  if (el.value === '' && !final) return;
  const tope = Number((E.d.maximos || {})[c]) || 1000, n = Math.max(0, Math.min(tope, Math.round(Number(el.value) || 0)));
  if (final && String(n) !== el.value) el.value = n;
  t[c] = n; horRefrescar(J);
}
['input', 'change'].forEach(ev => document.addEventListener(ev, e => {
  const J = S.jc, t = e.target; if (!J || !J.g || J.tab !== 'horario' || !t.dataset || !t.dataset.hor) return;
  cambioHor(J, t, ev === 'change');
}));

/* ══════════════ el TABLERO ══════════════ */
let tabReloj = null;
async function cargarTablero(J, auto) {
  const G = J.g; if (!G || G.cargando) return;
  if (esC(J)) return cargarTableroC(J);
  G.cargando = true;
  const conAlertas = !auto || !G.alertas;
  const [s, c, sa, mu, al] = await Promise.all([api(gRuta(J, 'salud')), api(gRuta(J, 'conectados')), api(gRuta(J, 'salas')),
    puedeG(J, 'mute') ? api(gRuta(J, 'muteos')) : null, conAlertas ? api(gRuta(J, 'alertas?dias=7')) : null]);
  G.cargando = false;
  if (S.jc !== J) return;
  G.salud = s.ok ? s.d : null; G.saludErr = s.ok ? null : errTxt(s);
  G.con = c.ok ? c.d : null; G.salas = sa.ok ? sa.d : null;
  if (mu) G.muteos = mu.ok ? mu.d.muteos || [] : null;
  if (al) G.alertas = al.ok ? al.d : { error: errTxt(al) };
  G.t = Date.now();
  if (J.tab === 'resumen' && !capas.innerHTML) pintarTablero(J);
  else if (J.tab === 'resumen') pintarTableroCab(J);
}
const ESTADO_CON = { jugando: ['En carrera', 'verde'], sala: ['En una sala', 'cian'], lobby: ['En el lobby', ''] };
function dondeTxt(x) {
  const d = x.donde;
  if (d && d.tipo === 'sala') return `${x.estado === 'jugando' ? 'corriendo en' : 'en la sala'} «${esc(d.nombre)}»`;
  if (d) return `en ${esc(d.nombre)}`;
  return x.canal ? `en el lobby · canal ${esc(x.canal)}` : 'en el lobby';
}
function pintarTableroCab(J) {
  const t = $('#gAct'); if (!t || !J.g.t) return;
  const s = Math.round((Date.now() - J.g.t) / 1000);
  t.textContent = s < 5 ? 'Actualizado recién' : `Actualizado hace ${s < 60 ? s + ' s' : fmtDur(s / 60)}`;
}
function veredictoServidor(J) {
  const G = J.g, s = G.salud;
  if (!G.t) return `<div class="conclusion mirar">${ic('clock', 's20')}<div>Preguntándole al servidor…</div></div>`;
  if (!s) return `<div class="conclusion raro" role="alert">${ic('alert', 's20')}<div><b>El servidor no contesta.</b><small>${G.saludErr || 'Pruebe en un rato.'} Los jugadores probablemente no pueden entrar.</small></div></div>`;
  const p = s.pantallas || {}, n = Number(s.conectados) || 0;
  const partes = [p.jugando ? `${p.jugando} en carrera` : '', p.sala ? `${p.sala} en una sala` : '', p.lobby ? `${p.lobby} en el lobby` : ''].filter(Boolean);
  return `<div class="conclusion ok">${ic('check', 's20')}<div><b>En línea.</b> ${n ? `<b>${n} ${n === 1 ? 'persona jugando' : 'personas jugando'} ahora</b>${partes.length ? ': ' + partes.join(', ') : ''}.` : 'No hay nadie conectado en este momento.'}
    <small>Encendido hace ${fmtDur((s.prendido_s || 0) / 60)} · ${s.salas || 0} ${s.salas === 1 ? 'sala abierta' : 'salas abiertas'}.</small></div></div>`;
}
function edTablero(J) {
  return `<div id="gTab" role="tabpanel" aria-labelledby="jcTab-resumen">${cuerpoTablero(J)}</div>`;
}
function cuerpoTablero(J) {
  if (esC(J)) return cuerpoTableroC(J);
  const G = J.g, s = G.salud || {}, con = (G.con && G.con.filas) || [], salas = (G.salas && G.salas.salas) || [];
  const p = s.pantallas || {};
  const enCarrera = salas.filter(x => x.jugando).length;
  const kpi = (icono, k, v, d) => `<div class="kpi"><div class="k">${ic(icono, 's14')}${k}</div><div class="v">${v}</div><div class="d">${d}</div></div>`;
  const mut = G.muteos;
  return `${veredictoServidor(J)}
    <div class="kpis g-kpis">
      ${kpi('users', 'Conectados', G.con ? con.length : '—', G.con ? `${p.jugando || 0} en carrera · ${p.sala || 0} en sala · ${p.lobby || 0} en el lobby` : 'sin datos')}
      ${kpi('door', 'Salas abiertas', G.salas ? salas.length : '—', G.salas ? `${enCarrera} en carrera ahora` : 'sin datos')}
      ${kpi('micoff', 'Sin chat', mut ? mut.length : '—', mut ? (mut.length ? `el primero vence en ${esc(mut[0].falta)}` : 'nadie sancionado') : 'su cuenta no ve esta lista')}
      ${kpi('alert', 'Para mirar', G.alertas && G.alertas.filas ? G.alertas.filas.length : '—', 'carreras imposibles, 7 días')}
    </div>
    <div class="g-tab-grid">
      <section class="caja" aria-labelledby="gTCon">
        <div class="caja-cab"><h3 id="gTCon">${ic('activity', 's16')}Quién está ahora</h3><span class="sub">${G.con ? `${con.length} ${con.length === 1 ? 'conectado' : 'conectados'}` : ''}</span></div>
        <div class="caja-cuerpo g-filtros">
          <label class="campo">${ic('search', 's16')}<span class="sr">Filtrar por apodo</span><input id="gFiltro" value="${esc(G.filtro)}" placeholder="Filtrar por apodo…" autocomplete="off" spellcheck="false"></label>
          <div class="seg" role="group" aria-label="Mostrar">${[['todos', 'Todos'], ['jugando', 'En carrera'], ['sala', 'En sala'], ['lobby', 'Lobby']].map(([k, t]) => `<button type="button" data-accion="g-estado" data-k="${k}" aria-pressed="${G.estado === k}">${t}</button>`).join('')}</div>
        </div>
        <ul class="lista g-con" id="gCon">${filasConectados(J)}</ul>
      </section>
      <div class="g-col-der">
        <section class="caja" aria-labelledby="gTSal">
          <div class="caja-cab"><h3 id="gTSal">${ic('door', 's16')}Salas</h3><span class="sub">${salas.length ? `${enCarrera} en carrera` : ''}</span></div>
          <div class="caja-cuerpo">${G.salas ? (salas.length ? `<div class="g-salas">${salas.map(x => salaHtml(J, x)).join('')}</div>` : '<p class="tenue g-nada">No hay salas abiertas.</p>') : `<p class="tenue g-nada">${G.t ? 'No se pudieron leer las salas.' : 'Cargando…'}</p>`}</div>
        </section>
        ${mut ? `<section class="caja" aria-labelledby="gTMut"><div class="caja-cab"><h3 id="gTMut">${ic('micoff', 's16')}Sin chat ahora</h3><span class="sub">${mut.length || ''}</span></div>
          ${mut.length ? `<ul class="lista">${mut.map(m => `<li>${ava(m.nick, 'redondo')}<div class="t"><b><a href="${urlPj(J, m.uid)}">${esc(m.nick)}</a></b><span>faltan ${esc(m.falta)} · «${esc(m.motivo)}» · ${esc(m.por)}</span></div></li>`).join('')}</ul>`
            : '<p class="caja-cuerpo tenue g-nada">Nadie está sin chat.</p>'}</section>` : ''}
        ${alertasHtml(J)}
      </div>
    </div>`;
}
function filasConectados(J) {
  if (esC(J)) return filasConectadosC(J);
  const G = J.g;
  if (!G.con) return `<li class="g-nada tenue">${G.t ? 'No se pudo leer la lista de conectados.' : 'Cargando…'}</li>`;
  const q = G.filtro.trim().toLowerCase();
  const l = G.con.filas.filter(x => (G.estado === 'todos' || x.estado === G.estado) && (!q || String(x.nick).toLowerCase().includes(q)));
  if (!l.length) return `<li class="g-nada tenue">${G.con.filas.length ? 'Nadie coincide con el filtro.' : 'No hay nadie conectado.'}</li>`;
  return l.map(x => {
    const [et, ec] = ESTADO_CON[x.estado] || ['Conectado', ''];
    const ip = x.ip ? `<span class="g-ip" title="Conexión">${x.pais ? `<b>${esc(x.pais)}</b> ` : ''}${esc(x.ip)}${x.misma_ip > 1 ? ` <span class="chip oro" title="${x.misma_ip} conectados desde la misma IP">${ic('users', 's14')}${x.misma_ip}</span>` : ''}</span>` : '';
    return `<li><span class="g-pt ${x.estado === 'jugando' ? 'vivo' : ''}" aria-hidden="true"></span>${ava(x.nick, 'redondo')}
      <div class="t"><b><a href="${urlPj(J, x.uid)}">${esc(x.nick)}</a>${x.rol ? ` <span class="chip mayus">${esc(x.rol)}</span>` : ''}</b><span>nivel ${Number(x.nivel) || 1} · ${dondeTxt(x)}</span></div>
      <span class="chip ${ec} g-est">${et}</span>${ip}
      <span class="g-desde" title="Conectado desde hace ${fmtDur((x.conectado_s || 0) / 60)}">${ic('clock', 's14')}${fmtDur((x.conectado_s || 0) / 60)}</span></li>`;
  }).join('');
}
function salaHtml(J, x) {
  const n = (x.jugadores || []).length, cap = x.relevo ? 12 : 6;
  return `<article class="sala g-sala">
    <div class="cab"><b>${x.privada ? ic('lock', 's14') : ''}${esc(x.nombre || `Sala ${x.id}`)}</b><span class="chip ${x.jugando ? 'verde' : ''}">${x.jugando ? 'En carrera' : 'Esperando'}</span></div>
    <div class="plazas" aria-label="${n} de ${cap} lugares">${Array.from({ length: cap }, (_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('')}</div>
    <div class="g-sala-gente">${(x.jugadores || []).map(g => `<a href="${urlPj(J, g.uid)}">${g.anfitrion ? ic('crown', 's14') : ''}${esc(g.nick)}</a>`).join('')}${(x.espectadores || []).length ? `<span class="tenue">+${x.espectadores.length} mirando</span>` : ''}</div>
    <div class="pie"><span>${esc(cap === 12 ? 'relevo' : x.modo || '')}${x.equipo ? ' · por equipos' : ''} · ${esc(x.canal || '')}</span>
      ${puedeG(J, 'aviso') ? `<button type="button" class="btn chico fantasma" data-accion="g-aviso" data-a="sala" data-id="${Number(x.id)}" data-nom="${esc(x.nombre || '')}">${ic('mega', 's14')}Avisar</button>` : ''}</div>
  </article>`;
}
function alertasHtml(J) {
  const A = J.g.alertas;
  if (!A) return '';
  if (A.error) return `<section class="caja"><div class="caja-cab"><h3>${ic('alert', 's16')}Para mirar</h3></div><p class="caja-cuerpo tenue g-nada">${A.error}</p></section>`;
  const M = A.marcas || {}, fs = A.filas || [];
  const CONF = { casi_seguro: ['Casi seguro', 'rojo'], sospechoso: ['Sospechoso', 'oro'], aislado: ['Caso suelto', ''] };
  return `<section class="caja" aria-labelledby="gTAl"><div class="caja-cab"><h3 id="gTAl">${ic('alert', 's16')}Para mirar</h3><span class="sub">carreras imposibles en 7 días</span></div>
    ${fs.length ? `<ul class="lista">${fs.slice(0, 8).map(f => { const [ct, cc] = CONF[f.confianza] || ['', ''];
      return `<li>${ava(f.nick, 'redondo')}<div class="t"><b><a href="${urlPj(J, f.uid)}">${esc(f.nick)}</a></b><span>${f.carreras} ${f.carreras === 1 ? 'carrera' : 'carreras'}: ${esc(Object.keys(f.marcas || {}).map(m => M[m] || m).join(', '))}</span></div>${ct ? `<span class="chip ${cc}">${ct}</span>` : ''}</li>`; }).join('')}</ul>`
      : `<p class="caja-cuerpo tenue g-nada">${ic('check', 's14')} Nadie hizo carreras imposibles esta semana.</p>`}</section>`;
}
function pintarTablero(J) {
  const c = $('#gTab'); if (!c) return;
  const a = document.activeElement, foco = a && a.id === 'gFiltro' ? [a.selectionStart, a.selectionEnd] : null;
  c.innerHTML = cuerpoTablero(J);
  if (foco) { const f = $('#gFiltro'); f.focus(); try { f.setSelectionRange(foco[0], foco[1]); } catch (e) { /* nada */ } }
  pintarAccJ(); pintarTableroCab(J);
}
/* ══════════════ el TABLERO de un juego del contrato ══════════════ */
async function cargarTableroC(J) {
  const G = J.g;
  G.cargando = true;
  /* ★ 11-dic: las salas, si el juego las tiene (lo dice con «salas» o «bots» en `capacidades`) */
  const [s, c, cp, sa] = await Promise.all([api(gRuta(J, 'salud')), api(gRuta(J, 'conectados')), G.cap ? null : api(gRuta(J, 'capacidades')),
    capAlguna(J, 'salas', 'bots') ? api(gRuta(J, 'salas')) : null]);
  G.cargando = false;
  if (S.jc !== J) return;
  G.salud = s.ok ? s.d : null; G.saludErr = s.ok ? null : errTxt(s);
  G.con = c.ok ? c.d : null;
  G.salasC = sa ? (sa.ok ? sa.d : { error: errTxt(sa) }) : null;
  if (cp && cp.ok) { G.cap = cp.d; S.capJuego[`${J.jid}/${J.env}`] = cp.d; }
  G.t = Date.now();
  if (J.tab === 'resumen' && !capas.innerHTML) pintarTablero(J);
  else if (J.tab === 'resumen') pintarTableroCab(J);
}
const lugarDe = x => String(x.donde || '').trim() || 'Sin dato';
function veredictoC(J) {
  const G = J.g, s = G.salud;
  if (!G.t) return `<div class="conclusion mirar">${ic('clock', 's20')}<div>Preguntándole al servidor…</div></div>`;
  if (!s) return `<div class="conclusion raro" role="alert">${ic('alert', 's20')}<div><b>El servidor no contesta.</b><small>${G.saludErr || 'Pruebe en un rato.'} Los jugadores probablemente no pueden entrar.</small></div></div>`;
  if (s.en_linea === false) return `<div class="conclusion raro" role="alert">${ic('alert', 's20')}<div><b>El servidor contesta, pero dice que está fuera de línea.</b><small>Los jugadores probablemente no pueden entrar.</small></div></div>`;
  const n = Number(s.jugando) || 0, c = G.con ? (G.con.filas || []).length : null;
  return `<div class="conclusion ok">${ic('check', 's20')}<div><b>En línea.</b> ${n ? `<b>${miles(n)} ${n === 1 ? 'persona jugando' : 'personas jugando'} ahora.</b>` : 'No hay nadie jugando en este momento.'}${c ? `<small>Toque un nombre para ver su ficha, o un lugar de «Dónde están» para ver quién está ahí.</small>` : ''}</div></div>`;
}
function cuerpoTableroC(J) {
  const G = J.g, s = G.salud || {}, con = (G.con && G.con.filas) || [];
  const lugares = new Map();
  con.forEach(x => lugares.set(lugarDe(x), (lugares.get(lugarDe(x)) || 0) + 1));
  const top = [...lugares.entries()].sort((a, b) => b[1] - a[1]);
  const largo = con.reduce((m, x) => Math.max(m, Number(x.desde) ? Date.now() / 1000 - Number(x.desde) : 0), 0);
  const kpi = (icono, k, v, d, cls = '') => `<div class="kpi"><div class="k">${ic(icono, 's14')}${k}</div><div class="v ${cls}">${v}</div><div class="d">${d}</div></div>`;
  const detalle = Array.isArray(s.detalle) ? s.detalle : [];
  return `${veredictoC(J)}
    <div class="kpis g-kpis">
      ${kpi('activity', 'Jugando ahora', G.salud ? miles(s.jugando || 0) : '—', G.salud ? (s.en_linea === false ? 'fuera de línea' : 'según el servidor') : 'sin datos')}
      ${kpi('users', 'Conectados', G.con ? miles(con.length) : '—', G.con ? `en ${lugares.size} ${lugares.size === 1 ? 'lugar' : 'lugares'}` : 'sin datos')}
      ${kpi('door', 'Donde hay más gente', top.length ? esc(top[0][0]) : '—', top.length ? `${top[0][1]} ${top[0][1] === 1 ? 'persona' : 'personas'}` : G.con ? 'nadie conectado' : 'sin datos', 'g-txt')}
      ${kpi('clock', 'La conexión más larga', largo ? fmtDur(largo / 60) : '—', largo ? 'desde que entró' : 'sin datos')}
    </div>
    <div class="g-tab-grid">
      <section class="caja" aria-labelledby="gTCon">
        <div class="caja-cab"><h3 id="gTCon">${ic('activity', 's16')}Quién está ahora</h3><span class="sub">${G.con ? `${con.length} ${con.length === 1 ? 'conectado' : 'conectados'}` : ''}</span></div>
        <div class="caja-cuerpo g-filtros">
          <label class="campo">${ic('search', 's16')}<span class="sr">Filtrar por apodo o lugar</span><input id="gFiltro" value="${esc(G.filtro)}" placeholder="Filtrar por apodo o lugar…" autocomplete="off" spellcheck="false"></label>
        </div>
        <ul class="lista g-con g-con-c" id="gCon">${filasConectadosC(J)}</ul>
      </section>
      <div class="g-col-der">
        ${salasHtmlC(J)}
        <section class="caja" aria-labelledby="gTLug">
          <div class="caja-cab"><h3 id="gTLug">${ic('door', 's16')}Dónde están</h3><span class="sub">${top.length ? 'toque uno para filtrar' : ''}</span></div>
          ${top.length ? `<ul class="g-lugares">${top.slice(0, 8).map(([k, n]) => `<li><button type="button" data-accion="g-lugar" data-k="${esc(k)}" aria-pressed="${G.filtro === k}"><span class="g-lug-n">${esc(k)}</span><span class="g-lug-b" aria-hidden="true"><i style="width:${Math.max(4, (100 * n) / top[0][1]).toFixed(1)}%"></i></span><b>${n}</b></button></li>`).join('')}</ul>${top.length > 8 ? `<p class="caja-cuerpo tenue g-nota">y ${top.length - 8} lugares más.</p>` : ''}`
            : `<p class="caja-cuerpo tenue g-nada">${G.con ? 'No hay nadie conectado.' : G.t ? 'No se pudo leer la lista de conectados.' : 'Cargando…'}</p>`}
        </section>
        ${detalle.length ? `<section class="caja" aria-labelledby="gTSrv"><div class="caja-cab"><h3 id="gTSrv">${ic('server', 's16')}El servidor</h3></div>
          <dl class="g-campos g-campos-srv">${detalle.map(d => `<div><dt>${esc(d.nombre)}</dt><dd>${valorTxt(d.valor)}</dd></div>`).join('')}</dl></section>` : ''}
        ${capacidadesHtml(J)}
      </div>
    </div>`;
}
function filasConectadosC(J) {
  const G = J.g;
  if (!G.con) return `<li class="g-nada tenue">${G.t ? 'No se pudo leer la lista de conectados.' : 'Cargando…'}</li>`;
  const q = G.filtro.trim().toLowerCase();
  const l = (G.con.filas || []).filter(x => !q || String(x.nick || '').toLowerCase().includes(q) || lugarDe(x).toLowerCase().includes(q));
  if (!l.length) return `<li class="g-nada tenue">${(G.con.filas || []).length ? 'Nadie coincide con el filtro.' : 'No hay nadie conectado.'}</li>`;
  return l.map(x => {
    const min = Number(x.desde) ? (Date.now() / 1000 - Number(x.desde)) / 60 : null;
    const enlace = ID_C.test(String(x.id)) ? `<a href="${urlPj(J, x.id)}">${esc(x.nick || x.id)}</a>` : esc(x.nick || x.id);
    return `<li><span class="g-pt vivo" aria-hidden="true"></span>${ava(x.nick || '?', 'redondo')}
      <div class="t"><b>${enlace}</b><span>${esc(lugarDe(x))}${x.enenos_id != null ? ` · Eñeños-ID ${esc(x.enenos_id)}` : ''}</span></div>
      ${x.ip ? `<span class="g-ip" title="Conexión">${esc(x.ip)}</span>` : ''}
      ${min != null ? `<span class="g-desde" title="Conectado hace ${fmtDur(min)}">${ic('clock', 's14')}${fmtDur(min)}</span>` : ''}</li>`;
  }).join('');
}
/* lo que este juego sabe hacer hoy, y lo que su cuenta puede de eso: se lee de un vistazo */
const ACC_C = [['ver', 'eye', 'Ver el tablero y las fichas'], ['aviso', 'mega', 'Mandar avisos'], ['echar', 'logout', 'Desconectar a un jugador'], ['moneda', 'coins', 'Dar o quitar monedas']];
function capacidadesHtml(J) {
  const G = J.g;
  if (!G.cap) return `<section class="caja"><div class="caja-cab"><h3>${ic('shieldok', 's16')}Lo que se puede hacer aquí</h3></div><p class="caja-cuerpo tenue g-nada">${G.t ? 'El juego no dijo qué sabe hacer: por ahora, sólo mirar.' : 'Cargando…'}</p></section>`;
  const ms = monedasC(J);
  const fila = ([a, icono, txt]) => {
    const sabe = capC(J, a), mio = (G.mios.acciones || []).includes(a);
    const extra = a === 'moneda' && sabe && ms.length ? `<small>${ms.map(m => esc(m.nombre || m.id)).join(' · ')}</small>` : '';
    const estado = !sabe ? `<span class="chip">Este juego todavía no</span>` : mio ? `<span class="chip verde">${ic('check', 's14')}Usted puede</span>` : `<span class="chip" title="${ASIG_TIP}">${ic('lock', 's14')}${ASIG_TIP}</span>`;
    return `<li class="${sabe ? '' : 'g-cap-no'}">${ic(icono, 's16')}<span class="t"><b>${txt}</b>${extra}</span>${estado}</li>`;
  };
  /* ★ 11-dic: lo nuevo (Love Ritmo) aparece sólo si el juego lo declara: GunBound y EDA se ven igual que antes */
  const fila2 = ([a, icono, txt]) => {
    const mio = a === 'cuerpo' ? puedeCuerpo(J) : tieneG(J, a);
    const estado = mio ? `<span class="chip verde">${ic('check', 's14')}Usted puede</span>`
      : a === 'borrar' ? `<span class="chip">${ic('lock', 's14')}Sólo un ADMIN</span>` : `<span class="chip" title="${ASIG_TIP}">${ic('lock', 's14')}${ASIG_TIP}</span>`;
    return `<li>${ic(icono, 's16')}<span class="t"><b>${txt}</b></span>${estado}</li>`;
  };
  const extras = ACC_C2.filter(([a]) => capC(J, a));
  return `<section class="caja" aria-labelledby="gTCap"><div class="caja-cab"><h3 id="gTCap">${ic('shieldok', 's16')}Lo que se puede hacer aquí</h3><span class="sub">lo dice el juego</span></div>
    <ul class="g-capac">${ACC_C.map(fila).join('')}${extras.map(fila2).join('')}</ul></section>`;
}
const ACC_C2 = [['nivel', 'star', 'Cambiar el nivel'], ['apodo', 'user', 'Cambiar el apodo'], ['cuerpo', 'user', 'Cambiar el cuerpo'],
  ['bots', 'bot', 'Poner o sacar bots en las salas'], ['item/dar', 'shirt', 'Dar ropa y elegir qué se pone'], ['item/quitar', 'x', 'Quitar ropa'],
  ['horario', 'clock', 'Cambiar el horario de bonos'], ['borrar', 'box', 'Archivar un personaje y restaurarlo (no se pierde nada)']];
/* ══════════════ ★ 11-dic · las SALAS de un juego del contrato (Love Ritmo), con «Bots» por sala ══════════════ */
function precisionTxt(p) {
  const l = (Array.isArray(p) ? p : p == null ? [] : [p]).map(Number).filter(Number.isFinite);
  if (!l.length) return '';
  const a = Math.min(...l), b = Math.max(...l);
  return a === b ? `precisión ${a}` : `precisión ${a} a ${b}`;
}
function salasHtmlC(J) {
  const X = J.g.salasC;
  if (!X) return '';
  const fs = X.filas || [], enP = fs.filter(x => x.en_partida).length;
  return `<section class="caja" aria-labelledby="gTSal"><div class="caja-cab"><h3 id="gTSal">${ic('door', 's16')}Salas</h3><span class="sub">${fs.length ? `${fs.length} ${fs.length === 1 ? 'abierta' : 'abiertas'} · ${enP} en partida` : ''}</span></div>
    <div class="caja-cuerpo">${X.error ? `<p class="tenue g-nada">${X.error}</p>` : fs.length ? `<div class="g-salas">${fs.map(x => salaHtmlC(J, x)).join('')}</div>` : '<p class="tenue g-nada">No hay salas abiertas.</p>'}</div></section>`;
}
function salaHtmlC(J, x) {
  const jug = Number(x.jugadores) || 0, bots = Number(x.bots) || 0, lib = Number(x.libres) || 0, mir = Number(x.espectadores) || 0;
  const lugares = Math.min(16, jug + bots + lib), pr = precisionTxt(x.precision);
  return `<article class="sala g-sala">
    <div class="cab"><b>${x.con_clave ? ic('lock', 's14') : ''}${esc(x.nombre || `Sala ${x.sala}`)}</b><span class="chip ${x.en_partida ? 'verde' : ''}">${x.en_partida ? 'En partida' : 'Esperando'}</span></div>
    ${lugares ? `<div class="plazas" aria-label="${jug} ${jug === 1 ? 'jugador' : 'jugadores'}, ${bots} ${bots === 1 ? 'bot' : 'bots'} y ${lib} ${lib === 1 ? 'lugar libre' : 'lugares libres'}">${Array.from({ length: lugares }, (_, i) => `<i class="${i < jug ? 'on' : i < jug + bots ? 'bot' : ''}"></i>`).join('')}</div>` : ''}
    <div class="g-sala-gente">${x.dueno != null && x.dueno !== '' ? `<span>${ic('crown', 's14')}${esc(x.dueno)}</span>` : ''}<span class="tenue">${jug} ${jug === 1 ? 'jugador' : 'jugadores'}</span>${bots ? `<span class="tenue g-sala-bots">${ic('bot', 's14')}${bots} ${bots === 1 ? 'bot' : 'bots'}${pr ? ` · ${pr}` : ''}</span>` : ''}${mir ? `<span class="tenue">+${mir} mirando</span>` : ''}</div>
    <div class="pie"><span>sala ${esc(x.sala)}${x.modo != null && x.modo !== '' ? ` · modo ${esc(x.modo)}` : ''}${lib ? ` · ${lib} ${lib === 1 ? 'libre' : 'libres'}` : ''}</span>
      ${capC(J, 'bots') ? gBtn(J, 'bots', { acc: 'g-bots', icono: 'bot', txt: 'Bots', cls: 'btn chico fantasma', datos: `data-sala="${esc(x.sala)}"`, off: x.en_partida ? 'En plena partida: los bots se ponen en la sala de espera' : '' }) : ''}</div>
  </article>`;
}
function formBots(J, sid) {
  if (!puedeG(J, 'bots')) return;
  const x = ((J.g.salasC && J.g.salasC.filas) || []).find(y => String(y.sala) === String(sid)); if (!x) return;
  const MAXB = 5, ahora = Number(x.bots) || 0, tope = Math.min(MAXB, ahora + (Number(x.libres) || 0));
  const pr = precisionTxt(x.precision), nom = esc(x.nombre || `Sala ${x.sala}`);
  const pn = abrirCapa(`<div class="modal" role="dialog" aria-modal="true" aria-labelledby="boTit">
    <div class="modal-cab"><span class="ic" style="background:rgba(81,216,229,.12);color:var(--cyan)">${ic('bot', 's20')}</span><div><h2 id="boTit">Bots en «${nom}»</h2><p>Hoy ${ahora === 1 ? 'tiene 1 bot' : `tiene ${ahora} bots`}${pr ? ` (${pr})` : ''}. La sala queda con los que elija: se agregan o se sacan.</p></div></div>
    <div class="modal-cuerpo" style="display:flex;flex-direction:column;gap:14px">
      <div><span class="lab">Cuántos bots</span><div class="chips" role="group" aria-label="Cantidad de bots">${Array.from({ length: MAXB + 1 }, (_, n) => `<button type="button" class="chipb" data-bo="${n}" aria-pressed="${n === ahora}" ${n > tope ? 'disabled title="No hay tantos lugares libres"' : ''}>${n === 0 ? 'Ninguno' : n}</button>`).join('')}</div></div>
      <div><span class="lab">Precisión (opcional)</span><div class="chips" role="group" aria-label="Precisión">${[70, 80, 90, 100].map(v => `<button type="button" class="chipb" data-bp="${v}" aria-pressed="false">${v}</button>`).join('')}</div>
        <label class="campo" style="margin-top:8px;max-width:220px"><span class="sr">Precisión</span><input id="boP" type="number" min="0" max="100" step="1" inputmode="numeric" placeholder="sin cambiar"><span class="tenue" style="font-size:13px">de 0 a 100</span></label>
        <p class="tenue g-nota" style="margin-top:6px">${ic('info', 's14')} La probabilidad de un WOW en cada nota. Vale para todos los bots de la sala.</p></div>
      <span id="boErr" style="color:var(--red);font-size:12.5px"></span>
    </div>
    <div class="modal-pie"><button type="button" class="btn" data-accion="cerrar-capa">Cancelar</button><button type="button" class="btn prim" id="boOk">Dejar ${ahora}</button></div></div>`);
  let cant = ahora;
  const p = $('#boP', pn), ok = $('#boOk', pn), err = t => { $('#boErr', pn).textContent = t || ''; };
  const pinta = () => { ok.textContent = cant === 0 ? 'Sacar los bots' : `Dejar ${cant} ${cant === 1 ? 'bot' : 'bots'}`; };
  pinta();
  $$('[data-bo]', pn).forEach(b => b.addEventListener('click', () => { cant = Number(b.dataset.bo); $$('[data-bo]', pn).forEach(y => y.setAttribute('aria-pressed', y === b)); err(''); pinta(); }));
  $$('[data-bp]', pn).forEach(b => b.addEventListener('click', () => { p.value = b.dataset.bp; $$('[data-bp]', pn).forEach(y => y.setAttribute('aria-pressed', y === b)); err(''); }));
  p.addEventListener('input', () => { $$('[data-bp]', pn).forEach(y => y.setAttribute('aria-pressed', y.dataset.bp === p.value)); err(''); });
  ok.addEventListener('click', async () => {
    const cuerpo = { sala: x.sala, cantidad: cant };
    if (p.value !== '') {
      const v = Number(p.value);
      if (!Number.isInteger(v) || v < 0 || v > 100) { p.focus(); return err('La precisión va de 0 a 100 (o vacía: sin cambiar).'); }
      cuerpo.precision = v;
    }
    ok.disabled = true;
    const r = await gPost(J, 'bots', cuerpo);
    if (!r.ok) { ok.disabled = false; return err((r.d && r.d.error) || `Error ${r.status}`); }
    cerrarCapa();
    const n = Number(r.d.bots != null ? r.d.bots : cant), prn = precisionTxt(r.d.precision);
    toast({ t: `«${nom}»: ${n === 0 ? 'sin bots' : `${n} ${n === 1 ? 'bot' : 'bots'}`}`, sub: (prn ? cap(prn) + '. ' : '') + (r.d.nota ? esc(r.d.nota) + ' ' : '') + 'Quedó en la auditoría.' });
    cargarTablero(J);
  });
}
/* el tablero se refresca solo cada 15 s mientras se ve (no con la pestaña escondida ni con un diálogo abierto) */
setInterval(() => {
  const J = S.jc;
  if (J && J.tab === 'resumen' && J.g && document.visibilityState === 'visible' && !capas.innerHTML && Date.now() - J.g.t >= 14000) cargarTablero(J, true);
  if (J && J.tab === 'resumen') pintarTableroCab(J);
}, 5000);
document.addEventListener('visibilitychange', () => { const J = S.jc; if (document.visibilityState === 'visible' && J && J.tab === 'resumen' && J.g && Date.now() - J.g.t > 15000) cargarTablero(J, true); });

/* ══════════════ AVISOS (a todos, a una sala, a una persona) ══════════════ */
function formAviso(J, a, id, nombre) {
  if (!puedeG(J, 'aviso')) return;
  if (esC(J)) return formAvisoC(J, a, id, nombre);
  const MAX = 120;
  const dest = a === 'todos' ? 'A todos los conectados' : a === 'sala' ? `A la sala «${esc(nombre)}»` : `A ${esc(nombre)}`;
  const pn = abrirCapa(`<div class="modal ancho" role="dialog" aria-modal="true" aria-labelledby="avTit">
    <div class="modal-cab"><span class="ic" style="background:rgba(81,216,229,.12);color:var(--cyan)">${ic('mega', 's20')}</span><div><h2 id="avTit">Mandar un aviso</h2><p>${dest}. Aparece en el chat del juego, firmado por SERVER.</p></div></div>
    <div class="modal-cuerpo" style="display:flex;flex-direction:column;gap:12px">
      <label class="g-area"><span class="lab">Texto</span><textarea class="area" id="avTxt" maxlength="${MAX}" rows="3" placeholder="Por ejemplo: en 10 minutos reiniciamos el servidor" autofocus></textarea></label>
      <div class="cuenta-txt"><span id="avErr" style="color:var(--red)"></span><span id="avN">0/${MAX}</span></div>
      <div class="previa"><div class="juego-msg"><small>Así se ve en el juego</small><span class="quien">SERVER:</span> <span id="avPrev" class="tenue">…</span></div></div>
      <p class="tenue g-nota">${ic('info', 's14')} El juego no dibuja tildes ni eñes: se cambian por la letra sin acento.</p>
    </div>
    <div class="modal-pie"><button type="button" class="btn" data-accion="cerrar-capa">Cancelar</button><button type="button" class="btn prim" id="avOk">${ic('send', 's16')}Mandar</button></div></div>`);
  const t = $('#avTxt', pn);
  const sinTilde = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[¡¿]/g, '');
  t.addEventListener('input', () => { $('#avN', pn).textContent = `${t.value.length}/${MAX}`; $('#avPrev', pn).textContent = sinTilde(t.value.trim()) || '…'; $('#avErr', pn).textContent = ''; });
  $('#avOk', pn).addEventListener('click', async () => {
    const texto = t.value.trim();
    if (!texto) { $('#avErr', pn).textContent = 'Escriba el aviso.'; t.focus(); return; }
    const b = $('#avOk', pn); b.disabled = true;
    const r = await gPost(J, 'aviso', a === 'todos' ? { texto, a } : { texto, a, id: Number(id) });
    b.disabled = false;
    if (!r.ok) { $('#avErr', pn).textContent = (r.d && r.d.error) || `Error ${r.status}`; return; }
    cerrarCapa();
    const n = Number(r.d.llego_a) || 0;
    toast({ t: n ? `Aviso enviado: le llegó a ${n} ${n === 1 ? 'persona' : 'personas'}` : 'Aviso enviado, pero no le llegó a nadie', sub: n ? 'Quedó en la auditoría.' : 'Nadie estaba conectado ahí.', tipo: n ? 'ok' : 'info' });
  });
}

/* el aviso de un juego del contrato: a todos o a uno ({texto, a: "todos"|"uno", id}) */
function formAvisoC(J, a, id, nombre) {
  const MAX = 200, jn = esc(juegoCat(J.jid).nombre);
  const dest = a === 'todos' ? `A todos los conectados en ${jn}` : `A ${esc(nombre)}`;
  const pn = abrirCapa(`<div class="modal ancho" role="dialog" aria-modal="true" aria-labelledby="avTit">
    <div class="modal-cab"><span class="ic" style="background:rgba(81,216,229,.12);color:var(--cyan)">${ic('mega', 's20')}</span><div><h2 id="avTit">Mandar un aviso</h2><p>${dest}. Le llega dentro del juego, como aviso del servidor.</p></div></div>
    <div class="modal-cuerpo" style="display:flex;flex-direction:column;gap:12px">
      <label class="g-area"><span class="lab">Texto</span><textarea class="area" id="avTxt" maxlength="${MAX}" rows="3" placeholder="Por ejemplo: en 10 minutos reiniciamos el servidor" autofocus></textarea></label>
      <div class="cuenta-txt"><span id="avErr" style="color:var(--red)"></span><span id="avN">0/${MAX}</span></div>
      ${a === 'todos' ? '' : `<p class="tenue g-nota">${ic('info', 's14')} Si no está conectado, no le llega.</p>`}
    </div>
    <div class="modal-pie"><button type="button" class="btn" data-accion="cerrar-capa">Cancelar</button><button type="button" class="btn prim" id="avOk">${ic('send', 's16')}Mandar</button></div></div>`);
  const t = $('#avTxt', pn);
  t.addEventListener('input', () => { $('#avN', pn).textContent = `${t.value.length}/${MAX}`; $('#avErr', pn).textContent = ''; });
  $('#avOk', pn).addEventListener('click', async () => {
    const texto = t.value.trim();
    if (!texto) { $('#avErr', pn).textContent = 'Escriba el aviso.'; t.focus(); return; }
    const b = $('#avOk', pn); b.disabled = true;
    const r = await gPost(J, 'aviso', a === 'todos' ? { texto, a: 'todos' } : { texto, a: 'uno', id });
    b.disabled = false;
    if (!r.ok) { $('#avErr', pn).textContent = (r.d && r.d.error) || `Error ${r.status}`; return; }
    cerrarCapa();
    const n = Number(r.d.llego_a) || 0;
    toast({ t: n ? `Aviso enviado: le llegó a ${n} ${n === 1 ? 'persona' : 'personas'}` : 'Aviso enviado, pero no le llegó a nadie', sub: n ? 'Quedó en la auditoría.' : 'Nadie estaba conectado ahí.', tipo: n ? 'ok' : 'info' });
  });
}

/* ══════════════ PERSONAS: buscar y agrupar por persona ══════════════ */
function edPersonas(J) {
  if (J.sel) return `<div id="gPers" role="tabpanel" aria-labelledby="jcTab-personas">${fichaHtml(J)}</div>`;
  const G = J.g;
  return `<div id="gPers" role="tabpanel" aria-labelledby="jcTab-personas">
    <section class="caja g-buscar">
      <div class="caja-cuerpo" style="padding-top:16px">
        <label class="campo g-busq">${ic('search', 's16')}<span class="sr">Buscar</span><input id="gBusq" value="${esc(G.q)}" placeholder="${esC(J) ? 'Apodo, id del juego o Eñeños-ID…' : G.mios.rol === 'admin' ? 'Apodo, Eñeños-ID o usuario…' : 'Apodo o Eñeños-ID…'}" autocomplete="off" spellcheck="false" autofocus></label>
        <p class="tenue g-nota">${ic('info', 's14')} Con el Eñeños-ID (el número) aparecen todos los personajes de esa persona juntos${puedeArch(J) ? ', y también los que están archivados' : ''}.</p>
      </div>
    </section>
    <div id="gRes" aria-live="polite">${resultadosHtml(J)}</div>
    <div id="gArch" aria-live="polite">${archivadosHtml(J)}</div></div>`;
}
function gruposPersona(filas) {
  const m = new Map();
  (filas || []).forEach(f => { const k = f.enenos_id != null ? 'e' + f.enenos_id : 'u' + f.uid; if (!m.has(k)) m.set(k, { eid: f.enenos_id, pjs: [] }); if (f.uid != null) m.get(k).pjs.push(f); });
  return [...m.values()];
}
function pjChip(J, f, on) {
  return `<a class="g-pj ${on ? 'on' : ''}" href="${urlPj(J, f.uid)}" ${on ? 'aria-current="page"' : ''}>${ava(f.nick || '?', 'redondo')}
    <span class="t"><b>${esc(f.nick || `#${f.uid}`)}${f.conectado ? '<span class="punto vivo" title="Conectado ahora"></span>' : ''}</b>
    <span>${esC(J) ? esc(f.resumen || '') || `id ${esc(f.uid)}` : `nivel ${Number(f.nivel) || 1} · ${miles(f.rcoin)} Rcoin`}</span></span>
    ${f.baneado ? `<span class="chip rojo">${ic('ban', 's14')}Baneado</span>` : ''}</a>`;
}
function resultadosHtml(J) {
  const G = J.g;
  if (G.buscando && !G.res) return `<div class="caja g-cargando"><span class="esq" style="height:56px"></span><span class="esq" style="height:56px"></span></div>`;
  if (!G.q.trim() || !G.res) return `<section class="caja">${vacio('Busque a un jugador', 'Escriba un apodo, o el Eñeños-ID para ver a la persona con todos sus personajes.')}</section>`;
  if (G.res.error) return `<section class="caja">${vacio('No se pudo buscar', G.res.error)}</section>`;
  const gs = gruposPersona(G.res.filas);
  if (!gs.length) return `<section class="caja">${vacio('Nadie coincide', `Ningún personaje coincide con «${esc(G.q.trim())}».`)}</section>`;
  const npj = gs.reduce((a, g) => a + g.pjs.length, 0);
  nombresPersonas(gs.map(g => g.eid).filter(e => e != null));
  return `<p class="tenue g-cuenta">${gs.length} ${gs.length === 1 ? 'persona' : 'personas'} · ${npj} ${npj === 1 ? 'personaje' : 'personajes'}</p>
    <div class="g-personas">${gs.map(g => `<article class="g-persona">
      <header>${g.eid != null ? `<span class="ava redondo g-ava-per" aria-hidden="true">${ic('user', 's16')}</span><div class="t"><small>Persona · Eñeños-ID ${esc(g.eid)}</small><b data-eid-nom="${esc(g.eid)}">${esc(S.nomPersona[g.eid] || `Eñeños #${g.eid}`)}</b></div>
        <span class="chip">${g.pjs.length} ${g.pjs.length === 1 ? 'personaje' : 'personajes'}</span><a class="btn chico fantasma g-ver" href="#/persona/${esc(g.eid)}">Ver la persona${ic('arrow', 's14')}</a>`
        : `<span class="ava redondo g-sin-eid" aria-hidden="true">${ic('user', 's14')}</span><div class="t"><small>Sin Eñeños-ID</small><b>Cuenta vieja, sin vincular</b></div>`}</header>
      <div class="g-pjs">${g.pjs.length ? g.pjs.map(f => pjChip(J, f)).join('') : '<p class="tenue g-nada">Todavía no tiene personaje en este juego.</p>'}</div></article>`).join('')}</div>`;
}
let gBusqReloj = null, gBusqN = 0;
/* el nombre de la persona (su Ñ2-ID) lo sabe el Coordinador, no el juego: se pide aparte y se completa al llegar */
S.nomPersona = {};
function nombresPersonas(eids) {
  eids.filter(e => !(e in S.nomPersona)).slice(0, 12).forEach(async e => {
    S.nomPersona[e] = null;
    const r = await api('persona/' + encodeURIComponent(e));
    if (!r.ok) return;
    S.nomPersona[e] = r.d.persona.nombre;
    $$(`[data-eid-nom="${Number(e)}"]`).forEach(b => { b.textContent = r.d.persona.nombre; });
  });
}
async function buscarPersonas(J, q) {
  const G = J.g; G.q = q;
  q = q.trim();
  cargarArchivados(J, /^\d+$/.test(q) ? q : '');            // ★ 11-dic (ranuras): sus archivados (sólo ADMIN)
  if (!q || (q.length < 2 && !/^\d+$/.test(q))) { G.res = null; const r = $('#gRes'); if (r) r.innerHTML = resultadosHtml(J); return; }
  const n = ++gBusqN; G.buscando = true;
  const r = await api(gRuta(J, (esC(J) ? 'buscar?q=' : 'usuarios?q=') + encodeURIComponent(q)));
  if (n !== gBusqN || S.jc !== J) return;
  G.buscando = false;
  /* ★ contrato: el personaje se llama `id` (número o texto); acá adentro, `uid` para todos */
  G.res = r.ok ? { filas: (r.d.filas || []).map(f => (esC(J) ? Object.assign({}, f, { uid: f.id }) : f)) } : { error: errTxt(r) };
  const c = $('#gRes'); if (c) c.innerHTML = resultadosHtml(J);
}

/* ══════════════ la FICHA de un personaje ══════════════ */
async function cargarFicha(J, uid, solo) {
  if (esC(J)) return cargarFichaC(J, uid);
  const G = J.g, k = String(uid);
  const pide = [solo === 'historia' ? null : api(gRuta(J, `usuario/${uid}`)), api(gRuta(J, `usuario/${uid}/historia?dias=${G.dias}`))];
  const [f, h] = await Promise.all(pide);
  if (S.jc !== J) return;
  const F = G.fichas[k] = G.fichas[k] || {};
  if (f) { F.f = f.ok ? f.d : null; F.err = f.ok ? null : errTxt(f); }
  F.h = h.ok ? h.d : null; F.herr = h.ok ? null : errTxt(h); F.dias = G.dias;
  if (F.f && F.f.enenos_id != null && !F.pjs) {
    const r = await api(gRuta(J, 'usuarios?q=' + F.f.enenos_id));
    if (S.jc !== J) return;
    F.pjs = r.ok ? (r.d.filas || []).filter(x => x.enenos_id === F.f.enenos_id && x.uid != null) : [];
  }
  if (J.tab === 'personas' && String(J.sel) === k) { repintarFicha(J); pintarAccJ(); }
  if (!solo && !F.pc) cargarPcs(J, uid);                     // ★ 26-nov: sus PC (si su cuenta ve la seguridad)
}
function fichaHtml(J) {
  if (esC(J)) return fichaHtmlC(J);
  const G = J.g, F = G.fichas[String(J.sel)];
  const volver = `<a class="volver" href="#/j/${esc(J.jid)}/${J.env}/personas">${ic('left', 's14')}${G.q.trim() ? 'Volver a la búsqueda' : 'Personas'}</a>`;
  if (!F || (!F.f && !F.err)) return `${volver}<div class="caja g-cargando"><span class="esq" style="height:120px"></span><span class="esq" style="height:240px"></span><span class="tenue">Cargando la ficha…</span></div>`;
  if (!F.f) return `${volver}<section class="caja">${vacio('No se puede abrir esta ficha', F.err)}</section>`;
  const f = F.f, admin = G.mios.rol === 'admin', vivo = !!f.conectado;
  const pjs = F.pjs || [];
  if (f.enenos_id != null) nombresPersonas([f.enenos_id]);
  const conm = f.enenos_id != null ? `<nav class="conm g-conm" aria-label="Los personajes de esta persona">
      <a class="conm-persona" href="#/persona/${esc(f.enenos_id)}"><span class="ava redondo g-ava-per" aria-hidden="true">${ic('user', 's16')}</span><span><small>Persona · Eñeños-ID ${esc(f.enenos_id)}</small><b data-eid-nom="${esc(f.enenos_id)}">${esc(S.nomPersona[f.enenos_id] || `Eñeños #${f.enenos_id}`)}</b></span></a>
      <span class="conm-sep" aria-hidden="true"></span><span class="conm-lab">${pjs.length > 1 ? `Sus ${pjs.length} personajes:` : 'Su personaje:'}</span>
      ${(pjs.length ? pjs : [f]).map(x => `<a class="conm-pj ${Number(x.uid) === Number(f.uid) ? 'on' : ''}" href="${urlPj(J, x.uid)}" ${Number(x.uid) === Number(f.uid) ? 'aria-current="page"' : ''}><span class="p"></span>${esc(x.nick)}<small>nv ${Number(x.nivel) || 1}</small></a>`).join('')}</nav>`
    : `<p class="tenue g-nota g-sin-persona">${ic('info', 's14')} Este personaje no está vinculado a un Eñeños-ID: no se pueden mostrar otros personajes de la misma persona.</p>`;
  const chips = [vivo ? `<span class="chip verde"><span class="punto vivo"></span>Conectado</span>` : '<span class="chip">Desconectado</span>',
    f.baneado ? `<span class="chip rojo">${ic('ban', 's14')}Baneado</span>` : '', f.mute ? `<span class="chip oro">${ic('micoff', 's14')}Sin chat</span>` : '',
    f.rol ? `<span class="chip mayus">${esc(f.rol)}</span>` : ''].join('');
  const ids = [`personaje <b>#${Number(f.uid)}</b>`, f.enenos_id != null ? `Eñeños-ID <a href="#/persona/${esc(f.enenos_id)}">${esc(f.enenos_id)}</a>` : '',
    f.login ? `usuario <b>${esc(f.login)}</b>` : '', f.creado ? `creado <b>${fechaTxt(f.creado)}</b>` : '',
    vivo ? `ahora ${dondeTxt(Object.assign({ estado: '' }, f.conectado))}` : ''].filter(Boolean).map(x => `<span>${x}</span>`).join('');
  const base = [
    gBtn(J, 'aviso', { acc: 'g-aviso-uno', icono: 'mega', txt: 'Aviso', off: vivo ? '' : 'No está conectado' }),
    gBtn(J, 'echar', { acc: 'g-echar', icono: 'logout', txt: 'Desconectar', off: vivo ? '' : 'No está conectado' }),
    f.mute ? gBtn(J, 'mute', { acc: 'g-desmute', icono: 'check', txt: 'Devolverle el chat' }) : gBtn(J, 'mute', { acc: 'g-mute', icono: 'micoff', txt: 'Sacarle el chat' }),
  ].join('');
  const banners = [
    f.ban ? `<div class="aviso-sancion" role="status">${ic('ban', 's20')}<span><b>Baneado</b> · ${f.ban.hasta ? `faltan <b>${fmtDur((f.ban.hasta - Date.now() / 1000) / 60)}</b>` : '<b>sin fecha de fin</b>'} · por ${esc(f.ban.por)}${f.ban.motivo ? ` · «${esc(f.ban.motivo)}»` : ''}</span></div>`
      : f.baneado ? `<div class="aviso-sancion" role="status">${ic('ban', 's20')}<span><b>Baneado</b> en este juego.</span></div>` : '',
    f.mute ? `<div class="aviso-sancion g-mute" role="status">${ic('micoff', 's20')}<span><b>Sin chat</b> · faltan <b>${esc(f.mute.falta)}</b> · por ${esc(f.mute.por)} · «${esc(f.mute.motivo)}»</span></div>` : ''].join('');
  return `${volver}${conm}
    <section class="ficha-cab"><div class="dentro">${ava(f.nick, 'g redondo')}
      <div style="min-width:0;flex:1"><div class="g-sup">PERSONAJE · ${esc(juegoCat(J.jid).nombre)}</div>
        <h1>${esc(f.nick || `#${f.uid}`)} ${chips}</h1><div class="ids">${ids}</div></div>
      <div class="accs">${base}</div></div></section>
    ${banners}
    <div class="ficha-grid">
      <div class="g-col-izq">
        <section class="caja">${progresoHtml(f, F)}${statsHtml(f)}</section>
        <section class="caja" aria-labelledby="gTAct">${actividadHtml(J, F)}</section>
      </div>
      <div class="g-col-der">
        ${herramientasHtml(J, f)}
        ${pcHtml(J, F)}
        ${inventarioHtml(J, f)}
        ${admin && (f.ips || f.misma_ip) ? conexionesHtml(J, f) : ''}
        ${equipoHtml(f)}
      </div>
    </div>`;
}
/* ══════════════ la FICHA de un personaje, en un juego del contrato ══════════════ */
async function cargarFichaC(J, uid) {
  const G = J.g, k = String(uid);
  const r = await api(gRuta(J, 'ficha/' + encodeURIComponent(k)));
  if (S.jc !== J) return;
  const F = G.fichas[k] = G.fichas[k] || {};
  F.f = r.ok ? Object.assign({}, r.d, { uid: r.d.id != null ? r.d.id : k }) : null; F.err = r.ok ? null : errTxt(r); F.dias = G.dias;
  if (F.f && !F.pjs) {
    if (Array.isArray(F.f.personajes) && F.f.personajes.length) F.pjs = F.f.personajes.map(x => ({ uid: x.id, nick: x.nick }));
    else if (F.f.enenos_id != null) {
      const b = await api(gRuta(J, 'buscar?q=' + encodeURIComponent(F.f.enenos_id)));
      if (S.jc !== J) return;
      F.pjs = b.ok ? (b.d.filas || []).filter(x => x.enenos_id === F.f.enenos_id && x.id != null).map(x => Object.assign({}, x, { uid: x.id })) : [];
    }
  }
  if (J.tab === 'personas' && String(J.sel) === k) { repintarFicha(J); pintarAccJ(); }
}
function fichaHtmlC(J) {
  const G = J.g, F = G.fichas[String(J.sel)];
  const volver = `<a class="volver" href="#/j/${esc(J.jid)}/${J.env}/personas">${ic('left', 's14')}${G.q.trim() ? 'Volver a la búsqueda' : 'Personas'}</a>`;
  if (!F || (!F.f && !F.err)) return `${volver}<div class="caja g-cargando"><span class="esq" style="height:120px"></span><span class="esq" style="height:240px"></span><span class="tenue">Cargando la ficha…</span></div>`;
  if (!F.f) return `${volver}<section class="caja">${vacio('No se puede abrir esta ficha', F.err)}</section>`;
  const f = F.f, vivo = !!f.conectado, pjs = F.pjs || [], jn = juegoCat(J.jid).nombre;
  if (f.enenos_id != null) nombresPersonas([f.enenos_id]);
  const igual = x => String(x.uid) === String(f.uid);
  const lista = pjs.length ? pjs : [f];
  const conm = `<nav class="conm g-conm" aria-label="Los personajes de esta persona">
      ${f.enenos_id != null ? `<a class="conm-persona" href="#/persona/${esc(f.enenos_id)}"><span class="ava redondo g-ava-per" aria-hidden="true">${ic('user', 's16')}</span><span><small>Persona · Eñeños-ID ${esc(f.enenos_id)}</small><b data-eid-nom="${esc(f.enenos_id)}">${esc(S.nomPersona[f.enenos_id] || `Eñeños #${f.enenos_id}`)}</b></span></a>
      <span class="conm-sep" aria-hidden="true"></span>` : ''}<span class="conm-lab">${lista.length > 1 ? `Sus ${lista.length} personajes:` : 'Su personaje:'}</span>
      ${lista.map(x => `<a class="conm-pj ${igual(x) ? 'on' : ''}" href="${urlPj(J, x.uid)}" ${igual(x) ? 'aria-current="page"' : ''}><span class="p"></span>${esc(x.nick || x.uid)}</a>`).join('')}</nav>
    ${f.enenos_id == null ? `<p class="tenue g-nota g-sin-persona">${ic('info', 's14')} Este personaje no está vinculado a un Eñeños-ID: ${jn} no sabe de qué persona es.</p>` : ''}`;
  const chips = [vivo ? '<span class="chip verde"><span class="punto vivo"></span>Conectado</span>' : '<span class="chip">Desconectado</span>',
    f.baneado ? `<span class="chip rojo">${ic('ban', 's14')}Baneado</span>` : ''].join('');
  const ids = [`id en el juego <b>${esc(f.uid)}</b>`, f.enenos_id != null ? `Eñeños-ID <a href="#/persona/${esc(f.enenos_id)}">${esc(f.enenos_id)}</a>` : ''].filter(Boolean).map(x => `<span>${x}</span>`).join('');
  const accs = [capC(J, 'aviso') ? gBtn(J, 'aviso', { acc: 'g-aviso-uno', icono: 'mega', txt: 'Aviso', off: vivo ? '' : 'No está conectado' }) : '',
    capC(J, 'echar') ? gBtn(J, 'echar', { acc: 'g-echar', icono: 'logout', txt: 'Desconectar', off: vivo ? '' : 'No está conectado' }) : ''].join('');
  const campos = Array.isArray(f.campos) ? f.campos : [];
  return `${volver}${conm}
    <section class="ficha-cab"><div class="dentro">${ava(f.nick || '?', 'g redondo')}
      <div style="min-width:0;flex:1"><div class="g-sup">PERSONAJE · ${esc(jn)}</div>
        <h1>${esc(f.nick || f.uid)} ${chips}</h1><div class="ids">${ids}</div></div>
      ${accs ? `<div class="accs">${accs}</div>` : ''}</div></section>
    ${f.baneado ? `<div class="aviso-sancion" role="status">${ic('ban', 's20')}<span><b>Baneado</b> en ${esc(jn)}.</span></div>` : ''}
    <div class="ficha-grid g-ficha-c">
      <div class="g-col-izq">
        <section class="caja g-o1" aria-labelledby="gTDat"><div class="caja-cab"><h3 id="gTDat">${ic('user', 's16')}Sus datos</h3><span class="sub">lo que cuenta ${esc(jn)}</span></div>
          ${campos.length ? `<dl class="g-campos">${campos.map(c => `<div><dt>${esc(c.nombre)}</dt><dd>${valorTxt(c.valor)}</dd></div>`).join('')}</dl>` : `<p class="caja-cuerpo tenue g-nada">${esc(jn)} no mandó datos de este personaje.</p>`}</section>
        ${movimientosHtml(f)}
      </div>
      <div class="g-col-der">${monedasHtml(J, f)}${cambiosHtmlC(J, f)}${ropaHtmlC(J, f)}</div>
    </div>`;
}
/* ══════════════ ★ 11-dic · la ficha de Love Ritmo (contrato1): cambiar nivel, apodo y cuerpo, borrar (ADMIN) y la ROPA.
   Cada cosa aparece sólo si el juego la declara en `capacidades.acciones`; GunBound y EDA se ven igual que antes. ══════ */
const idC = f => (f.id != null ? f.id : f.uid);
const notaC = r => (r && r.ok && r.d && r.d.nota ? esc(r.d.nota) : '');
const campoC = (f, re) => ((Array.isArray(f.campos) ? f.campos : []).find(c => re.test(String(c.nombre || ''))) || {}).valor;
const PARTES_C = [['Head', 'Cabeza'], ['Face', 'Cara'], ['Tunic', 'Arriba'], ['Pants', 'Abajo'], ['Shoes', 'Zapatos'], ['Fullset', 'Conjunto entero'], ['Accesorio', 'Accesorio']];
const UNA_POR_PARTE = ['head', 'face', 'tunic', 'pants', 'shoes', 'fullset'];
const parteTxt = p => (PARTES_C.find(([k]) => k.toLowerCase() === String(p || '').toLowerCase()) || [null, p ? String(p) : 'Otra'])[1];
const generoTxt = g => ({ m: 'hombre', h: 'hombre', f: 'mujer', 0: 'hombre', 1: 'mujer' }[String(g == null ? '' : g).toLowerCase()] || (g == null || g === '' ? '' : String(g)));
function venceC(v) {
  if (!v) return 'permanente';
  const t = typeof v === 'number' || /^\d{9,11}$/.test(String(v)) ? Number(v) : Date.parse(v) / 1000;
  if (!Number.isFinite(t)) return `vence ${esc(v)}`;
  const falta = t - Date.now() / 1000;
  return falta <= 0 ? '<span style="color:var(--red)">vencida</span>' : `vence en ${fmtDur(falta / 60)}`;
}
function cambiosHtmlC(J, f) {
  const fila = (puede, acc, icono, txt, sub) => `<li>${puede
    ? `<button type="button" class="g-herr" data-accion="${acc}">${ic(icono, 's16')}<span><b>${txt}</b>${sub || ''}</span>${ic('right', 's14 tenue')}</button>`
    : `<span class="g-herr off" title="${ASIG_TIP}">${ic('lock', 's16')}<span><b>${txt}</b><small>${ASIG_TIP}</small></span></span>`}</li>`;
  const nv = campoC(f, /^nivel$/i), cu = f.apariencia && f.apariencia.cuerpo != null ? f.apariencia.cuerpo : campoC(f, /^cuerpo$/i);
  const filas = [
    capC(J, 'nivel') ? fila(puedeG(J, 'nivel'), 'g-nivel-c', 'star', 'Cambiar el nivel', nv != null ? `<small>Hoy: ${valorTxt(nv)}</small>` : '') : '',
    capC(J, 'apodo') ? fila(puedeG(J, 'apodo'), 'g-apodo-c', 'user', 'Cambiar el apodo', `<small>Hoy: ${esc(f.nick || '—')}</small>`) : '',
    capC(J, 'cuerpo') ? fila(puedeCuerpo(J), 'g-cuerpo-c', 'user', 'Cambiar el cuerpo', cu != null ? `<small>Hoy: ${valorTxt(cu)}</small>` : '') : '',
    /* borrar es SÓLO ADMIN (no se asigna): a un moderador ni se le muestra. ★ 11-dic (ranuras): el juego ahora ARCHIVA */
    capC(J, 'borrar') && tieneG(J, 'borrar') ? `<li><button type="button" class="g-herr g-herr-peligro" data-accion="g-borrar-c">${ic('box', 's16')}<span><b>Archivar el personaje (no se pierde nada)</b><small>Sólo ADMIN · libera su ranura y su nombre; se restaura desde «Archivados»</small></span>${ic('right', 's14 tenue')}</button></li>` : '',
  ].filter(Boolean);
  if (!filas.length) return '';
  return `<section class="caja g-o2" aria-labelledby="gTCam"><div class="caja-cab"><h3 id="gTCam">${ic('gift', 's16')}Cambiar</h3>${f.conectado ? '<span class="sub">lo ve al volver a entrar</span>' : ''}</div>
    <ul class="g-herrs">${filas.join('')}</ul></section>`;
}
function ropaHtmlC(J, f) {
  const inv = Array.isArray(f.inventario) ? f.inventario : null, dar = capC(J, 'item/dar'), quitar = capC(J, 'item/quitar');
  if (!inv && !dar && !quitar) return '';
  const G = J.g, todo = G.invTodo === f.uid;
  const partes = [...new Set((inv || []).map(x => String(x.parte || '')).filter(Boolean))];
  const filtro = partes.length > 1 && partes.includes(G.ropaParte) ? G.ropaParte : '';      // (el de otra ficha no tapa nada)
  const lista = (inv || []).filter(x => !filtro || String(x.parte || '') === filtro).sort((a, b) => Number(!!b.puesto) - Number(!!a.puesto));
  const ver = todo ? lista : lista.slice(0, 10), puestas = (inv || []).filter(x => x.puesto).length, pq = quitar && puedeG(J, 'item/quitar');
  const accs = [dar ? gBtn(J, 'item/dar', { acc: 'g-ropa-dar', icono: 'gift', txt: 'Dar ropa' }) : '',
    inv && inv.length && sabePoner(J) ? (puedePoner(J) ? `<button type="button" class="btn chico" data-accion="g-ropa-poner">${ic('shirt', 's14')}Elegir qué se pone</button>`
      : `<button type="button" class="btn chico g-sin" disabled title="${ASIG_TIP}">${ic('lock', 's14')}Elegir qué se pone<span class="sr"> (${ASIG_TIP.toLowerCase()})</span></button>`) : ''].join('');
  return `<section class="caja g-o2" aria-labelledby="gTRopa"><div class="caja-cab"><h3 id="gTRopa">${ic('shirt', 's16')}Ropa</h3><span class="sub">${inv ? `${inv.length} ${inv.length === 1 ? 'prenda' : 'prendas'} · ${puestas} ${puestas === 1 ? 'puesta' : 'puestas'}` : ''}</span></div>
    ${accs ? `<div class="caja-cuerpo g-ropa-accs">${accs}</div>` : ''}
    ${partes.length > 1 ? `<div class="caja-cuerpo chips g-ropa-filtro" role="group" aria-label="Filtrar por parte"><button type="button" class="chipb" data-accion="g-ropa-parte" data-k="" aria-pressed="${!filtro}">Todo</button>${partes.map(p => `<button type="button" class="chipb" data-accion="g-ropa-parte" data-k="${esc(p)}" aria-pressed="${filtro === p}">${esc(parteTxt(p))}</button>`).join('')}</div>` : ''}
    ${!inv ? `<p class="caja-cuerpo tenue g-nada">${esc(juegoCat(J.jid).nombre)} no mandó la ropa de este personaje.</p>`
      : ver.length ? `<ul class="lista g-inv">${ver.map(x => `<li><span class="ip svg chico" style="--c:${x.puesto ? '81,216,229' : '179,139,255'}">${ic('shirt')}</span>
        <div class="t"><b>${esc(x.nombre || `#${x.item_sn}`)}${x.puesto ? ' <span class="chip cian">Puesta</span>' : ''}</b><span>${esc(parteTxt(x.parte))} · #${esc(x.item_sn)} · ${venceC(x.vence)}</span></div>
        ${pq ? `<button type="button" class="btn icono chico fantasma" data-accion="g-ropa-quitar" data-uid="${esc(x.uid)}" aria-label="Quitar ${esc(x.nombre || x.item_sn)}" title="Quitar">${ic('x', 's14')}</button>` : ''}</li>`).join('')}</ul>
        ${lista.length > 10 ? `<div class="pie-tabla"><button type="button" class="btn chico fantasma" data-accion="g-inv-todo">${todo ? 'Ver menos' : `Ver las ${lista.length}`}</button><span></span></div>` : ''}`
      : `<p class="caja-cuerpo tenue g-nada">${inv.length ? 'Nada de esa parte.' : 'No tiene ropa.'}</p>`}
    ${quitar && !pq && inv && inv.length ? `<p class="caja-cuerpo tenue g-nota">${ic('lock', 's14')} Quitar ropa: lo asigna un ADMIN.</p>` : ''}</section>`;
}
function formNivelC(J, f) {
  if (!puedeG(J, 'nivel')) return;
  const nv = Number(campoC(f, /^nivel$/i)) || null, nick = esc(f.nick || f.uid);
  const pn = abrirCapa(`<div class="modal" role="dialog" aria-modal="true" aria-labelledby="nvTit">
    <div class="modal-cab"><span class="ic" style="background:rgba(227,187,103,.12);color:var(--gold)">${ic('star', 's20')}</span><div><h2 id="nvTit">Cambiar el nivel de ${nick}</h2><p>${nv ? `Hoy es nivel <b>${nv}</b>. ` : ''}La experiencia se acomoda al nivel nuevo.</p></div></div>
    <div class="modal-cuerpo" style="display:flex;flex-direction:column;gap:10px">
      <label class="campo" style="max-width:200px"><span class="sr">Nivel nuevo</span><input id="nvV" type="number" min="1" step="1" inputmode="numeric" value="${nv || ''}" autofocus><span class="tenue" style="font-size:13px">nivel</span></label>
      ${f.conectado ? `<p class="g-alerta">${ic('alert', 's14')} Está conectado: queda guardado al momento, pero el juego lo muestra al volver a entrar.</p>` : ''}
      <span id="nvErr" style="color:var(--red);font-size:12.5px"></span></div>
    <div class="modal-pie"><button type="button" class="btn" data-accion="cerrar-capa">Cancelar</button><button type="button" class="btn prim" id="nvOk">Cambiar</button></div></div>`);
  const v = $('#nvV', pn), ok = $('#nvOk', pn), err = t => { $('#nvErr', pn).textContent = t || ''; };
  v.addEventListener('input', () => err(''));
  v.addEventListener('keydown', e => { if (e.key === 'Enter') ok.click(); });
  ok.addEventListener('click', async () => {
    const n = Number(v.value);
    if (!v.value || !Number.isInteger(n) || n < 1) { v.focus(); return err('Escriba un nivel (un número desde 1).'); }
    if (n === nv) { v.focus(); return err('Ya tiene ese nivel.'); }
    ok.disabled = true;
    const r = await gPost(J, 'nivel', { id: idC(f), nivel: n });
    if (!r.ok) { ok.disabled = false; return err((r.d && r.d.error) || `Error ${r.status}`); }
    cerrarCapa();
    const a = r.d.antes || {}, d = r.d.despues || {};
    trasAccion(J, f.uid, r, `${nick}: nivel ${a.nivel != null ? miles(a.nivel) : nv || '?'} → ${miles(d.nivel != null ? d.nivel : n)}`, notaC(r));
  });
}
function formApodoC(J, f) {
  if (!puedeG(J, 'apodo')) return;
  const pn = abrirCapa(`<div class="modal" role="dialog" aria-modal="true" aria-labelledby="apTit">
    <div class="modal-cab"><span class="ic" style="background:rgba(81,216,229,.12);color:var(--cyan)">${ic('user', 's20')}</span><div><h2 id="apTit">Cambiar el apodo</h2><p>Hoy se llama <b>${esc(f.nick || f.uid)}</b>. Las reglas son las del juego: no puede usarlo otro.</p></div></div>
    <div class="modal-cuerpo"><label class="campo"><span class="sr">Apodo nuevo</span><input id="apV" maxlength="24" value="${esc(f.nick || '')}" autocomplete="off" spellcheck="false" autofocus></label>
      ${f.conectado ? `<p class="g-alerta" style="margin-top:10px">${ic('alert', 's14')} Está conectado: queda guardado al momento, pero el juego lo muestra al volver a entrar.</p>` : ''}
      <div id="apErr" style="color:var(--red);font-size:12.5px;margin-top:8px"></div></div>
    <div class="modal-pie"><button type="button" class="btn" data-accion="cerrar-capa">Cancelar</button><button type="button" class="btn prim" id="apOk">Cambiar</button></div></div>`);
  const v = $('#apV', pn), ok = $('#apOk', pn);
  v.addEventListener('keydown', e => { if (e.key === 'Enter') ok.click(); });
  ok.addEventListener('click', async () => {
    const apodo = v.value.trim();
    if (!apodo || apodo === f.nick) { $('#apErr', pn).textContent = 'Escriba un apodo distinto.'; return; }
    ok.disabled = true;
    const r = await gPost(J, 'apodo', { id: idC(f), apodo });
    if (!r.ok) { ok.disabled = false; $('#apErr', pn).textContent = (r.d && r.d.error) || `Error ${r.status}`; return; }
    cerrarCapa();
    trasAccion(J, f.uid, r, `Ahora se llama ${esc(typeof r.d.despues === 'string' ? r.d.despues : apodo)}`, notaC(r));
  });
}
function formCuerpoC(J, f) {
  if (!puedeCuerpo(J)) return;
  const cu = f.apariencia && f.apariencia.cuerpo != null ? f.apariencia.cuerpo : campoC(f, /^cuerpo$/i);
  const pn = abrirCapa(`<div class="modal" role="dialog" aria-modal="true" aria-labelledby="cuTit">
    <div class="modal-cab"><span class="ic" style="background:rgba(81,216,229,.12);color:var(--cyan)">${ic('user', 's20')}</span><div><h2 id="cuTit">Cambiar el cuerpo de ${esc(f.nick || f.uid)}</h2><p>${cu != null ? `Hoy: <b>${valorTxt(cu)}</b>. ` : ''}Escriba el cuerpo como lo llama el juego.</p></div></div>
    <div class="modal-cuerpo"><label class="campo" style="max-width:240px"><span class="sr">Cuerpo nuevo</span><input id="cuV" maxlength="40" autocomplete="off" spellcheck="false" autofocus></label>
      <div id="cuErr" style="color:var(--red);font-size:12.5px;margin-top:8px"></div></div>
    <div class="modal-pie"><button type="button" class="btn" data-accion="cerrar-capa">Cancelar</button><button type="button" class="btn prim" id="cuOk">Cambiar</button></div></div>`);
  const ok = $('#cuOk', pn);
  ok.addEventListener('click', async () => {
    const t = $('#cuV', pn).value.trim();
    if (!/^[A-Za-z0-9_.-]{1,40}$/.test(t)) { $('#cuErr', pn).textContent = 'Escriba el cuerpo (un número o un nombre sin espacios).'; return; }
    ok.disabled = true;
    const r = await gPost(J, 'cuerpo', { id: idC(f), forma: /^\d+$/.test(t) ? Number(t) : t });
    if (!r.ok) { ok.disabled = false; $('#cuErr', pn).textContent = (r.d && r.d.error) || `Error ${r.status}`; return; }
    cerrarCapa();
    trasAccion(J, f.uid, r, `Cuerpo de ${esc(f.nick || f.uid)} cambiado`, notaC(r));
  });
}
/* borrar: SÓLO ADMIN, y escribiendo el apodo actual (el juego lo vuelve a pedir: `confirmar`).
   ★ 11-dic (ranuras): del lado del juego ya no borra: ARCHIVA (libera la ranura y el nombre; nada se pierde) */
function formBorrarC(J, f) {
  if (!puedeG(J, 'borrar')) return;
  const nick = String(f.nick || '');
  const pn = abrirCapa(`<div class="modal" role="alertdialog" aria-modal="true" aria-labelledby="brTit">
    <div class="modal-cab"><span class="ic">${ic('box', 's20')}</span><div><h2 id="brTit">¿Archivar a ${esc(nick || f.uid)}?</h2><p>Sale de la lista de su dueño y libera su ranura y su nombre. <b>No se pierde nada</b>: su ropa, monedas y nivel quedan guardados, y un ADMIN lo restaura desde «Archivados» (en Personas, buscando el Eñeños-ID).</p></div></div>
    <div class="modal-cuerpo" style="display:flex;flex-direction:column;gap:8px">
      ${f.conectado ? `<p class="g-alerta">${ic('alert', 's14')} Está conectado: el juego no lo archiva hasta que salga (desconéctelo primero).</p>` : ''}
      <span class="lab">Para confirmar, escriba su apodo: <b>${esc(nick)}</b></span>
      <label class="campo"><span class="sr">Apodo</span><input id="brV" maxlength="40" autocomplete="off" spellcheck="false" autofocus></label>
      <span id="brErr" style="color:var(--red);font-size:12.5px"></span></div>
    <div class="modal-pie"><button type="button" class="btn" data-accion="cerrar-capa">Cancelar</button><button type="button" class="btn peligro lleno" id="brOk" disabled>Archivar el personaje</button></div></div>`);
  const v = $('#brV', pn), ok = $('#brOk', pn);
  v.addEventListener('input', () => { ok.disabled = !nick || v.value !== nick; $('#brErr', pn).textContent = ''; });
  ok.addEventListener('click', async () => {
    if (!nick || v.value !== nick) return;
    ok.disabled = true;
    const r = await gPost(J, 'borrar', { id: idC(f), confirmar: v.value });
    if (!r.ok) { ok.disabled = false; $('#brErr', pn).textContent = (r.d && r.d.error) || `Error ${r.status}`; return; }
    cerrarCapa();
    toast({ t: `${esc(nick)} fue archivado`, sub: `No se perdió nada: se restaura desde «Archivados». ${notaC(r) ? notaC(r) + ' ' : ''}Quedó en la auditoría.` });
    delete J.g.fichas[String(f.uid)]; J.g.res = null; J.g.arch = null;
    go(`#/j/${J.jid}/${J.env}/personas`);
  });
}
/* ══════════════ ★ 11-dic (ranuras) · los ARCHIVADOS de una persona (Personas, buscando su Eñeños-ID) y «Restaurar».
   SÓLO ADMIN (la acción «borrar»), y sólo si el juego declara «borrar». Rutas del juego: `GET archivados?enenos_id=`
   → {filas: [{id, nick, sexo, nivel, archivado, quien, motivo}]} · `POST restaurar {id, ranura}`. ══════════════ */
const puedeArch = J => esC(J) && puedeG(J, 'borrar');
const RANURAS_C = 2;                                   // (Love Ritmo: 2 por cuenta; el juego dice que no si está ocupada)
function archivadosHtml(J) {
  const A = J.g && J.g.arch;
  if (!puedeArch(J) || !A) return '';
  const jn = esc(juegoCat(J.jid).nombre);
  const cab = `<div class="caja-cab"><h3 id="gTArch">${ic('box', 's16')}Archivados</h3><span class="sub">Eñeños-ID ${esc(A.eid)} · sólo ADMIN</span></div>`;
  if (A.err) return `<section class="caja" aria-labelledby="gTArch">${cab}<p class="caja-cuerpo tenue g-nada">${A.err}</p></section>`;
  if (!A.filas) return `<section class="caja" aria-labelledby="gTArch">${cab}<p class="caja-cuerpo tenue g-nada">Cargando los archivados…</p></section>`;
  if (!A.filas.length) return `<section class="caja" aria-labelledby="gTArch">${cab}<p class="caja-cuerpo tenue g-nada">Esta persona no tiene personajes archivados en ${jn}.</p></section>`;
  return `<section class="caja" aria-labelledby="gTArch">${cab}
    <ul class="lista g-arch">${A.filas.map(x => `<li><span class="ip svg chico" style="--c:179,139,255">${ic('box')}</span>
      <div class="t"><b>${esc(x.nick || `#${x.id}`)}</b><span>${[`id ${esc(x.id)}`, generoTxt(x.sexo) ? esc(generoTxt(x.sexo)) : '', x.nivel != null ? `nivel ${valorTxt(x.nivel)}` : '',
        x.archivado ? `archivado ${cuandoTxt(x.archivado)}` : '', x.quien ? `por ${esc(x.quien)}` : '', x.motivo ? `«${esc(x.motivo)}»` : ''].filter(Boolean).join(' · ')}</span></div>
      <button type="button" class="btn chico" data-accion="g-restaurar" data-id="${esc(x.id)}">${ic('history', 's14')}Restaurar</button></li>`).join('')}</ul></section>`;
}
function pintarArch(J) { const c = $('#gArch'); if (c) c.innerHTML = archivadosHtml(J); }
async function cargarArchivados(J, eid) {
  const G = J.g;
  if (!puedeArch(J) || !/^\d{1,12}$/.test(String(eid || ''))) { if (G.arch) { G.arch = null; pintarArch(J); } return; }
  const k = String(eid);
  G.arch = { eid: k, filas: null, err: null };
  pintarArch(J);
  const r = await api(gRuta(J, 'archivados?enenos_id=' + encodeURIComponent(k)));
  if (S.jc !== J || !G.arch || G.arch.eid !== k) return;
  const filas = r.ok && r.d && Array.isArray(r.d.filas) ? r.d.filas.filter(x => x && x.id != null) : null;
  G.arch.filas = filas;
  G.arch.err = filas ? null : r.ok ? `${esc(juegoCat(J.jid).nombre)} no mandó la lista.` : errTxt(r);
  pintarArch(J);
}
function formRestaurarC(J, id) {
  const A = J.g.arch;
  const x = A && (A.filas || []).find(y => String(y.id) === String(id));
  if (!puedeArch(J) || !x) return;
  let ranura = 0;
  const nick = esc(x.nick || `#${x.id}`);
  const pn = abrirCapa(`<div class="modal" role="dialog" aria-modal="true" aria-labelledby="rsTit">
    <div class="modal-cab"><span class="ic" style="background:rgba(81,216,229,.12);color:var(--cyan)">${ic('history', 's20')}</span><div><h2 id="rsTit">Restaurar a ${nick}</h2><p>Vuelve a la lista de su dueño (Eñeños-ID ${esc(A.eid)}) con todo lo que tenía. Elija en qué ranura: tiene que estar libre, y su nombre no lo tiene que estar usando otro.</p></div></div>
    <div class="modal-cuerpo" style="display:flex;flex-direction:column;gap:10px">
      <div class="chips" role="group" aria-label="Ranura">${Array.from({ length: RANURAS_C }, (_, i) => `<button type="button" class="chipb" data-rr="${i + 1}" aria-pressed="false">Ranura ${i + 1}</button>`).join('')}</div>
      <span id="rsErr" style="color:var(--red);font-size:12.5px"></span></div>
    <div class="modal-pie"><button type="button" class="btn" data-accion="cerrar-capa">Cancelar</button><button type="button" class="btn prim" id="rsOk" disabled>Restaurar</button></div></div>`);
  const ok = $('#rsOk', pn), err = t => { $('#rsErr', pn).textContent = t || ''; };
  $$('[data-rr]', pn).forEach(b => b.addEventListener('click', () => {
    ranura = Number(b.dataset.rr); ok.disabled = false; err('');
    $$('[data-rr]', pn).forEach(o => o.setAttribute('aria-pressed', o === b));
  }));
  ok.addEventListener('click', async () => {
    if (!ranura) return err('Elija la ranura.');
    ok.disabled = true;
    const r = await restaurarC(J, x.id, ranura);
    if (!r.ok) { ok.disabled = false; return err((r.d && r.d.error) || `Error ${r.status}`); }
    cerrarCapa();
  });
}
async function restaurarC(J, id, ranura) {
  if (!puedeArch(J)) return { ok: false, status: 403, d: { error: 'Sólo un ADMIN.' } };
  const r = await gPost(J, 'restaurar', { id, ranura });
  if (!r.ok) return r;
  const A = J.g.arch, x = A && (A.filas || []).find(y => String(y.id) === String(id));
  toast({ t: `${esc((x && x.nick) || `#${id}`)} fue restaurado`, sub: `En la ranura ${Number(ranura)}. ${notaC(r) ? notaC(r) + ' ' : ''}Quedó en la auditoría.` });
  J.g.res = null;
  if (A) cargarArchivados(J, A.eid);
  if (J.g.q) buscarPersonas(J, J.g.q);
  return r;
}
function formRopaDar(J, f) {
  if (!puedeG(J, 'item/dar')) return;
  let elegido = null, parte = '', reloj = null, nq = 0;
  const filas = {}, nick = esc(f.nick || f.uid);
  const pn = abrirCapa(`<div class="modal ancho" role="dialog" aria-modal="true" aria-labelledby="rdTit">
    <div class="modal-cab"><span class="ic" style="background:rgba(243,38,134,.12);color:var(--pink)">${ic('shirt', 's20')}</span><div><h2 id="rdTit">Darle ropa a ${nick}</h2><p>Del catálogo del juego. Elija una parte, busque por nombre o número, y por cuánto tiempo.</p></div></div>
    <div class="modal-cuerpo" style="display:flex;flex-direction:column;gap:14px">
      <div id="rdSel">
        <div class="chips" role="group" aria-label="Parte"><button type="button" class="chipb" data-rp="" aria-pressed="true">Todas</button>${PARTES_C.map(([k, t]) => `<button type="button" class="chipb" data-rp="${k}" aria-pressed="false">${t}</button>`).join('')}</div>
        <label class="campo" style="margin-top:10px">${ic('search', 's16')}<span class="sr">Buscar prenda</span><input id="rdQ" placeholder="Nombre o número de la prenda…" autocomplete="off" spellcheck="false" autofocus></label>
        <div class="jc-bus-res g-items" id="rdRes" role="listbox" aria-label="Prendas"><p class="tenue g-nada">Elija una parte o escriba para buscar.</p></div></div>
      <div id="rdCfg" hidden></div>
      <span id="rdErr" style="color:var(--red);font-size:12.5px"></span>
    </div>
    <div class="modal-pie"><button type="button" class="btn" data-accion="cerrar-capa">Cancelar</button><button type="button" class="btn prim" id="rdOk" disabled>Dar</button></div></div>`);
  const q = $('#rdQ', pn), res = $('#rdRes', pn), cfg = $('#rdCfg', pn), ok = $('#rdOk', pn), err = t => { $('#rdErr', pn).textContent = t || ''; };
  const desc = x => [parteTxt(x.parte), generoTxt(x.genero), x.cuerpo != null && x.cuerpo !== '' ? `cuerpo ${x.cuerpo}` : ''].filter(Boolean).map(esc).join(' · ');
  const buscar = () => {
    clearTimeout(reloj);
    reloj = setTimeout(async () => {
      const t = q.value.trim();
      if (!t && !parte) { res.innerHTML = '<p class="tenue g-nada">Elija una parte o escriba para buscar.</p>'; return; }
      const qs = new URLSearchParams();
      if (t) qs.set('q', t);
      if (parte) qs.set('parte', parte);
      qs.set('id', String(idC(f)));
      const n = ++nq, r = await api(gRuta(J, 'catalogo?' + qs.toString()));
      if (n !== nq || !res.isConnected) return;
      if (!r.ok) { res.innerHTML = `<p class="tenue g-nada">${errTxt(r)}</p>`; return; }
      const fs = (r.d.filas || []).filter(x => x && x.item_sn != null);
      fs.forEach(x => { filas[String(x.item_sn)] = x; });
      res.innerHTML = fs.length ? fs.slice(0, 60).map(x => `<button type="button" data-sn="${esc(x.item_sn)}"><span class="ip svg chico" style="--c:243,38,134">${ic('shirt')}</span><span>${esc(x.nombre || `#${x.item_sn}`)}</span><small>${desc(x)} · #${esc(x.item_sn)}</small></button>`).join('')
        : `<p class="tenue g-nada">Nada${t ? ` con «${esc(t)}»` : ''}${parte ? ` en ${esc(parteTxt(parte))}` : ''}.</p>`;
    }, 250);
  };
  q.addEventListener('input', buscar);
  $$('[data-rp]', pn).forEach(b => b.addEventListener('click', () => { parte = b.dataset.rp; $$('[data-rp]', pn).forEach(y => y.setAttribute('aria-pressed', y === b)); buscar(); q.focus(); }));
  res.addEventListener('click', e => {
    const b = e.target.closest('[data-sn]'); if (!b) return;
    elegido = filas[b.dataset.sn]; if (!elegido) return;
    $('#rdSel', pn).hidden = true; cfg.hidden = false; err('');
    cfg.innerHTML = `<div class="g-item-elegido"><span class="ip svg" style="--c:243,38,134">${ic('shirt')}</span><div><b>${esc(elegido.nombre || `#${elegido.item_sn}`)}</b><small>${desc(elegido)} · #${esc(elegido.item_sn)}</small></div><button type="button" class="btn chico fantasma" id="rdOtra">Elegir otra</button></div>
      <div><span class="lab">Por cuánto tiempo</span><div class="chips" role="group" aria-label="Duración">${[[0, 'Permanente'], [7, '7 días'], [30, '30 días'], [90, '90 días']].map(([d, t]) => `<button type="button" class="chipb" data-rd="${d}" aria-pressed="${d === 0}">${t}</button>`).join('')}</div>
        <label class="campo" style="margin-top:8px;max-width:220px"><span class="sr">Días</span><input id="rdD" type="number" min="0" max="3650" value="0" inputmode="numeric"><span class="tenue" style="font-size:13px">días (0 = permanente)</span></label></div>`;
    ok.disabled = false; ok.textContent = `Dar «${elegido.nombre || elegido.item_sn}»`;
    $('#rdOtra', pn).addEventListener('click', () => { elegido = null; cfg.hidden = true; $('#rdSel', pn).hidden = false; ok.disabled = true; ok.textContent = 'Dar'; q.focus(); });
    $$('[data-rd]', pn).forEach(x => x.addEventListener('click', () => { $('#rdD', pn).value = x.dataset.rd; $$('[data-rd]', pn).forEach(y => y.setAttribute('aria-pressed', y === x)); }));
    $('#rdD', pn).addEventListener('input', e2 => $$('[data-rd]', pn).forEach(y => y.setAttribute('aria-pressed', y.dataset.rd === e2.target.value)));
  });
  ok.addEventListener('click', async () => {
    if (!elegido) return;
    const dias = Number($('#rdD', pn).value || 0);
    if (!Number.isInteger(dias) || dias < 0 || dias > 3650) return err('Los días van de 0 (permanente) a 3650.');
    ok.disabled = true;
    const cuerpo = { id: idC(f), item_sn: Number(elegido.item_sn) };
    if (dias) cuerpo.dias = dias;
    const r = await gPost(J, 'item/dar', cuerpo);
    if (!r.ok) { ok.disabled = false; return err((r.d && r.d.error) || `Error ${r.status}`); }
    cerrarCapa();
    trasAccion(J, f.uid, r, `${nick} recibió «${esc(elegido.nombre || elegido.item_sn)}»`,
      [dias ? `Por ${dias} días.` : 'Permanente.', r.d.en_vivo ? 'Le llegó en vivo.' : '', notaC(r)].filter(Boolean).join(' '));
  });
}
function formRopaPoner(J, f) {
  if (!puedePoner(J)) return;
  const inv = (f.inventario || []).filter(x => x && x.uid != null), nick = esc(f.nick || f.uid);
  const orden = PARTES_C.map(([k]) => k.toLowerCase()), pos = x => { const i = orden.indexOf(String(x.parte || '').toLowerCase()); return i < 0 ? 99 : i; };
  const grupos = new Map();
  inv.slice().sort((a, b) => pos(a) - pos(b)).forEach(x => { const k = String(x.parte || ''); if (!grupos.has(k)) grupos.set(k, []); grupos.get(k).push(x); });
  const pn = abrirCapa(`<div class="modal ancho" role="dialog" aria-modal="true" aria-labelledby="rpTit">
    <div class="modal-cab"><span class="ic" style="background:rgba(81,216,229,.12);color:var(--cyan)">${ic('shirt', 's20')}</span><div><h2 id="rpTit">Qué se pone ${nick}</h2><p>Marque lo que lleva puesto: una prenda por parte. Lo que no marque queda guardado en su ropa.</p></div></div>
    <div class="modal-cuerpo g-ropa-poner" style="display:flex;flex-direction:column;gap:14px">
      ${[...grupos.entries()].map(([k, xs]) => `<div data-parte="${esc(k.toLowerCase())}"><span class="lab">${esc(parteTxt(k))}</span>
        <div class="g-perm-acc">${xs.map(x => `<label class="radio"><input type="checkbox" value="${esc(x.uid)}" ${x.puesto ? 'checked' : ''}><span><b>${esc(x.nombre || `#${x.item_sn}`)}</b><span>#${esc(x.item_sn)} · ${venceC(x.vence)}</span></span></label>`).join('')}</div></div>`).join('')}
      ${f.conectado ? `<p class="g-alerta">${ic('alert', 's14')} Está conectado: puede que lo vea recién al volver a entrar.</p>` : ''}
      <span id="rpErr" style="color:var(--red);font-size:12.5px"></span>
    </div>
    <div class="modal-pie"><button type="button" class="btn" data-accion="cerrar-capa">Cancelar</button><button type="button" class="btn prim" id="rpOk">Ponerle esto</button></div></div>`);
  pn.addEventListener('change', e => {
    const c = e.target; if (c.type !== 'checkbox' || !c.checked) return;
    const g = c.closest('[data-parte]');
    if (g && UNA_POR_PARTE.includes(g.dataset.parte)) $$('input[type="checkbox"]', g).forEach(o => { if (o !== c) o.checked = false; });
  });
  const ok = $('#rpOk', pn);
  ok.addEventListener('click', async () => {
    const marcados = $$('input[type="checkbox"]:checked', pn).map(c => c.value);
    const uids = inv.filter(x => marcados.includes(String(x.uid))).map(x => x.uid);
    ok.disabled = true;
    const r = await gPost(J, 'ropa/poner', { id: idC(f), uids });
    if (!r.ok) { ok.disabled = false; $('#rpErr', pn).textContent = (r.d && r.d.error) || `Error ${r.status}`; return; }
    cerrarCapa();
    trasAccion(J, f.uid, r, `${nick} ahora lleva ${uids.length} ${uids.length === 1 ? 'prenda' : 'prendas'}`, notaC(r));
  });
}
function quitarRopaC(J, f, uid) {
  const it = (f.inventario || []).find(x => String(x.uid) === String(uid)); if (!it || !puedeG(J, 'item/quitar')) return;
  confirmar({ titulo: `¿Quitarle «${esc(it.nombre || it.item_sn)}»?`, icono: 'x', ok: 'Quitar',
    txt: `Se le saca de su ropa${it.puesto ? ' (y de encima)' : ''}.${f.conectado ? ' Está conectado: puede que lo vea recién al volver a entrar.' : ''}`,
    alAceptar: async () => { const r = await gPost(J, 'item/quitar', { id: idC(f), uid: it.uid }); trasAccion(J, f.uid, r, `Se le quitó «${esc(it.nombre || it.item_sn)}»`, notaC(r)); } });
}
function movimientosHtml(f) {
  if (!Array.isArray(f.movimientos)) return '';
  const ms = f.movimientos.slice(0, 12);
  const icono = q => (/aviso/i.test(q) ? ['mega', 'cian'] : /desconect|echad/i.test(q) ? ['logout', ''] : /ban/i.test(q) ? ['ban', 'rojo'] : /[+−-]\s*\d/.test(q) ? ['coins', 'oro'] : ['history', 'cian']);
  return `<section class="caja g-o3" aria-labelledby="gTMov"><div class="caja-cab"><h3 id="gTMov">${ic('history', 's16')}Últimos cambios</h3><span class="sub">del más nuevo al más viejo</span></div>
    ${ms.length ? `<ul class="tl">${ms.map(m => { const [i, c] = icono(String(m.que || '')); return `<li><span class="ic ${c}">${ic(i, 's14')}</span><div class="txt">${esc(m.que || '')}${m.quien ? `<div class="meta"><span class="tenue">por ${esc(m.quien)}</span></div>` : ''}</div><span class="cuando">${m.cuando != null ? cuandoTxt(m.cuando) : ''}</span></li>`; }).join('')}</ul>`
      : '<p class="caja-cuerpo tenue g-nada">Sin cambios recientes.</p>'}</section>`;
}
/* las monedas: los nombres los da el juego (`capacidades.monedas`); un moderador ve cuánto le queda por dar de cada una */
function monedasHtml(J, f) {
  const M = J.g.mios, admin = M.rol === 'admin', cu = M.cupos || {}, tiene = f.monedas && typeof f.monedas === 'object' ? f.monedas : {};
  const ids = [...monedasC(J).map(m => String(m.id)), ...Object.keys(tiene).filter(k => !monedasC(J).some(m => String(m.id) === k))];
  const sabe = capC(J, 'moneda'), puede = puedeG(J, 'moneda');
  if (!ids.length) return '';
  const fila = id => {
    const c = cu['moneda:' + id];
    const sub = !sabe || admin ? '' : !puede ? '' : c && c.cupo ? `<small class="g-cupo">le quedan ${miles(c.queda)} de ${miles(c.cupo)} para dar</small>` : '<small class="g-cupo">sin cupo para dar</small>';
    const btn = !sabe ? '' : puede ? `<button type="button" class="btn chico" data-accion="g-moneda-c" data-k="${esc(id)}">Dar o quitar</button>`
      : `<span class="chip g-sin" title="${ASIG_TIP}">${ic('lock', 's14')}<span class="sr">${ASIG_TIP}</span></span>`;
    return `<li><span class="g-mon-ic" aria-hidden="true">${ic('coins', 's16')}</span><div class="t"><small>${esc(nomMoneda(J, id))}</small><b>${tiene[id] != null ? miles(tiene[id]) : '—'}</b>${sub}</div>${btn}</li>`;
  };
  return `<section class="caja g-o2" aria-labelledby="gTMon"><div class="caja-cab"><h3 id="gTMon">${ic('coins', 's16')}Monedas</h3>${sabe && admin ? '<span class="sub">sin cupo (ADMIN)</span>' : ''}</div>
    <ul class="g-monedas">${ids.map(fila).join('')}</ul>
    ${!sabe ? `<p class="caja-cuerpo tenue g-nota">${ic('info', 's14')} ${esc(juegoCat(J.jid).nombre)} todavía no permite cambiar monedas desde el Coordinador.</p>`
      : !puede ? `<p class="caja-cuerpo tenue g-nota">${ic('lock', 's14')} Dar o quitar monedas: lo asigna un ADMIN.</p>` : ''}</section>`;
}
function formMonedaC(J, f, mid) {
  if (!puedeG(J, 'moneda')) return;
  const nom = nomMoneda(J, mid), admin = J.g.mios.rol === 'admin';
  const cupo = admin ? null : ((J.g.mios.cupos || {})['moneda:' + mid] || null);
  const tiene = Number((f.monedas || {})[mid]) || 0, nick = esc(f.nick || f.uid);
  const darOk = admin || !!(cupo && cupo.queda > 0);
  const pn = abrirCapa(`<div class="modal ancho" role="dialog" aria-modal="true" aria-labelledby="moTit">
    <div class="modal-cab"><span class="ic" style="background:rgba(227,187,103,.12);color:var(--gold)">${ic('coins', 's20')}</span><div><h2 id="moTit">${esc(nom)} de ${nick}</h2><p>Hoy tiene <b>${miles(tiene)}</b>.</p></div></div>
    <div class="modal-cuerpo" style="display:flex;flex-direction:column;gap:14px">
      <div class="seg" role="group" aria-label="Qué hacer"><button type="button" data-mo="dar" aria-pressed="${darOk}">Dar</button><button type="button" data-mo="quitar" aria-pressed="${!darOk}">Quitar</button></div>
      <label class="campo" style="max-width:260px"><span class="sr">Cantidad</span><input id="moV" type="number" min="1" max="100000000" step="1" inputmode="numeric" placeholder="0" autofocus><span class="tenue" style="font-size:13px">${esc(nom)}</span></label>
      <div class="g-resumen" id="moRes" aria-live="polite"></div>
      ${admin ? `<p class="tenue g-nota">${ic('crown', 's14')} Como ADMIN, no tiene cupo.</p>`
        : cupo ? `<div class="g-cupo-mini"><div class="g-medidor" role="img" aria-label="Dio ${miles(cupo.dado)} de ${miles(cupo.cupo)}"><i style="width:${cupo.cupo ? Math.min(100, (100 * cupo.dado) / cupo.cupo).toFixed(1) : 0}%"></i></div>
            <p class="tenue g-nota">${ic('info', 's14')}<span>Su cupo de ${esc(nom)}: le quedan <b>${miles(cupo.queda)}</b> de ${miles(cupo.cupo)}. Quitar no gasta cupo. Más cupo: lo asigna un ADMIN.</span></p></div>`
        : `<p class="g-alerta">${ic('lock', 's14')}<span>No tiene cupo de ${esc(nom)} para dar: lo asigna un ADMIN. Quitar sí puede.</span></p>`}
      <span id="moErr" style="color:var(--red);font-size:12.5px"></span>
    </div>
    <div class="modal-pie"><button type="button" class="btn" data-accion="cerrar-capa">Cancelar</button><button type="button" class="btn prim" id="moOk" disabled>Confirmar</button></div></div>`);
  let modo = darOk ? 'dar' : 'quitar';
  const v = $('#moV', pn), ok = $('#moOk', pn), res = $('#moRes', pn), err = x => { $('#moErr', pn).textContent = x || ''; };
  const calc = () => {
    const n = Number(v.value);
    ok.textContent = 'Confirmar';
    if (!v.value || !Number.isInteger(n) || n < 1 || n > 100000000) { res.innerHTML = ''; ok.disabled = true; return null; }
    let no = '';
    if (modo === 'dar' && !admin && !cupo) no = `No tiene cupo de ${esc(nom)} para dar.`;
    else if (modo === 'dar' && cupo && n > cupo.queda) no = `Pasa su cupo: le quedan ${miles(cupo.queda)}.`;
    else if (modo === 'quitar' && n > tiene) no = `Tiene ${miles(tiene)}: no se le puede quitar más que eso.`;
    if (no) { res.innerHTML = `<span style="color:var(--red)">${no}</span>`; ok.disabled = true; return null; }
    const fin = modo === 'dar' ? tiene + n : tiene - n;
    res.innerHTML = `Tiene <b>${miles(tiene)}</b> → quedará en <b>${miles(fin)}</b> <span class="tenue">(${signo(fin - tiene)})</span>`;
    ok.disabled = false; ok.textContent = `${modo === 'dar' ? 'Dar' : 'Quitar'} ${miles(n)}`;
    return { n, fin };
  };
  $$('[data-mo]', pn).forEach(b => b.addEventListener('click', () => { modo = b.dataset.mo; $$('[data-mo]', pn).forEach(x => x.setAttribute('aria-pressed', x === b)); err(''); calc(); v.focus(); }));
  v.addEventListener('input', () => { err(''); calc(); });
  v.addEventListener('keydown', e => { if (e.key === 'Enter' && !ok.disabled) ok.click(); });
  ok.addEventListener('click', async () => {
    const c = calc(); if (!c) return;
    ok.disabled = true;
    const r = await gPost(J, 'moneda', { id: f.id != null ? f.id : f.uid, moneda: mid, cantidad: modo === 'dar' ? c.n : -c.n });
    if (!r.ok) { ok.disabled = false; return err((r.d && r.d.error) || `Error ${r.status}`); }
    cerrarCapa();
    trasAccion(J, f.uid, r, `${esc(nom)} de ${nick}: ${miles(r.d.antes != null ? r.d.antes : tiene)} → ${miles(r.d.despues != null ? r.d.despues : c.fin)}`);
  });
}
function ritmoExp(F) {
  const ds = ((F.h && F.h.dias) || []).filter(x => x.exp_ganada != null && !x.senal);
  if (!ds.length) return null;
  return ds.reduce((a, x) => a + Math.max(0, x.exp_ganada), 0) / ds.length;
}
function progresoHtml(f, F) {
  const tramo = Math.max(1, (f.exp_proximo || 0) - (f.exp_nivel || 0)), hecho = Math.max(0, (f.exp || 0) - (f.exp_nivel || 0));
  const pctN = Math.max(0, Math.min(100, (100 * hecho) / tramo)), falta = Math.max(0, (f.exp_proximo || 0) - (f.exp || 0));
  const ritmo = ritmoExp(F);
  const cuando = !f.exp_proximo || f.exp_proximo <= f.exp ? 'Está en el nivel más alto.' : ritmo > 0 ? `A su ritmo de las últimas semanas, sube en ${Math.ceil(falta / ritmo) <= 1 ? 'un día' : `unos ${Math.ceil(falta / ritmo)} días`}.` : 'Estos días no ganó EXP.';
  return `<div class="progreso g-prog"><div class="pg-n"><small>Nivel</small>${Number(f.nivel) || 1}</div>
    <div class="tx">Le faltan <b>${miles(falta)}</b> de EXP para el nivel ${(Number(f.nivel) || 1) + 1}. <span class="tenue">${cuando}</span></div>
    <div class="pg-barra" role="img" aria-label="${Math.round(pctN)} % del nivel"><i style="width:${pctN.toFixed(1)}%"></i></div></div>`;
}
function statsHtml(f) {
  const r = f.record, tot = r ? (r.ganadas || 0) + (r.perdidas || 0) + (r.empates || 0) : 0;
  const de10 = tot ? Math.round((10 * (r.ganadas || 0)) / tot) : 0;
  return `<div class="stats g-stats">
    <div><span>${ic('sparkle', 's14')}EXP</span><b>${miles(f.exp)}</b><small>en total</small></div>
    <div><span>${ic('coins', 's14')}Rcoin</span><b>${miles(f.rcoin)}</b><small>para gastar</small></div>
    <div><span>${ic('coins', 's14')}Monedas gorila</span><b>${miles(f.monedas_gorila)}</b><small>del cooperativo</small></div>
    <div><span>${ic('trophy', 's14')}Carreras</span><b>${tot ? miles(tot) : '—'}</b><small>${tot ? `gana ${de10} de cada 10` : 'sin récord'}</small></div>
    <div><span>${ic('box', 's14')}Inventario</span><b>${(f.inventario || []).length}</b><small>${(f.inventario || []).filter(x => x.puesto).length} puestos</small></div>
    <div><span>${ic('circles', 's14')}Círculo</span><b class="g-txt">${f.circulo ? (tieneCirc(S.jc) && f.circulo.id != null ? `<a href="${urlCirc(S.jc, f.circulo.id)}">${esc(f.circulo.nombre)}</a>` : esc(f.circulo.nombre)) : '—'}</b><small>${f.circulo ? (f.circulo.lider ? 'es el líder' : 'miembro') : 'no está en uno'}</small></div>
  </div>`;
}
function herramientasHtml(J, f) {
  const M = J.g.mios, cup = M.cupos;
  const quedaTxt = k => (cup && cup[k] ? `<small class="g-cupo">${cup[k].cupo ? `le quedan ${miles(cup[k].queda)} de ${miles(cup[k].cupo)}` : 'sin cupo asignado'}</small>` : '');
  const fila = (accion, acc, icono, txt, sub, datos = '') => `<li>${puedeG(J, accion)
    ? `<button type="button" class="g-herr" data-accion="${acc}" ${datos}>${ic(icono, 's16')}<span><b>${txt}</b>${sub || ''}</span>${ic('right', 's14 tenue')}</button>`
    : `<span class="g-herr off" title="${ASIG_TIP}">${ic('lock', 's16')}<span><b>${txt}</b><small>${ASIG_TIP}</small></span></span>`}</li>`;
  return `<section class="caja" aria-labelledby="gTHer"><div class="caja-cab"><h3 id="gTHer">${ic('gift', 's16')}Dar y cambiar</h3>${M.rol === 'admin' ? '<span class="sub">sin cupo (ADMIN)</span>' : ''}</div>
    <ul class="g-herrs">
      ${fila('rcoin', 'g-moneda', 'coins', 'Rcoin', quedaTxt('rcoin'), 'data-k="rcoin"')}
      ${fila('exp', 'g-moneda', 'sparkle', 'EXP', quedaTxt('exp'), 'data-k="exp"')}
      ${fila('item/dar', 'g-item-dar', 'gift', 'Dar un ítem')}
      ${fila('gorila', 'g-moneda', 'coins', 'Monedas gorila', '', 'data-k="gorila"')}
      ${fila('apodo', 'g-apodo', 'user', 'Cambiar el apodo')}
      ${fila('licencia', 'g-licencia', 'star', 'Cambiar la licencia', licActual(f) ? `<small>Actual: ${esc(licenciaTxt(licActual(f)))}</small>` : '')}
    </ul></section>`;
}
function venceItem(x) {
  if (!x.vence) return 'permanente';
  if (x.vencido) return '<span style="color:var(--red)">vencido</span>';
  return `vence en ${fmtDur((x.vence - Date.now() / 1000) / 60)}`;
}
function inventarioHtml(J, f) {
  const inv = f.inventario || [], G = J.g, todo = G.invTodo === f.uid;
  const ver = todo ? inv : inv.slice(0, 8);
  const quitar = puedeG(J, 'item/quitar');
  const pronto = inv.filter(x => x.vence && !x.vencido && x.vence - Date.now() / 1000 < 7 * 86400).length;
  return `<section class="caja" aria-labelledby="gTInv"><div class="caja-cab"><h3 id="gTInv">${ic('box', 's16')}Inventario</h3><span class="sub">${inv.length} ${inv.length === 1 ? 'ítem' : 'ítems'}${pronto ? ` · ${pronto} ${pronto === 1 ? 'vence' : 'vencen'} esta semana` : ''}</span></div>
    ${inv.length ? `<ul class="lista g-inv">${ver.map(x => `<li><span class="ip svg chico" style="--c:${hashStr(String(x.id)) % 2 ? '243,38,134' : '179,139,255'}">${ic(/wardrobe/.test(x.familia) ? 'shirt' : 'gift')}</span>
        <div class="t"><b>${esc(x.nombre)}${x.puesto ? ' <span class="chip cian">Puesto</span>' : ''}</b><span>#${Number(x.id)} · ${venceItem(x)}${x.cant ? ` · ${x.cant} ${x.cargas ? 'cargas' : 'unidades'}` : ''}</span></div>
        ${quitar ? `<button type="button" class="btn icono chico fantasma" data-accion="g-item-quitar" data-item="${Number(x.id)}" aria-label="Quitar ${esc(x.nombre)}" title="Quitar">${ic('x', 's14')}</button>` : ''}</li>`).join('')}</ul>
      ${inv.length > 8 ? `<div class="pie-tabla"><button type="button" class="btn chico fantasma" data-accion="g-inv-todo">${todo ? 'Ver menos' : `Ver los ${inv.length}`}</button><span></span></div>` : ''}`
      : '<p class="caja-cuerpo tenue g-nada">No tiene ítems.</p>'}</section>`;
}
function conexionesHtml(J, f) {
  const ips = (f.ips || []).filter(x => x.ip), otros = f.misma_ip || [];
  if (!ips.length && !otros.length) return '';
  return `<section class="caja" aria-labelledby="gTIp"><div class="caja-cab"><h3 id="gTIp">${ic('wifi', 's16')}Conexiones</h3></div>
    <div class="caja-cuerpo g-ips">${ips.length ? ips.slice(0, 5).map(x => `<div><b>${esc(x.pais || '—')}</b> ${esc(x.ip)} <span class="tenue">· ${x.veces} ${x.veces === 1 ? 'vez' : 'veces'} · última ${haceSeg(x.ultima)}</span></div>`).join('') : '<span class="tenue">Sin conexiones guardadas.</span>'}
      ${otros.length ? `<div class="g-misma"><span class="lab">Comparten su IP</span><div class="chips">${otros.map(o => `<a class="chip oro" href="${urlPj(J, o.uid)}">${ic('users', 's14')}${esc(o.nick)}</a>`).join('')}</div></div>` : ''}</div></section>`;
}
const AUD_TXT = { rcoin: 'Rcoin', exp: 'EXP', 'item/dar': 'le dio un ítem', 'item/quitar': 'le quitó un ítem', apodo: 'cambió el apodo', gorila: 'monedas gorila', 'gorila/canje': 'canjeó monedas gorila',
  echar: 'lo desconectó', mute: 'le sacó el chat', desmute: 'le devolvió el chat', ban: 'lo baneó', desban: 'lo desbaneó', licencia: 'cambió la licencia', clave: 'cambió la contraseña', aviso: 'le mandó un aviso' };
function audDet(a) {
  const d = a.detalle || {};
  if (a.accion === 'licencia' && d.antes != null && d.despues != null) return `${esc(licenciaTxt(d.antes))} → ${esc(licenciaTxt(d.despues))}`;
  if (d.antes != null && d.despues != null) return `${miles(d.antes)} → ${miles(d.despues)}`;
  if (d.horas) return `${d.horas} h${d.motivo ? ` · «${esc(d.motivo)}»` : ''}`;
  if (d.nombre) return esc(d.nombre);
  if (d.motivo) return `«${esc(d.motivo)}»`;
  return '';
}
function equipoHtml(f) {
  const as = (f.auditoria || []).slice(0, 8);
  return `<section class="caja" aria-labelledby="gTEq"><div class="caja-cab"><h3 id="gTEq">${ic('history', 's16')}Lo que hizo el equipo</h3></div>
    ${as.length ? `<ul class="tl">${as.map(a => `<li><span class="ic cian">${ic('shieldok', 's14')}</span><div class="txt"><b>${esc(a.actor)}</b> ${esc(AUD_TXT[a.accion] || a.accion)}${audDet(a) ? ` · <span class="tenue">${audDet(a)}</span>` : ''}</div><span class="cuando">${fechaEpoch(a.ts)}</span></li>`).join('')}</ul>`
      : '<p class="caja-cuerpo tenue g-nada">Nadie del equipo lo tocó.</p>'}</section>`;
}

/* ══════════════ la ACTIVIDAD: cada gráfico contesta UNA pregunta, con su respuesta arriba ══════════════
   Una serie por gráfico. «Lo normal» es una franja de fondo, no otra línea. Nada de jerga. Tocar una barra abre el día. */
function niceMax(v) {
  if (!(v > 0)) return 1;
  const p = Math.pow(10, Math.floor(Math.log10(v))), m = v / p;
  return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 2.5 ? 2.5 : m <= 5 ? 5 : 10) * p;
}
function ejeX(D) {
  const n = D.length, k = Math.ceil(n / 7);
  return `<div class="g-ejex" aria-hidden="true">${D.map((x, i) => `<span>${i === n - 1 ? 'hoy' : (n - 1 - i) % k === 0 ? new Date(x.f + 'T12:00:00').getDate() : ''}</span>`).join('')}</div>`;
}
/* columnas de UNA serie, desde la base. items: {f, v, cls, lo, hi, marca, tip}; max: el tope de la escala */
function columnas(D, items, max, fmt, etiqueta) {
  const pct = v => Math.max(0, Math.min(100, (100 * v) / max));
  return `<div class="g-graf" role="group" aria-label="${esc(etiqueta)}">
    <div class="g-ejey" aria-hidden="true"><span>${fmt(max)}</span><span>${fmt(max / 2)}</span><span>0</span></div>
    <div class="g-plot"><i class="g-grid" style="bottom:100%"></i><i class="g-grid" style="bottom:50%"></i>
      <div class="g-cols">${items.map(it => `<button type="button" class="g-col" data-accion="g-dia" data-f="${esc(it.f)}" data-tip="${esc(it.tip)}" aria-label="${esc(it.tip.replace(/\|/g, ', '))}">
        ${it.hi != null ? `<span class="g-franja" style="bottom:${pct(it.lo)}%;height:${Math.max(1.5, pct(it.hi) - pct(it.lo))}%"></span>` : ''}
        <span class="g-bar ${it.cls || ''} ${it.v ? '' : 'cero'}" style="height:${it.v ? Math.max(2, pct(it.v)) : 0}%">${it.etq ? `<em>${esc(it.etq)}</em>` : ''}</span>
        ${it.marca ? `<span class="g-marca ${it.marca}" style="bottom:calc(${Math.max(2, pct(it.v))}% + 6px)"></span>` : ''}</button>`).join('')}</div>
      <div class="g-tip" hidden></div></div>
    ${ejeX(D)}</div>`;
}
/* columnas con signo (Rcoin: lo que ganó arriba, lo que gastó abajo), un cero en el medio */
function columnasSigno(D, items, fmt, etiqueta) {
  const pos = Math.max(0, ...items.map(i => i.v)), neg = Math.max(0, ...items.map(i => -i.v));
  const top = niceMax(Math.max(pos, 1)), bot = neg ? niceMax(neg) : 0, tot = top + bot, cero = (100 * bot) / tot;
  return `<div class="g-graf" role="group" aria-label="${esc(etiqueta)}">
    <div class="g-ejey signo" aria-hidden="true" style="--cero:${cero}%"><span style="bottom:100%">${fmt(top)}</span><span style="bottom:${cero}%">0</span>${bot ? `<span style="bottom:0">−${fmt(bot)}</span>` : ''}</div>
    <div class="g-plot"><i class="g-grid" style="bottom:100%"></i><i class="g-grid g-cero" style="bottom:${cero}%"></i>
      <div class="g-cols">${items.map(it => { const h = (100 * Math.abs(it.v)) / tot;
        return `<button type="button" class="g-col" data-accion="g-dia" data-f="${esc(it.f)}" data-tip="${esc(it.tip)}" aria-label="${esc(it.tip.replace(/\|/g, ', '))}">
        ${it.v ? `<span class="g-bar ${it.v > 0 ? 'gana' : 'gasta'}" style="${it.v > 0 ? `bottom:${cero}%` : `top:${100 - cero}%`};height:${Math.max(2, h)}%"></span>` : ''}
        ${it.marca ? `<span class="g-marca equipo" style="bottom:calc(${it.v > 0 ? cero + Math.max(2, h) : cero}% + 6px)"></span>` : ''}</button>`; }).join('')}</div>
      <div class="g-tip" hidden></div></div>
    ${ejeX(D)}</div>`;
}
const CHIP_VER = { ok: ['verde', 'check', 'Normal'], mirar: ['oro', 'eye', 'Para mirar'], raro: ['rojo', 'alert', 'Raro'] };
function pregunta(titulo, ver, frase, graf, ley) {
  const [c, i, t] = CHIP_VER[ver.v] || ['', 'info', ver.t || ''];
  return `<article class="pregunta ver-${ver.v || 'info'}"><header><h4>${titulo}</h4><span class="chip ${ver.v ? c : 'cian'}">${ic(ver.v ? i : 'info', 's14')}${ver.v ? t : esc(ver.t)}</span></header>
    <p class="frase">${frase}</p><div class="graf">${graf}</div>${ley ? `<div class="leyenda-graf">${ley}</div>` : ''}</article>`;
}
function diasDe(F) {
  return ((F.h && F.h.dias) || []).map(x => ({ f: x.fecha, con: (x.seg_conectado || 0) / 60, jug: (x.seg_jugando || 0) / 60, car: x.carreras || 0,
    exp: x.exp_ganada, rc: x.rcoin_ganado, sen: x.senal, ed: x.ediciones || [], ref: x.ref || {} }));
}
function actividadHtml(J, F) {
  const G = J.g;
  const cab = `<div class="caja-cab"><h3 id="gTAct">${ic('activity', 's16')}Actividad</h3><span class="sub">cada gráfico contesta una pregunta</span>
    <div class="der"><div class="seg" role="group" aria-label="Período">${[[14, '2 semanas'], [28, '4 semanas']].map(([n, t]) => `<button type="button" data-accion="g-dias" data-n="${n}" aria-pressed="${G.dias === n}">${t}</button>`).join('')}</div></div></div>`;
  if (F.herr) return cab + `<div class="caja-cuerpo">${vacio('No se pudo leer la actividad', F.herr)}</div>`;
  if (!F.h || F.dias !== G.dias) return cab + `<div class="caja-cuerpo g-cargando"><span class="esq" style="height:200px"></span></div>`;
  const D = diasDe(F), n = D.length;
  if (!n) return cab + `<div class="caja-cuerpo">${vacio('Sin actividad guardada', 'El servidor todavía no guardó la actividad de este personaje.')}</div>`;
  /* 1 · ¿Cuánto juega? */
  const activos = D.filter(x => x.con > 0), totCon = D.reduce((a, x) => a + x.con, 0);
  const promedio = activos.length ? totCon / activos.length : 0;
  const v1 = { t: !activos.length ? 'No juega' : activos.length / n >= 0.7 ? 'Casi todos los días' : activos.length / n >= 0.3 ? 'Algunos días' : 'Pocos días' };
  const f1 = activos.length ? `Entró <b>${activos.length} de ${n} días</b>, unas <b>${horasTxt(promedio)}</b> cada día que jugó.` : `No entró al juego en estos ${n} días.`;
  const max1 = Math.max(60, ...D.map(x => x.con)) > 60 ? niceMax(Math.max(...D.map(x => x.con)) / 60) * 60 : 60;   // en horas redondas
  const g1 = columnas(D, D.map(x => ({ f: x.f, v: x.con, tip: `${diaCorto(x.f)}|${x.con ? horasTxt(x.con) + ' conectado' : 'no entró'}${x.car ? `|${x.car} carreras` : ''}` })), max1, m => (m >= 60 ? `${String(Math.round(m / 6) / 10).replace('.', ',')} h` : m ? `${Math.round(m)} min` : '0'), 'Minutos conectado por día');
  /* 2 · ¿Juega más o menos que antes? */
  const mitad = Math.floor(n / 2), ahora = D.slice(n - mitad).reduce((a, x) => a + x.con, 0), antes = D.slice(0, n - mitad).reduce((a, x) => a + x.con, 0);
  const sem = mitad === 7 ? ['estos 7 días', 'los 7 anteriores'] : [`estas ${Math.round(mitad / 7)} semanas`, `las ${Math.round(mitad / 7)} anteriores`];
  let v2, f2;
  if (!ahora && !antes) { v2 = { t: 'No juega' }; f2 = 'No jugó en ninguno de los dos períodos.'; }
  else if (!antes) { v2 = { t: 'Volvió' }; f2 = `<b>Volvió a jugar:</b> ${horasTxt(ahora)} en ${sem[0]}; en ${sem[1]}, nada.`; }
  else if (!ahora) { v2 = { t: 'Dejó de jugar' }; f2 = `<b>Dejó de jugar:</b> nada en ${sem[0]}; ${horasTxt(antes)} en ${sem[1]}.`; }
  else {
    const r = ahora / antes;
    v2 = { t: r > 1.2 ? 'Juega más' : r < 0.8 ? 'Juega menos' : 'Igual que antes' };
    f2 = `<b>${r > 1.2 ? 'Juega más' : r < 0.8 ? 'Juega menos' : 'Juega parecido'}:</b> ${horasTxt(ahora)} en ${sem[0]}, ${horasTxt(antes)} en ${sem[1]}.`;
  }
  const m2 = Math.max(ahora, antes, 1);
  const g2 = `<div class="g-comp" role="img" aria-label="${esc(`${cap(sem[0])}: ${horasTxt(ahora)}. ${cap(sem[1])}: ${horasTxt(antes)}.`)}">
    <div class="g-comp-f"><span>${cap(sem[0])}</span><div class="g-comp-b"><i class="ahora" style="width:${(100 * ahora / m2).toFixed(1)}%"></i></div><b>${horasTxt(ahora)}</b></div>
    <div class="g-comp-f"><span>${cap(sem[1])}</span><div class="g-comp-b"><i style="width:${(100 * antes / m2).toFixed(1)}%"></i></div><b>${horasTxt(antes)}</b></div></div>`;
  /* 3 · ¿Gana EXP normal? (la franja: lo que gana la mayoría jugando ese mismo tiempo) */
  const conExp = D.filter(x => x.exp != null), raros = D.filter(x => x.sen);
  const totExp = conExp.reduce((a, x) => a + Math.max(0, x.exp), 0);
  const banda = x => (x.jug > 0 && x.ref.exp_hora_mediana && x.ref.exp_hora_p90 ? [x.ref.exp_hora_mediana * x.jug / 60, x.ref.exp_hora_p90 * x.jug / 60] : null);
  const vals = conExp.map(x => Math.max(0, x.exp)).sort((a, b) => b - a);
  const tope = vals.length > 1 && vals[1] > 0 && vals[0] > 3 * vals[1] ? niceMax(vals[1] * 1.5) : niceMax(Math.max(1, vals[0] || 0, ...D.map(x => (banda(x) || [0, 0])[1])));
  const equipoExp = D.reduce((a, x) => a + x.ed.filter(e => e.accion === 'exp').reduce((b, e) => b + ((e.detalle || {}).despues - (e.detalle || {}).antes || 0), 0), 0);
  let v3, f3;
  if (raros.length) { v3 = { v: 'raro' }; f3 = raros.length === 1 ? `El <b>${diaCorto(raros[0].f)}</b> ${esc(raros[0].sen.replace(/^🚨\s*/, ''))}. Toque la barra roja para ver el día.` : `En <b>${raros.length} días</b> algo no cuadra (barras rojas). El último, ${diaCorto(raros[raros.length - 1].f)}: ${esc(raros[raros.length - 1].sen.replace(/^🚨\s*/, ''))}.`; }
  else if (!conExp.length) { v3 = { t: 'Sin datos' }; f3 = 'Todavía no hay fotos de la EXP de estos días.'; }
  else if (!totExp) { v3 = { t: 'No ganó' }; f3 = `No ganó EXP en estos ${n} días.`; }
  else { v3 = { v: 'ok' }; f3 = `Gana EXP como la mayoría de los que juegan ese tiempo: <b>${miles(totExp)}</b> en ${n} días.`; }
  if (equipoExp) f3 += ` <span class="tenue">El equipo le cambió ${signo(equipoExp)} de EXP en estos días.</span>`;
  const g3 = columnas(D, D.map(x => { const b = banda(x), corta = x.exp != null && x.exp > tope;
    return { f: x.f, v: x.exp == null ? 0 : Math.min(Math.max(0, x.exp), tope), lo: b && b[0], hi: b && b[1], cls: (x.sen ? 'raro' : '') + (corta ? ' corte' : ''), etq: corta ? compacto(x.exp) : '', marca: x.sen ? 'raro' : '',
      tip: `${diaCorto(x.f)}|${x.exp == null ? 'sin dato' : miles(x.exp) + ' de EXP'}${b ? `|lo normal: ${compacto(b[0])} a ${compacto(b[1])}` : ''}${x.sen ? '|' + x.sen.replace(/^🚨\s*/, '') : ''}` }; }), tope, compacto, 'EXP ganada por día');
  const l3 = `<span><i style="background:var(--g-serie)"></i>EXP que ganó</span><span><i class="g-ley-franja"></i>lo que gana la mayoría jugando ese tiempo</span>${raros.length ? '<span><i style="background:var(--red)"></i>algo no cuadra</span>' : ''}`;
  /* 4 · ¿Gana o gasta Rcoin? */
  const conRc = D.filter(x => x.rc != null);
  const gano = conRc.reduce((a, x) => a + Math.max(0, x.rc), 0), gasto = conRc.reduce((a, x) => a + Math.max(0, -x.rc), 0), neto = gano - gasto;
  const edRc = D.flatMap(x => x.ed.filter(e => e.accion === 'rcoin').map(e => ({ f: x.f, d: ((e.detalle || {}).despues || 0) - ((e.detalle || {}).antes || 0), por: e.por })));
  const equipoRc = edRc.reduce((a, e) => a + e.d, 0);
  let v4, f4;
  if (!conRc.length) { v4 = { t: 'Sin datos' }; f4 = 'Todavía no hay fotos del Rcoin de estos días.'; }
  else if (!gano && !gasto) { v4 = { t: 'Sin movimiento' }; f4 = `No ganó ni gastó Rcoin en estos ${n} días.`; }
  else {
    v4 = equipoRc > 0 && equipoRc > 0.5 * gano ? { v: 'mirar' } : { t: neto >= 0 ? 'Gana más' : 'Gasta más' };
    f4 = `${neto >= 0 ? '<b>Gana más de lo que gasta</b>' : '<b>Gasta más de lo que gana</b>'}: ${signo(neto)} en ${n} días (ganó ${miles(gano)} y gastó ${miles(gasto)}).`;
  }
  if (v4.v === 'mirar') f4 += ' La mayor parte del Rcoin que recibió se lo dio el equipo.';
  if (equipoRc) f4 += ` <span class="tenue">De eso, ${signo(equipoRc)} se lo dio el equipo (${edRc.map(e => `${diaCorto(e.f)}, ${esc(e.por)}`).join('; ')}).</span>`;
  const g4 = columnasSigno(D, D.map(x => ({ f: x.f, v: x.rc || 0, marca: x.ed.some(e => e.accion === 'rcoin'),
    tip: `${diaCorto(x.f)}|${x.rc == null ? 'sin dato' : x.rc > 0 ? `ganó ${miles(x.rc)} Rcoin` : x.rc < 0 ? `gastó ${miles(-x.rc)} Rcoin` : 'no movió Rcoin'}${x.ed.some(e => e.accion === 'rcoin') ? '|incluye un cambio del equipo' : ''}` })), compacto, 'Rcoin ganado o gastado por día');
  const l4 = `<span><i style="background:var(--g-serie)"></i>ganó</span><span><i style="background:var(--g-gasta)"></i>gastó</span>${edRc.length ? '<span><i class="g-ley-equipo"></i>el equipo le dio o le quitó</span>' : ''}`;
  const md = (F.h.mide_desde || {}).actividad;
  return cab + `<div class="caja-cuerpo">
    <div class="preguntas">
      ${pregunta('¿Cuánto juega?', v1, f1, g1, '')}
      ${pregunta('¿Juega más o menos que antes?', v2, f2, g2, '')}
      ${pregunta('¿Gana EXP normal?', v3, f3, g3, l3)}
      ${pregunta('¿Gana o gasta Rcoin?', v4, f4, g4, l4)}
    </div>
    <div class="g-pie-act"><button type="button" class="btn chico fantasma" data-accion="g-tabla" aria-expanded="${G.verTabla}">${ic(G.verTabla ? 'up' : 'down', 's14')}${G.verTabla ? 'Ocultar' : 'Ver'} los números día por día</button>
      ${md && D[0].f < md ? `<span class="tenue">El servidor mide desde el ${fechaNov(md)}: antes no hay datos.</span>` : '<span class="tenue">Toque una barra para ver ese día.</span>'}</div>
    ${G.verTabla ? tablaDias(D) : ''}</div>`;
}
function tablaDias(D) {
  return `<div class="g-tabla-caja"><table class="t compacta g-tabla"><thead><tr><th>Día</th><th class="der">Conectado</th><th class="der">Carreras</th><th class="der">EXP</th><th class="der">Rcoin</th><th>Nota</th></tr></thead>
    <tbody>${D.slice().reverse().map(x => `<tr class="click ${x.sen ? 'marca-raro' : ''}" tabindex="0" data-accion="g-dia" data-f="${esc(x.f)}"><td>${diaCorto(x.f)}</td><td class="der num">${x.con ? horasTxt(x.con) : '—'}</td><td class="der num">${x.car || '—'}</td>
      <td class="der num">${x.exp == null ? '—' : miles(x.exp)}</td><td class="der num">${x.rc == null ? '—' : signo(x.rc)}</td><td class="g-nota-celda">${x.sen ? esc(x.sen.replace(/^🚨\s*/, '')) : x.ed.length ? 'cambio del equipo' : ''}</td></tr>`).join('')}</tbody></table></div>`;
}
/* la etiqueta flotante de las barras (al pasar o al enfocar): las líneas van con textContent */
function mostrarTip(col) {
  const plot = col.closest('.g-plot'), tip = plot && $('.g-tip', plot); if (!tip) return;
  tip.textContent = '';
  String(col.dataset.tip || '').split('|').forEach((l, i) => { const e = document.createElement(i ? 'span' : 'b'); e.textContent = l; tip.appendChild(e); });
  tip.hidden = false;
  const pr = plot.getBoundingClientRect(), cr = col.getBoundingClientRect();
  const x = cr.left - pr.left + cr.width / 2, w = tip.offsetWidth;
  tip.style.left = Math.max(0, Math.min(pr.width - w, x - w / 2)) + 'px';
}
['mouseover', 'focusin'].forEach(ev => document.addEventListener(ev, e => { const c = e.target.closest && e.target.closest('.g-col'); if (c) mostrarTip(c); }));
['mouseout', 'focusout'].forEach(ev => document.addEventListener(ev, e => { const c = e.target.closest && e.target.closest('.g-col'); if (c && !(e.relatedTarget && c.contains(e.relatedTarget))) { const t = c.closest('.g-plot') && $('.g-tip', c.closest('.g-plot')); if (t) t.hidden = true; } }));

/* el DÍA: el desglose en un panel lateral, primero en frases */
async function abrirDia(J, fecha) {
  const uid = J.sel; if (!uid) return;
  const F = J.g.fichas[String(uid)], nick = F && F.f ? F.f.nick : '';
  const pn = abrirCapa(`<aside class="cajon" role="dialog" aria-modal="true" aria-labelledby="dTit"><div class="cajon-cab">${ava(nick || '?', 'm')}<div style="min-width:0"><h2 id="dTit">${cap(diaCorto(fecha))}</h2><p>${esc(nick)} · ${esc(juegoCat(J.jid).nombre)}</p></div>
    <button type="button" class="btn icono chico fantasma cerrar" data-accion="cerrar-capa" aria-label="Cerrar">${ic('x', 's16')}</button></div>
    <div class="cajon-cuerpo" id="dCuerpo"><span class="esq" style="height:90px"></span><span class="esq" style="height:180px"></span></div></aside>`);
  const r = await api(gRuta(J, `usuario/${uid}/dia?fecha=${encodeURIComponent(fecha)}`));
  const c = $('#dCuerpo', pn); if (!c) return;
  if (!r.ok) { c.innerHTML = vacio('No se pudo leer el día', errTxt(r)); return; }
  const d = r.d, fr = [];
  const dh = F && F.h ? (F.h.dias || []).find(x => x.fecha === fecha) : null;
  if (dh && dh.senal) fr.push(`<b style="color:var(--red)">Algo no cuadra:</b> ${esc(dh.senal.replace(/^🚨\s*/, ''))}.`);
  fr.push(d.seg_conectado ? `Estuvo conectado <b>${horasTxt(d.seg_conectado / 60)}</b>${d.seg_jugando ? `, y corrió <b>${horasTxt(d.seg_jugando / 60)}</b>` : ''}.` : 'No entró al juego.');
  if (d.carreras_n) fr.push(`Corrió <b>${d.carreras_n} ${d.carreras_n === 1 ? 'carrera' : 'carreras'}</b>.`);
  if (d.exp_ganada != null) fr.push(`Ganó <b>${miles(d.exp_ganada)}</b> de EXP${d.exp_fuera != null ? (d.exp_fuera > 0 ? `, y <b>${miles(d.exp_fuera)}</b> de eso vino de afuera de las carreras` : ', todo en carreras') : ''}.`);
  fr.push(d.ediciones && d.ediciones.length ? `El equipo lo tocó: ${d.ediciones.map(e => `${esc(e.por)} · ${esc(AUD_TXT[e.accion] || e.accion)}${audDet(e) ? ` (${audDet(e)})` : ''}`).join('; ')}.` : 'Nadie del equipo lo tocó.');
  const car = d.carreras || [], ses = d.sesiones || [];
  const hora = t => { const x = new Date(t * 1000); return `${dos(x.getHours())}:${dos(x.getMinutes())}`; };
  c.innerHTML = `<ul class="dia-frases">${fr.map(t => `<li>${ic('right', 's14')}<span>${t}</span></li>`).join('')}</ul>
    ${car.length ? `<div><span class="lab">Sus carreras</span><div class="g-tabla-caja"><table class="t compacta"><thead><tr><th>Hora</th><th>Sala</th><th class="der">Duró</th><th class="der">EXP</th></tr></thead>
      <tbody>${car.map(x => `<tr class="${x.rara ? 'marca-raro' : ''}"><td class="num">${hora(x.inicio)}</td><td>${esc(x.sala_nombre || '—')}${x.modo ? ` <span class="tenue">· ${esc(x.modo)}</span>` : ''}</td><td class="der num">${x.seg ? fmtDur(x.seg / 60) : '—'}</td><td class="der num">${x.exp == null ? '—' : miles(x.exp)}</td></tr>`).join('')}</tbody></table></div></div>`
      : d.desglosado === false ? '<p class="tenue g-nota">Ese día el servidor todavía no anotaba cada carrera.</p>' : ''}
    ${ses.length ? `<div><span class="lab">Cuándo entró</span><ul class="lista">${ses.map(s => `<li><div class="t"><b>${hora(s.inicio)} a ${s.fin ? hora(s.fin) : s.abierta ? 'ahora' : '—'}</b>${s.exp != null || s.ip ? `<span>${s.exp != null ? `${miles(s.exp)} de EXP` : ''}${s.ip ? `${s.exp != null ? ' · ' : ''}${s.pais ? `${esc(s.pais)} ` : ''}${esc(s.ip)}` : ''}</span>` : ''}</div></li>`).join('')}</ul></div>` : ''}`;
}

/* ══════════════ las ACCIONES sobre un personaje ══════════════ */
function fichaSel(J) { const F = J.g.fichas[String(J.sel)]; return F && F.f ? F.f : null; }
async function trasAccion(J, uid, r, titulo, sub) {
  if (!r.ok) { toast({ t: 'No se pudo', sub: errTxt(r), tipo: 'err', ms: 8000 }); return false; }
  toast({ t: titulo, sub: (sub ? sub + ' ' : '') + 'Quedó en la auditoría.' });
  const F = J.g.fichas[String(uid)]; if (F) F.pjs = null;       // se relee en el lugar: sin saltar arriba
  if (J.g.res) J.g.res = null;
  pintarAccJ();
  if (String(J.sel) === String(uid)) cargarFicha(J, uid);
  return true;
}
function accionFicha(J, a) {
  const f = fichaSel(J); if (!f) return;
  const uid = f.uid, nick = esc(f.nick);
  const k = a.dataset.accion;
  if (esC(J)) {                                            // ★ contrato: {id, motivo} · {id, moneda, cantidad}
    if (k === 'g-aviso-uno') return formAviso(J, 'uno', f.id != null ? f.id : uid, f.nick);
    if (k === 'g-echar' && puedeG(J, 'echar')) return confirmar({ titulo: `¿Desconectar a ${nick}?`, icono: 'logout', ok: 'Desconectar',
      txt: 'Lo desconecta del juego al instante. Puede volver a entrar cuando quiera.',
      extra: '<span class="lab">Motivo (opcional, para la auditoría)</span><label class="campo"><span class="sr">Motivo</span><input id="mdExtra" maxlength="200" autocomplete="off" placeholder="Por ejemplo: trabado en una partida"></label>',
      alAceptar: async m => trasAccion(J, uid, await gPost(J, 'echar', { id: f.id != null ? f.id : uid, motivo: m.trim() }), `${nick} fue desconectado`) });
    if (k === 'g-moneda-c') return formMonedaC(J, f, a.dataset.k);
    if (k === 'g-nivel-c') return formNivelC(J, f);                // ★ 11-dic: Love Ritmo
    if (k === 'g-apodo-c') return formApodoC(J, f);
    if (k === 'g-cuerpo-c') return formCuerpoC(J, f);
    if (k === 'g-borrar-c') return formBorrarC(J, f);
    if (k === 'g-ropa-dar') return formRopaDar(J, f);
    if (k === 'g-ropa-poner') return formRopaPoner(J, f);
    if (k === 'g-ropa-quitar') return quitarRopaC(J, f, a.dataset.uid);
    return;
  }
  if (k === 'g-aviso-uno') return formAviso(J, 'uid', uid, f.nick);
  if (k === 'g-echar') return confirmar({ titulo: `¿Desconectar a ${nick}?`, icono: 'logout', ok: 'Desconectar',
    txt: 'Lo desconecta del juego al instante. Puede volver a entrar cuando quiera.',
    extra: '<span class="lab">Motivo (opcional, para la auditoría)</span><label class="campo"><span class="sr">Motivo</span><input id="mdExtra" maxlength="200" autocomplete="off" placeholder="Por ejemplo: trabado en una sala"></label>',
    alAceptar: async m => trasAccion(J, uid, await gPost(J, `usuario/${uid}/echar`, { motivo: m.trim() }), `${nick} fue desconectado`) });
  if (k === 'g-desmute') return confirmar({ titulo: `¿Devolverle el chat a ${nick}?`, icono: 'check', peligro: false, ok: 'Devolver el chat',
    txt: `Hoy está sin chat (faltan ${esc(f.mute ? f.mute.falta : '')}). Vuelve a poder escribir al instante.`,
    alAceptar: async () => trasAccion(J, uid, await gPost(J, `usuario/${uid}/desmute`, {}), `${nick} ya puede usar el chat`) });
  if (k === 'g-mute') return formMute(J, f);
  if (k === 'g-moneda') return formMoneda(J, f, a.dataset.k);
  if (k === 'g-item-dar') return formItem(J, f);
  if (k === 'g-apodo') return formApodo(J, f);
  if (k === 'g-licencia' && puedeG(J, 'licencia')) return formLicencia(J, f);
  if (k === 'g-item-quitar') {
    const it = (f.inventario || []).find(x => Number(x.id) === Number(a.dataset.item)); if (!it) return;
    return confirmar({ titulo: `¿Quitarle «${esc(it.nombre)}»?`, icono: 'x', ok: 'Quitar',
      txt: `Se le saca del inventario${it.puesto ? ' (y se le quita de encima)' : ''}${it.cant ? `, con sus ${it.cant} ${it.cargas ? 'cargas' : 'unidades'}` : ''}.${f.conectado ? ' <b>Si está conectado, el juego lo desconecta</b> para guardar el cambio.' : ''}`,
      alAceptar: async () => trasAccion(J, uid, await gPost(J, `usuario/${uid}/item/quitar`, { item: it.id }), `Se le quitó «${esc(it.nombre)}»`) });
  }
}
function formMute(J, f) {
  const MAX = 60, HS = [[1, '1 hora'], [3, '3 horas'], [12, '12 horas'], [24, '1 día'], [72, '3 días'], [168, '1 semana']];
  const pn = abrirCapa(`<div class="modal ancho" role="dialog" aria-modal="true" aria-labelledby="muTit">
    <div class="modal-cab"><span class="ic">${ic('micoff', 's20')}</span><div><h2 id="muTit">Sacarle el chat a ${esc(f.nick)}</h2><p>Puede seguir jugando, pero no escribir. Cuando intenta, el juego le muestra el motivo y cuánto falta.</p></div></div>
    <div class="modal-cuerpo" style="display:flex;flex-direction:column;gap:16px">
      <div><span class="lab">Por cuánto tiempo</span><div class="chips" role="group" aria-label="Tiempo">${HS.map(([h, t]) => `<button type="button" class="chipb" data-mu="${h}" aria-pressed="${h === 24}">${t}</button>`).join('')}</div>
        <label class="campo" style="margin-top:8px;max-width:220px"><span class="sr">Horas</span><input id="muH" type="number" min="1" max="8760" step="1" value="24" inputmode="numeric"><span class="tenue" style="font-size:13px">horas</span></label></div>
      <div><span class="lab">Motivo (lo ve el jugador)</span><label class="campo"><span class="sr">Motivo</span><input id="muM" maxlength="${MAX}" autocomplete="off" placeholder="Por ejemplo: insultos en la sala"></label>
        <div class="cuenta-txt"><span id="muErr" style="color:var(--red)"></span><span id="muN">0/${MAX}</span></div></div>
    </div>
    <div class="modal-pie"><button type="button" class="btn" data-accion="cerrar-capa">Cancelar</button><button type="button" class="btn peligro lleno" id="muOk">Sacarle el chat</button></div></div>`);
  const h = $('#muH', pn), m = $('#muM', pn), err = t => { $('#muErr', pn).textContent = t || ''; };
  $$('[data-mu]', pn).forEach(b => b.addEventListener('click', () => { h.value = b.dataset.mu; $$('[data-mu]', pn).forEach(x => x.setAttribute('aria-pressed', x === b)); err(''); }));
  h.addEventListener('input', () => $$('[data-mu]', pn).forEach(x => x.setAttribute('aria-pressed', x.dataset.mu === h.value)));
  m.addEventListener('input', () => { $('#muN', pn).textContent = `${m.value.length}/${MAX}`; err(''); });
  $('#muOk', pn).addEventListener('click', async () => {
    const horas = Number(h.value);
    if (!Number.isInteger(horas) || horas < 1 || horas > 8760) return err('Las horas van de 1 a 8760 (un año).');
    if (!m.value.trim()) { m.focus(); return err('Escriba el motivo.'); }
    const b = $('#muOk', pn); b.disabled = true;
    const r = await gPost(J, `usuario/${f.uid}/mute`, { horas, motivo: m.value.trim() });
    b.disabled = false;
    if (!r.ok) return err((r.d && r.d.error) || `Error ${r.status}`);
    cerrarCapa();
    trasAccion(J, f.uid, r, `${esc(f.nick)} quedó sin chat por ${fmtDur(horas * 60)}`, r.d.detalle && r.d.detalle.en_vivo ? 'Se le avisó en el juego.' : '');
  });
}
const MONEDA = { rcoin: { n: 'Rcoin', campo: 'rcoin', ruta: 'rcoin', ic: 'coins' }, exp: { n: 'EXP', campo: 'exp', ruta: 'exp', ic: 'sparkle' }, gorila: { n: 'monedas gorila', campo: 'monedas_gorila', ruta: 'gorila', ic: 'coins', tope: 9999 } };
function formMoneda(J, f, k) {
  const M = MONEDA[k]; if (!M || !puedeG(J, k)) return;
  const admin = J.g.mios.rol === 'admin', cupo = k !== 'gorila' && J.g.mios.cupos ? J.g.mios.cupos[k] : null;
  const tiene = Number(f[M.campo]) || 0;
  const modos = [['dar', 'Dar'], ['quitar', 'Quitar']];
  if (admin || k === 'gorila') modos.push(['poner', 'Dejarlo en']);
  if (admin && k === 'exp') modos.push(['nivel', 'Llevarlo al nivel']);
  const pn = abrirCapa(`<div class="modal ancho" role="dialog" aria-modal="true" aria-labelledby="moTit">
    <div class="modal-cab"><span class="ic" style="background:rgba(227,187,103,.12);color:var(--gold)">${ic(M.ic, 's20')}</span><div><h2 id="moTit">${cap(M.n)} de ${esc(f.nick)}</h2><p>Hoy tiene <b>${miles(tiene)}</b>${k === 'exp' ? ` (nivel ${Number(f.nivel) || 1})` : ''}.</p></div></div>
    <div class="modal-cuerpo" style="display:flex;flex-direction:column;gap:14px">
      <div class="seg" role="group" aria-label="Qué hacer">${modos.map(([m, t], i) => `<button type="button" data-mo="${m}" aria-pressed="${!i}">${t}</button>`).join('')}</div>
      <label class="campo" style="max-width:260px"><span class="sr">Cantidad</span><input id="moV" type="number" min="1" step="1" inputmode="numeric" placeholder="0" autofocus><span class="tenue" id="moU" style="font-size:13px">${esc(M.n)}</span></label>
      <div class="g-resumen" id="moRes" aria-live="polite"></div>
      ${cupo ? `<p class="tenue g-nota">${ic('info', 's14')} Su cupo de ${M.n}: le quedan <b>${miles(cupo.queda)}</b> de ${miles(cupo.cupo)}. Quitar no gasta cupo. Más cupo: lo asigna un ADMIN.</p>` : ''}
      ${k === 'exp' && f.conectado ? `<p class="g-alerta">${ic('alert', 's14')} Está conectado: para guardar la EXP, el juego lo desconecta.</p>` : k === 'rcoin' || k === 'gorila' ? `<p class="tenue g-nota">${ic('check', 's14')} Le llega en vivo, sin desconectarlo.</p>` : ''}
      <span id="moErr" style="color:var(--red);font-size:12.5px"></span>
    </div>
    <div class="modal-pie"><button type="button" class="btn" data-accion="cerrar-capa">Cancelar</button><button type="button" class="btn prim" id="moOk" disabled>Confirmar</button></div></div>`);
  let modo = 'dar';
  const v = $('#moV', pn), ok = $('#moOk', pn), res = $('#moRes', pn), err = t => { $('#moErr', pn).textContent = t || ''; };
  const calc = () => {
    const n = Number(v.value);
    if (!v.value || !Number.isInteger(n) || n < (modo === 'poner' ? 0 : 1)) { res.innerHTML = ''; ok.disabled = true; ok.textContent = 'Confirmar'; return null; }
    let fin = modo === 'dar' ? tiene + n : modo === 'quitar' ? Math.max(0, tiene - n) : modo === 'poner' ? n : null;
    if (M.tope && fin != null) fin = Math.min(fin, M.tope);
    if (modo === 'dar' && cupo && n > cupo.queda) { res.innerHTML = `<span style="color:var(--red)">Pasa su cupo: le quedan ${miles(cupo.queda)}.</span>`; ok.disabled = true; return null; }
    res.innerHTML = fin == null ? `Va al comienzo del nivel <b>${n}</b>.` : `Tiene <b>${miles(tiene)}</b> → quedará en <b>${miles(fin)}</b> <span class="tenue">(${signo(fin - tiene)})</span>`;
    ok.disabled = false;
    ok.textContent = modo === 'dar' ? `Dar ${miles(n)}` : modo === 'quitar' ? `Quitar ${miles(n)}` : modo === 'poner' ? `Dejarlo en ${miles(n)}` : `Llevarlo al nivel ${n}`;
    return { n, fin };
  };
  $$('[data-mo]', pn).forEach(b => b.addEventListener('click', () => { modo = b.dataset.mo; $$('[data-mo]', pn).forEach(x => x.setAttribute('aria-pressed', x === b)); $('#moU', pn).textContent = modo === 'nivel' ? 'nivel' : M.n; err(''); calc(); v.focus(); }));
  v.addEventListener('input', () => { err(''); calc(); });
  ok.addEventListener('click', async () => {
    const c = calc(); if (!c) return;
    const cuerpo = modo === 'dar' ? { modo: 'sumar', valor: c.n } : modo === 'quitar' ? { modo: 'sumar', valor: -c.n } : { modo, valor: c.n };
    ok.disabled = true;
    const r = await gPost(J, `usuario/${f.uid}/${M.ruta}`, cuerpo);
    if (!r.ok) { ok.disabled = false; return err((r.d && r.d.error) || `Error ${r.status}`); }
    cerrarCapa();
    const det = r.d.detalle || {};
    trasAccion(J, f.uid, r, `${cap(M.n)} de ${esc(f.nick)}: ${miles(det.antes != null ? det.antes : tiene)} → ${miles(det.despues != null ? det.despues : c.fin)}`,
      r.d.echado ? 'Se lo desconectó para guardar.' : k === 'exp' ? '' : 'Le llega en vivo.');
  });
}
function formApodo(J, f) {
  const pn = abrirCapa(`<div class="modal" role="dialog" aria-modal="true" aria-labelledby="apTit">
    <div class="modal-cab"><span class="ic" style="background:rgba(81,216,229,.12);color:var(--cyan)">${ic('user', 's20')}</span><div><h2 id="apTit">Cambiar el apodo</h2><p>Hoy se llama <b>${esc(f.nick)}</b>. Mismas reglas que en el juego: sin espacios en los bordes y que no lo use otro.</p></div></div>
    <div class="modal-cuerpo"><label class="campo"><span class="sr">Apodo nuevo</span><input id="apV" maxlength="24" value="${esc(f.nick)}" autocomplete="off" spellcheck="false" autofocus></label>
      ${f.conectado ? `<p class="g-alerta" style="margin-top:10px">${ic('alert', 's14')} Está conectado: para cambiarlo, el juego lo desconecta.</p>` : ''}
      <div id="apErr" style="color:var(--red);font-size:12.5px;margin-top:8px"></div></div>
    <div class="modal-pie"><button type="button" class="btn" data-accion="cerrar-capa">Cancelar</button><button type="button" class="btn prim" id="apOk">Cambiar</button></div></div>`);
  $('#apOk', pn).addEventListener('click', async () => {
    const apodo = $('#apV', pn).value;
    if (!apodo.trim() || apodo === f.nick) { $('#apErr', pn).textContent = 'Escriba un apodo distinto.'; return; }
    const b = $('#apOk', pn); b.disabled = true;
    const r = await gPost(J, `usuario/${f.uid}/apodo`, { apodo });
    b.disabled = false;
    if (!r.ok) { $('#apErr', pn).textContent = (r.d && r.d.error) || `Error ${r.status}`; return; }
    cerrarCapa();
    trasAccion(J, f.uid, r, `Ahora se llama ${esc(apodo)}`, r.d.echado ? 'Se lo desconectó para guardar.' : '');
  });
}
const LICENCIAS = [['ninguna', 'Ninguna'], ['estrella', 'Estrella'], ['luna', 'Luna'], ['sol', 'Sol']];
// el server 2013 manda "" cuando no tiene ninguna (con licencia_mascara 0)
const licActual = f => f.licencia || (f.licencia_mascara != null ? 'ninguna' : '');
const licenciaTxt = v => (LICENCIAS.find(([k]) => k === String(v || '').toLowerCase()) || ['', String(v || 'Sin datos')])[1];
function formLicencia(J, f) {
  if (!puedeG(J, 'licencia')) return;
  f = Object.assign({}, f, { licencia: licActual(f) });
  const pn = abrirCapa(`<div class="modal" role="dialog" aria-modal="true" aria-labelledby="liTit">
    <div class="modal-cab"><span class="ic">${ic('star', 's20')}</span><div><h2 id="liTit">Cambiar la licencia</h2><p>${esc(f.nick)} · Actual: <b>${esc(licenciaTxt(f.licencia))}</b></p></div></div>
    <div class="modal-cuerpo"><label class="campo"><span>Licencia nueva</span><select id="liV" autofocus>${LICENCIAS.map(([v, t]) => `<option value="${v}"${v === f.licencia ? ' selected' : ''}>${t}</option>`).join('')}</select></label>
      <div id="liErr" style="color:var(--red);font-size:12.5px;margin-top:8px"></div></div>
    <div class="modal-pie"><button type="button" class="btn" data-accion="cerrar-capa">Cancelar</button><button type="button" class="btn prim" id="liOk">Continuar</button></div></div>`);
  $('#liOk', pn).addEventListener('click', () => {
    if (!puedeG(J, 'licencia')) return;
    const licencia = $('#liV', pn).value;
    if (!LICENCIAS.some(([v]) => v === licencia) || licencia === f.licencia) {
      $('#liErr', pn).textContent = 'Elija una licencia distinta.'; return;
    }
    confirmar({ titulo: `¿Cambiar la licencia de ${esc(f.nick)}?`, icono: 'star', peligro: false, ok: 'Cambiar la licencia',
      txt: `Antes: <b>${esc(licenciaTxt(f.licencia))}</b> · Ahora: <b>${esc(licenciaTxt(licencia))}</b>`,
      alAceptar: async () => {
        if (!puedeG(J, 'licencia')) return;
        const r = await gPost(J, `usuario/${f.uid}/licencia`, { licencia });
        trasAccion(J, f.uid, r, 'Licencia cambiada', r.ok ? `Antes: ${esc(licenciaTxt(r.d.antes))} · Ahora: ${esc(licenciaTxt(r.d.despues))}` : '');
      } });
  });
}
function formItem(J, f) {
  let elegido = null;
  const pn = abrirCapa(`<div class="modal ancho" role="dialog" aria-modal="true" aria-labelledby="itTit">
    <div class="modal-cab"><span class="ic" style="background:rgba(243,38,134,.12);color:var(--pink)">${ic('gift', 's20')}</span><div><h2 id="itTit">Darle un ítem a ${esc(f.nick)}</h2><p>Como una compra de la tienda: los packs se abren y lo de pareja le llega a la pareja. Le llega en vivo.</p></div></div>
    <div class="modal-cuerpo" style="display:flex;flex-direction:column;gap:14px">
      <div id="itSel"><label class="campo">${ic('search', 's16')}<span class="sr">Buscar ítem</span><input id="itQ" placeholder="Nombre o número del ítem…" autocomplete="off" spellcheck="false" autofocus></label>
        <div class="jc-bus-res g-items" id="itRes" role="listbox" aria-label="Ítems"><p class="tenue g-nada">Escriba para buscar en el catálogo.</p></div></div>
      <div id="itCfg" hidden></div>
      <span id="itErr" style="color:var(--red);font-size:12.5px"></span>
    </div>
    <div class="modal-pie"><button type="button" class="btn" data-accion="cerrar-capa">Cancelar</button><button type="button" class="btn prim" id="itOk" disabled>Dar</button></div></div>`);
  let reloj = null, nq = 0;
  const q = $('#itQ', pn), res = $('#itRes', pn), cfg = $('#itCfg', pn), ok = $('#itOk', pn), err = t => { $('#itErr', pn).textContent = t || ''; };
  const filas = {};
  q.addEventListener('input', () => {
    clearTimeout(reloj);
    reloj = setTimeout(async () => {
      const t = q.value.trim(); if (!t) { res.innerHTML = '<p class="tenue g-nada">Escriba para buscar en el catálogo.</p>'; return; }
      const n = ++nq, r = await api(gRuta(J, 'catalogo?q=' + encodeURIComponent(t)));
      if (n !== nq || !res.isConnected) return;
      if (!r.ok) { res.innerHTML = `<p class="tenue g-nada">${errTxt(r)}</p>`; return; }
      const fs = r.d.filas || [];
      fs.forEach(x => { filas[x.id] = x; });
      res.innerHTML = fs.length ? fs.slice(0, 40).map(x => `<button type="button" data-it="${Number(x.id)}"><span class="ip svg chico" style="--c:${hashStr(String(x.id)) % 2 ? '243,38,134' : '179,139,255'}">${ic(/wardrobe/.test(x.familia) ? 'shirt' : 'gift')}</span><span>${esc(x.nombre)}</span><small>#${Number(x.id)}</small></button>`).join('')
        : `<p class="tenue g-nada">Nada con «${esc(t)}».</p>`;
    }, 250);
  });
  res.addEventListener('click', e => {
    const b = e.target.closest('[data-it]'); if (!b) return;
    elegido = filas[b.dataset.it]; if (!elegido) return;
    $('#itSel', pn).hidden = true; cfg.hidden = false;
    cfg.innerHTML = `<div class="g-item-elegido"><span class="ip svg" style="--c:243,38,134">${ic(/wardrobe/.test(elegido.familia) ? 'shirt' : 'gift')}</span><div><b>${esc(elegido.nombre)}</b><small>#${Number(elegido.id)}</small></div><button type="button" class="btn chico fantasma" id="itOtro">Elegir otro</button></div>
      <div><span class="lab">Por cuánto tiempo</span><div class="chips" role="group" aria-label="Duración">${[[0, 'Permanente'], [7, '7 días'], [30, '30 días'], [90, '90 días']].map(([d, t]) => `<button type="button" class="chipb" data-di="${d}" aria-pressed="${d === 0}">${t}</button>`).join('')}</div>
        <label class="campo" style="margin-top:8px;max-width:200px"><span class="sr">Días</span><input id="itD" type="number" min="0" max="3650" value="0" inputmode="numeric"><span class="tenue" style="font-size:13px">días (0 = permanente)</span></label></div>
      ${elegido.cargas ? `<div><span class="lab">Cargas</span><label class="campo" style="max-width:160px"><span class="sr">Cargas</span><input id="itC" type="number" min="1" max="999" value="1" inputmode="numeric"></label></div>` : ''}`;
    ok.disabled = false; ok.textContent = `Dar «${elegido.nombre}»`;
    $('#itOtro', pn).addEventListener('click', () => { elegido = null; cfg.hidden = true; $('#itSel', pn).hidden = false; ok.disabled = true; ok.textContent = 'Dar'; q.focus(); });
    $$('[data-di]', pn).forEach(x => x.addEventListener('click', () => { $('#itD', pn).value = x.dataset.di; $$('[data-di]', pn).forEach(y => y.setAttribute('aria-pressed', y === x)); }));
    $('#itD', pn).focus();
  });
  ok.addEventListener('click', async () => {
    if (!elegido) return;
    const dias = Number($('#itD', pn).value), cant = elegido.cargas ? Number($('#itC', pn).value) : 1;
    if (!Number.isInteger(dias) || dias < 0 || dias > 3650) return err('Los días van de 0 (permanente) a 3650.');
    if (!Number.isInteger(cant) || cant < 1 || cant > 999) return err('Las cargas van de 1 a 999.');
    ok.disabled = true;
    const r = await gPost(J, `usuario/${f.uid}/item/dar`, { item: elegido.id, dias, cant });
    if (!r.ok) { ok.disabled = false; return err((r.d && r.d.error) || `Error ${r.status}`); }
    cerrarCapa();
    trasAccion(J, f.uid, r, `${esc(f.nick)} recibió «${esc(elegido.nombre)}»`, dias ? `Por ${dias} días.` : 'Permanente.');
  });
}

/* ══════════════ ★ 04-dic · «DAR UN ÍTEM» A TODOS — Eñeños: «quisiera que fuera un "dar un ítem" global» · «que la
   condición sea a los jugadores que han estado activos hasta 1 mes antes». Sólo ADMIN (`item/dar_todos`). El juego
   (`regalo_global.py`) lo hace en un hilo y contesta enseguida: acá se mira el avance cada 2 s. Uno a la vez; uno
   cortado (el server se reinició a la mitad) se REANUDA sin darle dos veces a nadie. ══ */
function formItemTodos(J) {
  let elegido = null, activos = 30, cuenta = null, nq = 0, reloj = null, sondeo = null, seguro = false;
  const pn = abrirCapa(`<div class="modal ancho" role="dialog" aria-modal="true" aria-labelledby="itTTit">
    <div class="modal-cab"><span class="ic" style="background:rgba(243,38,134,.12);color:var(--pink)">${ic('gift', 's20')}</span><div><h2 id="itTTit">Dar un ítem a todos</h2><p>A cada personaje activo, como «Dar un ítem»: al conectado le llega en vivo y al resto le queda en el inventario. No le llega a baneados ni a cuentas GM NPC.</p></div></div>
    <div class="modal-cuerpo" style="display:flex;flex-direction:column;gap:14px" id="itTCuerpo">
      <div id="itTEstado"></div>
      <div id="itTSel"><label class="campo">${ic('search', 's16')}<span class="sr">Buscar ítem</span><input id="itTQ" placeholder="Nombre o número del ítem…" autocomplete="off" spellcheck="false" autofocus></label>
        <div class="jc-bus-res g-items" id="itTRes" role="listbox" aria-label="Ítems"><p class="tenue g-nada">Escriba para buscar en el catálogo.</p></div></div>
      <div id="itTCfg" hidden></div>
      <div><span class="lab">A quién: los que entraron al juego en los últimos…</span>
        <div class="chips" role="group" aria-label="Activos">${[[7, '7 días'], [30, '1 mes'], [90, '3 meses'], [0, 'Todos']].map(([d, t]) => `<button type="button" class="chipb" data-act="${d}" aria-pressed="${d === 30}">${t}</button>`).join('')}</div>
        <p class="tenue" id="itTCuenta" style="margin-top:6px">Contando…</p></div>
      <span id="itTErr" style="color:var(--red);font-size:12.5px"></span>
    </div>
    <div class="modal-pie"><button type="button" class="btn" data-accion="cerrar-capa">Cerrar</button><button type="button" class="btn prim" id="itTOk" disabled>Dar</button></div></div>`);
  const q = $('#itTQ', pn), res = $('#itTRes', pn), cfg = $('#itTCfg', pn), ok = $('#itTOk', pn), err = t => { $('#itTErr', pn).textContent = t || ''; };
  const filas = {};
  const vivo = () => pn.isConnected;
  const textoOk = () => {
    ok.disabled = !elegido || !cuenta;
    ok.classList.toggle('peligro', seguro); ok.classList.toggle('lleno', seguro); ok.classList.toggle('prim', !seguro);
    ok.textContent = !elegido ? 'Dar' : seguro ? `¿Seguro? Toque otra vez: ${miles(cuenta)} personajes, no se deshace`
      : `Dar «${elegido.nombre}» a ${cuenta == null ? '…' : miles(cuenta)}`;
  };
  const noSeguro = () => { if (seguro) { seguro = false; textoOk(); } };
  const pintarTrabajo = t => {
    const el = $('#itTEstado', pn); if (!el) return;
    if (!t) { el.innerHTML = ''; return; }
    const pct = t.total ? Math.round(100 * t.hechos / t.total) : 0;
    const quien = t.activos_dias ? `activos en ${t.activos_dias} días` : 'todos';
    el.innerHTML = `<div class="caja" style="padding:12px 14px"><b>${t.corriendo ? 'Dando…' : t.cortado ? 'Quedó cortado' : 'El último'}: «${esc(t.nombre || '#' + t.item)}»</b>
      <span class="tenue"> · ${t.dias ? t.dias + ' días' : 'permanente'} · ${quien}</span>
      <div style="height:8px;border-radius:6px;background:var(--panel-2);margin:8px 0;overflow:hidden"><div style="height:100%;width:${pct}%;background:var(--pink)"></div></div>
      <span>${miles(t.hechos)} de ${miles(t.total)}${t.en_vivo ? ` · ${miles(t.en_vivo)} en vivo` : ''}${t.errores ? ` · <span style="color:var(--red)">${miles(t.errores)} con error</span>` : ''}</span>
      ${t.cortado ? `<div style="margin-top:8px"><button type="button" class="btn chico prim" id="itTReanudar">${ic('refresh', 's14')}Reanudar (no repite a nadie)</button></div>` : ''}</div>`;
    const b = $('#itTReanudar', pn);
    if (b) b.addEventListener('click', async () => {
      b.disabled = true;
      const r = await gPost(J, 'regalo_global', { reanudar: t.id });
      if (!r.ok) { b.disabled = false; return err((r.d && r.d.error) || `Error ${r.status}`); }
      pintarTrabajo(r.d.trabajo); seguir();
    });
  };
  const seguir = () => {
    clearTimeout(sondeo);
    sondeo = setTimeout(async () => {
      if (!vivo()) return;
      const r = await api(gRuta(J, `regalo_global?activos=${activos}`));
      if (!vivo() || !r.ok) return;
      pintarTrabajo(r.d.trabajo);
      if (r.d.trabajo && r.d.trabajo.corriendo) seguir();
      else if (r.d.trabajo && r.d.trabajo.estado === 'listo') toast({ t: 'Regalo entregado', sub: `«${r.d.trabajo.nombre}» a ${miles(r.d.trabajo.hechos)} personajes` });
    }, 2000);
  };
  const contar = async () => {
    const n = ++nq; cuenta = null; textoOk();
    $('#itTCuenta', pn).textContent = 'Contando…';
    const r = await api(gRuta(J, `regalo_global?activos=${activos}`));
    if (n !== nq || !vivo()) return;
    if (!r.ok) { $('#itTCuenta', pn).innerHTML = errTxt(r); return; }
    cuenta = r.d.destinatarios;
    $('#itTCuenta', pn).innerHTML = `Le llegaría a <b>${miles(cuenta)}</b> personajes${activos ? ` (de ${miles(r.d.todos)} en total)` : ''}.`;
    pintarTrabajo(r.d.trabajo); textoOk();
    if (r.d.trabajo && r.d.trabajo.corriendo) seguir();
  };
  $$('[data-act]', pn).forEach(x => x.addEventListener('click', () => {
    activos = Number(x.dataset.act); $$('[data-act]', pn).forEach(y => y.setAttribute('aria-pressed', y === x)); seguro = false; contar();
  }));
  q.addEventListener('input', () => {
    clearTimeout(reloj);
    reloj = setTimeout(async () => {
      const t = q.value.trim(); if (!t) { res.innerHTML = '<p class="tenue g-nada">Escriba para buscar en el catálogo.</p>'; return; }
      const r = await api(gRuta(J, 'catalogo?q=' + encodeURIComponent(t)));
      if (!vivo() || q.value.trim() !== t) return;
      if (!r.ok) { res.innerHTML = `<p class="tenue g-nada">${errTxt(r)}</p>`; return; }
      const fs = r.d.filas || [];
      fs.forEach(x => { filas[x.id] = x; });
      res.innerHTML = fs.length ? fs.slice(0, 40).map(x => `<button type="button" data-it="${Number(x.id)}"><span class="ip svg chico" style="--c:${hashStr(String(x.id)) % 2 ? '243,38,134' : '179,139,255'}">${ic(/wardrobe/.test(x.familia) ? 'shirt' : 'gift')}</span><span>${esc(x.nombre)}</span><small>#${Number(x.id)}</small></button>`).join('')
        : `<p class="tenue g-nada">Nada con «${esc(t)}».</p>`;
    }, 250);
  });
  res.addEventListener('click', e => {
    const b = e.target.closest('[data-it]'); if (!b) return;
    elegido = filas[b.dataset.it]; if (!elegido) return;
    $('#itTSel', pn).hidden = true; cfg.hidden = false;
    cfg.innerHTML = `<div class="g-item-elegido"><span class="ip svg" style="--c:243,38,134">${ic(/wardrobe/.test(elegido.familia) ? 'shirt' : 'gift')}</span><div><b>${esc(elegido.nombre)}</b><small>#${Number(elegido.id)}</small></div><button type="button" class="btn chico fantasma" id="itTOtro">Elegir otro</button></div>
      <div><span class="lab">Por cuánto tiempo</span><div class="chips" role="group" aria-label="Duración">${[[0, 'Permanente'], [7, '7 días'], [30, '30 días'], [90, '90 días']].map(([d, t]) => `<button type="button" class="chipb" data-di="${d}" aria-pressed="${d === 0}">${t}</button>`).join('')}</div>
        <label class="campo" style="margin-top:8px;max-width:200px"><span class="sr">Días</span><input id="itTD" type="number" min="0" max="3650" value="0" inputmode="numeric"><span class="tenue" style="font-size:13px">días (0 = permanente)</span></label></div>
      ${elegido.cargas ? `<div><span class="lab">Cargas</span><label class="campo" style="max-width:160px"><span class="sr">Cargas</span><input id="itTC" type="number" min="1" max="999" value="1" inputmode="numeric"></label></div>` : ''}`;
    seguro = false; textoOk();
    $('#itTOtro', pn).addEventListener('click', () => { elegido = null; seguro = false; cfg.hidden = true; $('#itTSel', pn).hidden = false; textoOk(); q.focus(); });
    $$('[data-di]', pn).forEach(x => x.addEventListener('click', () => { $('#itTD', pn).value = x.dataset.di; $$('[data-di]', pn).forEach(y => y.setAttribute('aria-pressed', y === x)); noSeguro(); }));
    $$('#itTD, #itTC', pn).forEach(x => x.addEventListener('input', noSeguro));
  });
  ok.addEventListener('click', () => {
    if (!elegido || !cuenta) return;
    const dias = Number($('#itTD', pn).value), cant = elegido.cargas ? Number($('#itTC', pn).value) : 1;
    if (!Number.isInteger(dias) || dias < 0 || dias > 3650) return err('Los días van de 0 (permanente) a 3650.');
    if (!Number.isInteger(cant) || cant < 1 || cant > 999) return err('Las cargas van de 1 a 999.');
    err('');
    if (!seguro) { seguro = true; return textoOk(); }               // (dos toques: el primero sólo avisa)
    seguro = false;
    const it = elegido.id, act = activos;
    (async () => {
      ok.disabled = true;
      const r = await gPost(J, 'regalo_global', { item: it, dias, cant, activos_dias: act });
      if (!vivo()) return;
      if (!r.ok) { textoOk(); pintarTrabajo(r.d && r.d.trabajo); return err((r.d && r.d.error) || `Error ${r.status}`); }
      elegido = null; cfg.hidden = true; $('#itTSel', pn).hidden = false; q.value = ''; textoOk();
      pintarTrabajo(r.d.trabajo); seguir();
    })();
  });
  contar();
}

/* la barra de la derecha de las pestañas, en la gestión */
function accG(J) {
  if (J.tab === 'torneos') return accT(J);
  const n = suciasJc(J).length, sucias = n ? `<span class="chip oro" title="En el contenido del launcher">${ic('clock', 's14')}${n} sin publicar</span>` : '';
  if (J.tab === 'resumen') return `${sucias}<span class="tenue g-act" id="gAct">${J.g.t ? '' : 'Cargando…'}</span>
    <button type="button" class="btn icono fantasma" data-accion="g-recargar" aria-label="Actualizar ahora" title="Actualizar ahora (se actualiza solo cada 15 s)">${ic('refresh', 's16')}</button>
    ${puedeG(J, 'item/dar_todos') ? `<button type="button" class="btn" data-accion="g-dar-todos">${ic('gift', 's16')}Dar un ítem a todos</button>` : ''}
    ${puedeG(J, 'aviso') ? `<button type="button" class="btn prim" data-accion="g-aviso" data-a="todos">${ic('mega', 's16')}Aviso a todos</button>` : ''}`;
  const M = J.g.mios, cu = M.cupos;
  if (M.rol === 'admin') return `${sucias}<span class="chip">${ic('crown', 's14')}ADMIN · sin cupo</span>`;
  if (esC(J)) {
    const ps = puedeG(J, 'moneda') && cu ? Object.keys(cu).filter(k => k.startsWith('moneda:') && cu[k].cupo).map(k => `${esc(nomMoneda(J, k.slice(7)))} ${miles(cu[k].queda)}`) : [];
    return `${sucias}<span class="chip ${ps.length ? 'cian' : ''}" title="Lo que todavía puede dar. Lo asigna un ADMIN.">${ic('shieldok', 's14')}${ps.length ? 'Le queda: ' + ps.join(' · ') : 'Moderador'}</span>`;
  }
  const partes = ['rcoin', 'exp'].filter(k => puedeG(J, k) && cu && cu[k]).map(k => `${k === 'rcoin' ? 'Rcoin' : 'EXP'} ${miles(cu[k].queda)}`);
  return `${sucias}<span class="chip ${partes.length ? 'cian' : ''}" title="Lo que todavía puede dar. Lo asigna un ADMIN.">${ic('shieldok', 's14')}${partes.length ? 'Le queda: ' + partes.join(' · ') : 'Moderador'}</span>`;
}
function repintarFicha(J, foco) {
  const c = $('#gPers'); if (!c || !J.sel) return;
  const y = window.scrollY;
  c.innerHTML = fichaHtml(J);
  window.scrollTo(0, y);
  if (foco) { const f = $(foco); if (f) f.focus(); }
}
function accionG(a) {
  const J = S.jc; if (!J || !J.g) return;
  const k = a.dataset.accion;
  if (k.startsWith('g-circ-') && accionCirc(J, a)) return;      // ★ 11-dic: los círculos
  if (k.startsWith('g-hor-')) return accionHor(J, a);            // ★ 15-dic: el horario de bonos (Love Bit)
  switch (k) {
    case 'g-recargar': cargarTablero(J); break;
    case 'g-seg-recargar': cargarSeguridad(J); break;                                            // ★ 26-nov: seguridad
    case 'g-seg-estado': J.g.seg.estado = a.dataset.k; cargarSeguridad(J); break;
    case 'g-seg-riesgo': J.g.seg.riesgo = a.dataset.k; cargarSeguridad(J); break;
    case 'g-seg-buscar': { const i = $('#gSegQ'); J.g.seg.jugador = i ? i.value.trim().slice(0, 60) : ''; cargarSeguridad(J); break; }
    case 'g-seg-ev': accionEvento(J, a.dataset.ev, a.dataset.k); break;
    case 'g-seg-permitir': permitirEvento(J, a.dataset.ev); break;                               // ★ 28-nov: permitido
    case 'g-seg-quitar': quitarPermiso(J, a.dataset.regla, a.dataset.firma); break;
    case 'g-seg-ajustes': formAjustesSeg(J); break;
    case 'g-seg-vista': J.g.seg.vista = a.dataset.k; cargarSeguridad(J); break;                // ★ 29-nov: el rediseño
    case 'g-seg-castigo': castigoSeg(J, a.dataset.k); break;
    case 'g-seg-sancionar': sancionarJug(J, a.dataset.i); break;
    case 'g-seg-ignorar': ignorarJug(J, a.dataset.i); break;
    case 'g-seg-permitir-j': permitirJug(J, a.dataset.i); break;
    case 'g-seg-nota': notaPermitido(J, a.dataset.i); break;
    case 'g-seg-deshacer': deshacerSeg(J, a.dataset.h); break;
    case 'g-cup-otra': J.g.cup.elegido = null; J.g.cup.hecho = null; pintarCupones(J, '#gCupQ'); break;      // ★ 27-nov: cupones
    case 'g-cup-dias': J.g.cup.dias = Number(a.dataset.k); pintarCupones(J); break;
    case 'g-cup-generar': generarCupones(J); break;
    case 'g-cup-copiar': { const t = (J.g.cup.hecho && J.g.cup.hecho.codigos || []).join('\n'); const ok = () => toast({ t: 'Copiados', sub: `${miles(J.g.cup.hecho.codigos.length)} códigos`, tipo: 'info' }); try { navigator.clipboard.writeText(t).then(ok, ok); } catch (err) { ok(); } break; }
    case 'g-cup-recargar': cargarCupones(J); break;
    case 'g-cup-cat': cupEstado(J).cat = a.dataset.k; pintarCupones(J); break;      // ★ 27-nov: categorías, canjes, cancelar
    case 'g-cup-quien': canjesCupon(J, a.dataset.k); break;
    case 'g-cup-cancelar': cambiarCupon(J, a.dataset.k, 'cancelar'); break;
    case 'g-cup-reactivar': cambiarCupon(J, a.dataset.k, 'reactivar'); break;
    case 'g-gmn-npc': gmnEstado(J).npc = a.dataset.k; gmnEstado(J).err = null; pintarGmNpc(J); break;      // ★ 27-nov: GM NPC
    case 'g-gmn-crear': crearGmNpc(J); break;
    case 'g-gmn-cerrar': cerrarGmNpc(J, a.dataset.k); break;
    case 'g-gmn-recargar': cargarGmNpc(J); break;
    case 'g-gmn-anotada': gmnEstado(J).hecho = null; pintarGmNpc(J); break;
    case 'g-gmn-copiar': { const h = gmnEstado(J).hecho; if (!h) break; const ok = () => toast({ t: 'Copiados', sub: 'usuario y clave', tipo: 'info' }); try { navigator.clipboard.writeText(`Usuario: ${h.usuario}\nClave: ${h.clave}`).then(ok, ok); } catch (err) { ok(); } break; }
    case 'g-pc-perdonar': perdonarPc(J); break;
    case 'g-estado': J.g.estado = a.dataset.k; $$('[data-accion="g-estado"]').forEach(b => b.setAttribute('aria-pressed', b === a)); { const l = $('#gCon'); if (l) l.innerHTML = filasConectados(J); } break;
    case 'g-aviso': formAviso(J, a.dataset.a, a.dataset.id, a.dataset.nom || ''); break;
    case 'g-bots': formBots(J, a.dataset.sala); break;                // ★ 11-dic: los bots de una sala (Love Ritmo)
    case 'g-restaurar': formRestaurarC(J, a.dataset.id); break;      // ★ 11-dic (ranuras): restaurar un archivado (ADMIN)
    case 'g-ropa-parte': J.g.ropaParte = a.dataset.k || ''; repintarFicha(J, `[data-accion="g-ropa-parte"][data-k="${CSS.escape(J.g.ropaParte)}"]`); break;
    case 'g-dar-todos': formItemTodos(J); break;                      // ★ 04-dic: «Dar un ítem» a todos (sólo ADMIN)
    case 'g-lugar': { J.g.filtro = J.g.filtro === a.dataset.k ? '' : a.dataset.k; const i = $('#gFiltro'); if (i) i.value = J.g.filtro;
      $$('[data-accion="g-lugar"]').forEach(b => b.setAttribute('aria-pressed', b.dataset.k === J.g.filtro)); const l = $('#gCon'); if (l) l.innerHTML = filasConectados(J); break; }
    case 'g-dias': { const n = Number(a.dataset.n); if (n === J.g.dias || !J.sel) break;
      J.g.dias = n; const F = J.g.fichas[String(J.sel)]; if (F) { F.h = null; F.dias = null; }
      repintarFicha(J, `[data-accion="g-dias"][data-n="${n}"]`); cargarFicha(J, J.sel, 'historia'); break; }
    case 'g-tabla': J.g.verTabla = !J.g.verTabla; repintarFicha(J, '[data-accion="g-tabla"]'); break;
    case 'g-dia': abrirDia(J, a.dataset.f); break;
    case 'g-inv-todo': { const f = fichaSel(J); if (!f) break; J.g.invTodo = J.g.invTodo === f.uid ? null : f.uid; repintarFicha(J, '[data-accion="g-inv-todo"]'); break; }
    default: accionFicha(J, a);
  }
}

/* ══════════════ el EQUIPO (La red): permisos y cupos de cada moderador, por juego (sólo ADMIN) ══════════════ */
function resumenPermisos(m) {
  const P = S.permisos; if (!P || m.rol === 'admin' || m.juegos === null) return '';
  const nom = id => (P.asignables.find(a => a.id === id) || { nombre: id }).nombre;
  const fs = P.permisos.filter(x => x.uid === m.uid && (m.juegos || []).includes(x.juego) && (x.acciones.length || x.cupo_rcoin || x.cupo_exp));
  const red = P.permisos.find(x => x.uid === m.uid && x.juego === '_red' && x.acciones.length);       // ★ 21-nov: toda la red
  const lred = red ? `<div>${ic('lock', 's14')} Cuenta Eñeños: ${red.acciones.map(a => esc(nom(a))).join(' · ')}</div>` : '';
  if (!fs.length) return lred ? `<div class="g-perm-res">${lred}</div>` : (m.juegos || []).some(j => P.gestionables.includes(j)) ? '<div class="g-perm-res tenue">En los juegos: sólo lo de base</div>' : '';
  const mon = x => (x.acciones.includes('moneda') ? Object.entries(x.monedas || {}).filter(([, v]) => v.cupo || v.dado).map(([k, v]) => ` <i>· ${esc(nomMonedaJuego(x.juego, k))} dado ${miles(v.dado)} de ${miles(v.cupo)}</i>`).join('') : '');
  return `<div class="g-perm-res">${lred}${fs.map(x => `<div>${etqJuego(x.juego)} ${x.acciones.map(a => esc(nom(a))).join(' · ') || 'sólo lo de base'}${x.acciones.includes('rcoin') ? ` <i>· Rcoin dado ${miles(x.dado_rcoin)} de ${miles(x.cupo_rcoin)}</i>` : ''}${x.acciones.includes('exp') ? ` <i>· EXP dada ${miles(x.dado_exp)} de ${miles(x.cupo_exp)}</i>` : ''}${mon(x)}</div>`).join('')}</div>`;
}
/* ★ contrato: las monedas de un juego (para los cupos) las dice el juego. Se pregunta a PROD, y si no, a TEST */
const conMonedas = jid => ((S.permisos && S.permisos.asignables_de && S.permisos.asignables_de[jid]) || []).includes('moneda');
const capGuardada = jid => S.capJuego[`${jid}/live`] || S.capJuego[`${jid}/test`] || null;
const nomMonedaJuego = (jid, id) => (((capGuardada(jid) || {}).monedas || []).find(m => String(m.id) === String(id)) || {}).nombre || cap(String(id));
const capPedida = {};
function capDeJuego(jid) {
  if (capGuardada(jid)) return Promise.resolve(capGuardada(jid));
  if (!capPedida[jid]) capPedida[jid] = (async () => {
    for (const env of ['live', 'test']) {
      const r = await api(`gestion/${encodeURIComponent(jid)}/${env}/capacidades`);
      if (r.ok) { S.capJuego[`${jid}/${env}`] = r.d; return r.d; }
    }
    return null;
  })().finally(() => { delete capPedida[jid]; });
  return capPedida[jid];
}
async function cargarPermisos() {
  const r = await api('gestion/permisos');
  if (!r.ok) return;
  S.permisos = r.d;
  if (S.equipo && $('#listaMods')) pintarMods(S.equipo);
  const js = (r.d.gestionables || []).filter(j => conMonedas(j) && !capGuardada(j));
  if (js.length) { await Promise.all(js.map(capDeJuego)); if (S.equipo && $('#listaMods')) pintarMods(S.equipo); }
}
function formPermisos(i) {
  const m = S.equipoLista[i], P = S.permisos; if (!m || !P) return;
  const js = (m.juegos || []).filter(j => P.gestionables.includes(j));
  const otros = (m.juegos || []).filter(j => !P.gestionables.includes(j));
  const de = j => P.permisos.find(x => x.uid === m.uid && x.juego === j) || { acciones: [], cupo_rcoin: 0, cupo_exp: 0, dado_rcoin: 0, dado_exp: 0, monedas: {} };
  /* lo que se asigna en CADA juego lo dice el servidor (`asignables_de`): R2Beat lo suyo, los del contrato «moneda» */
  const asigDe = j => { const ids = (P.asignables_de || {})[j]; return P.asignables.filter(a => (ids ? ids.includes(a.id) : a.cupo !== 'moneda')); };
  const medidor = (dado, cupo) => `<div class="g-medidor" role="img" aria-label="Usó ${miles(dado)} de ${miles(cupo)}"><i style="width:${cupo ? Math.min(100, (100 * dado) / cupo).toFixed(1) : 0}%"></i></div>`;
  const nombres = (P.gestionables || []).map(j => juegoCat(j).nombre);
  const base = j => {
    if (!conMonedas(j)) return 'mirar el tablero y las fichas, mandar avisos, desconectar y sacar el chat';
    const c = capGuardada(j); if (!c) return 'mirar el tablero y las fichas, y avisar y desconectar si el juego lo permite';
    const a = c.acciones || [], extra = [a.includes('aviso') ? 'mandar avisos' : '', a.includes('echar') ? 'desconectar' : ''].filter(Boolean);
    return 'mirar el tablero y las fichas' + (extra.length ? (extra.length > 1 ? ', ' + extra[0] + ' y ' + extra[1] : ' y ' + extra[0]) : '');
  };
  /* ★ 21-nov (Eñeños: «quiero el permiso asignable»): lo de TODA LA RED (la cuenta Eñeños, no un juego): fila `_red` */
  const asRed = P.asignables_red || [];
  const seccionRed = () => { const x = de('_red');
    return `<section class="g-perm" data-juego="_red"><h3>${ic('lock', 's14')} Cuenta Eñeños (cualquier juego)</h3>
      <p class="tenue g-nota">${ic('info', 's14')} Permisos sobre la cuenta del jugador, no sobre un juego. Marcarlo no cambia nada: le da un botón que usa de a un jugador por vez. Nunca sobre alguien del equipo.</p>
      <div class="g-perm-acc">${asRed.map(a => `<label class="radio"><input type="checkbox" value="${esc(a.id)}" ${x.acciones.includes(a.id) ? 'checked' : ''}><span><b>${esc(a.nombre)}</b><span>de UN jugador a la vez, desde su ficha: ve su usuario y le da una provisoria al azar. Todo queda en la auditoría</span></span></label>`).join('')}</div>
      <div class="g-perm-pie">${x.cambiado ? `<span class="tenue">Cambiado por ${esc(x.quien || '—')} · ${fechaTxt(x.cambiado)}</span>` : '<span class="tenue">Sin cambios todavía.</span>'}
        <button type="button" class="btn chico prim" data-perm="guardar">Guardar cuenta Eñeños</button></div></section>`; };
  const nomSec = j => j === '_red' ? 'Cuenta Eñeños' : juegoCat(j).nombre;
  const seccion = j => { const x = de(j), nj = juegoCat(j).nombre, as = asigDe(j);
    const algoDado = x.dado_rcoin || x.dado_exp || Object.values(x.monedas || {}).some(v => v.dado);
    return `<section class="g-perm" data-juego="${esc(j)}"><h3>${etqJuego(j)} ${esc(nj)}</h3>
      <p class="tenue g-nota" data-base>${ic('check', 's14')} Siempre puede: ${base(j)}.</p>
      ${as.length ? `<div class="g-perm-acc">${as.map(a => `<label class="radio" data-asig="${esc(a.id)}" ${declara(j, a.id) || x.acciones.includes(a.id) ? '' : 'hidden'}><input type="checkbox" value="${esc(a.id)}" ${x.acciones.includes(a.id) ? 'checked' : ''}><span><b>${esc(a.nombre)}</b>${a.cupo === 'moneda' ? '<span>con un cupo por moneda (lo que puede dar en total de cada una)</span>' : a.cupo ? `<span>con un cupo de ${a.cupo === 'rcoin' ? 'Rcoin' : 'EXP'} (lo que puede dar en total)</span>` : ''}</span></label>`).join('')}</div>`
        : `<p class="tenue g-nota">${ic('info', 's14')} En ${esc(nj)} todavía no hay nada más para asignar.</p>`}
      ${as.some(a => a.id === 'rcoin' || a.id === 'exp') ? `<div class="g-cupos">${['rcoin', 'exp'].filter(k => as.some(a => a.id === k)).map(k => `<div class="g-cupo-f" data-cupo="${k}" ${x.acciones.includes(k) ? '' : 'hidden'}><span class="lab">Cupo de ${k === 'rcoin' ? 'Rcoin' : 'EXP'}</span>
        <label class="campo"><span class="sr">Cupo</span><input type="number" min="0" max="100000000" step="1" inputmode="numeric" value="${x['cupo_' + k]}"></label>
        ${medidor(x['dado_' + k], x['cupo_' + k])}<small class="tenue">Ya dio <b>${miles(x['dado_' + k])}</b> de ${miles(x['cupo_' + k])}.</small></div>`).join('')}</div>` : ''}
      ${as.some(a => a.cupo === 'moneda') ? `<div class="g-cupo-mon" data-cupo="moneda" ${x.acciones.includes('moneda') ? '' : 'hidden'}><span class="lab">Cupo de cada moneda</span>
        <div class="g-cupos" data-monedas>${monedasPerm(j, x, null)}</div></div>` : ''}
      <div class="g-perm-pie">${x.cambiado ? `<span class="tenue">Cambiado por ${esc(x.quien || '—')} · ${fechaTxt(x.cambiado)}</span>` : '<span class="tenue">Sin cambios todavía.</span>'}
        ${algoDado ? `<button type="button" class="btn chico fantasma" data-perm="reiniciar">${ic('refresh', 's14')}Empezar el cupo de cero</button>` : ''}
        <button type="button" class="btn chico prim" data-perm="guardar">Guardar ${esc(nj)}</button></div></section>`; };
  /* las monedas de un juego del contrato: una casilla por moneda, con lo que ya dio. `vals` = lo escrito (no se pierde al repintar) */
  const extra = {};
  function monedasPerm(j, x, vals) {
    const c = capGuardada(j), ms = c ? (c.monedas || []).map(mm => ({ id: String(mm.id), nombre: mm.nombre || mm.id })) : [];
    [...Object.keys(x.monedas || {}), ...(extra[j] || [])].forEach(k => { if (!ms.some(mm => mm.id === k)) ms.push({ id: k, nombre: nomMonedaJuego(j, k), suelta: true }); });
    const estado = c ? '' : estadoCap[j] !== 'falla' ? `<p class="tenue g-nota g-mon-todo">${ic('clock', 's14')} Preguntándole a ${esc(juegoCat(j).nombre)} qué monedas tiene…</p>`
      : `<div class="g-mon-todo"><p class="g-alerta">${ic('alert', 's14')} No se pudo preguntarle a ${esc(juegoCat(j).nombre)} qué monedas tiene. Escriba el id de cada una tal como la llama el juego (oro, cash…).</p>
        <div class="g-mon-nueva"><label class="campo"><span class="sr">Id de la moneda</span><input data-mon-nueva maxlength="20" placeholder="oro, cash…" autocomplete="off" spellcheck="false"></label><button type="button" class="btn chico" data-perm="mon-agregar">${ic('plus', 's14')}Agregar</button></div></div>`;
    return estado + ms.map(mm => { const v = (x.monedas || {})[mm.id] || { cupo: 0, dado: 0 }, val = vals && vals[mm.id] != null ? vals[mm.id] : v.cupo;
      return `<div class="g-cupo-f" data-mon="${esc(mm.id)}"><span class="lab">${esc(mm.nombre)}${mm.suelta && String(mm.nombre).toLowerCase() !== mm.id ? ` <span class="tenue">· ${esc(mm.id)}</span>` : ''}</span>
        <label class="campo"><span class="sr">Cupo de ${esc(mm.nombre)}</span><input type="number" min="0" max="100000000" step="1" inputmode="numeric" value="${esc(val)}"></label>
        ${medidor(v.dado, v.cupo)}<small class="tenue">Ya dio <b>${miles(v.dado)}</b> de ${miles(v.cupo)}.</small></div>`; }).join('');
  }
  const estadoCap = {};
  /* ★ 11-dic: en un juego del contrato se muestra sólo lo que el juego DECLARA en `capacidades` (GunBound y EDA: «moneda»;
     Love Ritmo: también nivel, apodo, ropa y bots). Lo ya marcado se ve siempre (para poder desmarcarlo). Si el juego no
     contesta, se muestra todo lo del tipo */
  const CAP_DE_ASIG = { 'item/dar': ['item/dar', 'ropa/poner', 'ropa'], apodo: ['apodo', 'cuerpo'] };
  // (★ 12-dic «invitaciones» es de la PLATAFORMA, no del servidor del juego: aparece siempre, el juego no lo declara)
  const declara = (j, id) => { if (id === 'invitaciones' || !conMonedas(j) || estadoCap[j] === 'falla') return true; const c = capGuardada(j); if (!c) return id === 'moneda';
    const a = c.acciones || []; return (CAP_DE_ASIG[id] || [id]).some(x => a.includes(x)); };
  const pn = abrirCapa(`<aside class="cajon g-cajon-perm" role="dialog" aria-modal="true" aria-labelledby="pmTit"><div class="cajon-cab">${ava(m.nombre, 'm redondo')}<div style="min-width:0"><h2 id="pmTit">Permisos de ${esc(m.nombre)}</h2><p>Moderador · Eñeños-ID ${esc(m.uid)}. Lo que puede hacer en cada juego, además de lo de base.</p></div>
    <button type="button" class="btn icono chico fantasma cerrar" data-accion="cerrar-capa" aria-label="Cerrar">${ic('x', 's16')}</button></div>
    <div class="cajon-cuerpo">${asRed.length && (m.juegos || []).length ? seccionRed() : ''}${js.length ? js.map(seccion).join('') : vacio('Ningún juego para gestionar', `Asígnele un juego que ya tenga gestión en el Coordinador${nombres.length ? ` (hoy: ${esc(nombres.join(', '))})` : ''}.`)}
      ${otros.length ? `<p class="tenue g-nota">${ic('info', 's14')} ${otros.map(j => esc(juegoCat(j).nombre)).join(', ')}: todavía sin gestión en el Coordinador.</p>` : ''}</div></aside>`);
  const repintarMon = j => {
    const s = $(`.g-perm[data-juego="${CSS.escape(j)}"]`, pn); if (!s) return;
    const caja = $('[data-monedas]', s); if (!caja) return;
    const vals = {}; $$('[data-mon]', caja).forEach(d => { vals[d.dataset.mon] = $('input', d).value; });
    caja.innerHTML = monedasPerm(j, de(j), vals);
    $$('[data-asig]', s).forEach(l => { l.hidden = !(declara(j, l.dataset.asig) || $('input', l).checked); });
    const b = $('[data-base]', s); if (b) b.innerHTML = `${ic('check', 's14')} Siempre puede: ${base(j)}.`;
  };
  js.filter(j => conMonedas(j) && !capGuardada(j)).forEach(j => {
    estadoCap[j] = 'cargando'; repintarMon(j);
    capDeJuego(j).then(c => { estadoCap[j] = c ? 'ok' : 'falla'; if (pn.isConnected) repintarMon(j); });
  });
  pn.addEventListener('change', e => { if (e.target.type === 'checkbox') { const s = e.target.closest('.g-perm'), c = $(`[data-cupo="${CSS.escape(e.target.value)}"]`, s); if (c) c.hidden = !e.target.checked; } });
  pn.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('[data-mon-nueva]')) { e.preventDefault(); const b = $('[data-perm="mon-agregar"]', e.target.closest('.g-perm')); if (b) b.click(); } });
  pn.addEventListener('click', async e => {
    const b = e.target.closest('[data-perm]'); if (!b) return;
    const s = b.closest('.g-perm'), j = s.dataset.juego;
    if (b.dataset.perm === 'mon-agregar') {
      const inp = $('[data-mon-nueva]', s), id = inp.value.trim().toLowerCase();
      if (!/^[a-z0-9_]{1,20}$/.test(id)) { toast({ t: 'Ese id no sirve', sub: 'Sólo letras sin tilde, números y _, hasta 20 (por ejemplo: oro).', tipo: 'err' }); inp.focus(); return; }
      if ($$('[data-mon]', s).length >= 10) { toast({ t: 'Hasta 10 monedas por juego', tipo: 'err' }); return; }
      if (!$(`[data-mon="${id}"]`, s)) { extra[j] = [...(extra[j] || []), id]; repintarMon(j); }
      const n = $(`[data-mon="${id}"] input`, s); if (n) n.focus();
      return;
    }
    const acciones = $$('.g-perm-acc input:checked', s).map(c => c.value);
    const cupo = k => { const c = $(`[data-cupo="${k}"] input`, s); return c && acciones.includes(k) ? Number(c.value) || 0 : 0; };
    const cuerpo = { uid: m.uid, juego: j, acciones, cupo_rcoin: cupo('rcoin'), cupo_exp: cupo('exp') };
    if (conMonedas(j)) {
      /* sin «moneda» marcada, cada cupo va a 0 pero lo ya dado se guarda (como el Rcoin de R2Beat) */
      const cm = {}; Object.entries(de(j).monedas || {}).forEach(([k, v]) => { cm[k] = acciones.includes('moneda') ? v.cupo : 0; });
      $$('[data-mon]', s).forEach(d => { cm[d.dataset.mon] = acciones.includes('moneda') ? Number($('input', d).value) || 0 : 0; });
      const malo = Object.values(cm).find(v => !Number.isInteger(v) || v < 0 || v > 100000000);
      if (malo !== undefined) { toast({ t: 'Revise los cupos', sub: 'Cada cupo va de 0 a 100.000.000.', tipo: 'err' }); return; }
      cuerpo.cupos_monedas = cm;
    }
    const mandar = async reiniciar => {
      b.disabled = true;
      const r = await api('gestion/permisos', Object.assign(cuerpo, reiniciar ? { reiniciar_dado: true } : {}));
      b.disabled = false;
      if (!r.ok) { toast({ t: 'No se pudo guardar', sub: errTxt(r), tipo: 'err' }); return; }
      S.permisos = r.d;
      toast({ t: reiniciar ? `El cupo de ${esc(m.nombre)} empieza de cero` : `Permisos de ${esc(m.nombre)} guardados`, sub: `${esc(nomSec(j))} · vale desde su próximo pedido. Quedó en la auditoría.` });
      if (capas.innerHTML) formPermisos(i);
      if ($('#listaMods')) pintarMods(S.equipo);
      pintarAuditoria();
    };
    if (b.dataset.perm === 'reiniciar') confirmar({ titulo: '¿Empezar el cupo de cero?', icono: 'refresh', peligro: false, ok: 'Empezar de cero',
      txt: `Lo que ${esc(m.nombre)} ya dio en ${esc(juegoCat(j).nombre)} deja de contar: vuelve a tener el cupo entero. También guarda lo marcado.`, alAceptar: () => mandar(true) });
    else mandar(false);
  });
}

/* ══════════════ los PERMISOS del moderador (La red → «Sus permisos») y sus personajes (la ficha de la persona) ══════════════ */
async function pintarMisPermisos() {
  const c = $('#misPermisosG'); if (!c) return;
  const js = (S.sesion.juegos || []);
  const rs = await Promise.all(js.map(j => api('gestion/mios?juego=' + encodeURIComponent(j))));
  /* ★ contrato: los nombres de las monedas los dice cada juego */
  await Promise.all(js.filter((j, i) => rs[i].ok && rs[i].d.tipo === 'contrato1' && (rs[i].d.acciones || []).includes('moneda')).map(capDeJuego));
  if (!$('#misPermisosG')) return;
  const nom = { rcoin: 'Rcoin', exp: 'EXP', 'item/dar': 'dar ítems', 'item/quitar': 'quitar ítems', apodo: 'cambiar apodos', licencia: 'cambiar la licencia', gorila: 'monedas gorila', chat: 'leer el chat guardado', moneda: 'dar o quitar monedas', torneos: 'manejar los torneos', nivel: 'cambiar el nivel', bots: 'poner bots en las salas', horario: 'cambiar el horario de bonos' };
  c.innerHTML = js.map((j, i) => { const r = rs[i]; if (!r.ok || !r.d.gestionable) return '';
    const ex = r.d.acciones.filter(a => nom[a]), cu = r.d.cupos || {}, contrato = r.d.tipo === 'contrato1';
    const cupoTxt = a => (a === 'moneda' ? (ms => (ms.length ? ` (le quedan ${ms.join('; ')})` : ' (sin cupo todavía)'))(Object.keys(cu).filter(k => k.startsWith('moneda:') && cu[k].cupo).map(k => `${esc(nomMonedaJuego(j, k.slice(7)))}: ${miles(cu[k].queda)} de ${miles(cu[k].cupo)}`))
      : cu[a] ? ` (le quedan ${miles(cu[a].queda)} de ${miles(cu[a].cupo)})` : '');
    return `<span>${ic('dash', 's14')} ${esc(juegoCat(j).nombre)}: ${contrato ? 'tablero, fichas, y avisar y desconectar si el juego lo permite' : 'tablero, fichas, avisos, desconectar y sacar el chat'}${ex.length ? `; además ${ex.map(a => nom[a] + cupoTxt(a)).join(', ')}` : ''}.</span>`; }).join('');
}
async function personajesDePersona(p) {
  const c = $('#perPjs'); if (!c) return;
  const juegos = p.juegos || [];
  const out = await Promise.all(juegos.map(async j => {
    const m = await api('gestion/mios?juego=' + encodeURIComponent(j.id));
    if (!m.ok || !m.d.gestionable || !m.d.acciones.includes('ver')) return null;
    const c = m.d.tipo === 'contrato1', env = m.d.entornos && m.d.entornos.live === false && m.d.entornos.test ? 'test' : 'live';
    const r = await api(`gestion/${encodeURIComponent(j.id)}/${env}/${c ? 'buscar' : 'usuarios'}?q=${encodeURIComponent(p.uid)}`);
    const J = { jid: j.id, env, c };
    if (!r.ok) return { j, J, error: errTxt(r) };
    return { j, J, pjs: (r.d.filas || []).map(x => (c ? Object.assign({}, x, { uid: x.id }) : x)).filter(x => x.enenos_id === p.uid && x.uid != null) };
  }));
  if (!$('#perPjs')) return;
  const hay = out.filter(Boolean);
  if (!hay.length) { c.remove(); return; }
  c.innerHTML = `<div class="titulo-sec"><h2>Sus personajes</h2><span class="tenue">en los juegos que ya se gestionan desde el Coordinador</span></div>
    ${hay.map(x => `<div class="pj-grupo"><h3>${etqJuego(x.j.id)} ${esc(x.j.nombre)}${x.pjs && x.pjs.length ? `<a class="btn chico fantasma g-ver-en" href="${urlPj(x.J, x.pjs[0].uid)}">Ver en ${esc(x.j.nombre)}${ic('arrow', 's14')}</a>` : ''}</h3>${x.error ? `<p class="tenue">${x.error}</p>`
      : x.pjs.length ? `<div class="g-pjs g-pjs-persona">${x.pjs.map(f => pjChip(x.J, f)).join('')}</div>` : '<p class="tenue g-nada">Todavía no tiene personaje en este juego.</p>'}</div>`).join('')}`;
}

/* ══════════════════════════════════════════════════════════════════════════════════════════════
   ★ 20-nov · NOVEDADES (#/novedades): el acordeón de noticias de TODOS los launchers. Una lista para toda la red.
   Las GENERALES se abren hacia abajo; las de cada juego (parches, ropa…), hacia la izquierda. Cada uno edita sólo
   las de sus juegos (`editable`); al publicar se mandan SÓLO ésas: el servidor conserva las demás.
   ══════════════════════════════════════════════════════════════════════════════════════════════ */
const ETQ_NOV = { noticia: 'Noticia', parche: 'Parche', ropa: 'Ropa', evento: 'Evento', mantenimiento: 'Mantenimiento', fuera_de_servicio: 'Fuera de servicio', launcher: 'Launcher' };
const etqNov = e => ETQ_NOV[e] || esc(e);
const fechaNov = f => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(f || ''); return m ? `${Number(m[3])} ${MESES[Number(m[2]) - 1]} ${m[1]}` : ''; };
const ordenNov = l => l.slice().sort((a, b) => (Number(!!b.fijada) - Number(!!a.fijada)) || String(b.fecha || '').localeCompare(String(a.fecha || '')));
const serNov = l => ser(l.filter(n => n.editable).map(n => Object.assign({}, n, { editable: undefined })));
const novSucio = () => !!(S.nov && S.nov.lista && serNov(S.nov.lista) !== S.nov.orig);
const httpsOk = u => /^https:\/\/[^\s"'<>]{4,400}$/.test(u || '');
function nuevoNov(d, juegoSel) {
  const lista = (d.noticias || []).map((n, i) => Object.assign({}, n, { juego: n.juego || 'r2beat', activo: n.activo !== false, _k: 'n' + i }));
  const js = (d.juegos || []).filter(j => j.id !== 'general');
  const juego = js.some(j => j.id === juegoSel) ? juegoSel : ((js.find(j => j.editable) || js[0]) || {}).id || null;
  return { d, lista, orig: serNov(lista), juego, publicando: false };
}
async function vistaNovedades() {
  document.body.classList.remove('test', 'menu-abierto');
  document.title = 'Novedades · Coordinador Eñeños';
  raiz.innerHTML = barraHub('novedades') + `<main class="hub nov" id="contenido"><div class="caja jc-carga" aria-live="polite"><span class="esq" style="height:14px;width:40%"></span><span class="esq" style="height:180px"></span><span class="tenue">Cargando las novedades…</span></div></main>`;
  const r = await api('novedades');
  if (S.ruta !== '#/novedades') return;
  if (!r.ok) { if (r.status !== 401) $('#contenido').innerHTML = `<section class="caja" style="max-width:560px;margin:24px auto">${vacio('No se pudieron leer las novedades', errTxt(r))}</section>`; return; }
  S.nov = nuevoNov(r.d);
  pintarNov();
}
const juegoNov = id => (S.nov.d.juegos || []).find(j => j.id === id) || { id, nombre: id, editable: false, color: '81,216,229' };
function portadaNov(id, c = '') {
  const jn = juegoNov(id), cat = jn.juego ? juegoCat(jn.juego) : null;
  if (cat && okArte(cat.arte)) return `<img class="${c}" src="${esc(cat.arte)}" style="object-position:${okPos(cat.pos)}" alt="">`;
  return `<span class="nov-color ${c}" style="--g:${okColor(jn.color)}">${ic(id === 'general' ? 'mega' : 'sparkle', 's20')}</span>`;
}
function pintarNov() {
  const N = S.nov, d = N.d, main = $('#contenido'); if (!N || !main) return;
  const gen = juegoNov('general'), js = (d.juegos || []).filter(j => j.id !== 'general'), edita = (d.juegos || []).some(j => j.editable);
  const total = N.lista.length, max = Number(d.noticias_max) || 60, lleno = total >= max;
  const generales = ordenNov(N.lista.filter(n => n.juego === 'general'));
  const sel = juegoNov(N.juego), deJ = ordenNov(N.lista.filter(n => n.juego === N.juego));
  const nuevaBtn = (jid, txt, cls = 'nov-agregar') => juegoNov(jid).editable ? `<button type="button" class="${cls}" data-accion="nov-nueva" data-juego="${esc(jid)}" ${lleno ? `disabled title="Ya hay ${max} novedades: quite alguna"` : ''}>${ic('plus', 's14')}${txt}</button>` : '';
  main.innerHTML = `<section class="saludo nov-cab"><div><span class="rayas" aria-hidden="true"><i></i><i></i><i></i></span><h1>Novedades del launcher</h1>
      <p>Las noticias de <b>todos</b> los launchers de Eñeños. Lo que publique aquí llega en vivo, sin launcher nuevo.</p>
      <p class="jc-cambiado">${d.sin_servidor ? '' : `${cambiadoTxt(d.cambiado)} · ${total} de ${max} novedades`}</p></div>
      <div class="der lc-acc" id="novAcc"></div></section>
    ${d.sin_servidor ? `<section class="caja">${vacio('Las novedades no están disponibles', esc(d.sin_servidor))}</section>` : `
    ${edita ? '' : `<div class="conclusion mirar jc-aviso">${ic('lock', 's20')}<div>Su cuenta puede mirar las novedades, pero no cambiarlas.<small>Un moderador edita las de sus juegos; las generales, un Admin.</small></div></div>`}
    <div class="nov-grid">
      <section class="caja nov-col" aria-labelledby="tGen">
        <div class="caja-cab"><h3 id="tGen">${ic('down', 's16')}Noticias generales</h3></div>
        <p class="nov-sub">En el launcher se abren <b>hacia abajo</b>. Son para avisos de servicio: mantenimiento, fuera de servicio y el launcher.</p>
        <div class="nov-maqueta abajo"><div class="nov-acord" aria-hidden="true"><img src="arte/noticias-npc.png" alt="" data-fallo="npc"><b>Noticias</b>${generales.some(n => n.activo) ? '<span class="nov-nuevo"></span>' : ''}${ic('down', 's16')}</div>
          <div class="nov-lista">${generales.length ? generales.map(n => itemNov(n)).join('') : '<p class="tenue nov-nada">Sin noticias generales.</p>'}</div>
          ${gen.editable ? nuevaBtn('general', 'Nueva noticia general') : `<p class="tenue nov-lock">${ic('lock', 's14')} Las noticias generales las cambia un Admin.</p>`}</div>
      </section>
      <section class="caja nov-col" aria-labelledby="tPar">
        <div class="caja-cab"><h3 id="tPar">${ic('left', 's16')}Cada juego</h3></div>
        <p class="nov-sub">En el launcher, el acordeón de cada juego se abre <b>hacia la izquierda</b>: parches, ropa, eventos de ese juego.</p>
        <div class="nov-maqueta izq">
          <div class="nov-juegos" role="tablist" aria-label="Juego">${js.map(j => `<button type="button" role="tab" class="nov-jtab" style="--g:${okColor(j.color)}" data-accion="nov-juego" data-j="${esc(j.id)}" aria-selected="${j.id === N.juego}">${portadaNov(j.id, 'nov-jimg')}<span>${esc(j.nombre)}</span><span class="n">${N.lista.filter(n => n.juego === j.id).length}</span>${j.editable ? '' : ic('lock', 's14 tenue')}</button>`).join('') || '<p class="tenue">Ningún juego suyo sale en las noticias.</p>'}</div>
          ${N.juego ? `<div class="nov-cajitas">${deJ.map(n => cajitaNov(n)).join('')}${nuevaBtn(N.juego, `Nueva de ${esc(sel.nombre)}`, 'nov-cajita libre')}</div>
          ${deJ.length || sel.editable ? '' : '<p class="tenue nov-nada">Todavía nada para este juego.</p>'}
          ${sel.editable ? '' : `<p class="tenue nov-lock">${ic('lock', 's14')} Las de ${esc(sel.nombre)} las cambia un Admin o quien tiene ese juego asignado.</p>`}` : ''}
          <p class="tenue nov-orden">${ic('info', 's14')} Aquí se ordenan como en el panel: las fijadas primero, después las más nuevas.</p>
        </div>
      </section>
    </div>`}`;
  pintarAccNov();
}
function rapNov(n) {
  if (!n.editable) return `<span class="nov-lock-ic" title="Sólo lectura">${ic('lock', 's14')}</span>`;
  return `<span class="nov-rap"><button type="button" class="btn icono chico fantasma ${n.fijada ? 'on' : ''}" data-accion="nov-fijar" data-k="${n._k}" aria-pressed="${!!n.fijada}" aria-label="${n.fijada ? 'Desfijar' : 'Fijar'} «${esc(n.titulo)}»" title="${n.fijada ? 'Fijada: toque para desfijar' : 'Fijar arriba'}">${ic('pin', 's14')}</button><button type="button" class="btn icono chico fantasma" data-accion="nov-ver" data-k="${n._k}" aria-pressed="${!n.activo}" aria-label="${n.activo ? 'Ocultar' : 'Mostrar'} «${esc(n.titulo)}»" title="${n.activo ? 'Visible: toque para ocultar' : 'Oculta: toque para mostrar'}">${ic(n.activo ? 'eye' : 'eyeoff', 's14')}</button></span>`;
}
const metaNov = n => `<span class="nov-meta"><span class="chip mayus">${etqNov(n.etiqueta)}</span>${n.fijada ? `<span class="nov-pin" title="Fijada">${ic('pin', 's14')}</span>` : ''}${n.fecha ? `<span class="muy-tenue">${fechaNov(n.fecha)}</span>` : ''}${n.activo ? '' : '<span class="chip">Oculta</span>'}</span>`;
function itemNov(n) {
  return `<div class="nov-item ${n.activo ? '' : 'oculta'} ${n.editable ? '' : 'bloq'}"><button type="button" class="nov-abrir" data-accion="nov-abrir" data-k="${n._k}" aria-label="${n.editable ? 'Editar' : 'Ver'} «${esc(n.titulo)}»">
      ${portadaNov(n.juego, 'nov-ic')}<span class="t">${metaNov(n)}<b>${esc(n.titulo)}</b></span></button>${rapNov(n)}</div>`;
}
function cajitaNov(n) {
  return `<div class="nov-cajita ${n.activo ? '' : 'oculta'} ${n.editable ? '' : 'bloq'}"><button type="button" class="nov-abrir" data-accion="nov-abrir" data-k="${n._k}" aria-label="${n.editable ? 'Editar' : 'Ver'} «${esc(n.titulo)}»">
      <span class="nov-portada">${portadaNov(n.juego)}</span>${metaNov(n)}<b>${esc(n.titulo)}</b></button>${rapNov(n)}</div>`;
}
function pintarAccNov() {
  const N = S.nov, acc = $('#novAcc'); if (!N || !acc) return;
  const pt = $('.pill-nov'); if (pt) { const p = $('.pt', pt), s = novSucio(); if (s && !p) pt.insertAdjacentHTML('beforeend', '<span class="pt" title="Hay cambios sin publicar"></span>'); if (!s && p) p.remove(); }
  if (N.d.sin_servidor || !(N.d.juegos || []).some(j => j.editable)) { acc.innerHTML = ''; return; }
  const n = novSucio();
  acc.innerHTML = `<span class="chip ${n ? 'oro' : 'verde'}" role="status">${ic(n ? 'clock' : 'check', 's14')}${n ? 'Cambios sin publicar' : 'Todo publicado'}</span>
    <button type="button" class="btn fantasma" data-accion="nov-descartar" ${n && !N.publicando ? '' : 'disabled'}>Descartar</button>
    <button type="button" class="btn prim" data-accion="nov-publicar" ${n && !N.publicando ? '' : 'disabled'}>${N.publicando ? '<span class="giro-btn" aria-hidden="true"></span>Publicando…' : `${ic('send', 's16')}Publicar`}</button>`;
}
/* el texto del popup: se ESCAPA todo y recién después se arma el formato simple (# título · ## subtítulo · - lista · **negrita**) */
function formatoNov(t) {
  const out = []; let ul = false, par = [];
  const cerrarPar = () => { if (par.length) { out.push(`<p>${par.join('<br>')}</p>`); par = []; } };
  const cerrarUl = () => { if (ul) { out.push('</ul>'); ul = false; } };
  const linea = s => esc(s).replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>');
  for (const crudo of String(t || '').split(/\r?\n/)) {
    const r = crudo.trimEnd(); let m;
    if (!r.trim()) { cerrarPar(); cerrarUl(); continue; }
    if ((m = r.match(/^##\s+(.*)/))) { cerrarPar(); cerrarUl(); out.push(`<h4>${linea(m[1])}</h4>`); } else if ((m = r.match(/^#\s+(.*)/))) { cerrarPar(); cerrarUl(); out.push(`<h3>${linea(m[1])}</h3>`); } else if ((m = r.match(/^\s*[-•]\s+(.*)/))) { cerrarPar(); if (!ul) { out.push('<ul>'); ul = true; } out.push(`<li>${linea(m[1])}</li>`); } else { cerrarUl(); par.push(linea(r)); }
  }
  cerrarPar(); cerrarUl();
  return out.join('');
}
function opcionesEtq(n) {
  const d = S.nov.d, gen = n.juego === 'general';
  const lista = gen ? (d.etiquetas_general || []) : (d.etiquetas || Object.keys(ETQ_NOV));
  return lista.map(e => `<option value="${esc(e)}" ${n.etiqueta === e ? 'selected' : ''}>${etqNov(e)}</option>`).join('');
}
function editarNov(k, juegoNuevo) {
  const N = S.nov, d = N.d, orig = k ? N.lista.find(x => x._k === k) : null;
  if (k && !orig) return;
  const etqs = juegoNuevo === 'general' ? (d.etiquetas_general || []) : (d.etiquetas || []);
  const n = orig ? Object.assign({}, orig) : { juego: juegoNuevo, titulo: '', texto: '', imagen: '', etiqueta: juegoNuevo === 'general' ? (etqs[0] || 'mantenimiento') : (etqs.includes('parche') ? 'parche' : etqs[0] || 'noticia'),
    fecha: hoyIso(), fijada: false, activo: true, editable: true, _k: 'x' + Date.now().toString(36) };
  const ro = !n.editable, max = Number(d.texto_max) || 4000;
  const juegosEd = (d.juegos || []).filter(j => j.editable || j.id === n.juego);
  const pn = abrirCapa(`<aside class="cajon ancho" role="dialog" aria-modal="true" aria-labelledby="nTit">
    <div class="cajon-cab"><div style="min-width:0"><h2 id="nTit">${orig ? (ro ? 'Novedad' : 'Editar novedad') : 'Nueva novedad'}</h2><p>${ro ? (n.juego === 'general' ? 'Las noticias generales las cambia un Admin.' : 'Sólo la cambia un Admin o quien tiene ese juego asignado.') : 'Los cambios quedan listos para publicar con «Publicar».'}</p></div>
      <button type="button" class="btn icono chico fantasma cerrar" data-accion="cerrar-capa" aria-label="Cerrar">${ic('x', 's16')}</button></div>
    <div class="cajon-cuerpo nov-ed">
      <div class="lc-fila">
        <label class="lc-campo"><span class="lab">Dónde aparece</span><select class="sel" data-n="juego"${dis(ro)}>${juegosEd.map(j => `<option value="${esc(j.id)}" ${n.juego === j.id ? 'selected' : ''}>${j.id === 'general' ? 'General (todos los launchers)' : esc(j.nombre)}</option>`).join('')}</select></label>
        <label class="lc-campo"><span class="lab">Etiqueta</span><select class="sel" data-n="etiqueta" id="nEtq"${dis(ro)}>${opcionesEtq(n)}</select></label>
        <label class="lc-campo"><span class="lab">Fecha</span><input type="date" class="lc-in" data-n="fecha" value="${esc(n.fecha || '')}"${dis(ro)}></label>
      </div>
      <label class="lc-campo"><span class="lab">Título <span class="muy-tenue" id="nCuT"></span></span><input class="lc-in" maxlength="80" data-n="titulo" value="${esc(n.titulo)}" placeholder="Por ejemplo: Parche r187"${ro ? ' disabled' : ' autofocus'}></label>
      <label class="lc-campo"><span class="lab">Imagen · opcional</span><input class="lc-in" data-n="imagen" value="${esc(n.imagen || '')}" placeholder="https://…" inputmode="url" spellcheck="false"${dis(ro)}><span class="lc-error" id="nErrImg"></span></label>
      <label class="lc-campo"><span class="lab">Texto</span><textarea class="area" data-n="texto" maxlength="${max}" style="min-height:150px"${dis(ro)}>${esc(n.texto || '')}</textarea>
        <span class="cuenta-txt"><span># título · ## subtítulo · - lista · **negrita**</span><span id="nCuX"></span></span></label>
      <div class="lc-fila">
        <label class="lc-check"><input type="checkbox" data-n="fijada" ${n.fijada ? 'checked' : ''}${dis(ro)}><span><b>Fijada</b><span>Aparece primero, aunque haya otras más nuevas.</span></span></label>
        <label class="lc-check"><input type="checkbox" data-n="activo" ${n.activo ? 'checked' : ''}${dis(ro)}><span><b>Visible</b><span>Si la oculta, el launcher no la muestra.</span></span></label>
      </div>
      <div><span class="lab">Vista previa del popup</span><div id="nPrevia"></div></div>
    </div>
    <div class="cajon-pie">${orig && !ro ? `<span class="izq"><button type="button" class="btn chico peligro" id="nQuitar">${ic('x', 's14')}Quitar</button></span>` : '<span class="izq"></span>'}
      <button type="button" class="btn" data-accion="cerrar-capa">${ro ? 'Cerrar' : 'Cancelar'}</button>${ro ? '' : `<button type="button" class="btn prim" id="nOk">${orig ? 'Aplicar' : 'Agregar'}</button>`}</div></aside>`);
  const malo = () => {
    if (!String(n.titulo || '').trim()) return 'Falta el título.';
    if (n.imagen && !httpsOk(n.imagen)) return 'La imagen tiene que ser una dirección que empiece con https://';
    if (String(n.texto || '').length > max) return `El texto pasa de ${max} letras.`;
    if (n.juego === 'general' && !(d.etiquetas_general || []).includes(n.etiqueta)) return 'Esa etiqueta no va en lo general.';
    return null;
  };
  const previa = () => {
    const host = (() => { try { return new URL(n.imagen).host; } catch (e) { return ''; } })();
    $('#nPrevia', pn).innerHTML = `<div class="nv-pop"><div class="nv-img">${portadaNov(n.juego, 'nv-fondo')}${n.imagen && httpsOk(n.imagen) ? `<span class="nv-img-nota">${ic('eye', 's14')}En el launcher va la imagen de ${esc(host)}</span>` : ''}</div>
      <div class="nv-cuerpo">${metaNov(n)}${n.juego !== 'general' ? `<span class="muy-tenue" style="font-size:12px">${esc(juegoNov(n.juego).nombre)}</span>` : ''}
      <h2>${esc(n.titulo || 'Título de la novedad')}</h2><div class="nv-texto">${formatoNov(n.texto) || '<p class="tenue">El texto aparece aquí.</p>'}</div></div></div>`;
    $('#nCuT', pn).textContent = `${String(n.titulo || '').length}/80`;
    $('#nCuX', pn).textContent = `${String(n.texto || '').length}/${max}`;
    const err = n.imagen && !httpsOk(n.imagen);
    $('#nErrImg', pn).textContent = err ? 'Sólo direcciones que empiecen con https://' : '';
    pn.querySelector('[data-n="imagen"]').classList.toggle('mal', !!err);
  };
  pn.addEventListener('input', e => {
    const c = e.target.dataset.n; if (!c || ro) return;
    n[c] = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
    if (c === 'juego') { const ok = (n.juego === 'general' ? d.etiquetas_general : d.etiquetas) || []; if (!ok.includes(n.etiqueta)) n.etiqueta = n.juego === 'general' ? ok[0] : (ok.includes('parche') ? 'parche' : ok[0]); $('#nEtq', pn).innerHTML = opcionesEtq(n); }
    previa();
  });
  previa();
  const ok = $('#nOk', pn);
  if (ok) ok.addEventListener('click', () => {
    const e = malo(); if (e) { toast({ t: 'Falta corregir algo', sub: esc(e), tipo: 'err' }); return; }
    n.titulo = n.titulo.trim();
    if (orig) N.lista[N.lista.indexOf(orig)] = n; else N.lista.unshift(n);
    if (n.juego !== 'general') N.juego = n.juego;
    cerrarCapa(); pintarNov();
    toast({ t: orig ? 'Cambio listo' : 'Novedad agregada', sub: 'Se ve en los launchers cuando toque «Publicar».', tipo: 'info' });
  });
  const q = $('#nQuitar', pn);
  if (q) q.addEventListener('click', () => confirmar({ titulo: '¿Quitar esta novedad?', ok: 'Quitar', icono: 'x', txt: `«${esc(orig.titulo)}» deja de verse en los launchers cuando publique.`,
    alAceptar: () => { N.lista.splice(N.lista.indexOf(orig), 1); pintarNov(); } }));
}
function publicarNov() {
  const N = S.nov; if (!N || N.publicando || !novSucio()) return;
  const mias = N.lista.filter(n => n.editable);
  confirmar({ titulo: '¿Publicar las novedades?', icono: 'send', peligro: false, ok: 'Publicar',
    txt: 'Llegan en vivo a los launchers de toda la red. Las novedades de juegos que no son suyos quedan como están.',
    alAceptar: async () => {
      N.publicando = true; pintarAccNov();
      const r = await api('novedades', { noticias: mias.map(n => { const x = JSON.parse(ser(n)); delete x.editable; return x; }), base: N.d.base });
      if (S.nov !== N) return;
      N.publicando = false;
      if (r.ok && !r.d.sin_servidor) { S.nov = nuevoNov(r.d, N.juego); pintarNov(); toast({ t: 'Novedades publicadas', sub: 'Los launchers ya las muestran. Quedó en la auditoría.' }); return; }
      if (r.status === 409) {
        toast({ t: 'Alguien publicó mientras usted editaba', sub: errTxt(r), tipo: 'err', ms: 10000 });
        const r2 = await api('novedades');
        if (S.nov === N && r2.ok) { S.nov = nuevoNov(r2.d, N.juego); pintarNov(); }
        return;
      }
      pintarAccNov();
      toast({ t: 'No se pudieron publicar', sub: r.d && r.d.sin_servidor ? esc(r.d.sin_servidor) : errTxt(r), tipo: 'err', ms: 9000 });
    } });
}
function accionNov(a) {
  const N = S.nov; if (!N) return;
  const k = a.dataset.k, n = k ? N.lista.find(x => x._k === k) : null;
  switch (a.dataset.accion) {
    case 'nov-juego': N.juego = a.dataset.j; pintarNov(); { const t = $(`[data-accion="nov-juego"][data-j="${a.dataset.j}"]`); if (t) t.focus(); } break;
    case 'nov-abrir': editarNov(k); break;
    case 'nov-nueva': editarNov(null, a.dataset.juego); break;
    case 'nov-fijar': if (n && n.editable) { n.fijada = !n.fijada; pintarNov(); const b = $(`[data-accion="nov-fijar"][data-k="${k}"]`); if (b) b.focus(); } break;
    case 'nov-ver': if (n && n.editable) { n.activo = !n.activo; pintarNov(); const b = $(`[data-accion="nov-ver"][data-k="${k}"]`); if (b) b.focus(); } break;
    case 'nov-publicar': publicarNov(); break;
    case 'nov-descartar': confirmar({ titulo: '¿Descartar los cambios?', icono: 'refresh', ok: 'Descartar', txt: 'Las novedades vuelven a lo que está publicado ahora.',
      alAceptar: () => { S.nov = nuevoNov(N.d, N.juego); pintarNov(); toast({ t: 'Cambios descartados', tipo: 'info' }); } }); break;
  }
}

/* ══════════════════════════════════════════════════════════════════════════════════════════════
   ★ 20-nov · TORNEOS — en la gestión de cada juego (#/j/<juego>/<live|test>/torneos), al lado de Tablero y Personas.
   Los torneos viven en el SERVER DEL JUEGO (documentacion/TORNEOS.md del R2Beat 2013): aquí se crean, se mueven de
   estado (borrador → votando → inscripción → en curso → terminado · o cancelado) y se carga la llave a mano.
   El juego es el juez de las reglas: su error se muestra tal cual. Sin la acción «torneos» la pestaña es de sólo lectura.
   ══════════════════════════════════════════════════════════════════════════════════════════════ */
JC_TABS.torneos = ['Torneos', 'trophy'];
G_TABS.push('torneos');
const T_ESTADO = { borrador: ['Borrador', '', 'box'], votando: ['Votando la hora', 'violeta', 'clock'], inscripcion: ['Inscripción abierta', 'cian', 'users'],
  en_curso: ['En curso', 'rosa', 'play'], terminado: ['Terminado', 'oro', 'trophy'], cancelado: ['Cancelado', 'rojo', 'x'] };
const T_ORDEN = ['en_curso', 'inscripcion', 'votando', 'borrador', 'terminado', 'cancelado'];
const T_MODO = { solo: ['Solo', 'user'], pareja: ['Pareja', 'users'], circulo: ['Círculo', 'circles'] };
const T_ANTES = ['borrador', 'votando', 'inscripcion'];           // se puede inscribir / quitar / cambiar cupo y horas
const T_LLAVE = ['en_curso', 'terminado'];
const nuevoT = d => ({ d, sel: null, t: Date.now(), cargando: false, firma: JSON.stringify(d.servidor || null) });
const listaT = J => ((J.t && J.t.d.servidor && J.t.d.servidor.torneos) || []).filter(t => t && t.id != null);
const puedeT = J => !!(J.t && J.t.d.puede);
const tSel = J => { const l = listaT(J); return l.find(t => String(t.id) === String(J.t.sel)) || null; };
const ordenT = l => l.slice().sort((a, b) => (T_ORDEN.indexOf(a.estado) - T_ORDEN.indexOf(b.estado)) || ((Number(a.fecha) || Number(((a.horas || [])[0] || {}).t) || 9e9) - (Number(b.fecha) || Number(((b.horas || [])[0] || {}).t) || 9e9)));
const pillT = e => { const [t, c, i] = T_ESTADO[e] || [e || '—', '', 'info']; return `<span class="chip ${c}">${ic(i, 's14')}${esc(t)}</span>`; };
const modoT = m => { const [t, i] = T_MODO[m] || [m || '—', 'trophy']; return `<span class="chip">${ic(i, 's14')}${esc(t)}</span>`; };
/* las horas propuestas llegan como [{t, votos}] (o [epoch] en una versión vieja): siempre se lee de la misma forma */
const horasT = t => (Array.isArray(t.horas) ? t.horas : []).map(h => (typeof h === 'object' && h ? { t: Number(h.t), votos: Number(h.votos) || 0 } : { t: Number(h), votos: 0 })).filter(h => h.t > 0);
const quienTxt = q => esc(String(q || '').replace(/^coordinador:/, '')) || 'alguien';
const cambioTxt = x => (x && x.cambiado ? `Cambiado por ${quienTxt(x.quien)} · ${typeof x.cambiado === 'number' || /^\d{9,11}$/.test(String(x.cambiado)) ? haceSeg(x.cambiado) : fechaTxt(x.cambiado)}` : '');
const nombreRondaT = n => ({ 1: 'Final', 2: 'Semifinal', 4: 'Cuartos', 8: 'Octavos', 16: 'Dieciseisavos' }[n] || `Ronda de ${n * 2}`);
function insDe(t) { const m = {}; (t.inscritos || []).forEach(x => { m[String(x.id)] = x; }); return m; }
const nomIns = (t, x) => (!x ? '' : t.modo === 'pareja' && x.pareja_nombre ? `${x.nombre} + ${x.pareja_nombre}` : x.nombre || `#${x.id}`);
/* la llave: rondas[r] = los cruces de esa ronda, por idx */
function rondasT(t) {
  const rs = [];
  (t.cruces || []).forEach(c => { const r = Number(c.ronda) || 0; (rs[r] = rs[r] || [])[Number(c.idx) || 0] = c; });
  for (let r = 0; r < rs.length; r++) { rs[r] = rs[r] || []; const n = Math.max(1, (rs[0].length || 1) >> r); for (let i = 0; i < n; i++) rs[r][i] = rs[r][i] || { ronda: r, idx: i, a: null, b: null, ganador: null }; }
  return rs;
}
/* el juego pide `forzar` cuando hay resultados que dependen (hoy: un 400 que lo dice; también un 409 o `{forzar: true}`) */
const pideForzar = r => !r.ok && (r.status === 409 || !!(r.d && (r.d.forzar || r.d.pide_forzar)) || /\bforzar\b/i.test(String((r.d && r.d.error) || '')));
const esLibre = (c, r) => r === 0 && (c.a == null) !== (c.b == null);
const ganadorDe = c => (c.ganador === 'a' ? c.a : c.ganador === 'b' ? c.b : null);
const perdedorDe = c => (c.ganador === 'a' ? c.b : c.ganador === 'b' ? c.a : null);

async function cargarTorneos(J, auto) {
  if (!J.t || J.t.cargando) return;
  J.t.cargando = true;
  const r = await api(`torneos?juego=${encodeURIComponent(J.jid)}&entorno=${J.env}`);
  J.t.cargando = false;
  if (S.jc !== J || !r.ok) { if (!auto && S.jc === J && !r.ok) toast({ t: 'No se pudieron leer los torneos', sub: errTxt(r), tipo: 'err' }); return; }
  const firma = JSON.stringify(r.d.servidor || null), igual = firma === J.t.firma && r.d.puede === J.t.d.puede;
  J.t.d = r.d; J.t.firma = firma; J.t.t = Date.now();
  if (J.tab !== 'torneos') return;
  if (!igual && !capas.innerHTML) pintarTorneos(J);
  const a = $('#tAct'); if (a) a.textContent = 'Actualizado ahora';
}
/* un cambio: va al juego, y si sale bien se relee todo (el juego es la verdad) */
async function tPost(J, cuerpo) {
  const r = await api('torneos', Object.assign({ juego: J.jid, entorno: J.env }, cuerpo));
  if (r.ok && S.jc === J) await cargarTorneos(J, true);
  return r;
}
function accT(J) {
  const n = suciasJc(J).length, sucias = n ? `<span class="chip oro" title="En el contenido del launcher">${ic('clock', 's14')}${n} sin publicar</span>` : '';
  return `${sucias}<span class="tenue g-act" id="tAct"></span>
    <button type="button" class="btn icono fantasma" data-accion="t-recargar" aria-label="Actualizar ahora" title="Actualizar ahora (se actualiza solo cada 20 s)">${ic('refresh', 's16')}</button>
    ${puedeT(J) ? `<button type="button" class="btn prim" data-accion="t-nuevo">${ic('plus', 's16')}Nuevo torneo</button>` : `<span class="chip" title="Lo asigna un ADMIN">${ic('lock', 's14')}Sólo lectura</span>`}`;
}
function edTorneos(J) {
  const T = J.t, l = ordenT(listaT(J));
  if (!T.sel || !l.some(t => String(t.id) === String(T.sel))) T.sel = l.length ? l[0].id : null;
  const avisos = [];
  if (!T.d.servidor && T.d.sin_servidor) avisos.push(`<div class="conclusion mirar">${ic('info', 's20')}<div>${esc(T.d.sin_servidor)}</div></div>`);
  if (T.d.servidor && !T.d.puede) avisos.push(`<div class="conclusion mirar">${ic('lock', 's20')}<div>Su cuenta puede mirar los torneos de este juego, pero no manejarlos.<small>Lo asigna un ADMIN («Permisos» del equipo, en La red).</small></div></div>`);
  if (!T.d.servidor) return `<div id="tTab" role="tabpanel" aria-labelledby="jcTab-torneos" class="t-tab">${avisos.join('')}</div>`;
  const fila = t => { const hs = horasT(t), n = t.ocupados != null ? Number(t.ocupados) : (t.inscritos || []).length;
    const cuando = t.fecha ? fechaEpoch(t.fecha) : hs.length > 1 ? `Se vota entre ${hs.length} horas` : hs.length ? fechaEpoch(hs[0].t) : 'Sin hora todavía';
    return `<li><button type="button" class="t-item ${String(t.id) === String(T.sel) ? 'sel' : ''}" data-accion="t-sel" data-id="${esc(t.id)}" aria-pressed="${String(t.id) === String(T.sel)}">
      <span class="t-item-n"><b>${esc(t.nombre)}</b>${pillT(t.estado)}</span>
      <span class="t-item-d">${ic(T_MODO[t.modo] ? T_MODO[t.modo][1] : 'trophy', 's14')}${esc((T_MODO[t.modo] || [t.modo])[0])} · ${ic('clock', 's14')}${cuando} · ${n}/${Number(t.cupo) || '—'}</span></button></li>`; };
  const t = tSel(J);
  return `<div id="tTab" role="tabpanel" aria-labelledby="jcTab-torneos" class="t-tab">${avisos.join('')}
    <div class="t-grid">
      <section class="caja t-lista" aria-labelledby="tLista"><div class="caja-cab"><h3 id="tLista">${ic('trophy', 's16')}Torneos<span class="n">${l.length}</span></h3><span class="sub">todos, también los borradores</span></div>
        ${l.length ? `<ul class="t-items">${l.map(fila).join('')}</ul>` : `<div class="caja-cuerpo">${vacio('Todavía no hay torneos', puedeT(J) ? 'Cree el primero: empieza como borrador y sólo lo ve el equipo hasta que abra la votación o la inscripción.' : 'Cuando el equipo cree uno, aparece aquí.', puedeT(J) ? `<button type="button" class="btn chico prim" data-accion="t-nuevo">${ic('plus', 's14')}Nuevo torneo</button>` : '')}</div>`}</section>
      <div class="t-det" id="tDet">${t ? detalleT(J, t) : ''}</div>
    </div></div>`;
}
function pintarTorneos(J, foco) {
  const c = $('#jcCuerpo'); if (!c || J.tab !== 'torneos') return;
  const y = window.scrollY, f = foco || (document.activeElement && document.activeElement.dataset && document.activeElement.dataset.accion && c.contains(document.activeElement)
    ? `[data-accion="${document.activeElement.dataset.accion}"]${document.activeElement.dataset.id ? `[data-id="${CSS.escape(document.activeElement.dataset.id)}"]` : ''}${document.activeElement.dataset.r ? `[data-r="${document.activeElement.dataset.r}"][data-i="${document.activeElement.dataset.i}"]` : ''}` : null);
  c.innerHTML = edTorneos(J);
  window.scrollTo(0, y);
  if (f) { const e = $(f, c); if (e) e.focus({ preventScroll: true }); }
}
/* los botones de estado, en el orden natural: el primero es el paso que sigue */
function botonesT(J, t) {
  if (!puedeT(J)) return '';
  const b = (acc, icono, txt, cls = 'btn chico', extra = '') => `<button type="button" class="${cls}" data-accion="${acc}" data-id="${esc(t.id)}" ${extra}>${ic(icono, 's14')}${txt}</button>`;
  const hs = horasT(t), out = [];
  if (t.estado === 'borrador') { if (hs.length > 1) out.push(b('t-votacion', 'clock', 'Abrir votación', 'btn chico prim')); out.push(b('t-inscripcion', 'users', 'Abrir inscripción', hs.length > 1 ? 'btn chico' : 'btn chico prim')); }
  if (t.estado === 'votando') { out.push(b('t-hora', 'clock', 'Fijar hora', 'btn chico prim')); out.push(b('t-inscripcion', 'users', 'Abrir inscripción')); }
  if (t.estado === 'inscripcion') { out.push(b('t-llave', 'sword', 'Cerrar inscripción y armar la llave', 'btn chico prim')); out.push(b('t-hora', 'clock', t.fecha ? 'Cambiar la hora' : 'Fijar hora')); }
  if (t.estado !== 'cancelado') out.push(b('t-editar', 'box', 'Editar'));
  if (t.estado === 'cancelado') out.push(b('t-borrador', 'refresh', 'Volver a borrador', 'btn chico prim'));
  else if (t.estado !== 'terminado') out.push(b('t-cancelar', 'x', 'Cancelar torneo', 'btn chico peligro'));
  return `<div class="t-acc" role="group" aria-label="Acciones del torneo">${out.join('')}</div>`;
}
function detalleT(J, t) {
  const hs = horasT(t), n = t.ocupados != null ? Number(t.ocupados) : (t.inscritos || []).length, cupo = Number(t.cupo) || 0, cambio = cambioTxt(t);
  const cuando = t.fecha ? `<b>${fechaEpoch(t.fecha)}</b>` : hs.length > 1 ? `Se vota entre <b>${hs.length}</b> horas` : hs.length ? `<b>${fechaEpoch(hs[0].t)}</b> <span class="tenue">(propuesta)</span>` : '<span class="tenue">Sin hora todavía</span>';
  const llave = T_LLAVE.includes(t.estado) && (t.cruces || []).length;
  return `<section class="caja t-cab-det" aria-labelledby="tTit"><div class="caja-cuerpo">
      <div class="t-tit"><h2 id="tTit">${esc(t.nombre)}</h2><span class="t-pills">${pillT(t.estado)}${modoT(t.modo)}</span></div>
      <div class="t-datos"><span>${ic('clock', 's14')}${cuando}</span><span>${ic('users', 's14')}<b>${n}</b>${cupo ? ` de ${cupo}` : ''} ${t.modo === 'circulo' ? 'círculos' : t.modo === 'pareja' ? 'inscritos (parejas)' : 'inscritos'}</span><span class="tenue">#${esc(t.id)}</span></div>
      ${t.info ? `<p class="t-info">${esc(t.info)}</p>` : ''}
      ${cambio ? `<p class="tenue t-cambio">${ic('history', 's14')}${cambio}</p>` : ''}
      ${t.estado === 'borrador' ? `<p class="tenue g-nota">${ic('eye', 's14')} Borrador: sólo lo ve el equipo. Los jugadores lo ven al abrir la votación o la inscripción.</p>` : ''}
      ${botonesT(J, t)}</div></section>
    ${llave ? llaveT(J, t) : ''}
    ${T_LLAVE.includes(t.estado) ? podioT(J, t) : ''}
    ${hs.length > 1 || (hs.length && t.estado === 'votando') ? votosT(J, t, hs) : ''}
    ${inscritosT(J, t)}`;
}
function votosT(J, t, hs) {
  const tot = hs.reduce((a, h) => a + h.votos, 0), max = Math.max(0, ...hs.map(h => h.votos));
  return `<section class="caja" aria-labelledby="tVot"><div class="caja-cab"><h3 id="tVot">${ic('clock', 's16')}La votación de la hora</h3><span class="sub">${tot} ${tot === 1 ? 'voto' : 'votos'} · en la hora de su navegador</span></div>
    <div class="caja-cuerpo"><ul class="t-votos">${hs.map((h, i) => `<li class="${t.fecha && Number(t.fecha) === h.t ? 'elegida' : ''}"><span class="t-v-h">${fechaEpoch(h.t)}${t.fecha && Number(t.fecha) === h.t ? ' <span class="chip verde">Elegida</span>' : h.votos && h.votos === max ? ' <span class="chip violeta">La más votada</span>' : ''}</span>
      <span class="t-v-barra" role="img" aria-label="${h.votos} votos"><i style="width:${tot ? (100 * h.votos / tot).toFixed(1) : 0}%"></i></span><b class="num">${h.votos}</b><span class="sr"> votos para la opción ${i + 1}</span></li>`).join('')}</ul></div></section>`;
}
function inscritosT(J, t) {
  const ent = Array.isArray(t.entrantes) ? t.entrantes.map(String) : null;
  const ins = (t.inscritos || []).filter(x => t.modo !== 'pareja' || !ent || !x.pareja_ok || ent.includes(String(x.id))), quitar = puedeT(J) && T_ANTES.includes(t.estado);
  const orden = ins.slice().sort((a, b) => (Number(a.semilla) || 1e9) - (Number(b.semilla) || 1e9) || String(a.cuando || '').localeCompare(String(b.cuando || '')));
  const nota = t.estado === 'inscripcion' || t.estado === 'votando' ? (() => { const ok = ent ? ent.length : ins.filter(x => t.modo !== 'pareja' || x.pareja_ok !== 0 && x.pareja_ok !== false).length, s = ok > 1 ? 2 ** Math.ceil(Math.log2(ok)) : 2;
    return `<p class="tenue g-nota">${ic('sword', 's14')} La llave se arma al cerrar la inscripción, en orden de llegada${ok > 1 ? `: con ${ok} sería de ${s}${s - ok ? ` y ${s - ok} ${s - ok === 1 ? 'pasa' : 'pasan'} directo (libre)` : ''}` : ''}.${t.modo === 'pareja' ? ' Sólo entran las parejas confirmadas.' : ''}</p>`; })() : '';
  return `<section class="caja" aria-labelledby="tIns"><div class="caja-cab"><h3 id="tIns">${ic('users', 's16')}Inscritos<span class="n">${ins.length}</span></h3><span class="sub">${t.modo === 'circulo' ? 'un círculo por inscripción' : t.modo === 'pareja' ? 'el que se inscribe nombra a su compañero' : 'un personaje por cuenta'}</span></div>
    <div class="caja-cuerpo">${nota}${orden.length ? `<ul class="t-ins">${orden.map((x, i) => `<li>${x.semilla ? `<span class="t-sem" title="Semilla">${Number(x.semilla)}</span>` : `<span class="t-sem tenue">${i + 1}</span>`}${ava(x.nombre || '?', t.modo === 'circulo' ? 'cuad' : '')}
      <span class="t-ins-n"><b>${esc(nomIns(t, x))}</b>${t.modo === 'pareja' && x.pareja_nombre && (x.pareja_ok === 0 || x.pareja_ok === false) ? ' <span class="chip oro">Falta que confirme</span>' : ''}${x.circulo_nombre && t.modo !== 'circulo' ? ` <span class="tenue">· ${esc(x.circulo_nombre)}</span>` : ''}${x.cuando ? `<small class="tenue">${cuandoTxt(x.cuando)}</small>` : ''}</span>
      ${quitar ? `<button type="button" class="btn chico fantasma" data-accion="t-quitar" data-id="${esc(t.id)}" data-ins="${esc(x.id)}" aria-label="Quitar a ${esc(nomIns(t, x))} del torneo">${ic('x', 's14')}Quitar</button>` : ''}</li>`).join('')}</ul>` : '<p class="tenue g-nada">Todavía no se inscribió nadie.</p>'}</div></section>`;
}
/* ══════════════ la LLAVE: una columna por ronda, de izquierda a derecha, y el campeón al final ══════════════ */
const TW = 184, TH = 60, TFILA = 14, TCOL = TW + 36, TCAB = 34, TCAMP = 96;
function llaveT(J, t) {
  const rs = rondasT(t), R = rs.length, ins = insDe(t), n0 = Math.max(1, rs[0].length), alto = n0 * (TH + TFILA);
  const final = rs[R - 1][0], camp = final && ganadorDe(final) != null ? ins[String(ganadorDe(final))] : null;
  const pos = (r, i) => { const n = Math.max(1, n0 >> r); return { x: r * TCOL, y: TCAB + (i + 0.5) * (alto / n) - TH / 2 }; };
  let html = '', lineas = '', oro = '';
  rs.forEach((cr, r) => {
    html += `<div class="t-rcab" style="left:${r * TCOL}px;width:${TW}px">${nombreRondaT(cr.length)}</div>`;
    cr.forEach((c, i) => {
      const p = pos(r, i), libre = esLibre(c, r), vivo = c.estado === 'jugando';
      const lado = (k, idIns) => {
        if (idIns == null) return `<span class="t-lado ${libre ? 'libre' : 'tbd'}">${libre ? `${ic('right', 's14')}Libre · pasa directo` : 'Por definir'}</span>`;
        const x = ins[String(idIns)], g = c.ganador === k && !libre, pe = c.ganador && c.ganador !== k;
        return `<span class="t-lado ${g ? 'gana' : ''} ${pe ? 'pierde' : ''}"><span class="t-sem">${x && x.semilla ? Number(x.semilla) : ''}</span><span class="t-nom">${esc(x ? nomIns(t, x) : `#${idIns}`)}</span>${g ? ic('check', 's14') : ''}</span>`;
      };
      const cls = `t-cruce${vivo ? ' vivo' : ''}${c.ganador ? ' listo' : ''}${libre ? ' es-libre' : ''}`, st = `left:${p.x}px;top:${p.y}px;width:${TW}px;height:${TH}px`;
      const dentro = `${lado('a', c.a)}${lado('b', c.b)}${c.cancion ? `<span class="t-mus" title="Canción: ${esc(c.cancion)}">${ic('music', 's14')}</span>` : ''}${vivo ? '<span class="t-vivo">EN JUEGO</span>' : ''}`;
      const nombre = `${nombreRondaT(cr.length)}, cruce ${i + 1}: ${c.a != null ? esc(nomIns(t, ins[String(c.a)])) : 'por definir'} contra ${c.b != null ? esc(nomIns(t, ins[String(c.b)])) : 'por definir'}${c.ganador ? `, ganó ${esc(nomIns(t, ins[String(ganadorDe(c))]))}` : ''}`;
      html += libre ? `<div class="${cls}" style="${st}" role="group" aria-label="${nombre}">${dentro}</div>`
        : `<button type="button" class="${cls}" style="${st}" data-accion="t-cruce" data-id="${esc(t.id)}" data-r="${r}" data-i="${i}" aria-label="${nombre}. Abrir el cruce">${dentro}</button>`;
      /* la línea al cruce siguiente (o al campeón): dorada si este cruce ya tiene ganador */
      /* (la final baja al campeón, que va debajo de ella: así la llave entra a lo ancho) */
      const x1 = p.x + TW, y1 = p.y + TH / 2, q = r < R - 1 ? pos(r + 1, i >> 1) : null, xm = x1 + 18;
      const d = q ? `M${x1} ${y1}H${xm}V${q.y + TH / 2}H${q.x}` : `M${p.x + TW / 2} ${p.y + TH}V${p.y + TH + 22}`;
      if (c.ganador) oro += `<path class="t-ln oro" d="${d}"/>`; else lineas += `<path class="t-ln${vivo ? ' vivo' : ''}" d="${d}"/>`;
    });
  });
  const pf = pos(R - 1, 0), ancho = (R - 1) * TCOL + TW + 12, altoTot = Math.max(TCAB + alto + 10, pf.y + TH + 22 + TCAMP);
  html += `<div class="t-campeon ${camp ? '' : 'nadie'}" style="left:${pf.x + (TW - 150) / 2}px;top:${pf.y + TH + 22}px">${ic('trophy', 's20')}<small>CAMPEÓN</small><b>${camp ? esc(nomIns(t, camp)) : 'Por definir'}</b></div>`;
  return `<section class="caja t-llave-caja" aria-labelledby="tLla"><div class="caja-cab"><h3 id="tLla">${ic('sword', 's16')}La llave</h3><span class="sub">${puedeT(J) && t.estado === 'en_curso' ? 'toque un cruce para cargar quién ganó, la canción o si se está jugando' : 'fija desde que se cerró la inscripción'}</span></div>
    <div class="t-llave" tabindex="-1"><div class="t-escena" style="width:${ancho}px;height:${altoTot}px"><svg width="${ancho}" height="${altoTot}" aria-hidden="true">${lineas}${oro}</svg>${html}</div></div></section>`;
}
function podioT(J, t) {
  const ins = insDe(t), p = t.podio || {}, rs = rondasT(t), R = rs.length;
  const de = id => (id != null && ins[String(id)] ? esc(nomIns(t, ins[String(id)])) : null);
  /* los candidatos al 3.º: los que perdieron una semifinal (si no, cualquiera que no sea 1.º ni 2.º) */
  const semis = R >= 2 ? rs[R - 2].map(perdedorDe).filter(x => x != null) : [];
  const cand = (semis.length ? semis : (t.inscritos || []).map(x => x.id)).filter(x => String(x) !== String(p.primero) && String(x) !== String(p.segundo));
  const sel = puedeT(J) && R >= 2 && t.estado !== 'cancelado' ? `<label class="t-tercero"><span class="lab">Tercer puesto</span><span class="campo"><select data-accion-cambio="t-tercero" data-id="${esc(t.id)}" aria-label="Tercer puesto">
      <option value="">— Sin tercer puesto —</option>${cand.map(x => `<option value="${esc(x)}" ${String(x) === String(p.tercero) ? 'selected' : ''}>${de(x) || '#' + esc(x)}</option>`).join('')}</select></span>
      <small class="tenue">No hay partido por el 3.º: lo marca el staff (por ejemplo, el que perdió la semifinal con el mejor tiempo).</small></label>` : '';
  const caja = (k, txt, cls) => `<div class="t-pod ${cls}${de(p[k]) ? '' : ' nadie'}">${ic('trophy', 's20')}<span>${txt}</span><b>${de(p[k]) || 'Por definir'}</b></div>`;
  return `<section class="caja t-podio-caja" aria-labelledby="tPod"><div class="caja-cab"><h3 id="tPod">${ic('trophy', 's16')}${t.estado === 'terminado' ? 'El podio' : 'El podio, hasta ahora'}</h3>${t.estado === 'terminado' ? '<span class="sub">el torneo terminó: así lo ven los jugadores</span>' : ''}</div>
    <div class="caja-cuerpo"><div class="t-podio">${caja('segundo', '2.º', 'plata')}${caja('primero', '1.º', 'oro')}${caja('tercero', '3.º', 'bronce')}</div>${sel}</div></section>`;
}

/* ══════════════ los clics de la pestaña ══════════════ */
function accionT(a) {
  const J = S.jc; if (!J || !J.t) return;
  const k = a.dataset.accion, t = listaT(J).find(x => String(x.id) === String(a.dataset.id));
  if (k === 't-recargar') { cargarTorneos(J); return; }
  if (k === 't-sel') { J.t.sel = a.dataset.id; pintarTorneos(J, `[data-accion="t-sel"][data-id="${CSS.escape(a.dataset.id)}"]`); if (window.innerWidth < 960) { const d = $('#tDet'); if (d) d.scrollIntoView({ behavior: 'smooth', block: 'start' }); } return; }
  if (!puedeT(J)) return;
  if (k === 't-nuevo') { formTorneo(J, null); return; }
  if (!t) return;
  const nom = `<b>${esc(t.nombre)}</b>`;
  const estado = (estadoNuevo, titulo, txt, ok, peligro, listo) => confirmar({ titulo, txt, ok, peligro, icono: peligro ? 'alert' : 'trophy', alAceptar: async () => {
    const r = await tPost(J, { accion: 'estado', torneo: t.id, estado: estadoNuevo });
    if (!r.ok) { toast({ t: 'El juego no lo dejó', sub: errTxt(r), tipo: 'err', ms: 9000 }); return; }
    pintarTorneos(J); toast({ t: listo, sub: 'Quedó en la auditoría.', tipo: J.env === 'test' ? 'test' : 'ok' });
  } });
  switch (k) {
    case 't-editar': formTorneo(J, t); break;
    case 't-votacion': estado('votando', '¿Abrir la votación?', `Los jugadores ven ${nom} en el launcher y votan la hora entre las ${horasT(t).length} propuestas. También se pueden inscribir.`, 'Abrir votación', false, 'Votación abierta'); break;
    case 't-inscripcion': estado('inscripcion', '¿Abrir la inscripción?', `Los jugadores ven ${nom} en el launcher y se pueden inscribir.${t.fecha ? '' : horasT(t).length > 1 ? ' <b>Todavía no tiene hora fija</b>: conviene fijarla antes con «Fijar hora».' : ''}`, 'Abrir inscripción', false, 'Inscripción abierta'); break;
    case 't-llave': { const n = Array.isArray(t.entrantes) ? t.entrantes.length : (t.inscritos || []).length;
      estado('en_curso', '¿Cerrar la inscripción y armar la llave?', `La llave de ${nom} queda <b>FIJA</b> con ${t.modo === 'pareja' ? `las ${n} parejas confirmadas` : t.modo === 'circulo' ? `los ${n} círculos` : `los ${n} inscritos`}, en orden de llegada (los que sobran para una llave exacta pasan directo). Después ya no se inscribe nadie ni se cambian el cupo ni las horas.`, 'Cerrar y armar la llave', true, 'La llave está armada'); break; }
    case 't-cancelar': estado('cancelado', '¿Cancelar el torneo?', `${nom} deja de verse en el launcher. Los inscritos y los resultados quedan guardados en el juego.`, 'Cancelar torneo', true, 'Torneo cancelado'); break;
    case 't-borrador': estado('borrador', '¿Volver a borrador?', `${nom} vuelve a ser un borrador: sólo lo ve el equipo.`, 'Volver a borrador', false, 'Volvió a borrador'); break;
    case 't-hora': formHora(J, t); break;
    case 't-quitar': { const x = (t.inscritos || []).find(y => String(y.id) === String(a.dataset.ins)); if (!x) break;
      confirmar({ titulo: `¿Quitar a ${esc(nomIns(t, x))}?`, ok: 'Quitar', txt: `Sale de ${nom}. Se puede volver a inscribir mientras la inscripción siga abierta.`, alAceptar: async () => {
        const r = await tPost(J, { accion: 'quitar', torneo: t.id, ins_id: x.id });
        if (!r.ok) { toast({ t: 'No se pudo quitar', sub: errTxt(r), tipo: 'err', ms: 9000 }); return; }
        pintarTorneos(J); toast({ t: `${esc(nomIns(t, x))} ya no está en el torneo`, sub: 'Quedó en la auditoría.' }); } }); break; }
    case 't-cruce': formCruce(J, t, Number(a.dataset.r), Number(a.dataset.i)); break;
  }
}
async function cambioTercero(el) {
  const J = S.jc; if (!J || !J.t || !puedeT(J)) return;
  el.disabled = true;
  const r = await tPost(J, { accion: 'tercero', torneo: Number(el.dataset.id) || el.dataset.id, ins_id: el.value === '' ? null : Number(el.value) || el.value });
  el.disabled = false;
  if (!r.ok) { toast({ t: 'No se pudo marcar el tercer puesto', sub: errTxt(r), tipo: 'err', ms: 9000 }); pintarTorneos(J); return; }
  pintarTorneos(J, '[data-accion-cambio="t-tercero"]');
  toast({ t: el.value === '' ? 'Sin tercer puesto' : 'Tercer puesto marcado', sub: 'Quedó en la auditoría.' });
}

/* ══════════════ crear o editar un torneo ══════════════ */
function formTorneo(J, t) {
  const nuevo = !t, fijo = t && !T_ANTES.includes(t.estado);
  const hs = t ? horasT(t).map(h => h.t) : [Math.ceil(Date.now() / 3600000 + 48) * 3600];
  let modo = t ? t.modo : 'solo';
  const filaHora = (v, i) => `<div class="t-hora-f"><label class="campo"><span class="sr">Hora ${i + 1}</span><input type="datetime-local" data-hora value="${v ? isoLocal(new Date(v * 1000)) : ''}"${fijo ? ' disabled' : ''}></label>${fijo ? '' : `<button type="button" class="btn icono chico fantasma" data-t-quitar-hora aria-label="Quitar la hora ${i + 1}" title="Quitar">${ic('x', 's14')}</button>`}</div>`;
  const pn = abrirCapa(`<div class="modal ancho" role="dialog" aria-modal="true" aria-labelledby="tfTit">
    <div class="modal-cab"><span class="ic" style="background:rgba(227,187,103,.12);color:var(--gold)">${ic('trophy', 's20')}</span><div><h2 id="tfTit">${nuevo ? 'Nuevo torneo' : `Editar «${esc(t.nombre)}»`}</h2><p>${nuevo ? 'Empieza como borrador: sólo lo ve el equipo hasta abrir la votación o la inscripción.' : fijo ? 'La llave ya está fija: sólo se cambian el nombre y la información.' : 'Los cambios llegan en vivo al launcher.'}</p></div></div>
    <div class="modal-cuerpo t-form">
      <label class="lc-campo"><span class="lab">Nombre</span><span class="campo"><input id="tfNom" maxlength="60" value="${t ? esc(t.nombre) : ''}" placeholder="Por ejemplo: Copa de Navidad" autocomplete="off" autofocus></span></label>
      <div class="t-form-2">
        <div class="lc-campo"><span class="lab" id="tfModoL">Modo</span><div class="seg" role="group" aria-labelledby="tfModoL">${Object.entries(T_MODO).map(([k, [txt, i]]) => `<button type="button" data-t-modo="${k}" aria-pressed="${modo === k}"${nuevo ? '' : ' disabled'}>${ic(i, 's14')}${txt}</button>`).join('')}</div>${nuevo ? '' : '<small class="tenue">El modo no se cambia después de crearlo.</small>'}</div>
        <label class="lc-campo"><span class="lab">Cupo</span><span class="campo t-cupo"><input id="tfCupo" type="number" min="2" max="32" step="1" inputmode="numeric" value="${t ? Number(t.cupo) || 8 : 8}"${fijo ? ' disabled' : ''}></span><small class="tenue" id="tfCupoTxt"></small></label>
      </div>
      <div class="lc-campo"><span class="lab">Horas propuestas <span class="tenue" style="text-transform:none;letter-spacing:0;font-weight:500">· en la hora de su navegador</span></span>
        <div id="tfHoras" class="t-horas">${hs.map(filaHora).join('')}</div>
        ${fijo ? '' : `<div class="t-horas-pie"><button type="button" class="btn chico" id="tfMasHora">${ic('plus', 's14')}Agregar otra hora</button><small class="tenue">De 1 a 4. Con más de una, los jugadores votan.</small></div>`}</div>
      <label class="g-area"><span class="lab">Información <span class="tenue" style="text-transform:none;letter-spacing:0;font-weight:500">· opcional, la ve el jugador</span></span><textarea class="area" id="tfInfo" maxlength="300" rows="3" placeholder="Por ejemplo: canciones de nivel 6 a 8, premio para el podio…">${t ? esc(t.info || '') : ''}</textarea></label>
      <div class="cuenta-txt"><span id="tfErr" style="color:var(--red)" role="alert"></span><span id="tfN">${t ? (t.info || '').length : 0}/300</span></div>
    </div>
    <div class="modal-pie"><button type="button" class="btn" data-accion="cerrar-capa">Cancelar</button><button type="button" class="btn prim" id="tfOk">${ic(nuevo ? 'plus' : 'check', 's16')}${nuevo ? 'Crear borrador' : 'Guardar'}</button></div></div>`);
  const err = m => { $('#tfErr', pn).textContent = m; };
  const cupoTxt = () => { const c = Number($('#tfCupo', pn).value), s = c > 1 ? 2 ** Math.ceil(Math.log2(c)) : 0; $('#tfCupoTxt', pn).textContent = c >= 2 && c <= 32 ? `Llave de hasta ${s}${s !== c ? ` (si se llena, ${s - c} ${s - c === 1 ? 'pasa' : 'pasan'} directo)` : ''}.` : 'De 2 a 32.'; };
  const pie = () => { const n = $$('[data-hora]', pn).length, b = $('#tfMasHora', pn); if (b) b.disabled = n >= 4; $$('[data-t-quitar-hora]', pn).forEach(x => { x.disabled = n <= 1; }); };
  cupoTxt(); pie();
  $('#tfCupo', pn).addEventListener('input', () => { cupoTxt(); err(''); });
  $('#tfInfo', pn).addEventListener('input', e => { $('#tfN', pn).textContent = `${e.target.value.length}/300`; });
  pn.addEventListener('click', async e => {
    const m = e.target.closest('[data-t-modo]'); if (m && !m.disabled) { modo = m.dataset.tModo; $$('[data-t-modo]', pn).forEach(x => x.setAttribute('aria-pressed', x === m)); return; }
    const q = e.target.closest('[data-t-quitar-hora]'); if (q && !q.disabled) { q.closest('.t-hora-f').remove(); pie(); return; }
    if (e.target.closest('#tfMasHora')) { const l = $$('[data-hora]', pn), ult = l.length ? new Date(l[l.length - 1].value).getTime() / 1000 : 0;
      $('#tfHoras', pn).insertAdjacentHTML('beforeend', filaHora(ult > 0 ? ult + 3600 : Math.ceil(Date.now() / 3600000 + 48) * 3600, l.length)); pie(); const n = $$('[data-hora]', pn).pop(); if (n) n.focus(); return; }
    if (!e.target.closest('#tfOk')) return;
    const nombre = $('#tfNom', pn).value.trim(), cupo = Number($('#tfCupo', pn).value), info = $('#tfInfo', pn).value.trim();
    const horas = $$('[data-hora]', pn).map(x => (x.value ? Math.floor(new Date(x.value).getTime() / 1000) : NaN));
    if (!nombre) { err('Escriba el nombre del torneo.'); $('#tfNom', pn).focus(); return; }
    if (!fijo && (!Number.isInteger(cupo) || cupo < 2 || cupo > 32)) { err('El cupo va de 2 a 32.'); $('#tfCupo', pn).focus(); return; }
    if (!fijo && (!horas.length || horas.some(h => !Number.isFinite(h)))) { err('Complete cada hora (día y hora), o quite la que sobra.'); return; }
    if (!fijo && new Set(horas).size !== horas.length) { err('Hay dos horas iguales.'); return; }
    const cuerpo = nuevo ? { accion: 'crear', nombre, modo, cupo, horas: horas.slice().sort((a, b) => a - b), info }
      : Object.assign({ accion: 'editar', torneo: t.id, nombre, info }, fijo ? {} : { cupo, horas: horas.slice().sort((a, b) => a - b) });
    const b = $('#tfOk', pn); b.disabled = true;
    const r = await tPost(J, cuerpo);
    b.disabled = false;
    if (!r.ok) { err((r.d && r.d.error) || `Error ${r.status}`); return; }
    cerrarCapa();
    if (nuevo) { const id = (r.d.torneo && r.d.torneo.id) || r.d.id; const l = listaT(J); J.t.sel = id != null ? id : (l.find(x => x.nombre === nombre && x.estado === 'borrador') || {}).id || J.t.sel; }
    pintarTorneos(J);
    toast({ t: nuevo ? `Borrador creado: ${esc(nombre)}` : 'Torneo guardado', sub: nuevo ? 'Sólo lo ve el equipo hasta abrir la votación o la inscripción.' : 'Quedó en la auditoría.', tipo: J.env === 'test' ? 'test' : 'ok' });
  });
}
/* ══════════════ fijar la hora: la más votada, o una a mano ══════════════ */
function formHora(J, t) {
  const hs = horasT(t), max = Math.max(0, ...hs.map(h => h.votos));
  /* la más votada (en un empate, la más temprana); si ya hay una fija, ésa */
  let pre = hs.findIndex(h => t.fecha && h.t === Number(t.fecha));
  if (pre < 0 && Number.isInteger(t.hora_ganadora) && hs[t.hora_ganadora]) pre = t.hora_ganadora;
  if (pre < 0) pre = hs.reduce((m, h, i) => (m < 0 || h.votos > hs[m].votos || (h.votos === hs[m].votos && h.t < hs[m].t) ? i : m), -1);
  const otra = t.fecha && !hs.some(h => h.t === Number(t.fecha));
  const pn = abrirCapa(`<div class="modal" role="dialog" aria-modal="true" aria-labelledby="thTit">
    <div class="modal-cab"><span class="ic" style="background:rgba(179,139,255,.12);color:var(--violet)">${ic('clock', 's20')}</span><div><h2 id="thTit">Fijar la hora</h2><p>De <b>${esc(t.nombre)}</b>. Es la que ven los jugadores en el launcher (cada uno en su hora).</p></div></div>
    <div class="modal-cuerpo t-form" role="radiogroup" aria-labelledby="thTit">
      ${hs.map((h, i) => `<label class="radio"><input type="radio" name="thOp" value="${i}" ${!otra && i === pre ? 'checked' : ''}><span><b>${fechaEpoch(h.t)}</b><span>${h.votos} ${h.votos === 1 ? 'voto' : 'votos'}${h.votos && h.votos === max ? ' · la más votada' : ''}</span></span></label>`).join('')}
      <label class="radio"><input type="radio" name="thOp" value="otra" ${otra || !hs.length ? 'checked' : ''}><span><b>Otra hora</b><span>Una a mano, en la hora de su navegador</span></span></label>
      <label class="campo"><span class="sr">Otra hora</span><input type="datetime-local" id="thOtra" value="${otra ? isoLocal(new Date(Number(t.fecha) * 1000)) : hs.length ? isoLocal(new Date(hs[Math.max(0, pre)].t * 1000)) : ''}"></label>
      <span id="thErr" style="color:var(--red)" role="alert"></span>
    </div>
    <div class="modal-pie"><button type="button" class="btn" data-accion="cerrar-capa">Cancelar</button><button type="button" class="btn prim" id="thOk">${ic('check', 's16')}Fijar la hora</button></div></div>`);
  $('#thOtra', pn).addEventListener('focus', () => { const r = $('input[value="otra"]', pn); if (r) r.checked = true; });
  $('#thOk', pn).addEventListener('click', async () => {
    const v = ($('input[name="thOp"]:checked', pn) || {}).value;
    let cuerpo = { accion: 'fijar_hora', torneo: t.id };
    if (v === 'otra' || v == null) { const f = Math.floor(new Date($('#thOtra', pn).value).getTime() / 1000); if (!Number.isFinite(f)) { $('#thErr', pn).textContent = 'Elija el día y la hora.'; return; } cuerpo.fecha = f; }
    else cuerpo.opcion = Number(v);
    const b = $('#thOk', pn); b.disabled = true;
    const r = await tPost(J, cuerpo);
    b.disabled = false;
    if (!r.ok) { $('#thErr', pn).textContent = (r.d && r.d.error) || `Error ${r.status}`; return; }
    cerrarCapa(); pintarTorneos(J);
    toast({ t: 'Hora fijada', sub: `${cuerpo.fecha ? fechaEpoch(cuerpo.fecha) : fechaEpoch(hs[cuerpo.opcion].t)}. Quedó en la auditoría.` });
  });
}
/* ══════════════ un CRUCE de la llave: quién ganó, reiniciar, la canción y «se está jugando» ══════════════ */
function formCruce(J, t, r, i) {
  const rs = rondasT(t), c = (rs[r] || [])[i]; if (!c) return;
  const ins = insDe(t), nA = c.a != null ? nomIns(t, ins[String(c.a)]) : null, nB = c.b != null ? nomIns(t, ins[String(c.b)]) : null;
  const vivo = c.estado === 'jugando', hay = c.a != null && c.b != null, puede = puedeT(J) && t.estado !== 'cancelado';
  const sig = r < rs.length - 1 ? rs[r + 1][i >> 1] : null;
  const ganBtn = (k, n) => `<button type="button" class="t-gana ${c.ganador === k ? 'on' : ''}" data-t-gana="${k}" aria-pressed="${c.ganador === k}" ${!puede || !hay || c.ganador ? 'disabled' : ''}>${c.ganador === k ? ic('trophy', 's16') : ''}<span><small>${c.ganador === k ? 'GANÓ' : k === 'a' ? 'Ganó A' : 'Ganó B'}</small><b>${n ? esc(n) : 'Por definir'}</b></span></button>`;
  const pn = abrirCapa(`<div class="modal" role="dialog" aria-modal="true" aria-labelledby="tcTit">
    <div class="modal-cab"><span class="ic" style="background:rgba(243,38,134,.12);color:var(--pink)">${ic('sword', 's20')}</span><div><h2 id="tcTit">${nombreRondaT(rs[r].length)} · cruce ${i + 1}</h2><p>${esc(t.nombre)}${sig && sig.ganador ? ' · <b>el cruce siguiente ya tiene ganador</b>' : ''}</p></div></div>
    <div class="modal-cuerpo t-form">
      <div class="t-ganan">${ganBtn('a', nA)}<span class="t-vs">VS</span>${ganBtn('b', nB)}</div>
      ${!hay && !c.ganador ? `<p class="tenue g-nota">${ic('info', 's14')} Falta saber quién juega: se completa solo cuando terminan los cruces anteriores.</p>` : ''}
      ${c.ganador && puede ? `<button type="button" class="btn chico" id="tcReini">${ic('refresh', 's14')}Reiniciar cruce</button><small class="tenue">Borra el ganador${r < rs.length - 1 ? ' y lo que dependía de él más adelante' : ''}. Sirve si algo falló o se cargó mal.</small>` : ''}
      <label class="lc-check en-linea"><input type="checkbox" id="tcVivo" ${vivo ? 'checked' : ''} ${puede && !c.ganador ? '' : 'disabled'}><span><b>Se está jugando</b><span class="tenue"> · late en el launcher de todos</span></span></label>
      <div class="lc-campo"><span class="lab">Canción elegida</span><div class="t-cancion"><span class="campo">${ic('music', 's14 tenue')}<input id="tcCan" maxlength="80" value="${esc(c.cancion || '')}" placeholder="Por ejemplo: Ievan Polkka" autocomplete="off"${puede ? '' : ' disabled'}></span>${puede ? `<button type="button" class="btn chico" id="tcCanOk">Guardar</button>` : ''}</div><small class="tenue">Vacío = sin canción elegida. En la llave aparece la nota musical.</small></div>
      ${cambioTxt(c) ? `<p class="tenue t-cambio">${ic('history', 's14')}${cambioTxt(c)}</p>` : ''}
      <span id="tcErr" style="color:var(--red)" role="alert"></span>
    </div>
    <div class="modal-pie"><button type="button" class="btn" data-accion="cerrar-capa">Cerrar</button></div></div>`);
  const err = m => { const e = $('#tcErr', pn); if (e) e.textContent = m; };
  const volver = () => { const t2 = listaT(J).find(x => String(x.id) === String(t.id)); pintarTorneos(J); if (t2 && capas.innerHTML) formCruce(J, t2, r, i); };
  const mandar = async (cuerpo, listo, cerrar) => {
    $$('button, input', pn).forEach(x => { x.dataset.antes = x.disabled ? '1' : ''; x.disabled = true; });
    const res = await tPost(J, Object.assign({ torneo: t.id, ronda: r, idx: i }, cuerpo));
    if (!pn.isConnected) return res;
    $$('button, input', pn).forEach(x => { x.disabled = x.dataset.antes === '1'; });
    if (!res.ok) { err((res.d && res.d.error) || `Error ${res.status}`); return res; }
    if (cerrar) { cerrarCapa(); pintarTorneos(J); } else volver();
    toast({ t: listo, sub: 'Quedó en la auditoría.', tipo: J.env === 'test' ? 'test' : 'ok' });
    return res;
  };
  pn.addEventListener('click', async e => {
    const g = e.target.closest('[data-t-gana]');
    if (g && !g.disabled) { const k = g.dataset.tGana, n = k === 'a' ? nA : nB;
      confirmar({ titulo: `¿Ganó ${esc(n)}?`, icono: 'trophy', peligro: false, ok: 'Sí, ganó', txt: `Pasa a ${r < rs.length - 1 ? `la ${nombreRondaT(rs[r + 1].length).toLowerCase()}` : 'ser el campeón: el torneo termina'}. Si fue un error, se reinicia el cruce.`,
        alAceptar: async () => { const res = await tPost(J, { accion: 'resultado', torneo: t.id, ronda: r, idx: i, ganador: k });
          if (!res.ok) { toast({ t: 'El juego no lo dejó', sub: errTxt(res), tipo: 'err', ms: 9000 }); return; }
          pintarTorneos(J); toast({ t: `Ganó ${esc(n)}`, sub: r === rs.length - 1 ? 'Es el campeón. El torneo terminó.' : 'Avanzó en la llave. Quedó en la auditoría.' }); } });
      return; }
    if (e.target.closest('#tcReini')) {
      const res = await mandar({ accion: 'reiniciar' }, 'Cruce reiniciado', true);
      if (res.ok || !pideForzar(res)) return;
      confirmar({ titulo: 'Hay resultados que dependen de este cruce', icono: 'alert', ok: 'Reiniciar igual', txt: `${errTxt(res)}<br>Si sigue, también se borran los resultados de adelante que salían de este cruce.`,
        alAceptar: async () => { const r2 = await tPost(J, { accion: 'reiniciar', torneo: t.id, ronda: r, idx: i, forzar: true });
          if (!r2.ok) { toast({ t: 'El juego no lo dejó', sub: errTxt(r2), tipo: 'err', ms: 9000 }); return; }
          pintarTorneos(J); toast({ t: 'Cruce reiniciado', sub: 'También lo que dependía de él. Quedó en la auditoría.' }); } });
      return; }
    if (e.target.closest('#tcCanOk')) { const v = $('#tcCan', pn).value.trim(); mandar({ accion: 'cancion', cancion: v || null }, v ? 'Canción guardada' : 'Sin canción elegida'); }
  });
  pn.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.id === 'tcCan') { e.preventDefault(); const b = $('#tcCanOk', pn); if (b) b.click(); } });
  pn.addEventListener('change', e => { if (e.target.id === 'tcVivo') mandar({ accion: 'jugando', si: e.target.checked }, e.target.checked ? 'Se está jugando: late en el launcher' : 'Ya no se está jugando'); });
}
document.addEventListener('change', e => { if (e.target.dataset && e.target.dataset.accionCambio === 't-tercero') cambioTercero(e.target); });
/* se relee sola cada 20 s mientras se mira (inscripciones y votos que llegan), sin pisar un formulario abierto */
setInterval(() => { const J = S.jc; if (J && J.t && J.tab === 'torneos' && !capas.innerHTML && document.visibilityState === 'visible') cargarTorneos(J, true); }, 20000);

/* ══════════════ salir con cambios sin publicar ══════════════ */
const hayCambios = () => !!((S.jc && (suciasJc(S.jc).length || horSucio(S.jc))) || novSucio());
function mismaPagina(h) {
  if (S.jc) { const b = `#/j/${S.jc.jid}/${S.jc.env}`; return h === b || h.startsWith(b + '/'); }
  if (S.nov) return h === '#/novedades';
  return false;
}
function pedirSalir(seguir) {
  confirmar({ titulo: '¿Salir sin publicar?', icono: 'alert', ok: 'Salir y descartar', txt: 'Hay cambios sin publicar en esta página. Si sale ahora, se pierden.',
    alAceptar: () => { S.jc = null; S.nov = null; seguir(); } });
}
window.addEventListener('beforeunload', e => { if (hayCambios()) { e.preventDefault(); e.returnValue = ''; } });

/* ══════════════════════════════════════════════════════════════════════════════════════════════
   Navegación, clics y reloj
   ══════════════════════════════════════════════════════════════════════════════════════════════ */
function go(h, reemplazar, forzar) {
  if (!forzar && hayCambios() && !mismaPagina(h)) { pedirSalir(() => go(h, reemplazar, true)); return; }
  if (!forzar && mismaPagina(h)) {                        // ★ la misma página: cambiar de parte sin perder el borrador
    if (S.jc) {
      const [t, u] = h.split('/').slice(4), sel = (t === 'personas' && selOk(S.jc, u)) || (t === 'circulos' && /^\d{1,12}$/.test(String(u || ''))) ? u : null;
      if (tabsJc(S.jc).includes(t) && (t !== S.jc.tab || ((t === 'personas' || t === 'circulos') && sel !== S.jc.sel))) {
        try { if (!reemplazar && location.hash !== h) history.pushState(null, '', h); } catch (err) { /* nada */ }
        S.ruta = h; S.jc.tab = t; S.jc.sel = sel; cerrarCapa(); pintarJ(); window.scrollTo(0, 0);
      }
    }
    return;
  }
  S.ruta = h;
  try { if (reemplazar) history.replaceState(null, '', h); else if (location.hash !== h) history.pushState(null, '', h); } catch (err) { /* nada */ }
  ruta();
}
function ruta() {
  cerrarCapa(); cerrarPop();
  S.jc = null; S.nov = null;
  const h = S.ruta.replace(/^#\/?/, '').split('/');
  window.scrollTo(0, 0);
  if (!S.sesion) { vistaLogin(); return; }
  if (h[0] === 'entrar' || !h[0]) { go('#/juegos', true); return; }
  if (h[0] === 'j' && h[1]) vistaJuego(h[1], h[2] === 'test' ? 'test' : 'live', h[3], h[4]);
  else if (h[0] === 'novedades') vistaNovedades();
  else if (h[0] === 'persona' && /^\d+$/.test(h[1] || '')) vistaPersona(h[1]);
  else if (h[0] === 'red') vistaRed();
  else { if (h[0] !== 'juegos') { S.ruta = '#/juegos'; try { history.replaceState(null, '', '#/juegos'); } catch (err) { /* nada */ } } vistaJuegos(); }
}
async function salir() {
  await api('salir', {});
  S.sesion = null; S.errorLogin = null; S.jc = null; S.nov = null; document.body.className = '';
  go('#/entrar', true, true);
  toast({ t: 'Sesión cerrada', tipo: 'info' });
}
let buscarReloj = null;
document.addEventListener('input', e => {
  if (e.target.id === 'qCuenta') { clearTimeout(buscarReloj); const v = e.target.value; buscarReloj = setTimeout(() => pintarCuentas(v), 250); return; }
  if (e.target.id === 'jcBusq') { clearTimeout(busqReloj); const v = e.target.value; busqReloj = setTimeout(() => buscarItem(v), 250); return; }
  if (e.target.id === 'gBusq' && S.jc && S.jc.g) { clearTimeout(gBusqReloj); const v = e.target.value, J = S.jc; J.g.q = v; gBusqReloj = setTimeout(() => buscarPersonas(J, v), 300); return; }
  if (e.target.id === 'gFiltro' && S.jc && S.jc.g) { S.jc.g.filtro = e.target.value; const l = $('#gCon'); if (l) l.innerHTML = filasConectados(S.jc); return; }
  if (e.target.dataset && e.target.dataset.jc && e.target.type !== 'radio' && e.target.type !== 'checkbox' && e.target.tagName !== 'SELECT') cambioJc(e.target, false);
});
/* los que terminan con «change»: casillas, radios, listas, fechas; y los números se ajustan a su rango al salir del campo */
document.addEventListener('change', e => { if (e.target.dataset && e.target.dataset.jc) cambioJc(e.target, true); });
document.addEventListener('click', async e => {
  if (pop && !pop.contains(e.target) && !(pop._ancla && pop._ancla.contains(e.target))) cerrarPop();
  const prov = e.target.closest('[data-prov]'); if (prov) { if (!prov.disabled) entrarCon(prov.dataset.prov); return; }
  const tab = e.target.closest('[data-tab]'); if (tab) { S.tabRed = tab.dataset.tab; $$('[data-tab]').forEach(b => b.setAttribute('aria-selected', b === tab)); $('#panInv').hidden = S.tabRed === 'lanz'; $('#panLanz').hidden = S.tabRed !== 'lanz'; return; }
  const ir = e.target.closest('[data-ir]'); if (ir) { go(ir.dataset.ir); return; }
  const enlace = e.target.closest('a[href^="#/"]'); if (enlace && !e.ctrlKey && !e.metaKey && !e.shiftKey) { e.preventDefault(); go(enlace.getAttribute('href')); return; }
  const a = e.target.closest('[data-accion]'); if (!a) return;
  switch (a.dataset.accion) {
    case 'cerrar-capa': cerrarCapa(); break;
    case 'salir': cerrarPop(); if (hayCambios()) pedirSalir(salir); else salir(); break;
    case 'lg-otra': S.errorLogin = null; $('#lgRes').innerHTML = ''; { const b = $('.lg-prov:not(:disabled)'); if (b) b.focus(); } break;
    case 'lg-copiar': { const t = a.dataset.txt; const ok = () => toast({ t: 'Copiado', sub: esc(t), tipo: 'info' }); try { navigator.clipboard.writeText(t).then(ok, ok); } catch (err) { ok(); } break; }
    case 'carrusel-mover': { const fila = a.closest('.gc-carrusel').querySelector('.gc-fila'), g = fila.querySelector('.gc'); fila.scrollBy({ left: Number(a.dataset.dir) * ((g ? g.offsetWidth : 240) + 18), behavior: 'smooth' }); break; }
    case 'yo': abrirPop(a, `<div style="display:flex;gap:10px;align-items:center;padding:8px 10px">${ava(S.sesion.nombre, 'redondo')}<span><b style="display:block;font-size:13px">${esc(S.sesion.nombre)}</b><span class="tenue" style="font-size:12px">Eñeños-ID ${esc(S.sesion.uid)}${S.sesion.vias.length ? ' · ' + S.sesion.vias.map(v => PROV[v] || esc(v)).join(' y ') : ''}</span></span></div><hr class="sep" style="margin:4px 0"><button type="button" data-accion="salir">${ic('logout', 's16')}Cerrar sesión</button>`, 260); break;
    case 'inv-decidir': {
      const li = a.closest('li'); $$('button', li).forEach(b => { b.disabled = true; });
      const r = await api('invitacion', { id: Number(a.dataset.id), accion: a.dataset.dec });
      if (!r.ok) { toast({ t: 'No se pudo', sub: errTxt(r), tipo: 'err' }); $$('button', li).forEach(b => { b.disabled = false; }); pintarInvitaciones(); break; }
      toast({ t: a.dataset.dec === 'aprobar' ? 'Invitación aprobada' : 'Invitación rechazada', sub: 'Se avisa en Discord y queda en la auditoría.', tipo: a.dataset.dec === 'aprobar' ? 'ok' : 'info' });
      pintarInvitaciones(); pintarLanzamientos(); pintarAuditoria(); break; }
    case 'mod-juego': cambiarJuegosMod(Number(a.dataset.i), a.dataset.j); break;
    case 'mod-permisos': formPermisos(Number(a.dataset.i)); break;
    case 'aud-tipo': S.audTipo = a.dataset.k; document.querySelectorAll('[data-accion="aud-tipo"]').forEach(x => x.setAttribute('aria-pressed', String(x.dataset.k === S.audTipo))); pintarAuditoria(); break;
    case 'quitar-mod': { const m = S.equipoLista[Number(a.dataset.i)]; if (!m) break;
      confirmar({ titulo: `¿Sacar a ${esc(m.nombre)} del equipo?`, ok: 'Sacar', icono: 'shieldok', txt: 'Pierde el acceso al Coordinador al instante. Su cuenta sigue igual.',
        alAceptar: async () => { const r = await api('equipo', { accion: 'quitar', uid: m.uid }); if (!r.ok) { toast({ t: 'No se pudo', sub: errTxt(r), tipo: 'err' }); return; } pintarMods(r.d); toast({ t: `${esc(m.nombre)} ya no está en el equipo` }); pintarAuditoria(); } }); break; }
    // ★ 06-dic (Eñeños: «poder dar rol admin, menos el de borrarme o añadir más admins»): SÓLO el dueño (el servidor lo vuelve a mirar)
    case 'hacer-admin': { const m = S.equipoLista[Number(a.dataset.i)]; if (!m) break;
      confirmar({ titulo: `¿Hacer admin a ${esc(m.nombre)}?`, ok: 'Hacer admin', icono: 'crown', peligro: false,
        txt: 'Va a ver y hacer lo mismo que un admin en todos los juegos (permisos, equipo de moderadores, gestión, baneos), MENOS dar o quitar admins y tocar su cuenta. Queda en la auditoría.',
        alAceptar: async () => { const r = await api('equipo', { accion: 'hacer_admin', uid: m.uid }); if (!r.ok) { toast({ t: 'No se pudo', sub: errTxt(r), tipo: 'err' }); return; } pintarMods(r.d); pintarAuditoria(); toast({ t: `${esc(m.nombre)} ahora es admin`, sub: r.d.aviso ? esc(r.d.aviso) : 'Vale desde su próximo pedido.', tipo: r.d.aviso ? 'info' : 'ok', ms: 8000 }); } }); break; }
    case 'quitar-admin': { const m = S.equipoLista[Number(a.dataset.i)]; if (!m) break;
      confirmar({ titulo: `¿Quitarle el admin a ${esc(m.nombre)}?`, ok: 'Quitar admin', icono: 'crown',
        txt: 'Sale del equipo al instante (pierde el acceso al Coordinador). Si quiere, después lo vuelve a sumar como moderador. Su cuenta sigue igual.',
        alAceptar: async () => { const r = await api('equipo', { accion: 'quitar_admin', uid: m.uid }); if (!r.ok) { toast({ t: 'No se pudo', sub: errTxt(r), tipo: 'err' }); return; } pintarMods(r.d); pintarAuditoria(); toast({ t: `${esc(m.nombre)} ya no es admin` }); } }); break; }
    case 'agregar-mod': confirmar({ titulo: 'Agregar al equipo', icono: 'shieldok', peligro: false, ok: 'Agregar',
      txt: 'Escriba su Eñeños-ID (el número). Para entrar necesita Discord o Google vinculado. Después, asígnele juegos tocando sus etiquetas.',
      extra: '<span class="lab">Eñeños-ID</span><label class="campo"><span class="sr">Eñeños-ID</span><input id="mdExtra" inputmode="numeric" placeholder="10000123" autocomplete="off"></label>',
      alAceptar: async v => { if (!v.trim()) return; const r = await api('equipo', { accion: 'agregar', uid: v.trim(), juegos: [] });
        if (!r.ok) { toast({ t: 'No se pudo agregar', sub: errTxt(r), tipo: 'err' }); return; }
        pintarMods(r.d); pintarAuditoria(); toast({ t: 'Se sumó al equipo', sub: r.d.aviso ? esc(r.d.aviso) : 'Asígnele juegos tocando sus etiquetas.', tipo: r.d.aviso ? 'info' : 'ok', ms: 8000 }); } }); break;
    case 'persona-accion': accionPersona(a.dataset.acc, a.dataset.pase); break;
    case 'persona-clave': restablecerClave(); break;
    case 'banear-varios': formBaneo(''); break;
    case 'ban-levantar': levantarBaneo(Number(a.dataset.i)); break;
    case 'jc-item-elegir': elegirItem(a.dataset.item); break;
    default:
      if (a.dataset.accion.startsWith('jc-')) accionJc(a);
      else if (a.dataset.accion.startsWith('g-')) accionG(a);
      else if (a.dataset.accion.startsWith('nov-')) accionNov(a);
      else if (a.dataset.accion.startsWith('t-')) accionT(a);
  }
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') { if (pop) { const an = pop._ancla; cerrarPop(); if (an) an.focus(); } else if (capas.innerHTML) cerrarCapa(); return; }
  if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('li[role="link"], tr[data-accion], tr[data-ir]')) { e.preventDefault(); e.target.click(); return; }
  if (e.key === 'Enter' && e.target.id === 'mdExtra') { const b = $('#mdOk'); if (b) b.click(); return; }
  if (e.key === 'Enter' && e.target.id === 'jcBusq') { e.preventDefault(); const b = $('#jcBusRes button'); if (b) b.click(); return; }
  if ((e.key === 'ArrowRight' || e.key === 'ArrowLeft') && e.target.matches('[role="tab"][data-accion="jc-tab"], [role="tab"][data-accion="nov-juego"]')) {
    const ts = $$(`[role="tab"][data-accion="${e.target.dataset.accion}"]`), k = ts.indexOf(e.target), sig = ts[(k + (e.key === 'ArrowRight' ? 1 : ts.length - 1)) % ts.length];
    if (sig) { e.preventDefault(); sig.click(); } return;
  }
  if (e.key === 'Tab' && capas.innerHTML) {
    const f = $$('button:not(:disabled), a[href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled)', capas.children[1]).filter(x => x.offsetParent !== null);
    if (!f.length) return;
    if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
    else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
  }
});
['mouseover', 'focusin'].forEach(ev => document.addEventListener(ev, e => { const c = e.target.closest && e.target.closest('[data-fx-id]'); if (c && $('.fx')) setFx(c.dataset.fxId); }));
/* sin arte en el servidor (o un archivo que no carga): la tarjeta queda con su color, sin ícono roto */
document.addEventListener('error', e => {
  const t = e.target; if (!t || t.tagName !== 'IMG') return;
  if (t.dataset.fallo && FALLO[t.dataset.fallo]) { t.outerHTML = FALLO[t.dataset.fallo](t.className.replace(/\bip\b/, '').trim()); return; }   // ★ fase B: el ícono de siempre
  if (t.closest('.gc-arte, .lanz .ic, .jc-min, .nov-jtab, .nov-portada, .nov-item, .nv-img')) t.style.visibility = 'hidden';
}, true);
let carruselReloj = null;
window.addEventListener('resize', () => { if (pop) cerrarPop(); ajustarGrilla(); clearTimeout(carruselReloj); carruselReloj = setTimeout(montarCarruseles, 150); });

function falta(ms) { let s = Math.max(0, Math.floor((ms - Date.now()) / 1000)); const d = Math.floor(s / 86400); s %= 86400; return [d, Math.floor(s / 3600), Math.floor((s % 3600) / 60), s % 60]; }
function tic() {
  $$('[data-cuenta]').forEach(el => { const t = Number(el.dataset.cuenta); if (t <= Date.now()) { el.textContent = 'Abierto'; return; } const [d, h, m, s] = falta(t); el.textContent = `${d ? d + ' d ' : ''}${dos(h)}:${dos(m)}:${dos(s)}`; });
}
setInterval(tic, 1000);
/* «Elegir juego» se refresca solo cada 30 s (estado y jugando ahora) */
setInterval(() => { if (S.sesion && S.ruta === '#/juegos' && !capas.innerHTML && document.visibilityState === 'visible') vistaJuegos(true); }, 30000);
const alVolver = () => {
  if (!location.hash || location.hash === S.ruta) return;
  const destino = location.hash;
  if (mismaPagina(destino)) { go(destino, true); return; }
  if (hayCambios()) { try { history.pushState(null, '', S.ruta); } catch (err) { /* nada */ } pedirSalir(() => go(destino, false, true)); return; }
  S.ruta = destino; ruta();
};
window.addEventListener('hashchange', alVolver);
window.addEventListener('popstate', alVolver);

async function arrancar() {
  let ticket = null;
  try { ticket = new URLSearchParams(location.search).get('ticket'); } catch (err) { /* nada */ }
  if (ticket) {
    // ⛔ el ticket sale de la barra de direcciones YA: que no quede en el historial ni en una captura
    const base = location.pathname.replace(/entrar\/?$/, '');
    try { history.replaceState(null, '', base + '#/juegos'); } catch (err) { /* nada */ }
  }
  const [cat, ok] = await Promise.all([api('catalogo'), ticket ? canjearTicket(ticket) : Promise.resolve(false)]);
  S.catalogo = (cat.ok && cat.d.juegos) || [];
  const est = await api('estado');
  if (est.ok) { S.proveedores = est.d.proveedores || {}; S.configurado = !!est.d.configurado; S.sesion = est.d.sesion || null; }
  if (ticket && !ok) { S.sesion = null; try { history.replaceState(null, '', location.pathname + '#/entrar'); } catch (err) { /* nada */ } }
  S.ruta = location.hash && location.hash !== '#/entrar' ? location.hash : '#/juegos';
  ruta();
}
arrancar();

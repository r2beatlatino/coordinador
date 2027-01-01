'use strict';
/* ★ 11-dic — la gestión de LOVE RITMO en el panel (servidor/panel/panel.js): las salas con «Bots», cambiar nivel / apodo,
   borrar (sólo ADMIN; ★ ranuras: en el juego ahora ARCHIVA), los ARCHIVADOS con «Restaurar» y la ropa. Todo sale de lo que el juego DECLARA en `capacidades` y de los permisos de la cuenta.
   Sin dependencias ni red: ejecuta el JS real del panel con un DOM mínimo (como probar_contenido_panel.js).
   Cada regla con su control al revés (⟲): GunBound (sólo ver/aviso/echar/moneda) se ve igual que antes.
   node pruebas/probar_gestion_panel.js */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const context = vm.createContext({
  document: { querySelector: () => null, querySelectorAll: () => [], addEventListener: () => {} },
  window: { addEventListener: () => {} }, setInterval: () => {}, setTimeout, clearTimeout, URLSearchParams,
});
const fuente = fs.readFileSync(path.join(__dirname, '../servidor/panel/panel.js'), 'utf8');
assert.match(fuente, /\narrancar\(\);\s*$/);
vm.runInContext(fuente.replace(/\narrancar\(\);\s*$/, ''), context);
const run = code => vm.runInContext(code, context);
let controles = 0;
function ok(cond, texto) {
  assert.ok(cond, texto); controles++;
  process.stdout.write(`  ✔ ${texto}\n`);
}

run(`
  pintarJ = () => {}; pintarAccJ = () => {}; repintarFicha = () => {}; toast = () => {};
  var pedidos = [], proxima = { ok: true, status: 200, d: { ok: true } };
  confirmar = d => { d.alAceptar(''); };
  api = async (ruta, cuerpo) => { pedidos.push({ ruta, cuerpo }); return typeof proxima === 'function' ? proxima(ruta, cuerpo) : proxima; };
  cargarFicha = () => {};
  S.catalogo = [{ id: 'loveritmo', nombre: 'Love Ritmo' }, { id: 'gunbound', nombre: 'GunBound' }];
  var CAP_LR = { juego: 'loveritmo', version: 1, acciones: ['ver', 'aviso', 'echar', 'moneda', 'nivel', 'apodo', 'borrar', 'bots', 'item/dar', 'item/quitar', 'ropa/poner'],
                 monedas: [{ id: 'cash', nombre: 'Cash' }, { id: 'exp', nombre: 'Experiencia' }], entorno: 'live' };
  var CAP_GB = { juego: 'gunbound', version: 1, acciones: ['ver', 'aviso', 'echar', 'moneda'], monedas: [{ id: 'oro', nombre: 'Oro' }] };
  var BASE = ['ver', 'aviso', 'echar', 'mute'];
  function pagina(jid, cap, acciones, rol) {
    const J = nuevoJc({}, jid, 'live');
    J.g = Object.assign(nuevoG({ tipo: 'contrato1', rol: rol || 'moderador', acciones, cupos: {} }), { ok: true, cap, t: Date.now() });
    J.tab = 'personas'; S.jc = J;
    return J;
  }
  var FICHA = { id: 7, nick: 'Lu<b>na</b>', enenos_id: null, conectado: false,
    campos: [{ nombre: 'Nivel', valor: 12 }, { nombre: 'Cuerpo', valor: 2 }], monedas: { cash: 10, exp: 300 },
    inventario: [{ uid: 501, item_sn: 1001, nombre: 'Gorro <i>rosa</i>', parte: 'Head', puesto: true },
                 { uid: 502, item_sn: 1002, nombre: 'Vestido', parte: 'Tunic', puesto: false, vence: 4102444800 },
                 { uid: 503, item_sn: 1003, nombre: 'Gorro azul', parte: 'Head', puesto: false }] };
  function conFicha(J, f) { J.sel = '7'; J.g.fichas['7'] = { f: Object.assign({ uid: 7 }, f || FICHA) }; return fichaHtmlC(J); }
  var SALAS = { filas: [{ sala: 3, nombre: 'Sala <b>3</b>', modo: 7, jugadores: 2, espectadores: 1, bots: 2, libres: 2, en_partida: false,
                          con_clave: true, dueno: 'Luna', precision: [80, 95] },
                        { sala: 4, nombre: 'Jugando', modo: 1, jugadores: 6, espectadores: 0, bots: 0, libres: 0, en_partida: true, con_clave: false, dueno: 'Sol', precision: [] }] };
`);

(async () => {
  console.log('1 · GunBound (sólo ver, aviso, echar y moneda): igual que antes');
  run(`var G1 = pagina('gunbound', CAP_GB, BASE.concat(['moneda']), 'moderador');`);
  await run(`(async () => { pedidos = []; proxima = r => ({ ok: true, status: 200, d: r.endsWith('salud') ? { en_linea: true, jugando: 0 } : { filas: [] } }); await cargarTableroC(G1); })()`);
  ok(run(`!pedidos.some(p => /salas/.test(p.ruta)) && G1.g.salasC === null`), '⟲ el tablero de GunBound no pide salas');
  ok(run(`!/gTSal|data-accion="g-bots"/.test(cuerpoTableroC(G1))`), '⟲ y no muestra la lista de Salas');
  ok(run(`!/Cambiar el nivel|Borrar|Archivar|Poner o sacar bots|Dar ropa/.test(capacidadesHtml(G1)) && /Este juego todavía no|Usted puede/.test(capacidadesHtml(G1))`),
    '⟲ «Lo que se puede hacer aquí» no suma filas de cosas que GunBound no declara');
  ok(run(`(h => !/gTCam|gTRopa|g-nivel-c|g-borrar-c|g-ropa/.test(h) && /gTMon/.test(h))(conFicha(G1, { id: 7, nick: 'Gb', campos: [], monedas: { oro: 5 } }))`),
    '⟲ la ficha de GunBound: monedas sí, ni «Cambiar» ni «Ropa»');

  console.log('2 · Love Ritmo, ADMIN: salas con Bots, cambiar, borrar y ropa');
  run(`var A = pagina('loveritmo', CAP_LR, BASE.concat(['moneda', 'nivel', 'apodo', 'item/dar', 'item/quitar', 'bots', 'borrar']), 'admin');`);
  await run(`(async () => { pedidos = []; proxima = r => ({ ok: true, status: 200, d: r.endsWith('/salas') ? SALAS : r.endsWith('salud') ? { en_linea: true, jugando: 8 } : { filas: [] } }); await cargarTableroC(A); })()`);
  ok(run(`pedidos.some(p => p.ruta === 'gestion/loveritmo/live/salas') && A.g.salasC.filas.length === 2`), 'el tablero pide las salas (el juego declara «bots»)');
  const tab = run(`cuerpoTableroC(A)`);
  ok(/id="gTSal"/.test(tab) && /2 abiertas · 1 en partida/.test(tab), 'la lista de Salas, con cuántas hay en partida');
  ok(/Sala &lt;b&gt;3&lt;\/b&gt;/.test(tab) && !/Sala <b>3<\/b>/.test(tab), '⟲ el nombre de la sala va escapado');
  ok(/data-accion="g-bots" data-sala="3"/.test(tab), 'la sala en espera tiene el botón «Bots»');
  ok(/disabled title="En plena partida/.test(tab), '⟲ la sala en partida: «Bots» apagado, con el porqué');
  ok(/precisión 80 a 95/.test(tab) && (tab.match(/<i class="bot"><\/i>/g) || []).length === 2, 'los bots con su precisión y sus lugares en oro');
  const capA = run(`capacidadesHtml(A)`);
  ok(/Cambiar el nivel/.test(capA) && /Poner o sacar bots/.test(capA) && /Archivar un personaje y restaurarlo/.test(capA) && !/Borrar un personaje/.test(capA),
    'lo nuevo aparece en «Lo que se puede hacer aquí» (borrar se llama «Archivar»)');
  const fa = run(`conFicha(A)`);
  ok(/data-accion="g-nivel-c"/.test(fa) && /Hoy: 12/.test(fa) && /data-accion="g-apodo-c"/.test(fa), 'cambiar el nivel (con el de hoy) y el apodo');
  ok(/data-accion="g-borrar-c"/.test(fa) && /Archivar el personaje \(no se pierde nada\)/.test(fa) && !/Borrar el personaje/.test(fa),
    'el ADMIN ve «Archivar el personaje (no se pierde nada)» (ya no «Borrar»)');
  ok(!/g-cuerpo-c/.test(fa), '⟲ «Cambiar el cuerpo» no aparece si el juego no declara «cuerpo»');
  ok(/id="gTRopa"/.test(fa) && /3 prendas · 1 puesta/.test(fa) && /chip cian">Puesta/.test(fa), 'la ropa, con lo puesto marcado');
  ok(/Gorro &lt;i&gt;rosa&lt;\/i&gt;/.test(fa) && !/<i>rosa<\/i>/.test(fa), '⟲ el nombre de la prenda va escapado');
  ok((fa.match(/data-accion="g-ropa-quitar"/g) || []).length === 3 && /data-accion="g-ropa-dar"/.test(fa) && /data-accion="g-ropa-poner"/.test(fa),
    'quitar cada prenda, dar ropa y elegir qué se pone');
  ok(/data-accion="g-ropa-parte" data-k="Head"/.test(fa) && /Cabeza/.test(fa) && /Arriba/.test(fa), 'el filtro por parte, en castellano');
  run(`A.g.ropaParte = 'Tunic';`);
  ok(run(`(h => (h.match(/data-accion="g-ropa-quitar"/g) || []).length === 1 && /Vestido/.test(h))(conFicha(A))`), 'filtrar por «Arriba» deja sólo el vestido');
  ok(run(`(h => (h.match(/data-accion="g-ropa-quitar"/g) || []).length === 3)(conFicha(A, Object.assign({}, FICHA, { inventario: FICHA.inventario.filter(x => x.parte === 'Head').concat([{ uid: 9, item_sn: 9, nombre: 'x', parte: 'Shoes' }]) })))`),
    '⟲ un filtro de otra ficha (sin esa parte) no tapa nada');
  run(`A.g.ropaParte = '';`);

  console.log('3 · Love Ritmo, moderador con sólo «nivel»: lo demás con candado, y sin «Borrar»');
  run(`var M = pagina('loveritmo', CAP_LR, BASE.concat(['nivel']), 'moderador');`);
  const fm = run(`conFicha(M)`);
  ok(/data-accion="g-nivel-c"/.test(fm), 'el nivel se puede');
  ok(!/data-accion="g-apodo-c"/.test(fm) && /g-herr off[^]*Cambiar el apodo/.test(fm), '⟲ el apodo, con candado («Lo asigna un ADMIN»)');
  ok(!/g-borrar-c|Borrar el personaje|Archivar el personaje/.test(fm), '⟲ «Archivar» ni se muestra (es sólo de un ADMIN, no se asigna)');
  ok(!/data-accion="g-ropa-quitar"/.test(fm) && !/data-accion="g-ropa-dar"/.test(fm) && !/data-accion="g-ropa-poner"/.test(fm) && /Quitar ropa: lo asigna un ADMIN/.test(fm),
    '⟲ la ropa se ve, pero sin quitar, dar ni vestir');
  ok(/Sólo un ADMIN/.test(run(`capacidadesHtml(M)`)), '⟲ en «Lo que se puede hacer aquí», borrar dice «Sólo un ADMIN»');
  run(`M.g.salasC = SALAS;`);
  ok(!/data-accion="g-bots"/.test(run(`salasHtmlC(M)`)) && /Lo asigna un ADMIN/.test(run(`salasHtmlC(M)`)), '⟲ sin «bots»: el botón con candado');

  console.log('4 · los pedidos que salen (forma exacta del contrato)');
  run(`var R = pagina('loveritmo', CAP_LR, BASE.concat(['item/quitar']), 'moderador'); conFicha(R);`);
  await run(`(async () => { pedidos = []; proxima = { ok: true, status: 200, d: { ok: true, en_vivo: false, nota: 'se verá al volver a entrar' } };
    quitarRopaC(R, fichaSel(R), '502'); await new Promise(r => setTimeout(r, 0)); })()`);
  ok(run(`pedidos.length === 1 && pedidos[0].ruta === 'gestion' && JSON.stringify(pedidos[0].cuerpo) === JSON.stringify({ juego: 'loveritmo', entorno: 'live', ruta: 'item/quitar', cuerpo: { id: 7, uid: 502 } })`),
    'quitar una prenda: POST item/quitar {id, uid} (el uid con su tipo de número)');
  ok(run(`notaC({ ok: true, d: { nota: 'se <b>verá</b>' } }) === 'se &lt;b&gt;verá&lt;/b&gt;'`), 'la «nota» del juego se muestra escapada');
  run(`var R2 = pagina('loveritmo', CAP_LR, BASE, 'moderador'); conFicha(R2);`);
  await run(`(async () => { pedidos = []; quitarRopaC(R2, fichaSel(R2), '502'); await new Promise(r => setTimeout(r, 0)); })()`);
  ok(run(`pedidos.length === 0`), '⟲ sin «item/quitar» no sale nada');
  ok(run(`puedeCuerpo(Object.assign(pagina('loveritmo', Object.assign({}, CAP_LR, { acciones: CAP_LR.acciones.concat(['cuerpo']) }), BASE.concat(['apodo'])), {}))
       && !puedeCuerpo(pagina('loveritmo', CAP_LR, BASE.concat(['apodo'])))`),
    '«cuerpo» se usa con el permiso «apodo», sólo si el juego lo declara');

  console.log('5 · ★ ranuras: los ARCHIVADOS de una persona (sólo ADMIN) y «Restaurar»');
  run(`var ARCH = { filas: [{ id: 31, nick: 'Vie<b>ja</b>', sexo: 'f', nivel: 12, archivado: 1765400000, quien: 'launcher:10000001', motivo: 'lo <i>archivó</i> el jugador' },
                            { id: 'lr-32', nick: 'Otra', sexo: 'm', nivel: 3, archivado: null, quien: null, motivo: null }] };
       var tic = () => new Promise(r => setTimeout(r, 0));
       proxima = r => ({ ok: true, status: 200, d: r.includes("/archivados?") ? ARCH : { filas: [] } });
       var AA = pagina('loveritmo', CAP_LR, BASE.concat(['borrar']), 'admin');`);
  await run(`(async () => { pedidos = []; await buscarPersonas(AA, '10000001'); await tic(); })()`);
  ok(run(`pedidos.some(p => p.ruta === 'gestion/loveritmo/live/archivados?enenos_id=10000001') && pedidos.some(p => p.ruta === 'gestion/loveritmo/live/buscar?q=10000001')`),
    'buscar un Eñeños-ID: además de sus personajes, pide sus archivados (GET archivados?enenos_id=)');
  const ar = run(`archivadosHtml(AA)`);
  ok(/id="gTArch"/.test(ar) && /Eñeños-ID 10000001/.test(ar) && (ar.match(/data-accion="g-restaurar"/g) || []).length === 2, 'la sección «Archivados», con «Restaurar» en cada uno');
  ok(/Vie&lt;b&gt;ja&lt;\/b&gt;/.test(ar) && !/Vie<b>ja/.test(ar) && /lo &lt;i&gt;archivó/.test(ar), '⟲ el apodo y el motivo van escapados');
  ok(/data-id="lr-32"/.test(ar) && /nivel 12/.test(ar) && /mujer/.test(ar) && /por launcher:10000001/.test(ar), 'id de texto, nivel, sexo y quién lo archivó');
  ok(/y también los que están archivados/.test(run(`edPersonas(AA)`)) && /id="gArch"/.test(run(`edPersonas(AA)`)), 'la nota del buscador lo cuenta, y la sección va debajo de los resultados');
  await run(`(async () => { pedidos = []; await buscarPersonas(AA, 'Luna'); await tic(); })()`);
  ok(run(`!pedidos.some(p => /archivados/.test(p.ruta)) && AA.g.arch === null && archivadosHtml(AA) === ''`), '⟲ buscar por apodo: no pide archivados y la sección se va');
  await run(`(async () => { pedidos = []; proxima = r => ({ ok: true, status: 200, d: /archivados/.test(r) ? { filas: [] } : { filas: [] } }); await buscarPersonas(AA, '10000002'); await tic(); })()`);
  ok(/no tiene personajes archivados en Love Ritmo/.test(run(`archivadosHtml(AA)`)), 'sin archivados: lo dice');
  await run(`(async () => { proxima = r => (/archivados/.test(r) ? { ok: false, status: 503, d: { error: 'El <b>juego</b> no contesta' } } : { ok: true, status: 200, d: { filas: [] } }); await buscarPersonas(AA, '10000003'); await tic(); })()`);
  ok(/El &lt;b&gt;juego&lt;\/b&gt; no contesta/.test(run(`archivadosHtml(AA)`)), '⟲ el error del juego, escapado');
  run(`var MM = pagina('loveritmo', CAP_LR, BASE.concat(['nivel', 'apodo', 'item/dar', 'item/quitar', 'bots', 'moneda']), 'moderador');
       var GG = pagina('gunbound', CAP_GB, BASE.concat(['moneda', 'borrar']), 'admin');`);
  await run(`(async () => { pedidos = []; await buscarPersonas(MM, '10000001'); await buscarPersonas(GG, '10000001'); await tic(); })()`);
  ok(run(`!pedidos.some(p => /archivados/.test(p.ruta)) && archivadosHtml(MM) === '' && archivadosHtml(GG) === ''`),
    '⟲ un moderador (ni con todo lo asignable) y un juego que no declara «borrar»: ni se pide ni se muestra');
  ok(run(`!/también los que están archivados/.test(edPersonas(MM))`), '⟲ y la nota del buscador no lo promete');
  run(`S.jc = AA; proxima = r => ({ ok: true, status: 200, d: r.includes("/archivados?") ? ARCH : { filas: [] } });`);
  await run(`(async () => { await buscarPersonas(AA, '10000001'); await tic(); pedidos = []; proxima = (r, c) => (r === 'gestion' ? { ok: true, status: 200, d: { ok: true } } : { ok: true, status: 200, d: r.includes("/archivados?") ? { filas: [] } : { filas: [] } });
    globalThis.rr = await restaurarC(AA, 'lr-32', 2); await tic(); })()`);
  ok(run(`pedidos[0].ruta === 'gestion' && JSON.stringify(pedidos[0].cuerpo) === JSON.stringify({ juego: 'loveritmo', entorno: 'live', ruta: 'restaurar', cuerpo: { id: 'lr-32', ranura: 2 } })`),
    'restaurar: POST restaurar {id, ranura} (el id con su tipo)');
  ok(run(`rr.ok && pedidos.some(p => p.ruta === 'gestion/loveritmo/live/archivados?enenos_id=10000001')`), 'y después vuelve a pedir los archivados');
  await run(`(async () => { pedidos = []; proxima = { ok: false, status: 409, d: { error: 'La ranura 2 está ocupada.' } }; globalThis.rr = await restaurarC(AA, 31, 2); await tic(); })()`);
  ok(run(`!rr.ok && rr.d.error === 'La ranura 2 está ocupada.' && pedidos.length === 1`), '⟲ el juego dice que no (409): el error vuelve al formulario y no se recarga nada');
  await run(`(async () => { pedidos = []; globalThis.rr = await restaurarC(MM, 31, 2); })()`);
  ok(run(`!rr.ok && pedidos.length === 0`), '⟲ un moderador no restaura: no sale nada');

  console.log('6 · ★ 15-dic: el HORARIO DE BONOS (la cuadrícula de Love Bit)');
  run(`var CAP_H = Object.assign({}, CAP_LR, { acciones: CAP_LR.acciones.concat(['horario']) });
       var ESTADO_H = () => ({ activo: true, tipos: { exp: { nombre: 'bono de <b>EXP</b>', exp: 50, beat: 0 }, beat: { nombre: 'bono de Beat', exp: 0, beat: 25 }, golden: { nombre: 'Golden Time', exp: 30, beat: 30 } },
         dias: { lunes: [[12, 13, 'exp'], [13, 14, 'exp'], ['21:30', 23, 'golden']], martes: [], miercoles: [], jueves: [], viernes: [[19, 24, 'beat']], sabado: [], domingo: [] },
         maximos: { exp: 300, beat: 150 }, de_fabrica: false, por: 'coordinador:ene', cuando: 1797300000, ahora: { tipo: 'golden', nombre: 'Golden Time', exp: 30, beat: 30, hasta: '23:00' }, hora: 'lunes 22:10', zona: 'hora de Perú (UTC-5)' });
       pintarHorario = () => {};
       var boton = (accion, ds) => ({ dataset: Object.assign({ accion }, ds || {}) });
       var H = pagina('loveritmo', CAP_H, BASE.concat(['horario']), 'moderador'); H.tab = 'horario';`);
  ok(run(`tabsJc(H).includes('horario') && esG('horario')`), 'la pestaña «Horario de bonos» está en Gestión');
  ok(run(`!tabsJc(pagina('loveritmo', CAP_LR, BASE, 'admin')).includes('horario') && !tabsJc(pagina('gunbound', CAP_GB, BASE, 'admin')).includes('horario')`),
    '⟲ un server que no declara «horario» (Love Bit viejo, GunBound): sin pestaña');
  await run(`(async () => { S.jc = H; pedidos = []; proxima = { ok: true, status: 200, d: ESTADO_H() }; await cargarHorario(H); })()`);
  ok(run(`pedidos.length === 1 && pedidos[0].ruta === 'gestion/loveritmo/live/horario' && !horSucio(H) && !hayCambios()`), 'lo lee por la puerta del contrato, y recién leído no hay cambios');
  const gh = run(`cuerpoHorario(H)`);
  ok((gh.match(/data-accion="g-hor-celda"/g) || []).length === 168 && (gh.match(/data-accion="g-hor-pincel"/g) || []).length === 4, '168 celdas, y un pincel por tipo más «Borrar»');
  ok(/&lt;b&gt;EXP/.test(gh) && !/de <b>EXP/.test(gh) && /Cambiado por ene /.test(gh), '⟲ los nombres van escapados; «coordinador:» no se muestra');
  ok(/data-d="lunes" data-h="21" aria-label="lunes 21:00: Golden Time \(21:30 a 22:00\)"/.test(gh) && (gh.match(/hb-media"/g) || []).length === 1, 'la media hora se ve rayada, con su horario');
  ok(/<b>3,5 h<\/b> con más EXP · <b>6,5 h<\/b> con más Beat · <b>8,5 h<\/b>/.test(gh), 'las horas por semana (3,5 de EXP, 6,5 de Beat, 8,5 en total)');
  run(`H.g.hor.pincel = 'beat'; accionHor(H, boton('g-hor-celda', { d: 'lunes', h: '13' }));`);
  ok(run(`JSON.stringify(H.g.hor.B.dias.lunes) === '[[12,13,"exp"],[13,14,"beat"],["21:30",23,"golden"]]' && horSucio(H) && hayCambios()`),
    'pintar una hora parte la franja, y NO redondea la media hora de las 21:30');
  run(`accionHor(H, boton('g-hor-celda', { d: 'lunes', h: '13' }));`);
  ok(run(`JSON.stringify(H.g.hor.B.dias.lunes) === '[[12,13,"exp"],["21:30",23,"golden"]]'`), 'tocar con el mismo pincel la borra');
  run(`H.g.hor.pincel = 'exp'; accionHor(H, boton('g-hor-celda', { d: 'lunes', h: '13' }));`);
  ok(run(`!horSucio(H)`), '⟲ volver a pintarla como estaba: otra vez sin cambios');
  run(`H.g.hor.pincel = 'golden'; accionHor(H, boton('g-hor-celda', { d: 'lunes', h: '21' }));`);
  ok(run(`JSON.stringify(H.g.hor.B.dias.lunes) === '[[12,14,"exp"],[21,23,"golden"]]'`), 'pintar una celda a medias con su mismo tipo la completa (no la borra)');
  run(`cambioHor(H, { value: '999', dataset: { hor: 'pct', k: 'beat', c: 'beat' } }, true);`);
  ok(run(`H.g.hor.B.tipos.beat.beat === 150`), '⟲ el porcentaje no pasa del tope que dice el juego (150)');
  await run(`(async () => { proxima = { ok: true, status: 200, d: Object.assign(ESTADO_H(), { hora: 'lunes 22:11' }) }; await cargarHorario(H); })()`);
  ok(run(`horSucio(H) && H.g.hor.B.tipos.beat.beat === 150 && H.g.hor.d.hora === 'lunes 22:11'`), '⟲ releer el server no pisa lo que se está pintando');
  await run(`(async () => { pedidos = []; proxima = { ok: false, status: 400, d: { error: 'lunes: <i>dos</i> franjas' } }; accionHor(H, boton('g-hor-guardar')); await tic(); })()`);
  ok(run(`JSON.stringify(pedidos[0].cuerpo) === JSON.stringify({ juego: 'loveritmo', entorno: 'live', ruta: 'horario', cuerpo: { activo: true, tipos: { exp: { exp: 50, beat: 0 }, beat: { exp: 0, beat: 150 }, golden: { exp: 30, beat: 30 } },
        dias: { lunes: [[12, 14, 'exp'], [21, 23, 'golden']], martes: [], miercoles: [], jueves: [], viernes: [[19, 24, 'beat']], sabado: [], domingo: [] } } })`),
    'guardar: {activo, tipos, dias} con los siete días, sin nombres');
  ok(run(`horSucio(H) && /No se guardó/.test(cuerpoHorario(H)) && /&lt;i&gt;dos/.test(cuerpoHorario(H))`), '⟲ si el juego dice que no, se ve su motivo (escapado) y no se pierde lo pintado');
  await run(`(async () => { proxima = (r, c) => ({ ok: true, status: 200, d: Object.assign(ESTADO_H(), { ok: true, dias: c.cuerpo.dias, tipos: c.cuerpo.tipos }) }); accionHor(H, boton('g-hor-guardar')); await tic(); })()`);
  ok(run(`!horSucio(H) && H.g.hor.errG === null && !hayCambios()`), 'guardado: sin cambios pendientes');
  await run(`(async () => { pedidos = []; proxima = { ok: true, status: 200, d: Object.assign(ESTADO_H(), { de_fabrica: true, por: null, cuando: null }) }; accionHor(H, boton('g-hor-fabrica')); await tic(); })()`);
  ok(run(`JSON.stringify(pedidos[0].cuerpo.cuerpo) === '{"restablecer":true}' && /Rige el horario de fábrica/.test(cuerpoHorario(H))`), 'volver al de fábrica: {restablecer: true}');
  await run(`(async () => { globalThis.HF = pagina('loveritmo', CAP_H, BASE.concat(['horario']), 'moderador'); HF.tab = 'horario'; S.jc = HF;
    var fijo = { nombre: 'Golden Time', exp: 0, beat: 0, exp_fijo: 1000, beat_fijo: 1000, estrellas: 100 }, d = ESTADO_H();
    d.tipos.golden = fijo; d.ahora = Object.assign({ tipo: 'golden', hasta: '23:00' }, fijo); d.maximos = { exp: 300, beat: 150, exp_fijo: 9999, beat_fijo: 9999, estrellas: 1000 };
    proxima = { ok: true, status: 200, d }; await cargarHorario(HF); })()`);
  const gf = run(`cuerpoHorario(HF)`);
  ok((gf.match(/data-c="(exp_fijo|beat_fijo|estrellas)"/g) || []).length === 3 && /\+1000 EXP, \+1000 Beat, \+100 Estrellas por canción hasta las 23:00/.test(gf) && /<b>3,5 h<\/b> con más EXP/.test(gf) && run(`!horSucio(HF)`),
    '★ 31-dic: las cantidades fijas se ven sólo en Golden Time, y cuentan en las horas');
  run(`cambioHor(HF, { value: '5000', dataset: { hor: 'pct', k: 'golden', c: 'estrellas' } }, true); cambioHor(HF, { value: '50', dataset: { hor: 'pct', k: 'exp', c: 'estrellas' } }, true);`);
  ok(run(`HF.g.hor.B.tipos.golden.estrellas === 1000 && !('estrellas' in HF.g.hor.B.tipos.exp) && horSucio(HF)`), '⟲ con su tope, y no se le cuelan a un tipo que no las tiene');
  await run(`(async () => { globalThis.HM = pagina('loveritmo', CAP_H, BASE, 'moderador'); HM.tab = 'horario'; proxima = { ok: true, status: 200, d: ESTADO_H() }; await cargarHorario(HM); pedidos = [];
    HM.g.hor.pincel = 'exp'; accionHor(HM, boton('g-hor-celda', { d: 'martes', h: '3' })); accionHor(HM, boton('g-hor-guardar')); accionHor(HM, boton('g-hor-fabrica')); cambioHor(HM, { checked: false, dataset: { hor: 'activo' } }, true); await tic(); })()`);
  ok(run(`pedidos.length === 0 && HM.g.hor.B.activo && HM.g.hor.B.dias.martes.length === 0 && !/g-hor-guardar|g-hor-pincel/.test(cuerpoHorario(HM)) && /asigna un ADMIN/.test(cuerpoHorario(HM)) && (cuerpoHorario(HM).match(/hb-c [^>]* disabled>/g) || []).length === 168`),
    '⟲ un moderador sin el permiso lo mira, pero no pinta, ni guarda, ni lo apaga');

  console.log(`\n✔ probar_gestion_panel: ${controles} controles`);
})().catch(e => { console.error(e); process.exit(1); });

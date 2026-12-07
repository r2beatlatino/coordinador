'use strict';
/* ★ 02-dic — la escalera de ropa, los premios mayores y la Lucky Star en el panel (servidor/panel/panel.js).
   Sin dependencias ni red: ejecuta el JS real del panel con un DOM mínimo (como probar_paginas_panel.js).
   Cada regla con su control al revés (⟲).  node pruebas/probar_contenido_panel.js */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const context = vm.createContext({
  document: { querySelector: () => null, querySelectorAll: () => [], addEventListener: () => {} },
  window: { addEventListener: () => {} }, setInterval: () => {}, setTimeout, clearTimeout,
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
  pintarJ = () => {}; pintarAccJ = () => {}; pintarCuerpoJ = () => {}; pintarPreviaJ = () => {}; toast = () => {};
  let previas = [];
  programarPreviaClave = k => { previas.push(k); };
  let pendiente, pedidos = [], proxima;
  confirmar = d => { pendiente = d.alAceptar(); };
  api = async (ruta, cuerpo) => { pedidos.push({ruta, cuerpo}); return typeof proxima === 'function' ? proxima(ruta, cuerpo) : proxima; };
  var SERVIDOR = () => ({
    cambiado: {}, asistencia: {base: {premios: [{rcoin: 1}]}}, asistencia_mes: null, ruleta: {casillas: []}, tira: [],
    ruleta_ropa: {piezas: [
      {item: 101, sexo: 1, nombre: 'Gorro', nivel: 'simple'}, {item: 201, sexo: 2, nombre: 'Falda', nivel: 'simple'},
      {item: 102, sexo: 1, nombre: 'Capa', nivel: 'simple'}, {item: 103, sexo: 1, nombre: 'Traje', nivel: 'detallada'}]},
    ruleta_mayor: {piezas: [{item: 900, nombre: 'Aura <b>Fuego</b>', tipo: 'aura'}, {item: 901, nombre: 'Montura', tipo: 'montura'}],
                   fuera: {'899': 'Aura vieja'}},
    lucky_star: {
      bronce: [{tipo: 'rcoin', valor: 500, dias: 0, sexo: -1, chance: 3, pct_chico: 100, pct_chica: 75},
               {tipo: 'item', item: 297, dias: 30, sexo: 1, chance: 1, nombre: 'Campana', pct_chica: 25}],
      plata: [{tipo: 'set', items: [11, 12], nombres: ['Gorra', 'Polera'], dias: 7, sexo: 0, chance: 2}],
      oro: []},
  });
  var J = nuevoJc({servidor: SERVIDOR(), puede_editar: true}, 'r2beat2013', 'test');
  J.tab = 'ruleta'; S.jc = J;
`);

(async () => {
  console.log('1 · lo que llega del juego');
  ok(run(`J.borr.ruleta_ropa.piezas.length === 4 && J.borr.ruleta_mayor.piezas.length === 2 && !suciasJc(J).length`),
    'la escalera y los premios mayores entran al borrador, y nada queda «sin publicar»');
  ok(run(`JSON.stringify(J.borr.lucky_star.bronce[1]) === JSON.stringify({tipo: 'item', item: 297, dias: 30, sexo: 1, chance: 1})
       && !('nombres' in J.borr.lucky_star.plata[0])`),
    '⟲ la Lucky Star entra SIN lo que el GET agrega para mirar (nombre, nombres, %)');
  ok(run(`J.nombres[297] === 'Campana' && J.nombres[12] === 'Polera' && J.nombres[101] === 'Gorro'`),
    'pero los nombres quedan para mostrar');
  ok(run(`tabsC(J).join() === 'asistencia,ruleta,lucky_star,tira'`), 'la pestaña Lucky Star aparece después de la Ruleta');

  console.log('2 · el % de la Lucky Star, por sexo');
  ok(run(`lkPcts(J.borr.lucky_star.bronce, 0).join('|') === '100 %|—' && lkPcts(J.borr.lucky_star.bronce, 1).join('|') === '75 %|25 %'`),
    'bronce: al chico sólo le sale el Rcoin (100 %); a la chica 75 / 25');
  run(`cambioJc({dataset: {jc: 'lk-chance', t: 'bronce', i: '1'}, value: '3', type: 'number'}, true);`);
  ok(run(`J.borr.lucky_star.bronce[1].chance === 3 && lkPcts(J.borr.lucky_star.bronce, 1).join('|') === '50 %|50 %'
       && suciasJc(J).includes('lucky_star')`), 'cambiar la chance recalcula el % y marca la Lucky Star sin publicar');
  run(`cambioJc({dataset: {jc: 'lk-sexo', t: 'bronce', i: '1'}, value: '-1', type: 'select-one'}, true);`);
  ok(run(`lkPcts(J.borr.lucky_star.bronce, 0).join('|') === '50 %|50 %'`), '«cualquiera» cuenta para los dos');
  ok(run(`totLk([{sexo: 1, chance: 2}]).includes('un chico')`), '⟲ un nivel donde al chico no le puede salir nada lo avisa');
  run(`cambioJc({dataset: {jc: 'lk-tipo', t: 'plata', i: '0'}, value: 'exp', type: 'select-one'}, true);`);
  ok(run(`JSON.stringify(J.borr.lucky_star.plata[0]) === JSON.stringify({tipo: 'exp', valor: 100, dias: 7, sexo: 0, chance: 2})`),
    'cambiar el tipo rearma la fila: un premio de EXP no lleva `items`');
  ok(run(`errNuevo(J, 'lucky_star') === null`), 'y está bien armada');
  run(`J.borr.lucky_star.oro.push(limpioLk({tipo: 'set', chance: 1}));`);
  ok(run(`/Oro, premio 1: el set no tiene prendas/.test(errNuevo(J, 'lucky_star'))`), '⟲ un set vacío no se puede publicar');
  run(`J.borr.lucky_star.oro.pop();`);

  console.log('3 · la escalera de ropa');
  run(`accionJc({dataset: {accion: 'jc-rr-mover', i: '2', d: '-1'}});`);
  ok(run(`J.borr.ruleta_ropa.piezas.map(p => p.item).join() === '102,201,101,103'`),
    'subir la Capa la cambia con el Gorro (salta la Falda, que es de chica)');
  run(`accionJc({dataset: {accion: 'jc-rr-mover', i: '0', d: '-1'}});`);
  ok(run(`J.borr.ruleta_ropa.piezas.map(p => p.item).join() === '102,201,101,103'`), '⟲ la primera de su nivel no sube más');
  run(`cambioJc({dataset: {jc: 'rr-nivel', i: '0'}, value: 'detallada', type: 'select-one'}, true);`);
  ok(run(`J.borr.ruleta_ropa.piezas.map(p => p.item + p.nivel[0]).join() === '201s,101s,103d,102d'`),
    'pasarla a «detallada» la pone al final de ese nivel');
  ok(run(`suciasJc(J).includes('ruleta_ropa') && tabDe('ruleta_ropa') === 'ruleta' && tabDe('ruleta_mayor') === 'ruleta'`),
    'queda sin publicar, y su punto se ve en la pestaña Ruleta');
  const p = run(`leerPegado('simple\\n300101\\n300102 d\\n\\ndetallada:\\n300150\\n300151, simple\\n# comentario')`);
  ok(p.malas.length === 0 && p.out.map(x => x.item + x.nivel[0]).join() === '300101s,300102d,300150d,300151s',
    'pegar: un código por línea, «simple» / «detallada» cambian el nivel, «300102 d» en la misma línea');
  ok(run(`leerPegado('300101\\nGorro de bruja\\n12a').malas.join()`) === '2,3', '⟲ una línea sin código se rechaza (y se dice cuál)');
  run(`proxima = (ruta) => ({ok: true, d: {items: ruta.endsWith('q=300101') ? [{item: 300101, nombre: 'Gorro nuevo'}] : []}});
       J.rrSexo = 1; J.rrPegar = '300101\\n300999';`);
  await run(`pegarRopa(J)`);
  ok(run(`/300999/.test(J.rrPegarInf) && J.borr.ruleta_ropa.piezas.some(p => p.item === 101)`),
    '⟲ un código que no está en el catálogo: no se cambia nada y se dice cuál');
  run(`proxima = (ruta) => ({ok: true, d: {items: [{item: Number(ruta.split('q=')[1]), nombre: 'Prenda ' + ruta.split('q=')[1]}]}});
       J.rrPegar = 'simple\\n300101\\ndetallada\\n300150';`);
  await run(`pegarRopa(J)`);
  ok(run(`J.borr.ruleta_ropa.piezas.map(p => p.item + ':' + p.sexo).join() === '201:2,300101:1,300150:1'
       && J.borr.ruleta_ropa.piezas[2].nombre === 'Prenda 300150' && J.rrPegar === ''`),
    'reemplazar toda la de chico: la de chica queda, las nuevas llevan su nombre del catálogo');
  run(`J.rrPegar = '300101\\n300101';`);
  await run(`pegarRopa(J)`);
  ok(run(`/Repetido: 300101/.test(J.rrPegarInf)`), '⟲ un código repetido no se acepta');

  console.log('4 · los premios mayores');
  ok(run(`edMayor(J).includes('Aura &lt;b&gt;Fuego&lt;/b&gt;') && !edMayor(J).includes('<b>Fuego')`),
    '⟲ el nombre se muestra como texto, nunca como HTML');
  ok(run(`edMayor(J).includes('1 premio fuera de la lista') && edRuleta(J).includes('se cambian abajo, en «Premios mayores»')`),
    'dice cuántos quedaron fuera, y la ruleta ya no dice «se cambian en el juego»');
  run(`accionJc({dataset: {accion: 'jc-rm-mover', i: '1', d: '-1'}});
       cambioJc({dataset: {jc: 'rm-tipo', i: '1'}, value: 'largada', type: 'select-one'}, true);`);
  ok(run(`J.borr.ruleta_mayor.piezas.map(p => p.item + p.tipo).join() === '901montura,900largada'`), 'se reordena y cambia el tipo');
  ok(run(`tipoMayor('Montura: Silla') === 'montura' && tipoMayor('Ceremonia Justa') === 'largada' && tipoMayor('Aura X') === 'aura'`),
    'al agregar, el tipo se adivina del nombre');

  console.log('5 · publicar');
  run(`proxima = (ruta, c) => ({ok: true, d: Object.assign(SERVIDOR(), {ok: true, [c.clave]: c.valor})}); pedidos = []; publicarJ();`);
  await run('pendiente');
  const enviados = run(`pedidos.filter(x => x.ruta === 'contenido').map(x => x.cuerpo)`);
  ok(enviados.map(x => x.clave).sort().join() === 'lucky_star,ruleta_mayor,ruleta_ropa', 'se publican las tres partes, cada una con su clave');
  const lk = enviados.find(x => x.clave === 'lucky_star').valor, rm = enviados.find(x => x.clave === 'ruleta_mayor').valor;
  ok(!JSON.stringify(lk).includes('nombre') && !JSON.stringify(lk).includes('pct') && lk.bronce[0].tipo === 'rcoin',
    '⟲ la Lucky Star viaja sin nombres ni %');
  ok(JSON.stringify(rm.fuera) === JSON.stringify({899: 'Aura vieja'}), '`fuera` del premio mayor vuelve tal cual');
  ok(run(`!suciasJc(J).length && !J.publicando`), 'después de publicar, nada queda sin publicar');

  console.log('6 · un server sin Lucky Star (o viejo)');
  run(`var J2 = nuevoJc({servidor: Object.assign(SERVIDOR(), {lucky_star: null}), puede_editar: true}, 'r2beat2013', 'live');`);
  ok(run(`!J2.borr.lucky_star && tabsC(J2).includes('lucky_star') && edLucky(J2).includes('La Lucky Star no está en este server')
       && previaLucky(J2).includes('no tiene Lucky Star')`), 'la pestaña está y dice «La Lucky Star no está en este server», sin romperse');
  run(`var J3 = nuevoJc({servidor: {cambiado: {}, asistencia: {}, ruleta: {casillas: []}, tira: [], ruleta_mayor_total: 60}, puede_editar: true}, 'r2beat2013', 'live');`);
  ok(run(`edRopa(J3) === '' && edMayor(J3) === '' && edRuleta(J3).includes('se cambian en el juego') && !suciasJc(J3).length`),
    '⟲ un server viejo (sin las claves nuevas): la ruleta queda como antes');
  run(`var J4 = nuevoJc({servidor: SERVIDOR(), puede_editar: false}, 'r2beat2013', 'live');`);
  ok(run(`!edLucky(J4).includes('jc-lk-agregar') && !edRopa(J4).includes('jc-rr-agregar') && !edMayor(J4).includes('jc-rm-quitar')
       && edLucky(J4).includes(' disabled')`), '⟲ quien sólo mira no ve botones para cambiar nada');

  console.log('7 · ★ 05-dic Eventos x2 (el horario bonus)');
  run(`var HBS = () => Object.assign(SERVIDOR(), {horario_bonus_hay: true, horario_bonus: {activo: true, x: 2, de_fabrica: true,
         ahora: {exp: 2, coin: 1}, hora: 'lunes 20:30', horas: {}, dias: {lunes: [['20:00', '22:00', 'ambos'], [22, 23, 'exp']],
         sabado: [[0, 2, 'rcoin']], domingo: [['08:30', '09:00', 'exp']]}}});
       var H = nuevoJc({servidor: HBS(), puede_editar: true, es_admin: true}, 'r2beat2013', 'live'); S.jc = H; H.tab = 'horario_bonus';`);
  ok(run(`tabsC(H).join() === 'asistencia,ruleta,lucky_star,horario_bonus,tira' && !tabsC(J).includes('horario_bonus')`),
    'la pestaña «Eventos x2» aparece sólo si el server tiene el horario');
  ok(run(`JSON.stringify(H.borr.horario_bonus.dias.lunes) === '[[20,22,"ambos"],[22,23,"exp"]]' && H.hb.G.lunes[21] === 'ambos'
       && H.hb.G.sabado[1] === 'rcoin' && !suciasJc(H).length`), 'la grilla se arma de las franjas («20:00» = 20) y nada queda sin publicar');
  ok(run(`H.hb.medias && H.hb.G.domingo[8] === 'exp' && /medias horas/.test(edHorario(H))`),
    'una media hora (8:30) se muestra entera y lo avisa');
  ok(run(`hbHoras(H.hb.G).e === 4 && hbHoras(H.hb.G).c === 4 && hbHoras(H.hb.G).a === 6`), 'las horas por semana: EXP 4 · RCoin 4 · con algún bonus 6');
  run(`accionJc({dataset: {accion: 'jc-hb-pincel', q: 'rcoin'}}); accionJc({dataset: {accion: 'jc-hb-celda', d: 'martes', h: '10'}});
       accionJc({dataset: {accion: 'jc-hb-celda', d: 'martes', h: '11'}});`);
  ok(run(`JSON.stringify(H.borr.horario_bonus.dias.martes) === '[[10,12,"rcoin"]]' && suciasJc(H).includes('horario_bonus')`),
    'pintar dos horas seguidas hace UNA franja 10–12 y queda sin publicar');
  run(`accionJc({dataset: {accion: 'jc-hb-celda', d: 'martes', h: '10'}});`);
  ok(run(`JSON.stringify(H.borr.horario_bonus.dias.martes) === '[[11,12,"rcoin"]]'`), '⟲ tocarla con el mismo pincel la borra');
  run(`cambioJc({dataset: {jc: 'hb-x'}, value: '2.7', type: 'number'}, true);`);
  ok(run(`H.borr.horario_bonus.x === 2.5 && errNuevo(H, 'horario_bonus') === null`), 'el multiplicador va de a medio (2,7 → 2,5)');
  run(`cambioJc({dataset: {jc: 'hb-x'}, value: '50', type: 'number'}, true);`);
  ok(run(`H.borr.horario_bonus.x === 10`), '⟲ y no pasa de ×10 (el tope de .rate)');
  ok(run(`previaHorario(H).includes('Ahora</b> (lunes 20:30): EXP ×2 · RCoin normal')`), 'la vista previa dice qué toca ahora');
  run(`proxima = (ruta, c) => ({ok: true, d: Object.assign(HBS(), {ok: true})}); pedidos = []; publicarJ();`);
  await run('pendiente');
  const hb = run(`pedidos.filter(x => x.ruta === 'contenido' && x.cuerpo.clave === 'horario_bonus').map(x => x.cuerpo.valor)[0]`);
  ok(hb && hb.x === 10 && JSON.stringify(hb.dias.martes) === '[[11,12,"rcoin"]]' && !('ahora' in hb) && !('de_fabrica' in hb),
    'publicar manda {activo, x, dias} y nada de lo que el GET agrega');
  run(`pedidos = []; accionJc({dataset: {accion: 'jc-hb-fabrica'}});`);
  await run('pendiente');
  ok(run(`pedidos.length === 1 && pedidos[0].cuerpo.valor === 'fabrica'`), '«Volver al de fábrica» manda "fabrica"');
  run(`var H2 = nuevoJc({servidor: HBS(), puede_editar: true, es_admin: false}, 'r2beat2013', 'live'); S.jc = H2;
       accionJc({dataset: {accion: 'jc-hb-celda', d: 'martes', h: '3'}});`);
  ok(run(`!puedeJc(H2, 'horario_bonus') && !H2.hb.G.martes[3] && !edHorario(H2).includes('jc-hb-fabrica')
       && !edHorario(H2).includes('jc-hb-pincel') && edHorario(H2).includes(' disabled') && edHorario(H2).includes('permiso «Eventos x2»')`),
    '⟲ un moderador SIN el permiso lo ve pero no lo cambia');
  run(`var H4 = nuevoJc({servidor: HBS(), puede_editar: true, es_admin: false, puede_horario: true}, 'r2beat2013', 'live'); S.jc = H4;
       accionJc({dataset: {accion: 'jc-hb-celda', d: 'martes', h: '3'}});`);
  ok(run(`puedeJc(H4, 'horario_bonus') && H4.hb.G.martes[3] === 'ambos' && edHorario(H4).includes('jc-hb-fabrica')`),
    'con el permiso «Eventos x2» (puede_horario) el moderador sí pinta y publica');
  run(`var H3 = nuevoJc({servidor: Object.assign(HBS(), {horario_bonus_hay: false, horario_bonus: null}), puede_editar: true, es_admin: true}, 'r2beat2013', 'live');`);
  ok(run(`!tabsC(H3).includes('horario_bonus') && !H3.borr.horario_bonus`), '⟲ un server sin horario: no hay pestaña');

  console.log('8 · ★ 06-dic los bonos al azar (Soplón y Sapo) en Eventos x2');
  run(`var BAS = () => Object.assign(HBS(), {bonos_azar_hay: true, bonos_azar_nombres: {soplon: 'Bono Soplón', sapo: 'Bono <b>Sapo'},
         bonos_azar: {soplon: {activo: false, exp: 1000, desde: 22, hasta: 23, dias: ['lunes', 'martes']},
                      sapo: {activo: true, exp: 800, desde: 20, hasta: 24, dias: ['domingo']}, de_fabrica: false, por: 'jefa', cuando: 'hoy', ahora: ['sapo']}});
       var B = nuevoJc({servidor: BAS(), puede_editar: true, es_admin: true}, 'r2beat2013', 'live'); S.jc = B; B.tab = 'horario_bonus';`);
  ok(run(`const h = edHorario(B); h.includes('Bono Soplón') && h.includes('Bono &lt;b&gt;Sapo') && !h.includes('<b>Sapo') && h.includes('corriendo ahora')
       && (h.match(/data-accion="jc-ba-sw"/g) || []).length === 2 && h.includes('Apagado') && h.includes('Prendido')`),
    'la pestaña muestra los dos bonos (escapados), cuál está prendido y cuál corre ahora');
  ok(run(`edHorario(B).includes('data-accion="jc-ba-guardar" disabled')`), '⟲ sin cambios, «Guardar los bonos» está apagado');
  run(`proxima = (ruta, c) => ({ok: true, d: Object.assign(BAS(), {ok: true})}); pedidos = []; accionJc({dataset: {accion: 'jc-ba-sw', k: 'soplon'}});`);
  await run('pendiente');
  const sw = run(`pedidos.filter(x => x.ruta === 'contenido' && x.cuerpo.clave === 'bonos_azar').map(x => x.cuerpo.valor)[0]`);
  ok(sw && sw.soplon.activo === true && sw.sapo.activo === true && sw.soplon.exp === 1000 && !('ahora' in sw) && !('de_fabrica' in sw),
    'un clic en «Apagado» lo PRENDE y se guarda ya (el otro bono queda como estaba)');
  run(`cambioJc({dataset: {jc: 'ba-exp', k: 'sapo'}, value: '70000', type: 'number'}, true); accionJc({dataset: {accion: 'jc-ba-dia', k: 'sapo', d: 'sabado'}});`);
  ok(run(`B.ba.sapo.exp === 65535 && B.ba.sapo.dias.includes('sabado') && !edHorario(B).includes('data-accion="jc-ba-guardar" disabled')`),
    'la EXP no pasa de 65535, los días se tocan y «Guardar los bonos» se prende');
  run(`pedidos = []; accionJc({dataset: {accion: 'jc-ba-guardar'}});`);
  await run('pendiente');
  ok(run(`pedidos.length === 1 && pedidos[0].cuerpo.valor.sapo.exp === 65535 && pedidos[0].cuerpo.valor.sapo.dias.includes('sabado')`),
    '«Guardar los bonos» manda la EXP y los días nuevos');
  run(`B.ba = null; edHorario(B); B.ba.soplon.desde = 23; B.ba.soplon.hasta = 22; pedidos = []; accionJc({dataset: {accion: 'jc-ba-guardar'}});`);
  ok(run(`pedidos.length === 0 && /antes que/.test(B.err.bonos_azar || '')`), '⟲ «desde» después de «hasta»: no viaja y lo dice');
  run(`var B2 = nuevoJc({servidor: BAS(), puede_editar: true, es_admin: false}, 'r2beat2013', 'live'); S.jc = B2; edHorario(B2); pedidos = [];
       accionJc({dataset: {accion: 'jc-ba-sw', k: 'soplon'}});`);
  ok(run(`pedidos.length === 0 && !edHorario(B2).includes('jc-ba-guardar') && edHorario(B2).includes('permiso «Eventos x2»')`),
    '⟲ un moderador SIN el permiso los ve pero no los prende ni guarda');
  run(`var B3 = nuevoJc({servidor: Object.assign(HBS(), {bonos_azar_hay: false}), puede_editar: true, es_admin: true}, 'r2beat2013', 'live');`);
  ok(run(`/no están en este server/.test(edHorario(B3)) && !edHorario(B3).includes('jc-ba-sw')`), '⟲ un server sin los bonos: lo dice, sin botones');

  process.stdout.write(`\n✔ probar_contenido_panel: ${controles} controles, 0 fallas\n`);
})().catch(e => { process.stdout.write(`\n✘ ${e.message}\n`); process.exit(1); });

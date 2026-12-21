'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const {resumir} = require('./metricas');
const {INSTRUCTORS, CHALLENGE_VALIDATORS} = require('./generar-asistentes');

test('Sin participantes, las siete semanas se conservan a cero', () => {
  const datos = resumir([], () => assert.fail());
  assert.equal(datos.participantes, 0);
  assert.deepEqual(datos.semanas.map(s => s.completaron), Array(7).fill(0));
});

test('Cuenta una vez por estudiante, sin instructores, nombres ni enlaces privados', () => {
  const lista = ['aprendiz-a', 'APRENDIZ-A', 'aprendiz-b', INSTRUCTORS[0]].map(github => ({github}));
  const datos = resumir(lista, u => {
    const completo = u === 'aprendiz-a';
    return {hasPortfolioDir:true, totalSolvedChallenges:completo ? 32 : 1, hasProyectoFinal:completo,
      detailedReport:Object.entries(CHALLENGE_VALIDATORS).map(([weekKey, retos]) =>
        ({weekKey, isComplete:completo, solvedCount:completo ? retos.length : 0}))};
  });
  assert.equal(datos.participantes, 2);
  assert.equal(datos.conProgreso, 2);
  assert.equal(datos.retosResueltos, 33);
  assert.equal(datos.completaron, 1);
  assert.equal(datos.proyectos, 1);
  assert.deepEqual(datos.semanas.map(s => s.completaron), Array(7).fill(1));
  assert.doesNotMatch(JSON.stringify(datos), /aprendiz|github|https:/i);
});

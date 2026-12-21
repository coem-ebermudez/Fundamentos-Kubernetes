'use strict';

const g = require('./generar-asistentes.js');
const programa = require('../recursos/programa.json');

function resumir(personas, evaluar) {
  const usuarios = new Set(personas.map(p => g.cleanGithubUser(p.github).toLowerCase())
    .filter(u => u && !g.INSTRUCTORS.includes(u)));
  const semanas = programa.semanas.map(({tema}, i) => ({
    semana: 'semana-' + String(i).padStart(2, '0'), tema, completaron: 0
  }));
  const datos = {participantes: usuarios.size, conProgreso: 0, completaron: 0,
    retosResueltos: 0, proyectos: 0, semanas};
  for (const usuario of usuarios) {
    const progreso = evaluar(usuario);
    datos.conProgreso += Number(progreso.totalSolvedChallenges > 0);
    datos.retosResueltos += progreso.totalSolvedChallenges;
    datos.completaron += Number(g.cumpleRetosCertificado(progreso));
    datos.proyectos += Number(progreso.hasProyectoFinal);
    for (const fila of semanas) {
      const reporte = progreso.detailedReport.find(r => r.weekKey === fila.semana);
      if (reporte?.isComplete) fila.completaron++;
    }
  }
  return datos;
}

if (require.main === module) {
  const retos = g.discoverOfficialChallenges();
  const datos = resumir(require('../asistentes.json'), u => g.evaluateUserProgress(u, retos));
  console.log(JSON.stringify(datos));
}
module.exports = {resumir};

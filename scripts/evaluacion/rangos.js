'use strict';

module.exports = function calcularRango(completedWeeksCount, points) {
  let rango = '⛵ Marinero';
  if (completedWeeksCount >= 7 && points >= 1000) {
    rango = '🏆 Almirante K8s';
  } else if (completedWeeksCount >= 7) {
    rango = '⚓ Capitán K8s';
  } else if (completedWeeksCount >= 2) {
    rango = '🧭 Timonel K8s';
  }

  return rango;
};

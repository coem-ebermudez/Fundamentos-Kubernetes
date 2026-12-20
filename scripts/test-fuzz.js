'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { CHALLENGE_VALIDATORS, isValidGithubUsername } = require('./generar-asistentes');
const rango = require('./evaluacion/rangos');

// Semilla fija para reproducir cada fallo en local y en Actions.
function generador(semilla) {
  return n => {
    semilla = (Math.imul(1664525, semilla) + 1013904223) >>> 0;
    return semilla % n;
  };
}

test('Los 32 validadores toleran entradas truncadas, Unicode y YAML incompleto', () => {
  const elegir = generador(20261220);
  const tokens = ['\0', '\n', '\r\n', '☕', '---', ': ', '[]', '#', '  ', 'kind: Pod',
    'metadata:', 'containers:', 'image: nginx:alpine', 'FROM ', 'spec:', 'name:', '{{', '}}',
    'port:', 'secretKeyRef:', '!!str', 'null', '0', '- ', '1e999', '🧪', '\t'];
  const rutas = ['Dockerfile', 'Chart.yaml', 'deployment.yaml', 'values.yaml', 'values-prod.yaml', '.dockerignore'];
  const retos = Object.values(CHALLENGE_VALIDATORS).flat();
  assert.equal(retos.length, 32);
  for (const reto of retos) {
    for (let i = 0; i < 128; i++) {
      const contenido = Array.from({ length: elegir(96) }, () => tokens[elegir(tokens.length)]).join('');
      const files = [{ relPath: reto.name + '/' + rutas[elegir(rutas.length)], content: contenido }];
      const resultado = reto.validate(files);
      const caso = reto.name + ' iteración ' + i;
      assert.equal(typeof resultado, 'boolean', caso);
      assert.equal(reto.validate(files), resultado, caso);
    }
  }
});

test('Separadores de rutas y controles invalidan nombres de usuario', () => {
  const elegir = generador(42);
  for (let i = 0; i < 512; i++) {
    const valor = 'user' + ['/', '\\', '\0', '\n', '..', '@', ' '][elegir(7)] + elegir(10000);
    assert.equal(isValidGithubUsername(valor), false);
  }
});

test('Límites de XP y semanas para Almirante', () => {
  for (let semanas = 0; semanas <= 7; semanas++) {
    for (const xp of [0, 330, 400, 999, 1000, 1001]) {
      assert.equal(rango(semanas, xp).includes('Almirante'), semanas === 7 && xp >= 1000);
    }
  }
});

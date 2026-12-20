const assert = require('node:assert/strict');
const {test} = require('node:test');
const avisar = require('./avisar-certificados');

test('Solo una notificación en el PR fusionado del titular que incluye entregas', async () => {
  const ficha = {id: 'KCF-' + 'A'.repeat(32), usuario: 'ana', carpeta: 'Ana'};
  const comentarios = [];
  const api = {
    pulls: {list: 'prs', listFiles: 'files'},
    issues: {listComments: 'comments', async createComment({issue_number, body}) {
      assert.equal(issue_number, 4);
      comentarios.push({user: {login: 'github-actions[bot]'}, body});
    }}
  };
  const paginate = async (tipo, args) => {
    if (tipo === 'files') return [{filename: args.pull_number === 4 ?
      'aportes-comunidad/soluciones-retos/Ana/semana-06/01.yaml' : 'README.md'}];
    return comentarios;
  };
  paginate.iterator = async function* () {
    yield {data: [1, 2, 3, 4].map(number => ({
      number, merged_at: number !== 1, user: {login: number === 2 ? 'Luis' : 'Ana'}
    }))};
  };
  const deps = {github:{rest:api, paginate}, context:{repo:{}}, core:{warning:assert.fail}};
  await avisar(deps, ficha);
  await avisar(deps, ficha);
  assert.equal(comentarios.length, 1);
  assert(comentarios[0].body.includes(ficha.id));
});

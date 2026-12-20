"""Pruebas sin red con los scripts reales de los workflows y respuestas simuladas."""
import json
import os
from pathlib import Path
import subprocess
import unittest

import yaml


def steps(workflow, job):
    path = Path(__file__).resolve().parents[2] / '.github/workflows' / (workflow + '.yml')
    return yaml.safe_load(path.read_text())['jobs'][job]['steps']


class Flujos(unittest.TestCase):
    def test_scripts(self):
        scripts = [s['with']['script']
                   for workflow, job in [('validar-pr-estudiante', 'validar-pr'),
                                         ('comentar-pr-estudiante', 'comentar-pr'),
                                         ('lint-yaml', 'alcance')]
                   for s in steps(workflow, job) if 'script' in s.get('with', {})]
        subprocess.run(['node', '-e', r"""
const assert = require('node:assert/strict');
const AsyncFunction = (async () => {}).constructor;
const [validate, find, comment, scope] = JSON.parse(process.argv[1]).map(
  s => new AsyncFunction('github','context','core','require',s));
const pr = {number:1, user:{login:'dependabot[bot]',type:'Bot'}, changed_files:1,
  head:{repo:{id:2},ref:'dependabot/pip/example',sha:'abc'}, base:{repo:{id:2},ref:'main'},state:'open'};
const context = {repo:{owner:'owner'},eventName:'pull_request',payload:{pull_request:pr,
  workflow_run:{head_sha:'abc',head_branch:pr.head.ref,head_repository:{id:2},pull_requests:[]}}};
let items = [{filename:'scripts/ci/python/requirements.txt',status:'modified'}];
let failures = 0, posts = 0, report;
const output = {};
const github = {paginate:async()=>items,rest:{
  pulls:{get:async()=>({data:pr})},actions:{},issues:{createComment:()=>posts++}}};
const core = {setFailed:()=>failures++,info:()=>{},setOutput:(k,v)=>output[k]=v};
const fs = {mkdirSync:()=>{},writeFileSync:(_,v)=>report=JSON.parse(v),
  existsSync:()=>true,statSync:()=>({size:500}),readFileSync:()=>JSON.stringify(report)};
const run = fn => fn(github,context,core,n=>n==='fs'?fs:require(n));
(async()=>{
  await run(validate);
  assert.equal(failures,0);
  assert.equal(report,undefined);
  await run(scope);
  assert.deepEqual(output,{proyecto:true,enlaces:false});
  items = [{filename:'certificados/registro.json',status:'modified'}];
  await run(validate);
  assert.equal(failures,1);
  pr.user = {login:'estudiante',type:'User'};
  await run(validate);
  assert.equal(failures,2);
  assert.equal(report.sha,'abc');
  items = [];
  await run(find);
  assert.equal(output.id,undefined);
  await run(comment);
  assert.equal(posts,1);
  pr.head.sha='new';
  await run(comment);
  assert.equal(posts,1);
  pr.head.sha='abc';
  report.prNumber='1';
  await run(comment);
  assert.equal(failures,3);
  items = [{filename:'aportes-comunidad/soluciones-retos/a/README.md'}];
  await run(scope);
  assert.deepEqual(output,{proyecto:false,enlaces:false});
  items[0].previous_filename='proyecto-final/README.md';
  await run(scope);
  assert.deepEqual(output,{proyecto:true,enlaces:true});
})().catch(e=>{console.error(e);process.exitCode=1});
""", json.dumps(scripts)], check=True)

    def test_calidad(self):
        command = steps('lint-yaml', 'calidad')[0]['run']
        jobs = {name: {'result': 'success'} for name in
                ['lint-yaml', 'controles', 'alcance', 'enlaces', 'proyecto']}
        jobs['alcance']['outputs'] = {'enlaces': 'false', 'proyecto': 'true'}
        jobs['enlaces']['result'] = 'skipped'
        for result in ['success', 'skipped', 'failure', 'cancelled']:
            jobs['proyecto']['result'] = result
            proc = subprocess.run(['bash', '-ec', command], capture_output=True,
                                  env={**os.environ, 'RESULTADOS': json.dumps(jobs)})
            self.assertEqual(proc.returncode == 0, result == 'success', proc.stderr)


if __name__ == '__main__':
    unittest.main()

"""Comprueba los filtros de los jobs con eventos simulados, sin claves ni llamadas a GitHub."""
import ast
from pathlib import Path
import unittest

import yaml


OFICIAL = 'edwinbermudez91/Fundamentos-Kubernetes'
FORK = 'estudiante/Fundamentos-Kubernetes'
FILTRO = f"github.repository == '{OFICIAL}'"
FLUJOS = {p.stem: yaml.safe_load(p.read_text())['jobs']
          for p in (Path(__file__).resolve().parents[2] / '.github/workflows').glob('*.yml')}


def aplica(flujo, job, repo, evento, rama='main', mensaje='', etiquetas=()):
    # Solo el subconjunto booleano que usan estos filtros. Rechaza otros operadores.
    condicion = FLUJOS[flujo][job].get('if', 'True')
    valores = {'github.repository': repo, 'github.event_name': evento,
               'github.ref': 'refs/heads/' + rama,
               'github.event.head_commit.message': mensaje,
               'github.event.issue.labels.*.name': etiquetas}
    for campo, valor in valores.items():
        condicion = condicion.replace(campo, repr(valor))
    condicion = condicion.replace('&&', ' and ').replace('||', ' or ').replace('!contains', 'not contains')

    def resolver(nodo):
        if isinstance(nodo, ast.BoolOp):
            return (all if isinstance(nodo.op, ast.And) else any)(resolver(v) for v in nodo.values)
        if isinstance(nodo, ast.UnaryOp) and isinstance(nodo.op, ast.Not):
            return not resolver(nodo.operand)
        if isinstance(nodo, ast.Compare) and len(nodo.ops) == 1 and isinstance(nodo.ops[0], (ast.Eq, ast.NotEq)):
            iguales = ast.literal_eval(nodo.left) == ast.literal_eval(nodo.comparators[0])
            return iguales if isinstance(nodo.ops[0], ast.Eq) else not iguales
        if isinstance(nodo, ast.Call) and isinstance(nodo.func, ast.Name) and nodo.func.id == 'contains':
            return ast.literal_eval(nodo.args[1]) in ast.literal_eval(nodo.args[0])
        if isinstance(nodo, ast.Constant) and isinstance(nodo.value, bool):
            return nodo.value
        raise ValueError(condicion)

    return resolver(ast.parse(condicion, mode='eval').body)


class Forks(unittest.TestCase):
    def test_sincronizar_main(self):
        for evento in ['push', 'workflow_dispatch']:
            for repo in [OFICIAL, FORK, 'edwinbermudez91/otro']:
                self.assertEqual(aplica('gamificacion-asistentes', 'actualizar-rango', repo, evento),
                                 repo == OFICIAL)
        self.assertFalse(aplica('gamificacion-asistentes', 'actualizar-rango', OFICIAL, 'push', rama='otra'))
        self.assertFalse(aplica('gamificacion-asistentes', 'actualizar-rango', OFICIAL, 'push', mensaje='[skip ci]'))

    def test_formularios(self):
        for nombre, etiqueta in [('registro', 'registro-asistente'), ('bitacora', 'bitacora-semanal'),
                                  ('bonus-comunidad', 'bonus-comunidad')]:
            flujo = nombre + '-formulario'
            job, = FLUJOS[flujo]
            for repo in [FORK, OFICIAL]:
                for etiquetas in [(), (etiqueta,)]:
                    self.assertEqual(aplica(flujo, job, repo, 'issues', etiquetas=etiquetas),
                                     repo == OFICIAL and bool(etiquetas))

    def test_publicacion_solo_oficial(self):
        for flujo in ['firmar-imagen', 'probar-app', 'welcome-pr', 'comentar-pr-estudiante',
                      'certificados', 'aprobar-certificado', 'revocar-certificado',
                      'auditar-certificados', 'recuperar-certificados']:
            for job, datos in FLUJOS[flujo].items():
                if not datos.get('needs'):
                    self.assertTrue(datos.get('if', '').startswith(FILTRO + ' &&'), (flujo, job))

    def test_laboratorios_manuales_en_fork(self):
        for flujo, job in [('integration-kind', 'integracion'), ('integration-kind', 'macos'),
                           ('kubernetes-avanzado', 'laboratorio'), ('seguridad', 'scorecard'),
                           ('validar-proyecto-final', 'escanear-imagenes-trivy')]:
            for evento in ['push', 'pull_request', 'schedule', 'workflow_dispatch']:
                self.assertEqual(aplica(flujo, job, FORK, evento), evento == 'workflow_dispatch', (flujo, job))
                self.assertEqual(aplica(flujo, job, OFICIAL, evento),
                                 job != 'macos' or evento in ['schedule', 'workflow_dispatch'])

    def test_validaciones_disponibles(self):
        for flujo, job in [('lint-yaml', 'lint-yaml'), ('lint-yaml', 'controles'),
                           ('check-links', 'check-links'), ('validar-pr-estudiante', 'validar-pr'),
                           ('validar-proyecto-final', 'validar-proyecto-final')]:
            for repo in (FORK, OFICIAL):
                self.assertTrue(aplica(flujo, job, repo, 'pull_request'), (flujo, job))
        self.assertFalse(aplica('validar-proyecto-final', 'validar-proyecto-final', FORK, 'schedule'))


if __name__ == '__main__':
    unittest.main(verbosity=2)

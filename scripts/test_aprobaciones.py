"""Pruebas sin API, publicaciones ni datos de participantes reales."""
import json
import os
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

import aprobaciones as app


class Aprobacion(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.raiz = Path(tmp.name)
        self.personas = [{"github": "Ana", "nombre": "Ana Pérez"}]
        (self.raiz / "asistentes.json").write_text(json.dumps(self.personas))
        self.ficha = dict(usuario="ana", nombre="Ana Pérez", cumple=True,
                          habilidades=[], carpeta="Ana")
        self.run = dict(id=123, conclusion="success", head_sha="f" * 40,
                        head_branch="main", event="workflow_dispatch",
                        display_title="Certificado para @ana")
        self.revision = dict(state="approved", user={"id": app.REVISOR},
                             environments=[{"name": "certificados"}])
        self.runs = [self.run]
        self.mock(patch.dict(os.environ, CERTIFICADOS_AUTORIZADOS="[]",
                             KCF_RELEASE="kcf-certificados-123"))
        os.environ.pop("GITHUB_OUTPUT", None)
        os.environ.pop("GITHUB_STEP_SUMMARY", None)
        self.mock(patch.object(app, "aviso"))
        self.mock(patch.object(app.cert, "ROOT", self.raiz))
        self.mock(patch.object(app.cert, "DEST", self.raiz))
        self.mock(patch.object(app.cert, "participante", side_effect=lambda *a, **kw: self.ficha.copy()))
        self.mock(patch.object(app, "api", side_effect=self.api))
        self.enviar = self.mock(patch.object(app.subprocess, "run"))

    def mock(self, cambio):
        self.addCleanup(cambio.stop)
        return cambio.start()

    def api(self, ruta, *args):
        if "workflows/" in ruta:
            return [{"workflow_runs": self.runs}]
        if ruta.endswith("/approvals"):
            return [self.revision]
        if ruta.startswith("contents/"):
            return self.personas
        self.fail(ruta)

    def test_solicitar_solo_al_completar(self):
        self.runs.clear()
        self.ficha["cumple"] = False
        app.procesar()
        self.enviar.assert_not_called()
        self.ficha["cumple"] = True
        self.assertEqual(app.procesar(), [{"usuario":"ana", "tipo":"Certificado"}])
        self.enviar.assert_not_called()
        self.assertFalse(app.emitidos())

    def test_no_duplicar_ni_emitir_tras_rechazo(self):
        self.runs.append(dict(self.run, id=124, conclusion=None))
        for estado in (None, "failure", "cancelled"):
            self.runs[-1]["conclusion"] = estado
            app.procesar()
        self.enviar.assert_not_called()
        self.assertFalse(app.emitidos())

    def test_revisor_y_entorno_obligatorios(self):
        for cambio in ({"state": "rejected"}, {"user": {"id": 1}}, {"environments": []}):
            with patch.dict(self.revision, cambio):
                with self.assertRaises(ValueError):
                    app.acreditar(self.run, self.ficha)
                app.procesar()
        self.assertFalse(app.emitidos())

    def test_cambio_de_identidad_o_progreso(self):
        self.ficha["nombre"] = "Otra persona"
        app.procesar()
        self.ficha["nombre"] = "Ana Pérez"
        self.ficha["cumple"] = False
        app.procesar()
        self.assertFalse(app.emitidos())

    def test_fallo_portafolio_revierte_emision(self):
        def evaluar(usuario, actualizar=False):
            if actualizar:
                raise OSError("Fallo simulado")
            return self.ficha.copy()
        with patch.object(app.cert, "participante", side_effect=evaluar):
            app.procesar()
        self.assertFalse(app.emitidos())
        app.procesar()
        self.assertTrue(app.emitidos())

    def test_historial_impide_repetir_rechazo(self):
        self.revision["state"] = "rejected"
        self.run["conclusion"] = "failure"
        app.procesar()
        self.runs.clear()
        self.assertEqual(app.procesar(), [])
        self.assertIn("rechazada", (self.raiz / "historial.json").read_text())

    def test_actualizar_proyecto_individual(self):
        app.procesar()
        archivo, = self.raiz.glob("KCF-*/registro.json")
        antes = json.loads(archivo.read_text())
        self.ficha["proyectoFinal"] = True
        self.assertEqual(app.procesar(), [{"usuario":"ana", "tipo":"Proyecto final"}])
        self.runs.append(dict(self.run, id=125, display_title="Proyecto final para @ana"))
        with patch.dict(os.environ, KCF_RELEASE="kcf-certificados-125"):
            app.procesar()
            app.procesar()
        actual = json.loads(archivo.read_text())
        self.assertEqual(actual["id"], antes["id"])
        self.assertEqual(actual["fecha"], antes["fecha"])
        self.assertTrue(actual["proyectoFinal"])
        self.assertEqual(actual["anterior"], antes["release"])
        self.assertEqual(actual["actualizacion"]["revision"], 125)

    def test_aprobar_conservar_y_revocar(self):
        app.procesar()
        registro, = self.raiz.glob("KCF-*/registro.json")
        antes = registro.read_bytes()
        self.assertEqual(json.loads(antes)["aprobacion"]["revision"], 123)
        self.runs.clear()
        app.procesar()
        self.assertEqual(antes, registro.read_bytes())
        app.cert.revocar(registro.parent.name)
        app.procesar()
        self.enviar.assert_not_called()
        self.assertFalse((registro.parent / "certificado.pdf").exists())


if __name__ == "__main__":
    unittest.main()

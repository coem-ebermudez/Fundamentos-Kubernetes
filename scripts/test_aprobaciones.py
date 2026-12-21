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
        self.mock(patch.object(app.cert.programa, "edicion", return_value=None))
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

    def test_ascenso_almirante(self):
        app.procesar()
        carpeta, = self.raiz.glob("KCF-*")
        capitan = (carpeta / "insignia.json").read_bytes()
        extra = carpeta / "almirante.json"
        self.assertFalse(extra.exists())
        self.ficha["esAlmirante"] = True
        self.assertEqual(app.procesar(), [{"usuario":"ana", "tipo":"Almirante"}])
        self.runs.append(dict(self.run, id=126, display_title="Almirante para @ana"))
        with patch.dict(os.environ, KCF_RELEASE="kcf-certificados-126"):
            app.procesar()
            self.assertEqual(app.procesar(), [])
        from PIL import Image
        for nombre in ("insignia", "almirante"):
            datos = (carpeta / (nombre + ".json")).read_text()
            archivo = carpeta / (nombre + ".png")
            self.assertEqual(archivo.read_bytes().count(b"iTXtopenbadges" + bytes(5)), 1)
            with Image.open(archivo) as imagen:
                self.assertEqual(imagen.text["openbadges"], datos)
                imagen.load()
        self.assertEqual(capitan, (carpeta / "insignia.json").read_bytes())
        self.assertEqual(json.loads(extra.read_text())["badge"], app.cert.PAGES + "almirante.json")
        self.assertIn("rango-almirante.svg", (carpeta / "index.html").read_text())
        app.cert.revocar(carpeta.name)
        self.assertTrue(json.loads(extra.read_text())["revoked"])
        self.assertFalse(list(carpeta.glob("*.png")))
        self.assertNotIn("Credly", (carpeta / "index.html").read_text())

    def test_actualizar_proyecto_individual(self):
        app.procesar()
        archivo, = self.raiz.glob("KCF-*/registro.json")
        antes = json.loads(archivo.read_text())
        self.assertFalse((archivo.parent / "arquitecto.json").exists())
        self.assertNotIn("Proyecto final · KubeCafé Express", (archivo.parent / "index.html").read_text())
        self.ficha["evidenciasProduccion"] = ["bonus-grafana-dashboard"]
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
        from PIL import Image
        with Image.open(archivo.parent / "arquitecto.png") as imagen:
            badge = json.loads(imagen.text["openbadges"])
        self.assertEqual(badge, json.loads((archivo.parent / "arquitecto.json").read_text()))
        self.assertEqual(badge["badge"], app.cert.PAGES + "arquitecto.json")
        self.assertEqual(badge["issuedOn"], actual["arquitectoEn"])
        self.assertFalse((archivo.parent / "almirante.json").exists())
        pagina = (archivo.parent / "index.html").read_text()
        self.assertIn("proyecto-final.svg", pagina)
        self.assertIn("Proyecto final · KubeCafé Express", pagina)
        self.assertIn("panel de Grafana", pagina)
        self.assertNotIn("con HPA", pagina)
        self.assertNotIn("Bonus de producción", app.cert.habilidades_proyecto(dict(actual, evidenciasProduccion=[])))
        app.cert.revocar(actual["id"])
        self.assertFalse((archivo.parent / "arquitecto.png").exists())
        self.assertTrue(json.loads((archivo.parent / "arquitecto.json").read_text())["revoked"])

    def test_ciclo_con_interrupcion_de_publicacion(self):
        import hashlib
        import runpy
        from contextlib import chdir
        from subprocess import CalledProcessError
        from panel_certificados import panel

        self.runs.clear()
        self.assertEqual(app.procesar(), [{"usuario": "ana", "tipo": "Certificado"}])
        self.runs.append(self.run)
        salida = self.raiz / "salida"
        os.environ["GITHUB_OUTPUT"] = str(salida)
        app.procesar()
        avisos = json.loads(salida.read_text().splitlines()[0].split("=", 1)[1])
        self.assertEqual(len(avisos), 1)
        codigo = avisos[0]["id"]
        ruta = self.raiz / codigo
        self.assertIn("organizationId=96950735", (ruta / "index.html").read_text())
        badge = json.loads((ruta / "insignia.json").read_text())
        from datetime import datetime
        self.assertIsNotNone(datetime.fromisoformat(badge["issuedOn"]).utcoffset())
        self.assertEqual(badge["recipient"]["identity"], "https://github.com/ana")
        self.assertEqual(badge["id"], app.cert.PAGES + codigo + "/insignia.json")
        modulo = runpy.run_path(str(Path(__file__).with_name("publicar-certificados.py")))
        publicar = modulo["publicar"]
        lote = os.environ["KCF_RELEASE"]
        releases = []
        subidas = []

        def github(*args):
            if args[0] == "api":
                if args[1].endswith("immutable-releases"):
                    return '{"enabled":true}'
                if "releases/tags/" in args[1]:
                    return json.dumps(releases[0])
                return json.dumps([releases])
            if args[1] == "create":
                releases.append(dict(tag_name=lote, draft=True, target_commitish="abc", assets=[]))
            elif args[1] == "upload":
                for archivo in map(Path, args[3:]):
                    subidas.append(archivo.name)
                    digest = hashlib.sha256(archivo.read_bytes()).hexdigest()
                    releases[0]["assets"].append(dict(name=archivo.name, digest="sha256:" + digest))
                    if len(subidas) == 1:
                        raise CalledProcessError(1, "interrupción simulada")
            elif args[1] == "edit":
                releases[0].update(draft=False, immutable=True)
            else:
                self.fail(args)

        with tempfile.TemporaryDirectory() as tmp, chdir(tmp), patch.dict(
                publicar.__globals__, gh=github), patch("subprocess.check_output", return_value="abc"):
            Path("certificados").symlink_to(self.raiz, target_is_directory=True)
            with self.assertRaises(CalledProcessError):
                publicar()
            publicar()
            publicar()
        self.assertEqual(subidas, [codigo + ".pdf", "aprobaciones.json"])
        self.assertEqual(len(releases), 1)
        app.procesar()
        self.assertIn("avisos=[]", salida.read_text())
        app.cert.revocar(codigo)
        self.assertTrue(json.loads((ruta / "insignia.json").read_text())["revoked"])
        self.assertNotIn("linkedin.com", (ruta / "index.html").read_text())
        os.environ["GITHUB_STEP_SUMMARY"] = str(self.raiz / "panel")
        panel()
        self.assertIn("revocado", (self.raiz / "panel").read_text())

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

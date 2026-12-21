"""Pruebas de emisión en un registro temporal sin credenciales reales."""
import os
import json
import hashlib
import runpy
import tempfile
import subprocess
import unittest
from pathlib import Path
from unittest.mock import patch

import certificados as cert
import integridad_certificados as integridad


class Emision(unittest.TestCase):
    def setUp(self):
        temporal = tempfile.TemporaryDirectory()
        self.addCleanup(temporal.cleanup)
        self.destino = Path(temporal.name)
        self.sustituir("DEST", self.destino)
        self.version = patch.object(cert.programa, 'edicion', return_value=None)
        self.edicion = self.version.start()
        self.addCleanup(self.version.stop)
        self.evaluar = self.sustituir("participante")
        self.evaluar.side_effect = lambda usuario, actualizar=False: {
            "nombre": "Estudiante de Prueba", "usuario": usuario,
            "cumple": usuario == "aprobado", "habilidades": [], "carpeta": usuario
        }

    def sustituir(self, campo, *valor):
        cambio = patch.object(cert, campo, *valor)
        self.addCleanup(cambio.stop)
        return cambio.start()

    def test_edicion_publicada(self):
        self.edicion.return_value = "1.2.3"
        cert.sincronizar({"aprobado"})
        carpeta, = self.destino.iterdir()
        self.assertIn("/tree/programa-v1.2.3", (carpeta / "index.html").read_text())
        self.edicion.return_value = "2.0.0"
        cert.sincronizar({"aprobado"})
        self.assertEqual(json.loads((carpeta / "registro.json").read_text())["programa"], "1.2.3")

    def test_lista(self):
        for valor in ("", "null", "{}", '["../ruta"]', '[""]', '["@usuario"]'):
            with self.subTest(valor=valor), patch.dict(os.environ, CERTIFICADOS_AUTORIZADOS=valor):
                with self.assertRaises(ValueError):
                    cert.autorizados()
        with patch.dict(os.environ, CERTIFICADOS_AUTORIZADOS='["Ana","ana"]'):
            self.assertEqual(cert.autorizados(), {"ana"})

    def test_sin_permiso_o_sin_retos(self):
        with self.assertRaises(ValueError):
            cert.sincronizar(set(), "aprobado")
        cert.sincronizar({"pendiente"})
        self.assertFalse(list(self.destino.iterdir()))

    def test_regeneracion_requiere_autorizacion_y_retos(self):
        cert.sincronizar({"aprobado"})
        carpeta, = self.destino.iterdir()
        original = (carpeta / "certificado.pdf").read_bytes()
        prueba = {"revision": 15, "tipo": "Regenerar", "revisor": 99342909}
        with self.assertRaises(ValueError):
            cert.regenerar(set(), "aprobado", prueba)
        with self.assertRaises(ValueError):
            cert.regenerar({"aprobado"}, "aprobado", None)
        self.evaluar.side_effect = lambda *a: {"cumple": False}
        with self.assertRaises(ValueError):
            cert.regenerar({"aprobado"}, "aprobado", prueba)
        self.assertEqual(original, (carpeta / "certificado.pdf").read_bytes())

    def test_verificar_acta_y_pdf(self):
        cert.sincronizar({"aprobado"}, aprobaciones={"aprobado": {"revision": 11}})
        carpeta, = self.destino.iterdir()
        ficha = json.loads((carpeta / "registro.json").read_text())
        pdf = carpeta / "certificado.pdf"
        def adjunto(nombre, datos):
            return {"name": nombre, "digest": "sha256:" + hashlib.sha256(datos).hexdigest()}
        release = {"immutable": True, "assets": [
            adjunto(carpeta.name + ".pdf", pdf.read_bytes()),
            adjunto("aprobaciones.json", integridad.serializar(integridad.acta([ficha])))]}
        integridad.verificar_lote(release, [ficha], self.destino)
        with self.assertRaises(ValueError), patch.dict(ficha["aprobacion"], revision=12):
            integridad.verificar_lote(release, [ficha], self.destino)
        pdf.write_bytes(b"cambio")
        with self.assertRaises(ValueError):
            integridad.verificar_lote(release, [ficha], self.destino)

    def test_recuperar_borrador_parcial(self):
        modulo = runpy.run_path(str(Path(__file__).with_name("publicar-certificados.py")))
        completar = modulo["completar"]
        a, b = self.destino / "a.pdf", self.destino / "b.pdf"
        a.write_bytes(b"ok")
        b.write_bytes(b"otro")
        release = {"draft": True, "target_commitish": "abc", "assets": [
            {"name": a.name, "digest": "sha256:" + hashlib.sha256(a.read_bytes()).hexdigest()}]}
        with patch("subprocess.check_output") as ejecutar:
            completar("lote", "abc", [a, b], release)
            self.assertEqual(ejecutar.call_args_list[0].args[0], ["gh", "release", "upload", "lote", str(b)])
            self.assertEqual(ejecutar.call_count, 2)
            a.write_bytes(b"alterado")
            with self.assertRaises(ValueError):
                completar("lote", "abc", [a, b], release)
            self.assertEqual(ejecutar.call_count, 2)

    def test_emision_y_revocacion(self):
        lista = {"aprobado"}
        cert.sincronizar(lista)
        carpeta, = self.destino.iterdir()
        pdf = carpeta / "certificado.pdf"
        contenido = pdf.read_bytes()
        self.assertTrue(contenido.startswith(b"%PDF"))
        self.assertIn(carpeta.name, (carpeta / "index.html").read_text())
        cert.sincronizar(lista)
        self.assertEqual(list(self.destino.iterdir()), [carpeta])
        self.assertEqual(pdf.read_bytes(), contenido)
        cert.sincronizar(set())
        self.assertIn('"publicarBoton": false', (carpeta / "registro.json").read_text())
        cert.revocar(carpeta.name)
        cert.sincronizar(lista)
        self.assertEqual(list(self.destino.iterdir()), [carpeta])
        self.assertFalse(pdf.exists())
        self.assertIn("Revocado", (carpeta / "index.html").read_text())


class Ediciones(unittest.TestCase):
    def test_insignia_por_copia(self):
        from xml.etree import ElementTree
        for version, estado, nombre in [('1.0.1', 'publicada', 'PROGRAMA'),
                                        ('12.345.678', 'propuesta', 'PROPUESTA')]:
            svg = ElementTree.fromstring(cert.programa.insignia(dict(version=version, estado=estado)))
            self.assertEqual(svg.attrib['aria-label'], f'{nombre} v{version}')
            self.assertEqual([t.text for t in svg.findall('.//{*}text')], [nombre, 'v' + version])
            self.assertEqual(svg.attrib['height'], '26')

    def test_etiqueta_y_manifiesto(self):
        with tempfile.TemporaryDirectory() as tmp:
            raiz = Path(tmp)
            def git(*args):
                subprocess.run(["git", "-c", "user.name=CI", "-c", "user.email=ci@example.org",
                                "-c", "commit.gpgsign=false", *args], cwd=raiz, check=True,
                               stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)

            archivo = raiz / cert.programa.ARCHIVO
            archivo.parent.mkdir()
            datos = {"version": "1.0.0", "estado": "propuesta"}
            archivo.write_text(json.dumps(datos))
            self.assertIsNone(cert.programa.edicion(raiz))
            datos["estado"] = "publicada"
            archivo.write_text(json.dumps(datos))
            git("init")
            git("add", ".")
            git("commit", "-m", "Primera edición")
            with self.assertRaises(subprocess.CalledProcessError):
                cert.programa.edicion(raiz)
            git("tag", "programa-v1.0.0")
            self.assertEqual(cert.programa.edicion(raiz), "1.0.0")
            archivo.write_text(json.dumps(dict(datos, cambio=True)))
            with self.assertRaises(ValueError):
                cert.programa.edicion(raiz)


if __name__ == "__main__":
    unittest.main()

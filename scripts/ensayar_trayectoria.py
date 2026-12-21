"""Conecta las etapas sintéticas de test-validadores.js con el emisor y el portafolio."""
import json
import os
from pathlib import Path
import shutil
import sys
import tempfile
import unittest
from unittest.mock import patch

import certificados as cert
from integridad_certificados import leer_registros
from portal_certificados import reconstruir, verificar_qr


class Trayectoria(unittest.TestCase):
    def test_participante(self):
        inicial, capitan, proyecto, almirante = json.load(sys.stdin)
        usuario = 'ci-test-almirante'
        with tempfile.TemporaryDirectory() as tmp:
            raiz = Path(tmp)
            destino = raiz / 'certificados'
            destino.mkdir()
            carpeta = raiz / 'aportes-comunidad' / 'soluciones-retos' / usuario
            carpeta.mkdir(parents=True)
            perfil = carpeta / 'README.md'
            (raiz / 'asistentes.json').write_text(json.dumps([
                {'nombre': 'Participante de prueba', 'github': usuario}]))
            shutil.copytree(cert.ROOT / 'scripts', raiz / 'scripts')
            # Solo sustituimos el descubrimiento y la reevaluación de las soluciones.
            evaluar = """
            const motor = require('./scripts/generar-asistentes.js');
            motor.discoverOfficialChallenges = () => ({});
            motor.evaluateUserProgress = () => require('./etapa.json');
            """ + cert.EVALUAR
            with patch.object(cert.programa, "edicion", return_value="1.0.0"), patch.multiple(
                    cert, ROOT=raiz, DEST=destino, EVALUAR=evaluar), patch.dict(
                    os.environ, KCF_RELEASE='kcf-certificados-1', KCF_AUTORIZACION='prueba'):
                etapa = raiz / 'etapa.json'
                etapa.write_text(json.dumps(inicial))
                cert.sincronizar({usuario})
                self.assertFalse(leer_registros(destino))
                etapa.write_text(json.dumps(capitan))
                cert.sincronizar(set())
                self.assertFalse(leer_registros(destino))
                cert.sincronizar({usuario})
                codigo, = leer_registros(destino)
                ficha = destino / codigo
                original = leer_registros(destino)[codigo]
                self.assertEqual(sum(h['retos'] for h in original['habilidades']), 32)
                self.assertEqual(cert.acreditadas(original), ['insignia'])
                self.assertIn(codigo + '.pdf', perfil.read_text())
                enlace = cert.PAGES + codigo + '/'
                verificar_qr((ficha / 'certificado.pdf').read_bytes(), enlace)
                for numero, progreso, tipo in [(2, proyecto, 'Proyecto final'), (3, almirante, 'Almirante')]:
                    etapa.write_text(json.dumps(progreso))
                    os.environ['KCF_RELEASE'] = f'kcf-certificados-{numero}'
                    revision = dict(revisor=99342909, revision=numero, tipo=tipo)
                    self.assertEqual(cert.regenerar({usuario}, usuario, revision,
                                                   proyecto=numero == 2, almirante=numero == 3), codigo)
                    actual = leer_registros(destino)[codigo]
                    self.assertEqual(actual['fecha'], original['fecha'])
                    self.assertEqual(actual['programa'], '1.0.0')
                    self.assertEqual(cert.acreditadas(actual), list(cert.INSIGNIAS)[:numero])
                    self.assertIn(actual['release'], perfil.read_text())
                    verificar_qr((ficha / 'certificado.pdf').read_bytes(), enlace)
                self.assertIn('Almirante', perfil.read_text())
                self.assertIn('Arquitecto', (ficha / 'index.html').read_text())
                with self.assertRaises(ValueError):
                    verificar_qr((ficha / 'certificado.pdf').read_bytes(), enlace + 'otro')
                cert.revocar(codigo)
                revocada = leer_registros(destino)[codigo]
                self.assertNotIn(codigo + '.pdf', perfil.read_text())
                shutil.rmtree(ficha)
                reconstruir(destino, revocada, None)
                self.assertFalse((ficha / 'certificado.pdf').exists())
                self.assertFalse(list(ficha.glob('*.png')))
                for nombre in cert.INSIGNIAS:
                    self.assertTrue(json.loads((ficha / (nombre + '.json')).read_text())['revoked'])


if __name__ == '__main__':
    unittest.main()

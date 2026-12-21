"""Audita los archivos públicos y reconstruye una copia aislada sin publicar."""
import argparse
import hashlib
import json
from pathlib import Path
import shutil
import subprocess
import tarfile
import tempfile
import time
from urllib.error import HTTPError, URLError
from urllib.request import urlopen

import pypdfium2
import zxingcpp

import certificados as cert
from integridad_certificados import comprobar_registro, leer_registros


def verificar_qr(pdf, enlace):
    with pypdfium2.PdfDocument(pdf) as documento:
        if len(documento) != 1:
            raise ValueError("Se esperaba una sola página")
        imagen = documento[0].render(scale=2).to_pil()
        codigos = zxingcpp.read_barcodes(imagen, formats=zxingcpp.BarcodeFormat.QRCode)
        if [c.text for c in codigos] != [enlace]:
            raise ValueError(f"QR incorrecto para {enlace}")


def descargar(url, ausente=False):
    for intento in range(3):
        try:
            with urlopen(url, timeout=25) as respuesta:
                if ausente:
                    raise ValueError(f"Archivo revocado todavía disponible en {url}")
                return respuesta.read(10_000_001)
        except HTTPError as error:
            if ausente and error.code in (404, 410):
                return None
            if error.code < 500 or intento == 2:
                raise
        except (URLError, TimeoutError):
            if intento == 2:
                raise
        time.sleep(2 ** intento)


def comprobar(url, esperado):
    recibido = descargar(url)
    if hashlib.sha256(recibido).digest() != hashlib.sha256(esperado).digest():
        raise ValueError(f"SHA-256 distinto en {url}")
    return recibido


def auditar(fichas):
    from programa import INSIGNIA
    comprobar(cert.PAGES.removesuffix('certificados/') + str(INSIGNIA),
              (cert.ROOT / INSIGNIA).read_bytes())
    for archivo in ['index.html', 'portal.css', 'portal.js', 'emisor.json', 'estadisticas.json',
                    'logro.json', 'arquitecto.json', 'almirante.json']:
        comprobar(cert.PAGES + archivo, (cert.DEST / archivo).read_bytes())
    for codigo, ficha in fichas.items():
        url = cert.PAGES + codigo + '/'
        comprobar(url, cert.pagina(ficha).encode())
        comprobar(url + 'registro.json', (cert.DEST / codigo / 'registro.json').read_bytes())
        vigente = ficha['estado'] == 'vigente'
        for nombre in cert.acreditadas(ficha):
            datos = cert.insignia(ficha, nombre)
            comprobar(url + nombre + '.json', datos.encode())
            if vigente:
                comprobar(url + nombre + '.png', cert.png_insignia(datos, nombre))
            else:
                descargar(url + nombre + '.png', ausente=True)
        if vigente:
            original = (cert.DEST / codigo / 'certificado.pdf').read_bytes()
            pdf = comprobar(f"{cert.REPO}/releases/download/{ficha['release']}/{codigo}.pdf", original)
            verificar_qr(pdf, url)
        else:
            descargar(url + 'certificado.pdf', ausente=True)
        print(codigo, ficha['estado'], 'OK', flush=True)


def reconstruir(destino, ficha, pdf):
    carpeta = destino / ficha['id']
    carpeta.mkdir()
    cert.guardar(carpeta, ficha)
    if ficha['estado'] == 'vigente':
        verificar_qr(pdf, cert.PAGES + ficha['id'] + '/')
        (carpeta / 'certificado.pdf').write_bytes(pdf)


def ensayar(fichas):
    # El estado de revocación procede del commit auditado, nunca solo del tag original.
    with tempfile.TemporaryDirectory() as tmp:
        copia = Path(tmp)
        archivo = copia / 'respaldo.tar'
        subprocess.run(['git', 'archive', '-o', archivo, 'HEAD'], cwd=cert.ROOT, check=True)
        with tarfile.open(archivo) as respaldo:
            respaldo.extractall(copia, filter='data')
        destino = copia / 'certificados'
        if leer_registros(destino) != fichas:
            raise ValueError('El registro local no coincide con HEAD')
        for codigo, ficha in fichas.items():
            carpeta = destino / codigo
            esperado = {p.name: p.read_bytes() for p in carpeta.iterdir()}
            shutil.rmtree(carpeta)
            registro = json.loads(subprocess.check_output(
                ['git', 'show', f"refs/tags/{ficha['release']}:certificados/{codigo}/registro.json"],
                cwd=cert.ROOT))
            if ficha['estado'] == 'revocado':
                registro.update(estado='revocado', publicarBoton=False)
            if registro != ficha:
                raise ValueError(f"Registro irrecuperable para {codigo}")
            pdf = None
            if ficha['estado'] == 'vigente':
                pdf = comprobar(f"{cert.REPO}/releases/download/{ficha['release']}/{codigo}.pdf",
                                esperado['certificado.pdf'])
            reconstruir(destino, registro, pdf)
            if esperado != {p.name: p.read_bytes() for p in carpeta.iterdir()}:
                raise ValueError(f"Restauración distinta para {codigo}")
        ranking = copia / 'ASISTENTES.md'
        ranking.unlink()
        subprocess.run(['node', 'scripts/generar-asistentes.js'], cwd=copia, check=True)
        for nombre in ['ASISTENTES.md', 'asistentes.json', 'README.md']:
            if (copia / nombre).read_bytes() != (cert.ROOT / nombre).read_bytes():
                raise ValueError(f"Revisar diferencias al regenerar {nombre}")
        print(f"Recuperación verificada para {len(fichas)} fichas, ranking y mosaico")


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('modo', choices=['portal', 'recuperacion'])
    modo = parser.parse_args().modo
    comprobar_registro(cert.DEST, cert.pagina)
    registros = leer_registros(cert.DEST)
    if not registros:
        raise ValueError('Registro vacío')
    (auditar if modo == 'portal' else ensayar)(registros)

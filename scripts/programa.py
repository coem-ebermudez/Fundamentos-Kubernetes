"""Vincula nuevas emisiones con una edición del programa ya publicada."""
import json
from pathlib import Path
import re
import subprocess

VERSION = re.compile(r'(?:0|[1-9][0-9]*)(?:\.(?:0|[1-9][0-9]*)){2}')
ARCHIVO = 'recursos/programa.json'


def leer(raiz):
    datos = json.loads((Path(raiz) / ARCHIVO).read_text())
    if not VERSION.fullmatch(datos['version']) or datos['estado'] not in ('propuesta', 'publicada'):
        raise ValueError('Edición o estado del programa inválido')
    return datos


def edicion(raiz):
    datos = leer(raiz)
    if datos['estado'] == 'propuesta':
        return None
    ref = 'refs/tags/programa-v' + datos['version']
    subprocess.run(['git', 'merge-base', '--is-ancestor', ref, 'HEAD'], cwd=raiz, check=True, stderr=subprocess.PIPE)
    original = subprocess.check_output(['git', 'show', f'{ref}:{ARCHIVO}'], cwd=raiz)
    if json.loads(original) != datos:
        raise ValueError('El programa difiere de su edición publicada')
    return datos['version']


INSIGNIA = Path('recursos/insignias/botones/badge-programa.svg')


def insignia(datos):
    version = 'v' + datos['version']
    etiqueta = 'PROGRAMA' if datos['estado'] == 'publicada' else 'PROPUESTA'
    ancho = max(60, 9 * len(version) + 16)
    total = 84 + ancho
    return f"""<svg xmlns="http://www.w3.org/2000/svg" width="{total}" height="26" viewBox="0 0 {total} 26" role="img" aria-label="{etiqueta} {version}">
  <title>{etiqueta} {version}</title>
  <defs><clipPath id="r"><rect width="{total}" height="26" rx="5"/></clipPath></defs>
  <g clip-path="url(#r)">
    <rect width="84" height="26" fill="#0F172A"/>
    <rect x="84" width="{ancho}" height="26" fill="#0369A1"/>
  </g>
  <g fill="#FFFFFF" text-anchor="middle" font-family="Verdana,Geneva,DejaVu Sans,sans-serif" font-weight="700">
    <text x="42" y="16.6" font-size="9.5">{etiqueta}</text>
    <text x="{84 + ancho / 2:g}" y="17" font-size="11">{version}</text>
  </g>
</svg>
"""


if __name__ == '__main__':
    raiz = Path(__file__).resolve().parents[1]
    (raiz / INSIGNIA).write_text(insignia(leer(raiz)), encoding='utf-8')

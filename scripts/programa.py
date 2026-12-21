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

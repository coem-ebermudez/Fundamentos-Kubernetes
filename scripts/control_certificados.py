"""Limita el contenido que puede publicar el bot desde un parche de un job sin escritura."""
from pathlib import Path
import re
import subprocess
import sys

from integridad_certificados import leer_registros


def validar(rutas, carpeta):
    registros = leer_registros(carpeta)
    permitidos = {"certificados/historial.json", "certificados/estadisticas.json"}
    for codigo, ficha in registros.items():
        base = "certificados/" + codigo + "/"
        permitidos.update(base + f for f in ("arquitecto.json", "arquitecto.png", "insignia.png", "almirante.png", "almirante.json", "insignia.json", "registro.json", "index.html", "certificado.pdf"))
        usuario = ficha["carpeta"]
        if not re.fullmatch("[a-zA-Z0-9-]{1,39}", usuario) or usuario.lower() != ficha["usuario"]:
            raise ValueError("Carpeta de participante inválida")
        permitidos.add(f"aportes-comunidad/soluciones-retos/{usuario}/README.md")
    for ruta in rutas:
        if ruta not in permitidos or not Path(ruta).is_file() or Path(ruta).is_symlink():
            raise ValueError(f"Ruta no autorizada para publicación · {ruta}")
    if subprocess.check_output(["git", "diff", "--cached", "--diff-filter=DRT", "--name-only"]):
        raise ValueError("No se permiten eliminaciones, renombrados ni cambios de tipo")


if __name__ == "__main__":
    validar(sys.stdin.read().splitlines(), Path("certificados"))

"""Reanuda una publicación del bot. Nunca reemplaza adjuntos."""
import hashlib
import json
import os
from pathlib import Path
import shutil
import subprocess
import tempfile

from integridad_certificados import LOTE, acta, leer_registros, serializar, verificar_lote

API = "repos/{owner}/{repo}/"


def gh(*args):
    return subprocess.check_output(["gh", *args], text=True, timeout=120)


def buscar(etiqueta):
    paginas = json.loads(gh("api", API + "releases?per_page=100", "--paginate", "--slurp"))
    return next((r for pagina in paginas for r in pagina if r["tag_name"] == etiqueta), None)


def completar(etiqueta, commit, archivos, release):
    if not release or not release["draft"] or release["target_commitish"] != commit:
        raise ValueError("No se reconoce el borrador de esta emisión")
    esperados = {a.name: "sha256:" + hashlib.sha256(a.read_bytes()).hexdigest() for a in archivos}
    for adjunto in release["assets"]:
        if adjunto["name"] not in esperados or esperados.pop(adjunto["name"]) != adjunto["digest"]:
            raise ValueError("Borrador con adjuntos ajenos o alterados")
    faltantes = [str(a) for a in archivos if a.name in esperados]
    if faltantes:
        gh("release", "upload", etiqueta, *faltantes)
    gh("release", "edit", etiqueta, "--draft=false", "--latest=false")


def publicar():
    etiqueta = os.environ["KCF_RELEASE"]
    if not LOTE.fullmatch(etiqueta):
        raise ValueError("Etiqueta inválida")
    destino = Path("certificados")
    fichas = [f for f in leer_registros(destino).values() if f["release"] == etiqueta]
    if not fichas:
        return
    if not json.loads(gh("api", API + "immutable-releases"))["enabled"]:
        raise ValueError("GitHub debe tener activadas las releases inmutables")
    commit = subprocess.check_output(["git", "log", "-1", "--format=%H", "--",
                                      f"certificados/{fichas[0]['id']}/registro.json"], text=True).strip()
    release = buscar(etiqueta)
    if not release or release["draft"]:
        with tempfile.TemporaryDirectory() as tmp:
            archivos = []
            for ficha in fichas:
                codigo = ficha["id"]
                archivo = Path(tmp) / (codigo + ".pdf")
                shutil.copyfile(destino / codigo / "certificado.pdf", archivo)
                archivos.append(archivo)
            pruebas = acta(fichas)
            if pruebas:
                archivo = Path(tmp) / "aprobaciones.json"
                archivo.write_bytes(serializar(pruebas))
                archivos.append(archivo)
            if not release:
                gh("release", "create", etiqueta, "--draft", "--target", commit,
                   "--title", f"KubeCafé · Certificados de participación ({len(fichas)})",
                   "--notes", "Revisiones de GitHub Actions en aprobaciones.json" if pruebas else os.environ["KCF_AUTORIZACION"])
                release = buscar(etiqueta)
            completar(etiqueta, commit, archivos, release)
    release = json.loads(gh("api", API + "releases/tags/" + etiqueta))
    verificar_lote(release, fichas, destino)
    print(f"{etiqueta} · {len(fichas)} PDF y acta verificados")


if __name__ == "__main__":
    publicar()

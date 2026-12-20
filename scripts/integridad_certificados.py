"""Contrasta el registro publicado con los tags y adjuntos protegidos de GitHub."""
import hashlib
import json
import re
import subprocess

ID = re.compile(r"KCF-[A-F0-9]{32}")
LOTE = re.compile(r"kcf-certificados-[0-9]+")


def leer_registros(destino):
    registros = {}
    for carpeta in sorted(destino.glob("KCF-*")):
        if not ID.fullmatch(carpeta.name) or carpeta.is_symlink():
            raise ValueError("Directorio de certificado inválido")
        archivo = carpeta / "registro.json"
        if any(p.is_symlink() for p in carpeta.iterdir()):
            raise ValueError("Enlace simbólico en el registro")
        ficha = json.loads(archivo.read_text())
        if (ficha["id"] != carpeta.name or ficha["estado"] not in ("vigente", "revocado")
                or not re.fullmatch(r"[a-z0-9][a-z0-9-]{0,38}", ficha["usuario"])):
            raise ValueError(f"Registro incoherente en {archivo}")
        registros[carpeta.name] = ficha
    return registros


def acta(fichas):
    return [{k: f[k] for k in ("id", "usuario", "aprobacion", "actualizacion") if k in f}
            for f in sorted(fichas, key=lambda f: f["id"]) if "aprobacion" in f or "actualizacion" in f]


def serializar(datos):
    return (json.dumps(datos, indent=2) + "\n").encode()


def verificar_adjunto(firmas, nombre, contenido):
    if firmas.get(nombre) != "sha256:" + hashlib.sha256(contenido).hexdigest():
        raise ValueError(f"Adjunto distinto del original o ausente · {nombre}")


def verificar_lote(release, fichas, destino, originales=None):
    if release.get("immutable") is not True:
        raise ValueError("La release no es inmutable")
    firmas = {a["name"]: a["digest"] for a in release["assets"]}
    pruebas = acta(originales if originales is not None else fichas)
    if pruebas or "aprobaciones.json" in firmas:
        verificar_adjunto(firmas, "aprobaciones.json", serializar(pruebas))
    for ficha in fichas:
        if ficha["estado"] == "vigente":
            codigo = ficha["id"]
            verificar_adjunto(firmas, codigo + ".pdf", (destino / codigo / "certificado.pdf").read_bytes())


def comprobar_registro(destino, pagina):
    from certificados import insignia, png_insignia
    registros = leer_registros(destino)
    etiquetas = subprocess.check_output(["git", "tag", "-l", "kcf-certificados-*"], text=True).splitlines()
    if not etiquetas:
        raise ValueError("Falta el historial de etiquetas protegidas")
    reciente = max((e for e in etiquetas if LOTE.fullmatch(e)), key=lambda e: int(e.split("-")[-1]))
    rutas = subprocess.check_output(["git", "ls-tree", "-r", "--name-only", reciente, "certificados"], text=True)
    for ruta in rutas.splitlines():
        if ruta.endswith("/registro.json"):
            codigo = ruta.split("/")[1]
            anterior = json.loads(subprocess.check_output(["git", "show", f"refs/tags/{reciente}:{ruta}"]))
            if codigo not in registros or registros[codigo]["release"] != anterior["release"]:
                raise ValueError(f"Registro ausente o versión alterada · {codigo}")
    lotes = {}
    activos = set()
    for codigo, ficha in registros.items():
        lote = ficha["release"]
        if not LOTE.fullmatch(lote):
            raise ValueError("Etiqueta inválida")
        if ficha["estado"] == "vigente":
            if ficha["usuario"] in activos:
                raise ValueError("Dos credenciales vigentes para el mismo usuario")
            activos.add(ficha["usuario"])
        for nombre, almirante in (("insignia", False), ("almirante", True)):
            existe = not almirante or bool(ficha.get("almiranteEn"))
            archivo = destino / codigo / (nombre + ".json")
            png = archivo.with_suffix(".png")
            if archivo.exists() != existe or (existe and archivo.read_text() != insignia(ficha, almirante)):
                raise ValueError(f"Insignia incoherente · {archivo}")
            vigente = existe and ficha["estado"] == "vigente"
            if png.exists() != vigente or (vigente and png.read_bytes() != png_insignia(archivo.read_text(), almirante)):
                raise ValueError(f"PNG incoherente · {png}")
        if (destino / codigo / "index.html").read_text() != pagina(ficha):
            raise ValueError(f"Ficha HTML modificada · {codigo}")
        lotes.setdefault(lote, []).append(ficha)
    for lote, fichas in lotes.items():
        release = json.loads(subprocess.check_output([
            "gh", "api", f"repos/{{owner}}/{{repo}}/releases/tags/{lote}"]))
        originales = []
        for a in release["assets"]:
            codigo = a["name"].removesuffix(".pdf")
            if ID.fullmatch(codigo):
                ruta = f"certificados/{codigo}/registro.json"
                originales.append(json.loads(subprocess.check_output(["git", "show", f"refs/tags/{lote}:{ruta}"])))
        verificar_lote(release, fichas, destino, originales)
        por_id = {f["id"]: f for f in originales}
        # Una regeneración individual puede trasladar parte del lote a otro tag.
        for ficha in fichas:
            codigo = ficha["id"]
            original = por_id[codigo]
            if ficha["estado"] == "revocado":
                original.update(estado="revocado", publicarBoton=False)
                if (destino / codigo / "certificado.pdf").exists():
                    raise ValueError("PDF revocado todavía disponible en main")
            if ficha != original:
                raise ValueError(f"El registro difiere del tag inmutable · {codigo}")
    return activos

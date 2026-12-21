"""Emite certificados de participación aprobados desde la raíz del repositorio."""
import argparse
import programa
from contextlib import contextmanager
import shutil
import json
import os
import re
import struct
import zlib
import subprocess
import tempfile
import uuid
from datetime import date, datetime
from zoneinfo import ZoneInfo
from html import escape
from pathlib import Path
from urllib.parse import urlencode

from reportlab.graphics import renderPDF
from reportlab.graphics.barcode.qr import QrCodeWidget
from reportlab.graphics.shapes import Drawing
from reportlab.pdfgen.canvas import Canvas

ROOT = Path(__file__).resolve().parents[1]
DEST = ROOT / "certificados"
PLANTILLA = DEST / "plantilla.png"
MESES = ("enero", "febrero", "marzo", "abril", "mayo", "junio",
         "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre")
PAGES = "https://edwinbermudez91.github.io/Fundamentos-Kubernetes/certificados/"
REPO = "https://github.com/edwinbermudez91/Fundamentos-Kubernetes"
EVALUAR = """
const g = require('./scripts/generar-asistentes.js');
const usuario = process.argv[1].toLowerCase();
const persona = require('./asistentes.json').find(p =>
  g.cleanGithubUser(p.github).toLowerCase() === usuario);
if (!persona || g.INSTRUCTORS.includes(usuario)) {
  console.log('null');
  process.exit(0);
}
const progreso = g.evaluateUserProgress(usuario, g.discoverOfficialChallenges());
if (process.argv[2] === 'portafolio' && progreso.hasPortfolioDir) {
  g.generateStudentPortfolioReadme(persona, progreso);
}
const habilidades = progreso.detailedReport
  .filter(r => r.isComplete && g.WEEK_METADATA[r.weekKey])
  .map(r => ({semana:r.weekKey, temas:g.WEEK_METADATA[r.weekKey].skills,
              retos:r.solvedCount}));
console.log(JSON.stringify({nombre:persona.nombre, usuario, habilidades,
  cumple:g.cumpleRetosCertificado(progreso),
  esAlmirante:progreso.rango.includes("Almirante"),
  proyectoFinal:Boolean(progreso.hasProyectoFinal),
  evidenciasProduccion:progreso.evidenciasProduccion,
  carpeta:progreso.hasPortfolioDir ? progreso.userFolderName : null}));
"""


def fecha_actual():
    return datetime.now(ZoneInfo("America/Bogota")).date().isoformat()


def fecha_legible(iso):
    dia = date.fromisoformat(iso)
    return f"{dia.day} de {MESES[dia.month - 1]} de {dia.year}"


def participante(usuario, actualizar=False):
    if not re.fullmatch(r"[a-zA-Z0-9][a-zA-Z0-9-]{0,38}", usuario):
        raise ValueError("Usuario de GitHub inválido")
    modo = "portafolio" if actualizar else "evaluar"
    datos = subprocess.check_output(["node", "-e", EVALUAR, usuario, modo], cwd=ROOT)
    return json.loads(datos)


def pdf(ruta, ficha, enlace, plantilla=None, muestra=False):
    c = Canvas(str(ruta), pagesize=(842, 631.5))
    c.setTitle("KubeCafé · " + ficha["id"])
    c.scale(842/1448, 842/1448)
    azul = "#006CB3"
    marino = "#07152F"

    def linea(texto, y, tam, color=marino, x=724, ancho=1200, fuente="Helvetica-Bold"):
        tam = min(tam, tam * ancho / max(1, c.stringWidth(texto, fuente, tam)))
        c.setFillColor(color)
        c.setFont(fuente, tam)
        c.drawCentredString(x, y, texto)

    c.drawImage(str(plantilla or PLANTILLA), 0, 0, width=1448, height=1086)
    nombre = ficha["nombre"].strip()
    nombre.encode("cp1252")  # Helvetica usa WinAnsi.
    linea(nombre, 522, 78, ancho=900)
    duracion = ("Duración: 7 semanas + Proyecto Final"
                if ficha.get("proyectoFinal")
                else "Duración: 7 semanas")
    dur_tam = min(23, 23 * 760 / max(1, c.stringWidth(duracion, "Helvetica-Bold", 23)))
    pill_w = c.stringWidth(duracion, "Helvetica-Bold", dur_tam) + 64
    pill_h = 36
    pill_x = 724 - pill_w / 2
    pill_y = 268
    c.setFillColor("#E8F3FC")
    c.setStrokeColor(azul)
    c.setLineWidth(1.8)
    c.roundRect(pill_x, pill_y, pill_w, pill_h, pill_h / 2, fill=1, stroke=1)
    c.setFillColor(marino)
    c.setFont("Helvetica-Bold", dur_tam)
    c.drawCentredString(724, pill_y + 10.5, duracion)
    linea("MEDELLÍN, COLOMBIA", 151, 21)
    linea("Fecha de emisión · " + fecha_legible(ficha["fecha"]), 120, 22,
          ancho=500, fuente="Helvetica")
    qr = QrCodeWidget(enlace, barWidth=168, barHeight=168, barLevel="M", barBorder=4)
    dibujo = Drawing(168, 168)
    dibujo.add(qr)
    c.setFillColorRGB(1, 1, 1)
    c.rect(52, 66, 168, 168, fill=1, stroke=0)
    renderPDF.draw(dibujo, c, 52, 66)
    linea("Ver portafolio" if muestra else "Verificar certificado", 45, 18, azul, 136, 199)
    linea("MUESTRA · SIN EMISIÓN" if muestra else "ID DE VERIFICACIÓN", 84, 17, azul)
    linea(ficha["id"], 50, 23, fuente="Courier-Bold", ancho=760)
    for area in [(52, 35, 220, 234), (334, 30, 1114, 110)]:
        c.linkURL(enlace, area, relative=1, thickness=0)
    c.save()


INSIGNIAS = {
    "insignia": ("Capitán", "capitan", "rango-capitan", "logro"),
    "arquitecto": ("Arquitecto", "arquitecto", "proyecto-final", "arquitecto"),
    "almirante": ("Almirante", "almirante", "rango-almirante", "almirante"),
}


def acreditadas(ficha):
    nombres = ["insignia"]
    if ficha.get("proyectoFinal"):
        nombres.append("arquitecto")
    if ficha.get("almiranteEn"):
        nombres.append("almirante")
    return nombres


def insignia(ficha, archivo="insignia"):
    url = PAGES + ficha["id"] + "/"
    datos = {"@context": "https://w3id.org/openbadges/v2", "type": "Assertion",
             "id": url + archivo + ".json"}
    if ficha["estado"] == "revocado":
        datos.update(revoked=True, revocationReason="Revocada por el emisor")
    else:
        instante = ficha.get(archivo + "En") or ficha.get("emitidoEn")
        if not instante:
            # Los ocho registros inmutables originales solo guardan la fecha.
            horas = Path(__file__).resolve().parents[1] / "certificados" / "horas-iniciales.json"
            instante = json.loads(horas.read_text())[ficha["id"]]
        datos.update(recipient={"type": "url", "hashed": False,
                                "identity": "https://github.com/" + ficha["usuario"]},
                     badge=PAGES + INSIGNIAS[archivo][3] + ".json", verification={"type": "HostedBadge"},
                     issuedOn=instante, evidence=[{"type": "Evidence", "id": url}])
    return json.dumps(datos, ensure_ascii=False, indent=2) + "\n"


def png_insignia(afirmacion, archivo="insignia"):
    """Inserta un único iTXt sin comprimir tras IHDR, sin recodificar los píxeles."""
    nombre = INSIGNIAS[archivo][1] + ".png"
    plantilla = (Path(__file__).resolve().parents[1] / "certificados" / nombre).read_bytes()
    if not plantilla.startswith(b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR") or b"openbadges\0" in plantilla:
        raise ValueError("Plantilla PNG inválida o con metadatos previos")
    datos = b"openbadges" + bytes(5) + afirmacion.encode("utf-8")
    bloque = b"iTXt" + datos
    chunk = struct.pack(">I", len(datos)) + bloque + struct.pack(">I", zlib.crc32(bloque))
    return plantilla[:33] + chunk + plantilla[33:]


def medalla(codigo, archivo):
    rango, nombre, svg, _ = INSIGNIAS[archivo]
    identificador = 'id="badge"' if archivo == "insignia" else ""
    return f"""<div class="medalla">
<img src="../../recursos/insignias/{svg}.svg" width="204" height="227" alt="{rango} K8s">
<strong>{rango} K8s</strong>
<div class="formatos">
<a class="descarga" hidden href="./{archivo}.png" download="{codigo}-{nombre}.png" aria-label="Descargar {rango} en PNG">PNG</a>
<a {identificador} class="descarga" hidden href="./{archivo}.json" download="{codigo}-{nombre}.json" aria-label="Descargar {rango} en JSON">JSON</a>
</div><small>Open Badges 2.0</small></div>"""


def habilidades_proyecto(ficha):
    if not ficha.get("proyectoFinal"):
        return ""
    habilidades = {
        "bonus-hpa": "Escalado automático de Pods con HPA",
        "bonus-gateway": "Enrutamiento de tráfico con Gateway API",
        "bonus-servicemonitor": "Monitorización con Prometheus y ServiceMonitor",
        "bonus-grafana-dashboard": "Observabilidad con ServiceMonitor y panel de Grafana",
    }
    evidencias = ficha.get("evidenciasProduccion")
    if evidencias is None:
        # Las primeras emisiones solo registraban el estado del proyecto.
        archivo = Path(__file__).resolve().parents[1] / "certificados" / "proyectos-iniciales.json"
        evidencias = json.loads(archivo.read_text()).get(ficha["id"], [])
    detalles = [texto for clave, texto in habilidades.items() if clave in evidencias]
    resultado = ("<li><b>Proyecto final · KubeCafé Express · Arquitecto K8s</b><br>"
                 "Personalización de la sucursal con Helm, validación del chart, "
                 "sincronización con Argo CD mediante GitOps y documentación en la bitácora.")
    if detalles:
        resultado += "<br><b>Bonus de producción</b> · " + " · ".join(detalles)
    if ficha.get("carpeta"):
        ref = escape(ficha.get("release") or "main")
        ruta = f"{REPO}/blob/{ref}/aportes-comunidad/soluciones-retos/{escape(ficha['carpeta'])}/proyecto-final"
        resultado += (f'<br><a href="{ruta}/README.md">Ver entrega</a> · '
                      f'<a href="{ruta}/bitacora.md">Leer bitácora</a>')
    return resultado + "</li>"


def pagina(ficha):
    vigente = ficha["estado"] == "vigente"
    estado = "Vigente" if vigente else "Revocado"
    nombre = escape(ficha["nombre"])
    usuario = escape(ficha["usuario"])
    codigo = escape(ficha["id"])
    lote = escape(ficha.get("release", ""))
    temas = ""
    acciones = ""
    comparar = ""
    if vigente:
        descarga = f"{REPO}/releases/download/{lote}/{codigo}.pdf" if lote else "./certificado.pdf"
        fecha = date.fromisoformat(ficha["fecha"])
        campos = urlencode(dict(startTask="CERTIFICATION_NAME",
                                 name="Fundamentos de Docker y Kubernetes · De Cero a Capitán",
                                 organizationId=96950735, issueYear=fecha.year,
                                 issueMonth=fecha.month, certId=codigo, certUrl=PAGES + codigo + "/"))
        acciones = f"""<div class="actions"><a class="btn" download href="{descarga}">Descargar PDF</a>
<a class="btn secondary" href="https://www.linkedin.com/profile/add?{escape(campos)}">Agregar a LinkedIn</a>"""
        if ficha["carpeta"]:
            url = REPO + "/tree/main/aportes-comunidad/soluciones-retos/" + ficha["carpeta"]
            acciones += f'<a href="{escape(url)}">Ver portafolio</a>'
        nombres = acreditadas(ficha)
        rango = INSIGNIAS[nombres[-1]][0]
        medallas = "".join(medalla(codigo, nombre) for nombre in reversed(nombres))
        compartir = urlencode({"url": PAGES + codigo + "/"})
        acciones += f"""</div></section>
<section class="logro" aria-labelledby="compartir">
<div class="medallas">{medallas}</div>
<div class="publicacion">
<h2 id="compartir">Comparte tu logro</h2>
<p id="mensaje">¡Completé los 32 retos de Docker y Kubernetes con Cloud Native Medellín y obtuve la insignia de {rango} K8s!<br><a href="{PAGES}{codigo}/">Ver mi certificado</a> #Kubernetes #Docker</p>
<div class="actions">
<button id="copiar" class="secondary" type="button">Copiar texto</button>
<a class="btn" target="_blank" rel="noopener" href="https://www.linkedin.com/sharing/share-offsite/?{compartir}">Compartir en LinkedIn</a></div>
<small>El texto incluye el enlace a tu certificado. Pégalo en LinkedIn antes de publicar.</small></div>
<details class="credly">
<summary>Cómo importar tu insignia en Credly</summary>
<ol>
<li>Descarga el <b>PNG</b> de tu rango. Conserva el archivo original con sus metadatos. El JSON contiene la misma credencial.</li>
<li>Inicia sesión en <a href="https://www.credly.com/" target="_blank" rel="noopener noreferrer">Credly</a> y abre <b>Profile → Badge Wallet</b>.</li>
<li>Elige <b>+ Upload Other Badges → Upload credential</b> y selecciona tu PNG.</li>
<li>Comprueba los datos y la visibilidad antes de pulsar <b>Add Badge</b>.</li>
</ol>
<p>La insignia usa tu perfil de GitHub como identidad. Si Credly requiere un correo verificado y no reconoce la credencial, comparte el enlace de esta ficha. El correo del emisor pertenece a la organización.</p>
<a href="https://support.credly.com/hc/en-us/articles/30107800919707-How-to-Add-an-Outside-Badge-to-Your-Credly-Profile" target="_blank" rel="noopener noreferrer">Guía oficial de Credly</a>
</details>"""
        if lote:
            comparar = f"""<section><h2>Comprueba la integridad del PDF</h2>
<label for="pdf">Elige un archivo para compararlo con la versión vigente mediante SHA-256.</label>
<input id="pdf" type="file" accept="application/pdf" data-id="{codigo}" data-release="{lote}">
<small>El PDF se procesa solo en tu navegador. <a href="{REPO}/releases/tag/{lote}">Consultar la publicación original</a></small>
<p role="status"></p></section>"""
        lista = "".join(f'<li><b>{escape(h["semana"])} · {int(h["retos"])} retos</b><br>'
                        f'{escape(h["temas"])}</li>' for h in ficha["habilidades"])
        lista += habilidades_proyecto(ficha)
        if lista:
            temas = f"<section><h2>Habilidades practicadas</h2><ul>{lista}</ul></section>"
    edicion = ""
    if ficha.get("programa"):
        version = ficha["programa"]
        if not programa.VERSION.fullmatch(version):
            raise ValueError("Edición inválida")
        edicion = (f'<div><dt>Programa al emitir</dt><dd><a href="{REPO}/tree/programa-v{version}">'
                   f'v{version}</a></dd></div>')
    retos = sum(int(h["retos"]) for h in ficha["habilidades"])
    return f"""<!doctype html>
<html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>{estado} · {nombre} · Cloud Native Medellín</title>
<link rel="stylesheet" href="../portal.css">
<header><div><b>Cloud Native Medellín</b><a href="../">Consultar otro ID</a></div></header>
<main><section>
<span class="tag{' bad' if not vigente else ''}">{estado}</span>
<p>Certificado de participación · Fundamentos de Docker y Kubernetes</p>
<h1>{nombre}</h1><p>@{usuario} · De Cero a Capitán</p>
<dl><div><dt>Fecha de emisión</dt><dd>{fecha_legible(ficha['fecha'])}</dd></div>
<div><dt>Retos semanales</dt><dd>{retos}/32 · 7 semanas</dd></div>
<div><dt>Proyecto final opcional</dt><dd>{'Aprobado' if ficha.get('proyectoFinal') else 'Sin acreditar'}</dd></div>{edicion}</dl>
<code>{codigo}</code>{acciones}</section>{comparar}{temas}</main>
<footer>Compara el nombre y el identificador de esta ficha con tu PDF.</footer>
<script src="../portal.js"></script></html>
"""


def autorizados():
    valor = os.environ.get("CERTIFICADOS_AUTORIZADOS", "").strip()
    if not valor:
        raise ValueError("Configura CERTIFICADOS_AUTORIZADOS con una lista JSON de usuarios")
    usuarios = json.loads(valor)
    if not isinstance(usuarios, list) or not all(
        isinstance(u, str) and re.fullmatch(r"[a-zA-Z0-9](?:[a-zA-Z0-9]|-(?=[a-zA-Z0-9])){0,38}", u)
        for u in usuarios
    ):
        raise ValueError("Se esperaba una lista JSON de usuarios de GitHub sin @")
    return {u.lower() for u in usuarios}


def sincronizar(permitidos, solo=None, plantilla=None, aprobaciones=None):
    registros = {}
    for archivo in DEST.glob("KCF-*/registro.json"):
        ficha = json.loads(archivo.read_text())
        if ficha["id"] != archivo.parent.name or not re.fullmatch(r"KCF-[A-F0-9]{32}", ficha["id"]):
            raise ValueError(f"Registro incoherente en {archivo}")
        registros.setdefault(ficha["usuario"], []).append(ficha)

    usuarios = permitidos | set(registros)
    if solo:
        if solo.lower() not in permitidos:
            raise ValueError("Participante sin autorización")
        usuarios = {solo.lower()}

    for usuario in sorted(usuarios):
        historial = registros.get(usuario, [])
        vigentes = [r for r in historial if r["estado"] == "vigente"]
        if len(vigentes) > 1:
            raise ValueError(f"Hay certificados vigentes duplicados para {usuario}")
        if vigentes:
            ficha = vigentes[0]
            destino = DEST / ficha["id"]
            if not (destino / "certificado.pdf").is_file():
                raise FileNotFoundError(f"PDF ausente en {destino}")
            visible = usuario in permitidos or bool(ficha.get("aprobacion"))
            if ficha.get("publicarBoton") != visible:
                ficha["publicarBoton"] = visible
                guardar(destino, ficha)
            participante(usuario, actualizar=True)
            print(f"{usuario} · registro existente · {ficha['id']}")
            continue
        if usuario not in permitidos or (historial and not solo):
            continue  # La reemisión tras revocación requiere una orden explícita.
        ficha = participante(usuario)
        if not ficha or not ficha.pop("cumple"):
            print(f"{usuario} · pendiente de registro o de los 32 retos")
            if solo:
                raise ValueError("Faltan requisitos para la emisión")
            continue
        if aprobaciones and usuario in aprobaciones:
            ficha["aprobacion"] = aprobaciones[usuario]
        with proteger_entrega(ficha) as creados:
            codigo = emitir(ficha, plantilla)
            creados.append(codigo)
            participante(usuario, actualizar=True)
        print(f"{usuario} · {PAGES}{codigo}/")


@contextmanager
def proteger_entrega(ficha, destino=None):
    carpeta = ficha["carpeta"]
    if not re.fullmatch(r"[A-Za-z0-9-]{1,39}", carpeta) or carpeta.lower() != ficha["usuario"]:
        raise ValueError("Carpeta inválida")
    readme = ROOT / "aportes-comunidad" / "soluciones-retos" / carpeta / "README.md"
    previo = readme.read_bytes() if readme.exists() else None
    with tempfile.TemporaryDirectory(dir=DEST) as tmp:
        copia = Path(tmp) / "original"
        if destino:
            shutil.copytree(destino, copia)
        creados = []
        try:
            yield creados
        except Exception:
            if destino:
                shutil.rmtree(destino)
                copia.rename(destino)
            elif creados:
                shutil.rmtree(DEST / creados[0])
            if previo is None:
                readme.unlink(missing_ok=True)
            else:
                readme.write_bytes(previo)
            raise


def emitir(ficha, plantilla):
    version = programa.edicion(Path(__file__).resolve().parents[1])
    if version:
        ficha["programa"] = version
    if os.environ.get("KCF_RELEASE"):
        etiqueta = os.environ["KCF_RELEASE"]
        if not re.fullmatch(r"kcf-certificados-[0-9]+", etiqueta):
            raise ValueError("Etiqueta de emisión inválida")
        ficha["release"] = etiqueta
        if "aprobacion" in ficha:
            ficha["autorizacion"] = f"{REPO}/actions/runs/{ficha['aprobacion']['revision']}"
        else:
            ficha["autorizacion"] = os.environ["KCF_AUTORIZACION"]
    ficha["publicarBoton"] = True
    ahora = datetime.now(ZoneInfo("America/Bogota"))
    if ficha.pop("esAlmirante", False):
        ficha["almiranteEn"] = ahora.isoformat(timespec="seconds")
    ficha.update(id="KCF-" + uuid.uuid4().hex.upper(), fecha=ahora.date().isoformat(),
                 emitidoEn=ahora.isoformat(timespec="seconds"),
                 estado="vigente")
    destino = DEST / ficha["id"]
    with tempfile.TemporaryDirectory(dir=DEST) as tmp:
        temporal = Path(tmp) / ficha["id"]
        temporal.mkdir()
        pdf(temporal / "certificado.pdf", ficha, PAGES + ficha["id"] + "/", plantilla)
        guardar(temporal, ficha)
        temporal.rename(destino)
    return ficha["id"]


def guardar(destino, ficha):
    (destino / "registro.json").write_text(json.dumps(ficha, ensure_ascii=False, indent=2) + "\n")
    (destino / "index.html").write_text(pagina(ficha))
    guardar_insignias(destino, ficha)


def guardar_insignias(destino, ficha):
    for nombre in acreditadas(ficha):
        datos = insignia(ficha, nombre)
        (destino / (nombre + ".json")).write_text(datos)
        png = destino / (nombre + ".png")
        if ficha["estado"] == "vigente":
            png.write_bytes(png_insignia(datos, nombre))
        else:
            png.unlink(missing_ok=True)


def revocar(codigo):
    if not re.fullmatch(r"KCF-[A-F0-9]{32}", codigo):
        raise ValueError("ID inválido")
    destino = DEST / codigo
    ficha = json.loads((destino / "registro.json").read_text())
    ficha["estado"] = "revocado"
    ficha["publicarBoton"] = False
    guardar(destino, ficha)
    (destino / "certificado.pdf").unlink(missing_ok=True)
    participante(ficha["usuario"], actualizar=True)


def regenerar(permitidos, usuario, revision, plantilla=None, *, proyecto=False, almirante=False):
    """Renueva solo la credencial revisada, sin cambiar titular, ID ni fecha original."""
    from integridad_certificados import leer_registros
    vigentes = [f for f in leer_registros(DEST).values()
                if f["usuario"] == usuario and f["estado"] == "vigente"]
    if (usuario not in permitidos or len(vigentes) != 1 or not revision
            or revision.get("revisor") != 99342909 or not revision.get("revision")
            or revision.get("tipo") != ("Almirante" if almirante else "Proyecto final" if proyecto else "Regenerar")):
        raise ValueError("Falta autorización o registro vigente único")
    ficha = vigentes[0]
    datos = participante(usuario)
    if not datos or not datos["cumple"] or datos["nombre"] != ficha["nombre"]:
        raise ValueError("Revisa identidad y 32 retos antes de regenerar")
    if (proyecto or ficha.get("proyectoFinal")) and not datos.get("proyectoFinal"):
        raise ValueError("El proyecto final no está acreditado")
    etiqueta = os.environ["KCF_RELEASE"]
    if not re.fullmatch(r"kcf-certificados-[0-9]+", etiqueta) or etiqueta == ficha["release"]:
        raise ValueError("Se necesita una etiqueta de emisión nueva")
    if almirante:
        if not datos.get("esAlmirante") or ficha.get("almiranteEn"):
            raise ValueError("El ascenso requiere 1.000 XP y no debe estar emitido")
        ficha["almiranteEn"] = datetime.now(ZoneInfo("America/Bogota")).isoformat(timespec="seconds")
    if proyecto and not ficha.get("proyectoFinal"):
        ficha["evidenciasProduccion"] = datos.get("evidenciasProduccion", [])
        ficha["arquitectoEn"] = datetime.now(ZoneInfo("America/Bogota")).isoformat(timespec="seconds")
    ficha.update(actualizacion=revision, anterior=ficha["release"], release=etiqueta,
                 habilidades=datos["habilidades"], carpeta=datos["carpeta"],
                 proyectoFinal=bool(proyecto or ficha.get("proyectoFinal")), publicarBoton=True)
    destino = DEST / ficha["id"]
    with tempfile.TemporaryDirectory(dir=DEST) as tmp:
        temporal = Path(tmp)
        pdf(temporal / "certificado.pdf", ficha, PAGES + ficha["id"] + "/", plantilla)
        guardar(temporal, ficha)
        with proteger_entrega(ficha, destino):
            for archivo in temporal.iterdir():
                archivo.replace(destino / archivo.name)
            participante(usuario, actualizar=True)
    return ficha["id"]


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    accion = parser.add_mutually_exclusive_group(required=True)
    accion.add_argument("--automatico", action="store_true")
    accion.add_argument("--emitir", metavar="USUARIO")
    accion.add_argument("--revocar", metavar="ID")
    parser.add_argument("--plantilla", type=Path, help="Fondo 4:3 sin nombre, fecha, QR ni ID")
    args = parser.parse_args()
    if args.revocar:
        revocar(args.revocar)
        print(PAGES + args.revocar + "/")
    else:
        sincronizar(autorizados(), args.emitir, args.plantilla)

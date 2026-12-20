"""Solicitudes individuales. El evaluador no escribe en la API de GitHub."""
import html
import json
import os
import re
import subprocess
import sys

import certificados as cert
from integridad_certificados import leer_registros, comprobar_registro

REVISOR = 99342909
FLUJO = "aprobar-certificado.yml"
API = "repos/{owner}/{repo}/"
PATRON = r"[a-zA-Z0-9](?:[a-zA-Z0-9]|-(?=[a-zA-Z0-9])){0,38}"
TIPOS = ("Certificado", "Almirante", "Proyecto final", "Regenerar")


def api(ruta, *opciones):
    return json.loads(subprocess.check_output(["gh", "api", API + ruta, *opciones], timeout=90))


def emitidos():
    return {f["usuario"] for f in leer_registros(cert.DEST).values()}


def comprobar(usuario, tipo="Certificado"):
    if not re.fullmatch(PATRON, usuario) or tipo not in TIPOS:
        raise ValueError("Usuario o tipo de solicitud inválido")
    usuario = usuario.lower()
    registros = [f for f in leer_registros(cert.DEST).values() if f["usuario"] == usuario]
    vigentes = [f for f in registros if f["estado"] == "vigente"]
    if (tipo == "Certificado" and registros) or (tipo != "Certificado" and len(vigentes) != 1):
        raise ValueError("El estado del certificado no permite esta solicitud")
    ficha = cert.participante(usuario)
    if not ficha or not ficha["cumple"] or (vigentes and ficha["nombre"] != vigentes[0]["nombre"]):
        raise ValueError("Se requieren identidad coincidente y 32 retos completos")
    if tipo == "Proyecto final" and (vigentes[0].get("proyectoFinal") or not ficha.get("proyectoFinal")):
        raise ValueError("No hay un proyecto nuevo que acreditar")
    if tipo == "Almirante" and (vigentes[0].get("almiranteEn") or not ficha.get("esAlmirante")):
        raise ValueError("No hay un ascenso nuevo a Almirante")
    nombre = " ".join(ficha["nombre"].split())
    with open(os.environ["GITHUB_OUTPUT"], "a") as salida:
        print(f"nombre={nombre}", file=salida)
    with open(os.environ["GITHUB_STEP_SUMMARY"], "a") as resumen:
        print(f"### {tipo} · {html.escape(nombre)} · @{usuario}", file=resumen)
        print(f"32/32 retos · [Revisar portafolio]({cert.REPO}/tree/"
              f"{os.environ['GITHUB_SHA']}/aportes-comunidad/soluciones-retos/{ficha['carpeta']})",
              file=resumen)


def historial():
    paginas = api(f"actions/workflows/{FLUJO}/runs?branch=main&event=workflow_dispatch&per_page=100",
                  "--paginate", "--slurp")
    solicitudes = {}
    for pagina in paginas:
        for run in pagina["workflow_runs"]:
            titulo = re.fullmatch(f"({'|'.join(TIPOS)}) para @({PATRON})", run["display_title"])
            if titulo and run["head_branch"] == "main" and run["event"] == "workflow_dispatch":
                clave = (titulo[2].lower(), titulo[1])
                if clave not in solicitudes or run["id"] > solicitudes[clave]["id"]:
                    solicitudes[clave] = run
    return solicitudes


def acreditar(run, ficha):
    if run["conclusion"] != "success":
        return None
    revisiones = api(f"actions/runs/{run['id']}/approvals")
    revisiones = [r for r in revisiones if any(e["name"] == "certificados" for e in r["environments"])]
    if not revisiones or any(r["state"] != "approved" or r["user"]["id"] != REVISOR for r in revisiones):
        raise ValueError("No consta la aprobación del organizador")
    personas = api("contents/asistentes.json?ref=" + run["head_sha"],
                   "-H", "Accept: application/vnd.github.raw+json")
    if not any(p["github"].lower() == ficha["usuario"] and p["nombre"] == ficha["nombre"]
               for p in personas):
        raise ValueError("Cambió la identidad desde la revisión")
    return {"revision": run["id"], "commit": run["head_sha"], "revisor": REVISOR}


def aviso(usuario, motivo):
    print(f"::warning::@{usuario} · {motivo}")
    if os.getenv("GITHUB_STEP_SUMMARY"):
        with open(os.environ["GITHUB_STEP_SUMMARY"], "a") as resumen:
            print(f"- @{usuario} · {motivo}", file=resumen)


def procesar():
    iniciales = cert.autorizados()
    registros = leer_registros(cert.DEST)
    activos = {f["usuario"]: f for f in registros.values() if f["estado"] == "vigente"}
    anteriores = {f["usuario"] for f in registros.values()}
    archivo = cert.DEST / "historial.json"
    diario = json.loads(archivo.read_text()) if archivo.exists() else {}
    solicitudes = historial()
    pendientes = []
    nuevos = []
    personas = json.loads((cert.ROOT / "asistentes.json").read_text())
    usuarios = {p["github"].lower() for p in personas}
    for usuario in sorted(activos.keys() - usuarios):
        diario.setdefault(f"{usuario}/identidad", {"estado": "usuario ausente", "ejecucion": os.getenv("GITHUB_RUN_ID")})
        aviso(usuario, "El usuario ya no figura en el registro de participantes. Revisar identidad.")
    for usuario in sorted(usuarios):
        vigente = activos.get(usuario)
        if not vigente and usuario in anteriores:
            continue
        try:
            ficha = cert.participante(usuario)
            if vigente and (not ficha or ficha["nombre"] != vigente["nombre"]):
                diario.setdefault(f"{usuario}/identidad", {"estado": "nombre modificado", "ejecucion": os.getenv("GITHUB_RUN_ID")})
                aviso(usuario, "Cambió la identidad del titular. Revisión manual requerida.")
                continue
            if not ficha or not ficha["cumple"]:
                if vigente:
                    aviso(usuario, "El evaluador ya no confirma los 32 retos.")
                continue
            tipo = "Certificado"
            ultima = 0
            if vigente:
                ultima = vigente.get("actualizacion", {}).get("revision", 0)
                tipo = "Proyecto final" if ficha.get("proyectoFinal") and not vigente.get("proyectoFinal") else "Regenerar"
                if ficha.get("esAlmirante") and not vigente.get("almiranteEn"):
                    tipo = "Almirante"
                manual = solicitudes.get((usuario, "Regenerar"), {})
                if manual.get("id", 0) > max(ultima, solicitudes.get((usuario, tipo), {}).get("id", 0)):
                    tipo = "Regenerar"
            clave = f"{usuario}/{tipo}"
            run = solicitudes.get((usuario, tipo))
            if not run:
                if tipo != "Regenerar" and clave not in diario:
                    pendientes.append({"usuario": usuario, "tipo": tipo})
                continue
            if run["id"] <= ultima or run["id"] < diario.get(clave, {}).get("revision", 0):
                continue
            entrada = {"revision": run["id"], "estado": run["conclusion"] or "pendiente"}
            if run["conclusion"] == "failure":
                revisiones = api(f"actions/runs/{run['id']}/approvals")
                if any(r["state"] == "rejected" for r in revisiones):
                    entrada["estado"] = "rechazada"
                    entrada["revisor"] = next(r["user"]["id"] for r in revisiones if r["state"] == "rejected")
            diario[clave] = entrada
            prueba = acreditar(run, ficha)
            if not prueba:
                continue
            entrada["revisor"] = REVISOR
            prueba["tipo"] = tipo
            if vigente:
                if usuario not in iniciales and not vigente.get("aprobacion"):
                    raise ValueError("Falta autorización original")
                cert.regenerar({usuario}, usuario, prueba, proyecto=tipo == "Proyecto final", almirante=tipo == "Almirante")
            else:
                cert.sincronizar({usuario}, solo=usuario, aprobaciones={usuario: prueba})
                nuevos.append(usuario)
            entrada["estado"] = "emitido"
        except (ValueError, KeyError, subprocess.SubprocessError, OSError) as exc:
            aviso(usuario, f"Solicitud aislada por {type(exc).__name__}. Revisar esta entrega.")
    if diario:
        archivo.write_text(json.dumps(diario, indent=2, sort_keys=True) + "\n")
    print(f"{len(anteriores)} registros previos · {len(nuevos)} emisiones · {len(pendientes)} solicitudes")
    if os.getenv("GITHUB_OUTPUT"):
        avisos = [{"usuario": f["usuario"], "id": f["id"], "carpeta": f["carpeta"]}
                  for f in leer_registros(cert.DEST).values()
                  if f["usuario"] in nuevos and f["estado"] == "vigente"]
        with open(os.environ["GITHUB_OUTPUT"], "a") as salida:
            print("avisos=" + json.dumps(avisos), file=salida)
            print("solicitudes=" + json.dumps(pendientes, ensure_ascii=False), file=salida)
    return pendientes


if __name__ == "__main__":
    if sys.argv[1:] == ["comprobar"]:
        comprobar(os.environ["USUARIO"], os.environ["TIPO"])
    elif sys.argv[1:] == ["procesar"]:
        comprobar_registro(cert.DEST, cert.pagina)
        from panel_certificados import actualizar, panel
        panel(procesar())
        actualizar()
    else:
        raise SystemExit("Usa comprobar o procesar")

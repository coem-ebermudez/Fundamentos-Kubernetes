"""Resumen para Actions y contadores públicos sin nombres."""
import json
import os
import re
import subprocess

import certificados as cert
from integridad_certificados import leer_registros, comprobar_registro


def actualizar():
    datos = json.loads(subprocess.check_output(["node", "-e", """
      const g = require('./scripts/generar-asistentes.js');
      const retos = g.discoverOfficialChallenges();
      const usuarios = new Set(require('./asistentes.json').map(p =>
        g.cleanGithubUser(p.github).toLowerCase()).filter(u => u && !g.INSTRUCTORS.includes(u)));
      const completaron = [...usuarios].filter(u =>
        g.cumpleRetosCertificado(g.evaluateUserProgress(u, retos)));
      console.log(JSON.stringify({participantes:usuarios.size, completaron:completaron.length}));
    """], cwd=cert.ROOT))
    registros = leer_registros(cert.DEST)
    vigentes = sum(f["estado"] == "vigente" for f in registros.values())
    datos.update(emitidos=len(registros), vigentes=vigentes, revocados=len(registros)-vigentes)
    (cert.DEST / "estadisticas.json").write_text(json.dumps(datos, indent=2) + "\n")
    return datos


def panel(pendientes=()):
    if not os.getenv("GITHUB_STEP_SUMMARY"):
        return
    ruta = cert.DEST / "historial.json"
    historial = json.loads(ruta.read_text()) if ruta.exists() else {}
    with open(os.environ["GITHUB_STEP_SUMMARY"], "a") as salida:
        print("## Panel de certificados\n", file=salida)
        print(f"[Aprobar]({cert.REPO}/actions/workflows/aprobar-certificado.yml) · "
              f"[Revocar]({cert.REPO}/actions/workflows/revocar-certificado.yml)\n", file=salida)
        print("| Cuenta | Estado | Credencial o revisión |\n|---|---|---|", file=salida)
        for codigo, f in leer_registros(cert.DEST).items():
            print(f"| {f['usuario']} | {f['estado']} | [{codigo}]({cert.PAGES}{codigo}/) |", file=salida)
        for f in pendientes:
            print(f"| {f['usuario']} | por solicitar | {f['tipo']} |", file=salida)
        for clave, item in sorted(historial.items()):
            if item['estado'] == 'emitido':
                continue
            usuario, _, tipo = re.sub(r"[^a-zA-Z0-9 /-]", "", clave).partition("/")
            estado = re.sub(r"[^a-zA-Z0-9 -]", "", item["estado"])
            revision = int(item.get("revision", 0))
            link = f"[Revisar]({cert.REPO}/actions/runs/{revision})" if revision else "Revisión manual"
            print(f"| {usuario} | {tipo} · {estado} | {link} |", file=salida)


if __name__ == "__main__":
    import sys
    if sys.argv[1:] == ["auditar"]:
        activos = comprobar_registro(cert.DEST, cert.pagina)
        print(f"Integridad verificada · {len(activos)} vigentes")
        panel()
    elif sys.argv[1:] == ["revocar"]:
        codigo = os.environ["CODIGO"]
        registros = leer_registros(cert.DEST)
        ficha = registros[codigo]
        if ficha["estado"] != "vigente" or ficha["usuario"] != os.environ["USUARIO"].lower():
            raise ValueError("Titular o estado incorrecto")
        comprobar_registro(cert.DEST, cert.pagina)
        cert.revocar(codigo)
        comprobar_registro(cert.DEST, cert.pagina)
        actualizar()
        panel()
    else:
        raise SystemExit("Indica auditar o revocar")

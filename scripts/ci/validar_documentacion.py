"""Comprueba la guía del proyecto y la estructura de los módulos desde la raíz."""
import re
import sys
from pathlib import Path

import yaml

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import programa


def comprobar(texto, esperado, archivo):
    if esperado not in texto:
        raise SystemExit(f"{archivo}: falta o está desactualizado {esperado!r}")


def proyecto():
    ruta = Path("proyecto-final")
    guia = ruta / "README.md"
    filas = [linea.split("|") for linea in guia.read_text().splitlines()
             if linea.startswith("| **")]
    valores = yaml.safe_load((ruta / "chart/kubecafe-express/values.yaml").read_text())
    compose = yaml.safe_load((ruta / "docker-compose.yml").read_text())
    imagenes = {"Bodega DB": valores["database"]["image"]}
    if imagenes["Bodega DB"] != compose["services"]["postgres"]["image"]:
        raise SystemExit("PostgreSQL usa imágenes distintas en Compose y Helm")
    for nombre in ("Caja", "Barista", "Mostrador"):
        dockerfile = ruta / "app" / nombre.lower() / "Dockerfile"
        # La última etapa define la imagen de ejecución de Caja.
        imagenes[nombre] = re.findall(r"^FROM\s+(\S+)", dockerfile.read_text(), re.M)[-1]

    for nombre, imagen in imagenes.items():
        fila = next((f for f in filas if len(f) == 8 and nombre in f[2]), None)
        if not fila:
            raise SystemExit(f"{guia}: falta la fila de {nombre}")
        comprobar(fila[4], "`" + imagen.split("@")[0] + "`", f"{guia} ({nombre})")
        if nombre == "Barista":
            hpa = valores["hpa"]
            comprobar(fila[3], f"{hpa['minReplicas']}–{hpa['maxReplicas']} réplicas", guia)


def semanas():
    datos = programa.leer(".")
    if programa.INSIGNIA.read_text() != programa.insignia(datos):
        raise SystemExit("Versión desactualizada. Ejecuta make insignia y guarda el SVG.")
    for ruta, prefijo in [("README.md", "./"), ("certificados/index.html", "../")]:
        archivo = Path(ruta)
        comprobar(archivo.read_text(), f'src="{prefijo}{programa.INSIGNIA}"', archivo)
    matriz = Path("recursos/competencias.md")
    historial = Path("CHANGELOG.md")
    estado = "Propuesta" if datos["estado"] == "propuesta" else "Publicada"
    comprobar(historial.read_text(), f"## {datos['version']} · {estado}\n", historial)
    if len(datos["semanas"]) != 7 or sum(f["retos"] for f in datos["semanas"]) != 32:
        raise SystemExit("La edición debe coincidir con los 32 retos de las siete semanas")
    comprobar(matriz.read_text(), "](../proyecto-final/README.md)", matriz)
    for numero in range(7):
        clave = f"semana-{numero:02}"
        carpeta, = Path(".").glob(f"{clave}-*")
        guia = carpeta / "README.md"
        texto = guia.read_text()
        retos = len(list((carpeta / "2.reto-roto").glob("[0-9][0-9]-*")))
        modulo = datos["semanas"][numero]
        if modulo["retos"] != retos or not modulo["tema"].strip():
            raise SystemExit(f"Módulo incoherente en programa.json para {clave}")
        comprobar(matriz.read_text(), f"](../{guia})", matriz)
        for titulo in ("## 🧭 Antes de empezar", "## 🎯 Objetivos de Aprendizaje",
                       "## Cierre de la semana", "### Resultado esperado",
                       "### Autoevaluación", "### Criterios de aprobación",
                       "### Limpieza del laboratorio"):
            comprobar(texto, titulo + "\n", guia)
        comprobar(texto, f"**{retos} retos** (+{10 * retos} XP en total)", guia)
        comprobar(texto, f"./scripts/verificar-reto.sh TU_USUARIO {clave}", guia)


if __name__ == "__main__":
    proyecto()
    semanas()
    print("Documentación verificada para KubeCafé y las semanas 00–06.")

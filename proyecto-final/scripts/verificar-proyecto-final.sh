#!/usr/bin/env bash
set -euo pipefail

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
MODO="entrega"
ARGS=()
RESULTADO=""
for a in "$@"; do
  case "$a" in
    --borrador) MODO="borrador" ;;
    --resultado-json) RESULTADO="$a" ;;
    *) ARGS+=("$a") ;;
  esac
done
USER_GH="${ARGS[0]:-}"
TARGET_DIR="${ARGS[1]:-$REPO_ROOT/aportes-comunidad/soluciones-retos/$USER_GH/proyecto-final}"

if [[ -z "$USER_GH" ]]; then
  echo "Uso: $0 [--borrador] <TU-USUARIO-GITHUB> [directorio-a-validar-opcional]"
  echo "  --borrador  mientras trabajas: lo pendiente se muestra como aviso y no falla (sin la bandera, modo entrega: lo pendiente es error)"
  exit 1
fi

if [[ ! "$USER_GH" =~ ^[A-Za-z0-9]([A-Za-z0-9-]{0,37}[A-Za-z0-9])?$ ]]; then
  echo "❌ Usuario de GitHub inválido: '$USER_GH' (solo letras, números y guiones)."
  exit 1
fi

# En modo automático stdout contiene solo el resultado. Los avisos van a stderr.
exec 3>&1
if [[ -n "$RESULTADO" ]]; then
  exec 1>&2
fi

echo "🔍 Validando Proyecto Final de @$USER_GH en: $TARGET_DIR (modo $MODO)"

for f in mi-sucursal.yaml argocd-application.yaml README.md bitacora.md; do
  if [[ ! -f "$TARGET_DIR/$f" ]]; then
    echo "❌ Falta el archivo obligatorio: $TARGET_DIR/$f"
    exit 1
  fi
  echo "✅ Encontrado: $f"
done

PYTHON_BIN=""
for py in "${VIRTUAL_ENV:-$REPO_ROOT/.venv}/bin/python" python3 python; do
  if command -v "$py" >/dev/null 2>&1 && "$py" -c "import yaml" >/dev/null 2>&1; then
    PYTHON_BIN="$py"
    break
  fi
done
if [[ -z "$PYTHON_BIN" ]]; then
  for py in "${VIRTUAL_ENV:-$REPO_ROOT/.venv}/bin/python" python3 python; do
    if command -v "$py" >/dev/null 2>&1 && "$py" -c "import sys" >/dev/null 2>&1; then
      PYTHON_BIN="$py"
      break
    fi
  done
fi
if [[ -z "$PYTHON_BIN" ]]; then
  echo "❌ Se requiere Python 3 (python3 o python) para ejecutar la validación."
  exit 2
fi
if ! command -v helm >/dev/null; then
  echo "❌ Se requiere Helm"
  exit 2
fi

"$PYTHON_BIN" - "$TARGET_DIR" "$USER_GH" "$MODO" "$REPO_ROOT" "$RESULTADO" <<'PYEOF'
import hashlib, json, pathlib, re, shutil, subprocess, sys

try:
    import yaml
    HAS_PYYAML = True
except ImportError:
    HAS_PYYAML = False

target_dir = pathlib.Path(sys.argv[1])
user_gh = sys.argv[2]
modo = sys.argv[3]

if HAS_PYYAML:
    class UniqueKeyLoader(yaml.SafeLoader):
        def construct_mapping(self, node, deep=False):
            mapping = set()
            for key_node, _ in node.value:
                key = self.construct_object(key_node, deep=deep)
                if key in mapping:
                    raise ValueError(
                        f"Clave YAML duplicada '{key}' en línea {key_node.start_mark.line + 1} "
                        f"(revisa no haber repetido '{key}:' dos veces)"
                    )
                mapping.add(key)
            return super().construct_mapping(node, deep)

def load_strict_yaml(path: pathlib.Path):
    if HAS_PYYAML:
        with open(path, "r", encoding="utf-8") as f:
            return yaml.load(f, Loader=UniqueKeyLoader)
    ruby_bin = shutil.which("ruby")
    if ruby_bin:
        ruby_script = (
            'require "yaml"; require "json"; '
            't = File.read(ARGV[0], encoding: "UTF-8"); '
            'check = lambda { |n| '
            '  if n.is_a?(Psych::Nodes::Mapping); '
            '    seen = {}; '
            '    n.children.each_slice(2) { |k, v| '
            '      if k.is_a?(Psych::Nodes::Scalar); '
            '        abort("Clave YAML duplicada \x27#{k.value}\x27 en línea #{k.start_line + 1} (revisa no haber repetido \x27#{k.value}:\x27 dos veces)") if seen[k.value]; '
            '        seen[k.value] = true; '
            '      end; '
            '      check.call(v); '
            '    }; '
            '  elsif n.respond_to?(:children) && n.children; '
            '    n.children.each { |c| check.call(c) }; '
            '  end '
            '}; '
            'stream = Psych.parse_stream(t); abort("Se espera un documento YAML") unless stream.children.size == 1; check.call(stream); '
            'begin; d = YAML.safe_load(t, aliases: true); rescue ArgumentError; d = YAML.safe_load(t); end; '
            'puts JSON.dump(d)'
        )
        res = subprocess.run(
            [ruby_bin, "-e", ruby_script, str(path)],
            capture_output=True,
            text=True,
            encoding="utf-8",
        )
        if res.returncode != 0:
            raise ValueError(f"Error de sintaxis YAML en {path.name}: {res.stderr.strip()}")
        return json.loads(res.stdout)
    print("❌ Falta PyYAML (instala con: pip3 install pyyaml) o Ruby para validar YAML localmente.")
    sys.exit(2)

try:
    s_data = load_strict_yaml(target_dir / "mi-sucursal.yaml")
    a_data = load_strict_yaml(target_dir / "argocd-application.yaml")
except Exception as exc:
    sys.exit(f"❌ YAML inválido: {exc}")
participant = s_data.get("participant") if isinstance(s_data, dict) else None
owner = participant.get("ownerGithub") if isinstance(participant, dict) else None
if not isinstance(owner, str) or owner.lower() != user_gh.lower():
    sys.exit(f"❌ participant.ownerGithub debe ser {user_gh}")

def require(condition, message):
    if not condition:
        sys.exit("❌ argocd-application.yaml: " + message)

try:
    from jsonschema import Draft4Validator
except ImportError:
    print("❌ Instala jsonschema en el entorno de Python")
    sys.exit(2)

schema_path = pathlib.Path(sys.argv[4]) / "proyecto-final/scripts/schemas/application.json"
schema = json.loads(schema_path.read_text(encoding="utf-8"))
error = next(Draft4Validator(schema).iter_errors(a_data), None)
if error:
    require(False, f"{error.json_path}: no cumple el esquema de Application ({error.validator})")
require(a_data.get("apiVersion") == "argoproj.io/v1alpha1" and a_data.get("kind") == "Application",
        "se espera Application de argoproj.io/v1alpha1")
meta = a_data.get("metadata", {})
require(meta.get("name") == "kubecafe-" + user_gh.lower() and meta.get("namespace") == "argocd",
        "revisa metadata.name y metadata.namespace de la plantilla")
spec = a_data["spec"]
require(spec.get("project") == "kubecafe-project", "spec.project debe ser kubecafe-project")
dest = spec["destination"]
require(dest.get("server") == "https://kubernetes.default.svc" and dest.get("namespace") == "kubecafe-express"
        and not dest.get("name"), "destino incorrecto para kubecafe-express")
sources = spec.get("sources", [])
require("source" not in spec and len(sources) in (2, 3), "usa sources con chart, values y observabilidad opcional")
revisions = [src.get("targetRevision", "") for src in sources]
require(revisions[0] and not re.search(r"\s", revisions[0]) and len(set(revisions)) == 1, "usa la misma targetRevision no vacía en cada fuente")
base = f"aportes-comunidad/soluciones-retos/{owner}/proyecto-final"
chart = [src for src in sources if src.get("path") == "proyecto-final/chart/kubecafe-express"]
values = [src for src in sources if src.get("ref") == "values" and not src.get("path")]
obs = [src for src in sources if src.get("path") == base + "/observabilidad"]
require(len(chart) == len(values) == 1 and len(obs) == len(sources) - 2,
        "revisa la ruta del chart, ref: values y la ruta de observabilidad")
require(all(not src.get("chart") and (src is values[0] or not src.get("ref")) for src in sources),
        "usa fuentes Git y una sola referencia values")
helm = chart[0].get("helm", {})
require(helm.get("releaseName") == "kubecafe" and helm.get("valueFiles") == [f"$values/{base}/mi-sucursal.yaml"],
        "revisa helm.releaseName y la ruta $values a tu mi-sucursal.yaml")
fork = re.compile(
    r"(?:https?://(?:www\.)?github\.com/|git@github\.com:|ssh://git@github\.com/)"
    + re.escape(user_gh) + r"/Fundamentos-Kubernetes(?:\.git)?/?", re.I
)
if not isinstance(sources, list) or not sources or not all(
    isinstance(src, dict) and fork.fullmatch(str(src.get("repoURL", ""))) for src in sources
):
    sys.exit(f"❌ Las fuentes de Argo CD deben apuntar al fork de {user_gh}/Fundamentos-Kubernetes")
print("✅ YAML válido y Argo CD apunta al fork del participante")

def enabled(key):
    section = s_data
    for part in key.split("."):
        section = section.get(part, {})
        if not isinstance(section, dict):
            sys.exit(f"❌ {key} debe ser un mapa YAML")
    flag = section.get("enabled", False)
    if not isinstance(flag, bool):
        sys.exit(f"❌ {key}.enabled debe ser booleano (true o false)")
    return flag

features = {
    "hpa": ("bonus-hpa",),
    "monitoring.serviceMonitor": ("bonus-servicemonitor", "bonus-grafana-dashboard"),
    "gateway": ("bonus-gateway",),
}
active = [key for key in features if enabled(key)]

bonus_path = target_dir / "comunidad-bonus.json"
if bonus_path.exists():
    with open(bonus_path, "r", encoding="utf-8") as f:
        bonus = json.load(f)
    if not isinstance(bonus, dict):
        sys.exit("❌ comunidad-bonus.json debe ser un objeto JSON")
    print("✅ comunidad-bonus.json válido")

pendientes = []

readme_txt = (target_dir / "README.md").read_text(encoding="utf-8")
if len(readme_txt.strip()) <= 200:
    pendientes.append("README.md debe superar los 200 caracteres")
lineas = readme_txt.splitlines()
respuestas = []
for i, linea in enumerate(lineas):
    m = re.search(r"\*Tu respuesta:\*(.*)", linea)
    if not m:
        continue
    resto = m.group(1).strip()
    if not resto:
        # la respuesta puede empezar en la línea siguiente
        siguiente = next((x.strip() for x in lineas[i + 1:] if x.strip()), "")
        if not re.match(r"^(#|\d+\.\s|[-*]\s+\*Tu respuesta:\*)", siguiente):
            resto = siguiente
    respuestas.append(resto)
vacias = [r for r in respuestas if r in {"", "..."}]
if len(respuestas) < 4 or vacias:
    pendientes.append(f"README.md: {4 - min(len(respuestas), 4) + len(vacias)} de las 4 respuestas de arquitectura sin completar ('...')")

bitacora_txt = (target_dir / "bitacora.md").read_text(encoding="utf-8")
if len(bitacora_txt.strip()) <= 200:
    pendientes.append("bitacora.md debe superar los 200 caracteres")
else:
    # un campo pendiente es una línea de lista que termina en el marcador `...` de la plantilla
    campos = len(re.findall(r"^\s*(?:[-*]|\d+\.)\s.*`\.\.\.`\s*$", bitacora_txt, re.M))
    if campos:
        pendientes.append(f"bitacora.md: {campos} campo(s) sin completar ('`...`')")

evidencias_dir = target_dir / "evidencias"
formats = {".png": "PNG", ".jpg": "JPEG", ".jpeg": "JPEG", ".webp": "WEBP"}
images = list(evidencias_dir.glob("*")) if evidencias_dir.is_dir() else []

used_images = {}

def valid_image(stem):
    for image in images:
        fmt = formats.get(image.suffix.lower())
        if image.stem != stem or not fmt or image.is_symlink() or not image.is_file():
            continue
        try:
            from PIL import Image
        except ImportError:
            print("❌ Instala Pillow en el entorno de Python para verificar capturas")
            sys.exit(2)
        try:
            with Image.open(image, formats=[fmt]) as im:
                im.verify()
            with Image.open(image, formats=[fmt]) as im:
                if min(im.size) < 180 or max(im.size) < 320:
                    print(f"⚠️ {image.name}: mínimo 320 × 180 o equivalente vertical")
                    continue
                # Comparar píxeles para detectar copias con otros metadatos o formato.
                digest = hashlib.sha256(str(im.size).encode())
                digest.update(im.convert("RGBA").tobytes())
                fingerprint = digest.digest()
            if fingerprint in used_images:
                print(f"⚠️ {image.name} repite {used_images[fingerprint]}")
                continue
            used_images[fingerprint] = image.name
            return True
        except (OSError, ValueError, SyntaxError, Image.DecompressionBombError):
            continue
    return False

for stem in ("sello-capitan-k8s", "argocd-synced"):
    if not valid_image(stem):
        pendientes.append(f"evidencias/{stem}: falta una imagen válida (PNG, JPEG o WebP)")

production = {}
for key in active:
    for stem in features[key]:
        if valid_image(stem):
            production[key] = stem
            break
if active and not production:
    print("ℹ️ Sin bonus de producción. Añade una captura válida en evidencias/: " +
          " o ".join(stem for key in active for stem in features[key]))

if pendientes:
    for p in pendientes:
        print(f"{'⚠️  Aviso' if modo == 'borrador' else '❌ Falta'}: {p}")
    if modo != "borrador":
        print("Completa lo anterior antes de entregar (o usa --borrador mientras trabajas).")
        sys.exit(1)
chart = pathlib.Path(sys.argv[4]) / "proyecto-final/chart/kubecafe-express"
values = str(target_dir / "mi-sucursal.yaml")
subprocess.run(["helm", "lint", chart, "-f", values], check=True)
subprocess.run(["helm", "template", "kubecafe", chart, "-f", values],
               stdout=subprocess.DEVNULL, check=True)
if modo == "borrador":
    print("✅ Borrador válido. Antes de entregar corre sin --borrador.")
elif sys.argv[5] == "--resultado-json":
    with open(3, "w") as output:
        print(json.dumps({"bonusProduccion": bool(production), "evidenciasProduccion": list(production.values())}), file=output)
else:
    if production:
        print(f"🚀 Bonus Producción (+100 XP): {', '.join(production)}")
    print("🏆 ¡Validación completada! Listo para abrir tu PR en aportes-comunidad/.")
PYEOF

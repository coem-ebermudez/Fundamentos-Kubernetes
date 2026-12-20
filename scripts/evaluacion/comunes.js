'use strict';

/**
 * Elimina líneas de comentarios (# ...) para validar únicamente las instrucciones reales del Dockerfile o YAML.
 */
function stripComments(text) {
  return text
    .split(/\r?\n/)
    .map(line => line.replace(/#.*$/, '').trim())
    .filter(Boolean)
    .join('\n');
}

/**
 * Indica si un archivo pertenece al reto `id`. El número debe aparecer como token en el
 * primer segmento de la ruta (`01-...`, `reto-1.yaml`, `reto01/Dockerfile`), no como un dígito
 * suelto: con `/0?1/` un archivo llamado `1234.yaml` contaba para los retos 1, 2, 3 y 4.
 * `contentRe` permite reconocerlo también por el recurso oficial que declara.
 */
function belongsToReto(f, id, contentRe, useRawContent = false) {
  const first = f.relPath.replace(/\\/g, '/').split('/')[0];
  const token = new RegExp(`(^|[^0-9])0?${parseInt(id, 10)}([^0-9]|$)`);
  if (token.test(first)) return true;
  if (!contentRe) return false;
  return contentRe.test(useRawContent ? f.content : stripComments(f.content));
}

/** Convierte una cantidad de memoria de Kubernetes (Ki, Mi, Gi, Ti, K, M, G, T o bytes) a MiB. */
function toMiB(quantity) {
  const m = String(quantity).trim().match(/^([\d.]+)\s*([KMGT]i?)?$/i);
  if (!m) return NaN;
  const value = parseFloat(m[1]);
  const factors = {
    ki: 1 / 1024, mi: 1, gi: 1024, ti: 1024 * 1024,
    k: 1000 / 1048576, m: 1e6 / 1048576, g: 1e9 / 1048576, t: 1e12 / 1048576
  };
  return m[2] ? value * factors[m[2].toLowerCase()] : value / 1048576;
}

/** Convierte una cantidad de CPU de Kubernetes ("100m", "0.5", 2) a núcleos. */
function toCores(quantity) {
  const m = String(quantity).trim().match(/^([\d.]+)(m)?$/);
  if (!m) return NaN;
  return m[2] ? parseFloat(m[1]) / 1000 : parseFloat(m[1]);
}

/**
 * Tags de nginx que existen en Docker Hub. Un patrón abierto como `1\.\d+` aceptaba
 * `nginx:1.999`, que no existe y deja el Pod en ImagePullBackOff.
 */
const KNOWN_NGINX_TAG =
  /^(latest|alpine|alpine-slim|stable|stable-alpine|stable-alpine-slim|mainline|mainline-alpine|1\.(?:[0-9]|[1-3][0-9])(?:\.\d{1,2})?(?:-alpine(?:-slim)?)?)$/;

/** Devuelve la imagen del primer `image:` del manifiesto (sin comillas). */
function firstImage(code) {
  const m = code.match(/image:\s*["']?([^"'\s]+)/);
  return m ? m[1] : '';
}

function isKnownNginxImage(image) {
  const m = image.match(/^(?:docker\.io\/)?(?:library\/)?nginx:(.+)$/);
  return Boolean(m && KNOWN_NGINX_TAG.test(m[1]));
}

/**
 * Revisa la indentación que define la estructura de un Deployment: `template` debe quedar
 * dentro de `spec` y `containers` dentro de `template.spec`. stripComments() borra la
 * sangría, así que se mide sobre el texto original.
 */
function hasDeploymentStructure(rawText) {
  const lines = rawText.split(/\r?\n/).filter(l => l.trim() && !l.trim().startsWith('#'));
  const indentOf = key => {
    const line = lines.find(l => new RegExp(`^\\s*${key}:`).test(l));
    return line ? line.match(/^\s*/)[0].length : -1;
  };
  const spec = indentOf('spec');
  const template = indentOf('template');
  const containers = indentOf('containers');
  return spec >= 0 && template > spec && containers > template;
}

/**
 * Quita los comentarios `#` pero CONSERVA la indentación y los saltos de línea. Las funciones
 * que entienden la estructura del YAML (claves de un ConfigMap, selector de un Service, etc.)
 * necesitan la sangría; stripComments() la borra, así que estas funciones reciben decomment().
 */
function decomment(text) {
  return text
    .split(/\r?\n/)
    .map(line => (/^\s*#/.test(line) ? '' : line.replace(/\s+#.*$/, '')))
    .join('\n');
}

/** Divide un manifiesto multi-documento en sus documentos YAML. */
function yamlDocs(code) {
  return code.split(/^\s*---\s*$/m);
}

/** Valor `app:` de la etiqueta de un selector de Service o del template de un workload. */
function appLabel(doc) {
  const m = doc.match(/app:\s*([A-Za-z0-9._-]+)/);
  return m ? m[1] : null;
}

/**
 * El selector del Service debe apuntar exactamente a la etiqueta de un workload del mismo
 * archivo. Un regex abierto como /app:\s*kubecafe-barra/ aceptaba `kubecafe-barra-rota`,
 * que deja los Endpoints vacíos.
 */
function serviceSelectorMatchesWorkload(code) {
  const docs = yamlDocs(code);
  const svc = docs.find(d => /kind:\s*Service/.test(d));
  if (!svc) return false;
  const sel = (svc.match(/selector:\s*\n\s*app:\s*([A-Za-z0-9._-]+)/) || [])[1];
  if (!sel) return false;
  const labels = docs
    .filter(d => /kind:\s*(Deployment|Pod|ReplicaSet|StatefulSet)/.test(d))
    .map(d => appLabel((d.match(/template:[\s\S]*/) || [d])[0]))
    .filter(Boolean);
  return labels.includes(sel);
}

/** El targetPort del Service (numérico o con nombre) debe existir como containerPort del workload. */
function targetPortMatchesContainer(code) {
  const docs = yamlDocs(code);
  const svc = docs.find(d => /kind:\s*Service/.test(d));
  const workloads = docs.filter(d => /kind:\s*(Deployment|Pod|ReplicaSet|StatefulSet)/.test(d));
  if (!svc || workloads.length === 0) return false;
  const target = (svc.match(/targetPort:\s*["']?([A-Za-z0-9-]+)/) || [])[1];
  if (!target) return false;
  for (const w of workloads) {
    if (/^\d+$/.test(target)) {
      if (new RegExp(`containerPort:\\s*${target}\\b`).test(w)) return true;
    } else if (new RegExp(`name:\\s*${target}\\b`).test((w.match(/ports:[\s\S]*/) || [''])[0])) {
      return true;
    }
  }
  return false;
}

/**
 * Claves de un bloque `block:` (data, stringData) dentro de un documento decommentado.
 * Toma las líneas indentadas justo bajo `block:`, al nivel inmediato, hasta que la indentación
 * vuelve a ese nivel o menos.
 */
function dataKeys(doc, block) {
  const lines = doc.split('\n');
  const start = lines.findIndex(l => new RegExp(`^(\\s*)${block}:\\s*$`).test(l));
  if (start < 0) return [];
  const baseIndent = lines[start].match(/^\s*/)[0].length;
  const keys = [];
  let keyIndent = null;
  for (let i = start + 1; i < lines.length; i++) {
    if (!lines[i].trim()) continue;
    const indent = lines[i].match(/^\s*/)[0].length;
    if (indent <= baseIndent) break;
    if (keyIndent === null) keyIndent = indent;
    if (indent === keyIndent) {
      const m = lines[i].match(/^\s*([A-Za-z0-9._-]+):/);
      if (m) keys.push(m[1]);
    }
  }
  return keys;
}

/**
 * Una referencia env (configMapKeyRef/secretKeyRef) debe apuntar a un recurso del mismo
 * archivo y a una clave que exista en él. El validador solo miraba el texto de la clave, así
 * que una referencia a un ConfigMap/Secret inexistente daba CreateContainerConfigError.
 */
function escapeRegExp(str) {
  return String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function envRefResolves(code, refKind, resourceKind) {
  const docs = yamlDocs(code);
  const ref = code.match(new RegExp(`${refKind}:\\s*\\n\\s*name:\\s*([A-Za-z0-9._-]+)\\s*\\n\\s*key:\\s*([A-Za-z0-9._-]+)`, 'm'));
  if (!ref) return false;
  const [, resName, key] = ref;
  const nameRe = new RegExp(`name:\\s*["']?${escapeRegExp(resName)}["']?(?:\\s|$)`, 'm');
  const resource = docs.find(
    d => new RegExp(`kind:\\s*${escapeRegExp(resourceKind)}`).test(d) && nameRe.test(d)
  );
  if (!resource) return false;
  const keys = [...dataKeys(resource, 'data'), ...dataKeys(resource, 'stringData')];
  return keys.includes(key);
}

/** Si un Secret usa `data:`, sus valores deben ser base64 válido (el reto se llama base64-roto). */
function secretBase64Valid(code) {
  const secret = yamlDocs(code).find(d => /kind:\s*Secret/.test(d));
  if (!secret) return true;
  if (!/^\s*data:\s*$/m.test(secret)) return true; // solo stringData: no necesita base64
  const lines = secret.split('\n');
  const start = lines.findIndex(l => /^\s*data:\s*$/.test(l));
  const base = lines[start].match(/^\s*/)[0].length;
  const values = [];
  for (let i = start + 1; i < lines.length; i++) {
    if (!lines[i].trim()) continue;
    if (lines[i].match(/^\s*/)[0].length <= base) break;
    const m = lines[i].match(/^\s*[A-Za-z0-9._-]+:\s*["']?([^"'\n]*)/);
    if (m) values.push(m[1].trim());
  }
  return values.every(v => {
    if (!/^[A-Za-z0-9+/]*={0,2}$/.test(v) || v.length % 4 !== 0) return false;
    try {
      return Buffer.from(v, 'base64').toString('base64').replace(/=+$/, '') === v.replace(/=+$/, '');
    } catch {
      return false;
    }
  });
}

/** Un volumen configMap debe apuntar a un ConfigMap del archivo y a claves que existan en él. */
function configMapVolumeResolves(code) {
  const docs = yamlDocs(code);
  const pod = docs.find(d => /kind:\s*Pod/.test(d));
  if (!pod) return false;
  const vol = pod.match(/configMap:\s*\n\s*name:\s*([A-Za-z0-9._-]+)([\s\S]*?)(?=\n\s{0,8}-? ?name:|\n\S|$)/);
  if (!vol) return false;
  const cmName = vol[1];
  const cmNameRe = new RegExp(`name:\\s*["']?${escapeRegExp(cmName)}["']?(?:\\s|$)`, 'm');
  const cm = docs.find(d => /kind:\s*ConfigMap/.test(d) && cmNameRe.test(d));
  if (!cm) return false;
  const available = dataKeys(cm, 'data');
  const referenced = [...vol[2].matchAll(/key:\s*([A-Za-z0-9._-]+)/g)].map(x => x[1]);
  if (referenced.length === 0) return available.length > 0; // monta todo el ConfigMap
  return referenced.every(k => available.includes(k));
}

/** En un manifiesto con PV y PVC, la solicitud del PVC debe caber en la capacidad del PV. */
function pvcFitsPv(code) {
  const docs = code.split(/^---$/m);
  const pv = docs.find(d => /kind:\s*PersistentVolume\s*$/m.test(d));
  const pvc = docs.find(d => /kind:\s*PersistentVolumeClaim/.test(d));
  const capacity = pv && (pv.match(/capacity:\s*\n\s*storage:\s*["']?([\d.]+[KMGTi]*)/) || [])[1];
  const request = pvc && (pvc.match(/requests:\s*\n\s*storage:\s*["']?([\d.]+[KMGTi]*)/) || [])[1];
  if (!capacity || !request) return true;
  return toMiB(request) <= toMiB(capacity);
}

/**
 * La livenessProbe del reto debe pegarle a una ruta que nginx sirve ("/" o "/index.html")
 * y al puerto en el que escucha el contenedor.
 */
function livenessHitsNginx(code) {
  const start = code.indexOf('livenessProbe:');
  if (start < 0) return false;
  const rest = code.slice(start + 'livenessProbe:'.length);
  const end = rest.search(/^(readinessProbe|startupProbe|resources|securityContext|volumeMounts|env|ports|- name):?/m);
  const block = end >= 0 ? rest.slice(0, end) : rest;
  const probePath = (block.match(/path:\s*["']?(\S+?)["']?$/m) || [])[1];
  const probePort = (block.match(/port:\s*["']?(\w+)["']?$/m) || [])[1];
  const containerPort = (code.match(/containerPort:\s*(\d+)/) || [])[1] || '80';
  return /^\/(index\.html?)?$/.test(probePath || '') && (probePort === containerPort || probePort === 'http');
}

module.exports = {
  stripComments,
  belongsToReto,
  toMiB,
  toCores,
  KNOWN_NGINX_TAG,
  firstImage,
  isKnownNginxImage,
  hasDeploymentStructure,
  decomment,
  yamlDocs,
  appLabel,
  serviceSelectorMatchesWorkload,
  targetPortMatchesContainer,
  dataKeys,
  escapeRegExp,
  envRefResolves,
  secretBase64Valid,
  configMapVolumeResolves,
  pvcFitsPv,
  livenessHitsNginx
};

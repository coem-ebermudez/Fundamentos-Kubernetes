#!/usr/bin/env node
/**
 * Script generador del Muro de Asistentes (ASISTENTES.md), del Mosaico Visual en README.md
 * y de los Portafolios Profesionales de Aprendizaje (aportes-comunidad/soluciones-retos/<usuario>/README.md)
 * a partir de asistentes.json, las soluciones validadas de 2.reto-roto/ y las bitácoras semanales (bitacora.md).
 *
 * - Excluye al dueño/instructor (edwinbermudez91) y colaboradores de la tabla de puntajes y los muestra como Equipo Organizador.
 * - Valida que cada archivo entregado corresponda realmente al ejercicio de 2.reto-roto/ y tenga la solución aplicada.
 * - Genera automáticamente el Portafolio Profesional KubeCafé (Cloud Native Medellín) con insignias compartibles para cada estudiante activo.
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const JSON_PATH = path.join(ROOT, 'asistentes.json');
const MD_PATH = path.join(ROOT, 'ASISTENTES.md');
const README_PATH = path.join(ROOT, 'README.md');
const SOLUCIONES_DIR = path.join(ROOT, 'aportes-comunidad', 'soluciones-retos');
const INSIGNIAS_DIR = path.join(ROOT, 'recursos', 'insignias');
const REPO_URL = 'https://github.com/edwinbermudez91/Fundamentos-Kubernetes';

const INSTRUCTORS = ['edwinbermudez91', 'santiago1023', 'vdevalen', 'andresqb198', 'ka1999'];

const WEEK_METADATA = {
  'semana-00': {
    title: '🐳 Semana 00: Fundamentos de Docker (De Código a Contenedor)',
    shortBadge: '🐳_Docker_&_OCI',
    color: '2496ED',
    logo: 'docker',
    skills: 'Dockerfile, imágenes OCI, seguridad rootless, .dockerignore y redes en contenedores'
  },
  'semana-01': {
    title: '🌱 Semana 01: Arquitectura de Kubernetes y Pods',
    shortBadge: '🌱_K8s_Pods_&_Arquitectura',
    color: '326CE5',
    logo: 'kubernetes',
    skills: 'Control Plane, Worker Nodes, kubectl, diagnóstico de Pods (ImagePullBackOff, CrashLoopBackOff, Pending)'
  },
  'semana-02': {
    title: '🔄 Semana 02: Deployments, Réplicas y Autorreparación',
    shortBadge: '🔄_K8s_Deployments_&_Rollouts',
    color: '10B981',
    logo: 'kubernetes',
    skills: 'ReplicaSets, Deployments, Self-Healing, Rolling Updates con cero caídas y Rollbacks'
  },
  'semana-03': {
    title: '🌐 Semana 03: Redes en Kubernetes (Services y Gateway API)',
    shortBadge: '🌐_K8s_Services_&_Gateway_API',
    color: '06B6D4',
    logo: 'kubernetes',
    skills: 'ClusterIP, NodePort, CoreDNS y enrutamiento HTTP moderno con Gateway API (Gateway y HTTPRoute)'
  },
  'semana-04': {
    title: '💾 Semana 04: Configuración y Datos Persistentes',
    shortBadge: '💾_K8s_Config_&_Storage',
    color: '8B5CF6',
    logo: 'kubernetes',
    skills: 'ConfigMaps, Secrets, PersistentVolumes (PV) y PersistentVolumeClaims (PVC)'
  },
  'semana-05': {
    title: '🛡️ Semana 05: Salud, Límites y Seguridad (RBAC)',
    shortBadge: '🛡️_K8s_Security_&_Probes',
    color: 'F59E0B',
    logo: 'kubernetes',
    skills: 'Liveness/Readiness Probes, Resource Requests/Limits y control de acceso RBAC'
  },
  'semana-06': {
    title: '⚓ Semana 06: Empaquetado y Despliegues con Helm',
    shortBadge: '⚓_Helm_Charts_&_Releases',
    color: 'EC4899',
    logo: 'helm',
    skills: 'Helm Charts, Go templates, values.yaml, helm lint/test y rollbacks'
  }
};

const BITACORA_DROPDOWN_OPTIONS = {
  'semana-00': 'semana-00 — 🐳 Fundamentos de Docker (De Código a Contenedor)',
  'semana-01': 'semana-01 — 🌱 Arquitectura de Kubernetes y Pods',
  'semana-02': 'semana-02 — 🔄 Deployments, Réplicas y Autorreparación',
  'semana-03': 'semana-03 — 🌐 Redes en K8s: Services y Gateway API',
  'semana-04': 'semana-04 — 💾 Configuración y Datos Persistentes (ConfigMaps, Secrets, PV)',
  'semana-05': 'semana-05 — 🛡️ Salud, Límites y Seguridad (Probes, Quotas, RBAC)',
  'semana-06': 'semana-06 — 🎓 Empaquetado con Helm y Proyecto Final KubeCafé'
};

function buildBitacoraIssueUrl(githubUser = '', weekKey = '') {
  const params = new URLSearchParams({ template: 'bitacora-semanal.yml' });
  const cleanUser = cleanGithubUser(githubUser);
  if (cleanUser) {
    params.set('github_user', cleanUser);
  }
  if (weekKey && BITACORA_DROPDOWN_OPTIONS[weekKey]) {
    params.set('semana', BITACORA_DROPDOWN_OPTIONS[weekKey]);
  }
  return `${REPO_URL}/issues/new?${params.toString()}`;
}

function cleanGithubUser(input, fallbackUser = '') {
  if (!input) return fallbackUser;
  let val = input.trim();
  if (
    !val ||
    val.toLowerCase() === '_no response_' ||
    val.toLowerCase() === 'no response' ||
    val.toLowerCase() === 'tu-usuario'
  ) {
    return fallbackUser;
  }
  val = val.replace(/^https?:\/\/(www\.)?github\.com\//i, '');
  val = val.split(/[/?#]/)[0];
  val = val.replace(/\.png$/i, '');
  val = val.replace(/^@/, '').trim();
  return isValidGithubUsername(val) ? val : fallbackUser;
}

function isValidGithubUsername(username) {
  if (!username || typeof username !== 'string') return false;
  return /^[a-zA-Z0-9](?:[a-zA-Z0-9]|-(?=[a-zA-Z0-9])){0,38}$/.test(username);
}

function stripHtmlTags(str) {
  let prev;
  let curr = str;
  do {
    prev = curr;
    curr = curr.replace(/<[^>]*>?/g, '');
  } while (curr !== prev);
  return curr.replace(/[<>]/g, '');
}

function sanitizeText(str) {
  if (!str || typeof str !== 'string') return '';
  return stripHtmlTags(str)
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
    .replace(/`/g, '&#96;')
    .trim();
}

function sanitizeUrlForMarkdown(rawUrl, allowedHosts = []) {
  if (!rawUrl || typeof rawUrl !== 'string') return '';
  const trimmed = rawUrl.trim();
  if (!trimmed || /\s/.test(trimmed)) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return '';
    }
    if (allowedHosts.length > 0) {
      const host = parsed.hostname.toLowerCase();
      const allowed = allowedHosts.some(h => host === h || host.endsWith(`.${h}`));
      if (!allowed) return '';
    }
    return parsed
      .toString()
      .replace(/[()[\]<>"'\s]/g, ch => {
        if (ch === '(') return '%28';
        if (ch === ')') return '%29';
        return encodeURIComponent(ch);
      });
  } catch {
    return '';
  }
}

function cleanLinkedin(url) {
  if (!url) return '';
  let trimmed = url.trim();
  if (
    !trimmed ||
    trimmed.toLowerCase() === '_no response_' ||
    trimmed.toLowerCase() === 'no response' ||
    trimmed.toLowerCase() === 'n/a' ||
    trimmed.toLowerCase() === 'ninguno' ||
    trimmed.includes('tu-perfil') ||
    trimmed.includes('tu-usuario')
  ) {
    return '';
  }
  if (!/^https?:\/\//i.test(trimmed)) {
    trimmed = trimmed.includes('/') ? `https://${trimmed}` : `https://www.linkedin.com/in/${trimmed}`;
  }
  return sanitizeUrlForMarkdown(trimmed, ['linkedin.com']);
}

function parseExtraSocialLinks(input) {
  if (!input) return [];
  if (Array.isArray(input)) {
    return input
      .map(s => String(s).trim())
      .filter(Boolean)
      .map(s => sanitizeUrlForMarkdown(/^https?:\/\//i.test(s) ? s : `https://${s}`))
      .filter(Boolean);
  }
  const str = String(input).trim();
  if (
    !str ||
    str.toLowerCase() === '_no response_' ||
    str.toLowerCase() === 'no response' ||
    str.toLowerCase() === 'n/a' ||
    str.toLowerCase() === 'ninguna' ||
    str.toLowerCase() === 'ninguno'
  ) {
    return [];
  }
  return str
    .split(/[\r\n,;]+|\s+(?=https?:\/\/)/)
    .map(s => s.trim())
    .filter(s => s && !s.includes('tu-usuario') && !s.includes('tu-portafolio'))
    .map(s => sanitizeUrlForMarkdown(/^https?:\/\//i.test(s) ? s : `https://${s}`))
    .filter(Boolean);
}

function hasUrlHost(rawUrl, domains) {
  try {
    const host = new URL(rawUrl).hostname.toLowerCase();
    return domains.some(d => host === d || host.endsWith(`.${d}`));
  } catch {
    return false;
  }
}

function buildSocialBadge(url) {
  if (hasUrlHost(url, ['x.com', 'twitter.com'])) {
    return `[![X](https://img.shields.io/badge/X-000000?style=flat-square&logo=x&logoColor=white)](${url})`;
  }
  if (hasUrlHost(url, ['instagram.com'])) {
    return `[![Instagram](https://img.shields.io/badge/Instagram-E4405F?style=flat-square&logo=instagram&logoColor=white)](${url})`;
  }
  if (hasUrlHost(url, ['youtube.com', 'youtu.be'])) {
    return `[![YouTube](https://img.shields.io/badge/YouTube-FF0000?style=flat-square&logo=youtube&logoColor=white)](${url})`;
  }
  if (hasUrlHost(url, ['dev.to'])) {
    return `[![Dev.to](https://img.shields.io/badge/dev.to-0A0A0A?style=flat-square&logo=devdotto&logoColor=white)](${url})`;
  }
  if (hasUrlHost(url, ['medium.com'])) {
    return `[![Medium](https://img.shields.io/badge/Medium-12100E?style=flat-square&logo=medium&logoColor=white)](${url})`;
  }
  if (hasUrlHost(url, ['gitlab.com'])) {
    return `[![GitLab](https://img.shields.io/badge/GitLab-FC6D26?style=flat-square&logo=gitlab&logoColor=white)](${url})`;
  }
  if (hasUrlHost(url, ['twitch.tv'])) {
    return `[![Twitch](https://img.shields.io/badge/Twitch-9146FF?style=flat-square&logo=twitch&logoColor=white)](${url})`;
  }
  if (hasUrlHost(url, ['facebook.com'])) {
    return `[![Facebook](https://img.shields.io/badge/Facebook-1877F2?style=flat-square&logo=facebook&logoColor=white)](${url})`;
  }
  if (hasUrlHost(url, ['tiktok.com'])) {
    return `[![TikTok](https://img.shields.io/badge/TikTok-000000?style=flat-square&logo=tiktok&logoColor=white)](${url})`;
  }
  if (hasUrlHost(url, ['bsky.app'])) {
    return `[![Bluesky](https://img.shields.io/badge/Bluesky-0285FF?style=flat-square&logo=bluesky&logoColor=white)](${url})`;
  }
  return `[![Web](https://img.shields.io/badge/Web-4285F4?style=flat-square&logo=google-chrome&logoColor=white)](${url})`;
}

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

/**
 * Reglas de validación de contenido real para cada reto roto del repositorio.
 * Evita que alguien suba un archivo cualquiera o deje el reto sin arreglar.
 */
const CHALLENGE_VALIDATORS = {
  'semana-00': [
    {
      id: '01',
      name: '01-dockerfile-roto',
      validate: files =>
        files.some(f => {
          const code = stripComments(f.content);
          // "daemon off" debe estar en la instrucción que arranca nginx, no en cualquier texto
          // (un LABEL con esas palabras aprobaba un CMD ["nginx"] que sigue apagándose).
          return (
            /FROM\s+nginx/i.test(code) &&
            /^(CMD|ENTRYPOINT|RUN)\b.*daemon\s+off/im.test(code)
          );
        })
    },
    {
      id: '02',
      name: '02-variable-entorno-faltante',
      validate: (files, weekPath) => {
        if (files.some(f => /^ENV\s+APP_SECRET_TOKEN\b/im.test(stripComments(f.content)))) {
          return true;
        }
        // Solución 2 del reto: documentar `docker run -e APP_SECRET_TOKEN=...` en el README propio.
        // El README oficial del reto ya trae esas palabras, así que una copia sin cambios no cuenta.
        if (weekPath && fs.existsSync(weekPath)) {
          const reto02Dir = fs
            .readdirSync(weekPath, { withFileTypes: true })
            .find(d => d.isDirectory() && /^0?2([^0-9]|$)/.test(d.name));
          if (reto02Dir) {
            const readmePath = path.join(weekPath, reto02Dir.name, 'README.md');
            if (fs.existsSync(readmePath)) {
              const md = fs.readFileSync(readmePath, 'utf8');
              const officialPath = path.join(
                ROOT,
                'semana-00-fundamentos-docker/2.reto-roto/02-variable-entorno-faltante/README.md'
              );
              const normalize = s => s.replace(/\s+/g, ' ').trim();
              const isUnchangedCopy =
                fs.existsSync(officialPath) && normalize(md) === normalize(fs.readFileSync(officialPath, 'utf8'));
              return !isUnchangedCopy && /(-e|--env)\s+["']?APP_SECRET_TOKEN=\S+/i.test(md);
            }
          }
        }
        return false;
      }
    },
    {
      id: '03',
      name: '03-contenedor-como-root',
      validate: files =>
        files.some(f => {
          if (!belongsToReto(f, '03', /RETO\s*3/i, true) && !/root/i.test(f.relPath)) return false;
          const code = stripComments(f.content);
          if (!/^FROM\s+python/im.test(code)) return false;
          // Cuenta el ÚLTIMO USER: un "USER root" después de "USER appuser" deja el proceso como root.
          const users = [...code.matchAll(/^USER\s+(\S+)/gim)].map(m => m[1].split(':')[0]);
          if (users.length === 0) return false;
          const last = users[users.length - 1];
          if (/^(root|0)$/i.test(last)) return false;
          if (/^\d+$/.test(last)) return true; // UID numérico distinto de 0
          if (/^(nobody|guest)$/i.test(last)) return true; // usuarios sin privilegios que ya trae Alpine
          // Un usuario con nombre debe crearse en la imagen; si no, el contenedor no arranca
          // ("unable to find user").
          return new RegExp(`\\b(adduser|useradd)\\b[^\\n]*\\b${last}\\b`, 'i').test(code);
        })
    },
    {
      id: '04',
      name: '04-dockerignore-y-archivos-secretos',
      validate: files => {
        const hasDockerignore = files.some(f => {
          if (!path.basename(f.relPath).toLowerCase().includes('dockerignore')) return false;
          const lines = f.content
            .split(/\r?\n/)
            .map(l => l.trim())
            .filter(l => l && !l.startsWith('#'));
          const excludesEnv = lines.some(l => l === '*' || /^(\*\*\/)?\.env(\*|$)/.test(l));
          // "!.env" vuelve a incluir el secreto en el contexto de build.
          const reincludesEnv = lines.some(l => /^!.*\.env/.test(l));
          return excludesEnv && !reincludesEnv;
        });
        const hasFixedDockerfile = files.some(f => {
          if (!belongsToReto(f, '04', /RETO\s*4|leak/i, true)) return false;
          const code = stripComments(f.content);
          return /COPY\s+(--chown=\S+\s+)?app\.py/i.test(code) && !/COPY\s+\.\s+\./i.test(code);
        });
        return hasDockerignore || hasFixedDockerfile;
      }
    },
    {
      id: '05',
      name: '05-puerto-y-host-desalineado',
      validate: files =>
        files.some(f => {
          // Solo archivos del reto 05: el app.py de los retos 02, 03 y 04 ya escucha en
          // 0.0.0.0:8080 y aprobaba este reto sin tocarlo.
          if (!belongsToReto(f, '05', /RETO\s*5/i, true)) return false;
          const code = stripComments(f.content);
          const hostLine = code.match(/^\s*HOST\s*=\s*(.+)$/m);
          const hostOk = hostLine
            ? /0\.0\.0\.0|["']{2}/.test(hostLine[1])
            : /HTTPServer\(\(\s*["'](0\.0\.0\.0)?["']/.test(code);
          const portOk = /^\s*PORT\s*=.*\b8080\b/m.test(code) || /HTTPServer\(\([^)]*\b8080\b/.test(code);
          return hostOk && portOk;
        })
    }
  ],
  'semana-01': [
    {
      id: '01',
      name: '01-pod-con-errores',
      validate: files =>
        files.some(f => {
          const code = stripComments(f.content);
          const isReto01 = /name:\s*reto-01-imagen/.test(code) || belongsToReto(f, '01');
          // Tag que existe en Docker Hub: `1\.\d+` aceptaba nginx:1.999 (ImagePullBackOff).
          const standardNginx = isKnownNginxImage(firstImage(code)) && /containerPort:\s*80\b/.test(code);
          const unprivilegedNginx =
            /image:\s*nginxinc\/nginx-unprivileged\b/.test(code) && /containerPort:\s*8080\b/.test(code);
          return (
            isReto01 &&
            /kind:\s*Pod/.test(code) &&
            !code.includes('version-fantasma-999') &&
            !code.includes('80809') &&
            (standardNginx || unprivilegedNginx)
          );
        })
    },
    {
      id: '02',
      name: '02-pod-crashloop',
      validate: files =>
        files.some(f => {
          const code = stripComments(f.content);
          const isReto02 = /name:\s*reto-02-crash/.test(code) || belongsToReto(f, '02');
          return (
            isReto02 &&
            /kind:\s*Pod/.test(code) &&
            /\becho\b/.test(code) &&
            !code.includes('echho')
          );
        })
    },
    {
      id: '03',
      name: '03-pod-pendiente-infinito',
      validate: files =>
        files.some(f => {
          const code = stripComments(f.content);
          const isReto03 = /name:\s*reto-03-exigente/.test(code) || belongsToReto(f, '03');
          // Se comparan cantidades, no textos: "499Gi" o `cpu: 64` sin comillas seguían Pending.
          // Tope razonable para un nodo de laboratorio (Kind, Codespaces, iximiuz): 2Gi y 2 CPU.
          const mem = code.match(/requests:[\s\S]*?memory:\s*["']?([\d.]+[KMGTi]*)/);
          const cpu = code.match(/requests:[\s\S]*?cpu:\s*["']?([\d.]+m?)/);
          const memMi = mem ? toMiB(mem[1]) : NaN;
          const cores = cpu ? toCores(cpu[1]) : 0;
          return (
            isReto03 &&
            /kind:\s*Pod/.test(code) &&
            memMi > 0 &&
            memMi <= 2048 &&
            cores <= 2
          );
        })
    },
    {
      id: '04',
      name: '04-pod-yaml-molesto',
      validate: files =>
        files.some(f => {
          const code = stripComments(f.content);
          const isReto04 = /name:\s*reto-04-sintaxis/.test(code) || belongsToReto(f, '04');
          return (
            isReto04 &&
            /apiVersion:\s*v1\b/.test(code) &&
            !code.includes('apiVersion: v2') &&
            /image:\s*nginx/.test(code) &&
            !code.includes('imaeg:') &&
            /containerPort:\s*80\b/.test(code)
          );
        })
    }
  ],
  'semana-02': [
    {
      id: '01',
      name: '01-deployment-selector-roto',
      validate: files =>
        files.some(f => {
          const code = stripComments(f.content);
          const isReto01 = /reto-?01|kubecafe-pedidos-api/.test(code) || belongsToReto(f, '01');
          if (!isReto01 || !/kind:\s*Deployment/.test(code)) return false;
          const decomp = decomment(f.content);
          const selBlock = (decomp.match(/selector:([\s\S]*?)template:/) || [])[1] || '';
          const tplBlock = (decomp.match(/template:([\s\S]*?)\bspec:/) || [])[1] || '';
          const selApp = (selBlock.match(/\bapp:\s*([A-Za-z0-9._-]+)/) || [])[1];
          const tplApp = (tplBlock.match(/\bapp:\s*([A-Za-z0-9._-]+)/) || [])[1];
          return Boolean(selApp && tplApp && selApp === tplApp && selApp !== 'etiqueta-equivocada-web');
        })
    },
    {
      id: '02',
      name: '02-deployment-imagen-caida-rollback',
      validate: files =>
        files.some(f => {
          const code = stripComments(f.content);
          const isReto02 = /reto-?02|kubecafe-checkout-v2/.test(code) || belongsToReto(f, '02');
          return (
            isReto02 &&
            /kind:\s*Deployment/.test(code) &&
            !code.includes('version-fantasma-prod-999') &&
            // Tag que existe: cambiar un dígito (version-fantasma-prod-998) seguía en ImagePullBackOff.
            isKnownNginxImage(firstImage(code))
          );
        })
    },
    {
      id: '03',
      name: '03-deployment-estrategia-invalida',
      validate: files =>
        files.some(f => {
          const code = stripComments(f.content);
          const isReto03 = /reto-?03|kubecafe-notificaciones/.test(code) || belongsToReto(f, '03');
          return (
            isReto03 &&
            /kind:\s*Deployment/.test(code) &&
            !code.includes('Rollingupdates') &&
            /type:\s*RollingUpdate(?:\s|$)/.test(code) &&
            /rollingUpdate:/.test(code)
          );
        })
    },
    {
      id: '04',
      name: '04-deployment-yaml-identacion',
      validate: files =>
        files.some(f => {
          const code = stripComments(f.content);
          const isReto04 = /reto-?04|kubecafe-fidelizacion/.test(code) || belongsToReto(f, '04');
          return (
            isReto04 &&
            /kind:\s*Deployment/.test(code) &&
            !/apiVersion:\s*v1\b/.test(code) &&
            /apiVersion:\s*apps\/v1/.test(code) &&
            /replicas:\s*2\b/.test(code) &&
            hasDeploymentStructure(f.content)
          );
        })
    }
  ],
  'semana-03': [
    {
      id: '01',
      name: '01-service-selector-roto',
      validate: files =>
        files.some(f => {
          const code = stripComments(f.content);
          const isReto01 = /reto-?01|barra-svc|kubecafe-barra/.test(code) || belongsToReto(f, '01');
          return (
            isReto01 &&
            /kind:\s*Service/.test(code) &&
            !code.includes('barra-equivocada') &&
            serviceSelectorMatchesWorkload(decomment(f.content))
          );
        })
    },
    {
      id: '02',
      name: '02-service-targetport-incorrecto',
      validate: files =>
        files.some(f => {
          const code = stripComments(f.content);
          const isReto02 = /reto-?02|caja-svc|kubecafe-caja/.test(code) || belongsToReto(f, '02');
          return (
            isReto02 &&
            /kind:\s*Service/.test(code) &&
            !/targetPort:\s*9090\b/.test(code) &&
            targetPortMatchesContainer(decomment(f.content))
          );
        })
    },
    {
      id: '03',
      name: '03-nodeport-fuera-de-rango',
      validate: files =>
        files.some(f => {
          const code = stripComments(f.content);
          const isReto03 = /reto-?03|vitrina-svc/.test(code) || belongsToReto(f, '03');
          const match = code.match(/nodePort:\s*(\d+)/);
          const port = match ? parseInt(match[1], 10) : 0;
          return (
            isReto03 &&
            /kind:\s*Service/.test(code) &&
            /type:\s*NodePort/.test(code) &&
            port >= 30000 &&
            port <= 32767
          );
        })
    },
    {
      id: '04',
      name: '04-httproute-parentref-roto',
      validate: files =>
        files.some(f => {
          const code = stripComments(f.content);
          const isReto04 = /reto-?04|kubecafe-api-route/.test(code) || belongsToReto(f, '04');
          return (
            isReto04 &&
            /kind:\s*HTTPRoute/.test(code) &&
            !code.includes('gateway-fantasma') &&
            // El parentRef debe ser EXACTAMENTE kubecafe-gateway. El regex abierto
            // /kubecafe-gateway/ aprobaba kubecafe-gateway-otro-inexistente, cuyo
            // HTTPRoute queda con status.parents vacío (Gateway inexistente).
            /name:\s*kubecafe-gateway\s*$/m.test(code) &&
            /backendRefs:[\s\S]*?-\s*name:\s*cocina-svc\b/.test(decomment(f.content)) &&
            /port:\s*80\b/.test(code)
          );
        })
    }
  ],
  'semana-04': [
    {
      id: '01',
      name: '01-configmap-clave-inexistente',
      validate: files =>
        files.some(f => {
          const code = stripComments(f.content);
          const isReto01 = /reto-?01|barista-reto-01|menu-precios-cfg/.test(code) || belongsToReto(f, '01');
          return (
            isReto01 &&
            /kind:\s*ConfigMap/.test(code) &&
            !code.includes('PRECIO_ESPRESSO') &&
            /key:\s*(PRECIO_TINTO|MONEDA)\b/.test(code) &&
            envRefResolves(decomment(f.content), 'configMapKeyRef', 'ConfigMap')
          );
        })
    },
    {
      id: '02',
      name: '02-secret-base64-roto',
      validate: files =>
        files.some(f => {
          const code = stripComments(f.content);
          const isReto02 = /reto-?02|caja-reto-02|credenciales-kubecafe/.test(code) || belongsToReto(f, '02');
          return (
            isReto02 &&
            /kind:\s*Secret/.test(code) &&
            !code.includes('secreto-inexistente') &&
            !code.includes('TOKEN_SECRETO') &&
            /name:\s*credenciales-kubecafe\b/.test(code) &&
            /key:\s*API_TOKEN\b/.test(code) &&
            envRefResolves(decomment(f.content), 'secretKeyRef', 'Secret') &&
            secretBase64Valid(decomment(f.content))
          );
        })
    },
    {
      id: '03',
      name: '03-pvc-pendiente-storageclass',
      validate: files =>
        files.some(f => {
          const code = stripComments(f.content);
          const isReto03 = /reto-?03|bodega-reto-03/.test(code) || belongsToReto(f, '03');
          return (
            isReto03 &&
            /kind:\s*PersistentVolumeClaim/.test(code) &&
            !code.includes('ssd-ultra-inexistente') &&
            !code.includes('50Gi') &&
            /storageClassName:\s*manual\b/.test(code) &&
            pvcFitsPv(decomment(f.content))
          );
        })
    },
    {
      id: '04',
      name: '04-volumen-mountpath-roto',
      validate: files =>
        files.some(f => {
          const code = stripComments(f.content);
          const isReto04 = /reto-?04|pod-volumen-reto-04/.test(code) || belongsToReto(f, '04');
          if (!isReto04 || !/kind:\s*Pod/.test(code)) return false;
          const vmMatch = code.match(/volumeMounts:([\s\S]*?)volumes:/);
          const volMatch = code.match(/volumes:([\s\S]*)/);
          if (!vmMatch || !volMatch) return false;
          const vmNames = [...vmMatch[1].matchAll(/name:\s*([a-z0-9-]+)/gi)].map(m => m[1]);
          const volNames = [...volMatch[1].matchAll(/name:\s*([a-z0-9-]+)/gi)].map(m => m[1]);
          return vmNames.length > 0 && vmNames.every(n => volNames.includes(n));
        })
    },
    {
      id: '05',
      name: '05-configmap-volumen-roto',
      validate: files =>
        files.some(f => {
          const code = stripComments(f.content);
          const isReto05 = /reto-?05|web-reto-05|menu-html-reto-05/.test(code) || belongsToReto(f, '05');
          return (
            isReto05 &&
            /kind:\s*ConfigMap/.test(code) &&
            ((/pagina\.html:/.test(code) && /key:\s*pagina\.html\b/.test(code)) ||
              (/menu\.html:/.test(code) && /key:\s*menu\.html\b/.test(code))) &&
            // El volumen debe montar un ConfigMap que exista en el archivo con esa clave;
            // si apunta a un ConfigMap inexistente el Pod se queda en ContainerCreating.
            configMapVolumeResolves(decomment(f.content))
          );
        })
    }
  ],
  'semana-05': [
    {
      id: '01',
      name: '01-liveness-probe-ruta-rota',
      validate: files =>
        files.some(f => {
          const code = stripComments(f.content);
          const isReto01 = /reto-?01-probe/.test(code) || belongsToReto(f, '01');
          return (
            isReto01 &&
            /kind:\s*Pod/.test(code) &&
            !code.includes('ruta-inexistente-999') &&
            livenessHitsNginx(code)
          );
        })
    },
    {
      id: '02',
      name: '02-pod-oomkilled-limite-bajo',
      validate: files =>
        files.some(f => {
          const code = stripComments(f.content);
          const isReto02 = /reto-?02-oom/.test(code) || belongsToReto(f, '02');
          // Acepta todas las unidades de Kubernetes (64M, 65536Ki, 0.5Gi), no solo Mi y Gi.
          // 32Mi deja margen: en Kind el proceso del reto ya es estable desde 28Mi.
          const limMatch = code.match(/limits:[\s\S]*?memory:\s*["']?([\d.]+[KMGTi]*)/i);
          if (!isReto02 || !/kind:\s*Pod/.test(code) || !limMatch) return false;
          return toMiB(limMatch[1]) >= 32;
        })
    },
    {
      id: '03',
      name: '03-security-context-root-bloqueado',
      validate: files =>
        files.some(f => {
          const code = stripComments(f.content);
          const isReto03 = /reto-?03-nonroot/.test(code) || belongsToReto(f, '03');
          const hasUnprivileged =
            /nginxinc\/nginx-unprivileged/i.test(code) && /containerPort:\s*8080\b/.test(code);
          // Un runAsUser distinto de 0 con la imagen nginx normal entra en CrashLoopBackOff
          // (mkdir /var/cache/nginx: Permission denied); con esa imagen hace falta nginx-unprivileged.
          const plainNginx = /^(?:docker\.io\/)?(?:library\/)?nginx:/.test(firstImage(code));
          const hasNonZeroUser = /runAsUser:\s*[1-9]\d*/.test(code) && !plainNginx;
          return isReto03 && /runAsNonRoot:\s*true/.test(code) && (hasUnprivileged || hasNonZeroUser);
        })
    },
    {
      id: '04',
      name: '04-rbac-permisos-insuficientes',
      validate: files =>
        files.some(f => {
          const code = stripComments(f.content);
          const isReto04 = /auditor-reto-04|auditor-pods-role/.test(code) || belongsToReto(f, '04');
          return (
            isReto04 &&
            /kind:\s*Role\b/.test(code) &&
            /resources:\s*\[[^\]]*pods/i.test(code) &&
            /verbs:\s*\[[^\]]*get/i.test(code) &&
            /verbs:\s*\[[^\]]*list/i.test(code)
          );
        })
    }
  ],
  'semana-06': [
    {
      id: '01',
      name: '01-chart-metadata-roto',
      validate: files =>
        files.some(f => {
          const code = stripComments(f.content);
          // Solo la carpeta del reto 01: los Chart.yaml válidos de los otros retos daban el crédito.
          const isChart = (/chart\.ya?ml$/i.test(f.relPath) && belongsToReto(f, '01')) || /reto-01-chart/.test(code);
          const versionLine = (code.match(/^version:\s*(.+)$/m) || [])[1] || '';
          const validSemver = /^"?(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:[-+][0-9A-Za-z.-]+)?"?\s*$/.test(versionLine.trim());
          return (
            isChart &&
            /apiVersion:\s*v2\b/.test(code) &&
            validSemver
          );
        })
    },
    {
      id: '02',
      name: '02-template-values-roto',
      validate: files =>
        files.some(f => {
          const code = stripComments(f.content);
          const isTpl = (/deployment\.ya?ml$/i.test(f.relPath) && belongsToReto(f, '02')) || /reto-02/.test(code);
          return (
            isTpl &&
            /image:\s*["']?[^"'\n]*\.Values\.image\.tag/.test(code) &&
            !/\.Values\.imagen\.tag/.test(code) &&
            !/\.Values\.foo\.tag/.test(code)
          );
        })
    },
    {
      id: '03',
      name: '03-template-indentacion-nindent',
      validate: files =>
        files.some(f => {
          const code = stripComments(f.content);
          const isTpl = (/deployment\.ya?ml$/i.test(f.relPath) && belongsToReto(f, '03')) || /reto-03/.test(code);
          return isTpl && /toYaml\s+\.Values\.resources\s*\|\s*nindent\s+12\b/.test(code);
        })
    },
    {
      id: '04',
      name: '04-service-port-mismatch',
      validate: files => {
        const reto04Files = files.filter(f => belongsToReto(f, '04'));
        const svcFile = reto04Files.find(f => /kind:\s*Service/.test(stripComments(f.content)));
        if (!svcFile) return false;
        const svcDecomp = decomment(svcFile.content);
        const fixedSvc = /selector:\s*\n\s*app:\s*reto-04-web\b/.test(svcDecomp);
        if (!fixedSvc) return false;

        const firstTarget = (svcDecomp.match(/targetPort:\s*["']?(\{\{[^}]+\}\}|[^\s"'\n]+)/) || [])[1] || '';
        const valuesFile = reto04Files.find(f => /values\.ya?ml$/i.test(f.relPath));
        const valTarget = valuesFile
          ? (decomment(valuesFile.content).match(/targetPort:\s*["']?([^\s"'\n]+)/) || [])[1] || ''
          : '';
        const resolvedTarget = firstTarget.includes('.Values.') ? valTarget : firstTarget;
        if (!resolvedTarget) return false;
        if (resolvedTarget === '80') return true;

        const depFile = reto04Files.find(f => /deployment\.ya?ml$/i.test(f.relPath));
        if (!depFile) return false;
        const depCode = stripComments(depFile.content);
        return new RegExp(`name:\\s*${escapeRegExp(resolvedTarget)}\\b`).test(
          (depCode.match(/ports:[\s\S]*/) || [''])[0]
        );
      }
    },
    {
      id: '05',
      name: '05-helm-hook-test-roto',
      validate: files =>
        files.some(f => {
          if (!belongsToReto(f, '05')) return false;
          const code = stripComments(f.content);
          return (
            /helm\.sh\/hook["']?:\s*test/.test(code) &&
            !code.includes('9999') &&
            /reto-05-svc\b/.test(code) &&
            (/\.Values\.service\.port/.test(code) || /:80\b/.test(code))
          );
        })
    },
    {
      id: '06',
      name: '06-helm-cli-upgrade-rollback',
      validate: files => {
        const fixedValues = files.some(f => {
          if (!belongsToReto(f, '06')) return false;
          const code = stripComments(f.content);
          return (
            /values-prod\.ya?ml$/i.test(f.relPath) &&
            KNOWN_NGINX_TAG.test((code.match(/tag:\s*["']?([^"'\s]+)/) || [])[1] || '') &&
            !code.includes('version-fantasma-999')
          );
        });
        const hasCliCommands = files.some(f => {
          if (!belongsToReto(f, '06')) return false;
          const code = f.content;
          return (
            /helm\s+install\b/.test(code) &&
            /helm\s+upgrade\b/.test(code) &&
            /helm\s+history\b/.test(code) &&
            /helm\s+rollback\b/.test(code)
          );
        });
        return fixedValues && hasCliCommands;
      }
    }
  ]
};

/**
 * Descubre automáticamente las semanas en el repositorio y combina con los validadores de contenido.
 */
function discoverOfficialChallenges() {
  const weeks = {};
  const entries = fs.readdirSync(ROOT, { withFileTypes: true });
  for (const dir of entries) {
    if (!dir.isDirectory()) continue;
    const match = dir.name.match(/^(semana-\d+)/i);
    if (!match) continue;
    const weekKey = match[1].toLowerCase();
    if (CHALLENGE_VALIDATORS[weekKey]) {
      weeks[weekKey] = CHALLENGE_VALIDATORS[weekKey].map(c => c.id);
      continue;
    }
    const retoDir = path.join(ROOT, dir.name, '2.reto-roto');
    if (!fs.existsSync(retoDir)) continue;
    const items = fs.readdirSync(retoDir);
    const challengeNums = [];
    for (const item of items) {
      const m = item.match(/^(\d{2})-/);
      if (m && !challengeNums.includes(m[1])) {
        challengeNums.push(m[1]);
      }
    }
    challengeNums.sort();
    if (challengeNums.length > 0) {
      weeks[weekKey] = challengeNums;
    }
  }
  return weeks;
}

function listFilesRecursive(dirPath) {
  if (!fs.existsSync(dirPath)) return [];
  let results = [];
  const list = fs.readdirSync(dirPath, { withFileTypes: true });
  for (const entry of list) {
    if (entry.name === '.git' || entry.name === '.DS_Store') continue;
    const fullPath = path.join(dirPath, entry.name);
    if (entry.isDirectory()) {
      results = results.concat(listFilesRecursive(fullPath));
    } else {
      const lower = entry.name.toLowerCase();
      if (lower !== 'readme.md' && lower !== 'bitacora.md') {
        results.push(fullPath);
      }
    }
  }
  return results;
}

/**
 * Evalúa los ejercicios resueltos y las bitácoras de un estudiante en aportes-comunidad/soluciones-retos/<usuario>/
 */
function evaluateUserProgress(githubUser, officialChallenges, {
  solutionsDir = SOLUCIONES_DIR,
  validatorsByWeek = CHALLENGE_VALIDATORS,
  bonusRegistry
} = {}) {
  let communityBonus = [];
  const cleanUser = cleanGithubUser(githubUser);
  let points = 10; // 10 XP base por registrarse
  let completedWeeksCount = 0;
  let totalSolvedChallenges = 0;
  let totalBitacoras = 0;
  const weekSummaries = [];
  const detailedReport = [];

  let userSolDir = null;
  let userFolderName = null;
  if (fs.existsSync(solutionsDir)) {
    const dirs = fs.readdirSync(solutionsDir, { withFileTypes: true });
    const found = dirs.find(d => d.isDirectory() && d.name.toLowerCase() === cleanUser.toLowerCase());
    if (found) {
      userSolDir = path.join(solutionsDir, found.name);
      userFolderName = found.name;
    }
  }

  for (const [weekKey, expectedNums] of Object.entries(officialChallenges)) {
    const totalExpected = expectedNums.length;
    let solvedCount = 0;
    let hasBitacora = false;
    let weekDirName = weekKey;
    const missingNums = [];
    const solvedNums = [];

    if (userSolDir) {
      const weekDirs = fs
        .readdirSync(userSolDir, { withFileTypes: true })
        .filter(d => d.isDirectory() && d.name.toLowerCase().startsWith(weekKey));
      if (weekDirs.length > 0) {
        const validators = validatorsByWeek[weekKey];
        let bestCandidate = null;
        for (const wd of weekDirs) {
          const wPath = path.join(userSolDir, wd.name);
          const bFile = path.join(wPath, 'bitacora.md');
          const candHasBitacora =
            fs.existsSync(bFile) && fs.readFileSync(bFile, 'utf8').trim().length > 40;
          const fPaths = listFilesRecursive(wPath);
          const wFiles = fPaths.map(fp => ({
            relPath: path.relative(wPath, fp),
            content: fs.readFileSync(fp, 'utf8')
          }));
          const candSolved = [];
          const candMissing = [];
          if (validators) {
            for (const v of validators) {
              if (v.validate(wFiles, wPath)) {
                candSolved.push(v.id);
              } else {
                candMissing.push(`${v.id} (${v.name})`);
              }
            }
          } else {
            for (const num of expectedNums) {
              const numInt = parseInt(num, 10);
              const regex = new RegExp(`(^|[^0-9])(0?${numInt})([^0-9]|$)`);
              if (wFiles.some(f => regex.test(f.relPath) && stripComments(f.content).length > 10)) {
                candSolved.push(num);
              } else {
                candMissing.push(num);
              }
            }
          }
          if (
            !bestCandidate ||
            candSolved.length > bestCandidate.solvedNums.length ||
            (candSolved.length === bestCandidate.solvedNums.length &&
              candHasBitacora &&
              !bestCandidate.hasBitacora)
          ) {
            bestCandidate = {
              weekDirName: wd.name,
              hasBitacora: candHasBitacora,
              solvedNums: candSolved,
              missingNums: candMissing
            };
          }
        }
        weekDirName = bestCandidate.weekDirName;
        hasBitacora = bestCandidate.hasBitacora;
        if (hasBitacora) totalBitacoras += 1;
        solvedNums.push(...bestCandidate.solvedNums);
        missingNums.push(...bestCandidate.missingNums);
        solvedCount = solvedNums.length;
      } else {
        missingNums.push(...expectedNums);
      }
    } else {
      missingNums.push(...expectedNums);
    }

    const isComplete = solvedCount === totalExpected && totalExpected > 0;
    const shortLabel = weekKey.replace('semana-', 'Sem ');
    const bitacoraTag = hasBitacora ? ' 📔' : '';

    if (hasBitacora) {
      points += 10; // +10 XP bonus por documentar bitácora semanal
    }

    if (solvedCount > 0) {
      points += solvedCount * 10; // +10 XP por cada reto roto validado
      totalSolvedChallenges += solvedCount;
      if (isComplete) {
        completedWeeksCount += 1;
        weekSummaries.push(`✅ ${shortLabel}: ${solvedCount}/${totalExpected}${bitacoraTag}`);
      } else {
        weekSummaries.push(`⏳ ${shortLabel}: ${solvedCount}/${totalExpected}${bitacoraTag}`);
      }
    } else if (hasBitacora) {
      weekSummaries.push(`📔 ${shortLabel}: Bitácora (+10 XP)`);
    }

    detailedReport.push({
      weekKey,
      weekDirName,
      solvedCount,
      totalExpected,
      isComplete,
      hasBitacora,
      solvedNums,
      missingNums
    });
  }

  // También revisar si hay bitácoras en semanas futuras (ej. semana-03..06) que aún no tengan validadores activos
  if (userSolDir) {
    const weekDirs = fs.readdirSync(userSolDir, { withFileTypes: true });
    for (const d of weekDirs) {
      if (!d.isDirectory()) continue;
      const m = d.name.match(/^(semana-\d+)/i);
      if (!m) continue;
      const wk = m[1].toLowerCase();
      if (officialChallenges[wk]) continue;
      const bFile = path.join(userSolDir, d.name, 'bitacora.md');
      if (fs.existsSync(bFile) && fs.readFileSync(bFile, 'utf8').trim().length > 40) {
        totalBitacoras += 1;
        points += 10; // +10 XP bonus por documentar bitácora semanal
        const shortLabel = wk.replace('semana-', 'Sem ');
        weekSummaries.push(`📔 ${shortLabel}: Bitácora (+10 XP)`);
        detailedReport.push({
          weekKey: wk,
          weekDirName: d.name,
          solvedCount: 0,
          totalExpected: 4,
          isComplete: false,
          hasBitacora: true,
          solvedNums: [],
          missingNums: []
        });
      }
    }
  }

  let hasProyectoFinal = false;
  let evidenciasProduccion = [];
  if (userSolDir) {
    const pfDir = path.join(userSolDir, 'proyecto-final');
    if (fs.existsSync(pfDir)) {
      const validator = path.join(ROOT, 'proyecto-final/scripts/verificar-proyecto-final.sh');
      const check = require('child_process').spawnSync('bash', [
        validator, '--resultado-json', userFolderName, pfDir
      ], { encoding: 'utf8', timeout: 60000 });
      if (check.error) throw check.error;
      if (check.status === 0) {
        const report = JSON.parse(check.stdout);
        hasProyectoFinal = true;
        evidenciasProduccion = report.evidenciasProduccion || [];
        totalBitacoras += 1;
        points += 250;
        weekSummaries.push('🎓 Proyecto Final (+200 XP)', '📔 Bitácora Proyecto Final (+50 XP)');
        if (report.bonusProduccion) {
          points += 100;
          weekSummaries.push('🚀 Bonus Producción (+100 XP)');
        }
      } else if (check.status === 2) {
        throw new Error('Faltan dependencias para evaluar el proyecto final. Revisa proyecto-final/README.md.');
      }
    }

    communityBonus = require('./bonus-comunidad').puntuar(userSolDir, cleanUser, bonusRegistry);
    for (const { nombre, estado, xp } of communityBonus) {
      points += xp;
      weekSummaries.push(xp ? `${nombre} (+${xp} XP)` : `${nombre} (${estado})`);
    }
  }

  let rango = '⛵ Marinero';
  if (completedWeeksCount >= 7 && points >= 1000) {
    rango = '🏆 Almirante K8s';
  } else if (completedWeeksCount >= 7) {
    rango = '⚓ Capitán K8s';
  } else if (completedWeeksCount >= 2) {
    rango = '🧭 Timonel K8s';
  }

  const summaryText =
    weekSummaries.length > 0
      ? `**${points} XP** (${weekSummaries.join(' • ')})`
      : `**${points} XP** (Registro inicial)`;

  return {
    points,
    completedWeeksCount,
    totalSolvedChallenges,
    totalBitacoras,
    hasProyectoFinal,
    evidenciasProduccion,
    communityBonus,
    rango,
    summaryText,
    detailedReport,
    hasPortfolioDir: Boolean(userSolDir),
    userFolderName: userFolderName || cleanUser
  };
}

/**
 * Construye enlaces y textos pre-armados para compartir en LinkedIn, Instagram, YouTube, WhatsApp y Telegram.
 */
function buildShareLinks(user, nombre, rango, points, hasPortfolioDir = false, folderName = '') {
  const cleanUser = cleanGithubUser(user);
  const targetFolder = folderName || cleanUser;
  const portfolioUrl = hasPortfolioDir
    ? `${REPO_URL}/tree/main/aportes-comunidad/soluciones-retos/${targetFolder}`
    : `${REPO_URL}/blob/main/ASISTENTES.md`;

  const rankBadgeUrl = rango.includes('Almirante')
    ? `https://img.shields.io/badge/KubeCafe_CNCF-Almirante_K8s_${points}_XP-6b21a8?style=for-the-badge&logo=kubernetes&logoColor=white`
    : rango.includes('Capitán')
      ? `https://img.shields.io/badge/KubeCafe_CNCF-Capitan_K8s_${points}_XP-f59e0b?style=for-the-badge&logo=kubernetes&logoColor=white`
      : rango.includes('Timonel')
        ? `https://img.shields.io/badge/KubeCafe_CNCF-Timonel_K8s_${points}_XP-7c3aed?style=for-the-badge&logo=kubernetes&logoColor=white`
        : `https://img.shields.io/badge/KubeCafe_CNCF-Tripulante_K8s_${points}_XP-0284c7?style=for-the-badge&logo=kubernetes&logoColor=white`;

  // U+2800 (Braille blank): Carácter invisible que obliga al editor de LinkedIn a respetar saltos y párrafos sin unirlos
  const B = '⠀';

  const shareMessage = [
    `☸️ ¡Sigo construyendo mi Portafolio Práctico de Docker y Kubernetes en el workshop "De Cero a Capitán en Kubernetes" con la comunidad Cloud Native Medellín (CNCF)! 🏔️☕`,
    B,
    `🎖️ Rango actual: ${rango} (${points} XP)`,
    B,
    `📂 Mi Portafolio de Laboratorios y Bitácora verificada:`,
    `${portfolioUrl}`,
    B,
    `Agradecimientos a @Cloud Native Colombia (Armenia, Bogota, Cali, Medellin) por este espacio de formación abierta:`,
    B,
    `🏢 LinkedIn: https://www.linkedin.com/company/cloud-native-colombia/`,
    B,
    `📸 Instagram: https://www.instagram.com/colombiacloudnative/`,
    B,
    `▶️ YouTube: https://www.youtube.com/@CloudNativeColombia`,
    B,
    `🔗 Capítulo oficial CNCF: https://ocgroups.dev/cncf/group/2majk4r`,
    B,
    `#Kubernetes #Docker #CloudNative #DevOps #KubeCafe #CNCFMedellin #OpenSource`
  ].join('\n');

  const linkedinShareUrl = 'https://www.linkedin.com/feed/?shareActive=true';
  const whatsappShareUrl = `https://api.whatsapp.com/send?text=${encodeURIComponent(shareMessage)}`;
  const telegramShareUrl = `https://t.me/share/url?url=${encodeURIComponent(portfolioUrl)}&text=${encodeURIComponent(
    `☸️ Mi Portafolio Práctico de Docker y Kubernetes en Cloud Native Medellín (${rango} • ${points} XP) 🏔️☕`
  )}`;

  const instagramShareUrl = 'https://www.instagram.com/colombiacloudnative/';
  const youtubeShareUrl = 'https://www.youtube.com/@CloudNativeColombia';
  const linkedinCompanyUrl = 'https://www.linkedin.com/company/cloud-native-colombia/';

  const badgesBar = [
    `[![Publicar en LinkedIn](https://img.shields.io/badge/Publicar_en-LinkedIn-0A66C2?style=for-the-badge)](${linkedinShareUrl})`,
    `[![Instagram @colombiacloudnative](https://img.shields.io/badge/Instagram-@colombiacloudnative-E4405F?style=for-the-badge&logo=instagram&logoColor=white)](${instagramShareUrl})`,
    `[![YouTube @CloudNativeColombia](https://img.shields.io/badge/YouTube-@CloudNativeColombia-FF0000?style=for-the-badge&logo=youtube&logoColor=white)](${youtubeShareUrl})`,
    `[![LinkedIn Comunidad](https://img.shields.io/badge/LinkedIn-Cloud_Native_Colombia-0A66C2?style=for-the-badge)](${linkedinCompanyUrl})`,
    `[![Compartir en WhatsApp](https://img.shields.io/badge/Compartir_en-WhatsApp-25D366?style=for-the-badge&logo=whatsapp&logoColor=white)](${whatsappShareUrl})`,
    `[![Compartir en Telegram](https://img.shields.io/badge/Compartir_en-Telegram-26A5E4?style=for-the-badge&logo=telegram&logoColor=white)](${telegramShareUrl})`
  ].join(' ');

  const githubProfileSnippet = `[![Portafolio Kubernetes KubeCafé](${rankBadgeUrl})](${portfolioUrl})`;

  return {
    portfolioUrl,
    rankBadgeUrl,
    shareMessage,
    linkedinShareUrl,
    instagramShareUrl,
    youtubeShareUrl,
    linkedinCompanyUrl,
    whatsappShareUrl,
    telegramShareUrl,
    badgesBar,
    githubProfileSnippet
  };
}

// La participación se acredita con los 32 retos semanales, independientemente de los XP.
function cumpleRetosCertificado(progreso) {
  return progreso.hasPortfolioDir && progreso.totalSolvedChallenges === 32 &&
    Object.keys(WEEK_METADATA).every(week => progreso.detailedReport.some(r =>
      r.weekKey === week && r.isComplete && r.solvedCount === CHALLENGE_VALIDATORS[week].length
    ));
}

function botonCertificado(user, progreso, dir = path.join(ROOT, 'certificados')) {
  if (!cumpleRetosCertificado(progreso) || !fs.existsSync(dir)) return '';
  for (const id of fs.readdirSync(dir)) {
    if (!/^KCF-[A-F0-9]{32}$/.test(id)) continue;
    const archivo = path.join(dir, id, 'registro.json');
    if (!fs.existsSync(archivo)) continue;
    const registro = JSON.parse(fs.readFileSync(archivo, 'utf8'));
    if (registro.id !== id || registro.usuario !== user.toLowerCase() ||
      registro.estado !== 'vigente' || registro.publicarBoton !== true ||
      !fs.existsSync(path.join(dir, id, 'certificado.pdf'))) continue;
    const url = `https://edwinbermudez91.github.io/Fundamentos-Kubernetes/certificados/${id}/`;
    const pdf = /^kcf-certificados-[0-9]+$/.test(registro.release)
      ? `${REPO_URL}/releases/download/${registro.release}/${id}.pdf`
      : `${url}certificado.pdf`;
    const fecha = /^([0-9]{4})-([0-9]{2})-/.exec(registro.fecha || '');
    const campos = new URLSearchParams({
      startTask: 'CERTIFICATION_NAME', name: 'Fundamentos de Docker y Kubernetes · De Cero a Capitán',
      organizationId: '96950735', certId: id, certUrl: url,
      ...(fecha ? {issueYear: fecha[1], issueMonth: String(Number(fecha[2]))} : {})
    });
    return `\n\n[![🎓 Descargar mi certificado](../../../certificados/descargar.svg)](${pdf})\n\n[Verificar credencial](${url}) · [Agregar a LinkedIn](https://www.linkedin.com/profile/add?${campos})`;
  }
  return '';
}

/**
 * Genera el archivo README.md del Portafolio Profesional de Aprendizaje dentro de
 * aportes-comunidad/soluciones-retos/<usuario>/README.md
 */
function generateStudentPortfolioReadme(student, evalResult) {
  const user = cleanGithubUser(student.github);
  const folderName = evalResult.userFolderName || user;
  const userDir = path.join(SOLUCIONES_DIR, folderName);
  if (!fs.existsSync(userDir)) return;

  const nombre = sanitizeText((student.nombre || user).replace(/\r?\n/g, ' '));
  const rol = sanitizeText((student.rol || 'Tripulante Cloud Native').replace(/\r?\n/g, ' '));
  const rango = evalResult.rango;
  const points = evalResult.points;
  const motivacion = sanitizeText((student.motivacion || 'Dominar contenedores y Kubernetes desde la práctica.').replace(/\r?\n/g, ' '));
  const share = buildShareLinks(user, nombre, rango, points, true, folderName);
  const moduleStates = Object.entries(WEEK_METADATA).map(([wk, meta]) => {
    const rep = evalResult.detailedReport.find(r => r.weekKey === wk);
    let state = 'bloqueado';
    if (rep && rep.isComplete) {
      state = 'completado';
    } else if (rep && (rep.solvedCount > 0 || rep.hasBitacora)) {
      state = 'progreso';
    }
    return { wk, meta, rep, state };
  });
  const badgesParam = moduleStates.map(m => `${m.wk}:${m.state}`).join(',');
  const linkedin = cleanLinkedin(student.linkedin);
  const extraSocials = parseExtraSocialLinks(student.redes);
  const completedMods = evalResult.detailedReport
    .filter(r => r.isComplete || r.solvedCount > 0)
    .map(r => (WEEK_METADATA[r.weekKey]?.shortBadge || r.weekKey).replace(/_/g, ' '));
  const cardGeneratorUrl = `https://edwinbermudez91.github.io/Fundamentos-Kubernetes/recursos/tarjeta-portafolio.html?user=${encodeURIComponent(user)}&nombre=${encodeURIComponent(nombre)}&rol=${encodeURIComponent(rol)}&rango=${encodeURIComponent(rango)}&xp=${encodeURIComponent(String(points))}&retos=${encodeURIComponent(String(evalResult.totalSolvedChallenges))}&bitacoras=${encodeURIComponent(String(evalResult.totalBitacoras))}&pf=${evalResult.hasProyectoFinal ? '1' : '0'}&semanas=${encodeURIComponent(completedMods.join(','))}&badges=${encodeURIComponent(badgesParam)}&linkedin=${encodeURIComponent(linkedin || '')}&redes=${encodeURIComponent(extraSocials.join(','))}&portfolio=${encodeURIComponent(`${REPO_URL}/tree/main/aportes-comunidad/soluciones-retos/${folderName}`)}`;

  // Insignias de módulos KubeCafé (SVG)
  const moduleBadges = moduleStates.map(({ wk, meta, rep, state }) => {
    const badgeSrc = `../../../recursos/insignias/${wk}-${state}.svg`;
    const weekFolderExists = rep && fs.existsSync(path.join(userDir, rep.weekDirName));
    const targetHref = weekFolderExists ? `./${rep.weekDirName}` : '#-evidencias-técnicas-y-laboratorios-resueltos-en--kubecafé';
    return `<a href="${targetHref}" title="${meta.title}"><img src="${badgeSrc}" width="175" alt="${meta.title}"/></a>`;
  });

  // Filas de progreso técnico por semana (tabla limpia de 4 columnas)
  const tableRows = Object.entries(WEEK_METADATA).map(([wk, meta]) => {
    const rep = evalResult.detailedReport.find(r => r.weekKey === wk);
    const weekFolderExists = fs.existsSync(path.join(userDir, rep ? rep.weekDirName : wk));
    const folderLink = weekFolderExists ? `[📂 Código](./${rep ? rep.weekDirName : wk})` : '—';

    const solved = rep ? rep.solvedCount : 0;
    const total = rep ? rep.totalExpected : 0;
    const filledBlocks = total > 0 ? Math.round((solved / total) * 5) : 0;
    const emptyBlocks = Math.max(0, 5 - filledBlocks);

    let progressCell = `⬜⬜⬜⬜⬜<br/><sub>⚪ Pendiente</sub>`;
    if (rep && rep.isComplete) {
      progressCell = `${'🟩'.repeat(5)}<br/><sub>✅ <b>${solved}/${total}</b> · <code>+${solved * 10} XP</code></sub>`;
    } else if (solved > 0) {
      progressCell = `${'🟨'.repeat(filledBlocks)}${'⬜'.repeat(emptyBlocks)}<br/><sub>⏳ <b>${solved}/${total}</b> · <code>+${solved * 10} XP</code></sub>`;
    }

    const bitacoraLink =
      rep && rep.hasBitacora
        ? `[📔 Leer](./${rep.weekDirName}/bitacora.md)`
        : `[➕ Crear](${buildBitacoraIssueUrl(user, wk)})`;

    return `| **${meta.title}**<br/><sub>${meta.skills}</sub> | ${progressCell} | ${folderLink} | ${bitacoraLink} |`;
  });

  const pfHasBitacora = evalResult.hasProyectoFinal;
  const pfProgressCell = evalResult.hasProyectoFinal
    ? `${'🟩'.repeat(5)}<br/><sub>✅ <b>1/1</b> · <code>+200 XP</code></sub>`
    : `⬜⬜⬜⬜⬜<br/><sub>⚪ Pendiente (+250 XP)</sub>`;
  const pfEvidenceLink = evalResult.hasProyectoFinal
    ? `[📂 Código](./proyecto-final/README.md)`
    : `[🚀 Iniciar](../../../proyecto-final/README.md)`;
  const pfBitacoraLink = pfHasBitacora
    ? `[📔 Leer (+50 XP)](./proyecto-final/bitacora.md)`
    : `[📝 Plantilla](../../../proyecto-final/bitacora.md)`;
  tableRows.push(
    `| **🎓 Proyecto Final: KubeCafé Express**<br/><sub>Docker + StatefulSet + NetworkPolicy + Helm + Argo CD GitOps</sub> | ${pfProgressCell} | ${pfEvidenceLink} | ${pfBitacoraLink} |`
  );

  // Listar bitácoras escritas para mostrarlas destacadas
  const bitacoraItems = evalResult.detailedReport
    .filter(r => r.hasBitacora)
    .map(r => {
      const meta = WEEK_METADATA[r.weekKey] || { title: r.weekKey };
      return `- 📔 **[${meta.title}](./${r.weekDirName}/bitacora.md)** *(+10 XP Bonus)* — *Reflexión técnica, diagnóstico de errores y comandos practicados.*`;
    });
  if (pfHasBitacora) {
    bitacoraItems.push(
      `- 📔 **[🎓 Proyecto Final: KubeCafé Express](./proyecto-final/bitacora.md)** *(+50 XP)* — *Integración E2E: Docker, StatefulSet, NetworkPolicy, Helm y Argo CD GitOps.*`
    );
  }

  const nextMissingBitacora = evalResult.detailedReport.find(r => !r.hasBitacora);
  const quickBitacoraUrl = buildBitacoraIssueUrl(user, nextMissingBitacora ? nextMissingBitacora.weekKey : 'semana-01');

  const bitacorasSection =
    bitacoraItems.length > 0
      ? bitacoraItems.join('\n')
      : `> 💡 *¡Suma **+10 XP Bonus** por semana! Haz clic en **[📔 Registrar mi Bitácora de Aprendizaje en 20 segundos](${quickBitacoraUrl})** para documentar lo que aprendiste y obtener un post personalizado para LinkedIn.*`;

  const socialLinksBar = [
    `<a href="https://github.com/${user}"><img src="../../../recursos/insignias/botones/icon-github.svg" width="16" height="16" alt="GitHub"/> <b>GitHub (<code>@${user}</code>)</b></a>`
  ];
  if (linkedin) {
    socialLinksBar.push(
      `<a href="${linkedin}"><img src="../../../recursos/insignias/botones/icon-linkedin.svg" width="16" height="16" alt="LinkedIn"/> <b>LinkedIn</b></a>`
    );
  }

  const content = `<div align="center">

<img src="../../../recursos/insignias/banner-portafolio.svg" width="100%" alt="Portafolio Cloud Native &amp; Kubernetes — CNCF Medellín"/>

<br/>

<img src="https://github.com/${user}.png?size=220" width="110" height="110" alt="${user}"/><br/>

## ${nombre}
**${rol}** • [\`@${user}\`](https://github.com/${user}) • ${rango}

*«${motivacion}»*

${socialLinksBar.join(' • ')}${botonCertificado(user, evalResult)}

---

### 🎖️ Rango Verificado • Cloud Native Medellín

<table>
  <tr>
    <td align="center" width="165">
      <a href="${REPO_URL}/blob/main/ASISTENTES.md" title="Rango Oficial: ${rango}">
        <img src="../../../recursos/insignias/${rango.includes('Almirante') ? 'rango-almirante.svg' : rango.includes('Capitán') ? 'rango-capitan.svg' : rango.includes('Timonel') ? 'rango-timonel.svg' : 'rango-marinero.svg'}" width="140" alt="${rango}"/>
      </a>
    </td>
    <td align="center" width="140">
      <sub>⚡ <b>PUNTAJE TOTAL</b></sub><br/>
      <h3><code>💎 ${points} XP</code></h3>
      <sub>Verificado • Cloud Native Medellín</sub>
    </td>
    <td align="center" width="140">
      <sub>🛠️ <b>RETOS RESUELTOS</b></sub><br/>
      <h3><code>${evalResult.totalSolvedChallenges}</code></h3>
      <sub>Troubleshooting</sub>
    </td>
    <td align="center" width="140">
      <sub>✍️ <b>BITÁCORAS</b></sub><br/>
      <h3><code>${evalResult.totalBitacoras}</code></h3>
      <sub><a href="#-bitácoras-de-reflexión-e-ingeniería">Ver notas</a></sub>
    </td>
    <td align="center" width="165">
      <a href="https://ocgroups.dev/cncf/group/2majk4r" title="Capítulo Oficial CNCF Medellín">
        <img src="../../../recursos/insignias/cncf-medellin.svg" width="140" alt="CNCF Medellín"/>
      </a>
    </td>${evalResult.hasProyectoFinal
      ? `
    <td align="center" width="165">
      <a href="./proyecto-final/README.md" title="Proyecto Final KubeCafé Express (+200 XP)">
        <img src="../../../recursos/insignias/proyecto-final.svg" width="140" alt="Proyecto Final KubeCafé Express"/>
      </a>
    </td>`
      : ''
    }
  </tr>
</table>

</div>

---

## 🧩 Mapa de Competencias e Insignias por Módulo

<div align="center">

${moduleBadges.join('\n')}

</div>

---

## 📊 Evidencias Técnicas y Laboratorios Resueltos en ☕ KubeCafé

Cada entrega en este portafolio es validada automáticamente por el motor de integración continua de [**De Cero a Capitán en Kubernetes — Cloud Native Medellín (CNCF)**](${REPO_URL}) frente a escenarios reales de resolución de fallos (*Troubleshooting*):

| Módulo & Habilidades Practicadas | Progreso | Evidencias | Bitácora (+10 XP) |
| :--- | :---: | :---: | :---: |
${tableRows.join('\n')}

---

## 📔 Bitácoras de Reflexión e Ingeniería

<div align="left">

${bitacorasSection}

</div>

<div align="center">

[![Agregar Bitácora Semanal](../../../recursos/insignias/botones/btn-bitacora.svg)](${REPO_URL}/issues/new?template=bitacora-semanal.yml)

</div>

---

## 📣 Comparte tu Portafolio Profesional en Redes Sociales

Publica tus avances prácticos y tu progreso verificado por Cloud Native Medellín ante reclutadores, líderes técnicos y la comunidad Cloud Native.

---

### 🚀 Publicar en LinkedIn (Recomendado para Reclutadores)

> [!TIP]
> **¿Por qué copiar el texto, etiquetarnos y adjuntar imagen en LinkedIn?**  
> 1. **Espaciado protegido:** El bloque de texto ya incluye separadores invisibles (\`U+2800\`) para que el editor de LinkedIn **no comprima ni junte todo el texto** en un solo párrafo al pegar.  
> 2. **Etiqueta oficial (\`@\`):** LinkedIn no activa las menciones al pegar texto plano. Al pegar, **borra y vuelve a escribir \`@Cloud Native Colombia\`** y haz clic en **Cloud Native Colombia (Armenia, Bogota, Cali, Medellin)** en el menú desplegable para que tu post quede etiquetado.  
> 3. **Mayor visibilidad profesional:** Las publicaciones nativas en LinkedIn con **texto + imagen propia (captura de pantalla)** tienen **hasta 10 veces más alcance e interacción** en el feed que compartir un enlace suelto (el cual además arroja *"Cannot display preview"* en carpetas de GitHub).

Sigue estos **3 sencillos pasos**:

1. **Copia el texto pre-armado** (haz clic en el ícono de copiar en la esquina superior derecha del bloque de código):
\`\`\`text
${share.shareMessage}
\`\`\`

2. **Descarga tu Tarjeta PNG en 1 clic** (lista en \`1200×630\` con tu rango **${rango}**, tus **${points} XP** y tus módulos) o toma una captura de tu cabecera.
3. **Pega en LinkedIn, etiqueta a la comunidad y adjunta tu imagen:** Haz clic en el botón de LinkedIn, pega el texto (\`Ctrl+V\` / \`Cmd+V\`), busca **\`@Cloud Native Colombia (Armenia, Bogota, Cali, Medellin)\`** en el desplegable para etiquetarnos y sube tu tarjeta PNG:

<div align="center">

[![Descargar Tarjeta PNG](../../../recursos/insignias/botones/btn-tarjeta-png.svg)](${cardGeneratorUrl})
[![Publicar en LinkedIn](../../../recursos/insignias/botones/btn-linkedin.svg)](${share.linkedinShareUrl})

</div>

---

### 🌐 Compartir en otras Redes y Canales Oficiales

**Comparte tu portafolio en 1 clic:**

<div align="center">

[![Tarjeta PNG](../../../recursos/insignias/botones/btn-tarjeta-png.svg)](${cardGeneratorUrl})
[![Compartir en WhatsApp](../../../recursos/insignias/botones/btn-whatsapp.svg)](${share.whatsappShareUrl})
[![Compartir en Telegram](../../../recursos/insignias/botones/btn-telegram.svg)](${share.telegramShareUrl})

</div>

**Canales oficiales de Cloud Native Colombia:**

<div align="center">

[![LinkedIn Comunidad](../../../recursos/insignias/botones/btn-linkedin.svg)](${share.linkedinCompanyUrl})
[![Instagram @colombiacloudnative](../../../recursos/insignias/botones/btn-instagram.svg)](${share.instagramShareUrl})
[![YouTube @CloudNativeColombia](../../../recursos/insignias/botones/btn-youtube.svg)](${share.youtubeShareUrl})

</div>

---

<div align="center">
  <sub>🏔️☕ Portafolio generado y verificado automáticamente por <b><a href="${REPO_URL}">Cloud Native Medellín (CNCF) — De Cero a Capitán en Kubernetes</a></b></sub>
</div>
`;

  fs.writeFileSync(path.join(userDir, 'README.md'), content, 'utf8');
}

function formatExtraSocialLink(url) {
  if (hasUrlHost(url, ['x.com', 'twitter.com'])) {
    return `<a href="${url}"><img src="./recursos/insignias/botones/icon-x.svg" width="15" height="15" alt="X"/> X</a>`;
  }
  if (hasUrlHost(url, ['youtube.com', 'youtu.be'])) {
    return `<a href="${url}"><img src="./recursos/insignias/botones/icon-youtube.svg" width="15" height="15" alt="YouTube"/> YouTube</a>`;
  }
  if (hasUrlHost(url, ['instagram.com'])) {
    return `<a href="${url}"><img src="./recursos/insignias/botones/icon-instagram.svg" width="15" height="15" alt="Instagram"/> Instagram</a>`;
  }
  return `<a href="${url}">🌐 Web</a>`;
}

function buildSocialBadgesString(entry) {
  const user = cleanGithubUser(entry.github);
  const links = [
    `<a href="https://github.com/${user}"><img src="./recursos/insignias/botones/icon-github.svg" width="15" height="15" alt="GitHub"/> GitHub</a>`
  ];

  const linkedin = cleanLinkedin(entry.linkedin);
  if (linkedin) {
    links.push(`<a href="${linkedin}"><img src="./recursos/insignias/botones/icon-linkedin.svg" width="15" height="15" alt="LinkedIn"/> LinkedIn</a>`);
  }

  let portfolioLink = '';
  if (entry.hasPortfolioDir) {
    const folder = entry.userFolderName || user;
    portfolioLink = `[🎓 **Portafolio K8s**](./aportes-comunidad/soluciones-retos/${folder}/README.md)`;
  }

  const extraLinks = [];
  if (entry.x && entry.x.trim()) {
    extraLinks.push(entry.x.trim());
  }
  if (entry.redes) {
    for (const link of parseExtraSocialLinks(entry.redes)) {
      if (!extraLinks.includes(link)) {
        extraLinks.push(link);
      }
    }
  }

  for (const link of extraLinks) {
    links.push(formatExtraSocialLink(link));
  }

  const socialLine = links.join(' · ');
  return portfolioLink ? `${socialLine}<br>${portfolioLink}` : socialLine;
}

function formatCompactProgress(progresoTexto) {
  const raw = (progresoTexto || '').replace(/^\*\*\d+\s*XP\*\*\s*/, '').trim();
  const inner = raw.replace(/^\(/, '').replace(/\)$/, '').trim();
  if (!inner || inner === 'Registro inicial') {
    return 'Registro inicial';
  }
  return inner
    .split(/\s*•\s*/)
    .map((part) => {
      const doneMatch = part.match(/^✅\s*Sem\s*(\d+):/i);
      if (doneMatch) return `S${parseInt(doneMatch[1], 10)}✅`;
      const wipMatch = part.match(/^⏳\s*Sem\s*(\d+):\s*(\d+\/\d+)/i);
      if (wipMatch) return `S${parseInt(wipMatch[1], 10)}(${wipMatch[2]})`;
      if (part.includes('Proyecto Final')) return '🎓PF';
      if (part.includes('Contribución PR')) return '🛠️PR';
      return part;
    })
    .join(' · ');
}

function buildStudentRow(entry, rankPosition) {
  const user = cleanGithubUser(entry.github);
  const nombre = sanitizeText((entry.nombre || user).replace(/\|/g, '').replace(/\r?\n/g, ' '));
  const rol = sanitizeText((entry.rol || 'Tripulante de la Comunidad').replace(/\|/g, '/').replace(/\r?\n/g, ' '));
  const rango = (entry.rango || '⛵ Marinero').trim();
  const progresoCompacto = formatCompactProgress(entry.progresoTexto || `**${entry.puntos || 10} XP** (Registro inicial)`);

  let medal = `#${rankPosition}`;
  if (entry.puntos > 10) {
    if (rankPosition === 1) medal = '🥇 #1';
    else if (rankPosition === 2) medal = '🥈 #2';
    else if (rankPosition === 3) medal = '🥉 #3';
  }

  const avatar = `<img src="https://github.com/${user}.png?size=80" width="36" height="36" alt="${user}"/>`;
  const badgesStr = buildSocialBadgesString(entry);
  const tripulanteCell = rol ? `${avatar} **${nombre}**<br><sub>${rol}</sub>` : `${avatar} **${nombre}**`;

  return `| ${medal} | ${tripulanteCell} | ${rango} · 💎 **${entry.puntos || 10} XP**<br><sub>${progresoCompacto}</sub> | ${badgesStr} |`;
}

function buildReadmeMosaicSection(students, instructorsList = []) {
  const cols = 6;
  const rowsHtml = [];
  for (let i = 0; i < students.length; i += cols) {
    const chunk = students.slice(i, i + cols);
    const cells = chunk.map((entry, idx) => {
      const pos = i + idx + 1;
      const user = cleanGithubUser(entry.github);
      const fullName = sanitizeText(entry.nombre || user);
      const parts = fullName.split(/\s+/);
      const shortName = parts.length > 2 ? `${parts[0]} ${parts[1]}` : fullName;
      const rango = (entry.rango || '⛵ Marinero').trim();
      const xp = entry.puntos || 10;
      let medal = '';
      if (xp > 10) {
        if (pos === 1) medal = '🥇 ';
        else if (pos === 2) medal = '🥈 ';
        else if (pos === 3) medal = '🥉 ';
      }
      const profileLink = entry.hasPortfolioDir
        ? `./aportes-comunidad/soluciones-retos/${entry.userFolderName || user}/README.md`
        : cleanLinkedin(entry.linkedin) || `https://github.com/${user}`;
      const portfolioLine = entry.hasPortfolioDir
        ? `<br/>\n      <sub><a href="./aportes-comunidad/soluciones-retos/${entry.userFolderName || user}/README.md">🎓 Portafolio</a></sub>`
        : '';
      return `    <td align="center" width="140">\n      <a href="${profileLink}" title="${fullName} (@${user}) — ${xp} XP">\n        <img src="https://github.com/${user}.png?size=100" width="64" height="64" style="border-radius: 50%;" alt="${user}"/><br/>\n        <sub><b>${medal}${shortName}</b></sub>\n      </a><br/>\n      <sub>${rango} • 💎 <b>${xp} XP</b></sub>${portfolioLine}\n    </td>`;
    });
    rowsHtml.push(`  <tr>\n${cells.join('\n')}\n  </tr>`);
  }

  let instructorsBlock = '';
  if (instructorsList && instructorsList.length > 0) {
    const instCells = instructorsList.map(inst => {
      const user = cleanGithubUser(inst.github);
      const fullName = stripHtmlTags(inst.nombre || user).trim();
      const parts = fullName.split(/\s+/);
      const shortName = parts.length > 2 ? `${parts[0]} ${parts[1]}` : fullName;
      const isCaptain = user.toLowerCase() === 'edwinbermudez91';
      const isFemale =
        /colaboradora|instructora/i.test(inst.rol || '') ||
        /^(valentina|karen|ana|mar[ií]a|laura|paola|gloria|natalia|nathali|jeraldin|camila|karol|airy|sara|diana|luisa|carolina|andrea|daniela)\b/i.test(fullName);
      const roleTag = isCaptain
        ? '⚓ Capitán • Instructor'
        : isFemale
          ? '🤝 Colaboradora'
          : '🤝 Colaborador';
      const profileLink = cleanLinkedin(inst.linkedin) || `https://github.com/${user}`;
      return `    <td align="center" width="150">\n      <a href="${profileLink}" title="${fullName} (@${user})">\n        <img src="https://github.com/${user}.png?size=100" width="68" height="68" style="border-radius: 50%;" alt="${user}"/><br/>\n        <sub><b>${shortName}</b></sub>\n      </a><br/>\n      <sub>${roleTag}</sub>\n    </td>`;
    });
    instructorsBlock = `### 👨‍🏫 Capitán y Colaboradores de la Nave\n\n<table>\n  <tr>\n${instCells.join('\n')}\n  </tr>\n</table>\n\n<details>\n<summary><img src="./recursos/insignias/botones/pill-desplegar.svg" height="20" align="absmiddle" alt="Desplegar" /> &nbsp;<b>👨‍🚀 Ver certificaciones CNCF del Capitán (CertDirectory)</b></summary>\n<br>\n<a href="https://certdirectory.io/profile/edwinbermudez?utm_source=github&utm_medium=readme">\n  <picture>\n    <source media="(prefers-color-scheme: dark)" srcset="https://certdirectory.io/badge/edwinbermudez.svg?style=card&theme=dark">\n    <img alt="Edwin Bermúdez on CertDirectory" src="https://certdirectory.io/badge/edwinbermudez.svg?style=card">\n  </picture>\n</a>\n</details>\n\n`;
  }

  // Generar badge SVG local con el conteo exacto de tripulantes para mantener altura y padding uniformes
  const countStr = `${students.length} A BORDO`;
  const lw = 112;
  const rw = Math.max(Math.round(countStr.length * 7.2 + 18), 86);
  const tw = lw + rw;
  const countSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="${tw}" height="32" role="img" aria-label="TRIPULANTES: ${countStr}">\n  <defs><clipPath id="r"><rect width="${tw}" height="32" rx="6" fill="#fff"/></clipPath></defs>\n  <g clip-path="url(#r)"><rect width="${lw}" height="32" fill="#0F172A"/><rect x="${lw}" width="${rw}" height="32" fill="#0D9488"/></g>\n  <g fill="#FFFFFF" text-anchor="middle" font-family="Verdana,Geneva,DejaVu Sans,sans-serif" font-size="10.5" font-weight="700"><text x="${(lw / 2).toFixed(1)}" y="20">TRIPULANTES</text><text x="${(lw + rw / 2).toFixed(1)}" y="20">${countStr}</text></g>\n</svg>\n`;
  try {
    fs.writeFileSync(path.join(__dirname, '..', 'recursos/insignias/botones/btn-tripulantes.svg'), countSvg, 'utf8');
  } catch (_) { }

  return `<!-- INICIO_MOSAICO_TRIPULACION -->
## 👥 Tripulación a Bordo y Ranking (${students.length} Tripulantes)

<div align="center">

<p align="center">
  <a href="./ASISTENTES.md"><img src="./recursos/insignias/botones/btn-tripulantes.svg" height="28" alt="Tripulantes a Bordo: ${students.length}" /></a>
  <a href="https://github.com/edwinbermudez91/Fundamentos-Kubernetes/issues/new?template=registro-asistente.yml"><img src="./recursos/insignias/botones/btn-registro.svg" height="28" alt="Registrarme en 30 seg" /></a>
  <a href="https://github.com/edwinbermudez91/Fundamentos-Kubernetes/issues/new?template=bitacora-semanal.yml"><img src="./recursos/insignias/botones/btn-bitacora.svg" height="28" alt="Registrar Bitácora Semanal" /></a>
</p>
<p align="center">
  <a href="https://github.com/edwinbermudez91/Fundamentos-Kubernetes/issues/new?template=bonus-comunidad.yml"><img src="./recursos/insignias/botones/btn-bonus.svg" height="28" alt="Bonus Comunidad 250 XP" /></a>
  <a href="https://github.com/edwinbermudez91/Fundamentos-Kubernetes/issues/new?template=registro-asistente.yml"><img src="./recursos/insignias/botones/btn-actualizar.svg" height="28" alt="Actualizar mis Datos" /></a>
  <a href="./ASISTENTES.md"><img src="./recursos/insignias/botones/btn-insignias.svg" height="28" alt="Ver Ranking Completo" /></a>
</p>

${instructorsBlock}<details>
<summary><img src="./recursos/insignias/botones/pill-desplegar.svg" height="20" align="absmiddle" alt="Desplegar" /> &nbsp;<b>🏆 Ver Mosaico Completo de la Tripulación (${students.length} Tripulantes) — o abre <a href="./ASISTENTES.md">ASISTENTES.md</a></b></summary>
<br>

<table>
${rowsHtml.join('\n')}
</table>

</details>

<sub>💡 <b>¿Aún no apareces aquí, quieres actualizar tus redes o registrar tu Bitácora Semanal?</b> Haz clic en <a href="https://github.com/edwinbermudez91/Fundamentos-Kubernetes/issues/new?template=registro-asistente.yml"><b>➕ Registrarme / ✏️ Actualizar Datos</b></a> o en <a href="https://github.com/edwinbermudez91/Fundamentos-Kubernetes/issues/new?template=bitacora-semanal.yml"><b>📔 Llenar Bitácora Semanal</b></a> y nuestro bot actualizará tu tarjeta y portafolio automáticamente en 15 segundos.</sub>

</div>
<!-- FIN_MOSAICO_TRIPULACION -->`;
}

function buildReadmePodiumSection(students) {
  const topList = students.filter(s => s.hasPortfolioDir).slice(0, 10);
  if (topList.length === 0) {
    return `<!-- INICIO_PODIO_PORTAFOLIOS -->\n<!-- FIN_PODIO_PORTAFOLIOS -->`;
  }

  const medals = ['🥇 #1', '🥈 #2', '🥉 #3', '🏅 #4', '🏅 #5', '🎖️ #6', '🎖️ #7', '🎖️ #8', '🎖️ #9', '🎖️ #10'];
  const cells = topList.map((entry, idx) => {
    const user = cleanGithubUser(entry.github);
    const fullName = sanitizeText(entry.nombre || user);
    const parts = fullName.split(/\s+/);
    const shortName = parts.length > 2 ? `${parts[0]} ${parts[1]}` : fullName;
    const rango = (entry.rango || '⛵ Marinero').trim();
    const xp = entry.puntos || 10;
    const portfolioUrl = `./aportes-comunidad/soluciones-retos/${entry.userFolderName || user}/README.md`;
    return `    <td align="center" width="165">\n      <b>${medals[idx] || `#${idx + 1}`}</b><br/>\n      <a href="${portfolioUrl}" title="Portafolio de ${fullName} (@${user})">\n        <img src="https://github.com/${user}.png?size=120" width="64" height="64" style="border-radius: 50%;" alt="${user}"/><br/>\n        <b>${shortName}</b>\n      </a><br/>\n      <sub>${rango} • 💎 <b>${xp} XP</b></sub><br/>\n      <a href="${portfolioUrl}"><sub><b>🎓 Ver Portafolio</b></sub></a>\n    </td>`;
  });

  const rows = [];
  for (let i = 0; i < cells.length; i += 5) {
    rows.push(`  <tr>\n${cells.slice(i, i + 5).join('\n')}\n  </tr>`);
  }

  return `<!-- INICIO_PODIO_PORTAFOLIOS -->
## 🏆 Podio de Portafolios Destacados (Top ${topList.length})

<div align="center">

<table>
${rows.join('\n')}
</table>

<sub>🎓 <b>Explora todos los portafolios verificados:</b> <a href="./ASISTENTES.md"><b>🏆 Tabla de Posiciones y Portafolios (ASISTENTES.md)</b></a> • <a href="./aportes-comunidad/soluciones-retos"><b>📂 Carpeta de Portafolios</b></a> • <a href="https://github.com/edwinbermudez91/Fundamentos-Kubernetes/issues/new?template=bitacora-semanal.yml"><b>📔 Sumar +10 XP con mi Bitácora</b></a></sub>

</div>
<!-- FIN_PODIO_PORTAFOLIOS -->`;
}

function updateReadmeWithMosaic(students, readmeContent, instructorsList = []) {
  let updated = readmeContent;

  const podiumBlock = buildReadmePodiumSection(students);
  const podiumStart = '<!-- INICIO_PODIO_PORTAFOLIOS -->';
  const podiumEnd = '<!-- FIN_PODIO_PORTAFOLIOS -->';
  if (updated.includes(podiumStart) && updated.includes(podiumEnd)) {
    const podiumRegex = new RegExp(`${podiumStart}[\\s\\S]*?${podiumEnd}`);
    updated = updated.replace(podiumRegex, podiumBlock);
  }

  // El mosaico completo de tripulantes vive ahora en ASISTENTES.md para mantener README.md ligero.
  return updated;
}

function renderAsistentesMarkdown(students, instructorsList, officialChallenges) {
  const rows = students.map((s, idx) => buildStudentRow(s, idx + 1)).join('\n');
  const totalPortfolios = students.filter(s => s.hasPortfolioDir).length;
  const almirantesCount = students.filter(s => (s.rango || '').includes('Almirante')).length;
  const capitanesCount = students.filter(s => (s.rango || '').includes('Capitán')).length;
  const timonelesCount = students.filter(s => (s.rango || '').includes('Timonel')).length;
  const marinerosCount = students.length - almirantesCount - capitanesCount - timonelesCount;

  const weekChallengesText = Object.entries(officialChallenges)
    .map(([week, nums]) => `\`${week}\` (${nums.length} retos rotos)`)
    .join(', ');

  let instructorCard = '';
  if (instructorsList && instructorsList.length > 0) {
    const instRows = instructorsList.map(inst => {
      const u = cleanGithubUser(inst.github);
      const nom = (inst.nombre || u).trim();
      const rol = (inst.rol || '🤝 Colaborador').trim();
      const mot = (inst.motivacion || 'Compartir conocimiento y fortalecer la comunidad Cloud Native en Medellín. 🏔️☕').trim();
      const instBadges = buildSocialBadgesString(inst).replace(/<br>/g, ' &nbsp; ');
      return `| <img src="https://github.com/${u}.png?size=80" width="44" height="44" alt="${u}"/> | **${nom}** | ${rol} | ${instBadges} | ${mot} |`;
    }).join('\n');
    instructorCard = `
## 👨‍🏫 Capitán y Colaboradores de la Nave (Equipo Organizador)

| Foto | 👤 Integrante | 💼 Rol / Especialidad | 🌐 Redes Profesionales | 🎯 Misión en la Comunidad |
| :---: | :--- | :--- | :---: | :--- |
${instRows}

---
`;
  }

  return `# 🙌 Muro de Asistentes y Ranking de la Tripulación — Cloud Native Medellín 🏔️☕

¡Te damos la bienvenida a bordo! Este muro es el registro histórico, el **directorio de Portafolios Profesionales KubeCafé** y la **tabla de posiciones (Leaderboard)** de todas las personas que hacen parte de esta travesía de aprendizaje: **De Cero a Capitán en Kubernetes**.

<div align="center">

[![Comunidad Oficial CNCF Medellín](./recursos/insignias/botones/btn-comunidad-cncf.svg)](https://ocgroups.dev/cncf/group/2majk4r)
[![Registrarme en 30 seg](./recursos/insignias/botones/btn-registro.svg)](https://github.com/edwinbermudez91/Fundamentos-Kubernetes/issues/new?template=registro-asistente.yml)
[![Registrar Bitácora Semanal](./recursos/insignias/botones/btn-bitacora.svg)](https://github.com/edwinbermudez91/Fundamentos-Kubernetes/issues/new?template=bitacora-semanal.yml)
[![Bonus Comunidad 250 XP](./recursos/insignias/botones/btn-bonus.svg)](https://github.com/edwinbermudez91/Fundamentos-Kubernetes/issues/new?template=bonus-comunidad.yml)
[![Actualizar mis Datos](./recursos/insignias/botones/btn-actualizar.svg)](https://github.com/edwinbermudez91/Fundamentos-Kubernetes/issues/new?template=registro-asistente.yml)
[![Insignias y Portafolio](./recursos/insignias/botones/btn-insignias.svg)](./recursos/portafolio-y-badges.md)

<table>
  <tr>
    <td align="center" width="135"><sub>⛵ <b>TRIPULANTES</b></sub><br/><h3><code>${students.length}</code></h3></td>
    <td align="center" width="135"><sub>🎓 <b>PORTAFOLIOS</b></sub><br/><h3><code>${totalPortfolios}</code></h3></td>
    <td align="center" width="135"><sub>🏆 <b>ALMIRANTES (💎)</b></sub><br/><h3><code>${almirantesCount}</code></h3></td>
    <td align="center" width="135"><sub>🥇 <b>CAPITANES (ORO)</b></sub><br/><h3><code>${capitanesCount}</code></h3></td>
    <td align="center" width="135"><sub>🥈 <b>TIMONELES (PLATA)</b></sub><br/><h3><code>${timonelesCount}</code></h3></td>
    <td align="center" width="135"><sub>🥉 <b>MARINEROS (BRONCE)</b></sub><br/><h3><code>${marinerosCount}</code></h3></td>
  </tr>
</table>

</div>

---

## 🏆 Sistema de Puntaje (XP) y Rangos Oficiales

A medida que avances semana a semana, nuestro bot de GitHub Actions inspeccionará tu carpeta \`aportes-comunidad/soluciones-retos/<tu-usuario>/semana-XX/\`, **validará tus soluciones de \`2.reto-roto/\`**, generará tu **Portafolio Profesional KubeCafé (\`README.md\`)** y actualizará tu puntaje en este muro:

| Acción / Logro | Puntos / Insignia | Regla de Validación Estricta |
| :--- | :---: | :--- |
| **1. Registro en el Muro** | **+10 XP** | Por registrarte en el formulario o vía Pull Request. |
| **2. Reto Roto Resuelto y Validado** | **+10 XP por reto** | Cada ejercicio de \`2.reto-roto/\` (${weekChallengesText}) que resuelvas y pase la validación de contenido suma **+10 XP** en la tabla de posiciones. |
| **3. Bitácora de Navegación y Portafolio KubeCafé** | **+10 XP + 🎓 Portafolio** | Registra lo aprendido en el **[📔 Formulario Visual de Bitácora](https://github.com/edwinbermudez91/Fundamentos-Kubernetes/issues/new?template=bitacora-semanal.yml)** (o incluye \`bitacora.md\` en tu PR) para desbloquear tu **Portafolio Profesional K8s**. |
| **4. Proyecto Final KubeCafé Express + Bitácora** | **+250 XP** | Entrega tu sucursal Helm + Argo CD en \`proyecto-final/\` (**+200 XP**) y su \`bitacora.md\` paso a paso (**+50 XP**). |
| **5. Ruta Bonus a los 1,000 XP (Producción & Comunidad)** | **+350 XP** | Bonus Producción HPA/Grafana/Gateway (**+100 XP**), Video Demo (**+100 XP**), Post en LinkedIn/Redes (**+50 XP**), Peer Review (**+50 XP**) y Contribución PR (**+50 XP**) vía \`comunidad-bonus.json\`. |

### 🎖️ Requisitos para subir de Rango:
| Insignia Oficial | Rango | Requisito | Lo que representa en la travesía |
| :---: | :---: | :---: | :--- |
| <img src="./recursos/insignias/rango-marinero.svg" width="84" alt="Marinero Bronce"/> | **⛵ Marinero**<br><sub>🥉 Bronce</sub> | Registro inicial (**10 XP**) | Te registraste en este muro y zarpó tu primer Pod en el clúster. |
| <img src="./recursos/insignias/rango-timonel.svg" width="84" alt="Timonel Plata"/> | **🧭 Timonel K8s**<br><sub>🥈 Plata</sub> | **2+ Semanas al 100%** | Resolviste y validaste **todos** los ejercicios de los _Retos Rotos_ de al menos 2 semanas. |
| <img src="./recursos/insignias/rango-capitan.svg" width="84" alt="Capitán Oro"/> | **⚓ Capitán K8s**<br><sub>🥇 Oro</sub> | **7 Semanas al 100%** | Dominas la navegación del clúster y completaste todos los ejercicios de las 7 semanas. |
| <img src="./recursos/insignias/rango-almirante.svg" width="84" alt="Almirante Élite"/> | **🏆 Almirante K8s**<br><sub>💎 1,000 XP</sub> | **7 Semanas + 1,000 XP** | Completaste las 7 semanas, el Proyecto Final con bonus de producción, video demo y aportes a la comunidad. |
| <img src="./recursos/insignias/proyecto-final.svg" width="84" alt="Proyecto Final KubeCafé"/> | **🎓 Proyecto Final**<br><sub>KubeCafé Express</sub> | **+250 XP** | Desplegaste la arquitectura completa E2E (Docker, StatefulSet, Cilium/Gateway API, RBAC, Helm y Argo CD GitOps). |

<details>
<summary><img src="./recursos/insignias/botones/pill-desplegar.svg" height="20" align="absmiddle" alt="Desplegar" /> &nbsp;<b>📝 ¿Cómo registrarte, actualizar tus datos o llenar tu Bitácora Semanal? (3 pasos)</b></summary>

1. **➕ Registro o Actualización de Perfil (30 segundos):**
   - 👉 **[Abrir Formulario Visual de Registro / Actualización](https://github.com/edwinbermudez91/Fundamentos-Kubernetes/issues/new?template=registro-asistente.yml)**
   - Completa tu nombre, usuario de GitHub, rol y enlaces a LinkedIn/Redes, y haz clic en **\`Create\`**. En 15 segundos aparecerás en la tabla con tu foto oficial.
2. **📔 Bitácora de Aprendizaje Semanal y Portafolio Profesional (1 minuto):**
   - 👉 **[Abrir Formulario Visual de Bitácora Semanal](https://github.com/edwinbermudez91/Fundamentos-Kubernetes/issues/new?template=bitacora-semanal.yml)**
   - Elige la semana, escribe qué aprendiste y qué reto solucionaste, y haz clic en **\`Create\`**. El bot creará tu archivo \`bitacora.md\`, actualizará tu **🎓 Portafolio K8s** y te dará enlaces de 1 clic para compartir tu logro en LinkedIn, Instagram, WhatsApp y Telegram.
3. **🛠️ Vía Pull Request desde tu terminal (Para practicar Git):**
   - Para actualizar tu perfil usa el **Formulario de Registro** arriba (\`asistentes.json\` está protegido contra edición directa en PRs); para tus retos y bitácoras copia la [\`PLANTILLA-BITACORA.md\`](./aportes-comunidad/soluciones-retos/PLANTILLA-BITACORA.md) dentro de tu carpeta \`aportes-comunidad/soluciones-retos/TU-USUARIO/semana-XX/\`.

</details>

---
${instructorCard}
## 👥 Tabla de Posiciones de la Tripulación (${students.length} Tripulantes)

<!-- INICIO_TABLA_ASISTENTES -->
| # | 👤 Tripulante | 🎖️ Rango y Progreso | 🌐 Redes y Portafolio |
| :---: | :--- | :--- | :---: |
${rows}
<!-- FIN_TABLA_ASISTENTES -->

> [!TIP]
> **Impulsa tu Marca Profesional y Haz Networking:**  
> Haz clic en el botón **\`🎓 Portafolio K8s\`** de los tripulantes para ver sus laboratorios verificados y bitácoras, y visita la [**🎖️ Guía de Portafolio e Insignias para LinkedIn y GitHub (\`recursos/portafolio-y-badges.md\`)**](./recursos/portafolio-y-badges.md) para agregar tu insignia oficial a tu perfil. 🤝🚀
`;
}

function processAndSortData(rawData) {
  const officialChallenges = discoverOfficialChallenges();
  const map = new Map();

  for (const item of rawData) {
    const cleanUser = cleanGithubUser(item.github);
    const key = cleanUser.toLowerCase();
    if (!map.has(key)) {
      item.github = cleanUser;
      item.linkedin = cleanLinkedin(item.linkedin);
      item.redes = parseExtraSocialLinks(item.redes);
      if (item.x && !item.redes.includes(item.x)) item.redes.push(item.x);
      delete item.x;
      map.set(key, item);
    } else {
      const existing = map.get(key);
      if (item.linkedin && cleanLinkedin(item.linkedin)) existing.linkedin = cleanLinkedin(item.linkedin);
      if (item.rol && item.rol !== 'Tripulante de la Comunidad') existing.rol = item.rol;
      if (item.motivacion && !item.motivacion.startsWith('Aporte en PR')) existing.motivacion = item.motivacion;
      if (item.redes) {
        for (const r of parseExtraSocialLinks(item.redes)) {
          if (!existing.redes.includes(r)) existing.redes.push(r);
        }
      }
    }
  }

  const instructorsList = [];
  const students = [];

  let orderIndex = 0;
  for (const item of map.values()) {
    const isInstructor = INSTRUCTORS.includes(item.github.toLowerCase());
    if (isInstructor) {
      item.rango = '⚓ Capitán K8s';
      instructorsList.push(item);
    } else {
      const evalResult = evaluateUserProgress(item.github, officialChallenges);
      item.rango = evalResult.rango;
      item.puntos = evalResult.points;
      item.semanasCompletas = evalResult.completedWeeksCount;
      item.progresoTexto = evalResult.summaryText;
      item.hasPortfolioDir = evalResult.hasPortfolioDir;
      item.userFolderName = evalResult.userFolderName;
      item._evalResult = evalResult;
      item._order = orderIndex++;
      students.push(item);
    }
  }

  students.sort((a, b) => {
    if (b.puntos !== a.puntos) return b.puntos - a.puntos;
    return a._order - b._order;
  });

  const cleanJsonList = [];
  for (const inst of instructorsList) {
    cleanJsonList.push({
      github: inst.github,
      nombre: inst.nombre,
      rol: inst.rol,
      linkedin: inst.linkedin || '',
      redes: inst.redes || [],
      rango: inst.rango,
      motivacion: inst.motivacion
    });
  }
  for (const s of students) {
    cleanJsonList.push({
      github: s.github,
      nombre: s.nombre,
      rol: s.rol,
      linkedin: s.linkedin || '',
      redes: s.redes || [],
      rango: s.rango,
      puntos: s.puntos,
      motivacion: s.motivacion
    });
  }

  return {
    cleanJsonList,
    students,
    instructorsList,
    officialChallenges
  };
}

const BADGE_VISUALS = {
  'semana-00': {
    label: 'DOCKER &amp; OCI',
    sub: 'SEMANA 00',
    gradStart: '#38BDF8',
    gradEnd: '#0284C7',
    icon: `<rect x="86" y="70" width="14" height="12" rx="2" fill="currentColor" opacity="0.95"/>
      <rect x="103" y="70" width="14" height="12" rx="2" fill="currentColor" opacity="0.95"/>
      <rect x="120" y="70" width="14" height="12" rx="2" fill="currentColor" opacity="0.85"/>
      <rect x="94" y="55" width="14" height="12" rx="2" fill="currentColor" opacity="0.85"/>
      <rect x="111" y="55" width="14" height="12" rx="2" fill="currentColor" opacity="0.95"/>
      <path d="M80 87 h60 c0 12 -10 21 -30 21 c-20 0 -30 -9 -30 -21 z" fill="currentColor" opacity="0.95"/>`
  },
  'semana-01': {
    label: 'K8S PODS',
    sub: 'SEMANA 01',
    gradStart: '#60A5FA',
    gradEnd: '#2563EB',
    icon: `<circle cx="110" cy="82" r="19" fill="none" stroke="currentColor" stroke-width="4.5"/>
      <circle cx="110" cy="82" r="6" fill="currentColor"/>
      <line x1="110" y1="57" x2="110" y2="107" stroke="currentColor" stroke-width="3.5" stroke-linecap="round"/>
      <line x1="88" y1="70" x2="132" y2="94" stroke="currentColor" stroke-width="3.5" stroke-linecap="round"/>
      <line x1="132" y1="70" x2="88" y2="94" stroke="currentColor" stroke-width="3.5" stroke-linecap="round"/>`
  },
  'semana-02': {
    label: 'DEPLOYMENTS',
    sub: 'SEMANA 02',
    gradStart: '#34D399',
    gradEnd: '#059669',
    icon: `<path d="M90 76 a22 22 0 0 1 36 -8" fill="none" stroke="currentColor" stroke-width="4.5" stroke-linecap="round"/>
      <polygon points="129,63 130,75 119,71" fill="currentColor"/>
      <path d="M130 88 a22 22 0 0 1 -36 8" fill="none" stroke="currentColor" stroke-width="4.5" stroke-linecap="round"/>
      <polygon points="91,101 90,89 101,93" fill="currentColor"/>
      <rect x="103" y="75" width="14" height="14" rx="3" fill="currentColor"/>`
  },
  'semana-03': {
    label: 'GATEWAY API',
    sub: 'SEMANA 03',
    gradStart: '#22D3EE',
    gradEnd: '#0891B2',
    icon: `<circle cx="110" cy="66" r="8" fill="currentColor"/>
      <circle cx="86" cy="96" r="7" fill="currentColor" opacity="0.9"/>
      <circle cx="110" cy="99" r="7" fill="currentColor" opacity="0.9"/>
      <circle cx="134" cy="96" r="7" fill="currentColor" opacity="0.9"/>
      <line x1="110" y1="74" x2="86" y2="90" stroke="currentColor" stroke-width="3.5"/>
      <line x1="110" y1="74" x2="110" y2="92" stroke="currentColor" stroke-width="3.5"/>
      <line x1="110" y1="74" x2="134" y2="90" stroke="currentColor" stroke-width="3.5"/>`
  },
  'semana-04': {
    label: 'CONFIG &amp; PV',
    sub: 'SEMANA 04',
    gradStart: '#A78BFA',
    gradEnd: '#7C3AED',
    icon: `<ellipse cx="110" cy="66" rx="22" ry="7" fill="currentColor" opacity="0.95"/>
      <path d="M88 66 v14 c0 4 10 7 22 7 s22 -3 22 -7 v-14" fill="none" stroke="currentColor" stroke-width="4"/>
      <path d="M88 80 v14 c0 4 10 7 22 7 s22 -3 22 -7 v-14" fill="none" stroke="currentColor" stroke-width="4"/>`
  },
  'semana-05': {
    label: 'SECURITY RBAC',
    sub: 'SEMANA 05',
    gradStart: '#FBBF24',
    gradEnd: '#D97706',
    icon: `<path d="M110 57 L133 66 V83 C133 96 122 104 110 108 C98 104 87 96 87 83 V66 Z" fill="none" stroke="currentColor" stroke-width="4.5" stroke-linejoin="round"/>
      <path d="M101 82 L107 88 L120 74" fill="none" stroke="currentColor" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/>`
  },
  'semana-06': {
    label: 'HELM CHART',
    sub: 'SEMANA 06',
    gradStart: '#F472B6',
    gradEnd: '#DB2777',
    icon: `<polygon points="110,56 117,71 134,73 121,84 125,101 110,93 95,101 99,84 86,73 103,71" fill="currentColor" opacity="0.95"/>`
  }
};

function buildModuleBadgeSvg(weekKey, state) {
  const vis = BADGE_VISUALS[weekKey] || BADGE_VISUALS['semana-01'];
  const isDone = state === 'completado';
  const isProg = state === 'progreso';

  const borderStart = isDone ? '#FDE047' : isProg ? '#FBBF24' : '#334155';
  const borderEnd = isDone ? vis.gradStart : isProg ? '#D97706' : '#1E293B';
  const bgTop = '#0B1120';
  const bgBottom = isDone ? '#162238' : isProg ? '#1C1917' : '#111827';
  const iconColor = isDone ? vis.gradStart : isProg ? '#FBBF24' : '#64748B';
  const ribbonFill = isDone ? vis.gradEnd : isProg ? '#B45309' : '#1E293B';
  const statusBg = isDone ? '#10B981' : isProg ? '#F59E0B' : '#334155';
  const statusText = isDone ? '✓ VERIFICADO' : isProg ? '⏳ EN PROGRESO' : '🔒 PRÓXIMAMENTE';
  const statusFg = isDone || isProg ? '#FFFFFF' : '#94A3B8';
  const issuerColor = isDone ? '#FDE047' : isProg ? '#FDE68A' : '#94A3B8';
  const subColor = isDone ? '#FDE047' : isProg ? '#FDE68A' : '#94A3B8';
  const opacity = isDone || isProg ? '1' : '0.58';
  const stars = isDone
    ? `<text x="110" y="203" text-anchor="middle" font-family="system-ui,-apple-system,sans-serif" font-size="10.5" fill="#FDE047" letter-spacing="2.5">★ ★ ★</text>`
    : '';

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 220 245" width="220" height="245">
  <defs>
    <linearGradient id="b_${weekKey}_${state}" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="${borderStart}"/>
      <stop offset="100%" stop-color="${borderEnd}"/>
    </linearGradient>
    <linearGradient id="bg_${weekKey}_${state}" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="${bgTop}"/>
      <stop offset="100%" stop-color="${bgBottom}"/>
    </linearGradient>
  </defs>
  <g opacity="${opacity}">
    <polygon points="110,8 204,62 204,170 110,224 16,170 16,62" fill="url(#b_${weekKey}_${state})"/>
    <polygon points="110,16 196,66 196,166 110,216 24,166 24,66" fill="url(#bg_${weekKey}_${state})"/>
    <polygon points="110,22 190,68 190,164 110,210 30,164 30,68" fill="none" stroke="${isDone ? vis.gradStart : borderStart}" stroke-width="1.5" stroke-opacity="${isDone ? '0.75' : '0.35'}"/>
    <text x="110" y="54" text-anchor="middle" font-family="system-ui,-apple-system,sans-serif" font-size="7.5" font-weight="800" fill="${issuerColor}" letter-spacing="1.0">CNCF MEDELLÍN</text>
    <g color="${iconColor}" transform="translate(110, 86) scale(0.88) translate(-110, -82)">
      ${vis.icon}
    </g>
    <polygon points="10,118 210,118 202,154 18,154" fill="${ribbonFill}"/>
    <polygon points="10,118 18,154 24,149 16,118" fill="#000000" opacity="0.3"/>
    <polygon points="210,118 202,154 196,149 204,118" fill="#000000" opacity="0.3"/>
    <text x="110" y="131" text-anchor="middle" font-family="system-ui,-apple-system,sans-serif" font-size="8.5" font-weight="800" fill="${subColor}" letter-spacing="1.8">${vis.sub}</text>
    <text x="110" y="148" text-anchor="middle" font-family="system-ui,-apple-system,sans-serif" font-size="14" font-weight="800" fill="#FFFFFF" letter-spacing="0.8">${vis.label}</text>
    <rect x="52" y="159" width="116" height="20" rx="10" fill="${statusBg}"/>
    <text x="110" y="172.5" text-anchor="middle" font-family="system-ui,-apple-system,sans-serif" font-size="9" font-weight="800" fill="${statusFg}" letter-spacing="0.8">${statusText}</text>
    <text x="110" y="190" text-anchor="middle" font-family="system-ui,-apple-system,sans-serif" font-size="7" font-weight="700" fill="#CBD5E1" opacity="0.95" letter-spacing="1.0">KUBECAFÉ</text>
    ${stars}
  </g>
</svg>\n`;
}

const SPECIAL_HEX_BADGES = {
  'rango-marinero': {
    issuer: 'RANGO BRONCE',
    sub: 'TRIPULACIÓN K8S',
    label: 'MARINERO',
    pill: '⛵ EN TRAVESÍA',
    footer: 'KUBECAFÉ',
    borderTop: '#FDBA74',
    gradStart: '#EA580C',
    gradEnd: '#9A3412',
    pillBg: '#B45309',
    accent: '#FDBA74',
    stars: '★',
    icon: `<path d="M110 56 L110 96 M110 58 L132 88 L110 88 Z M88 94 Q110 106 132 94 L126 104 Q110 110 94 104 Z" fill="currentColor" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>`
  },
  'rango-timonel': {
    issuer: 'RANGO PLATA',
    sub: 'TRIPULACIÓN K8S',
    label: 'TIMONEL K8S',
    pill: '🧭 NAVEGANTE',
    footer: 'KUBECAFÉ',
    borderTop: '#F8FAFC',
    gradStart: '#CBD5E1',
    gradEnd: '#475569',
    pillBg: '#64748B',
    accent: '#E2E8F0',
    stars: '★ ★',
    icon: `<circle cx="110" cy="82" r="20" fill="none" stroke="currentColor" stroke-width="4"/>
      <polygon points="110,65 115,82 110,99 105,82" fill="currentColor"/>
      <circle cx="110" cy="82" r="4" fill="#0B1120"/>`
  },
  'rango-capitan': {
    issuer: 'RANGO ORO',
    sub: 'MAESTRÍA K8S',
    label: 'CAPITÁN K8S',
    pill: '⚓ COMANDANTE',
    footer: 'KUBECAFÉ',
    borderTop: '#FEF08A',
    gradStart: '#FACC15',
    gradEnd: '#B45309',
    pillBg: '#CA8A04',
    accent: '#FDE047',
    stars: '★ ★ ★',
    icon: `<circle cx="110" cy="63" r="5" fill="none" stroke="currentColor" stroke-width="3.5"/>
      <line x1="110" y1="68" x2="110" y2="103" stroke="currentColor" stroke-width="4" stroke-linecap="round"/>
      <line x1="97" y1="76" x2="123" y2="76" stroke="currentColor" stroke-width="3.5" stroke-linecap="round"/>
      <path d="M90 90 Q110 108 130 90" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round"/>`
  },
  'cncf-medellin': {
    issuer: 'CAPÍTULO OFICIAL',
    sub: 'COLOMBIA',
    label: 'CNCF MEDELLÍN',
    pill: '🇨🇴 COMUNIDAD',
    footer: 'CLOUD NATIVE',
    borderTop: '#FDE047',
    gradStart: '#2DD4BF',
    gradEnd: '#0D9488',
    pillBg: '#0D9488',
    accent: '#FDE047',
    stars: '★ ★ ★',
    icon: `<rect x="89" y="64" width="42" height="36" rx="5" fill="none" stroke="currentColor" stroke-width="4"/>
      <path d="M101 82 L107 88 L120 75" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>`
  },
  'proyecto-final': {
    issuer: 'PROYECTO FINAL',
    sub: 'KUBECAFÉ EXPRESS',
    label: 'ARQUITECTO K8S',
    pill: '🎓 GITOPS &amp; HELM',
    footer: 'CNCF MEDELLÍN',
    borderTop: '#FDE047',
    gradStart: '#38BDF8',
    gradEnd: '#0369A1',
    pillBg: '#0284C7',
    accent: '#FDE047',
    stars: '★ ★ ★',
    icon: `<circle cx="110" cy="82" r="18" fill="none" stroke="currentColor" stroke-width="3.8"/>
      <circle cx="110" cy="82" r="6" fill="currentColor"/>
      <line x1="110" y1="58" x2="110" y2="106" stroke="currentColor" stroke-width="3.5" stroke-linecap="round"/>
      <line x1="88" y1="70" x2="132" y2="94" stroke="currentColor" stroke-width="3.5" stroke-linecap="round"/>
      <line x1="132" y1="70" x2="88" y2="94" stroke="currentColor" stroke-width="3.5" stroke-linecap="round"/>`
  },
  'rango-almirante': {
    issuer: 'RANGO MÁXIMO',
    sub: '1,000 XP • LEYENDA',
    label: 'ALMIRANTE K8S',
    pill: '🏆 ÉLITE CLOUD',
    footer: 'CNCF MEDELLÍN',
    borderTop: '#FDE047',
    gradStart: '#C084FC',
    gradEnd: '#6B21A8',
    pillBg: '#7E22CE',
    accent: '#FDE047',
    stars: '★ ★ ★ ★',
    icon: `<polygon points="110,58 117,74 134,76 121,88 125,105 110,96 95,105 99,88 86,76 103,74" fill="currentColor" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>`
  }
};

function buildSpecialBadgeSvg(key, cfg) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 220 245" width="220" height="245">
  <defs>
    <linearGradient id="sb_${key}" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="${cfg.borderTop}"/>
      <stop offset="100%" stop-color="${cfg.gradStart}"/>
    </linearGradient>
    <linearGradient id="sbg_${key}" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#0B1120"/>
      <stop offset="100%" stop-color="#162238"/>
    </linearGradient>
  </defs>
  <polygon points="110,8 204,62 204,170 110,224 16,170 16,62" fill="url(#sb_${key})"/>
  <polygon points="110,16 196,66 196,166 110,216 24,166 24,66" fill="url(#sbg_${key})"/>
  <polygon points="110,22 190,68 190,164 110,210 30,164 30,68" fill="none" stroke="${cfg.gradStart}" stroke-width="1.5" stroke-opacity="0.75"/>
  <text x="110" y="54" text-anchor="middle" font-family="system-ui,-apple-system,sans-serif" font-size="7.5" font-weight="800" fill="${cfg.accent}" letter-spacing="1.0">${cfg.issuer}</text>
  <g color="${cfg.accent}" transform="translate(110, 86) scale(0.88) translate(-110, -82)">
    ${cfg.icon}
  </g>
  <polygon points="10,118 210,118 202,154 18,154" fill="${cfg.gradEnd}"/>
  <polygon points="10,118 18,154 24,149 16,118" fill="#000000" opacity="0.3"/>
  <polygon points="210,118 202,154 196,149 204,118" fill="#000000" opacity="0.3"/>
  <text x="110" y="131" text-anchor="middle" font-family="system-ui,-apple-system,sans-serif" font-size="8.5" font-weight="800" fill="${cfg.accent}" letter-spacing="1.6">${cfg.sub}</text>
  <text x="110" y="148" text-anchor="middle" font-family="system-ui,-apple-system,sans-serif" font-size="14" font-weight="800" fill="#FFFFFF" letter-spacing="0.8">${cfg.label}</text>
  <rect x="52" y="159" width="116" height="20" rx="10" fill="${cfg.pillBg}"/>
  <text x="110" y="172.5" text-anchor="middle" font-family="system-ui,-apple-system,sans-serif" font-size="9" font-weight="800" fill="#FFFFFF" letter-spacing="0.8">${cfg.pill}</text>
  <text x="110" y="190" text-anchor="middle" font-family="system-ui,-apple-system,sans-serif" font-size="7" font-weight="700" fill="#CBD5E1" opacity="0.95" letter-spacing="1.0">${cfg.footer}</text>
  <text x="110" y="203" text-anchor="middle" font-family="system-ui,-apple-system,sans-serif" font-size="10.5" fill="${cfg.accent}" letter-spacing="2.5">${cfg.stars}</text>
</svg>\n`;
}

function buildPortfolioBannerSvg() {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 900 135" width="900" height="135">
  <defs>
    <linearGradient id="bannerBg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#0B1120"/>
      <stop offset="50%" stop-color="#172554"/>
      <stop offset="100%" stop-color="#0F172A"/>
    </linearGradient>
    <linearGradient id="bannerAccent" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#38BDF8"/>
      <stop offset="50%" stop-color="#FDE047"/>
      <stop offset="100%" stop-color="#2DD4BF"/>
    </linearGradient>
  </defs>
  <rect x="2" y="2" width="896" height="131" rx="16" fill="url(#bannerBg)" stroke="url(#bannerAccent)" stroke-width="2.5"/>
  <g opacity="0.12" transform="translate(80, 67)" color="#38BDF8">
    <circle cx="0" cy="0" r="36" fill="none" stroke="currentColor" stroke-width="6"/>
    <circle cx="0" cy="0" r="11" fill="currentColor"/>
    <line x1="0" y1="-46" x2="0" y2="46" stroke="currentColor" stroke-width="5" stroke-linecap="round"/>
    <line x1="-40" y1="-23" x2="40" y2="23" stroke="currentColor" stroke-width="5" stroke-linecap="round"/>
    <line x1="40" y1="-23" x2="-40" y2="23" stroke="currentColor" stroke-width="5" stroke-linecap="round"/>
  </g>
  <g opacity="0.12" transform="translate(820, 67)" color="#2DD4BF">
    <polygon points="0,-42 36,-21 36,21 0,42 -36,21 -36,-21" fill="none" stroke="currentColor" stroke-width="5"/>
    <polygon points="0,-24 21,-12 21,12 0,24 -21,12 -21,-12" fill="currentColor" opacity="0.5"/>
  </g>
  <text x="450" y="38" text-anchor="middle" font-family="system-ui,-apple-system,sans-serif" font-size="11" font-weight="800" fill="#FDE047" letter-spacing="3.2">CLOUD NATIVE MEDELLÍN (CNCF) • KUBECAFÉ</text>
  <text x="450" y="74" text-anchor="middle" font-family="system-ui,-apple-system,sans-serif" font-size="27" font-weight="900" fill="#FFFFFF" letter-spacing="1.2">PORTAFOLIO CLOUD NATIVE &amp; KUBERNETES</text>
  <rect x="260" y="88" width="380" height="2" rx="1" fill="url(#bannerAccent)" opacity="0.85"/>
  <text x="450" y="110" text-anchor="middle" font-family="system-ui,-apple-system,sans-serif" font-size="12" font-weight="700" fill="#93C5FD" letter-spacing="2.2">DE CERO A CAPITÁN EN KUBERNETES</text>
</svg>\n`;
}

function ensureInsigniasSvgs() {
  fs.mkdirSync(INSIGNIAS_DIR, { recursive: true });
  const states = ['completado', 'progreso', 'bloqueado'];
  for (const weekKey of Object.keys(WEEK_METADATA)) {
    for (const state of states) {
      const filePath = path.join(INSIGNIAS_DIR, `${weekKey}-${state}.svg`);
      fs.writeFileSync(filePath, buildModuleBadgeSvg(weekKey, state), 'utf8');
    }
  }
  for (const [key, cfg] of Object.entries(SPECIAL_HEX_BADGES)) {
    const filePath = path.join(INSIGNIAS_DIR, `${key}.svg`);
    fs.writeFileSync(filePath, buildSpecialBadgeSvg(key, cfg), 'utf8');
  }
  fs.writeFileSync(path.join(INSIGNIAS_DIR, 'banner-portafolio.svg'), buildPortfolioBannerSvg(), 'utf8');
}

function syncAllFiles(rawData) {
  ensureInsigniasSvgs();
  const { cleanJsonList, students, instructorsList, officialChallenges } = processAndSortData(rawData);
  fs.writeFileSync(JSON_PATH, JSON.stringify(cleanJsonList, null, 2) + '\n', 'utf8');

  // Generar el README.md de Portafolio Profesional para cada estudiante con carpeta en soluciones-retos/
  for (const s of students) {
    if (s.hasPortfolioDir && s._evalResult) {
      generateStudentPortfolioReadme(s, s._evalResult);
    }
  }

  const md = renderAsistentesMarkdown(students, instructorsList, officialChallenges);
  fs.writeFileSync(MD_PATH, md, 'utf8');
  if (fs.existsSync(README_PATH)) {
    const readme = fs.readFileSync(README_PATH, 'utf8');
    fs.writeFileSync(README_PATH, updateReadmeWithMosaic(students, readme, instructorsList), 'utf8');
  }
  return { cleanJsonList, students, instructorsList, officialChallenges };
}

if (require.main === module) {
  const data = JSON.parse(fs.readFileSync(JSON_PATH, 'utf8'));
  const { students } = syncAllFiles(data);
  const withPortfolio = students.filter(s => s.hasPortfolioDir).length;
  console.log(`✅ ASISTENTES.md, README.md y ${withPortfolio} Portafolios Profesionales actualizados (${students.length} estudiantes).`);
}

module.exports = {
  INSTRUCTORS,
  WEEK_METADATA,
  BITACORA_DROPDOWN_OPTIONS,
  CHALLENGE_VALIDATORS,
  cleanGithubUser,
  isValidGithubUsername,
  sanitizeText,
  sanitizeUrlForMarkdown,
  cleanLinkedin,
  parseExtraSocialLinks,
  discoverOfficialChallenges,
  evaluateUserProgress,
  buildShareLinks,
  buildBitacoraIssueUrl,
  cumpleRetosCertificado,
  botonCertificado,
  generateStudentPortfolioReadme,
  processAndSortData,
  syncAllFiles,
  updateReadmeWithMosaic,
  renderAsistentesMarkdown,
  ensureInsigniasSvgs
};

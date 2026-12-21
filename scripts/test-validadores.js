#!/usr/bin/env node
/**
 * Smoke test para verificar que:
 * 1. discoverOfficialChallenges() detecta las semanas activas sin errores.
 * 2. Ningún archivo roto original en semana-XX/2.reto-roto/ pasa los validadores por error.
 * 3. evaluateUserProgress() ejecuta limpiamente.
 */
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const {
  CHALLENGE_VALIDATORS,
  discoverOfficialChallenges,
  cumpleRetosCertificado,
  botonCertificado,
  evaluateUserProgress
} = require('./generar-asistentes.js');

const ROOT = path.resolve(__dirname, '..');

function readFilesRecursively(dir, baseDir = dir) {
  const results = [];
  if (!fs.existsSync(dir)) return results;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...readFilesRecursively(full, baseDir));
    } else if (entry.isFile() && !/^readme\.md$/i.test(entry.name)) {
      results.push({
        relPath: path.relative(baseDir, full).replace(/\\/g, '/'),
        content: fs.readFileSync(full, 'utf8')
      });
    }
  }
  return results;
}

const official = discoverOfficialChallenges();
for (const weekKey of ['semana-00', 'semana-01', 'semana-02', 'semana-03', 'semana-04', 'semana-05', 'semana-06']) {
  assert(official[weekKey], `Falta descubrir ${weekKey} en discoverOfficialChallenges()`);
}

// Verificar que los archivos rotos originales NO pasen los validadores
const weekDirs = fs
  .readdirSync(ROOT, { withFileTypes: true })
  .filter(d => d.isDirectory() && /^semana-\d+/.test(d.name));

for (const weekKey of Object.keys(CHALLENGE_VALIDATORS)) {
  const dirEntry = weekDirs.find(d => d.name.startsWith(weekKey));
  assert(dirEntry, `No se encontró directorio para ${weekKey}`);
  const retoDir = path.join(ROOT, dirEntry.name, '2.reto-roto');
  const brokenFiles = readFilesRecursively(retoDir);
  assert(brokenFiles.length > 0, `No hay archivos en ${retoDir}`);

  for (const v of CHALLENGE_VALIDATORS[weekKey]) {
    const targetFiles =
      weekKey === 'semana-00' || weekKey === 'semana-06'
        ? brokenFiles.filter(f => f.relPath.startsWith(`${v.id}-`))
        : brokenFiles;
    const passed = v.validate(targetFiles);
    assert.strictEqual(
      passed,
      false,
      `El validador ${weekKey}/${v.name} aprobó un archivo roto original en ${retoDir}`
    );
  }
}

// Simular lo que de verdad sube un estudiante que copia la carpeta del reto sin arreglar nada
// (cp -r ... 2.reto-roto/* a su carpeta): todos los archivos de la semana juntos y con weekPath.
// Probar cada reto aislado no detectaba que el README del reto 02 o el app.py de otros retos
// aprobaran retos rotos de la semana 00.
for (const weekKey of Object.keys(CHALLENGE_VALIDATORS)) {
  const dirEntry = weekDirs.find(d => d.name.startsWith(weekKey));
  const retoDir = path.join(ROOT, dirEntry.name, '2.reto-roto');
  const allFiles = readFilesRecursively(retoDir);
  for (const v of CHALLENGE_VALIDATORS[weekKey]) {
    assert.strictEqual(
      v.validate(allFiles, retoDir),
      false,
      `El validador ${weekKey}/${v.name} aprobó la copia literal de la semana (archivos rotos + README)`
    );
  }
}

// Regresión: archivos que siguen rotos en Docker o en el clúster (comprobado en Kind) y
// arreglos válidos que el bot rechazaba. Cada caso trae su id del informe de pruebas mutantes.
const original = rel => fs.readFileSync(path.join(ROOT, rel), 'utf8');
const S02 = 'semana-02-deployments/2.reto-roto';
const S03 = 'semana-03-services-gateway/2.reto-roto';
const S04 = 'semana-04-configuracion-almacenamiento/2.reto-roto';
const S05 = 'semana-05-operacion-seguridad/2.reto-roto';
const nginxPod = (name, image) =>
  `apiVersion: v1\nkind: Pod\nmetadata:\n  name: ${name}\nspec:\n  containers:\n    - name: web\n      image: ${image}\n      ports:\n        - containerPort: 80\n`;
const REGRESION = [
  ['V02', 'semana-00', '01', false, '01-dockerfile-roto/Dockerfile',
    'FROM nginx:alpine\nLABEL nota="falta daemon off"\nCMD ["nginx"]\n'],
  ['V03', 'semana-00', '03', false, '03-contenedor-como-root/Dockerfile',
    'FROM python:3.12-alpine\nCOPY app.py .\nUSER appuser\nCMD ["python", "app.py"]\n'],
  ['V04', 'semana-00', '04', false, '04-dockerignore-y-archivos-secretos/.dockerignore', '!.env\n'],
  ['V05', 'semana-00', '05', false, '05-puerto-y-host-desalineado/app.py',
    'PORT = 8080\nHOST = "127.0.0.1"\nNO_USADO = "0.0.0.0"\n'],
  ['B07', 'semana-00', '03', false, '03-contenedor-como-root/Dockerfile',
    'FROM python:3.12-alpine\nRUN adduser -u 10001 -S appuser\nUSER appuser\nUSER root\nCMD ["python", "app.py"]\n'],
  ['N01', 'semana-00', '03', true, '03-contenedor-como-root/Dockerfile',
    'FROM python:3.12-alpine\nCOPY app.py .\nUSER nobody\nCMD ["python", "app.py"]\n'],
  ['V06', 'semana-01', '01', false, '01-pod-con-errores.yaml', nginxPod('reto-01-imagen', 'nginx:1.999')],
  ['N02', 'semana-01', '01', true, '01-pod-con-errores.yaml', nginxPod('reto-01-imagen', 'nginx:stable-alpine')],
  ['V07', 'semana-01', '03', false, '03-pod-pendiente-infinito.yaml',
    nginxPod('reto-03-exigente', 'nginx:alpine') + '      resources:\n        requests:\n          memory: "499Gi"\n          cpu: "63"\n'],
  ['B05', 'semana-01', '03', false, '03-pod-pendiente-infinito.yaml',
    nginxPod('reto-03-exigente', 'nginx:alpine') + '      resources:\n        requests:\n          memory: "64Mi"\n          cpu: 64\n'],
  ['V08', 'semana-01', '01', false, '1234.yaml',
    nginxPod('uno-para-todos', 'nginx:alpine') + '      command: ["sh", "-c", "echo hola"]\n'],
  ['V09', 'semana-02', '02', false, '02-deployment-imagen-caida-rollback.yaml',
    original(`${S02}/02-deployment-imagen-caida-rollback.yaml`).replace('image: nginx:version-fantasma-prod-999', 'image: nginx:version-fantasma-prod-998')],
  ['V13', 'semana-02', '04', false, '04-deployment-yaml-identacion.yaml',
    original(`${S02}/04-deployment-yaml-identacion.yaml`).replace(/^apiVersion: v1.*$/m, 'apiVersion: apps/v1')],
  ['V10', 'semana-04', '03', false, '03-pvc-pendiente-storageclass.yaml',
    original(`${S04}/03-pvc-pendiente-storageclass.yaml`)
      .replace('storageClassName: ssd-ultra-inexistente', 'storageClassName: manual')
      .replace('storage: 50Gi', 'storage: 2Gi')],
  ['V11', 'semana-05', '01', false, '01-liveness-probe-ruta-rota.yaml',
    original(`${S05}/01-liveness-probe-ruta-rota.yaml`)
      .replace('path: /ruta-inexistente-999', 'path: /')
      .replace(/port: 80\n(\s+initialDelay)/, 'port: 8081\n$1')],
  ['N03', 'semana-05', '01', true, '01-liveness-probe-ruta-rota.yaml',
    original(`${S05}/01-liveness-probe-ruta-rota.yaml`).replace('path: /ruta-inexistente-999', 'path: /index.html')],
  ['B12', 'semana-05', '02', true, '02-pod-oomkilled-limite-bajo.yaml',
    original(`${S05}/02-pod-oomkilled-limite-bajo.yaml`).replace(/memory: "8Mi"/g, 'memory: "64M"')],
  ['V14', 'semana-05', '03', false, '03-security-context-root-bloqueado.yaml',
    original(`${S05}/03-security-context-root-bloqueado.yaml`).replace('    runAsNonRoot: true', '    runAsNonRoot: true\n    runAsUser: 101')],
  ['V16', 'semana-03', '01', false, '01-service-selector-roto.yaml',
    original(`${S03}/01-service-selector-roto.yaml`).replace('app: barra-equivocada', 'app: kubecafe-barra-rota')],
  ['V17', 'semana-03', '02', false, '02-service-targetport-incorrecto.yaml',
    original(`${S03}/02-service-targetport-incorrecto.yaml`).replace('containerPort: 80', 'containerPort: 8080').replace('targetPort: 9090', 'targetPort: 80')],
  ['V18', 'semana-04', '01', false, '01-configmap-clave-inexistente.yaml',
    original(`${S04}/01-configmap-clave-inexistente.yaml`).replace('key: PRECIO_ESPRESSO', 'key: PRECIO_TINTO').replace('name: menu-precios-cfg\n              key', 'name: cfg-fantasma\n              key')],
  ['V19', 'semana-04', '02', false, '02-secret-base64-roto.yaml',
    'apiVersion: v1\nkind: Secret\nmetadata:\n  name: credenciales-kubecafe\ntype: Opaque\ndata:\n  API_TOKEN: "no-es-base64-valido!!!"\n---\napiVersion: v1\nkind: Pod\nmetadata:\n  name: caja-reto-02\nspec:\n  containers:\n    - name: caja\n      image: busybox:1.36\n      env:\n        - name: TOKEN\n          valueFrom:\n            secretKeyRef:\n              name: credenciales-kubecafe\n              key: API_TOKEN\n'],
  ['V20', 'semana-04', '05', false, '05-configmap-volumen-roto.yaml',
    original(`${S04}/05-configmap-volumen-roto.yaml`).replace('key: menu.html', 'key: pagina.html').replace('name: menu-html-reto-05\n        items', 'name: cfg-que-no-existe\n        items')],
  ['V21', 'semana-03', '04', false, '04-httproute-parentref-roto.yaml',
    original(`${S03}/04-httproute-parentref-roto.yaml`).replace('name: gateway-fantasma', 'name: kubecafe-gateway-otro-inexistente').replace('port: 8080', 'port: 80')],
  ['N05', 'semana-04', '01', true, '01-configmap-clave-inexistente.yaml',
    original(`${S04}/01-configmap-clave-inexistente.yaml`).replace('key: PRECIO_ESPRESSO', 'key: MONEDA')]
];
for (const [id, weekKey, retoId, expected, relPath, content] of REGRESION) {
  const v = CHALLENGE_VALIDATORS[weekKey].find(c => c.id === retoId);
  assert.strictEqual(
    v.validate([{ relPath, content }]),
    expected,
    `${id}: ${weekKey}/${v.name} debería ${expected ? 'aprobar' : 'rechazar'} ${relPath}`
  );
}

// Las reglas semanales reales se prueban arriba. Para probar el cálculo de XP
// aislamos las siete semanas y simulamos una solución por cada reto oficial.
const os = require('os');
const { execFileSync, spawnSync } = require('child_process');
const testUser = 'ci-test-almirante';
const solutionsDir = fs.mkdtempSync(path.join(os.tmpdir(), 'kubecafe-test-'));
const testBase = path.join(solutionsDir, testUser);
const prepare = path.join(ROOT, 'proyecto-final/scripts/preparar-mi-sucursal.sh');
const bonusRegistry = path.join(solutionsDir, 'bonus.json');
const validatorsByWeek = {};
const progress = () => evaluateUserProgress(testUser, official, { solutionsDir, validatorsByWeek, bonusRegistry });
try {
  const registroInicial = progress();
  assert.strictEqual(registroInicial.points, 10);
  for (const [week, ids] of Object.entries(official)) {
    const dir = path.join(testBase, week);
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'bitacora.md'), 'Documentación semanal de las pruebas realizadas en Kubernetes.');
    validatorsByWeek[week] = ids.map(id => {
      fs.writeFileSync(path.join(dir, id + '.txt'), 'solución sintética');
      return { id, validate: files => files.some(f => f.relPath === id + '.txt') };
    });
  }
  // Certificado independiente de las bitácoras, los XP y el proyecto final.
  const completo = progress();
  assert(cumpleRetosCertificado(completo));
  assert.strictEqual(botonCertificado(testUser, completo, solutionsDir), '');
  const id = 'KCF-' + 'A'.repeat(32);
  const dirCert = path.join(solutionsDir, id);
  fs.mkdirSync(dirCert);
  const registro = (estado, publicarBoton) => fs.writeFileSync(
    path.join(dirCert, 'registro.json'), JSON.stringify({ id, usuario: testUser, estado, publicarBoton })
  );
  registro('vigente', true);
  assert.strictEqual(botonCertificado(testUser, completo, solutionsDir), '');
  fs.writeFileSync(path.join(dirCert, 'certificado.pdf'), 'prueba');
  assert(botonCertificado(testUser, completo, solutionsDir).includes(id + '/certificado.pdf'));
  assert.strictEqual(botonCertificado('otro', completo, solutionsDir), '');
  const parcial = { ...completo, points: 1000, totalSolvedChallenges: 31 };
  assert.strictEqual(botonCertificado(testUser, parcial, solutionsDir), '');
  registro('vigente', false);
  assert.strictEqual(botonCertificado(testUser, completo, solutionsDir), '');
  registro('revocado', true);
  assert.strictEqual(botonCertificado(testUser, completo, solutionsDir), '');
  assert.strictEqual(progress().points, 400);
  const pfDir = path.join(testBase, 'proyecto-final');
  execFileSync(prepare, [testUser, pfDir]);
  const evidence = name => path.join(pfDir, 'evidencias', name + '.png');
  const reference = name => path.join(solutionsDir, name + '.png');
  const python = path.join(process.env.VIRTUAL_ENV || path.join(ROOT, '.venv'), 'bin/python');
  execFileSync(fs.existsSync(python) ? python : 'python3', ['-c', `
from PIL import Image
from pathlib import Path
import sys
root = Path(sys.argv[1])
for i, name in enumerate(['sello-capitan-k8s', 'argocd-synced', 'bonus', 'tiny']):
    image = Image.new("RGB", (16, 16) if name == "tiny" else (640, 360), (30, 50, 40 * i))
    image.save(root / (name + ".png"))
    if i == 0:
        image.save(root / "copia.webp", lossless=True)
`, solutionsDir]);
  for (const name of ['sello-capitan-k8s', 'argocd-synced']) {
    fs.copyFileSync(reference(name), evidence(name));
  }
  const values = path.join(pfDir, 'mi-sucursal.yaml');
  const config = 'participant: {ownerGithub: ci-test-almirante}\nhpa: {enabled: true}\n';
  fs.writeFileSync(values, config);
  fs.writeFileSync(path.join(pfDir, 'README.md'),
    [1, 2, 3, 4].map(n => n + '. *Tu respuesta:* ' + 'Explicación de arquitectura con ejemplos concretos. '.repeat(2)).join('\n'));
  fs.writeFileSync(path.join(pfDir, 'bitacora.md'), 'Detalle de las misiones completadas. '.repeat(8));

  const arquitecto = progress();
  assert.strictEqual(arquitecto.points, 650, 'Las capturas obligatorias no acreditan el bonus');
  fs.writeFileSync(evidence('bonus-hpa'), 'png');
  assert.strictEqual(progress().points, 650, 'Rechazar texto con extensión de imagen');
  fs.copyFileSync(reference('tiny'), evidence('bonus-hpa'));
  assert.strictEqual(progress().points, 650, 'Una miniatura no acredita el bonus');
  fs.copyFileSync(evidence('argocd-synced'), evidence('bonus-hpa'));
  assert.strictEqual(progress().points, 650, 'Repetir una evidencia obligatoria no da bonus');
  fs.copyFileSync(reference('bonus'), evidence('bonus-hpa'));
  fs.copyFileSync(evidence('sello-capitan-k8s'), evidence('argocd-synced'));
  assert.strictEqual(progress().points, 400, 'Capturas obligatorias idénticas');
  fs.unlinkSync(evidence('argocd-synced'));
  const webp = path.join(pfDir, 'evidencias/argocd-synced.webp');
  fs.copyFileSync(path.join(solutionsDir, 'copia.webp'), webp);
  assert.strictEqual(progress().points, 400, 'La misma captura en otro formato');
  fs.unlinkSync(webp);
  fs.copyFileSync(reference('argocd-synced'), evidence('argocd-synced'));
  fs.writeFileSync(values, config.replace('hpa: {enabled: true}', '# hpa: {enabled: true}'));
  assert.strictEqual(progress().points, 650, 'Un comentario YAML no activa HPA');
  for (const [feature, capture] of [
    ['gateway: {enabled: true}', 'bonus-gateway'],
    ['monitoring: {serviceMonitor: {enabled: true}}', 'bonus-servicemonitor']
  ]) {
    fs.writeFileSync(values, config.replace('hpa: {enabled: true}', feature));
    assert.strictEqual(progress().points, 650, 'Una captura de HPA no acredita otra opción');
    fs.copyFileSync(reference('bonus'), evidence(capture));
    assert.strictEqual(progress().points, 750, 'Reconocer captura de ' + feature);
    fs.unlinkSync(evidence(capture));
  }
  const log = path.join(pfDir, 'bitacora.md');
  const completeLog = fs.readFileSync(log);
  fs.appendFileSync(log, '\n- Resultado: `...`\n');
  assert.strictEqual(progress().points, 400, 'Bitácora incompleta');
  fs.writeFileSync(log, completeLog);
  const argo = path.join(pfDir, 'argocd-application.yaml');
  const originalArgo = fs.readFileSync(argo, 'utf8');
  for (const [before, after] of [
    ['argoproj.io/v1alpha1', 'v1'], ['Application', 'Deployment'],
    ['name: kubecafe-', 'name: otro-'], ['namespace: argocd', 'namespace: default'],
    ['kubecafe-project', 'default'], ['https://kubernetes.default.svc', 'https://otro'],
    ['namespace: kubecafe-express', 'namespace: default'],
    ['targetRevision: main', 'targetRevision: otra'], ['ref: values', 'ref: otro'],
    ['chart/kubecafe-express', 'chart/otro'], ['mi-sucursal.yaml', 'otro.yaml'],
    ['github.com/' + testUser, 'github.com/otro'], ['prune: true', 'prune: "true"']
  ]) {
    assert(originalArgo.includes(before), before);
    fs.writeFileSync(argo, originalArgo.replace(before, after));
    assert.strictEqual(progress().points, 400, 'Argo CD debe rechazar ' + after);
  }
  fs.writeFileSync(argo, 'spec:\n  sources:\n    - repoURL: https://github.com/ci-test-almirante/Fundamentos-Kubernetes\n');
  assert.strictEqual(progress().points, 400, 'Application incompleta');
  fs.writeFileSync(argo, originalArgo);
  for (const invalid of [config.replace('true', '"true"'), config.replace(testUser, 'otro'),
    config + 'hpa: {enabled: false}\n', config + 'gateway: [']) {
    fs.writeFileSync(values, invalid);
    assert.strictEqual(progress().points, 400, 'YAML inválido o de otro usuario');
  }
  fs.writeFileSync(values, config);
  fs.unlinkSync(evidence('argocd-synced'));
  assert.strictEqual(progress().points, 400, 'Sin captura obligatoria no se otorga XP del proyecto');
  fs.writeFileSync(evidence('argocd-synced'), fs.readFileSync(reference('argocd-synced')).subarray(0, 32));
  assert.strictEqual(progress().hasProyectoFinal, false, 'Rechazar PNG truncado');
  fs.copyFileSync(reference('argocd-synced'), evidence('argocd-synced'));
  const links = {
    video_demo_url: 'https://youtu.be/demo',
    social_post_url: 'https://www.linkedin.com/posts/demo',
    peer_review_url: 'https://github.com/edwinbermudez91/Fundamentos-Kubernetes/pull/1',
    contribucion_pr_url: 'https://github.com/edwinbermudez91/Fundamentos-Kubernetes/pull/2'
  };
  fs.writeFileSync(path.join(pfDir, 'comunidad-bonus.json'), JSON.stringify({ ...links, estado: 'verificado' }));
  fs.writeFileSync(bonusRegistry, '{}');
  assert.strictEqual(progress().points, 750, 'No aceptar autoaprobaciones');
  const verified = Object.fromEntries(Object.entries(links).map(([key, url]) => [key, { url, estado: 'verificado' }]));
  fs.writeFileSync(bonusRegistry, JSON.stringify({ [testUser]: verified }));
  const almirante = progress();
  assert.strictEqual(almirante.hasProyectoFinal, true, 'Debe detectar proyecto-final completo');
  assert.strictEqual(almirante.points, 1000, `Se esperaban 1000 XP para Almirante, obtuvo ${almirante.points}`);
  assert(almirante.rango.includes('Almirante'), `Se esperaba rango Almirante, obtuvo ${almirante.rango}`);
  if (process.argv.includes('--trayectoria')) {
    execFileSync('python3', [path.join(ROOT, 'scripts/ensayar_trayectoria.py')], {
      input: JSON.stringify([registroInicial, completo, arquitecto, almirante]),
      stdio: ['pipe', 'inherit', 'inherit']
    });
  }
} finally {
  fs.rmSync(solutionsDir, { recursive: true, force: true });
}

// Regresión: preparar-mi-sucursal.sh y verificar-proyecto-final.sh sin PyYAML (fallback Ruby + rechazo de claves duplicadas)
const hasRuby = spawnSync('ruby', ['-ryaml', '-rjson', '-e', 'puts 1'], { stdio: 'ignore' }).status === 0;
const hasHelm = spawnSync('helm', ['version', '--short'], { stdio: 'ignore' }).status === 0;
if (hasRuby && hasHelm) {
  const tmpPf = fs.mkdtempSync(path.join(os.tmpdir(), 'k8s-pf-test-'));
  try {
    const pfOut = path.join(tmpPf, 'pf');
    const fakePy = path.join(tmpPf, 'fake-py');
    fs.mkdirSync(fakePy, { recursive: true });
    fs.writeFileSync(path.join(fakePy, 'yaml.py'), 'raise ImportError("simulated missing PyYAML")\n', 'utf8');

    execFileSync(path.join(ROOT, 'proyecto-final', 'scripts', 'preparar-mi-sucursal.sh'), [testUser, pfOut], {
      stdio: 'pipe'
    });
    fs.writeFileSync(path.join(pfOut, 'README.md'), '# Demo\n', 'utf8');
    fs.writeFileSync(path.join(pfOut, 'bitacora.md'), '# Bitácora\n', 'utf8');

    const envNoPyYaml = { ...process.env, PYTHONPATH: fakePy };
    const okRes = spawnSync(
      path.join(ROOT, 'proyecto-final', 'scripts', 'verificar-proyecto-final.sh'),
      ['--borrador', testUser, pfOut],
      { env: envNoPyYaml, encoding: 'utf8' }
    );
    assert.strictEqual(okRes.status, 0, `Fallback Ruby falló: ${okRes.stdout}\n${okRes.stderr}`);

    fs.appendFileSync(path.join(pfOut, 'mi-sucursal.yaml'), 'participant:\n  ownerGithub: dup\n', 'utf8');
    const dupRes = spawnSync(
      path.join(ROOT, 'proyecto-final', 'scripts', 'verificar-proyecto-final.sh'),
      ['--borrador', testUser, pfOut],
      { env: envNoPyYaml, encoding: 'utf8' }
    );
    assert.notStrictEqual(dupRes.status, 0, 'Debe rechazar clave YAML duplicada incluso en fallback Ruby');
    assert((dupRes.stdout + dupRes.stderr).includes('Clave YAML duplicada'), 'Debe reportar Clave YAML duplicada');
  } finally {
    fs.rmSync(tmpPf, { recursive: true, force: true });
  }
}

console.log(
  `✅ Smoke test OK: ${Object.keys(CHALLENGE_VALIDATORS).length} semanas validadas, Proyecto Final/Almirante (1,000 XP) OK, archivos rotos rechazados correctamente.`
);

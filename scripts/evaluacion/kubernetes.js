'use strict';

const {
  stripComments,
  belongsToReto,
  toMiB,
  toCores,
  firstImage,
  isKnownNginxImage,
  hasDeploymentStructure,
  decomment,
  serviceSelectorMatchesWorkload,
  targetPortMatchesContainer,
  envRefResolves,
  secretBase64Valid,
  configMapVolumeResolves,
  pvcFitsPv,
  livenessHitsNginx
} = require('./comunes');

module.exports = {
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
  ]
};

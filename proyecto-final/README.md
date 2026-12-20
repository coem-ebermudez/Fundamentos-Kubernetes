# 🎓 Proyecto Final: KubeCafé Express — *Abre tu sucursal y consigue la insignia Arquitecto K8s* 🥇

> ⬅️ [Anterior: Semana 06](../semana-06-helm/README.md) · 🏠 [Inicio](../README.md) · 🎓 [Certificados](../certificados/README.md)

<p align="center">
  <img src="../recursos/insignias/proyecto-final.svg" width="180" alt="Insignia Proyecto Final: KubeCafé Express — Arquitecto K8s" />
</p>

¡Felicidades por llegar al **Proyecto Final** del workshop **Fundamentos de Kubernetes (7 Semanas)**! 🚀  
Aquí integrarás **todo lo aprendido** en un laboratorio que simula un entorno de producción con **Docker**, **Kind / iximiuz Labs + Cilium**, **Harbor Registry (vía Helm con persistencia y Trivy)**, **PostgreSQL en `StatefulSet` con `StorageClass` dinámico**, **Zero Trust `NetworkPolicy`**, **Helm**, **observabilidad opcional con Prometheus y Grafana** y **GitOps con Argo CD** apuntando a **tu propio Fork de GitHub**.

---

## 🏗️ Arquitectura Completa — Qué Vas a Construir

Antes de ejecutar comandos, entiende el **mapa completo de componentes** que vas a construir e integrar en Kubernetes con estándares de producción (`Zero Trust`, `Pod Security: restricted`, `StatefulSet` y `GitOps`):

<p align="center">
  <img src="./img/arquitectura-kubecafe-express.png" width="900" alt="Arquitectura Cloud Native y GitOps de KubeCafé Express" />
</p>

<details>
<summary><img src="../recursos/insignias/botones/pill-desplegar.svg" height="22" align="absmiddle" alt="Desplegar" /> &nbsp;<b>🗺️ Ver diagrama interactivo detallado (Mermaid)</b></summary>

```mermaid
flowchart TB
    subgraph EXT["🌐 Exterior, Máquina Pivote & GitOps (Fuente de Verdad)"]
        direction LR
        USER["👤 Cliente / Navegador\nNodePort :30080 o Gateway API"]
        DEV["💻 Máquina Local / Pivote\ndocker build & push -> :30002"]
        FORK["🐙 Tu Fork en GitHub\nChart Helm + mi-sucursal.yaml"]
        CI["🛡️ GitHub Actions CI\nhelm lint + Pruebas de Seguridad"]
        FORK -.->|"PR / Push"| CI
    end

    subgraph HARBOR_NS["🐳 Namespace: harbor"]
        HARBOR["🐳 Harbor Registry (Helm)\nDNS interno: harbor.local:30002\nWeb UI: NodePort :30002 · Trivy · PVCs"]
    end

    subgraph ARGO_NS["📦 Namespace: argocd"]
        ARGO["🔄 Argo CD (AppProject aislado)\nMulti-Source · Auto-Sync · Self-Heal"]
    end

    FORK -->|"GitOps Sync"| ARGO

    subgraph K8S["☸️ Namespace: kubecafe-express · Pod Security: restricted · ResourceQuota + LimitRange · NetPol: default-deny-all"]
        direction TB

        subgraph GOV["🔐 Identidad, Configuración y Observabilidad"]
            direction LR
            SA["🪪 ServiceAccount: kubecafe-app-sa\nautomountServiceAccountToken: false"]
            CM["📄 ConfigMap\nPerfil, Ciudad, Bebida, DB Host"]
            SEC["🔑 Secret\nAPI_KEY · INTERNAL_API_KEY · DB_PASSWORD"]
            TEST["🧪 Helm Test Pod (kubecafe-test)\nUID 10001 · RO RootFS"]
            OBS["📊 Prometheus + Grafana (Namespace: monitoring)\nServiceMonitor · Scrape /metrics :30090 / :30300 (Bonus)"]
        end

        subgraph APP["⚙️ Capa de Aplicación (UID 10001 · RO RootFS · Drop ALL · Seccomp RuntimeDefault)"]
            direction LR
            FE["🖥️ Mostrador (Deployment · 2 réplicas · PDB)\nNginx Alpine · :8080\nHeaders OWASP · Inyecta X-API-Key\nBloquea /api/internal/ con 403"]
            API["🧾 Caja (Deployment · 2 réplicas · PDB)\nPython ThreadingHTTPServer · :8000\ninitContainer wait-for-db\n/health · /ready · /metrics"]
            WORKER["👨‍🍳 Barista (Deployment · 1 réplica · HPA opcional)\nPython Worker · Sin puertos\nFOR UPDATE SKIP LOCKED\nAuth: INTERNAL_API_KEY"]
        end

        subgraph DATA["🗄️ Capa de Datos Persistente"]
            direction LR
            DB["🐘 Bodega DB (StatefulSet · Headless Svc)\nPostgreSQL Alpine · :5432\nUID 999 · RO RootFS + emptyDir /tmp y /var/run"]
            VCT[("💾 volumeClaimTemplates\nPVC -> StorageClass Dinámico -> PV")]
        end

        INTRUSO["🚫 Pod Intruso / Pod Privilegiado"]
    end

    ARGO -->|"Aprovisiona y reconcilia"| K8S
    USER -->|"HTTP :30080 -> :8080"| FE
    FE -->|"TCP :8000 + API_KEY\nNetPol Permitido"| API
    WORKER -->|"TCP :8000 + INTERNAL_API_KEY\nNetPol Permitido"| API
    API -->|"TCP :5432 (Único autorizado)\nNetPol Permitido"| DB
    DB --> VCT

    CM -.->|"envFrom"| API
    CM -.->|"envFrom"| WORKER
    SEC -.->|"API_KEY"| FE
    SEC -.->|"envFrom"| API
    SEC -.->|"envFrom"| WORKER
    SEC -.->|"envFrom"| DB
    TEST -.->|"Verifica :8000 y :8080"| API
    TEST -.->|"Verifica /api/inspection"| FE
    OBS -.->|"GET /metrics"| API
    INTRUSO -.->|"❌ Timeout :5432 (NetPol)\n❌ Forbidden (PSS restricted)"| DB
    DEV -->|"docker push (harbor.local:30002)"| HARBOR
    HARBOR -.->|"containerd pull (hosts.toml)"| APP

    style EXT fill:#0f172a,stroke:#334155,color:#f8fafc
    style HARBOR_NS fill:#082f49,stroke:#0284c7,color:#f0f9ff
    style ARGO_NS fill:#431407,stroke:#ea580c,color:#fff7ed
    style K8S fill:#f8fafc,stroke:#334155,color:#0f172a
    style GOV fill:#eff6ff,stroke:#3b82f6,color:#1e3a8a
    style APP fill:#f5f3ff,stroke:#7c3aed,color:#2e1065
    style DATA fill:#ecfdf5,stroke:#059669,color:#064e3b
    style SA fill:#1e40af,stroke:#1d4ed8,color:#fff
    style CM fill:#0f766e,stroke:#0d9488,color:#fff
    style SEC fill:#b45309,stroke:#d97706,color:#fff
    style TEST fill:#047857,stroke:#059669,color:#fff
    style OBS fill:#4338ca,stroke:#4f46e5,color:#fff
    style USER fill:#1e293b,color:#fff
    style DEV fill:#1e293b,color:#fff
    style FORK fill:#1e293b,color:#fff
    style CI fill:#0369a1,color:#fff
    style HARBOR fill:#0369a1,color:#fff
    style ARGO fill:#ea580c,color:#fff
    style FE fill:#0284c7,color:#fff
    style API fill:#7c3aed,color:#fff
    style WORKER fill:#d97706,color:#fff
    style DB fill:#0f766e,color:#fff
    style VCT fill:#16a34a,color:#fff
    style INTRUSO fill:#dc2626,color:#fff

    linkStyle default stroke:#16a34a,stroke-width:2.5px
    linkStyle 17 stroke:#dc2626,stroke-width:3px
```

</details>

### 🧩 Desglose por Componente (Responsabilidad, Seguridad y Objetos K8s)

Las etiquetas de la tabla corresponden a las imágenes base. Consulta el digest SHA-256 exacto en los Dockerfiles de [Mostrador](./app/mostrador/Dockerfile), [Caja](./app/caja/Dockerfile) y [Barista](./app/barista/Dockerfile). Para PostgreSQL, consulta [Compose](./docker-compose.yml) y los [valores de Helm](./chart/kubecafe-express/values.yaml).

| Capa | Componente | Objeto Kubernetes | Imagen base / Runtime | Puerto y Comunicación | Controles de Seguridad y Resiliencia |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Edge / UI** | **🖥️ Mostrador** | `Deployment` (2 réplicas) + `Service (NodePort 30080)` + `PDB` | `nginx:1.31-alpine` | Expone `:8080` → Proxy `/api/` a `caja:8000` | `UID 10001`, `RO RootFS`, headers OWASP (`nosniff`, `DENY`), inyecta `X-API-Key` desde `Secret`, bloquea `/api/internal/` (`403`). |
| **API / Core** | **🧾 Caja** | `Deployment` (2 réplicas) + `Service (ClusterIP)` + `PDB` | `python:3.15-alpine` (`ThreadingHTTPServer`) | Escucha `:8000` → Conecta a `bodega-db:5432` | `UID 10001`, `RO RootFS`, `initContainer` (`wait-for-db`), `startup/readiness/liveness` probes, `hmac.compare_digest`, separación `API_KEY` vs `INTERNAL_API_KEY`, SQL parametrizado. |
| **Worker** | **👨‍🍳 Barista** | `Deployment` (1 réplica) + `HPA` opcional (1–4 réplicas) | `python:3.15-alpine` | Sin puertos expuestos → Consume `caja:8000/internal/*` | `UID 10001`, `RO RootFS`, autenticado con `INTERNAL_API_KEY`, concurrencia sin duplicados (`FOR UPDATE SKIP LOCKED`). |
| **Datos** | **🐘 Bodega DB** | `StatefulSet` + `Headless Service` + `volumeClaimTemplates` | `postgres:16-alpine` | Escucha `:5432` (solo accesible desde `caja`) | `UID 999`, `fsGroup: 999`, `RO RootFS` + `emptyDir` (`/var/run/postgresql`, `/tmp`), persistencia en `PVC → StorageClass → PV`. |
| **Red Zero Trust** | **🧱 NetworkPolicies** | 6 objetos `NetworkPolicy` (Cilium) | Nativo Kubernetes | `default-deny-all` + reglas mínimas por `app` | Solo `caja` llega a `:5432`; solo `mostrador`, `barista` y `test` llegan a `caja:8000`; DNS limitado a `kube-system:53`. |
| **Gobernanza** | **🔐 Identidad & Cuotas** | `ServiceAccount`, `ResourceQuota`, `LimitRange`, `PSS: restricted` | Nativo Kubernetes | Aplica a todo el namespace `kubecafe-express` | `automountServiceAccountToken: false`, límites de CPU/RAM por namespace y rechazo automático de Pods privilegiados/root. |
| **Registry OCI** | **🐳 Harbor (Helm)** | `Deployments` + `StatefulSets` + `PVCs` + `Service (NodePort 30002)` | Harbor + PostgreSQL + Redis + Trivy | DNS interno `harbor.local:30002` (`containerd`) + Web UI por `NodePort :30002` | Proyecto público `kubecafe`, persistencia en `PVC → StorageClass`, escaneo de vulnerabilidades con **Trivy** y acceso HTTP configurado en nodos. |
| **Observabilidad** | **📊 Prometheus + Grafana** | `kube-prometheus-stack` (Helm) + `ServiceMonitor` | Prometheus + Grafana (`NodePort :30090 / :30300`) | Scrape `GET /metrics` de `caja:8000` cada `15s` | `NetworkPolicy` permite scrape solo desde namespace `monitoring` cuando `monitoring.serviceMonitor.enabled: true`. |
| **GitOps & CI** | **🐙 Argo CD + Helm** | `AppProject` + `Application` (Multi-Source) + `Helm Chart` | Argo CD + Helm | Sincroniza tu Fork → `kubecafe-express` | `AppProject` aislado a `kubecafe-express`, `Auto-Sync`, `Self-Heal`, `prune: true`, `helm test` (`kubecafe-test`) y CI en GitHub Actions. |

---

## 🎓 Arquitecto K8s · Rúbrica del proyecto final (+250 XP)

La insignia **Arquitecto K8s** aparece al acreditar el proyecto en tu [ficha de certificado](../certificados/README.md), sin exigir 1.000 XP. Para emitir el certificado necesitas completar los 32 retos semanales y recibir autorización. El **sello Capitán K8s** de la aplicación documenta la inspección técnica. El rango Capitán del portafolio se obtiene con los 32 retos.

Las estrellas indican la dificultad de cada misión. El evaluador acredita **250 XP en una sola entrega aprobada**. Los pesos de las misiones incluyen 200 XP de trabajo técnico y 50 XP de la bitácora obligatoria.

| Misión | Qué demostrar | Peso |
| :--- | :--- | ---: |
| **1 · Sucursal**<br>⭐ | Genera `mi-sucursal.yaml` y `argocd-application.yaml` con tu perfil. | **10 XP** |
| **2 · Contenedores**<br>⭐⭐ | Prueba las tres imágenes con Compose y UID 10001. Caja usa una compilación en varias etapas. | **25 XP** |
| **3 · Harbor y Helm**<br>⭐⭐⭐ | Publica las imágenes en Harbor, despliega con almacenamiento dinámico y ejecuta `helm lint` y `helm test`. | **40 XP** |
| **4 · Resiliencia**<br>⭐⭐⭐⭐ | Escala Barista de 1 a 3 réplicas, recupera los pedidos tras borrar el Pod de PostgreSQL y verifica el bloqueo del puerto 5432. | **55 XP** |
| **5 · GitOps**<br>⭐⭐⭐⭐⭐ | Demuestra la sincronización automática y la autocorrección de Argo CD desde tu fork. | **60 XP** |
| **6 · Entrega**<br>⭐⭐⭐⭐ | Completa la bitácora (50 XP), adjunta las dos capturas, valida la entrega y abre el PR (10 XP restantes). | **60 XP** |

<a id="bonus-comunidad"></a>

### 🚀 Ruta Bonus a los `1.000 XP` (Rango Máximo: 🏆 Almirante K8s)
El registro y los 32 retos suman **330 XP**. Con el proyecto aprobado llegas a **580 XP**. Si también completas las siete bitácoras semanales, alcanzas **650 XP**. Los siguientes bonus permiten llegar a **1.000 XP**. El bonus de producción se suma una sola vez aunque acredites varias funciones.

| Bonus | Qué entregar | Puntos |
| :--- | :--- | :---: |
| **Bonus Producción** | Activar `hpa.enabled: true`, **`monitoring.serviceMonitor.enabled: true`** ([guía Prometheus + Grafana](./observability/install-monitoring.md)) o `gateway.enabled: true` en `mi-sucursal.yaml` + [captura específica](#capturas-del-bonus) | **+100 XP** |
| **Video Demo Completo** | Grabar un video mostrando todo tu proyecto KubeCafé Express funcionando (Kind + Helm + Argo CD) y poner la URL en `comunidad-bonus.json` (`video_demo_url`) | **+100 XP** |
| **Publicación en Redes** | Compartir tu logro en LinkedIn/X/Instagram con `#CloudNativeMedellin` y poner la URL en `comunidad-bonus.json` (`social_post_url`) | **+50 XP** |
| **Peer Review / Ayuda** | Revisar un PR o ayudar en un Issue del repo y registrar la URL en `comunidad-bonus.json` (`peer_review_url`) | **+50 XP** |
| **Contribución PR** | Abrir un PR de mejora al workshop (guía, fix, test o lab) y registrar la URL en `comunidad-bonus.json` (`contribucion_pr_url`) | **+50 XP** |

#### Verificación de los bonus de comunidad

El formulario y el ranking muestran tres estados. Solo **verificado** suma puntos.
**Pendiente** indica que falta revisión y **corregir** indica que debes revisar la evidencia.
Si cambias el enlace se vuelve a evaluar. Una publicación no puntúa dos veces.

- Para una contribución enlaza tu PR en este repositorio. Debe cambiar algún archivo fuera de las entregas de estudiantes.
- Para ayuda entre pares enlaza un PR o issue de otra persona donde hayas comentado o enviado una revisión. La API acredita participación. El equipo revisa la calidad del aporte.
- Para videos y redes usa el enlace HTTPS directo y público. El equipo comprueba autoría, contenido y, en redes, el hashtag antes de acreditar los puntos.
- La verificación en GitHub se ejecuta con el formulario y al sincronizar el ranking. Durante un PR nuevo el bonus puede aparecer pendiente hasta la sincronización. [Guía para revisores](../CONTRIBUTING.md#revisión-de-bonus).

---

## 🧭 Las 6 Misiones Paso a Paso (Guía Detallada)

> [!CAUTION]
> **¡ATENCIÓN — REEMPLAZA `TU-USUARIO-GITHUB` POR TU USUARIO REAL DE GITHUB!**  
> En todos los comandos de esta guía donde veas **`TU-USUARIO-GITHUB`**, debes cambiarlo por tu usuario exacto de GitHub (por ejemplo `ing-ehbc` o `criguex`). Si lo copias literal, comandos como `git add`, `helm` o `kubectl apply` fallarán con `No such file or directory`.

## ![Misión 0](../recursos/insignias/botones/mision-0.svg) Prerrequisitos y Elección de Clúster (`Opción A: Local` vs `Opción B: iximiuz Labs`)

Puedes completar todo el Proyecto Final **en tu computador (Kind)** o **100% online sin instalar nada (iximiuz Labs)**. Elige una de las dos opciones:

#### 🅰️ Opción A — Clúster Local (Kind + Cilium)
Confirma que tienes instaladas las herramientas y tu clúster **Kind con Cilium** activo (el mismo de `semana-01-arquitectura/0.prepara-tu-laboratorio`):

```bash
# 1. Verifica versiones de herramientas
docker --version
kind --version
kubectl version --client
helm version
python3 --version
# Desde la raíz del repositorio, para verificar YAML y capturas
python3 -m venv .venv
.venv/bin/python -m pip install PyYAML Pillow jsonschema
git --version

# 2. Verifica tu clúster Kind, nodos Ready y StorageClass por defecto
kind get clusters
kubectl get nodes -o wide
kubectl get sc

# 3. Confirma que Cilium está corriendo (necesario para NetworkPolicy en Misión 4)
kubectl get pods -n kube-system -l k8s-app=cilium
```

> 💡 **¿Qué debes ver?** Al menos 1 nodo en estado `Ready`, un `StorageClass` marcado como `(default)` (en Kind suele ser `standard`) y los pods de `cilium` en `Running`.

#### 🅱️ Opción B — Clúster Online en iximiuz Labs (Multi-Nodo + Cilium)
Si prefieres no instalar Kubernetes en tu equipo, usa el playground oficial [**Kubernetes Cluster Playground en iximiuz Labs**](https://labs.iximiuz.com/playgrounds/kubernetes-cluster):

<p align="center">
  <img src="./img/iximiuz-k8s-playground.jpg" width="760" alt="Configuración de Kubernetes Cluster Playground en iximiuz Labs con Cilium y containerd" />
</p>

1. En el panel izquierdo del Playground selecciona exactamente:
   - **Networking plugin:** `cilium` *(imprescindible para que funcione la `NetworkPolicy` Zero Trust de Misión 4)*
   - **Container runtime:** `containerd`
   - Haz clic en **`START PLAYGROUND`** *(te crea 4 VMs: `dev-machine` como máquina pivote, `cplane-01`, `node-01` y `node-02`)*.
   *(En la **Misión 3** instalaremos **Harbor Registry vía Helm** dentro del clúster para que los nodos descarguen tus imágenes sin depender de la máquina pivote).*
2. Desde la terminal de **`dev-machine`**, clona tu Fork y verifica el clúster:
   ```bash
   git clone https://github.com/TU-USUARIO-GITHUB/Fundamentos-Kubernetes.git
   cd Fundamentos-Kubernetes
   kubectl get nodes -o wide
   kubectl get pods -n kube-system -l k8s-app=cilium
   kubectl get sc
   ```
3. **Si `kubectl get sc` no muestra ningún `StorageClass` por defecto** (necesario para el `StatefulSet` de PostgreSQL en Misión 3), instala `local-path-provisioner` en 1 comando:
   ```bash
   kubectl apply -f https://raw.githubusercontent.com/rancher/local-path-provisioner/v0.0.30/deploy/local-path-storage.yaml
   kubectl patch storageclass local-path -p '{"metadata": {"annotations":{"storageclass.kubernetes.io/is-default-class":"true"}}}'
   kubectl get sc
   ```
4. **Si `helm` no está preinstalado en `dev-machine`**, instala la última versión oficial de Helm (v4):
   ```bash
   curl -fsSL https://raw.githubusercontent.com/helm/helm/main/scripts/get-helm-4 | bash
   helm version
   ```

---

## ![Misión 1](../recursos/insignias/botones/mision-1.svg) Pon tu Marca Real en el Proyecto (`+10 XP`)

1. **Asegúrate de trabajar sobre tu propio Fork sincronizado** en GitHub (`https://github.com/TU-USUARIO-GITHUB/Fundamentos-Kubernetes`) y de estar en la raíz del repositorio:
   ```bash
   git remote -v
   git pull origin main
   ```

2. **Ejecuta el script generador** con tu usuario exacto de GitHub:
   ```bash
   ./proyecto-final/scripts/preparar-mi-sucursal.sh TU-USUARIO-GITHUB
   ```
   Esto lee automáticamente tu perfil desde `asistentes.json` (nombre, rol, rango, XP y motivación original) y detecta tus semanas completadas en `aportes-comunidad/soluciones-retos/TU-USUARIO-GITHUB/`.

3. **Revisa los archivos generados** en `aportes-comunidad/soluciones-retos/TU-USUARIO-GITHUB/proyecto-final/`:
   - `mi-sucursal.yaml` → valores Helm personalizados con tu perfil, nombre de cafetería, ciudad y bebida estrella.
   - `argocd-application.yaml` → manifiesto GitOps Multi-Source apuntando a **tu Fork**.
   - `README.md` → plantilla con las 4 preguntas técnicas de arquitectura.
   - `bitacora.md` → diario paso a paso de cada misión (**+50 XP**).
   - `comunidad-bonus.json` → plantilla opcional para sumar hasta **+250 XP** de bonus de comunidad (video demo, LinkedIn, peer review, PR).
   - `evidencias/` → carpeta donde guardarás tus capturas `.png`.

4. **Personaliza tu sucursal (opcional):** abre `mi-sucursal.yaml` y ajusta `cafeName`, `city` o `signatureDrink`. Si vas por el **Bonus Producción (+100 XP)**, también puedes activar `hpa.enabled: true`, `monitoring.serviceMonitor.enabled: true` o `gateway.enabled: true`.

---

## ![Misión 2](../recursos/insignias/botones/mision-2.svg) Containeriza tu Cafetería (`+25 XP` · Semana 00)

En esta misión construirás las 3 imágenes endurecidas (Caja con construcción multietapa, Barista y Mostrador), validarás que corren como **usuario no-root (`UID 10001`)** y probarás el flujo completo en local con Docker Compose:

```bash
cd proyecto-final

# 1. Construye las 3 imágenes endurecidas (todas corren como UID 10001 non-root)
docker build -t kubecafe-caja:1.0.0 ./app/caja
docker build -t kubecafe-barista:1.0.0 ./app/barista
docker build -t kubecafe-mostrador:1.0.0 ./app/mostrador
docker images | grep kubecafe

# 2. Verifica que ninguna imagen corre como root (debe mostrar uid=10001)
docker run --rm --entrypoint id kubecafe-caja:1.0.0
docker run --rm --entrypoint id kubecafe-barista:1.0.0
docker run --rm --entrypoint id kubecafe-mostrador:1.0.0

# 3. (Seguridad) Escanea vulnerabilidades en las 3 imágenes con Trivy (también se ejecuta en CI):
# trivy image --severity HIGH,CRITICAL --ignore-unfixed kubecafe-caja:1.0.0
# trivy image --severity HIGH,CRITICAL --ignore-unfixed kubecafe-barista:1.0.0
# trivy image --severity HIGH,CRITICAL --ignore-unfixed kubecafe-mostrador:1.0.0

# 4. Levanta el stack completo (PostgreSQL 16 + Caja + Barista + Mostrador)
docker compose up -d
docker compose ps
```

> 🛡️ **¿Aún no tienes Trivy instalado?** Consulta la [**Guía de Seguridad y Métodos de Instalación de Trivy (`recursos/guia-trivy-seguridad.md`)**](../recursos/guia-trivy-seguridad.md#-métodos-de-instalación) *(también puedes ejecutarlo sin instalar nada usando Docker)*.

5. **Valida el funcionamiento y los controles de seguridad en local:**
   ```bash
   # Inspección de salud y controles de seguridad
   curl -s http://localhost:8080/api/inspection | python3 -m json.tool

   # Verifica que el proxy Nginx bloquea los endpoints internos (/api/internal/* -> 403)
   curl -s -o /dev/null -w "HTTP %{http_code} (esperado: 403)\n" -X POST http://localhost:8080/api/internal/claim

   # Crea un pedido desde la web (http://localhost:8080) o vía curl y observa al Barista procesarlo:
   curl -s -X POST http://localhost:8080/api/orders \
     -H "Content-Type: application/json" \
     -d '{"customer":"Prueba Local","drink":"Tinto Especial"}' | python3 -m json.tool
   docker compose logs --tail=15 kubecafe-barista
   ```

6. **Abre `http://localhost:8080`**, verifica que el pedido pasa de `en_cola ➔ preparando ➔ listo` y luego **apaga Compose** antes de pasar a Kubernetes (para liberar el puerto `8080`):
   ```bash
   docker compose down -v
   ```

---

<a id="mision-3"></a>

## ![Misión 3](../recursos/insignias/botones/mision-3.svg) Registry Harbor (Helm) y Despliegue con `StorageClass` Dinámico (`+40 XP`)

En entornos con máquina pivote (como `dev-machine` en **iximiuz Labs**) o múltiples nodos, las imágenes construidas en Misión 2 solo viven en esa máquina. Para que los nodos del clúster (y luego **Argo CD** en Misión 5) puedan descargarlas siempre, instalaremos **Harbor Registry vía Helm** antes de desplegar nuestra aplicación.

Sigue estos pasos desde la carpeta `proyecto-final/`:

#### 1. Instala Harbor vía Helm y sube tus 3 imágenes:

> [!IMPORTANT]
> **Guía completa de Harbor:** Abre [**`registry/install-harbor.md`**](./registry/install-harbor.md), **ejecuta todos sus pasos** (instalar Harbor con Helm, configurar Docker/`containerd`, subir las 3 imágenes al proyecto público `kubecafe` y actualizar `mi-sucursal.yaml`) y luego **vuelve aquí** para continuar con el despliegue del Helm Chart.

*(Si estás en **Kind local** en un solo nodo y prefieres no instalar Harbor, también puedes cargar las imágenes directamente con `kind load docker-image kubecafe-caja:1.0.0 kubecafe-barista:1.0.0 kubecafe-mostrador:1.0.0 --name "$(kind get clusters | head -n 1)"`).*

#### 2. Valida y despliega el Helm Chart:

> [!CAUTION]
> **Cambia `TU-USUARIO-GITHUB`** en la ruta `-f ../aportes-comunidad/soluciones-retos/TU-USUARIO-GITHUB/proyecto-final/mi-sucursal.yaml` por tu usuario real de GitHub antes de ejecutar los comandos.

> [!NOTE]
> **¡Aún NO actives `monitoring.serviceMonitor.enabled: true` en Misión 3!**  
> Déjalo comentado en `mi-sucursal.yaml` hasta llegar a **Bonus Observabilidad** (después de instalar `kube-prometheus-stack`), porque el CRD `ServiceMonitor` (`monitoring.coreos.com/v1`) se instala junto con Prometheus. Si ya lo activaste y ves `no matches for kind "ServiceMonitor"`, coméntalo temporalmente o agrega `--set monitoring.serviceMonitor.enabled=false` al `helm upgrade`.

```bash
# Valida la sintaxis y el renderizado del Helm Chart con tu mi-sucursal.yaml
helm lint ./chart/kubecafe-express
helm template kubecafe ./chart/kubecafe-express \
  -f ../aportes-comunidad/soluciones-retos/TU-USUARIO-GITHUB/proyecto-final/mi-sucursal.yaml >/dev/null
echo "✅ Chart válido"

# Despliega o actualiza KubeCafé Express (usando las imágenes configuradas en mi-sucursal.yaml)
helm upgrade --install kubecafe ./chart/kubecafe-express \
  --namespace kubecafe-express \
  --create-namespace \
  -f ../aportes-comunidad/soluciones-retos/TU-USUARIO-GITHUB/proyecto-final/mi-sucursal.yaml
```

#### 3. Verifica el despliegue y ejecuta `helm test`:

```bash
# Espera a que el StatefulSet de PostgreSQL y los Deployments estén listos
kubectl rollout status statefulset/kubecafe-bodega-db -n kubecafe-express --timeout=120s
kubectl rollout status deployment/kubecafe-caja -n kubecafe-express --timeout=120s
kubectl rollout status deployment/kubecafe-barista -n kubecafe-express --timeout=120s
kubectl rollout status deployment/kubecafe-mostrador -n kubecafe-express --timeout=120s

# Inspecciona todos los recursos creados (StatefulSet, Pods, PVC->PV->SC, NetPol, PDB, Quota)
kubectl get sts,pods,svc,pvc,pv,sc,netpol,pdb,resourcequota -n kubecafe-express

# 6. Ejecuta la prueba automatizada de Helm (valida /ready, /metrics y /api/inspection bajo NetworkPolicy)
helm test kubecafe -n kubecafe-express
```

7. **Accede a tu sucursal web:**
   - **Opción A — Vía `NodePort` (Linux / iximiuz Labs / Kind con IP directa):**
     ```bash
     export NODE_IP=$(kubectl get nodes -o jsonpath='{.items[0].status.addresses[?(@.type=="InternalIP")].address}')
     export MOSTRADOR_PORT=$(kubectl get svc kubecafe-mostrador -n kubecafe-express -o jsonpath='{.spec.ports[0].nodePort}')
     echo "☕ Mostrador KubeCafé: http://$NODE_IP:$MOSTRADOR_PORT"
     ```
   - **Opción B — Vía `kubectl port-forward` (macOS / Windows con Docker Desktop si `NODE_IP` no es ruteable desde el host):**
     ```bash
     kubectl port-forward svc/kubecafe-mostrador 8080:80 -n kubecafe-express
     # Luego abre http://localhost:8080 en tu navegador
     ```

8. **Verificación visual obligatoria:**
   - Abre la URL del Mostrador y comprueba que aparece **tu nombre, ciudad y bebida estrella**.
   - Revisa que los **6 controles del Sello de Inspección Capitán K8s** estén en verde (`✅`): `Non-Root`, `Read-Only RootFS`, `Zero SA Token`, `PostgreSQL StatefulSet`, `Secret Auth (API + DB)` y `Baristas Activos`.
   - Comprueba también las métricas Prometheus en `/api/metrics` (`kubecafe_db_up 1`, `kubecafe_baristas_active`, `kubecafe_orders_total`).

---

## ![Misión 4](../recursos/insignias/botones/mision-4.svg) Pruebas de Fuego (`+55 XP` · CKA / CKAD / CKS)

Ejecuta las **3 pruebas prácticas** y anota lo observado en tu `bitacora.md`:

#### 1. ⚡ Hora Pico — Escalado en paralelo sin duplicar pedidos

Para practicar el escalado manual, deja `hpa.enabled` en `false`.
Con el HPA activo, el controlador decide las réplicas de Barista a partir del consumo
de CPU y Helm omite `spec.replicas`. Observa el comportamiento con
`kubectl get hpa -n kubecafe-express -w`. La [suite avanzada](../CONTRIBUTING.md#kubernetes-avanzado)
genera carga de CPU controlada para comprobarlo durante una actualización y un rollback.

1. En la web del Mostrador haz clic en **`⚡ Simular Hora Pico (5 pedidos)`** (puedes pulsarlo 2 veces para generar 10 pedidos).
2. Escala los Baristas de `1` a `3` réplicas en caliente:
   ```bash
   kubectl scale deployment kubecafe-barista --replicas=3 -n kubecafe-express
   kubectl get pods -n kubecafe-express -l app=kubecafe-barista -w
   ```
3. Abre los logs combinados de todos los Baristas y verifica que cada pod toma pedidos distintos sin colisiones (`FOR UPDATE SKIP LOCKED` en PostgreSQL):
   ```bash
   kubectl logs -l app=kubecafe-barista -n kubecafe-express --tail=20 --prefix=true
   ```

#### 2. 🐘 Caos en la Bodega — Persistencia real con `StatefulSet` + `PVC`
1. Verifica cuántos pedidos tienes registrados actualmente en tu tablero web.
2. Elimina el Pod de PostgreSQL en pleno funcionamiento:
   ```bash
   kubectl delete pod kubecafe-bodega-db-0 -n kubecafe-express
   kubectl wait --for=condition=Ready pod/kubecafe-bodega-db-0 -n kubecafe-express --timeout=90s
   kubectl get pod,pvc -n kubecafe-express -l app=kubecafe-bodega-db
   ```
3. Recarga la URL de tu Mostrador (`http://$NODE_IP:$MOSTRADOR_PORT` o `http://localhost:8080` si usas `port-forward`): el `StatefulSet` recreó **`kubecafe-bodega-db-0`** con la misma identidad de red y re-adjuntó el mismo `PVC`, por lo que **ningún pedido se perdió**.

#### 3. 🧱 Zero Trust — `NetworkPolicy` bloqueando acceso a la BD (`:5432`) y endpoints internos
1. Intenta conectarte a PostgreSQL directamente desde un Pod intruso en el mismo namespace (debe expirar por timeout gracias a `default-deny-all` + `allow-caja-to-db-only`):
   ```bash
   kubectl run intruso --rm -i --restart=Never --image=busybox:1.36 -n kubecafe-express -- \
     sh -c "nc -zv -w 3 kubecafe-bodega-db 5432 || echo '✅ Bloqueado por NetworkPolicy'"
   ```
2. Confirma también que el proxy del Mostrador bloquea cualquier intento externo hacia `/api/internal/claim` (debe devolver `HTTP 403`):
   ```bash
   curl -s -o /dev/null -w "HTTP %{http_code} (esperado: 403)\n" \
     -X POST "http://${NODE_IP:-localhost}:${MOSTRADOR_PORT:-8080}/api/internal/claim"
   ```

#### 4. 🛡️ Sello `Pod Security Standards: restricted` (Nivel CKS)
Todos los Pods de KubeCafé Express (`caja`, `barista`, `mostrador`, `bodega-db` y `test-connection`) cumplen el estándar más estricto de Kubernetes (**`restricted`**): `runAsNonRoot: true`, `allowPrivilegeEscalation: false`, `readOnlyRootFilesystem: true`, `capabilities.drop: ["ALL"]` y `seccompProfile: RuntimeDefault`.

Verifica que tu namespace cumple y **bloquea Pods inseguros a nivel de Admission Controller**:
```bash
# 1. Activa Pod Security Standards en modo 'restricted' sobre el namespace
kubectl label namespace kubecafe-express \
  pod-security.kubernetes.io/enforce=restricted \
  pod-security.kubernetes.io/audit=restricted \
  pod-security.kubernetes.io/warn=restricted \
  --overwrite

# 2. Confirma las etiquetas aplicadas (no debe emitir ningún warning sobre los Pods existentes)
kubectl get namespace kubecafe-express --show-labels

# 3. Prueba positiva: verifica que helm test sigue pasando en verde bajo modo restricted
helm test kubecafe -n kubecafe-express

# 4. Prueba negativa (CKS): intenta lanzar un Pod privilegiado/root -> el API Server DEBE rechazarlo
kubectl run pod-inseguro --image=busybox:1.36 -n kubecafe-express \
  --overrides='{"spec":{"containers":[{"name":"pod-inseguro","image":"busybox:1.36","command":["sleep","30"],"securityContext":{"privileged":true,"runAsUser":0}}]}}' \
  -- sleep 30 || echo "✅ Rechazado correctamente por Pod Security Admission (restricted)"
```
> 💡 **Resultado esperado en el paso 4:** `Error from server (Forbidden): pods "pod-inseguro" is forbidden: violates PodSecurity "restricted:latest": privileged ...` seguido de `✅ Rechazado correctamente por Pod Security Admission (restricted)`.

---

## ![Misión 5](../recursos/insignias/botones/mision-5.svg) Aprovisionamiento GitOps con Argo CD desde tu Fork (`+60 XP`)

En esta misión cederás el control del despliegue a **Argo CD** para que **tu propio Fork de GitHub** sea la única fuente de verdad.

> [!IMPORTANT]
> **Verifica que tus imágenes apunten a Harbor en `mi-sucursal.yaml` antes de hacer `git push`:**
> Argo CD lee `mi-sucursal.yaml` directamente desde GitHub. Si completaste [**`registry/install-harbor.md`**](./registry/install-harbor.md) en Misión 3, confirma que `mi-sucursal.yaml` ya tiene `image.repository` apuntando a `harbor.local:30002/kubecafe/kubecafe-*` *(con `image:` anidado dentro del `barista:` existente, sin duplicar la clave)* y que el proyecto `kubecafe` en Harbor es **público**. Si usas Kind local sin Harbor, confirma que ejecutaste `kind load docker-image ...`.

#### 1. Sube tu carpeta de proyecto final a tu Fork
*(Argo CD lee desde GitHub, no desde tu disco local)*:

<details>
<summary><img src="../recursos/insignias/botones/pill-desplegar.svg" height="22" align="absmiddle" alt="Desplegar" /> &nbsp;<b>🔐 ¿Estás en iximiuz Labs (<code>dev-machine</code>) y Git te pide usuario/contraseña? Autentícate en 15 seg sin crear tokens</b></summary>
<br>

1. Instala GitHub CLI (`gh`) si aún no está instalado:
   ```bash
   command -v gh >/dev/null || (sudo apt-get update && sudo apt-get install -y gh)
   ```
2. Inicia el flujo por navegador:
   ```bash
   gh auth login -h github.com -p https --web
   ```
   - Si pregunta `Authenticate Git with your GitHub credentials?` escribe **`Y`** y presiona `Enter`.
   - En pantalla aparecerá un código temporal de 8 caracteres (ej. **`1234-ABCD`**). **Cópialo**.
3. Abre en el navegador de tu computador: **[`https://github.com/login/device`](https://github.com/login/device)**
4. Pega el código de 8 caracteres, haz clic en **Continue** y luego en **Authorize github**.
5. De vuelta en la terminal de `dev-machine`, enlaza Git con `gh` y configura tu identidad de commit:
   ```bash
   gh auth setup-git
   git config user.name "TU-USUARIO-GITHUB"
   git config user.email "tu-correo@ejemplo.com"
   ```
*(Al apagar el playground la VM temporal se destruye automáticamente; si deseas revocar el acceso antes, puedes hacerlo en GitHub → Settings → Applications → Authorized OAuth Apps).*

</details>

> [!CAUTION]
> **¡No copies `TU-USUARIO-GITHUB` literal!** Reemplázalo por tu usuario real de GitHub en `git add aportes-comunidad/soluciones-retos/<TU-USUARIO>/proyecto-final/`. Si tu Fork remoto tiene commits nuevos, ejecuta `git pull --rebase origin main` antes de `git push`.

```bash
# Vuelve a la raíz del repositorio (en Misión 2 entraste a proyecto-final/)
cd "$(git rev-parse --show-toplevel)"
git status
git add aportes-comunidad/soluciones-retos/TU-USUARIO-GITHUB/proyecto-final/
git commit -m "feat(proyecto-final): inicializar mi sucursal KubeCafé Express"
git pull --rebase origin main
git push origin main
```
> 💡 Si estás trabajando en una rama distinta a `main`, cambia `targetRevision: main` por el nombre de tu rama dentro de `argocd-application.yaml` antes de aplicarlo.

#### 2. Limpia el release manual de Helm
*(Recomendado para una adopción limpia por Argo CD; el `PVC` del `StatefulSet` no se borra al desinstalar el release, por lo que tus datos pueden persistir si reutilizas el namespace).*
```bash
helm uninstall kubecafe -n kubecafe-express
```

#### 3. Instala Argo CD, conecta tu Fork y ejecuta las pruebas GitOps

> [!IMPORTANT]
> **Guía completa de Argo CD:** Abre [**`gitops/install-argocd.md`**](./gitops/install-argocd.md), **ejecuta todos sus pasos** (instalar Argo CD + CRDs con `--server-side`, exponer `NodePort` HTTP `80` con `server.insecure: "true"`, aplicar `AppProject` + `Application` y validar las 2 pruebas `Auto-Sync` y `Self-Heal`) y luego **vuelve aquí** para continuar con la **Misión 6**.

---

## ![Observabilidad](../recursos/insignias/botones/mision-obs.svg) Monitoreo en Tiempo Real (`+100 XP` Bonus Producción)

Conecta tu sucursal **KubeCafé Express** a un stack real de observabilidad con **Prometheus** y **Grafana** para monitorear en tiempo real los pedidos (`kubecafe_orders_total`), baristas activos (`kubecafe_baristas_active`) y estado de PostgreSQL (`kubecafe_db_up`).

> [!IMPORTANT]
> **Guía completa de Observabilidad:** Abre [**`observability/install-monitoring.md`**](./observability/install-monitoring.md), **ejecuta todos sus pasos** (instalar `kube-prometheus-stack` vía Helm en el namespace `monitoring`, activar `monitoring.serviceMonitor.enabled: true` en `mi-sucursal.yaml`, verificar el target `UP` en Prometheus y crear tu dashboard en Grafana) y luego **vuelve aquí** para continuar con la **Misión 6**.

---

<a id="mision-6"></a>

## ![Misión 6](../recursos/insignias/botones/mision-6.svg) Evidencias, bitácora, validación y PR (`+60 XP`)

#### Validación de Argo CD

Conserva el nombre `kubecafe-<usuario en minúsculas>` y el namespace `argocd` de la plantilla.
El verificador local usa el esquema de Application de Argo CD v3.2.0 y comprueba el proyecto
`kubecafe-project`, el destino `https://kubernetes.default.svc` en `kubecafe-express`,
el chart `proyecto-final/chart/kubecafe-express`, el release `kubecafe` y la referencia
`$values` a tu propio archivo. Usa la misma revisión del fork en todas las fuentes.
Puedes añadir la carpeta `observabilidad` de tu entrega como tercera fuente.
La validación local no comprueba que la rama exista ni que la aplicación esté sincronizada.

#### Capturas del bonus

Guarda en `evidencias/` una captura adicional que corresponda a la opción activada.
El bonus de 100 XP se otorga una sola vez. Sin esta captura puedes completar la entrega base.

| Opción | Archivo |
| --- | --- |
| HPA | `bonus-hpa.png` |
| ServiceMonitor | `bonus-servicemonitor.png` o `bonus-grafana-dashboard.png` |
| Gateway API | `bonus-gateway.png` |

Cada captura debe tener al menos 320 × 180 píxeles (también en vertical).
Si las dos obligatorias son idénticas, la entrega queda pendiente. Si reutilizas una
obligatoria para el bonus, conservas la entrega base pero no sumas ese bonus.
Se comparan los píxeles decodificados, incluso al cambiar de nombre o de formato sin pérdidas.
El verificador decodifica cada captura y comprueba que el formato coincida con su extensión
(`.png`, `.jpg`, `.jpeg` o `.webp`). El contenido de la captura se revisa manualmente.

#### Entrega obligatoria

El README y la bitácora deben superar los 200 caracteres cada uno. Completa las cuatro
respuestas y todos los campos de la bitácora. El ranking concede los 250 XP cuando
el verificador en modo entrega aprueba el conjunto, incluidas las dos capturas.

1. **Toma las 2 capturas obligatorias** y guárdalas dentro de `aportes-comunidad/soluciones-retos/TU-USUARIO-GITHUB/proyecto-final/evidencias/`:
   - En tu Mostrador, haz clic en **`📸 Modo Certificado`** y guarda la captura como **`evidencias/sello-capitan-k8s.png`**.
   - En la UI de Argo CD mostrando tu app en verde (`Synced & Healthy`), guarda la captura como **`evidencias/argocd-synced.png`**.

2. **Completa tu documentación técnica:**
   - Responde las **4 preguntas de arquitectura** en `aportes-comunidad/soluciones-retos/TU-USUARIO-GITHUB/proyecto-final/README.md` (reemplazando todos los `...`).
   - Completa tu **bitácora paso a paso** en `aportes-comunidad/soluciones-retos/TU-USUARIO-GITHUB/proyecto-final/bitacora.md` (**+50 XP**).
   - *(Opcional — Ruta a `1.000 XP` / 🏆 Almirante K8s)*: rellena las URLs reales en `comunidad-bonus.json` (`video_demo_url`, `social_post_url`, `peer_review_url`, `contribucion_pr_url`) y adjunta captura del Bonus Producción en `evidencias/` si activaste HPA, **Observabilidad ([guía Prometheus + Grafana](./observability/install-monitoring.md))** o Gateway API.

3. **Ejecuta el validador automático** antes de abrir tu PR *(cambia `TU-USUARIO-GITHUB` por tu usuario)*:
   ```bash
   cd "$(git rev-parse --show-toplevel)"
   ./proyecto-final/scripts/verificar-proyecto-final.sh TU-USUARIO-GITHUB
   ```
   Asegúrate de que muestre `🏆 ¡Validación completada!` sin errores ni avisos pendientes.
   Mientras sigues trabajando puedes correrlo con `--borrador` (los pendientes de entrega generan avisos, pero los archivos obligatorios ausentes siguen causando errores). Sin esa bandera es el modo entrega: bitácora, las 4 respuestas y las 2 capturas (`sello-capitan-k8s` y `argocd-synced`) son obligatorias, y `repoURL` debe ser de tu Fork (`github.com/TU-USUARIO-GITHUB/`).

4. **Sube tus cambios finales a tu Fork y abre el Pull Request** hacia `main` en `edwinbermudez91/Fundamentos-Kubernetes`:

   > [!CAUTION]
   > **Reemplaza `TU-USUARIO-GITHUB`** por tu usuario real de GitHub en las dos líneas siguientes antes de ejecutar.

   ```bash
   cd "$(git rev-parse --show-toplevel)"
   git add aportes-comunidad/soluciones-retos/TU-USUARIO-GITHUB/proyecto-final/
   git commit -m "feat(proyecto-final): entrega completa KubeCafé Express - @TU-USUARIO-GITHUB"
   git pull --rebase origin main
   git push origin main
   ```

5. **Comparte tu logro en LinkedIn** (puedes copiar y adaptar esta plantilla):

> ☕ **¡Abrí mi propia sucursal Cloud Native en Kubernetes!**  
> Completé el Proyecto Final **KubeCafé Express** del workshop **Fundamentos de Kubernetes (7 Semanas)** con **@Cloud Native Colombia (Armenia, Bogota, Cali, Medellin)**<br>
> ✅ 3 microservicios containerizados (`UID 10001`, compilación en varias etapas para Caja)<br>
> ✅ PostgreSQL en `StatefulSet` con `StorageClass` dinámico y `initContainer`  
> ✅ Zero Trust con `NetworkPolicy`, `readOnlyRootFilesystem`, `PDB` y `/metrics` Prometheus  
> ✅ Aprovisionado con **Helm** y **GitOps en Argo CD (`Auto-Sync` + `Self-Heal`)** desde mi Fork  
> 🔗 Mi Fork y bitácora: `https://github.com/TU-USUARIO-GITHUB/Fundamentos-Kubernetes`  
> #Kubernetes #DevOps #CloudNative #ArgoCD #Helm #Docker #SRE

---

## 🛟 Troubleshooting Rápido

| Síntoma | Causa más común | Solución rápida |
| :--- | :--- | :--- |
| `ImagePullBackOff` | Las imágenes quedaron solo en la máquina pivote (`dev-machine`) o faltó configurar Harbor / `containerd` | Sigue [**`registry/install-harbor.md`**](./registry/install-harbor.md) (Harbor vía Helm + `hosts.toml` en los nodos + proyecto `kubecafe` público + `mi-sucursal.yaml`). En Kind local sin Harbor, usa `kind load` |
| `kubecafe-bodega-db-0` en `Pending` | El clúster no tiene `StorageClass` por defecto | Revisa `kubectl get sc` y define `database.storageClassName` en `mi-sucursal.yaml` |
| `pod/kubecafe-caja` espera en `Init:0/1` | PostgreSQL aún está inicializando la BD | Espera ~20s o revisa `kubectl logs kubecafe-bodega-db-0 -n kubecafe-express` |
| No abre `http://$NODE_IP:30080` en macOS/Windows | Docker Desktop no rutea directamente la IP interna del nodo Kind | Usa `kubectl port-forward svc/kubecafe-mostrador 8080:80 -n kubecafe-express` y abre `http://localhost:8080` |
| Pod `intruso` sí conecta al puerto `5432` | Tu clúster Kind usa `kindnet` (no soporta `NetworkPolicy`) | Usa el clúster con **Cilium** de `semana-01-arquitectura/0.prepara-tu-laboratorio` |
| `verificar-proyecto-final.sh` dice `Falta PyYAML` | Python local no tiene el paquete `pyyaml` | Desde la raíz, usa el entorno de los prerrequisitos y ejecuta `.venv/bin/python -m pip install PyYAML Pillow jsonschema` |
| `no matches for kind "ServiceMonitor"` | Activaste `monitoring.serviceMonitor.enabled: true` antes de instalar Prometheus | Déjalo comentado en `mi-sucursal.yaml` (o usa `--set monitoring.serviceMonitor.enabled=false`) hasta completar [**`observability/install-monitoring.md`**](./observability/install-monitoring.md) |
| Argo CD muestra `ComparisonError` | No hiciste `git push` de `mi-sucursal.yaml` a tu Fork o la rama no es `main` | Verifica `repoURL` y `targetRevision` en `argocd-application.yaml` y haz `git push` |
| Argo CD queda `OutOfSync` tras Misión 3 | Quedaron anotaciones del release manual de Helm | Ejecuta `helm uninstall kubecafe -n kubecafe-express` y vuelve a hacer **Sync** en Argo CD |

---

<div align="center">

⬅️ [Anterior: Semana 06](../semana-06-helm/README.md) · 🏠 [Inicio](../README.md) · 🎓 [Certificados](../certificados/README.md)

</div>

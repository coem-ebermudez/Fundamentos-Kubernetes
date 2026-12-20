# 🐙 Guía Paso a Paso: Aprovisionamiento GitOps con Argo CD

En esta guía aprenderás a configurar **Argo CD** en tu clúster Kind para que **tu propio Fork de GitHub** sea la fuente única de verdad de tu sucursal **KubeCafé Express**.

---

## 1️⃣ Instalar Argo CD en el Clúster Kind

```bash
# 1. Crear el namespace e instalar los manifiestos oficiales estables de Argo CD
kubectl create namespace argocd --dry-run=client -o yaml | kubectl apply -f -
kubectl apply --server-side --force-conflicts -n argocd -f https://raw.githubusercontent.com/argoproj/argo-cd/stable/manifests/install.yaml

# 2. Esperar a que los componentes principales estén disponibles
kubectl wait --for=condition=Available deployment/argocd-server -n argocd --timeout=5m
kubectl wait --for=condition=Available deployment/argocd-repo-server -n argocd --timeout=3m
kubectl get pods -n argocd
```

## 2️⃣ Exponer Argo CD con `NodePort` (Puerto HTTP) y Obtener la Contraseña Inicial

> [!IMPORTANT]
> **Usa el puerto HTTP (`80`) con `server.insecure: "true"`, no el HTTPS (`443`).**
> El proxy de iximiuz (`Expose HTTP(S) Ports`) termina TLS por fuera y reenvía **HTTP** hacia tu clúster. Si expones el puerto `443` o dejas `argocd-server` redirigiendo HTTP → HTTPS, verás **`ERR_TOO_MANY_REDIRECTS`**.

```bash
# 1. Habilitar modo HTTP en argocd-server (evita redirección en bucle detrás del proxy)
kubectl patch configmap argocd-cmd-params-cm -n argocd --type merge -p '{"data":{"server.insecure":"true"}}'
kubectl rollout restart deployment argocd-server -n argocd
kubectl rollout status deployment argocd-server -n argocd

# 2. Cambiar el Service argocd-server a NodePort
kubectl patch svc argocd-server -n argocd -p '{"spec": {"type": "NodePort"}}'

# 3. Obtener la IP del nodo y el NodePort del puerto HTTP (80, NO 443)
export NODE_IP=$(kubectl get nodes -o jsonpath='{.items[0].status.addresses[?(@.type=="InternalIP")].address}')
export ARGO_PORT=$(kubectl get svc argocd-server -n argocd -o jsonpath='{.spec.ports[?(@.port==80)].nodePort}')
echo "🐙 Argo CD UI: http://$NODE_IP:$ARGO_PORT (NodePort HTTP: $ARGO_PORT)"

# 4. Obtener la contraseña inicial del usuario 'admin'
kubectl -n argocd get secret argocd-initial-admin-secret \
  -o jsonpath="{.data.password}" | base64 -d; echo
```
Abre **`http://$NODE_IP:$ARGO_PORT`** desde el navegador Firefox del playground o expón el puerto **`ARGO_PORT`** (el de HTTP `80`) en **Expose HTTP(S) Ports**, e inicia sesión con usuario **`admin`** y la contraseña obtenida.

---

## 3️⃣ Conectar tu Fork con Argo CD (Multi-Source)

> [!IMPORTANT]
> **Antes de aplicar tu `Application`, verifica tus imágenes para evitar `ImagePullBackOff`:**
> 1. **Con Harbor Registry (recomendado en iximiuz Labs / multi-nodo):** confirma que completaste [**`registry/install-harbor.md`**](../registry/install-harbor.md), que `mi-sucursal.yaml` apunta a `harbor.local:30002/kubecafe/kubecafe-*` *(sin duplicar `barista:`)* y que hiciste `git push` a **tu propio Fork**.
> 2. **En Kind (Local sin Harbor):** confirma que cargaste las imágenes en el clúster con `kind load docker-image kubecafe-caja:1.0.0 kubecafe-barista:1.0.0 kubecafe-mostrador:1.0.0 --name "$KIND_CLUSTER"`.

```bash
# 1. Aplicar el AppProject restrictivo de KubeCafé
kubectl apply -f proyecto-final/gitops/argocd-project.yaml

# 2. Aplicar tu Application personalizado (generado por preparar-mi-sucursal.sh)
kubectl apply -f aportes-comunidad/soluciones-retos/<TU-USUARIO>/proyecto-final/argocd-application.yaml

# 3. Ver el estado de sincronización (debe llegar a Synced / Healthy)
kubectl get applications -n argocd
```

> 💡 **¿Estás probando en local antes de hacer merge a `main`?**  
> Solo cambia `targetRevision: main` por el nombre de tu rama en `argocd-application.yaml` y vuelve a aplicar.

---

## 4️⃣ Las 2 Pruebas Mágicas de GitOps

### Prueba A: Auto-Sync (Cambio declarativo desde tu Fork)
1. Edita `aportes-comunidad/soluciones-retos/<TU-USUARIO>/proyecto-final/mi-sucursal.yaml` y cambia:
   ```yaml
   barista:
     replicaCount: 3
   ```
2. Haz `git add`, `git commit` y `git push` a **tu Fork**.
3. En la UI de Argo CD haz clic en **Refresh** (o espera el polling de ~3 min) ➔ verás cómo Argo CD escala automáticamente `kubecafe-barista` a **3 Pods** sin usar `kubectl` ni `helm`.

### Prueba B: Self-Heal (Protección contra cambios manuales)
1. Simula que alguien borra por error el Deployment del Mostrador directamente en el clúster:
   ```bash
   kubectl delete deployment kubecafe-mostrador -n kubecafe-express
   ```
2. Observa en la UI de Argo CD y con `kubectl get pods -n kubecafe-express -w`:  
   Gracias a **`selfHeal: true`**, Argo CD detecta el desvío (`OutOfSync`) y **recrea automáticamente** `kubecafe-mostrador` en segundos.

---

## ⬅️ Siguiente paso: Volver al Proyecto Final (Misión 6)

Una vez hayas validado **Auto-Sync** y **Self-Heal** en Argo CD (`Synced & Healthy`), vuelve a la guía principal para tomar tus capturas, completar tu bitácora y abrir tu Pull Request:

- 👉 [**Volver a Misión 6 en `proyecto-final/README.md`**](../README.md#mision-6)

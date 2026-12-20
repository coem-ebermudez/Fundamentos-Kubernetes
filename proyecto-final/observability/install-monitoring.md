# 📊 Guía Paso a Paso: Observabilidad con Prometheus y Grafana

Tu microservicio **Caja** ya expone métricas en formato Prometheus en `/metrics` (`kubecafe_db_up`, `kubecafe_baristas_active`, `kubecafe_orders_total`), y el Helm Chart de `kubecafe-express` incluye un **`ServiceMonitor`** listo para activarse.

En esta guía instalarás **`kube-prometheus-stack`** (Prometheus + Grafana) mediante **Helm** en el namespace `monitoring` y conectarás las métricas en tiempo real de tu sucursal KubeCafé Express.

---

## 1️⃣ Instalar Prometheus y Grafana vía Helm (`kube-prometheus-stack`)

```bash
# 1. Agregar el repositorio oficial de Prometheus Community
helm repo add prometheus-community https://prometheus-community.github.io/helm-charts
helm repo update

# 2. Crear el namespace monitoring
kubectl create namespace monitoring --dry-run=client -o yaml | kubectl apply -f -

# 3. Instalar Prometheus + Grafana (NodePort :30090 y :30300, optimizado para laboratorio)
helm upgrade --install monitoring prometheus-community/kube-prometheus-stack \
  --namespace monitoring \
  --set alertmanager.enabled=false \
  --set kubeControllerManager.enabled=false \
  --set kubeEtcd.enabled=false \
  --set kubeProxy.enabled=false \
  --set kubeScheduler.enabled=false \
  --set prometheus.service.type=NodePort \
  --set prometheus.service.nodePort=30090 \
  --set prometheus.prometheusSpec.serviceMonitorSelectorNilUsesHelmValues=false \
  --set grafana.adminPassword="KubeCafe2026!" \
  --set grafana.service.type=NodePort \
  --set grafana.service.nodePort=30300

# 4. Esperar a que Prometheus y Grafana estén disponibles (~2-3 min)
kubectl wait --for=condition=Available deployment/monitoring-grafana -n monitoring --timeout=5m
kubectl get pods,svc -n monitoring
```

> 💡 **¿Por qué esos flags?**  
> - `serviceMonitorSelectorNilUsesHelmValues=false` permite descubrir automáticamente `kubecafe-caja-monitor` aunque no tenga la etiqueta `release: monitoring`.  
> - Desactivar `kubeControllerManager`, `kubeEtcd`, `kubeProxy` y `kubeScheduler` evita falsos `DOWN` (`connection refused`) en **Status → Targets**, ya que en Kind / iximiuz Labs el Control Plane enlaza sus métricas solo en `127.0.0.1`.

---

## 2️⃣ Activar `ServiceMonitor` en `mi-sucursal.yaml`

Edita `aportes-comunidad/soluciones-retos/TU-USUARIO-GITHUB/proyecto-final/mi-sucursal.yaml` y agrega al final:

```yaml
monitoring:
  serviceMonitor:
    enabled: true
    interval: "15s"
```

> 🛡️ **NetworkPolicy Zero Trust automática:** al activar `monitoring.serviceMonitor.enabled: true`, el Chart habilita automáticamente el ingreso desde el namespace `monitoring` hacia `kubecafe-caja:8000` sin abrir otros puertos ni namespaces.

Aplica el cambio según tu flujo actual:
- **Si ya conectaste Argo CD (Misión 5):** haz `git add`, `git commit` y `git push` a tu Fork (Argo CD sincronizará el `ServiceMonitor` y la `NetworkPolicy` automáticamente).
- **Si estás desplegando directo con Helm:**
  ```bash
  helm upgrade --install kubecafe ./proyecto-final/chart/kubecafe-express \
    --namespace kubecafe-express \
    -f aportes-comunidad/soluciones-retos/TU-USUARIO-GITHUB/proyecto-final/mi-sucursal.yaml
  ```

Verifica que el `ServiceMonitor` quedó creado:
```bash
kubectl get servicemonitor -n kubecafe-express
```

---

## 3️⃣ Verificar Métricas en Prometheus y Grafana

Obtén la IP del nodo para abrir ambas interfaces web *(o expón los puertos `30090` y `30300` en **Expose HTTP(S) Ports** si estás en iximiuz Labs)*:

```bash
export NODE_IP=$(kubectl get nodes -o jsonpath='{.items[0].status.addresses[?(@.type=="InternalIP")].address}')
echo "🔥 Prometheus: http://$NODE_IP:30090"
echo "📊 Grafana:    http://$NODE_IP:30300 (usuario: admin / pass: KubeCafe2026!)"
```

1. **En Prometheus (`:30090`):**
   - Ve a **Status → Targets** y confirma que `serviceMonitor/kubecafe-express/kubecafe-caja-monitor/0` aparece en estado **`UP`**.
   - En **Graph**, consulta las métricas en vivo:
     - `kubecafe_db_up`
     - `kubecafe_baristas_active`
     - `kubecafe_orders_total`
2. **En Grafana (`:30300`):**
   - Inicia sesión con `admin` / `KubeCafe2026!` (el Data Source `Prometheus` ya viene preconfigurado).
   - Crea un dashboard con 3 paneles para `kubecafe_orders_total`, `kubecafe_baristas_active` y `kubecafe_db_up` *(o importa el dashboard oficial de Kubernetes ID `15760`)* y guarda una captura en `evidencias/` para reclamar tu **Bonus Producción (+100 XP)**.

---

## ⬅️ Siguiente paso: Volver al Proyecto Final (Misión 6)

- [**Volver a Misión 6 en `proyecto-final/README.md`**](../README.md#mision-6)

### Dashboard de KubeCafé

Para cargar el [dashboard](dashboard.json) en la instalación de esta guía, ejecuta
desde la raíz del repositorio con el recolector de dashboards de Grafana habilitado.

```bash
kubectl -n monitoring create configmap kubecafe-dashboard \
  --from-file=proyecto-final/observability/dashboard.json --dry-run=client -o yaml | kubectl apply -f -
kubectl -n monitoring label configmap kubecafe-dashboard grafana_dashboard=1 --overwrite
```

En Grafana busca **KubeCafé Express**. El primer panel muestra el mínimo de
`kubecafe_db_up` entre las instancias de Caja. Un valor de 1 indica que todas las
instancias que reportan datos tienen conexión. El segundo muestra los pedidos por estado.
Usa el máximo por estado para evitar contar dos veces los pedidos de la misma base.

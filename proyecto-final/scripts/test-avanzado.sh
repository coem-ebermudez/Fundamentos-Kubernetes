#!/usr/bin/env bash
# Ejecutar desde la raíz. Cada grupo usa un clúster Kind desechable propio.
set -euo pipefail
cluster=${1:?Indica un clúster Kind de CI}
suite=${2:?Indica el grupo de pruebas}
[[ "$cluster" == kubecafe-ci-* && -f "${KUBECONFIG:-}" &&
   "$(kubectl config current-context)" == "kind-$cluster" ]] || {
  echo "Se requiere un kubeconfig aislado de Kind para CI" >&2
  exit 1
}
kubectl get node "$cluster-control-plane" >/dev/null
chart=proyecto-final/chart/kubecafe-express
config=.github/kind/advanced
tag=${IMAGE_TAG:-1.0.0}
tmp=$(mktemp -d)
pids=()
cleanup() {
  for pid in "${pids[@]:-}"; do
    if [[ -n "$pid" ]]; then
      kill "$pid" 2>/dev/null || true
      wait "$pid" 2>/dev/null || true
    fi
  done
  rm -rf "$tmp"
}
trap cleanup EXIT
esperar() {
  local _intento
  for _intento in {1..60}; do
    if "$@"; then return 0; fi
    sleep 3
  done
  echo "Se agotó el tiempo de espera de $1" >&2
  return 1
}
forward() {
  kubectl -n "$1" port-forward "svc/$2" "$3" >"$tmp/$2.log" 2>&1 &
  pids+=("$!")
  esperar grep -q 'Forwarding from' "$tmp/$2.log"
}
app() { kubectl -n kubecafe-ci "$@"; }
desplegar() {
  helm upgrade --install kubecafe "$chart" -n kubecafe-ci --create-namespace \
    --set "caja.image.tag=$tag,barista.image.tag=$tag,mostrador.image.tag=$tag" \
    --set mostrador.serviceType=ClusterIP --wait --timeout 5m "$@"
}
ruta() {
  app get httproute kubecafe-mostrador-route -o json | jq -e '
    any(.status.parents[]?; .parentRef.name=="gateway-lab" and
      any(.conditions[]; .type=="Accepted" and .status=="True") and
      any(.conditions[]; .type=="ResolvedRefs" and .status=="True"))' >/dev/null
}
via_gateway() {
  kubectl exec cliente-gateway -- wget -qO- -T 5 "http://$ip/api/ready" |
    jq -e '.status=="ready" and .db=="connected"' >/dev/null
}
escalado() {
  app get hpa kubecafe-barista-hpa -o json |
    jq -e '.status.currentReplicas >= 2 and .status.desiredReplicas >= 2' >/dev/null &&
    app get deployment kubecafe-barista -o json | jq -e '.status.readyReplicas >= 2' >/dev/null
}
operacion() {
  helm repo add metrics-server https://kubernetes-sigs.github.io/metrics-server/
  # Solo para los certificados de kubelet del entorno Kind desechable.
  helm upgrade --install metrics-server metrics-server/metrics-server --version 3.13.0 \
    -n kube-system --set 'args[0]=--kubelet-insecure-tls' --wait --timeout 4m
  kubectl apply -f "$config/gateway.yaml"
  desplegar --set gateway.enabled=true,gateway.gatewayNamespace=default,hpa.enabled=true \
    --set barista.resources.requests.cpu=100m,barista.resources.limits.cpu=250m,hpa.maxReplicas=3
  kubectl wait --for=condition=Programmed gateway/gateway-lab --timeout=180s
  esperar ruta
  ip=$(kubectl get gateway gateway-lab -o jsonpath='{.status.addresses[0].value}')
  kubectl delete pod cliente-gateway --ignore-not-found --timeout=60s
  kubectl run cliente-gateway --image=busybox:1.36@sha256:73aaf090f3d85aa34ee199857f03fa3a95c8ede2ffd4cc2cdb5b94e566b11662 --restart=Never --command -- sleep 900
  kubectl wait --for=condition=Ready pod/cliente-gateway --timeout=90s
  esperar via_gateway
  echo "Gateway y HTTPRoute sirven /api/ready con PostgreSQL conectado"
  esperar app top pod -l app=kubecafe-barista
  [[ $(app get deploy kubecafe-barista -o jsonpath='{.spec.replicas}') == 1 ]]
  # Carga acotada dentro del límite de CPU del Barista.
  app exec deploy/kubecafe-barista -- python -c 'import time
end = time.monotonic() + 105
while time.monotonic() < end: pass' &
  local carga=$!
  esperar escalado
  app get hpa
  wait "$carga"
  local revision
  revision=$(helm history kubecafe -n kubecafe-ci -o json | jq -er 'last.revision')
  helm upgrade kubecafe "$chart" -n kubecafe-ci --reuse-values --set mostrador.replicaCount=1 --wait
  [[ $(app get deployment kubecafe-mostrador -o jsonpath='{.spec.replicas}') == 1 ]]
  helm rollback kubecafe "$revision" -n kubecafe-ci --wait --timeout 4m
  app rollout status deploy/kubecafe-mostrador --timeout=120s
  [[ $(app get deployment kubecafe-mostrador -o jsonpath='{.status.readyReplicas}') == 2 ]]
  esperar via_gateway
  echo "Rollback verificado con dos réplicas y tráfico HTTP"
  app exec deploy/kubecafe-barista -- python -c '
import socket, urllib.request
with urllib.request.urlopen("http://kubecafe-caja:8000/ready", timeout=5) as r:
    assert r.status == 200
ip = socket.gethostbyname("kubecafe-bodega-db")
try:
    socket.create_connection((ip, 5432), timeout=4).close()
except TimeoutError:
    print("Barista alcanza Caja y no puede conectar directamente con PostgreSQL")
else:
    raise SystemExit("Barista consiguió acceso directo a PostgreSQL")
'
}

metricas() {
  curl -fsS --max-time 5 http://127.0.0.1:19091/api/v1/targets |
    jq -e '[.data.activeTargets[] | select(.labels.namespace=="kubecafe-ci" and
      .labels.service=="kubecafe-caja")] | length == 2 and all(.health=="up")' >/dev/null &&
  curl -fsSG --max-time 5 http://127.0.0.1:19091/api/v1/query \
    --data-urlencode 'query=kubecafe_db_up{namespace="kubecafe-ci"}' |
    jq -e '.data.result | length == 2 and all(.value[1]=="1")' >/dev/null
}
panel() {
  curl -fsS --max-time 5 --netrc-file "$tmp/grafana" http://127.0.0.1:13001/api/dashboards/uid/kubecafe-ci |
    jq -e 'any(.dashboard.panels[].targets[]; .expr=="min(kubecafe_db_up)")' >/dev/null &&
  curl -fsSG --max-time 5 --netrc-file "$tmp/grafana" \
    http://127.0.0.1:13001/api/datasources/proxy/uid/prometheus/api/v1/query \
    --data-urlencode 'query=min(kubecafe_db_up)' |
    jq -e '.data.result[0].value[1]=="1"' >/dev/null
}
observabilidad() {
  helm repo add prometheus-community https://prometheus-community.github.io/helm-charts
  helm upgrade --install monitoring prometheus-community/kube-prometheus-stack \
    --version 80.13.3 -n monitoring --create-namespace -f "$config/monitoring.yaml" --wait --timeout 8m
  kubectl -n monitoring create configmap kubecafe-dashboard \
    --from-file=proyecto-final/observability/dashboard.json --dry-run=client -o yaml | kubectl apply -f -
  kubectl -n monitoring label configmap kubecafe-dashboard grafana_dashboard=1 --overwrite
  desplegar --set monitoring.serviceMonitor.enabled=true,monitoring.serviceMonitor.interval=10s
  kubectl -n monitoring wait --for=create statefulset/prometheus-monitoring-kube-prometheus-prometheus --timeout=120s
  kubectl -n monitoring rollout status statefulset/prometheus-monitoring-kube-prometheus-prometheus --timeout=180s
  forward monitoring monitoring-kube-prometheus-prometheus 19091:9090
  esperar metricas
  echo "Prometheus confirma dos targets UP y dos conexiones a PostgreSQL"
  forward monitoring monitoring-grafana 13001:80
  kubectl -n monitoring get secret monitoring-grafana -o json |
    jq -r '"machine 127.0.0.1 login admin password " + (.data["admin-password"] | @base64d)' >"$tmp/grafana"
  esperar panel
  echo "Dashboard de KubeCafé aprovisionado en Grafana"
}

sincronizado() {
  kubectl -n argocd get application mi-kubecafe -o json |
    jq -e --arg sha "$sha" '.status.sync.status=="Synced" and .status.health.status=="Healthy"
      and .status.sync.revisions==[$sha,$sha]' >/dev/null
}
restaurado() {
  [[ $(kubectl -n kubecafe-express get cm kubecafe-config -o jsonpath='{.data.CITY}') == "Medellín" ]] &&
    sincronizado
}
gitops() {
  helm repo add argo https://argoproj.github.io/argo-helm
  # argocd-server inicializa server.secretkey para que el controlador acceda al clúster.
  helm upgrade --install argocd argo/argo-cd --version 9.4.1 -n argocd --create-namespace \
    --set dex.enabled=false,notifications.enabled=false,applicationSet.replicas=0,server.replicas=1 \
    --wait --timeout 6m

  # El repositorio de prueba contiene solo el chart y los valores sintéticos.
  local repo="$tmp/src" base=aportes-comunidad/soluciones-retos/ci/proyecto-final
  local url=git://git-ci.argocd.svc.cluster.local:9418/kubecafe.git
  mkdir -p "$repo/$base" "$repo/proyecto-final/chart"
  cp -R "$chart" "$repo/proyecto-final/chart/"
  cat >"$repo/$base/mi-sucursal.yaml" <<VALUES
participant:
  ownerGithub: ci
  city: Medellín
caja:
  image: { tag: "$tag" }
barista:
  image: { tag: "$tag" }
mostrador:
  serviceType: ClusterIP
  image: { tag: "$tag" }
VALUES
  git init -q -b main "$repo"
  git -C "$repo" add .
  git -C "$repo" -c user.name=CI -c user.email=ci@example.invalid commit -qm prueba
  sha=$(git -C "$repo" rev-parse HEAD)
  git clone -q --bare "$repo" "$tmp/kubecafe.git"
  tar -C "$tmp" -czf "$tmp/git.tar.gz" kubecafe.git
  kubectl -n argocd create configmap git-ci --from-file="$tmp/git.tar.gz"
  kubectl apply -f "$config/git.yaml"
  kubectl -n argocd wait --for=condition=Ready pod/git-ci --timeout=90s
  esperar kubectl -n argocd exec deploy/argocd-repo-server -c repo-server -- git ls-remote "$url" HEAD
  sed "s|https://github.com/.*Fundamentos-Kubernetes.*|$url\"|" proyecto-final/gitops/argocd-project.yaml |
    kubectl apply -f -
  sed -e "s|https://github.com/TU-USUARIO/Fundamentos-Kubernetes.git|$url|g" \
    -e 's|/TU-USUARIO/|/ci/|g' proyecto-final/gitops/argocd-application.example.yaml |
    kubectl apply -f -
  if ! esperar sincronizado; then
    kubectl -n argocd get application mi-kubecafe -o json |
      jq '{sync: .status.sync.status, health: .status.health.status,
           revisions: .status.sync.revisions, conditions: .status.conditions,
           operation: .status.operationState.message}'
    return 1
  fi
  kubectl -n kubecafe-express patch cm kubecafe-config --type merge -p '{"data":{"CITY":"desvio-ci"}}' \
    -o json | jq -e '.data.CITY=="desvio-ci"'
  esperar restaurado
  echo "Argo CD sincronizó ambas fuentes y corrigió la desviación"
}

registro() {
  helm repo add harbor https://helm.goharbor.io
  openssl rand -hex 18 | tr -d '\n' >"$tmp/password"
  helm install harbor harbor/harbor -n harbor --create-namespace --version 1.18.1 \
    --set expose.type=clusterIP,expose.tls.enabled=false,persistence.enabled=true,trivy.enabled=false \
    --set externalURL=http://127.0.0.1:15000 --set-file harborAdminPassword="$tmp/password" \
    --wait --timeout 8m >"$tmp/harbor.log"
  probar_registro
}
probar_registro() {
  local host=127.0.0.1:15000 image=127.0.0.1:15000/library/kubecafe-caja:ci
  local digest
  forward harbor harbor 15000:80
  docker save "kubecafe-caja:$tag" -o "$tmp/local.tar"
  mkdir "$tmp/docker"
  export DOCKER_CONFIG="$tmp/docker"
  crane auth login "$host" -u admin --password-stdin --insecure <"$tmp/password"
  crane push --insecure "$tmp/local.tar" "$image"
  digest=$(crane digest --insecure "$image")
  [[ $digest == sha256:* ]]
  crane pull --insecure "${image%:*}@$digest" "$tmp/remota.tar"
  [[ $(crane digest --tarball "$tmp/remota.tar") == "$digest" ]]
  echo "Imagen de Caja recuperada desde Harbor con digest $digest"
}

case "$suite" in
  operacion) operacion ;;
  observabilidad) observabilidad ;;
  gitops) gitops ;;
  registro) registro ;;
  *) echo "Grupo desconocido: $suite" >&2; exit 2 ;;
esac

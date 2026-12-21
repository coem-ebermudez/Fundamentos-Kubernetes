# 🧪 Pruebas de KubeCafé

> 🧭 [Mantenimiento](../README.md) · Desarrollo · 🏠 [Inicio](../../README.md)

<p align="center">
<a href="https://github.com/edwinbermudez91/Fundamentos-Kubernetes/actions/workflows/integration-kind.yml"><img src="https://github.com/edwinbermudez91/Fundamentos-Kubernetes/actions/workflows/integration-kind.yml/badge.svg?branch=main" alt="KubeCafé en Kind" /></a>
  <a href="https://github.com/edwinbermudez91/Fundamentos-Kubernetes/actions/workflows/lint-yaml.yml"><img src="https://github.com/edwinbermudez91/Fundamentos-Kubernetes/actions/workflows/lint-yaml.yml/badge.svg" alt="Validar YAML" /></a>
  <a href="https://github.com/edwinbermudez91/Fundamentos-Kubernetes/actions/workflows/check-links.yml"><img src="https://github.com/edwinbermudez91/Fundamentos-Kubernetes/actions/workflows/check-links.yml/badge.svg" alt="Validar Enlaces" /></a>
</p>

Prepara el [entorno local](entorno.md) antes de ejecutar las pruebas.

## Pruebas en forks

En los forks, Kind, Kubernetes avanzado, Scorecard y el análisis de imágenes con Trivy se ejecutan solo mediante **Run workflow**. Las validaciones de los PR dirigidos al repositorio oficial conservan sus controles completos. Ejecuta `make test` para comprobar los filtros con eventos simulados.

## Pruebas de integración de KubeCafé

En **Actions → KubeCafé en Kind → Run workflow** puedes probar una rama.
El [workflow](../../.github/workflows/integration-kind.yml) también se ejecuta en PR y en
cambios de `main` que afecten la aplicación, el chart, la configuración de Kind,
el script de integración o el propio workflow. Las entregas de estudiantes en
`aportes-comunidad/` por sí solas no crean un clúster.

Cada ejecución usa un runner Ubuntu estándar y un clúster temporal con Cilium.
El [script de integración](../../proyecto-final/scripts/test-integracion.sh) ejecuta Helm Test,
crea un pedido y espera a que Barista lo marque como listo. Luego reinicia Caja y
recrea el Pod de PostgreSQL para comprobar que el pedido persiste. Por último,
verifica que un cliente autorizado alcanza Caja y que un Pod aislado resuelve
su nombre pero no puede abrir una conexión TCP al mismo servicio.

**Usa únicamente un clúster desechable para estas pruebas.** El script modifica
recursos en `kubecafe-ci` y exige un contexto `kind-kubecafe-ci-*`.
Si falla la integración, revisa el paso que falló y el artefacto
`diagnostico-kind`, disponible durante un día. El workflow intenta eliminar
el clúster incluso si las pruebas fallan.

Los [controles estáticos](../../.github/workflows/lint-yaml.yml) ejecutan Actionlint
sobre los workflows, ShellCheck sobre los scripts oficiales, Gitleaks sobre la
instantánea de Git y Kubeconform sobre los charts renderizados. Los retos rotos
no se usan como manifiestos válidos. El escaneo de secretos incluye los retos
y los aportes, y no recorre el historial de commits.

## Kubernetes avanzado

En **Actions → Kubernetes avanzado → Run workflow**, elige un grupo o `todos`.
El [workflow](../../.github/workflows/kubernetes-avanzado.yml) también se ejecuta los lunes
a las 06:17 UTC. Cada grupo usa un runner Ubuntu estándar y un clúster Kind
desechable con Cilium. Hay hasta dos grupos en paralelo, cada uno con un máximo
de 30 minutos. Un fallo no cancela los demás. Los PR mantienen su flujo habitual.

| Grupo | Qué debe pasar |
| --- | --- |
| `operacion` | Cilium acepta la HTTPRoute, el Gateway responde con la base conectada, el HPA escala Barista y Helm recupera dos réplicas del Mostrador y el tráfico después del rollback. Barista llega a Caja y tiene bloqueado el acceso directo a PostgreSQL. |
| `observabilidad` | Prometheus descubre ambas réplicas de Caja, las dos reportan conexión a PostgreSQL y Grafana carga el dashboard y consulta la métrica de disponibilidad. |
| `gitops` | Argo CD sincroniza el chart y sus valores desde el mismo commit Git. Al modificar la ciudad del ConfigMap, recupera el valor declarado y vuelve a Synced y Healthy. |
| `registro` | Crane publica Caja en Harbor y la descarga por digest. La imagen descargada conserva ese digest. |

El [script](../../proyecto-final/scripts/test-avanzado.sh) usa nombres fijos de recursos y espera
un clúster nuevo por grupo. Para repetir un fallo, selecciona solo ese grupo.
En caso de error, consulta el registro del paso y el artefacto `diagnostico-<grupo>`
que se conserva un día. El workflow ejecuta la limpieza incluso cuando falla una prueba.

Estas configuraciones son exclusivas del laboratorio. Git sirve una copia temporal de solo
lectura del chart y valores sintéticos dentro del clúster. Harbor usa un servicio interno
con contraseña aleatoria y reenvío a localhost. Ninguna prueba publica imágenes ni commits
en servicios externos. La suite no necesita credenciales personales ni modifica las entregas.

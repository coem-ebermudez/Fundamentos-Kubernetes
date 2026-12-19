# ⚓ Semana 06: Empaquetado y Despliegues con Helm (`Charts`, `Values`, `Templates` y `Releases`)

> ⬅️ [Anterior: Semana 05](../semana-05-operacion-seguridad/README.md) · 🏠 [Inicio](../README.md) · 🎓 [Certificados](../certificados/README.md) · [Siguiente: Proyecto Final](../proyecto-final/README.md) ➡️

> *"En KubeCafé ya no copiamos y editamos 10 archivos YAML cada vez que abrimos una sucursal nueva. Creamos un **Kit de Franquicia (`Helm Chart`)** parametrizado con **`values.yaml`**, lo validamos con `helm lint` y lo desplegamos, actualizamos o revertimos en segundos (`install`, `upgrade`, `rollback`)."*
>
> 🧪 **Laboratorio Online (sin instalación):** [**Playground del Workshop en iximiuz**](https://labs.iximiuz.com/trainings/fundamentos-de-docker-y-kubernetes-2ae16ea8/)  
> 📊 **Presentación de la Semana 06 (PDF):** [**Descargar `6.KubeCafe-Helm-Charts-y-Despliegues-Parametrizados.pdf`**](../recursos/diapositivas/6.KubeCafe-Helm-Charts-y-Despliegues-Parametrizados.pdf)  
> 🇨🇴 **Comunidad Oficial CNCF:** [**Únete a Cloud Native Medellín en CNCF Community Groups**](https://ocgroups.dev/cncf/group/2majk4r)  
> 📚 **Documentación Oficial:** [**Helm Docs**](https://helm.sh/docs/) • [**Chart Template Guide**](https://helm.sh/docs/chart_template_guide/) • [**Chart Hooks**](https://helm.sh/docs/topics/charts_hooks/) • [**Chart Tests**](https://helm.sh/docs/topics/chart_tests/) • [**Helm CLI**](https://helm.sh/docs/helm/)

---

## 🧭 Antes de empezar

**Nivel** Avanzado · **Duración estimada** 90–120 min de práctica guiada, más el tiempo de los retos.

**Conocimientos y herramientas previas** — Deployments, Services y plantillas YAML. Comprueba `helm version` y el contexto de kubectl antes de instalar.

[Ejemplos](./1.ejemplos/README.md) · [Retos](./2.reto-roto/) · [Cierre de la semana](#cierre-de-la-semana)

## 🎯 Objetivos de Aprendizaje

Al finalizar esta semana serás capaz de:
1. Instalar, listar y desinstalar Charts de repositorios oficiales (`helm repo`, `helm install`, `helm list`).
2. Entender la anatomía de un **Helm Chart**: `Chart.yaml`, `values.yaml`, `templates/`, `NOTES.txt` y `tests/`.
3. Validar y renderizar plantillas localmente antes de tocar el clúster (`helm lint`, `helm template`, `--dry-run --debug`).
4. Gestionar el ciclo de vida de un Release con **`helm upgrade`**, **`helm history`** y **`helm rollback`**.
5. Crear y ejecutar pruebas automatizadas con **`helm test`** (*Helm Hooks*).
6. Resolver los **6 Retos Rotos de Helm** en [`2.reto-roto/`](./2.reto-roto) para sumar **+60 XP**.

---

## 📂 Contenido de la Semana

| Carpeta | Contenido | Acceso |
| :--- | :--- | :---: |
| **`1.ejemplos/`** | 5 laboratorios guiados + Chart oficial `kubecafe-chart/` | [🧪 Abrir Ejemplos](./1.ejemplos/README.md) |
| **`2.reto-roto/`** | 6 retos prácticos (4 de Charts/Templates + 2 interactivos de CLI y `helm test` — `+60 XP`) | [💥 Abrir Retos Rotos](./2.reto-roto/README.md) |

---

## Cierre de la semana

### Resultado esperado

Desde la carpeta de esta semana, `helm lint 1.ejemplos/kubecafe-chart` termina sin errores. Compara `helm template demo 1.ejemplos/kubecafe-chart` con el mismo comando añadiendo `-f 1.ejemplos/kubecafe-chart/values-prod.yaml`.

### Autoevaluación

¿Cómo eliges la revisión que recuperarás si falla una actualización?

<details>
<summary>Compara tu respuesta</summary>

Consulta `helm history RELEASE -n NAMESPACE` e identifica la última revisión que funcionó. Tras el rollback, comprueba el estado y ejecuta las pruebas del chart.

</details>

### Criterios de aprobación

La semana se completa al validar los **6 retos** (+60 XP en total). Cada reto suma 10 XP. La bitácora opcional (`bitacora.md`, más de 40 caracteres) suma otros 10 XP.

Guarda tus soluciones en `aportes-comunidad/soluciones-retos/TU_USUARIO/semana-06/`. Desde la raíz del repositorio, sustituye `TU_USUARIO` por tu usuario de GitHub y verifica tu entrega antes de abrir el PR.

```bash
./scripts/verificar-reto.sh TU_USUARIO semana-06
```

### Limpieza del laboratorio

Confirma el contexto con `kubectl config current-context`. Si instalaste el chart, localiza tu release con `helm list -A` y ejecuta `helm uninstall RELEASE -n NAMESPACE` con sus valores reales. El renderizado local no crea recursos.

## 🚀 Siguiente paso: `🎓 Proyecto Final — KubeCafé Express (+250 XP)`

¿Ya completaste los retos y el Chart de Helm? Integra **Docker + StatefulSet + NetworkPolicy + Helm + Argo CD GitOps** en tu propia sucursal:

- 👉 [**Abrir Guía del Proyecto Final (`proyecto-final/`)**](../proyecto-final/README.md)
- 👉 [**Ver Tabla de Posiciones y Portafolios (`ASISTENTES.md`)**](../ASISTENTES.md)

---

<div align="center">

⬅️ [**Anterior: Semana 05 — Salud & Seguridad**](../semana-05-operacion-seguridad/README.md) • 🏠 [Inicio del Workshop](../README.md) • ➡️ [**Siguiente: 🎓 Proyecto Final KubeCafé Express**](../proyecto-final/README.md)

</div>

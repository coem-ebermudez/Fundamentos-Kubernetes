# 🛡️ Semana 05: Salud, Límites, Seguridad y RBAC (`Probes`, `Quotas`, `SecurityContext`, `NetworkPolicy`, `RBAC`)

> ⬅️ [Anterior: Semana 04](../semana-04-configuracion-almacenamiento/README.md) · 🏠 [Inicio](../README.md) · 🎓 [Certificados](../certificados/README.md) · [Siguiente: Semana 06](../semana-06-helm/README.md) ➡️

> *"En KubeCafé no basta con servir café: necesitamos termómetros en cada máquina (`Probes`), topes de agua y electricidad para que una mesa no apague toda la sucursal (`Limits` y `ResourceQuotas`), baristas trabajando con guantes sin permisos de administrador (`SecurityContext` y `RBAC`), y puertas internas para que solo el personal autorizado entre a la bodega (`NetworkPolicies`)."*
>
> 🧪 **Laboratorio Online (sin instalación):** [**Playground del Workshop en iximiuz**](https://labs.iximiuz.com/trainings/fundamentos-de-docker-y-kubernetes-2ae16ea8/)  
> 📊 **Presentación de la Semana 05 (PDF):** [**Descargar `5.KubeCafe-Operacion-Salud-y-Seguridad.pdf`**](../recursos/diapositivas/5.KubeCafe-Operacion-Salud-y-Seguridad.pdf)  
> 🇨🇴 **Comunidad Oficial CNCF:** [**Únete a Cloud Native Medellín en CNCF Community Groups**](https://ocgroups.dev/cncf/group/2majk4r)  
> 📚 **Documentación Oficial:** [**Probes**](https://kubernetes.io/es/docs/concepts/workloads/pods/pod-lifecycle/#container-probes) • [**Resource Management**](https://kubernetes.io/es/docs/concepts/configuration/manage-resources-containers/) • [**ResourceQuotas**](https://kubernetes.io/es/docs/concepts/policy/resource-quotas/) • [**LimitRanges**](https://kubernetes.io/es/docs/concepts/policy/limit-range/) • [**Security Context**](https://kubernetes.io/docs/tasks/configure-pod-container/security-context/) • [**RBAC**](https://kubernetes.io/es/docs/reference/access-authn-authz/rbac/) • [**NetworkPolicies**](https://kubernetes.io/es/docs/concepts/services-networking/network-policies/)

---

## 🧭 Antes de empezar

**Nivel** Avanzado · **Duración estimada** 90–120 min de práctica guiada, más el tiempo de los retos.

**Conocimientos y herramientas previas** — Pods, Services y namespaces. Para comprobar NetworkPolicy necesitas un complemento de red que la aplique.

[Ejemplos](./1.ejemplos/README.md) · [Retos](./2.reto-roto/) · [Cierre de la semana](#cierre-de-la-semana)

## 🎯 Objetivos de Aprendizaje

Al finalizar esta semana serás capaz de:
1. Configurar sondas **`StartupProbe`**, **`ReadinessProbe`** y **`LivenessProbe`** para evitar enviar tráfico a Pods que aún arrancan o están bloqueados.
2. Dimensionar **`requests`** y **`limits`** de CPU/RAM, diagnosticar **`OOMKilled` (`Exit Code 137`)** y aplicar **`ResourceQuota`** + **`LimitRange`** por `Namespace`.
3. Endurecer contenedores con **`securityContext`** (`runAsNonRoot`, `allowPrivilegeEscalation: false`, `capabilities.drop: ["ALL"]`, `readOnlyRootFilesystem`).
4. Aplicar el principio de mínimo privilegio con **`RBAC`** (`ServiceAccount`, `Role`, `RoleBinding`) y validar permisos con `kubectl auth can-i`.
5. Aislar tráfico entre Pods con **`NetworkPolicy` nativa de Kubernetes** (`networking.k8s.io/v1`).
6. Resolver los **4 Retos Rotos** en [`2.reto-roto/`](./2.reto-roto) para sumar **+40 XP**.

---

## 📂 Contenido de la Semana

| Carpeta | Contenido | Acceso |
| :--- | :--- | :---: |
| **`1.ejemplos/`** | 6 laboratorios guiados paso a paso (`Probes`, `OOMKilled`, `ResourceQuota`, `SecurityContext`, `RBAC`, `NetworkPolicy`) | [🧪 Abrir Ejemplos](./1.ejemplos/README.md) |
| **`2.reto-roto/`** | 4 escenarios reales con errores a diagnosticar (`+40 XP`) | [💥 Abrir Retos Rotos](./2.reto-roto/README.md) |

## Cierre de la semana

### Resultado esperado

Tras aplicar 05a, 05b y 05c, ejecuta `kubectl auth can-i list pods -n default --as=system:serviceaccount:default:barista-readonly` con permiso de suplantación. Espera `yes`. Repite con `delete` en lugar de `list` y espera `no` en un laboratorio aislado.

### Autoevaluación

¿Qué ocurre si falla la sonda de disponibilidad y la de vida sigue respondiendo?

<details>
<summary>Compara tu respuesta</summary>

El Pod deja de estar listo para recibir tráfico normal del Service. Ese fallo por sí solo no reinicia el contenedor.

</details>

### Criterios de aprobación

La semana se completa al validar los **4 retos** (+40 XP en total). Cada reto suma 10 XP. La bitácora opcional (`bitacora.md`, más de 40 caracteres) suma otros 10 XP.

Guarda tus soluciones en `aportes-comunidad/soluciones-retos/TU_USUARIO/semana-05/`. Desde la raíz del repositorio, sustituye `TU_USUARIO` por tu usuario de GitHub y verifica tu entrega antes de abrir el PR.

```bash
./scripts/verificar-reto.sh TU_USUARIO semana-05
```

### Limpieza del laboratorio

Confirma el contexto con `kubectl config current-context`. Retira el RoleBinding de la práctica antes del Role y la ServiceAccount. Elimina solo las políticas y cuotas de tu laboratorio.

---

<div align="center">

⬅️ [**Anterior: Semana 04 — Config & Almacenamiento**](../semana-04-configuracion-almacenamiento/README.md) • 🏠 [Inicio del Workshop](../README.md) • ➡️ [**Siguiente: Semana 06 — Empaquetado con Helm**](../semana-06-helm/README.md)

</div>

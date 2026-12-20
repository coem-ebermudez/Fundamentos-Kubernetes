# 🤝 Guía de la Comunidad: Cómo Contribuir y Dar tus Primeros Pasos en Fundamentos-Kubernetes

> 🏠 [Inicio](./README.md) · 🎓 [Certificados](./certificados/README.md) · 🏆 [Asistentes](./ASISTENTES.md) · 🧰 [Recursos](./recursos/README.md)

<div align="center">

[![Registrarme en 30 seg](./recursos/insignias/botones/btn-registro.svg)](https://github.com/edwinbermudez91/Fundamentos-Kubernetes/issues/new?template=registro-asistente.yml)
[![Llenar Bitácora (+10 XP)](./recursos/insignias/botones/btn-bitacora.svg)](https://github.com/edwinbermudez91/Fundamentos-Kubernetes/issues/new?template=bitacora-semanal.yml)
[![Sincronizar Fork](./recursos/insignias/botones/doc-sync-fork.svg)](./recursos/como-sincronizar-tu-fork.md)
[![Ver Ranking](./recursos/insignias/botones/btn-insignias.svg)](./ASISTENTES.md)

</div>

¡Qué alegría que quieras aportar! Aquí **cualquier mejora cuenta**: desde agregar tu nombre a la lista de asistentes hasta resolver un reto técnico de Kubernetes.

Si es tu primera vez usando **Git** o haciendo un **Pull Request (PR)** en GitHub, ¡respira tranquilo! Esta guía está diseñada paso a paso para que no te pierdas y aprendas haciendo.

> [!IMPORTANT]
> 🇨🇴 **Capítulo Oficial Cloud Native Medellín (CNCF):**  
> Antes de empezar, asegúrate de estar registrado en la comunidad oficial de [**Cloud Native Medellín en CNCF Community Groups**](https://ocgroups.dev/cncf/group/2majk4r) para enterarte de próximos meetups presenciales, talleres prácticos y noticias del ecosistema.

---

## 🎯 4 Formas Fáciles de Empezar Hoy Mismo

1. **Regístrate en el Muro de Asistentes ([`ASISTENTES.md`](./ASISTENTES.md)):** Puedes hacerlo en 30 segundos usando nuestro **[⛵ Formulario Visual de Registro](https://github.com/edwinbermudez91/Fundamentos-Kubernetes/issues/new?template=registro-asistente.yml)** (¡el bot agregará tu foto y tus datos automáticamente sin errores!) o agregando tus datos en [`asistentes.json`](./asistentes.json) vía Pull Request. ¡Con este paso zarpas con **+10 XP**!
2. **Solucionar un "Reto Roto" (+10 XP por reto):** En cada semana encontrarás una carpeta `2.reto-roto/` con manifiestos YAML o Dockerfiles que fallan a propósito.
   * ⚠️ **Regla de oro:** ¡Nunca modifiques los archivos originales de `2.reto-roto/`!
   * Crea una carpeta personal: `aportes-comunidad/soluciones-retos/<tu-usuario-github>/semana-XX/` y pega allí tu archivo corregido con comentarios `#` explicando el error y la solución.
3. **Registrar tu Bitácora Semanal y Construir tu Portafolio (+10 XP Bonus):** Documenta lo que aprendiste cada semana en 1 minuto usando el **[📔 Formulario Visual de Bitácora Semanal](https://github.com/edwinbermudez91/Fundamentos-Kubernetes/issues/new?template=bitacora-semanal.yml)** (o copiando [`PLANTILLA-BITACORA.md`](./aportes-comunidad/soluciones-retos/PLANTILLA-BITACORA.md) como `bitacora.md`). El bot generará tu **Portafolio Profesional** con **Banner SVG**, **insignias hexagonales KubeCafé**, enlace directo `🎓 Portafolio` en el **README principal** (Podio Top 10) y texto listo para **LinkedIn** etiquetando a `@Cloud Native Colombia (Armenia, Bogota, Cali, Medellin)` (ver [`recursos/portafolio-y-badges.md`](./recursos/portafolio-y-badges.md)).
4. **Compartir trucos o apuntes:** ¿Descubriste un comando útil o un alias genial? Agrégalo en [`aportes-comunidad/cheatsheets/`](./aportes-comunidad/cheatsheets) y revisa nuestra [**⚡ Guía Shell DX para Kubernetes (`recursos/guia-shell-dx-kubernetes.md`)**](./recursos/guia-shell-dx-kubernetes.md) y la [**🔄 Guía para Mantener tu Fork Sincronizado (`recursos/como-sincronizar-tu-fork.md`)**](./recursos/como-sincronizar-tu-fork.md).

> [!TIP]
> **🤖 Gamificación Automática (+XP y Rangos):** ¡No te preocupes por cambiar tu rango a mano! Nuestro bot de GitHub Actions valida tus soluciones y bitácoras, suma tus XP y actualiza tu medalla en [`ASISTENTES.md`](./ASISTENTES.md):
> * **+10 XP** registro inicial • **+10 XP** por reto roto • **+10 XP** por bitácora semanal • **+250 XP** por Proyecto Final (`proyecto-final/`) • hasta **+350 XP** en bonus de producción y comunidad (`1.000 XP` máximo).
> * ⛵ **Marinero (Bronce):** Registro inicial (`10 XP` base).
> * 🧭 **Timonel K8s (Plata):** **2+ Semanas** completadas al 100%.
> * ⚓ **Capitán K8s (Oro):** **7 semanas** completas con 32 retos. Registro y retos suman **330 XP**. Con las siete bitácoras opcionales llegas a **400 XP**.
> * 🎓 **Arquitecto K8s** se acredita en la ficha del certificado al aprobar el proyecto final con su bitácora obligatoria (200 + 50 XP). Es independiente del rango de navegación.
> * 🏆 **Almirante K8s (💎 Élite):** **7 Semanas + `1.000 XP`** (Proyecto Final + Bonus Producción/Comunidad).
>
> * 🎓 **Certificado Verificable (PDF + QR):** Al completar los **32 retos rotos** (semanas `00` a `06`) y estar registrado en `ASISTENTES.md`, obtienes tu certificado oficial previa aprobación del organizador ([ver requisitos y pasos](./certificados/README.md)).
> * 💡 *Si vas a entregar el Proyecto Final, valida tu carpeta antes de abrir PR con `./proyecto-final/scripts/verificar-proyecto-final.sh <tu-usuario>`.*

---

## 🚀 El Paso a Paso Ilustrado: Cómo Enviar tus Cambios (Pull Request)

```mermaid
flowchart TD
    A["1. Fork en GitHub\n(Creas tu copia en la nube)"] --> B["2. Clone en tu terminal\n(Descargas la copia a tu computador)"]
    B --> C["3. Crear una Rama (Branch)\n(Creas tu espacio de trabajo de la semana)"]
    C --> D["4. Haces tus cambios y guardas\n(git add . + git commit -m '...')"]
    D --> E["5. Subes a tu GitHub\n(git push origin tu-rama)"]
    E --> F["6. Abres el Pull Request en GitHub\n(Solicitas que revisen e integren tus cambios)"]

    style A fill:#e1f5fe,stroke:#0288d1,stroke-width:2px,color:#000
    style B fill:#fff3e0,stroke:#f57c00,stroke-width:2px,color:#000
    style C fill:#e8f5e9,stroke:#388e3c,stroke-width:2px,color:#000
    style D fill:#fce4ec,stroke:#c2185b,stroke-width:2px,color:#000
    style E fill:#f3e5f5,stroke:#7b1fa2,stroke-width:2px,color:#000
    style F fill:#e0f2f1,stroke:#00796b,stroke-width:2px,color:#000
```

---

### Paso 1: Haz un "Fork" (Tu copia en la nube)
1. Entra en tu navegador a la página principal del proyecto: [**edwinbermudez91/Fundamentos-Kubernetes**](https://github.com/edwinbermudez91/Fundamentos-Kubernetes).
2. Arriba a la derecha, haz clic en el botón que dice **Fork**.
3. Haz clic en **Create fork**. Ahora tendrás tu propia copia idéntica del repositorio en tu cuenta personal de GitHub.

---

### Paso 2: Descarga tu copia a tu computador (Clone)
Abre la terminal de tu computador y ejecuta estos comandos (reemplaza `TU-USUARIO` por tu nombre de usuario en GitHub):

```bash
git clone https://github.com/TU-USUARIO/Fundamentos-Kubernetes.git
cd Fundamentos-Kubernetes
```

*(Esto solo lo haces la primera vez que descargas el proyecto).*

---

### Paso 3: Crea una rama nueva para tu trabajo (Branch)
Una **rama** (*branch*) es una línea de trabajo independiente para no mezclar tus experimentos con la rama principal (`main`).

> [!TIP]
> **La regla de oro para no confundirte:**  
> Nombra tu rama usando siempre tu **usuario de GitHub** seguido de la semana:  
> `TU-USUARIO/semana-XX`  
> *(Por ejemplo, si tu usuario en GitHub es `carlos-dev`, tu rama será `carlos-dev/semana-01`). Esto evita colisiones y hace que tus aportes sean facilísimos de identificar.*

```bash
git checkout -b TU-USUARIO/semana-01
```

#### 📁 Crea tu carpeta personal y copia allí los retos (¡sin tocar los originales!)
Trabaja **siempre** dentro de `aportes-comunidad/soluciones-retos/TU-USUARIO/semana-XX/`:

```bash
mkdir -p aportes-comunidad/soluciones-retos/TU-USUARIO/semana-01
cp semana-01-arquitectura/2.reto-roto/*.yaml aportes-comunidad/soluciones-retos/TU-USUARIO/semana-01/
```

---

### Paso 4: Valida y guarda tus cambios (`verificar-reto.sh`, `git add` y `git commit`)

Cuando edites los archivos **dentro de `aportes-comunidad/soluciones-retos/TU-USUARIO/semana-XX/`** en VS Code y los guardes (`Cmd + S` o `Ctrl + S`), los cambios están en tu disco, pero Git todavía no los ha registrado en su historia oficial.

#### 0. Valida tus retos localmente antes de subirlos (recomendado):
```bash
./scripts/verificar-reto.sh TU-USUARIO
```
* **¿Qué hace?** Verifica sintaxis YAML, comprueba que no hayas tocado archivos protegidos fuera de tu carpeta y te muestra localmente el resultado (`✅ OK` / `❌ FAIL`) antes de abrir el Pull Request.

Para guardarlos en Git, ejecutas dos comandos:

#### 1. Prepara **solo** tu carpeta personal:
```bash
git add aportes-comunidad/soluciones-retos/TU-USUARIO/
```
* **¿Qué hace?** Agrega únicamente tus soluciones en `aportes-comunidad/soluciones-retos/TU-USUARIO/` y evita subir por accidente cambios en los archivos originales de `2.reto-roto/`. Verifica con `git status` que no hayas modificado nada fuera de tu carpeta.

> [!WARNING]
> **🤖 Validación Automática en tu Pull Request:**  
> Al abrir tu PR, nuestro bot evaluará cada reto automáticamente y publicará una tabla con el estado (`✅ OK` / `❌ FAIL`).  
> Si modificas por error archivos protegidos como `ASISTENTES.md`, `README.md` o `asistentes.json`, el check fallará para evitar conflictos de merge (el bot los actualiza solo después del merge).

#### 2. Sella y titula tu paquete:
```bash
git commit -m "Tu mensaje descriptivo aquí"
```

> [!IMPORTANT]
> **¿El mensaje entre comillas debe ser exactamente ese texto?**  
> **¡NO! Es solo un ejemplo.** El texto entre comillas es un mensaje libre donde tú describes brevemente lo que hiciste. Piensa en él como el asunto de un correo.

#### 📋 Tabla oficial: Ramas y mensajes para cada semana:

| Momento / Semana | Comando para crear tu rama (Usa tu usuario) | Comando de guardado (`commit`) con mensaje de ejemplo |
| :--- | :--- | :--- |
| **Registro inicial** | `git checkout -b TU-USUARIO/registro` | `git commit -m "Me registro como Marinero en ASISTENTES.md"` |
| **Semana 00 (Docker)** | `git checkout -b TU-USUARIO/semana-00` | `git commit -m "Solución al reto roto de Dockerfile semana 0"` |
| **Semana 01 (Pods)** | `git checkout -b TU-USUARIO/semana-01` | `git commit -m "Corrige error de imagen del pod rebelde semana 1"` |
| **Semana 02 (Deployments)**| `git checkout -b TU-USUARIO/semana-02` | `git commit -m "Solución al reto de réplicas y deployments semana 2"` |
| **Semana 03 (Redes)** | `git checkout -b TU-USUARIO/semana-03` | `git commit -m "Configura Service ClusterIP y Gateway API semana 3"` |
| **Semana 04 (Almacenamiento)**| `git checkout -b TU-USUARIO/semana-04` | `git commit -m "Solución de ConfigMaps y PVC persistente semana 4"` |
| **Semana 05 (Seguridad/Probes)**| `git checkout -b TU-USUARIO/semana-05` | `git commit -m "Ajuste de sondas de salud livenessProbe semana 5"` |
| **Semana 06 (Helm/Proyecto)**| `git checkout -b TU-USUARIO/semana-06`| `git commit -m "Despliegue de Chart de Helm del proyecto final"` |
| **Aporte de Cheatsheet** | `git checkout -b TU-USUARIO/cheatsheet` | `git commit -m "Agrega alias útiles para kubectl logs en cheatsheet"` |

---

### Paso 5: Sube los cambios a tu GitHub (`git push`)
Envía la rama con tus cambios guardados desde tu computador hacia tu repositorio en la nube de GitHub:

```bash
git push origin TU-USUARIO/semana-01
```
*(Usa el mismo nombre de rama que creaste en el Paso 3).*

---

### Paso 6: Abre el Pull Request (PR) en GitHub
1. Abre tu navegador y entra a tu repositorio en GitHub: `https://github.com/TU-USUARIO/Fundamentos-Kubernetes`.
2. Verás una franja amarilla arriba que dice que tu rama tiene cambios recientes, con un botón verde que dice **"Compare & pull request"**. Haz clic en él.
3. Escribe un título breve (por ejemplo: *"Solución al reto de la semana 01 - @tu-usuario"*).
4. Haz clic en el botón verde **"Create pull request"**.

¡Listo! 🎉 En ese momento:
1. El bot de Cloud Native Medellín te dará la bienvenida automáticamente en los comentarios.
2. Un facilitador o mentor revisará tu aporte.
3. En cuanto hagan **Merge**, el bot de gamificación te ascenderá de rango automáticamente en [`ASISTENTES.md`](./ASISTENTES.md).

---

## ❓ Preguntas Frecuentes de la Comunidad

<details>
<summary><img src="./recursos/insignias/botones/pill-desplegar.svg" height="20" align="absmiddle" alt="Desplegar" /> &nbsp;<b>1. ¿Tengo que hacer Fork y Clone cada semana?</b></summary>
<br>

**¡No!** El *Fork* y el *Clone* (Pasos 1 y 2) se hacen **una sola vez** al inicio del workshop.  
En las semanas siguientes (Semana 2, 3, 4, etc.) solo tienes que:
1. Volver a la rama principal: `git checkout main`
2. Traer los cambios nuevos del curso (ver pregunta 2 abajo).
3. Crear tu nueva rama para esa semana: `git checkout -b TU-USUARIO/semana-02`
4. Copiar los retos a tu carpeta `aportes-comunidad/soluciones-retos/TU-USUARIO/semana-02/`, resolverlos, ejecutar `git add aportes-comunidad/soluciones-retos/TU-USUARIO/`, `git commit -m "..."`, `git push` y abrir el PR.
</details>

<details>
<summary><img src="./recursos/insignias/botones/pill-desplegar.svg" height="20" align="absmiddle" alt="Desplegar" /> &nbsp;<b>2. ¿Cómo descargo los nuevos ejercicios que el profesor suba al repositorio original?</b></summary>
<br>

A medida que avancen las semanas, el repositorio principal tendrá nuevos ejemplos y retos. Para traerlos a tu copia:
1. Entra a tu repositorio en GitHub desde el navegador: `https://github.com/TU-USUARIO/Fundamentos-Kubernetes`.
2. Verás un botón debajo del botón verde de código que dice **"Sync fork"**.
3. Haz clic en **"Sync fork"** y luego en **"Update branch"**.
4. En la terminal de tu computador ejecuta:
   ```bash
   git checkout main
   git pull origin main
   ```
¡Y listo! Tu computador tendrá todos los archivos y retos nuevos listos para practicar.
</details>

<details>
<summary><img src="./recursos/insignias/botones/pill-desplegar.svg" height="20" align="absmiddle" alt="Desplegar" /> &nbsp;<b>3. ¿Qué pasa si me equivoco en un archivo o cometo un error?</b></summary>
<br>

¡Absolutamente nada malo! **Este repositorio está hecho para romper cosas sin miedo y aprender.**  
Si algo no te cuadra o no compila, déjalo en el PR y pide ayuda en los comentarios; los mentores de la comunidad te guiarán con gusto.
</details>

## Pruebas de integración de KubeCafé

En **Actions → KubeCafé en Kind → Run workflow** puedes probar una rama.
El [workflow](.github/workflows/integration-kind.yml) también se ejecuta en PR y en
cambios de `main` que afecten la aplicación, el chart, la configuración de Kind,
el script de integración o el propio workflow. Las entregas de estudiantes en
`aportes-comunidad/` por sí solas no crean un clúster.

Cada ejecución usa un runner Ubuntu estándar y un clúster temporal con Cilium.
El [script de integración](proyecto-final/scripts/test-integracion.sh) ejecuta Helm Test,
crea un pedido y espera a que Barista lo marque como listo. Luego reinicia Caja y
recrea el Pod de PostgreSQL para comprobar que el pedido persiste. Por último,
verifica que un cliente autorizado alcanza Caja y que un Pod aislado resuelve
su nombre pero no puede abrir una conexión TCP al mismo servicio.

**Usa únicamente un clúster desechable para estas pruebas.** El script modifica
recursos en `kubecafe-ci` y exige un contexto `kind-kubecafe-ci-*`.
Si falla la integración, revisa el paso que falló y el artefacto
`diagnostico-kind`, disponible durante un día. El workflow intenta eliminar
el clúster incluso si las pruebas fallan.

Los [controles estáticos](.github/workflows/lint-yaml.yml) ejecutan Actionlint
sobre los workflows, ShellCheck sobre los scripts oficiales, Gitleaks sobre la
instantánea de Git y Kubeconform sobre los charts renderizados. Los retos rotos
no se usan como manifiestos válidos. El escaneo de secretos incluye los retos
y los aportes, y no recorre el historial de commits.

## Revisión de bonus

Las solicitudes viven en `comunidad-bonus.json`. El registro de decisiones
[.github/bonus-verificados.json](.github/bonus-verificados.json) queda fuera de las carpetas
de estudiantes. Solo el equipo de mantenimiento debe aprobar cambios a ese registro.
Para acreditar una publicación o un video, verifica que sea público, pertenezca al
estudiante y cumpla la [rúbrica](proyecto-final/README.md#verificación-de-los-bonus-de-comunidad).
Añade el campo correspondiente bajo el usuario en minúsculas, conservando sus otros campos.

```json
{
  "usuario": {
    "video_demo_url": {
      "url": "https://youtu.be/ID_DEL_VIDEO",
      "estado": "verificado"
    }
  }
}
```

Usa `social_post_url` para redes y `corregir` si falta algún requisito. Usa la URL
normalizada por el formulario. La ausencia de una decisión deja un enlace válido
pendiente. Al integrar el cambio en main, el workflow de gamificación recalcula los XP.

Los campos de GitHub los actualiza el bot mediante la API. Ante una caída temporal
se conserva la última decisión para el mismo enlace. Para volver a comprobarlos,
ejecuta el workflow de gamificación sin indicar un PR. Los formularios de comunidad
se cierran tras registrar la solicitud y su estado, incluso si la revisión sigue pendiente.

Ejecuta `node --test scripts/test-bonus.js` para las pruebas con respuestas simuladas de GitHub
y `node scripts/test-validadores.js` para los retos, Argo CD, las capturas y el cálculo de XP.
La segunda suite usa Helm y las dependencias Python descritas en el proyecto final.

## Kubernetes avanzado

En **Actions → Kubernetes avanzado → Run workflow**, elige un grupo o `todos`.
El [workflow](.github/workflows/kubernetes-avanzado.yml) también se ejecuta los lunes
a las 06:17 UTC. Cada grupo usa un runner Ubuntu estándar y un clúster Kind
desechable con Cilium. Hay hasta dos grupos en paralelo, cada uno con un máximo
de 30 minutos. Un fallo no cancela los demás. Los PR mantienen su flujo habitual.

| Grupo | Qué debe pasar |
| --- | --- |
| `operacion` | Cilium acepta la HTTPRoute, el Gateway responde con la base conectada, el HPA escala Barista y Helm recupera dos réplicas del Mostrador y el tráfico después del rollback. Barista llega a Caja y tiene bloqueado el acceso directo a PostgreSQL. |
| `observabilidad` | Prometheus descubre ambas réplicas de Caja, las dos reportan conexión a PostgreSQL y Grafana carga el dashboard y consulta la métrica de disponibilidad. |
| `gitops` | Argo CD sincroniza el chart y sus valores desde el mismo commit Git. Al modificar la ciudad del ConfigMap, recupera el valor declarado y vuelve a Synced y Healthy. |
| `registro` | Crane publica Caja en Harbor y la descarga por digest. La imagen descargada conserva ese digest. |

El [script](proyecto-final/scripts/test-avanzado.sh) usa nombres fijos de recursos y espera
un clúster nuevo por grupo. Para repetir un fallo, selecciona solo ese grupo.
En caso de error, consulta el registro del paso y el artefacto `diagnostico-<grupo>`
que se conserva un día. El workflow ejecuta la limpieza incluso cuando falla una prueba.

Estas configuraciones son exclusivas del laboratorio. Git sirve una copia temporal de solo
lectura del chart y valores sintéticos dentro del clúster. Harbor usa un servicio interno
con contraseña aleatoria y reenvío a localhost. Ninguna prueba publica imágenes ni commits
en servicios externos. La suite no necesita credenciales personales ni modifica las entregas.

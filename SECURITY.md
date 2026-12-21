# 🛡️ Política de Seguridad (`SECURITY.md`)

## Alcance del Repositorio

Este repositorio contiene material educativo, manifiestos de laboratorio, scripts de aprovisionamiento (`setup-lab.sh`), automatizaciones de GitHub Actions y aportes de estudiantes para el workshop **De Cero a Capitán en Kubernetes — Cloud Native Medellín (CNCF)**.

> ⚠️ **Importante para estudiantes:** Nunca subas credenciales reales, tokens, llaves SSH, archivos `.env` con secretos productivos ni datos personales sensibles en tus Pull Requests dentro de `aportes-comunidad/`. Los ejemplos de `Secrets` y `.env` del workshop son estrictamente ficticios para entornos locales de aprendizaje.

---

## Versiones Soportadas

| Rama / Entorno | Estado |
| :--- | :--- |
| `main` | ✅ Mantenida activamente |
| Forks desactualizados | ⚠️ Sincronizar con `upstream/main` |

---

## 🚨 ¿Cómo reportar una vulnerabilidad o exposición de secretos?

**Por favor, NO abras un Issue público** si detectas:
- Un secreto, token o credencial expuesta accidentalmente en el repositorio o en un historial de commits.
- Una vulnerabilidad en alguno de los workflows de GitHub Actions (`.github/workflows/`), scripts (`scripts/` o `setup-lab.sh`) o aplicaciones web estáticas (`recursos/*.html`).

En su lugar, repórtalo de forma privada mediante:

1. **GitHub Security Advisories (Recomendado):**  
   👉 [**Reportar una vulnerabilidad de forma privada**](https://github.com/edwinbermudez91/Fundamentos-Kubernetes/security/advisories/new)
2. **Contacto directo con el mantenedor:**  
   Si no puedes usar Security Advisories, contacta en privado a [`@edwinbermudez91`](https://www.linkedin.com/in/edwin-bermudez-cuervo) indicando los detalles para reproducirlo.

Nos comprometemos a revisar y responder los reportes de seguridad en el menor tiempo posible.

## Seguridad de la cadena de suministro

El [workflow del proyecto final](.github/workflows/validar-proyecto-final.yml) comprueba
los cambios en PR y en main sobre Linux AMD64. Los jueves a las 05:13 UTC y bajo
demanda incluye también Linux ARM64. Cada arquitectura produce su propio artefacto
`kubecafe-sbom-trivy-<runner>`, disponible siete días incluso si el análisis falla.

- **Syft** genera un inventario SPDX JSON por imagen de Caja, Barista y Mostrador.
- **Trivy** informa vulnerabilidades HIGH y CRITICAL. El job falla cuando hay
  una versión corregida indicada en su base. Si el paquete tarda en llegar al
  repositorio de una arquitectura, conserva la alerta y repite el análisis cuando
  el parche esté disponible. Un resultado de AMD64 no acredita ARM64.
- **Checkov** aplica controles de Kubernetes seleccionados al chart renderizado.
  El validador de Python comprueba cada contenedor y las excepciones a la
  configuración heredada del Pod, incluidos los contenedores de inicio.
- **CodeQL** usa la configuración predeterminada de GitHub para Actions,
  JavaScript/TypeScript y Python. En un fork comprueba que esté habilitada
  en la configuración de seguridad del repositorio.
- **OpenSSF Scorecard** se ejecuta los martes y bajo demanda en
  [Seguridad del repositorio](.github/workflows/seguridad.yml). Su informe JSON se
  conserva 14 días en Actions. La publicación externa está desactivada.

Las bases Docker y las [herramientas de análisis](.github/ci-images.env) usan digests.
Al actualizar una imagen, revisa el digest del índice para ambas arquitecturas.
Actualiza también los hashes de los wheels de Caja cuando cambien sus dependencias.
Los escáneres reciben archivos de imagen de solo lectura, sin acceso al socket Docker.

### Reproducir los análisis

Usa Docker, Bash, jq, Helm y Python con PyYAML. Los informes quedan en una carpeta temporal.

```bash
for app in caja barista mostrador; do
  docker build --no-cache -t "kubecafe-${app}:1.0.0" "proyecto-final/app/$app"
done
informes=$(mktemp -d)
echo "$informes"
scripts/ci/analizar-imagenes.sh "$informes"
python3 scripts/ci/test_workloads.py
```

### Firma manual de imágenes

El [workflow de Cosign](.github/workflows/firmar-imagen.yml) solo acepta ejecuciones
manuales desde main. Revisa el origen y el digest de la imagen publicada y sus
informes de seguridad antes de autorizar una firma. Selecciona el componente y
proporciona el digest completo `sha256:…` del manifiesto en GHCR. El paquete debe
permitir escritura al workflow del repositorio.

El destino es `ghcr.io/<propietario>/<repositorio>/kubecafe-<componente>@<digest>`
en minúsculas. El flujo usa OIDC, publica la firma y comprueba la identidad exacta
del workflow y el emisor de GitHub. Sigstore registra la operación en su log
público de transparencia. No construye imágenes ni publica automáticamente
firmas en PR o push.

## Publicación con GitHub App

Los formularios, la gamificación y los certificados usan el token de lectura de Actions para clonar, sin guardar credenciales. Solo el paso que publica recibe el token de escritura. Los comentarios y la solicitud de aprobaciones conservan permisos específicos por trabajo.

1. Crea una GitHub App privada sin webhooks e instálala únicamente en este repositorio. Concede Contents de lectura y escritura y Administration de lectura. La segunda capacidad se solicita al ejecutar el diagnóstico y al publicar certificados para [comprobar las releases inmutables](https://docs.github.com/en/rest/repos/repos#check-if-immutable-releases-are-enabled-for-a-repository).
2. Autoriza la integración en la lista de excepciones de la regla de main para que pueda publicar los cambios automáticos. Revisa que esté instalada solo en este repositorio. Es un permiso sensible de publicación directa.
3. Guarda la clave PEM como secreto de Actions `BOT_APP_PRIVATE_KEY`. Nunca la guardes en Git. Antes de activar la App, ejecuta [Comprobar GitHub App sin publicar](.github/workflows/probar-app.yml) desde Actions en `main` como propietario. Introduce el Client ID. El flujo solicita los permisos de publicación y solo consulta el commit y el estado de las releases inmutables. No usa el PAT. Si pasa, activa la App creando la variable `BOT_APP_CLIENT_ID` con su Client ID.
4. Ejecuta la gamificación y comprueba que el paso de autenticación genera un token temporal. Si hay cambios, verifica en Actions que la App realizó el push. Una sincronización sin cambios no genera un commit.

Para cargar la clave desde tu equipo, usa `gh secret set BOT_APP_PRIVATE_KEY < /ruta/privada/app.pem`. Tras verificar la instalación y la excepción de la App, activa con `gh variable set BOT_APP_CLIENT_ID --body "CLIENT_ID"`.

Los seis flujos de publicación dependen exclusivamente de la App. Si falla la autenticación, revisa el Client ID, la clave privada y los permisos de instalación. Repite el diagnóstico antes de reintentar la publicación. Eliminar la variable no activa ningún mecanismo alternativo.

## Revisión y actualizaciones

Mantén obligatorios `Lint de archivos YAML`, `Validar retos y archivos del PR` y `Calidad integral del PR` con origen GitHub Actions. Este último exige pruebas de certificados, validadores y controles de seguridad en cada PR. Incluye enlaces y pruebas del proyecto según los archivos modificados, también al renombrarlos. Una ejecución manual de Validar Sintaxis YAML incluye ambas suites. En push, enlaces y proyecto tienen ejecuciones independientes.

Las actualizaciones de Dependabot deben proceder del bot en una rama del repositorio y limitarse a modificaciones de archivos de dependencias, Dockerfiles previstos o workflows. Siguen sujetas a revisión de propietarios y CI. Las entregas de estudiantes se evalúan por autor del PR. El comentario público requiere un reporte asociado a la revisión vigente. Ejecuta `python scripts/ci/test_flujos_pr.py` con PyYAML y Node para probar estos controles sin publicar comentarios.

Los instructores con acceso de escritura figuran en [CODEOWNERS](.github/CODEOWNERS). La regla de main requiere actualizar la rama y revisar el último cambio. La excepción de administrador sigue activa para la operación del bot y las intervenciones autorizadas.

Para actualizar el entorno Python de CI, modifica `scripts/ci/python/requirements.in`, ejecuta el comando del encabezado de `requirements.txt` con Python 3.12 y revisa los cambios de versiones y hashes. Prueba en un entorno limpio con `python -m pip install --require-hashes --only-binary=:all: -r scripts/ci/python/requirements.txt`. Para las imágenes de ejemplos consulta el digest del índice multiplataforma con `docker buildx imagetools inspect IMAGEN:ETIQUETA` antes de actualizarlo. Los enunciados rotos y las soluciones de la comunidad conservan su propósito educativo.

Ejecuta `node --test scripts/test-fuzz.js` para reproducir las pruebas de entradas generadas con semilla fija.

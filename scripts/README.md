# ⚙️ Scripts de Automatización y Validación

> 🏠 [Inicio](../README.md) · 🎓 [Certificados](../certificados/README.md) · 🏆 [Asistentes](../ASISTENTES.md)

Esta carpeta reúne los scripts que validan los retos semanales, calculan el ranking de gamificación, emiten certificados verificables y ejecutan comprobaciones de CI. Se mantienen aquí sin moverlos para preservar las rutas usadas por GitHub Actions.

---

## 🧩 Gamificación, Asistentes y Retos

| Script | Lenguaje | Propósito |
| :--- | :---: | :--- |
| [`generar-asistentes.js`](./generar-asistentes.js) | Node.js | Evalúa entregas en `aportes-comunidad/soluciones-retos/`, calcula XP/rangos, genera los portafolios individuales, actualiza `ASISTENTES.md` (tabla + mosaico) y el podio Top 10 de `README.md`. |
| [`bonus-comunidad.js`](./bonus-comunidad.js) | Node.js | Valida y gestiona evidencias de bonus de comunidad (`comunidad-bonus.json`: PRs, peer review, publicaciones, video demo). |
| [`verificar-reto.sh`](./verificar-reto.sh) | Bash | Validador local rápido para comprobar retos rotos antes de abrir un Pull Request. |

El workflow de gamificación publica cambios con `GITHUB_TOKEN` cuando no existe la variable `BOT_APP_CLIENT_ID`. Si se configura, usa además el secreto `BOT_APP_PRIVATE_KEY` para autenticar la GitHub App. La identidad elegida debe tener permiso para escribir en la rama de destino, incluidas sus reglas de protección.

---

## 🎓 Certificados Verificables

| Script | Lenguaje | Propósito |
| :--- | :---: | :--- |
| [`certificados.py`](./certificados.py) | Python | Genera PDFs con `reportlab`, ID único `KCF-...`, código QR, duración (`7 semanas` o `7 semanas + Proyecto Final`), páginas de verificación y botón en el portafolio. |
| [`aprobaciones.py`](./aprobaciones.py) | Python | Gestiona solicitudes y registros de aprobación individual de participantes que alcanzan `32/32` retos. |
| [`publicar-certificados.py`](./publicar-certificados.py) | Python | Publica los PDFs originales en releases inmutables de GitHub y verifica integridad SHA-256. |

---

## 🔍 Utilidades de CI (`scripts/ci/`)

| Script | Lenguaje | Propósito |
| :--- | :---: | :--- |
| [`ci/validar_documentacion.py`](./ci/validar_documentacion.py) | Python | Valida estructura y consistencia de documentación Markdown del repositorio. |
| [`ci/validar_workloads.py`](./ci/validar_workloads.py) | Python | Verifica manifiestos y cargas de trabajo de Kubernetes. |
| [`ci/compatibilidad.sh`](./ci/compatibilidad.sh) | Bash | Comprueba la matriz de versiones de herramientas definida en [`COMPATIBILIDAD.md`](../COMPATIBILIDAD.md). |
| [`ci/analizar-imagenes.sh`](./ci/analizar-imagenes.sh) | Bash | Analiza imágenes de contenedores en CI. |
| [`ci/test_workloads.py`](./ci/test_workloads.py) | Python | Pruebas unitarias de los validadores de cargas de trabajo. |

---

## 🧪 Cómo ejecutar las pruebas

Consulta el [entorno de desarrollo](../docs/desarrollo/entorno.md) y ejecuta `make setup` y `make validate` desde la raíz.

---

⬅️ [Volver al inicio](../README.md) · 🧭 [Documentación de desarrollo](../docs/README.md)

# 🎓 Certificados Verificables — Fundamentos de Docker y Kubernetes

¿Completaste el recorrido de **De Cero a Capitán en Kubernetes** con **Cloud Native Medellín**? Aquí te explicamos paso a paso cómo obtener, descargar, compartir y verificar tu **Certificado de Participación oficial en PDF** (con identificador único y código QR).

> 🔗 **[Ir al Portal Público de Verificación](https://edwinbermudez91.github.io/Fundamentos-Kubernetes/certificados/)**

---

## 🧭 ¿Cómo obtener tu certificado en 3 pasos?

### 1️⃣ Regístrate en el Muro de Asistentes
Asegúrate de aparecer registrado en el [**Muro de Asistentes (`ASISTENTES.md`)**](../ASISTENTES.md) con tu **nombre completo exacto** (tal como quieres que aparezca en el certificado) usando el [Formulario de Registro / Actualización](https://github.com/edwinbermudez91/Fundamentos-Kubernetes/issues/new?template=registro-asistente.yml).

### 2️⃣ Completa los 32 retos rotos oficiales (semanas `00` a `06`)
Envía tus soluciones vía Pull Request y verifica que los checks automáticos queden en verde:

| Semana | Retos rotos | Duración en tu certificado |
| :--- | :---: | :--- |
| **Semana 00** · Docker & OCI | 5 retos | Incluida |
| **Semana 01** · Pods & Arquitectura | 4 retos | Incluida |
| **Semana 02** · Deployments | 4 retos | Incluida |
| **Semana 03** · Services & Gateway API | 4 retos | Incluida |
| **Semana 04** · Config & Storage | 5 retos | Incluida |
| **Semana 05** · Seguridad & RBAC | 4 retos | Incluida |
| **Semana 06** · Helm Charts | 6 retos | Incluida |
| **Total obligatorio** | **32 retos** | **`Duración: 7 semanas`** |
| **Proyecto Final** *(opcional)* | KubeCafé Express | **`Duración: 7 semanas + Proyecto Final`** |

> 💡 **Las bitácoras y el XP adicional son opcionales** para obtener el certificado, pero te ayudan a subir de rango y enriquecer tu portafolio.

### Insignias de Capitán, Arquitecto y Almirante

Con los 32 retos y la autorización recibes **Capitán K8s**. Si completas las siete semanas y alcanzas 1.000 XP, puedes obtener también **Almirante K8s**. Si ya tienes certificado, el sistema solicita una revisión de ascenso en Actions. Si ya cumples ambos requisitos en tu primera emisión, la aprobación cubre las dos insignias.

Al acreditar el proyecto final KubeCafé Express en tu ficha obtienes **Arquitecto K8s**, independientemente de los XP. Puedes conservar las tres insignias. Consulta la [guía de emisión manual con CertDirectory Free](CertDirectory.md).

Cada insignia tiene su propia descarga Open Badges 2.0 en la ficha. Se conserva el ID del certificado y una revocación invalida ambas insignias.

#### Descarga e importación opcional en Credly

Abre la ficha vigente desde el QR y elige **PNG** o **JSON** en cada rango. El PNG incluye la misma declaración JSON en un bloque `iTXt` de nombre `openbadges` sin compresión, según [Open Badges 2.0](https://www.imsglobal.org/sites/default/files/Badges/OBv2p0Final/baking/index.html). Conserva el PNG original porque las capturas y las conversiones pueden perder los metadatos.

En tu cuenta de Credly abre **Profile → Badge Wallet → + Upload Other Badges → Upload credential**. Selecciona el PNG, revisa los datos y la visibilidad y confirma con **Add Badge**. Consulta la [guía oficial](https://support.credly.com/hc/en-us/articles/30107800919707-How-to-Add-an-Outside-Badge-to-Your-Credly-Profile).

El titular se identifica por su perfil de GitHub. Si Credly requiere verificar un correo asociado a la insignia, podría rechazarla. En ese caso comparte la URL de verificación. La descarga no envía información a Credly y la importación externa depende de la plataforma.

### 3️⃣ Espera la aprobación y descarga tu PDF
Cuando el bot detecte tus **32 retos completos**, enviará una solicitud de revisión al organizador. Una vez aprobada, el sistema generará **automáticamente**:
- Tu **certificado en PDF** con tu nombre, duración, fecha de emisión, **ID único (`KCF-...`)** y **código QR**.
- Tu **página pública de verificación** en GitHub Pages.
- El botón **`🎓 Descargar mi certificado`** directamente dentro de tu portafolio en `aportes-comunidad/soluciones-retos/<tu-usuario>/README.md`.

---

## 🔍 ¿Cómo verificar que un certificado es auténtico?

1. Escanea el **código QR** del PDF o entra al [Portal de Verificación](https://edwinbermudez91.github.io/Fundamentos-Kubernetes/certificados/) con el ID `KCF-...`.
2. Comprueba que la dirección empiece exactamente por:
   `https://edwinbermudez91.github.io/Fundamentos-Kubernetes/certificados/`
3. Verifica que el estado sea **`Vigente`** y que coincidan el **nombre**, la **duración** y el **ID** con el archivo PDF.
4. En **Comprueba la integridad del PDF**, elige un archivo de hasta 12 MB. Tu navegador calcula su SHA-256 y contrasta la ficha y el archivo con la publicación vigente de GitHub. El archivo permanece en tu equipo. Una versión anterior puede diferir aunque el ID se conserve.
5. Para mayor seguridad, descarga siempre el original desde el botón **Descargar PDF** de esa página (los originales se alojan en [releases inmutables de GitHub](https://docs.github.com/en/code-security/concepts/supply-chain-security/immutable-releases)).

---

## ❓ Preguntas Frecuentes

- **¿Cuánto tarda en aparecer mi certificado después de terminar el último reto?**  
  La detección corre automáticamente cada vez que termina la evaluación de gamificación y también una vez al día a las **7:25 a. m. (hora de Colombia)**. Después solo queda a la espera de la aprobación del organizador.
- **¿Puedo cambiar cómo aparece mi nombre en el certificado?**  
  Si aún no ha sido emitido, actualiza tus datos en el [Formulario de Registro](https://github.com/edwinbermudez91/Fundamentos-Kubernetes/issues/new?template=registro-asistente.yml). Si ya se emitió y tiene un error, abre un Issue avisando al equipo organizador.
- **¿Qué pasa si hice el Proyecto Final después de recibir mi certificado?**  
  El bot propone la actualización cuando el proyecto queda validado. Tras la aprobación, el PDF indica **7 semanas + Proyecto Final** y conserva tu ID y la fecha de emisión original.
- **¿Cómo lo comparto en LinkedIn?**  
  Para publicar el logro, pulsa **Copiar texto**, luego **Compartir en LinkedIn** y pega el mensaje antes de publicar. La descarga de la insignia JSON vinculada al perfil público de GitHub se habilita al configurar el campo `email` con el contacto público del emisor en [emisor.json](./emisor.json).

  Pulsa **Agregar a LinkedIn** desde la ficha o el portafolio. Confirma los campos antes de guardar. También puedes agregar la credencial en **Licencias y certificaciones** usando [Cloud Native Colombia](https://www.linkedin.com/company/cloud-native-colombia/) (ID 96950735) como organización emisora, tu **ID `KCF-...`** y la URL de verificación de tu certificado.

---

<details>
<summary><b>🔧 Notas técnicas para el equipo organizador</b></summary>
<br>

- **Aprobación individual:** en [Actions → Aprobar certificado](https://github.com/edwinbermudez91/Fundamentos-Kubernetes/actions/workflows/aprobar-certificado.yml), revisa la solicitud en estado **Waiting**, pulsa **Review deployments**, marca `certificados` y elige **Approve and deploy** o **Reject**. El entorno `certificados` solo acepta `main` y exige la revisión de `@edwinbermudez91`.
- **Emisión y releases inmutables:** [certificados.yml](../.github/workflows/certificados.yml) vuelve a validar los 32 retos, genera el PDF con [`scripts/certificados.py`](../scripts/certificados.py), actualiza el portafolio con el [token de publicación](../SECURITY.md#publicación-con-github-app) y publica los originales con [`scripts/publicar-certificados.py`](../scripts/publicar-certificados.py) en una release inmutable. Los 8 certificados iniciales mantienen su referencia en [`kcf-autorizaciones-001`](https://github.com/edwinbermudez91/Fundamentos-Kubernetes/releases/tag/kcf-autorizaciones-001).
- **Regenerar / revocar:**
  - En **Aprobar certificado → Run workflow** selecciona main, la operación **Regenerar** y el usuario sin @. Comprueba los datos y aprueba la solicitud individual. Se conservan fecha e ID y se publica una nueva versión. Se bloquea la operación si cambia el titular, falta autorización, hay una revocación o se pierden requisitos.
  - El historial de solicitudes se guarda en `certificados/historial.json` y sus versiones en Git. Una solicitud rechazada requiere una nueva revisión manual. La detección automática distingue **Certificado** y **Proyecto final**. Las discrepancias de identidad se marcan para revisión sin sustituir el nombre.
  - El registro se compara con los tags de emisión, el HTML generado y los SHA-256 de los PDF y actas. Solo la emisión de un certificado nuevo puede generar un comentario en un PR fusionado del titular con entregas. Si falta ese PR, se deja un aviso en Actions.
  - El job de publicación reintenta fallos transitorios y puede completar un borrador parcial. Si persiste el fallo, revisa **Publicar** en la ejecución original y reintenta el job fallido dentro de los tres días de retención del parche. Ante discrepancias con el original, revisa los archivos antes de intervenir.
  - En [Revocar certificado](https://github.com/edwinbermudez91/Fundamentos-Kubernetes/actions/workflows/revocar-certificado.yml), selecciona **Run workflow** en main. Introduce el ID completo y el usuario sin @. Revisa ambos datos antes de aprobar en el entorno protegido. La operación retira la copia del PDF en main y los botones del portafolio, y marca la ficha y la insignia como revocadas. El original histórico sigue en la release inmutable.
- El [panel de auditoría](https://github.com/edwinbermudez91/Fundamentos-Kubernetes/actions/workflows/auditar-certificados.yml) está en el resumen de cada ejecución. Cada seis horas comprueba el registro frente a las publicaciones originales. Los errores aparecen en Actions. Las solicitudes y las decisiones se actualizan al ejecutar la emisión.
- El portal calcula la tasa de finalización sobre participantes registrados sin instructores, independientemente de la aprobación. La cifra se actualiza al evaluar o revocar.
- Para probar la recuperación, la auditoría simula una interrupción tras subir el PDF y verifica que al reanudar solo se agrega el acta pendiente.
- **Uso local de pruebas:** `python -m pip install reportlab==4.4.10` y `python scripts/certificados.py --emitir usuario-ejemplo` (solo en copias temporales; las emisiones oficiales se publican desde GitHub Actions).

</details>

---

⬅️ [Volver al repositorio principal](../README.md) · 👥 [Muro de Asistentes](../ASISTENTES.md)

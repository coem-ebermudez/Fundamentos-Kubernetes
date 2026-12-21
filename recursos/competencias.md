# 🧭 ¿Qué sabes hacer al completar KubeCafé?

> 🏠 [Inicio](../README.md) · 🏆 [Portafolios](../ASISTENTES.md) · 🎓 [Certificados](../certificados/README.md) · 📚 [Ediciones](../CHANGELOG.md)

Usa esta matriz para preparar tu portafolio. Elige una evidencia de tu propia entrega y explica qué fallaba, cómo lo corregiste y qué comprobaste después. Los ejemplos son opcionales. Oculta credenciales y datos privados antes de compartirlos.

| Módulo | Habilidad que puedes demostrar | Evidencia para tu portafolio |
| :--- | :--- | :--- |
| [🐳 00 · Docker](../semana-00-fundamentos-docker/README.md) | Construir una imagen que ejecute la aplicación sin privilegios y excluya archivos sensibles. | Tu Dockerfile, el archivo `.dockerignore` y el UID del proceso. |
| [🌱 01 · Pods](../semana-01-arquitectura/README.md) | Distinguir un error de imagen de una caída del proceso o un problema de planificación. | Un evento de `kubectl describe pod`, la corrección y el estado final. |
| [🔄 02 · Deployments](../semana-02-deployments/README.md) | Corregir selectores y recuperar una versión funcional tras una actualización fallida. | Historial de revisiones y resultado de `kubectl rollout status`. |
| [🌐 03 · Redes](../semana-03-services-gateway/README.md) | Rastrear una petición desde HTTPRoute hasta el puerto del contenedor. | Ruta aceptada, EndpointSlices y respuesta HTTP del servicio. |
| [💾 04 · Configuración y almacenamiento](../semana-04-configuracion-almacenamiento/README.md) | Corregir referencias de configuración y montar almacenamiento persistente. | PVC en estado `Bound` y comprobación del archivo montado. |
| [🛡️ 05 · Seguridad y operación](../semana-05-operacion-seguridad/README.md) | Diagnosticar reinicios, ajustar memoria y aplicar permisos mínimos con RBAC. | Causa del reinicio y resultado de `kubectl auth can-i` para dos acciones distintas. |
| [⚓ 06 · Helm](../semana-06-helm/README.md) | Reparar plantillas y probar una actualización y su reversión. | Resultados de `helm lint`, `helm test` y `helm history`. |
| [🎓 Proyecto · KubeCafé Express](../proyecto-final/README.md) | Integrar Harbor, Helm, PostgreSQL y Argo CD y comprobar la recuperación de la aplicación. | Bitácora del proyecto y capturas del sello de inspección y de Argo CD sincronizado. |

## 💬 Cómo contar tu experiencia

> «El Service no encontraba los Pods porque el selector no coincidía con sus etiquetas. Corregí el manifiesto, confirmé que aparecían los endpoints y probé la ruta con una petición HTTP».

Adapta el ejemplo a tu caso y enlaza tu PR. Para orientar tu estudio, las semanas 01 a 04 practican tareas de administración y desarrollo de aplicaciones (CKA y CKAD). La semana 05 introduce temas de seguridad (CKS). Estas referencias son orientativas. Las insignias del grupo de estudio son propias de la comunidad.

# 🧰 Recursos, Guías Técnicas y Simulador — KubeCafé

> 🏠 [Inicio](../README.md) · 🎓 [Certificados](../certificados/README.md) · 🏆 [Asistentes](../ASISTENTES.md)

En esta carpeta encontrarás todas las guías complementarias, herramientas visuales y presentaciones oficiales del workshop **De Cero a Capitán en Kubernetes** (**Cloud Native Medellín**).

---

## 🎮 Simulador y Analogía del Taller

| Recurso | Descripción |
| :--- | :--- |
| [**🎛️ Panel Interactivo 360° (`panel-interactivo-kubecafe.html`)**](./panel-interactivo-kubecafe.html) | Panel interactivo unificado con las 7 semanas (`S00` a `S06`) y pestaña integrada del Simulador de Arquitectura ([abrir en GitHub Pages](https://edwinbermudez91.github.io/Fundamentos-Kubernetes/recursos/panel-interactivo-kubecafe.html)). |
| [**🎮 Simulador Interactivo KubeCafé (`simulador-interactivo-kubernetes.html`)**](./simulador-interactivo-kubernetes.html) | Simulador visual en el navegador ([abrir en GitHub Pages](https://edwinbermudez91.github.io/Fundamentos-Kubernetes/recursos/simulador-interactivo-kubernetes.html)) para ver paso a paso cómo viaja el tráfico (`Gateway API`, `Service`, `Pods`) y cómo opera el *Self-Healing*. |
| [**🖼️ Generador de Tarjeta PNG (`tarjeta-portafolio.html`)**](./tarjeta-portafolio.html) | Generador de tarjeta visual (`1200×630`) con rango, XP e insignias lista para descargar y compartir en LinkedIn y redes. |
| [**☕ De un Tinto a Kubernetes (`de-un-tinto-a-kubernetes.md`)**](./de-un-tinto-a-kubernetes.md) | Guía visual completa con diagramas Mermaid y la analogía de la cafetería KubeCafé conectando todas las semanas. |
| [**📊 Diapositivas en PDF (`diapositivas/`)**](./diapositivas/README.md) | Presentaciones oficiales del workshop listas para descargar (`0.Fundamentos-Docker.pdf` hasta `6.KubeCafe-Helm-Charts-y-Despliegues-Parametrizados.pdf`). |
| [**🎓 Proyecto Final (`proyecto-final/`)**](../proyecto-final/README.md) | Proyecto integrador E2E **KubeCafé Express** (`Docker + Harbor + StatefulSet + NetworkPolicy + Helm + Argo CD + Prometheus & Grafana`). |

---

## 🛠️ Guías Técnicas, Seguridad y Flujo de Trabajo

| Guía | Descripción |
| :--- | :--- |
| [**⌨️ Shell DX para Kubernetes (`guia-shell-dx-kubernetes.md`)**](./guia-shell-dx-kubernetes.md) | Cómo configurar tu terminal profesional con `kubectl` autocomplete, alias `k`, `kubectx`, `kubens`, `k9s` y `stern`. |
| [**📋 Cheat Sheet de `kubectl` (`cheatsheet-kubectl.md`)**](./cheatsheet-kubectl.md) | Hoja de referencia rápida con comandos de inspección, diagnóstico (`describe`, `logs`, `events`) y redes para principiantes. |
| [**🛡️ Seguridad de Imágenes con Trivy (`guia-trivy-seguridad.md`)**](./guia-trivy-seguridad.md) | Escaneo de vulnerabilidades (CVEs) en imágenes Docker, `Dockerfile` y manifiestos antes de desplegar a producción. |
| [**🏪 Registro Privado con Harbor (`guia-harbor-registry.md`)**](./guia-harbor-registry.md) | Cómo operar un registro OCI empresarial con firma de imágenes y escaneo integrado. |
| [**🤖 IA Local con Ollama (`guia-ollama-ia-local.md`)**](./guia-ollama-ia-local.md) | Ejecución de modelos de lenguaje (LLMs) locales en CPU con Docker y Kubernetes. |
| [**🔄 Cómo Sincronizar tu Fork (`como-sincronizar-tu-fork.md`)**](./como-sincronizar-tu-fork.md) | Paso a paso visual para traer los últimos cambios del repositorio oficial sin conflictos. |
| [**❓ Preguntas Frecuentes (`faq.md`)**](./faq.md) | Respuestas a dudas reales de la comunidad y bitácoras (inmutabilidad de Pods, `port-forward` vs `Service`, `Pending`, YAML). |
| [**☁️ GitHub Codespaces (`codespaces.md`)**](./codespaces.md) | Guía opcional paso a paso (con disclaimers de cuota gratuita) para practicar en el navegador sin instalar nada local. |
| [**🏅 Portafolio y Badges (`portafolio-y-badges.md`)**](./portafolio-y-badges.md) | Cómo funciona el sistema automático de puntos (XP), rangos e insignias para compartir en LinkedIn y GitHub. |
| [**🐝 Laboratorios Interactivos de Cilium (Isovalent Labs)**](https://labs.isovalent.com/#/overview) | Plataforma oficial gratuita de ejercicios prácticos de **Cilium**, eBPF, Gateway API, Network Policies y Hubble. |
| [**🎯 Mock Exams para Certificación CKNE (Isovalent Labs)**](https://labs.isovalent.com/#/ckne) | Simulacros de examen y laboratorios gratuitos de preparación para **CKNE** (*Certified Kubernetes Network Engineer*). |

---

## 🎨 Activos Visuales y Compatibilidad

| Carpeta / Archivo | Contenido |
| :--- | :--- |
| [`diapositivas/`](./diapositivas/README.md) | Presentaciones en PDF de las semanas `00` a `06`. |
| [`insignias/`](./insignias) | Medallones hexagonales SVG por semana, rangos y botones reutilizables. |
| [`img/`](./img) | Banners y gráficos para difusión en comunidad y redes (LinkedIn). |
| [`COMPATIBILIDAD.md`](../COMPATIBILIDAD.md) | Matriz de versiones compatibles de Kubernetes, Kind, Cilium y Helm. |

> 💡 Los archivos `.html` permanecen en la raíz de `recursos/` para no romper enlaces públicos ya compartidos en GitHub Pages.

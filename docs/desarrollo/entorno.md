# 🧰 Entorno de desarrollo

> 🧭 [Mantenimiento](../README.md) · Desarrollo · 🏠 [Inicio](../../README.md)

Desde la raíz, con Make, Bash, Node.js 20 o posterior, Helm y Python 3.12 o `uv`, ejecuta:

```bash
make setup
make validate
```

El primer comando instala dependencias con hashes en `.venv-ci` y conserva tu `.venv`. El [Dev Container](../../.devcontainer/devcontainer.json) ejecuta la preparación al crearse. Usa el perfil base de la matriz de compatibilidad para Kind, kubectl y Helm. Para actualizar las bibliotecas de PDF y QR, usa el comando del encabezado de [portal.txt](../../scripts/ci/python/portal.txt) y revisa el cambio de hashes.

| Comando | Cobertura |
| --- | --- |
| `make lint` | Sintaxis de Bash y JavaScript, YAML y documentación |
| `make test` | Bonus, avisos, entradas inválidas y flujos de PR simulados |
| `make test-certificados` | Retos, portafolio, insignias, emisión, QR y revocación |
| `make test-kubernetes` | Helm y pruebas de recursos renderizados sin desplegar |
| `make validate` | Las cuatro comprobaciones anteriores |
| `make portal` | Descargas públicas y contraste con las releases inmutables |
| `make recuperacion` | Reconstrucción en una copia temporal |

Los dos últimos comandos requieren red, GitHub CLI autenticado y las etiquetas completas del repositorio original. Las pruebas locales usan soluciones semanales sintéticas y revisiones simuladas. No crean participantes ni emiten credenciales públicas.

Continúa con las [pruebas de integración](pruebas.md).

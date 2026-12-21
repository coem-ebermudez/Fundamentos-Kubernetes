SHELL := /bin/bash
.DEFAULT_GOAL := validate
ENV_DIR := $(CURDIR)/.venv-ci
export VIRTUAL_ENV := $(ENV_DIR)
export PATH := $(ENV_DIR)/bin:$(PATH)
PYTHON ?= python3.12
LOCKS := -r scripts/ci/python/requirements.txt -r scripts/ci/python/portal.txt

.PHONY: insignia setup lint test test-certificados test-kubernetes validate portal recuperacion

insignia:
	python3 scripts/programa.py

setup:
	@if command -v uv >/dev/null; then \
	  test -x "$(ENV_DIR)/bin/python" || uv venv --python 3.12 "$(ENV_DIR)" || exit 1; \
	  uv pip install --python "$(ENV_DIR)/bin/python" --require-hashes --only-binary :all: $(LOCKS); \
	else \
	  $(PYTHON) -m venv "$(ENV_DIR)" && "$(ENV_DIR)/bin/python" -m pip install --require-hashes --only-binary=:all: $(LOCKS); \
	fi
	@"$(ENV_DIR)/bin/python" -c 'import sys; assert sys.version_info[:2] == (3, 12)'
	@node --version && helm version --short

lint: insignia
	node --check scripts/generar-asistentes.js
	@for f in .devcontainer/*.sh scripts/*.sh scripts/ci/*.sh proyecto-final/scripts/*.sh; do bash -n "$$f" || exit 1; done
	"$(ENV_DIR)/bin/yamllint" -c .yamllint.yml .
	"$(ENV_DIR)/bin/python" scripts/ci/validar_documentacion.py

test:
	node --test scripts/test-bonus.js scripts/test-avisos.js scripts/test-fuzz.js scripts/test-metricas.js
	"$(ENV_DIR)/bin/python" scripts/ci/test_flujos_pr.py
	"$(ENV_DIR)/bin/python" scripts/ci/test_forks.py

test-certificados:
	node scripts/test-validadores.js --trayectoria
	"$(ENV_DIR)/bin/python" -m unittest discover -s scripts -p 'test_*.py'

test-kubernetes:
	helm lint semana-06-helm/1.ejemplos/kubecafe-chart
	helm lint semana-06-helm/1.ejemplos/kubecafe-chart -f semana-06-helm/1.ejemplos/kubecafe-chart/values-prod.yaml
	helm lint proyecto-final/chart/kubecafe-express
	"$(ENV_DIR)/bin/python" scripts/ci/test_workloads.py

validate: lint test test-certificados test-kubernetes

portal:
	"$(ENV_DIR)/bin/python" scripts/portal_certificados.py portal

recuperacion:
	"$(ENV_DIR)/bin/python" scripts/portal_certificados.py recuperacion

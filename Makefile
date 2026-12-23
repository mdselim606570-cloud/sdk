SHELL := /bin/bash
.SHELLFLAGS := -eu -o pipefail -c

SCRIPTS := scripts

.PHONY: help
help: ## Show this help
	@grep -hE '^[a-zA-Z_-]+:.*?## ' $(MAKEFILE_LIST) | awk 'BEGIN {FS = ":.*?## "}; {printf "  %-16s %s\n", $$1, $$2}'

.PHONY: bootstrap doctor
bootstrap: ## Install toolchains (Go, Rust, uv, Node) then dependencies
	$(SCRIPTS)/bootstrap.sh

doctor: ## Verify required tools are installed
	$(SCRIPTS)/bootstrap.sh --check --no-setup

.PHONY: setup
setup: ## Install dependencies for all languages
	$(SCRIPTS)/setup.sh

.PHONY: check
check: ## Lint/typecheck/test every language (per-language CI checks)
	$(SCRIPTS)/check.sh

.PHONY: test
test: ## Run test suites for every language
	$(SCRIPTS)/test.sh

.PHONY: build
build: ## Build every language
	$(SCRIPTS)/build.sh

.PHONY: qa
qa: ## Full local gate: checks + build
	$(SCRIPTS)/qa.sh

# Per-language entry points
.PHONY: go-check rust-check python-check typescript-check build-go
go-check: ## Go: gofmt + vet + test -race for every module
	$(SCRIPTS)/go-check.sh
rust-check: ## Rust: fmt + clippy + doc + test (CI checks)
	$(SCRIPTS)/rust-check.sh
python-check: ## Python: poe qa (lint + typecheck + test)
	$(SCRIPTS)/python-check.sh
typescript-check: ## TypeScript: eslint + tsc + vitest (CI checks)
	$(SCRIPTS)/typescript-check.sh
build-go: ## Go: build every module
	$(SCRIPTS)/go-build.sh

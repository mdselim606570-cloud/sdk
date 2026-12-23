#!/usr/bin/env bash
# Install dependencies for all language trees.
source "$(dirname "${BASH_SOURCE[0]}")/lib.sh"

info "python: uv sync"
(cd "$ROOT/python" && uv sync)

info "rust: cargo fetch"
(cd "$ROOT/rust" && cargo fetch || true)

info "go: download modules"
while IFS= read -r dir; do
  (cd "$dir" && go mod download) || true
done <<< "$GO_MODULES"

if command -v node >/dev/null 2>&1; then
  info "typescript: pnpm install"
  (cd "$ROOT/typescript" && corepack pnpm install) || true
fi

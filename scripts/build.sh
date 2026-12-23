#!/usr/bin/env bash
# Build every language tree.
source "$(dirname "${BASH_SOURCE[0]}")/lib.sh"

status=0

info "go: build"
"$ROOT/scripts/go-build.sh" || status=1

if command -v cargo >/dev/null 2>&1; then
  info "rust: build"
  (cd "$ROOT/rust" && cargo build --workspace) || status=1
fi

if command -v uv >/dev/null 2>&1; then
  info "python: build"
  (cd "$ROOT/python" && uv run poe dist) || status=1
fi

if command -v node >/dev/null 2>&1; then
  info "typescript: build"
  (cd "$ROOT/typescript" && corepack pnpm -r --if-present build) || status=1
fi

exit "$status"

#!/usr/bin/env bash
# Run tests for every language tree.
source "$(dirname "${BASH_SOURCE[0]}")/lib.sh"

status=0

info "go: tests"
"$ROOT/scripts/go-check.sh" || status=1   # go-check includes go test -race

if command -v cargo >/dev/null 2>&1; then
  info "rust: tests"
  (cd "$ROOT/rust" && cargo test --workspace --locked) || status=1
fi

if command -v uv >/dev/null 2>&1; then
  info "python: tests"
  (cd "$ROOT/python" && uv run poe test) || status=1
fi

if command -v node >/dev/null 2>&1; then
  info "typescript: tests"
  (cd "$ROOT/typescript" && corepack pnpm -r --if-present test) || status=1
fi

exit "$status"

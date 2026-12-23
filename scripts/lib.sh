#!/usr/bin/env bash
# Shared helpers for the root development scripts.

set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

# Pick up toolchains installed by scripts/bootstrap.sh even in non-login shells.
for _dir in "$HOME/.local/go/bin" "$HOME/.local/cargo/bin" "$HOME/.local/node/bin" "$HOME/.local/bin"; do
  [ -d "$_dir" ] && PATH="$_dir:$PATH"
done
unset _dir
if [ -d "$HOME/.local/cargo" ] && [ -z "${CARGO_HOME:-}" ]; then export CARGO_HOME="$HOME/.local/cargo"; fi
if [ -d "$HOME/.local/rustup" ] && [ -z "${RUSTUP_HOME:-}" ]; then export RUSTUP_HOME="$HOME/.local/rustup"; fi
export PATH

GO_MODULES="$(find "$ROOT/go" -name go.mod -not -path '*/vendor/*' -exec dirname {} \; | sort)"

info() { printf '\033[1m==> %s\033[0m\n' "$*"; }
die() { printf 'error: %s\n' "$*" >&2; exit 1; }

require() {
  command -v "$1" >/dev/null 2>&1 || die "'$1' is required but not installed"
}

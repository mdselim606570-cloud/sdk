#!/usr/bin/env bash
# Bootstrap the development toolchains required by this monorepo.
#
# Installs into ~/.local (no sudo required):
#   - Go          (version from go/*/go.mod)
#   - Rust        (rustup; toolchain pinned by rust/rust-toolchain.toml)
#   - uv          (Astral installer; Python deps are synced by setup.sh)
#   - Node.js 22  (needed for node-based tests, e.g. rust/scripts/pr-policy.test.js)
#
# Usage:
#   scripts/bootstrap.sh           install anything missing, then run setup.sh
#   scripts/bootstrap.sh --check   only verify tools, report missing ones
#   scripts/bootstrap.sh --lint    also install golangci-lint (pinned version)
#   scripts/bootstrap.sh --no-setup  skip dependency install after bootstrapping
set -euo pipefail

source "$(dirname "${BASH_SOURCE[0]}")/lib.sh"

LOCAL="$HOME/.local"
GO_VERSION="$(sed -n 's/^go \([0-9.]*\).*/\1/p' "$ROOT/go/blob/go.mod" | head -1)"
GO_VERSION="${GO_VERSION:-1.25.0}"
NODE_MAJOR=22

CHECK_ONLY=0
RUN_SETUP=1
WITH_LINT=0
for arg in "$@"; do
  case "$arg" in
    --check) CHECK_ONLY=1 ;;
    --no-setup) RUN_SETUP=0 ;;
    --lint) WITH_LINT=1 ;;
    -h|--help) sed -n '2,15p' "$0"; exit 0 ;;
    *) die "unknown argument: $arg" ;;
  esac
done

OS="$(uname -s)"   # Linux | Darwin
ARCH="$(uname -m)" # x86_64 | arm64 | aarch64
case "$ARCH" in
  x86_64|amd64) GOARCH=amd64; NODEARCH=x64 ;;
  arm64|aarch64) GOARCH=arm64; NODEARCH=arm64 ;;
  *) die "unsupported architecture: $ARCH" ;;
esac
case "$OS" in
  Linux) TAR="tar.xz"; ;;
  Darwin) TAR="tar.gz"; ;;
  *) die "unsupported OS: $OS (install Go, Rust, uv and Node manually)" ;;
esac

export PATH="$LOCAL/go/bin:$LOCAL/cargo/bin:$LOCAL/node/bin:$LOCAL/bin:$PATH"
export CARGO_HOME="$LOCAL/cargo" RUSTUP_HOME="$LOCAL/rustup"

have() { command -v "$1" >/dev/null 2>&1; }

missing=()
report() { # name, ok?
  if [ "$2" = 1 ]; then printf '  ok    %s\n' "$1"; else printf '  MISS  %s\n' "$1"; missing+=("$1"); fi
}

check_tools() {
  report "go"        "$(have go && echo 1 || echo 0)"
  report "cargo"     "$(have cargo && echo 1 || echo 0)"
  report "uv"        "$(have uv && echo 1 || echo 0)"
  report "node"      "$(have node && echo 1 || echo 0)"
  report "npm/npx"   "$(have npx && echo 1 || echo 0)"
  report "curl"      "$(have curl && echo 1 || echo 0)"
  if [ "$WITH_LINT" = 1 ]; then
    report "golangci-lint" "$(have golangci-lint && echo 1 || echo 0)"
  fi
}

fetch() { # url dest — curl with retries
  curl -fsSL --retry 3 -o "$2" "$1"
}

latest_go_version() {
  # newest stable from go.dev JSON
  curl -fsSL "https://go.dev/dl/?mode=json" \
    | grep -o '"version": *"go[0-9.]*"' | head -1 | grep -o 'go[0-9.]*' | tr -d 'go'
}

install_go() {
  local ver; ver="$(latest_go_version)"
  [ -n "$ver" ] || die "could not determine latest Go version"
  info "installing Go $ver -> $LOCAL/go"
  local oslow; oslow="$(echo "$OS" | tr '[:upper:]' '[:lower:]')"
  local ext; case "$OS" in Linux) ext=xz ;; Darwin) ext=gz ;; esac
  local tmp; tmp="$(mktemp -d)"
  fetch "https://go.dev/dl/go${ver}.${oslow}-${GOARCH}.tar.${ext}" "$tmp/go.tar.${ext}"
  mkdir -p "$LOCAL" && tar -C "$LOCAL" -xf "$tmp/go.tar.${ext}"
  rm -rf "$tmp"
  "$LOCAL/go/bin/go" version
}

install_rust() {
  info "installing rustup -> $LOCAL/cargo"
  export CARGO_HOME="$LOCAL/cargo" RUSTUP_HOME="$LOCAL/rustup"
  curl -fsSL https://sh.rustup.rs | sh -s -- -y --default-toolchain none --profile minimal
  # rust-toolchain.toml in rust/ pins the real toolchain on first cargo run
}

install_uv() {
  info "installing uv"
  curl -fsSL https://astral.sh/uv/install.sh | env INSTALLER_NO_MODIFY_PATH=1 sh
}

install_node() {
  info "installing Node.js $NODE_MAJOR -> $LOCAL/node"
  local oslow; oslow="$(echo "$OS" | tr '[:upper:]' '[:lower:]')"
  local ver
  ver="$(curl -fsSL "https://nodejs.org/dist/index.json" \
    | grep -o "\"version\":\"v${NODE_MAJOR}\.[0-9.]*\"" | head -1 | cut -d'"' -f4 | tr -d 'v')"
  [ -n "$ver" ] || die "could not determine Node $NODE_MAJOR version"
  local tmp; tmp="$(mktemp -d)"
  fetch "https://nodejs.org/dist/v${ver}/node-v${ver}-${oslow}-${NODEARCH}.${TAR#tar.}" "$tmp/node.$TAR"
  mkdir -p "$LOCAL/node" && tar -C "$LOCAL/node" --strip-components=1 -xf "$tmp/node.$TAR"
  rm -rf "$tmp"
  "$LOCAL/node/bin/node" --version
}

persist_path() {
  # Make ~/.local installs available in future shells (idempotent).
  local marker="# sdk-bootstrap PATH"
  for rc in "$HOME/.bashrc" "$HOME/.zshrc"; do
    [ -f "$rc" ] || continue
    grep -qF "$marker" "$rc" && continue
    cat >> "$rc" <<EOF

$marker
export PATH="$LOCAL/go/bin:$LOCAL/cargo/bin:$LOCAL/node/bin:$LOCAL/bin:\$PATH"
export CARGO_HOME="$LOCAL/cargo" RUSTUP_HOME="$LOCAL/rustup"
EOF
  done
}

main() {
  info "checking toolchains"
  check_tools

  if [ "$CHECK_ONLY" = 1 ]; then
    if [ "${#missing[@]}" -gt 0 ]; then
      printf '\nmissing: %s\n' "${missing[*]}"
      exit 1
    fi
    echo "all tools present"
    exit 0
  fi

  have go        || install_go
  if ! have cargo && ! have rustc; then install_rust; fi
  have uv        || install_uv
  have node      || install_node

  if [ "$WITH_LINT" = 1 ] && ! have golangci-lint; then
    local lint_ver; lint_ver="$(cat "$ROOT/go/.golangci-lint-version")"
    info "installing golangci-lint $lint_ver"
    (cd "$ROOT/go/blob" && GOBIN="$LOCAL/bin" go install \
      "github.com/golangci/golangci-lint/v2/cmd/golangci-lint@${lint_ver}")
  fi

  persist_path

  info "re-checking toolchains"
  missing=()
  check_tools
  [ "${#missing[@]}" -eq 0 ] || die "still missing after install: ${missing[*]}"

  if [ "$RUN_SETUP" = 1 ]; then
    "$ROOT/scripts/setup.sh"
  fi
  info "bootstrap complete"
}

main "$@"

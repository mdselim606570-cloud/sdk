#!/usr/bin/env bash
# Run the Rust workspace checks that CI runs (rust/lat.md/dev-process.md).
source "$(dirname "${BASH_SOURCE[0]}")/lib.sh"

require cargo
cd "$ROOT/rust"

info "cargo fmt --check"
cargo fmt --all -- --check

info "cargo clippy"
cargo clippy --workspace --all-targets --locked -- -D warnings

info "cargo doc"
RUSTDOCFLAGS="-D warnings" cargo doc --workspace --no-deps --locked

info "cargo test"
cargo test --workspace --locked

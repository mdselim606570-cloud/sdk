#!/usr/bin/env bash
# Full local gate. The per-language check scripts already include their
# test suites (go test -race, cargo test, poe qa), so this runs checks
# plus builds.
source "$(dirname "${BASH_SOURCE[0]}")/lib.sh"

"$ROOT/scripts/check.sh" || exit 1
"$ROOT/scripts/build.sh" || exit 1

#!/usr/bin/env bash
# Run the TypeScript workspace checks that CI runs: eslint, tsc --noEmit, vitest.
source "$(dirname "${BASH_SOURCE[0]}")/lib.sh"

require node
cd "$ROOT/typescript"

exec corepack pnpm check "$@"

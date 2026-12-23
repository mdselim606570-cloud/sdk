#!/usr/bin/env bash
# Run the Python workspace QA suite (lint, typecheck, tests) via poe.
source "$(dirname "${BASH_SOURCE[0]}")/lib.sh"

require uv
cd "$ROOT/python"

exec uv run poe qa "$@"

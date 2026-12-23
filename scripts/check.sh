#!/usr/bin/env bash
# Run lint/checks for every language tree.
source "$(dirname "${BASH_SOURCE[0]}")/lib.sh"

status=0
for script in go-check rust-check python-check typescript-check; do
  "$ROOT/scripts/$script.sh" || status=1
done
exit "$status"

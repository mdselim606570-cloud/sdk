#!/usr/bin/env bash
# Build every Go module under go/.
source "$(dirname "${BASH_SOURCE[0]}")/lib.sh"

require go

status=0
while IFS= read -r dir; do
  rel="${dir#"$ROOT"/}"
  info "go build ./... ($rel)"
  (cd "$dir" && go build ./...) || status=1
done <<< "$GO_MODULES"

exit "$status"

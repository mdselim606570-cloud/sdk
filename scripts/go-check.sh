#!/usr/bin/env bash
# Run checks for every Go module under go/: gofmt, go vet, go test -race.
source "$(dirname "${BASH_SOURCE[0]}")/lib.sh"

require go

status=0
while IFS= read -r dir; do
  rel="${dir#"$ROOT"/}"
  info "gofmt/vet/test -race ($rel)"
  (
    cd "$dir"
    unformatted="$(gofmt -l .)"
    if [ -n "$unformatted" ]; then
      printf 'gofmt needed for:\n%s\n' "$unformatted" >&2
      exit 1
    fi
    go vet ./...
    go test -race ./...
  ) || status=1
done <<< "$GO_MODULES"

exit "$status"

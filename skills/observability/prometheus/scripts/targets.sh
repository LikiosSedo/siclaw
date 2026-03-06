#!/bin/bash
set -euo pipefail

# List Prometheus scrape targets and their health.
# Usage: targets.sh [--credential <name>]

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
source "$SCRIPT_DIR/../../_lib/cred-helper.sh"
source "$SCRIPT_DIR/../../_lib/http-query.sh"

CRED_ARGS=()

while [[ $# -gt 0 ]]; do
  case "$1" in
    --credential) CRED_ARGS+=(--credential "$2"); shift 2 ;;
    *) echo "Unknown argument: $1" >&2; exit 1 ;;
  esac
done

resolve_credential prometheus "${CRED_ARGS[@]+"${CRED_ARGS[@]}"}"

http_get "/api/v1/targets"

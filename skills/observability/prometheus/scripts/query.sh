#!/bin/bash
set -euo pipefail

# Instant PromQL query via Prometheus HTTP API.
# Usage: query.sh --query <promql> [--credential <name>]

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
source "$SCRIPT_DIR/../../_lib/cred-helper.sh"
source "$SCRIPT_DIR/../../_lib/http-query.sh"

QUERY=""
CRED_ARGS=()

while [[ $# -gt 0 ]]; do
  case "$1" in
    --query) QUERY="$2"; shift 2 ;;
    --credential) CRED_ARGS+=(--credential "$2"); shift 2 ;;
    *) echo "Unknown argument: $1" >&2; exit 1 ;;
  esac
done

if [[ -z "$QUERY" ]]; then
  echo "Usage: query.sh --query <promql> [--credential <name>]" >&2
  exit 1
fi

resolve_credential prometheus "${CRED_ARGS[@]+"${CRED_ARGS[@]}"}"

http_get "/api/v1/query" "query=$(python3 -c "import urllib.parse; print(urllib.parse.quote('$QUERY'))" 2>/dev/null || echo "$QUERY")"

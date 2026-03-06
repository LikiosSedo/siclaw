#!/bin/bash
set -euo pipefail

# List active Prometheus alerts.
# Usage: alerts.sh [--state firing|pending] [--credential <name>]

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
source "$SCRIPT_DIR/../../_lib/cred-helper.sh"
source "$SCRIPT_DIR/../../_lib/http-query.sh"

STATE=""
CRED_ARGS=()

while [[ $# -gt 0 ]]; do
  case "$1" in
    --state) STATE="$2"; shift 2 ;;
    --credential) CRED_ARGS+=(--credential "$2"); shift 2 ;;
    *) echo "Unknown argument: $1" >&2; exit 1 ;;
  esac
done

resolve_credential prometheus "${CRED_ARGS[@]+"${CRED_ARGS[@]}"}"

response=$(http_get "/api/v1/alerts")

if [[ -n "$STATE" ]]; then
  echo "$response" | jq --arg state "$STATE" '{
    status: .status,
    data: {
      alerts: [.data.alerts[] | select(.state == $state)]
    }
  }' 2>/dev/null || echo "$response"
else
  echo "$response"
fi

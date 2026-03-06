#!/bin/bash
set -euo pipefail

# Range PromQL query via Prometheus HTTP API.
# Usage: query-range.sh --query <promql> [--start <time>] [--end <time>] [--step <dur>] [--credential <name>]
# Defaults: --start 1h ago, --end now, --step 60s
# Time formats: RFC3339, unix timestamp, or relative like "1h", "30m", "2d"

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
source "$SCRIPT_DIR/../../_lib/cred-helper.sh"
source "$SCRIPT_DIR/../../_lib/http-query.sh"

QUERY=""
START=""
END=""
STEP="60s"
CRED_ARGS=()

while [[ $# -gt 0 ]]; do
  case "$1" in
    --query) QUERY="$2"; shift 2 ;;
    --start) START="$2"; shift 2 ;;
    --end) END="$2"; shift 2 ;;
    --step) STEP="$2"; shift 2 ;;
    --credential) CRED_ARGS+=(--credential "$2"); shift 2 ;;
    *) echo "Unknown argument: $1" >&2; exit 1 ;;
  esac
done

if [[ -z "$QUERY" ]]; then
  echo "Usage: query-range.sh --query <promql> [--start <time>] [--end <time>] [--step <dur>] [--credential <name>]" >&2
  exit 1
fi

# Convert relative time (e.g. "1h", "30m") to unix timestamp
parse_time() {
  local input="$1"
  local now
  now=$(date +%s)

  if [[ -z "$input" ]]; then
    echo "$now"
    return
  fi

  # Already a unix timestamp
  if [[ "$input" =~ ^[0-9]+$ ]]; then
    echo "$input"
    return
  fi

  # Relative time like "1h", "30m", "2d"
  if [[ "$input" =~ ^([0-9]+)([smhd])$ ]]; then
    local value="${BASH_REMATCH[1]}"
    local unit="${BASH_REMATCH[2]}"
    local seconds=0
    case "$unit" in
      s) seconds=$value ;;
      m) seconds=$((value * 60)) ;;
      h) seconds=$((value * 3600)) ;;
      d) seconds=$((value * 86400)) ;;
    esac
    echo $((now - seconds))
    return
  fi

  # Try RFC3339 / ISO format via date
  if command -v date &>/dev/null; then
    local ts
    ts=$(date -d "$input" +%s 2>/dev/null || date -jf "%Y-%m-%dT%H:%M:%SZ" "$input" +%s 2>/dev/null || echo "")
    if [[ -n "$ts" ]]; then
      echo "$ts"
      return
    fi
  fi

  # Fallback: pass as-is (let Prometheus parse it)
  echo "$input"
}

START_TS=$(parse_time "${START:-1h}")
END_TS=$(parse_time "${END:-}")

resolve_credential prometheus "${CRED_ARGS[@]+"${CRED_ARGS[@]}"}"

ENCODED_QUERY=$(python3 -c "import urllib.parse; print(urllib.parse.quote('$QUERY'))" 2>/dev/null || echo "$QUERY")
http_get "/api/v1/query_range" "query=$ENCODED_QUERY" "start=$START_TS" "end=$END_TS" "step=$STEP"

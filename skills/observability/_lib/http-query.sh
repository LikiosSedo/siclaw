#!/bin/bash
# Authenticated HTTP query helper for observability skills.
# Requires cred-helper.sh to be sourced first (CRED_URL, CRED_CURL_AUTH set).
#
# Functions: http_get <path> [query_params...], http_post <path> <body>

set -euo pipefail

# Max response size: first 8K + last 2K chars for large responses
_HTTP_HEAD_CHARS=8192
_HTTP_TAIL_CHARS=2048

_curl_opts() {
  local opts=(-s -S --max-time 10)
  if [[ "${CRED_INSECURE:-}" == "1" ]]; then
    opts+=(-k)
  fi
  echo "${opts[@]}"
}

_truncate_response() {
  local response="$1"
  local len=${#response}
  local max=$(( _HTTP_HEAD_CHARS + _HTTP_TAIL_CHARS + 100 ))
  if [[ $len -gt $max ]]; then
    echo "${response:0:$_HTTP_HEAD_CHARS}"
    echo ""
    echo "...[truncated ${len} chars total]..."
    echo ""
    echo "${response: -$_HTTP_TAIL_CHARS}"
  else
    echo "$response"
  fi
}

http_get() {
  local api_path="$1"
  shift

  local url="${CRED_URL%/}${api_path}"

  # Build query string from remaining args
  if [[ $# -gt 0 ]]; then
    local query=""
    for param in "$@"; do
      if [[ -z "$query" ]]; then
        query="?${param}"
      else
        query="${query}&${param}"
      fi
    done
    url="${url}${query}"
  fi

  local curl_args
  read -ra curl_args <<< "$(_curl_opts)"

  local http_code response
  response=$(curl "${curl_args[@]}" "${CRED_CURL_AUTH[@]}" -w "\n%{http_code}" "$url" 2>&1) || true

  http_code=$(echo "$response" | tail -1)
  response=$(echo "$response" | sed '$d')

  if [[ "$http_code" =~ ^[0-9]+$ ]] && [[ "$http_code" -ge 200 ]] && [[ "$http_code" -lt 300 ]]; then
    _truncate_response "$response"
  else
    echo "ERROR: HTTP $http_code from GET $api_path" >&2
    echo "$response" >&2
    return 1
  fi
}

http_post() {
  local api_path="$1"
  local body="$2"

  local url="${CRED_URL%/}${api_path}"

  local curl_args
  read -ra curl_args <<< "$(_curl_opts)"

  local http_code response
  response=$(curl "${curl_args[@]}" "${CRED_CURL_AUTH[@]}" -X POST -H "Content-Type: application/json" -d "$body" -w "\n%{http_code}" "$url" 2>&1) || true

  http_code=$(echo "$response" | tail -1)
  response=$(echo "$response" | sed '$d')

  if [[ "$http_code" =~ ^[0-9]+$ ]] && [[ "$http_code" -ge 200 ]] && [[ "$http_code" -lt 300 ]]; then
    _truncate_response "$response"
  else
    echo "ERROR: HTTP $http_code from POST $api_path" >&2
    echo "$response" >&2
    return 1
  fi
}

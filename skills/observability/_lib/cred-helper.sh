#!/bin/bash
# Credential resolution helper for observability skills.
# Sources credential data from $SICLAW_CREDENTIALS_DIR/manifest.json.
#
# Usage: source this file, then call resolve_credential <service> [--credential <name>]
# Exports: CRED_URL, CRED_TOKEN, CRED_USERNAME, CRED_PASSWORD, CRED_CURL_AUTH

set -euo pipefail

resolve_credential() {
  local service=""
  local cred_name=""

  while [[ $# -gt 0 ]]; do
    case "$1" in
      --credential) cred_name="$2"; shift 2 ;;
      *) service="$1"; shift ;;
    esac
  done

  local creds_dir="${SICLAW_CREDENTIALS_DIR:-}"
  if [[ -z "$creds_dir" ]]; then
    echo "ERROR: SICLAW_CREDENTIALS_DIR is not set. No credentials available." >&2
    return 1
  fi

  local manifest="$creds_dir/manifest.json"
  if [[ ! -f "$manifest" ]]; then
    echo "ERROR: No credentials manifest found at $manifest" >&2
    return 1
  fi

  if ! command -v jq &>/dev/null; then
    echo "ERROR: jq is required but not installed." >&2
    return 1
  fi

  # Find matching credential entry
  local filter
  if [[ -n "$cred_name" ]]; then
    filter=".[] | select(.name == \"$cred_name\")"
  elif [[ -n "$service" ]]; then
    filter=".[] | select(.metadata.service == \"$service\")"
  else
    echo "ERROR: Either a service name or --credential <name> is required." >&2
    return 1
  fi

  local entry
  entry=$(jq -r "$filter" "$manifest" 2>/dev/null | head -1)
  if [[ -z "$entry" || "$entry" == "null" ]]; then
    # Try getting first match as array
    entry=$(jq -r "[$filter] | first // empty" "$manifest" 2>/dev/null)
    if [[ -z "$entry" || "$entry" == "null" ]]; then
      local label="${cred_name:-service=$service}"
      echo "ERROR: No credential found matching '$label'. Run credential_list to see available credentials." >&2
      return 1
    fi
  fi

  local cred_type
  cred_type=$(echo "$entry" | jq -r '.type')
  local cred_file_name
  cred_file_name=$(echo "$entry" | jq -r '.files[0]')

  if [[ -z "$cred_file_name" || "$cred_file_name" == "null" ]]; then
    echo "ERROR: Credential has no associated files." >&2
    return 1
  fi

  local cred_file="$creds_dir/$cred_file_name"
  if [[ ! -f "$cred_file" ]]; then
    echo "ERROR: Credential file not found: $cred_file" >&2
    return 1
  fi

  local cred_data
  cred_data=$(cat "$cred_file")

  # Export common fields
  CRED_URL=$(echo "$cred_data" | jq -r '.url // empty')
  export CRED_URL

  CRED_CURL_AUTH=""

  case "$cred_type" in
    api_token)
      CRED_TOKEN=$(echo "$cred_data" | jq -r '.token // empty')
      export CRED_TOKEN
      CRED_USERNAME=""
      CRED_PASSWORD=""
      if [[ -n "$CRED_TOKEN" ]]; then
        CRED_CURL_AUTH=(-H "Authorization: Bearer $CRED_TOKEN")
      fi
      ;;
    api_basic_auth)
      CRED_TOKEN=""
      CRED_USERNAME=$(echo "$cred_data" | jq -r '.username // empty')
      CRED_PASSWORD=$(echo "$cred_data" | jq -r '.password // empty')
      export CRED_USERNAME CRED_PASSWORD
      if [[ -n "$CRED_USERNAME" ]]; then
        CRED_CURL_AUTH=(-u "$CRED_USERNAME:$CRED_PASSWORD")
      fi
      ;;
    *)
      echo "ERROR: Unsupported credential type '$cred_type' for observability." >&2
      return 1
      ;;
  esac

  export CRED_CURL_AUTH

  if [[ -z "$CRED_URL" ]]; then
    echo "ERROR: Credential has no URL configured." >&2
    return 1
  fi
}

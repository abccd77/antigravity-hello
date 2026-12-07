#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "${SCRIPT_DIR}/.." && pwd)"

if [[ -f "${SCRIPT_DIR}/scripts/configure.py" ]]; then
  exec /usr/bin/python3 "${SCRIPT_DIR}/scripts/configure.py" "$@"
elif [[ -f "${REPO_ROOT}/scripts/configure.py" ]]; then
  exec /usr/bin/python3 "${REPO_ROOT}/scripts/configure.py" "$@"
else
  echo "[configure] Error: scripts/configure.py not found." >&2
  exit 1
fi

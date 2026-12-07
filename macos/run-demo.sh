#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "${SCRIPT_DIR}/.." && pwd)"
APP_BUNDLE="${SCRIPT_DIR}/build/AntigravityHello.app"
BINARY_PATH="${APP_BUNDLE}/Contents/MacOS/AntigravityHello"

NEEDS_BUILD=0
if [[ ! -x "${BINARY_PATH}" ]]; then
  NEEDS_BUILD=1
elif [[ -n "$(find "${SCRIPT_DIR}/Sources" "${SCRIPT_DIR}/Info.plist" -newer "${BINARY_PATH}" 2>/dev/null)" ]]; then
  NEEDS_BUILD=1
elif [[ -d "${REPO_ROOT}/core" && ! -f "${APP_BUNDLE}/Contents/Resources/core/index.html" ]]; then
  NEEDS_BUILD=1
elif [[ -d "${REPO_ROOT}/core" && -n "$(find "${REPO_ROOT}/core" -newer "${BINARY_PATH}" 2>/dev/null)" ]]; then
  NEEDS_BUILD=1
fi

if [[ "${NEEDS_BUILD}" -eq 1 ]]; then
  "${SCRIPT_DIR}/build.sh"
fi

exec "${BINARY_PATH}" --demo "$@"

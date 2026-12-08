#!/usr/bin/env bash
set -euo pipefail

# Antigravity Hello — Clean macOS Uninstaller
# Strictly removes only AntigravityHello.app (never touches Antigravity.app).

PURGE_CONFIG=0

while [[ $# -gt 0 ]]; do
  case "$1" in
    --purge)
      PURGE_CONFIG=1
      shift
      ;;
    -h|--help)
      cat <<'EOF'
Antigravity Hello — macOS Uninstaller

USAGE:
  ./macos/uninstall.sh [options]

OPTIONS:
  --purge     Also remove user config directory (~/.config/antigravity-hello)
  -h, --help  Show this help message
EOF
      exit 0
      ;;
    *)
      echo "[uninstall] Unknown option: $1" >&2
      exit 1
      ;;
  esac
done

# Remove legacy LaunchAgent plist (from v1.0.2 or earlier) if present
PLIST_PATH="${HOME}/Library/LaunchAgents/io.antigravity-hello.daemon.plist"
if [[ -f "${PLIST_PATH}" ]]; then
  echo "[uninstall] Stopping and removing legacy LaunchAgent daemon..."
  launchctl bootout "gui/$(id -u)" "${PLIST_PATH}" >/dev/null 2>&1 || launchctl unload -w "${PLIST_PATH}" >/dev/null 2>&1 || true
  rm -f "${PLIST_PATH}"
fi

# Unregister native macOS Login Item before deleting the app bundle
for APP_PATH in "/Applications/AntigravityHello.app" "${HOME}/Applications/AntigravityHello.app"; do
  if [[ -x "${APP_PATH}/Contents/MacOS/AntigravityHello" ]]; then
    "${APP_PATH}/Contents/MacOS/AntigravityHello" --unregister-login-item >/dev/null 2>&1 || true
  fi
done

# Stop any running AntigravityHello background companion process
pkill -f "/AntigravityHello.app/Contents/MacOS/AntigravityHello" >/dev/null 2>&1 || true
sleep 0.2

REMOVED=0
for APP_PATH in "/Applications/AntigravityHello.app" "${HOME}/Applications/AntigravityHello.app"; do
  if [[ -d "${APP_PATH}" ]]; then
    echo "[uninstall] Removing ${APP_PATH}..."
    rm -rf "${APP_PATH}"
    REMOVED=1
  fi
done

if [[ "${REMOVED}" -eq 0 ]]; then
  echo "[uninstall] AntigravityHello.app was not found in /Applications or ~/Applications."
fi

CONFIG_DIR="${HOME}/.config/antigravity-hello"
if [[ "${PURGE_CONFIG}" -eq 1 ]]; then
  if [[ -d "${CONFIG_DIR}" ]]; then
    echo "[uninstall] Removing config directory ${CONFIG_DIR}..."
    rm -rf "${CONFIG_DIR}"
  fi
else
  if [[ -d "${CONFIG_DIR}" ]]; then
    echo "[uninstall] Preserved user config at ${CONFIG_DIR} (pass --purge to remove)."
  fi
fi

echo "[uninstall] Done."

#!/usr/bin/env bash
set -euo pipefail

# Antigravity Hello — Safe macOS Installer
# Strictly standalone: NEVER touches or modifies /Applications/Antigravity.app.

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "${SCRIPT_DIR}/.." && pwd)"
PORTABLE_APP="${SCRIPT_DIR}/AntigravityHello.app"
BUILD_APP="${SCRIPT_DIR}/build/AntigravityHello.app"
CONFIG_DIR="${HOME}/.config/antigravity-hello"
CONFIG_FILE="${CONFIG_DIR}/config.json"

CUSTOM_DIR=""
SKIP_BUILD=0

while [[ $# -gt 0 ]]; do
  case "$1" in
    --dir)
      if [[ $# -lt 2 ]]; then
        echo "[install] Error: --dir requires a path" >&2
        exit 1
      fi
      CUSTOM_DIR="$2"
      shift 2
      ;;
    --skip-build)
      SKIP_BUILD=1
      shift
      ;;
    -h|--help)
      cat <<'EOF'
Antigravity Hello — macOS Installer

USAGE:
  ./macos/install.sh [options]

OPTIONS:
  --dir <path>    Install into a specific directory (default: /Applications, fallback: ~/Applications)
  --skip-build    Skip rebuilding AntigravityHello.app if already built
  -h, --help      Show this help message
EOF
      exit 0
      ;;
    *)
      echo "[install] Unknown option: $1" >&2
      exit 1
      ;;
  esac
done

# 1. Auto-detect portable release bundle next to install.sh, or build from source
if [[ -d "${PORTABLE_APP}" ]]; then
  BUILD_APP="${PORTABLE_APP}"
  echo "[install] Detected portable release bundle: ${BUILD_APP}"
elif [[ "${SKIP_BUILD}" -eq 0 || ! -d "${BUILD_APP}" ]]; then
  if [[ ! -f "${SCRIPT_DIR}/build.sh" ]]; then
    echo "[install] Error: Neither ${PORTABLE_APP} nor ${SCRIPT_DIR}/build.sh was found." >&2
    exit 1
  fi
  "${SCRIPT_DIR}/build.sh"
fi

if [[ ! -d "${BUILD_APP}" ]]; then
  echo "[install] Error: Built bundle not found at ${BUILD_APP}" >&2
  exit 1
fi

# 2. Choose writable Applications directory
if [[ -n "${CUSTOM_DIR}" ]]; then
  INSTALL_DIR="${CUSTOM_DIR}"
  mkdir -p "${INSTALL_DIR}"
elif [[ -w "/Applications" ]]; then
  INSTALL_DIR="/Applications"
else
  INSTALL_DIR="${HOME}/Applications"
  mkdir -p "${INSTALL_DIR}"
fi

INSTALL_APP="${INSTALL_DIR}/AntigravityHello.app"

# 3. Install bundle cleanly
echo "[install] Installing to ${INSTALL_APP}..."
rm -rf "${INSTALL_APP}"
cp -R "${BUILD_APP}" "${INSTALL_APP}"

# Clear any quarantine extended attributes & verify ad-hoc signature
xattr -cr "${INSTALL_APP}" 2>/dev/null || true
if command -v codesign >/dev/null 2>&1; then
  codesign --force --deep --sign - "${INSTALL_APP}" >/dev/null 2>&1
  codesign --verify --deep --strict "${INSTALL_APP}"
fi

# Refresh LaunchServices metadata so Finder/Spotlight/Dock show AppIcon.icns immediately
touch "${INSTALL_APP}"
LSREGISTER="/System/Library/Frameworks/CoreServices.framework/Frameworks/LaunchServices.framework/Support/lsregister"
if [[ -x "${LSREGISTER}" ]]; then
  "${LSREGISTER}" -f "${INSTALL_APP}" >/dev/null 2>&1 || true
fi

# 4. Initialize user config without overwriting existing settings
mkdir -p "${CONFIG_DIR}"
if [[ ! -f "${CONFIG_FILE}" ]]; then
  if [[ -f "${REPO_ROOT}/config.example.json" ]]; then
    cp "${REPO_ROOT}/config.example.json" "${CONFIG_FILE}"
  elif [[ -f "${BUILD_APP}/Contents/Resources/config.example.json" ]]; then
    cp "${BUILD_APP}/Contents/Resources/config.example.json" "${CONFIG_FILE}"
  else
    cat > "${CONFIG_FILE}" <<'EOF'
{
  "greeting": "hello",
  "separator": ", ",
  "userName": "abccd",
  "theme": "auto"
}
EOF
  fi
  echo "[install] Created default user config: ${CONFIG_FILE}"
else
  echo "[install] Preserved existing user config: ${CONFIG_FILE}"
fi

# 5. Clean up any legacy LaunchAgent plist from v1.0.2 or earlier (avoids macOS BTM
#    "Unknown Developer / Background Activity" repeated notification banners).
LEGACY_PLIST_PATH="${HOME}/Library/LaunchAgents/io.antigravity-hello.daemon.plist"
if [[ -f "${LEGACY_PLIST_PATH}" ]]; then
  echo "[install] Removing legacy LaunchAgent plist..."
  launchctl bootout "gui/$(id -u)" "${LEGACY_PLIST_PATH}" >/dev/null 2>&1 || launchctl unload -w "${LEGACY_PLIST_PATH}" >/dev/null 2>&1 || true
  rm -f "${LEGACY_PLIST_PATH}"
fi

# Stop any previously running AntigravityHello daemon before starting the new build
pkill -f "/AntigravityHello.app/Contents/MacOS/AntigravityHello" >/dev/null 2>&1 || true
sleep 0.2

# 6. Register native macOS 13+ Login Item via SMAppService.mainApp ("Open at Login")
LOGIN_ITEM_STATUS="registered (native Open at Login)"
if ! "${INSTALL_APP}/Contents/MacOS/AntigravityHello" --register-login-item; then
  LOGIN_ITEM_STATUS="skipped (you can add AntigravityHello in System Settings -> Login Items)"
fi

# 7. Start lightweight background companion daemon for the current session immediately
open -gj -a "${INSTALL_APP}" --args --daemon >/dev/null 2>&1 || \
  nohup "${INSTALL_APP}/Contents/MacOS/AntigravityHello" --daemon >/dev/null 2>&1 &

echo ""
echo "[install] AntigravityHello installed successfully!"
echo "  App:        ${INSTALL_APP}"
echo "  Login Item: ${LOGIN_ITEM_STATUS}"
echo "  Daemon:     active for current session"
echo "  Config:     ${CONFIG_FILE}"
echo "  Launch:     open \"${INSTALL_APP}\" (or simply cold-launch official Antigravity!)"

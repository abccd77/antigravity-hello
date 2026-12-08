#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "${SCRIPT_DIR}/.." && pwd)"
SOURCES_DIR="${SCRIPT_DIR}/Sources"
BUILD_DIR="${SCRIPT_DIR}/build"
APP_BUNDLE="${BUILD_DIR}/AntigravityHello.app"
CONTENTS_DIR="${APP_BUNDLE}/Contents"
MACOS_DIR="${CONTENTS_DIR}/MacOS"
RESOURCES_DIR="${CONTENTS_DIR}/Resources"
BINARY_PATH="${MACOS_DIR}/AntigravityHello"

ARCH="$(uname -m)"
if [[ "${ARCH}" == "arm64" ]]; then
  TARGET="arm64-apple-macosx13.0"
else
  TARGET="x86_64-apple-macosx13.0"
fi

echo "[build] Compiling AntigravityHello.app (${TARGET})..."
rm -rf "${APP_BUNDLE}"
mkdir -p "${MACOS_DIR}" "${RESOURCES_DIR}"

/usr/bin/swiftc \
  -O \
  -target "${TARGET}" \
  -framework AppKit \
  -framework CoreGraphics \
  -framework WebKit \
  -framework QuartzCore \
  -framework ServiceManagement \
  -o "${BINARY_PATH}" \
  "${SOURCES_DIR}/Config.swift" \
  "${SOURCES_DIR}/AntigravityLauncher.swift" \
  "${SOURCES_DIR}/WindowBoundsTracker.swift" \
  "${SOURCES_DIR}/OverlayWindow.swift" \
  "${SOURCES_DIR}/CornerButtonWindow.swift" \
  "${SOURCES_DIR}/WebHostController.swift" \
  "${SOURCES_DIR}/main.swift"

cp "${SCRIPT_DIR}/Info.plist" "${CONTENTS_DIR}/Info.plist"

ICON_PATH="${SCRIPT_DIR}/Resources/AppIcon.icns"
if [[ ! -f "${ICON_PATH}" && -f "${SCRIPT_DIR}/scripts/generate-icon.swift" ]]; then
  /usr/bin/swift "${SCRIPT_DIR}/scripts/generate-icon.swift" "${ICON_PATH}"
fi
if [[ -f "${ICON_PATH}" ]]; then
  cp "${ICON_PATH}" "${RESOURCES_DIR}/AppIcon.icns"
fi

if [[ -d "${REPO_ROOT}/core" ]]; then
  rm -rf "${RESOURCES_DIR}/core"
  cp -R "${REPO_ROOT}/core" "${RESOURCES_DIR}/core"
fi

if [[ -f "${REPO_ROOT}/config.example.json" ]]; then
  cp "${REPO_ROOT}/config.example.json" "${RESOURCES_DIR}/config.example.json"
fi

if [[ -f "${REPO_ROOT}/config.json" ]]; then
  cp "${REPO_ROOT}/config.json" "${RESOURCES_DIR}/config.json"
fi

chmod +x "${BINARY_PATH}"

if command -v codesign >/dev/null 2>&1; then
  codesign --force --deep --sign - "${APP_BUNDLE}" >/dev/null 2>&1 || true
fi

echo "[build] Built bundle: ${APP_BUNDLE}"

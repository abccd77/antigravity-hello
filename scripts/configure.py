#!/usr/bin/env python3
"""
Antigravity Hello — Cross-Platform Zero-Dependency Configuration CLI
Reads and writes ~/.config/antigravity-hello/config.json cleanly and atomically.

Usage:
  Interactive wizard:
    python3 scripts/configure.py

  One-liner flags:
    python3 scripts/configure.py --name "Alice" --theme dark --speed fast
    python3 scripts/configure.py --show
    python3 scripts/configure.py --reset
"""

from __future__ import annotations

import argparse
import copy
import json
import os
import subprocess
import sys
from pathlib import Path
from typing import Any

REPO_ROOT = Path(__file__).resolve().parent.parent
EXAMPLE_CONFIG_PATH = REPO_ROOT / "config.example.json"
DEFAULT_CONFIG_PATH = Path.home() / ".config" / "antigravity-hello" / "config.json"

SPEED_PRESETS: dict[str, dict[str, int]] = {
    "fast": {
        "desktopBlurMs": 280,
        "writingMs": 1700,
        "writeHoldMs": 220,
        "morphMs": 820,
        "logoHoldMs": 360,
        "enterAntigravityMs": 850,
    },
    "normal": {
        "desktopBlurMs": 350,
        "writingMs": 2150,
        "writeHoldMs": 300,
        "morphMs": 1000,
        "logoHoldMs": 450,
        "enterAntigravityMs": 1050,
    },
    "slow": {
        "desktopBlurMs": 450,
        "writingMs": 2900,
        "writeHoldMs": 450,
        "morphMs": 1250,
        "logoHoldMs": 650,
        "enterAntigravityMs": 1150,
    },
}

FALLBACK_DEFAULTS: dict[str, Any] = {
    "schemaVersion": "1.0.0",
    "greeting": "hello",
    "separator": ", ",
    "userName": "abccd",
    "theme": "auto",
    "demoMode": False,
    "autoStart": True,
    "launchTarget": {
        "enabled": True,
        "macos": {
            "bundleId": "com.google.antigravity",
            "appPath": "/Applications/Antigravity.app",
            "fallbackAppPaths": [
                "/Applications/Antigravity IDE.app",
                "~/Applications/Antigravity.app",
            ],
        },
        "windows": {
            "executableName": "Antigravity.exe",
            "installPaths": [
                "%LOCALAPPDATA%\\Programs\\Antigravity\\Antigravity.exe",
                "%PROGRAMFILES%\\Antigravity\\Antigravity.exe",
            ],
        },
    },
    "timings": copy.deepcopy(SPEED_PRESETS["normal"]),
    "glass": {
        "nativeBlurMaterial": "fullScreenUI",
        "backdropOpacity": 1.0,
        "enterBackdropOpacity": 0.38,
        "specularIntensity": 1.0,
    },
    "behavior": {
        "allowEscToCancel": True,
        "allowClickToSkip": False,
        "reducedMotion": "system",
        "failsafeTimeoutMs": 15000,
    },
}


def deep_merge(base: dict[str, Any], override: dict[str, Any]) -> dict[str, Any]:
    out = copy.deepcopy(base)
    for key, value in override.items():
        if isinstance(value, dict) and isinstance(out.get(key), dict):
            out[key] = deep_merge(out[key], value)
        else:
            out[key] = copy.deepcopy(value)
    return out


def load_defaults() -> dict[str, Any]:
    defaults = copy.deepcopy(FALLBACK_DEFAULTS)
    if EXAMPLE_CONFIG_PATH.is_file():
        try:
            example = json.loads(EXAMPLE_CONFIG_PATH.read_text(encoding="utf-8"))
            defaults = deep_merge(defaults, example)
            # Keep v6 synchronized 1050ms enterAntigravityMs default
            if defaults.get("timings", {}).get("enterAntigravityMs") == 950:
                defaults["timings"]["enterAntigravityMs"] = 1050
        except Exception:
            pass
    return defaults


def load_config(path: Path) -> dict[str, Any]:
    cfg = load_defaults()
    if path.is_file():
        try:
            user_data = json.loads(path.read_text(encoding="utf-8"))
            if isinstance(user_data, dict):
                cfg = deep_merge(cfg, user_data)
        except Exception as exc:
            print(f"[configure] Warning: failed to read {path}: {exc}", file=sys.stderr)
    return cfg


def save_config(path: Path, cfg: dict[str, Any]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp_path = path.with_suffix(".json.tmp")
    tmp_path.write_text(json.dumps(cfg, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    os.replace(tmp_path, path)


def detect_speed_label(timings: dict[str, Any]) -> str:
    writing = timings.get("writingMs", 2900)
    for label, preset in SPEED_PRESETS.items():
        if writing == preset["writingMs"] and timings.get("morphMs") == preset["morphMs"]:
            return label
    return f"custom (writing={writing}ms)"


def print_summary(path: Path, cfg: dict[str, Any]) -> None:
    timings = cfg.get("timings", {})
    total_ms = sum(
        int(timings.get(k, 0))
        for k in ("desktopBlurMs", "writingMs", "writeHoldMs", "morphMs", "logoHoldMs", "enterAntigravityMs")
    )
    phrase = f"{cfg.get('greeting', 'hello')}{cfg.get('separator', ', ')}{cfg.get('userName', 'abccd')}"
    print("")
    print("Antigravity Hello Configuration")
    print("───────────────────────────────")
    print(f"  Config file : {path}")
    print(f"  Display text: {phrase}")
    print(f"  Theme       : {cfg.get('theme', 'auto')}")
    print(f"  Speed       : {detect_speed_label(timings)} (~{total_ms / 1000:.2f}s total)")
    print(f"  Click skip  : {cfg.get('behavior', {}).get('allowClickToSkip', False)}")
    print(f"  ESC cancel  : {cfg.get('behavior', {}).get('allowEscToCancel', True)}")
    print("")


def prompt_value(label: str, current: str) -> str:
    raw = input(f"  {label} [{current}]: ").strip()
    return raw if raw else current


def run_interactive(path: Path, cfg: dict[str, Any]) -> dict[str, Any]:
    print_summary(path, cfg)
    print("Press Enter to keep the current value.\n")

    cfg["userName"] = prompt_value("Your name (userName)", str(cfg.get("userName", "abccd")))
    cfg["greeting"] = prompt_value("Greeting word", str(cfg.get("greeting", "hello")))

    current_theme = str(cfg.get("theme", "auto"))
    while True:
        theme = prompt_value("Theme (auto / light / dark)", current_theme).lower()
        if theme in ("auto", "light", "dark"):
            cfg["theme"] = theme
            break
        print("    Please enter one of: auto, light, dark")

    current_speed = detect_speed_label(cfg.get("timings", {}))
    default_speed = current_speed if current_speed in SPEED_PRESETS else "normal"
    while True:
        speed = prompt_value("Animation speed (fast / normal / slow / keep)", default_speed).lower()
        if speed == "keep":
            break
        if speed in SPEED_PRESETS:
            cfg["timings"] = copy.deepcopy(SPEED_PRESETS[speed])
            break
        print("    Please enter one of: fast, normal, slow, keep")

    current_click = "yes" if cfg.get("behavior", {}).get("allowClickToSkip", False) else "no"
    click_ans = prompt_value("Allow click to skip (yes / no)", current_click).lower()
    cfg.setdefault("behavior", {})["allowClickToSkip"] = click_ans in ("y", "yes", "true", "1")

    save_config(path, cfg)
    print(f"\n[configure] Saved to {path}")
    print_summary(path, cfg)
    return cfg


def launch_preview(path: Path) -> None:
    demo_sh = REPO_ROOT / "macos" / "run-demo.sh"
    if sys.platform == "darwin" and demo_sh.is_file():
        print("[configure] Launching live macOS frosted-glass preview...")
        subprocess.run([str(demo_sh), "--config", str(path)], check=False)
    else:
        print("[configure] Tip: Run ./macos/run-demo.sh (macOS) or .\\windows\\run-demo.ps1 (Windows) to preview.")


def parse_bool(value: str) -> bool:
    lower = value.strip().lower()
    if lower in ("true", "1", "yes", "on"):
        return True
    if lower in ("false", "0", "no", "off"):
        return False
    raise argparse.ArgumentTypeError(f"Invalid boolean value: {value}")


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        description="Configure Antigravity Hello (~/.config/antigravity-hello/config.json)"
    )
    parser.add_argument("--config", type=Path, default=DEFAULT_CONFIG_PATH, help="Path to config.json")
    parser.add_argument("--show", action="store_true", help="Display current resolved configuration and exit")
    parser.add_argument("--json", action="store_true", help="With --show, print raw JSON")
    parser.add_argument("--reset", action="store_true", help="Reset configuration to defaults")
    parser.add_argument("--name", type=str, help="Set custom userName (e.g. 'abccd')")
    parser.add_argument("--greeting", type=str, help="Set greeting word (default: 'hello')")
    parser.add_argument("--separator", type=str, help="Set separator between greeting and name (default: ', ')")
    parser.add_argument("--theme", choices=["auto", "light", "dark"], help="Set theme mode")
    parser.add_argument("--speed", choices=["fast", "normal", "slow"], help="Apply an animation timing preset")
    parser.add_argument("--writing-ms", type=int, help="Override writing stage duration in ms")
    parser.add_argument("--morph-ms", type=int, help="Override morph stage duration in ms")
    parser.add_argument("--enter-ms", type=int, help="Override enter-antigravity dissolve duration in ms")
    parser.add_argument("--click-skip", type=parse_bool, help="Allow clicking to skip (true/false)")
    parser.add_argument("--preview", action="store_true", help="Launch live frosted-glass demo after saving")
    return parser


def main(argv: list[str] | None = None) -> int:
    parser = build_parser()
    args = parser.parse_args(argv)
    config_path: Path = args.config.expanduser()

    if args.reset:
        cfg = load_defaults()
        save_config(config_path, cfg)
        print(f"[configure] Reset configuration to defaults: {config_path}")
        print_summary(config_path, cfg)
        if args.preview:
            launch_preview(config_path)
        return 0

    cfg = load_config(config_path)

    if args.show:
        if args.json:
            print(json.dumps(cfg, indent=2, ensure_ascii=False))
        else:
            print_summary(config_path, cfg)
        return 0

    has_cli_mutations = any(
        v is not None
        for v in (
            args.name,
            args.greeting,
            args.separator,
            args.theme,
            args.speed,
            args.writing_ms,
            args.morph_ms,
            args.enter_ms,
            args.click_skip,
        )
    )

    if not has_cli_mutations:
        if not sys.stdin.isatty():
            print_summary(config_path, cfg)
            return 0
        try:
            run_interactive(config_path, cfg)
        except (KeyboardInterrupt, EOFError):
            print("\n[configure] Cancelled.")
            return 130
    else:
        if args.name is not None:
            cfg["userName"] = args.name
        if args.greeting is not None:
            cfg["greeting"] = args.greeting
        if args.separator is not None:
            cfg["separator"] = args.separator
        if args.theme is not None:
            cfg["theme"] = args.theme
        if args.speed is not None:
            cfg["timings"] = copy.deepcopy(SPEED_PRESETS[args.speed])
        if args.writing_ms is not None and args.writing_ms >= 400:
            cfg.setdefault("timings", {})["writingMs"] = args.writing_ms
        if args.morph_ms is not None and args.morph_ms >= 300:
            cfg.setdefault("timings", {})["morphMs"] = args.morph_ms
        if args.enter_ms is not None and args.enter_ms >= 300:
            cfg.setdefault("timings", {})["enterAntigravityMs"] = args.enter_ms
        if args.click_skip is not None:
            cfg.setdefault("behavior", {})["allowClickToSkip"] = args.click_skip

        save_config(config_path, cfg)
        print(f"[configure] Updated {config_path}")
        print_summary(config_path, cfg)

    if args.preview:
        launch_preview(config_path)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

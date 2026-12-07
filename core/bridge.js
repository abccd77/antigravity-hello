/**
 * Antigravity Hello — Normative JS <-> Native Bridge (Protocol v1.0.0)
 *
 * Implements ARCHITECTURE.md §5:
 *   - Reads WKUserScript-injected startup config (__ANTIGRAVITY_HELLO_CONFIG__)
 *   - Falls back to URL query parameters + defaults in standalone browser / Demo Preview mode
 *   - Sends ordered lifecycle & UI events over webkit.messageHandlers.antigravityHello
 *     (macOS) or chrome.webview (Windows) + CustomEvent for local/QA inspection
 */
(function (global) {
  'use strict';

  const PROTOCOL_VERSION = '1.0.0';

  const DEFAULT_CONFIG = {
    greeting: 'hello',
    separator: ', ',
    userName: 'abccd',
    subtitle: '',
    preset: 'hello',
    palette: 'google',
    theme: 'auto',
    resolvedTheme: null,
    demoMode: false,
    settingsMode: false,
    autoStart: true,
    sound: {
      enabled: false,
      volume: 0.35,
    },
    timings: {
      desktopBlurMs: 350,
      writingMs: 2150,
      writeHoldMs: 300,
      morphMs: 1000,
      logoHoldMs: 450,
      enterAntigravityMs: 1050,
    },
    glass: {
      backdropOpacity: 0.78,
      enterBackdropOpacity: 0.38,
      specularIntensity: 1.0,
    },
    behavior: {
      allowEscToCancel: true,
      allowClickToSkip: false,
      reducedMotion: 'system',
    },
  };

  function deepMerge(base, extra) {
    const out = Object.assign({}, base);
    if (!extra || typeof extra !== 'object') return out;
    for (const k of Object.keys(extra)) {
      const v = extra[k];
      if (v === undefined || v === null) continue;
      if (typeof v === 'object' && !Array.isArray(v) && base[k] && typeof base[k] === 'object') {
        out[k] = deepMerge(base[k], v);
      } else {
        out[k] = v;
      }
    }
    return out;
  }

  function parseQueryParams() {
    const params = new URLSearchParams(global.location ? global.location.search : '');
    const overrides = {};
    const extras = {
      initialStage: null,
      initialT: null,
      initialPaused: false,
      hideHud: false,
    };

    if (params.has('name')) overrides.userName = params.get('name');
    if (params.has('userName')) overrides.userName = params.get('userName');
    if (params.has('greeting')) overrides.greeting = params.get('greeting');
    if (params.has('separator')) overrides.separator = params.get('separator');
    if (params.has('subtitle')) overrides.subtitle = params.get('subtitle');
    if (params.has('preset')) overrides.preset = params.get('preset');
    if (params.has('palette')) overrides.palette = params.get('palette');
    if (params.has('theme')) overrides.theme = params.get('theme');
    if (params.get('sound') === '1' || params.get('sound') === 'true') {
      overrides.sound = { enabled: true };
    } else if (params.get('sound') === '0' || params.get('sound') === 'false') {
      overrides.sound = { enabled: false };
    }
    if (params.get('settings') === '1' || params.get('settings') === 'true') {
      overrides.settingsMode = true;
    }

    const demoParam = params.get('demo');
    if (demoParam === '1' || demoParam === 'true') overrides.demoMode = true;
    else if (demoParam === '0' || demoParam === 'false') overrides.demoMode = false;

    if (params.get('hud') === '0' || params.get('hud') === 'false') {
      extras.hideHud = true;
    }

    if (params.has('stage')) {
      extras.initialStage = params.get('stage');
    }
    if (params.has('t')) {
      const parsed = parseFloat(params.get('t'));
      if (!Number.isNaN(parsed)) extras.initialT = Math.max(0, Math.min(1, parsed));
    }
    if (params.get('paused') === '1' || params.get('paused') === 'true') {
      extras.initialPaused = true;
      overrides.autoStart = false;
    }

    return { overrides, extras };
  }

  function isNativeShell() {
    return Boolean(
      global.__ANTIGRAVITY_HELLO_NATIVE__ ||
      (global.webkit && global.webkit.messageHandlers && global.webkit.messageHandlers.antigravityHello) ||
      (global.chrome && global.chrome.webview)
    );
  }

  function resolveInitialConfig() {
    const native = isNativeShell();
    const injected = global.__ANTIGRAVITY_HELLO_CONFIG__ || {};
    const { overrides, extras } = parseQueryParams();

    let cfg = deepMerge(DEFAULT_CONFIG, injected);
    cfg = deepMerge(cfg, overrides);

    // If opened standalone in a normal web browser (not native shell) and demo isn't explicitly off,
    // automatically enable Demo Preview mode so users & QA immediately see the frosted backdrop + HUD!
    if (!native && !new URLSearchParams(global.location ? global.location.search : '').has('demo')) {
      cfg.demoMode = true;
    }

    return {
      native,
      platform: global.__ANTIGRAVITY_HELLO_PLATFORM__ || (native ? 'macos' : 'browser'),
      config: cfg,
      queryExtras: extras,
    };
  }

  function resolveThemeDark(config) {
    if (config.theme === 'dark') return true;
    if (config.theme === 'light') return false;
    if (config.resolvedTheme === 'dark') return true;
    if (config.resolvedTheme === 'light') return false;
    if (global.matchMedia && global.matchMedia('(prefers-color-scheme: light)').matches) {
      return false;
    }
    return true;
  }

  function postToNative(type, payload, stage) {
    const message = {
      type,
      timestamp: Date.now(),
      payload: payload || {},
    };
    if (stage) message.stage = stage;

    try {
      if (global.webkit && global.webkit.messageHandlers && global.webkit.messageHandlers.antigravityHello) {
        global.webkit.messageHandlers.antigravityHello.postMessage(message);
      } else if (global.chrome && global.chrome.webview && typeof global.chrome.webview.postMessage === 'function') {
        global.chrome.webview.postMessage(message);
      }
    } catch (err) {
      console.warn('[AntigravityHello] Bridge postMessage failed:', err);
    }

    try {
      global.dispatchEvent(new CustomEvent('antigravity-hello:event', { detail: message }));
    } catch (_err) {
      // ignore
    }
    return message;
  }

  global.AntigravityBridge = {
    PROTOCOL_VERSION,
    DEFAULT_CONFIG,
    deepMerge,
    isNativeShell,
    resolveInitialConfig,
    resolveThemeDark,
    postToNative,
  };
})(window);

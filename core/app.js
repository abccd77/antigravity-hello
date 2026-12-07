/**
 * Antigravity Hello — Main 60/120fps Animation Controller & State Machine
 *
 * Implements ARCHITECTURE.md §5:
 *   - window.AntigravityHello public API
 *   - Ordered native bridge lifecycle events (bridge:ready -> stage:desktop-blur ->
 *     stage:writing -> stage:morphing -> stage:logo-hold -> stage:enter-antigravity -> stage:complete)
 *   - Standalone Browser Demo Preview HUD, custom name input, stage scrubber & deterministic seek
 */
(function (global) {
  'use strict';

  const STAGES = [
    'desktop-blur',
    'writing',
    'morphing',
    'logo-hold',
    'enter-antigravity',
    'complete',
  ];

  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  function easeInOutSine(t) {
    t = clamp(t, 0, 1);
    return -(Math.cos(Math.PI * t) - 1) / 2;
  }

  function easeOutCubic(t) {
    t = clamp(t, 0, 1);
    return 1 - Math.pow(1 - t, 3);
  }

  // Silky Apple ease-out matching cubic-bezier(0.22, 1, 0.36, 1)
  function easeAppleOut(t) {
    t = clamp(t, 0, 1);
    return 1 - Math.pow(1 - t, 3.25);
  }

  // Smooth calligraphic pen velocity curve (gentle start & graceful final flourish)
  function easeCalligraphy(t) {
    t = clamp(t, 0, 1);
    // Subtle blend of linear steady hand speed + smooth cubic ease at entry & exit
    const smooth = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
    return t * 0.58 + smooth * 0.42;
  }

  class AntigravityHelloApp {
    constructor() {
      const boot = global.AntigravityBridge.resolveInitialConfig();
      this.native = boot.native;
      this.platform = boot.platform;
      this.config = boot.config;
      this.queryExtras = boot.queryExtras;
      this.themeDark = global.AntigravityBridge.resolveThemeDark(this.config);

      // DOM refs
      this.glassCanvas = document.getElementById('glass-canvas');
      this.presetCanvas = document.getElementById('preset-canvas');
      this.emblemCanvas = document.getElementById('emblem-canvas');
      this.frostGrain = document.getElementById('frost-grain');
      this.glassSheen = document.getElementById('glass-sheen');
      this.demoFrostVeil = document.getElementById('demo-frost-veil');
      this.demoDesktopLayer = document.getElementById('demo-desktop-layer');
      this.demoAgyLayer = document.getElementById('demo-antigravity-layer');
      this.demoAgyGreeting = document.getElementById('demo-agy-greeting');

      this._initFrostGrainTexture();

      // HUD refs
      this.hudReplay = document.getElementById('hud-replay');
      this.hudPlayPause = document.getElementById('hud-play-pause');
      this.hudNameInput = document.getElementById('hud-name-input');
      this.hudScrubber = document.getElementById('hud-scrubber');
      this.hudStageBadge = document.getElementById('hud-stage-badge');
      this.hudStudioToggle = document.getElementById('hud-studio-toggle');
      this.hudThemeToggle = document.getElementById('hud-theme-toggle');
      this.hudHide = document.getElementById('hud-hide');
      this.hudStageBtns = Array.from(document.querySelectorAll('.hud-stage-btn'));

      // Studio Settings panel refs
      this.nativeSettingsTrigger = document.getElementById('native-settings-trigger');
      this.studioClose = document.getElementById('studio-close');
      this.stName = document.getElementById('st-name');
      this.stGreeting = document.getElementById('st-greeting');
      this.stGreetingAuto = document.getElementById('st-greeting-auto');
      this.stSubtitle = document.getElementById('st-subtitle');
      this.stSubtitleAuto = document.getElementById('st-subtitle-auto');
      this.stPresetBtns = Array.from(document.querySelectorAll('#st-preset-group .studio-seg-btn'));
      this.stPaletteBtns = Array.from(document.querySelectorAll('#st-palette-group .studio-seg-btn'));
      this.stThemeBtns = Array.from(document.querySelectorAll('#st-theme-group .studio-seg-btn'));
      this.stSpeedBtns = Array.from(document.querySelectorAll('#st-speed-group .studio-seg-btn'));
      this.stSound = document.getElementById('st-sound');
      this.stReplay = document.getElementById('st-replay');
      this.stSaveNative = document.getElementById('st-save-native');
      this.stCopyJson = document.getElementById('st-copy-json');
      this.stDownloadJson = document.getElementById('st-download-json');
      this.studioToast = document.getElementById('studio-toast');

      // Renderers & Audio
      this.tubeRenderer = new global.LiquidGlassRenderer(this.glassCanvas);
      this.presetRenderer = new global.AntigravityPresets.PresetSceneRenderer(this.presetCanvas);
      this.emblemRenderer = new global.LiquidGlassEmblemRenderer(this.emblemCanvas);
      this.soundEngine = new global.AntigravitySoundEngine();
      this.chimePlayedThisRun = false;

      // State
      this.logoSpec = global.MorphEngine.FALLBACK_LOGO_SPEC;
      this.phraseData = null;
      this.layoutData = null;
      this.morphPlan = null;
      this.timeline = null;

      this.elapsedMs = 0;
      this.paused = false;
      this.started = false;
      this.rafId = null;
      this.lastFrameTime = null;
      this.emittedStages = new Set();
      this.currentStage = 'desktop-blur';
      this.currentStageProgress = 0;
      this.shimmerTime = 0;
      this.dismissing = false;
      this.dismissStartMs = 0;
      this._lastBackdropHint = -1;

      this._bindEvents();
    }

    getDisplayText() {
      const rawG = this.config.greeting != null ? String(this.config.greeting) : 'hello';
      const g = global.AntigravityPresets ? global.AntigravityPresets.resolveGreeting(rawG) : rawG.trim();
      const name = (this.config.userName != null ? String(this.config.userName) : '').trim();
      const sep = this.config.separator != null ? String(this.config.separator) : ', ';
      if (!name) return g || 'hello';
      if (!g) return name;
      return g + sep + name;
    }

    getSubtitleText() {
      return global.AntigravityPresets ? global.AntigravityPresets.resolveSubtitle(this.config.subtitle) : '';
    }

    getActivePreset() {
      const p = String(this.config.preset || 'hello').toLowerCase();
      return p === 'orbit' || p === 'horizon' ? p : 'hello';
    }

    async boot() {
      this._applyModeAndTheme();

      // Load official core/logo-spec.json (falls back seamlessly on strict file:// CORS)
      this.logoSpec = await global.MorphEngine.loadLogoSpec('./logo-spec.json');

      this._resizeAndLayout();
      this._rebuildTimeline();

      // Apply initial query-param seek if present (e.g. ?stage=morphing&t=0.5&paused=1)
      if (this.queryExtras.initialStage) {
        const p = this.queryExtras.initialT != null ? this.queryExtras.initialT : 0.5;
        this.paused = true;
        this.seekStage(this.queryExtras.initialStage, p, false);
      } else if (this.queryExtras.initialT != null) {
        this.paused = true;
        this.seek(this.queryExtras.initialT, false);
      } else {
        // Paint initial clean transparent frame (t = 0) before announcing bridge:ready
        this._renderAtElapsed(0, false);
      }

      if (this.queryExtras.initialPaused) {
        this.paused = true;
      }

      this._updateHudControls();

      // Announce readiness to native shell (triggers zero-flash window reveal!)
      global.AntigravityBridge.postToNative('bridge:ready', {
        version: global.AntigravityBridge.PROTOCOL_VERSION,
        text: this.getDisplayText(),
        demoMode: Boolean(this.config.demoMode),
        renderer: this.tubeRenderer.mode,
      });

      // Start animation automatically unless paused or autoStart === false
      if (this.config.autoStart !== false && !this.paused && !this.queryExtras.initialStage && this.queryExtras.initialT == null) {
        this.start();
      } else if (!this.paused) {
        this._startLoop();
      }
    }

    /**
     * Generate a 100% local, zero-dependency procedural 128x128 fine frosted-glass
     * luminance micro-grain tile (细磨砂质感) for tactile native & preview frost depth.
     */
    _initFrostGrainTexture() {
      if (!this.frostGrain) return;
      try {
        const size = 128;
        const c = document.createElement('canvas');
        c.width = size;
        c.height = size;
        const ctx = c.getContext('2d');
        const img = ctx.createImageData(size, size);
        const data = img.data;
        // Deterministic fast PRNG (Mulberry32) so screenshots are 100% consistent
        let seed = 0x51a7f3c9;
        for (let i = 0; i < data.length; i += 4) {
          seed = (seed + 0x6d2b79f5) | 0;
          let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
          t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
          const v = ((t ^ (t >>> 14)) >>> 0) & 255;
          data[i] = v;
          data[i + 1] = v;
          data[i + 2] = v;
          data[i + 3] = 255;
        }
        ctx.putImageData(img, 0, 0);
        this.frostGrain.style.backgroundImage = `url("${c.toDataURL('image/png')}")`;
      } catch (_err) {
        // Safe no-op if canvas data URL unavailable
      }
    }

    _applyModeAndTheme() {
      // Browser Demo Preview mode ONLY when NOT inside native transparent macOS/Windows window!
      // Inside native macOS/Windows, body stays strictly background: transparent!
      const showBrowserDemo = !this.native && Boolean(this.config.demoMode);
      const isSettings = Boolean(this.config.settingsMode);
      document.body.classList.toggle('browser-demo-mode', showBrowserDemo);
      document.body.classList.toggle('native-window-mode', Boolean(this.native));
      document.body.classList.toggle('settings-mode', isSettings);
      if (showBrowserDemo && !this._studioToggledByUser) {
        document.body.classList.toggle('studio-open', !this.queryExtras.hideHud);
      }
      document.body.classList.toggle('hud-hidden', Boolean(this.queryExtras.hideHud));

      this.themeDark = global.AntigravityBridge.resolveThemeDark(this.config);
      document.body.classList.toggle('theme-light', !this.themeDark);
      this.tubeRenderer.setTheme(this.themeDark);
      this.presetRenderer.setTheme(this.themeDark);
      this.emblemRenderer.setTheme(this.themeDark);

      const palette = this.config.palette || 'google';
      this.tubeRenderer.setPalette(palette);
      this.presetRenderer.setPalette(palette);
      this.emblemRenderer.setPalette(palette);

      this.soundEngine.configure(this.config.sound);

      const specInt = this.config.glass && this.config.glass.specularIntensity != null
        ? this.config.glass.specularIntensity
        : 1.0;
      this.tubeRenderer.setSpecularIntensity(specInt);
      this.emblemRenderer.setSpecularIntensity(specInt);

      if (this.hudNameInput && document.activeElement !== this.hudNameInput) {
        this.hudNameInput.value = this.config.userName || 'abccd';
      }
      if (this.demoAgyGreeting) {
        const nm = (this.config.userName || 'abccd').trim() || 'friend';
        this.demoAgyGreeting.textContent = `Welcome back, ${nm}. Ready when you are.`;
      }
      this._syncStudioInputs();
    }

    _isReducedMotionEnabled() {
      const pref = String((this.config.behavior && this.config.behavior.reducedMotion) || 'system').toLowerCase();
      if (pref === 'reduce' || pref === 'always' || pref === 'true') return true;
      if (pref === 'off' || pref === 'no-preference' || pref === 'false') return false;
      return Boolean(global.matchMedia && global.matchMedia('(prefers-reduced-motion: reduce)').matches);
    }

    _rebuildTimeline() {
      const tm = this.config.timings || {};
      this.reducedMotion = this._isReducedMotionEnabled();

      // Adaptive writing speed based on phrase length relative to "hello, abccd" (~12 chars).
      // Short names write briskly (down to 0.72x); longer names get gentle extra room (up to 1.25x).
      const displayText = this.getDisplayText();
      const charCount = Math.max(1, displayText.replace(/\s+/g, '').length);
      const lengthFactor = clamp(Math.pow(charCount / 11, 0.52), 0.72, 1.25);

      const desktopBlurMs = Math.max(100, Number(tm.desktopBlurMs) || 350);
      const baseWritingMs = Math.max(400, Number(tm.writingMs) || 2150);
      const writingMs = this.reducedMotion ? 320 : Math.round(baseWritingMs * lengthFactor);
      const writeHoldMs = this.reducedMotion ? 80 : Math.max(100, Number(tm.writeHoldMs) || 300);
      const morphMs = this.reducedMotion ? 320 : Math.max(300, Number(tm.morphMs) || 1000);
      const logoHoldMs = Math.max(150, Number(tm.logoHoldMs) || 450);
      const enterAntigravityMs = Math.max(250, Number(tm.enterAntigravityMs) || 1050);

      let t = 0;
      const sBlur = { name: 'desktop-blur', start: t, end: (t += desktopBlurMs), duration: desktopBlurMs };
      const sWrite = {
        name: 'writing',
        start: t,
        end: (t += writingMs + writeHoldMs),
        duration: writingMs + writeHoldMs,
        writingMs,
        writeHoldMs,
      };
      const sMorph = { name: 'morphing', start: t, end: (t += morphMs), duration: morphMs };
      const sLogo = { name: 'logo-hold', start: t, end: (t += logoHoldMs), duration: logoHoldMs };
      const sEnter = { name: 'enter-antigravity', start: t, end: (t += enterAntigravityMs), duration: enterAntigravityMs };
      const totalMs = t;

      this.timeline = {
        stages: [sBlur, sWrite, sMorph, sLogo, sEnter],
        byName: {
          'desktop-blur': sBlur,
          writing: sWrite,
          morphing: sMorph,
          'logo-hold': sLogo,
          'enter-antigravity': sEnter,
          complete: { name: 'complete', start: totalMs, end: totalMs, duration: 0 },
        },
        totalMs,
      };
    }

    _resizeAndLayout() {
      const w = Math.max(320, window.innerWidth || 1280);
      const h = Math.max(240, window.innerHeight || 800);
      this.width = w;
      this.height = h;

      this.tubeRenderer.resize(w, h);
      this.presetRenderer.resize(w, h);
      this.emblemRenderer.resize(w, h);

      const text = this.getDisplayText();
      this.phraseData = global.CursiveFont.buildPhraseStrokes(text);
      this.layoutData = global.CursiveFont.layoutStrokesToViewport(this.phraseData, w, h);

      // Assign continuous left-to-right colorU across all phrase strokes for rich Google 4-color flow
      // and precompute curvature-weighted timing tables for natural calligraphic pen velocity.
      const totalLen = this.layoutData.strokes.reduce((acc, s) => acc + Math.max(s.length, 1), 0) || 1;
      let accLen = 0;
      for (const st of this.layoutData.strokes) {
        const span = Math.max(st.length, 1) / totalLen;
        const startC = accLen / totalLen;
        for (const p of st.points) {
          p.colorU = startC + p.u * span;
        }
        if (global.LiquidGlassUtils && global.LiquidGlassUtils.buildCurvatureTimeTable) {
          global.LiquidGlassUtils.buildCurvatureTimeTable(st.points);
        }
        accLen += Math.max(st.length, 1);
      }

      this.morphPlan = global.MorphEngine.buildMorphPlan(this.layoutData, this.logoSpec, w, h);
    }

    _emitStageOnce(stageName) {
      if (this.emittedStages.has(stageName)) return;
      this.emittedStages.add(stageName);

      const st = this.timeline.byName[stageName];
      const glass = this.config.glass || {};
      const backdropOpacity = glass.backdropOpacity != null ? glass.backdropOpacity : 0.78;
      const enterBackdropOpacity = glass.enterBackdropOpacity != null ? glass.enterBackdropOpacity : 0.38;

      if (stageName === 'desktop-blur') {
        global.AntigravityBridge.postToNative(
          'stage:desktop-blur',
          { durationMs: st.duration, targetOpacity: backdropOpacity },
          'desktop-blur'
        );
      } else if (stageName === 'writing') {
        global.AntigravityBridge.postToNative(
          'stage:writing',
          { text: this.getDisplayText(), durationMs: st.writingMs, holdMs: st.writeHoldMs },
          'writing'
        );
      } else if (stageName === 'morphing') {
        global.AntigravityBridge.postToNative(
          'stage:morphing',
          { durationMs: st.duration },
          'morphing'
        );
      } else if (stageName === 'logo-hold') {
        global.AntigravityBridge.postToNative(
          'stage:logo-hold',
          { durationMs: st.duration },
          'logo-hold'
        );
      } else if (stageName === 'enter-antigravity') {
        global.AntigravityBridge.postToNative(
          'stage:enter-antigravity',
          { durationMs: st.duration, targetOpacity: enterBackdropOpacity },
          'enter-antigravity'
        );
      } else if (stageName === 'complete') {
        global.AntigravityBridge.postToNative(
          'stage:complete',
          { totalElapsedMs: Math.round(this.elapsedMs), demoMode: Boolean(this.config.demoMode) },
          'complete'
        );
      }
    }

    _resolveStageAt(ms) {
      const tl = this.timeline;
      if (ms >= tl.totalMs) {
        return { stage: 'complete', progress: 1.0, info: tl.byName.complete };
      }
      for (const s of tl.stages) {
        if (ms <= s.end) {
          const p = s.duration > 0 ? clamp((ms - s.start) / s.duration, 0, 1) : 1;
          return { stage: s.name, progress: p, info: s };
        }
      }
      return { stage: 'complete', progress: 1.0, info: tl.byName.complete };
    }

    _updateBackdropVisuals(stage, p, globalFade) {
      const glass = this.config.glass || {};
      const baseOp = glass.backdropOpacity != null ? glass.backdropOpacity : 0.78;
      const enterOp = glass.enterBackdropOpacity != null ? glass.enterBackdropOpacity : 0.38;

      let frostOpacity = baseOp;
      let frostBlurPx = 72;
      let agyOpacity = 0;
      let agyScale = 0.985;
      let sheenOpacity = 1.0;

      if (stage === 'desktop-blur') {
        const e = easeOutCubic(p);
        frostOpacity = baseOp * e;
        frostBlurPx = 14 + 58 * e;
        sheenOpacity = e;
      } else if (stage === 'writing' || stage === 'morphing' || stage === 'logo-hold') {
        frostOpacity = baseOp;
        frostBlurPx = 72;
        sheenOpacity = 1.0;
      } else if (stage === 'enter-antigravity') {
        // Pure, calm, single continuous Apple ease-out dissolve (~1050ms):
        // Antigravity rises gently behind the frosted glass as frost & sheen melt evenly to 0.0
        const e = easeAppleOut(p);
        const veilFade = 1.0 - easeAppleOut(clamp(p / 0.92, 0, 1));
        agyOpacity = easeAppleOut(clamp(p / 0.55, 0, 1));
        agyScale = 0.985 + 0.015 * e;
        frostOpacity = baseOp * veilFade;
        frostBlurPx = 72 * veilFade;
        sheenOpacity = veilFade;
      } else if (stage === 'complete') {
        frostOpacity = 0;
        frostBlurPx = 0;
        agyOpacity = 1;
        agyScale = 1;
        sheenOpacity = 0;
      }

      frostOpacity *= globalFade;
      sheenOpacity *= globalFade;

      if (this.glassSheen) {
        this.glassSheen.style.opacity = sheenOpacity.toFixed(3);
      }
      if (this.frostGrain) {
        // Ultra-delicate 1.5% silk micro-frost (zero dirty static!)
        const grainStrength = this.themeDark ? 0.016 : 0.012;
        this.frostGrain.style.opacity = (sheenOpacity * grainStrength).toFixed(4);
      }

      if (!this.native && this.config.demoMode) {
        const directBlur = frostBlurPx > 0.4 ? `blur(${(frostBlurPx * 0.78).toFixed(1)}px) saturate(${(108 + frostBlurPx * 0.60).toFixed(0)}%)` : 'none';
        if (this.demoDesktopLayer) {
          this.demoDesktopLayer.style.filter = directBlur;
          this.demoDesktopLayer.style.transform = frostBlurPx > 0.4 ? 'scale(1.08)' : 'scale(1)';
        }
        if (this.demoFrostVeil) {
          this.demoFrostVeil.style.opacity = frostOpacity.toFixed(3);
          const blurStr = `blur(${frostBlurPx.toFixed(1)}px) saturate(${(105 + frostBlurPx * 0.62).toFixed(0)}%)`;
          this.demoFrostVeil.style.backdropFilter = blurStr;
          this.demoFrostVeil.style.webkitBackdropFilter = blurStr;
        }
        if (this.demoAgyLayer) {
          this.demoAgyLayer.style.opacity = agyOpacity.toFixed(3);
          this.demoAgyLayer.style.filter = directBlur;
          this.demoAgyLayer.style.transform = `scale(${(agyScale * (frostBlurPx > 0.4 ? 1.02 : 1.0)).toFixed(4)})`;
        }
      } else {
        // Optional subtle backdrop opacity hint for native shell when needed
        const rounded = Math.round(frostOpacity * 100) / 100;
        if (Math.abs(rounded - this._lastBackdropHint) >= 0.03) {
          this._lastBackdropHint = rounded;
          global.AntigravityBridge.postToNative('ui:backdrop', { opacity: rounded });
        }
      }
    }

    _renderAtElapsed(ms, emitEvents) {
      const tl = this.timeline;
      const clampedMs = clamp(ms, 0, tl.totalMs);
      const { stage, progress, info } = this._resolveStageAt(clampedMs);
      this.currentStage = stage;
      this.currentStageProgress = progress;

      if (emitEvents) {
        // Emit any stages reached in strict order
        for (const sName of STAGES) {
          this._emitStageOnce(sName);
          if (sName === stage) break;
        }
      }

      // Compute optional dismiss fade
      let globalFade = 1.0;
      if (this.dismissing) {
        const dt = performance.now() - this.dismissStartMs;
        globalFade = Math.max(0, 1 - dt / 180);
      }

      this._updateBackdropVisuals(stage, progress, globalFade);

      const timeSec = this.shimmerTime || clampedMs * 0.001;
      const logoRect = this.morphPlan.logoRect;

      // Always reset emblem lens blur on non-portal stages (prevents stale blur when scrubbing backward)
      if (stage !== 'enter-antigravity' && this.emblemCanvas) {
        this.emblemCanvas.style.filter = 'none';
      }

      const activePreset = this.getActivePreset();
      const subtitle = this.getSubtitleText();

      if (stage === 'desktop-blur') {
        this.tubeRenderer.clear();
        this.presetRenderer.clear();
        this.emblemRenderer.clear();
      } else if (this.reducedMotion && (stage === 'writing' || stage === 'morphing')) {
        // Reduced-motion accessibility mode: skip heavy cursive & morph motion,
        // softly materialize the borderless Antigravity mark over the frosted glass.
        this.tubeRenderer.clear();
        this.presetRenderer.clear();
        const revealSpan = this.timeline.byName.writing.duration + this.timeline.byName.morphing.duration;
        const revealLocal = clamp((clampedMs - this.timeline.byName.writing.start) / Math.max(revealSpan, 1), 0, 1);
        const revealAlpha = easeAppleOut(revealLocal) * globalFade;
        this.emblemRenderer.renderEmblem(this.logoSpec.fillPath, logoRect, {
          alpha: revealAlpha,
          scale: 0.98 + 0.02 * easeAppleOut(revealLocal),
          sheenPos: null,
        });
      } else if (activePreset === 'orbit' && (stage === 'writing' || stage === 'morphing')) {
        this.tubeRenderer.clear();
        const res = this.presetRenderer.renderOrbit(stage, progress, logoRect, this.getDisplayText(), subtitle, globalFade);
        if (res.emblemAlpha > 0.002) {
          this.emblemRenderer.renderEmblem(this.logoSpec.fillPath, logoRect, {
            alpha: res.emblemAlpha * globalFade,
            scale: 0.96 + 0.04 * easeOutCubic(res.emblemAlpha),
            sheenPos: null,
          });
        } else {
          this.emblemRenderer.clear();
        }
      } else if (activePreset === 'horizon' && (stage === 'writing' || stage === 'morphing')) {
        this.tubeRenderer.clear();
        const res = this.presetRenderer.renderHorizon(stage, progress, logoRect, this.getDisplayText(), subtitle, globalFade);
        if (res.emblemAlpha > 0.002) {
          this.emblemRenderer.renderEmblem(this.logoSpec.fillPath, logoRect, {
            alpha: res.emblemAlpha * globalFade,
            scale: 0.96 + 0.04 * easeOutCubic(res.emblemAlpha),
            sheenPos: null,
          });
        } else {
          this.emblemRenderer.clear();
        }
      } else if (stage === 'writing') {
        // Classic Apple cursive writing + brief hold + optional minimalist subtitle
        const localMs = clampedMs - info.start;
        const writeRaw = clamp(localMs / info.writingMs, 0, 1);
        const writeEased = easeCalligraphy(writeRaw);

        const activeRibbons = [];
        for (const st of this.layoutData.strokes) {
          if (writeEased <= st.writeStart) continue;
          const localP = clamp((writeEased - st.writeStart) / Math.max(st.writeEnd - st.writeStart, 0.001), 0, 1);
          const sliced = global.LiquidGlassUtils.sliceStrokePoints(st.points, localP);
          if (sliced.length >= 2) {
            activeRibbons.push({
              points: sliced,
              opacity: 1.0,
              radiusScale: 1.0,
            });
          }
        }

        // Understated pearlescent studio light glint sweeping gracefully across completed calligraphy during writeHoldMs!
        let glintPos = -1.0;
        if (localMs > info.writingMs) {
          const holdP = clamp((localMs - info.writingMs) / Math.max(info.writeHoldMs, 1), 0, 1);
          glintPos = -0.20 + easeInOutSine(holdP) * 1.40;
        }

        this.tubeRenderer.renderRibbons(activeRibbons, {
          time: timeSec,
          opacity: globalFade,
          morphT: 0.0,
          logoRect,
          glintPos,
        });
        if (subtitle) {
          const subAlpha = clamp((writeRaw - 0.35) / 0.35, 0, 1) * globalFade * 0.68;
          this.presetRenderer.renderSubtitleOnly(subtitle, logoRect, subAlpha);
        } else {
          this.presetRenderer.clear();
        }
        this.emblemRenderer.clear();
      } else if (stage === 'morphing') {
        const evalRes = global.MorphEngine.evaluateMorph(this.morphPlan, progress);

        if (evalRes.ribbons.length > 0) {
          this.tubeRenderer.renderRibbons(evalRes.ribbons, {
            time: timeSec,
            opacity: globalFade,
            morphT: progress,
            logoRect: evalRes.logoRect,
          });
        } else {
          this.tubeRenderer.clear();
        }

        if (subtitle) {
          const subFade = (1 - clamp(progress / 0.35, 0, 1)) * globalFade * 0.68;
          this.presetRenderer.renderSubtitleOnly(subtitle, logoRect, subFade);
        } else {
          this.presetRenderer.clear();
        }

        if (evalRes.emblemAlpha > 0.002) {
          this.emblemRenderer.renderEmblem(this.logoSpec.fillPath, evalRes.logoRect, {
            alpha: evalRes.emblemAlpha * globalFade,
            scale: 0.985 + 0.015 * easeOutCubic(evalRes.emblemAlpha),
            sheenPos: null,
          });
        } else {
          this.emblemRenderer.clear();
        }
      } else if (stage === 'logo-hold') {
        this.tubeRenderer.clear();
        if (emitEvents && !this.chimePlayedThisRun) {
          this.chimePlayedThisRun = true;
          this.soundEngine.playSettleChime();
        }
        if (subtitle) {
          const subAlpha = Math.sin(clamp(progress, 0, 1) * Math.PI * 0.85 + 0.15) * globalFade * 0.72;
          this.presetRenderer.renderSubtitleOnly(subtitle, logoRect, subAlpha);
        } else {
          this.presetRenderer.clear();
        }
        const breathe = this.reducedMotion ? 1.0 : 1.0 + 0.016 * Math.sin(progress * Math.PI);
        // Single deterministic silky light breath sweeping cleanly across the settled Antigravity mark.
        const sheenPos = this.reducedMotion ? null : -0.35 + easeInOutSine(progress) * 1.70;
        this.emblemRenderer.renderEmblem(this.logoSpec.fillPath, logoRect, {
          alpha: globalFade,
          scale: breathe,
          sheenPos,
        });
      } else if (stage === 'enter-antigravity') {
        this.tubeRenderer.clear();
        this.presetRenderer.clear();

        // Pure, restrained 120fps-friendly natural Antigravity-icon dissolve (ZERO extra rings/shapes,
        // ZERO per-frame CSS blur rasterization stutter):
        // Single continuous Apple ease-out: gentle scale 1.00 -> 1.11, opacity 1.0 -> 0.0 by t=0.72,
        // while the 4-color atmospheric light spill gently expands into the frosted glass as it melts!
        const liftT = easeAppleOut(progress);
        const fadeT = easeAppleOut(clamp(progress / 0.72, 0, 1));
        const emblemAlpha = (1.0 - fadeT) * globalFade;
        const gentleScale = this.reducedMotion ? 1.0 : 1.0 + 0.11 * liftT;
        const spillBoost = 1.0 + 0.35 * liftT;

        if (emblemAlpha > 0.002) {
          this.emblemRenderer.renderEmblem(this.logoSpec.fillPath, logoRect, {
            alpha: emblemAlpha,
            scale: gentleScale,
            sheenPos: null,
            spillBoost,
          });
        } else {
          this.emblemRenderer.clear();
        }
      } else {
        this.tubeRenderer.clear();
        this.presetRenderer.clear();
        this.emblemRenderer.clear();
        if (this.emblemCanvas) this.emblemCanvas.style.filter = 'none';
      }

      this._syncHudReadout(clampedMs, stage, progress);
    }

    _syncHudReadout(ms, stage, stageProgress) {
      if (this.native || !this.config.demoMode) return;
      const norm = this.timeline.totalMs > 0 ? clamp(ms / this.timeline.totalMs, 0, 1) : 1;
      if (this.hudScrubber && document.activeElement !== this.hudScrubber) {
        this.hudScrubber.value = String(Math.round(norm * 1000));
      }
      if (this.hudStageBadge) {
        this.hudStageBadge.textContent = `${stage} · ${Math.round(stageProgress * 100)}%`;
      }
      for (const btn of this.hudStageBtns) {
        btn.classList.toggle('active', btn.dataset.stage === stage);
      }
    }

    _updateHudControls() {
      if (this.hudPlayPause) {
        this.hudPlayPause.textContent = this.paused ? 'Play' : 'Pause';
      }
    }

    _startLoop() {
      if (this.rafId != null) return;
      this.lastFrameTime = performance.now();
      const tick = (now) => {
        const dt = Math.min(64, Math.max(0, now - this.lastFrameTime));
        this.lastFrameTime = now;
        this.shimmerTime += dt * 0.001;

        if (!this.paused) {
          this.elapsedMs = Math.min(this.timeline.totalMs, this.elapsedMs + dt);
          this._renderAtElapsed(this.elapsedMs, true);
          if (this.elapsedMs >= this.timeline.totalMs) {
            this._emitStageOnce('complete');
            // Stop advancing clock once complete, keeping shimmer idle unless replayed
            this.paused = true;
            this._updateHudControls();
            this.rafId = null;
            return;
          }
        } else {
          // Even when paused, gently stop RAF unless shimmer needed
          this.rafId = null;
          return;
        }

        this.rafId = requestAnimationFrame(tick);
      };
      this.rafId = requestAnimationFrame(tick);
    }

    _stopLoop() {
      if (this.rafId != null) {
        cancelAnimationFrame(this.rafId);
        this.rafId = null;
      }
    }

    // ── Public API (window.AntigravityHello, ARCHITECTURE.md §5.2) ──

    init(partialConfig) {
      this.config = global.AntigravityBridge.deepMerge(this.config, partialConfig || {});
      this._applyModeAndTheme();
      this._resizeAndLayout();
      this._rebuildTimeline();
      this._renderAtElapsed(this.elapsedMs, false);
    }

    start() {
      this.started = true;
      this.paused = false;
      this.dismissing = false;
      this._updateHudControls();
      this._renderAtElapsed(this.elapsedMs, true);
      this._startLoop();
    }

    replay(overrides) {
      if (overrides) {
        this.config = global.AntigravityBridge.deepMerge(this.config, overrides);
        this._applyModeAndTheme();
        this._rebuildTimeline();
        this._resizeAndLayout();
      }
      this._stopLoop();
      this.elapsedMs = 0;
      this.shimmerTime = 0;
      this.emittedStages.clear();
      this.chimePlayedThisRun = false;
      this.dismissing = false;
      this.paused = false;
      this._lastBackdropHint = -1;
      this._updateHudControls();
      this._renderAtElapsed(0, true);
      this._startLoop();
    }

    seek(normalizedTime, emitEvents) {
      const t = clamp(Number(normalizedTime) || 0, 0, 1);
      this.elapsedMs = t * this.timeline.totalMs;
      this.shimmerTime = this.elapsedMs * 0.001;
      this._renderAtElapsed(this.elapsedMs, Boolean(emitEvents));
    }

    seekStage(stageName, progress, emitEvents) {
      const st = this.timeline.byName[stageName];
      if (!st) return;
      const p = progress != null ? clamp(Number(progress), 0, 1) : 0.5;
      this.elapsedMs = st.start + st.duration * p;
      this.shimmerTime = this.elapsedMs * 0.001;
      this._renderAtElapsed(this.elapsedMs, Boolean(emitEvents));
    }

    setPaused(paused) {
      this.paused = Boolean(paused);
      this._updateHudControls();
      if (this.paused) {
        this._stopLoop();
      } else {
        if (this.elapsedMs >= this.timeline.totalMs) {
          this.replay();
        } else {
          this._startLoop();
        }
      }
    }

    getState() {
      const total = this.timeline ? this.timeline.totalMs : 1;
      return {
        stage: this.currentStage,
        progress: total > 0 ? clamp(this.elapsedMs / total, 0, 1) : 0,
        stageProgress: this.currentStageProgress,
        paused: this.paused,
        text: this.getDisplayText(),
      };
    }

    onNativeEvent(event) {
      if (!event || !event.type) return;
      if (event.type === 'native:theme-changed' && event.payload && event.payload.theme) {
        this.config.resolvedTheme = event.payload.theme;
        this._applyModeAndTheme();
        this._renderAtElapsed(this.elapsedMs, false);
      } else if (event.type === 'native:replay') {
        this.replay();
      } else if (event.type === 'native:dismiss') {
        this.dismissing = true;
        this.dismissStartMs = performance.now();
        this._startLoop();
      } else if (event.type === 'native:antigravity-launched') {
        // Acknowledged; native shell manages behind-window reveal
      } else if (event.type === 'native:config-saved') {
        this._showStudioToast('Saved — takes effect on next cold launch');
      } else if (event.type === 'native:open-settings') {
        this.config.settingsMode = true;
        this.config.demoMode = true;
        this._previewTextLive();
      }
    }

    _showStudioToast(msg) {
      if (!this.studioToast) return;
      this.studioToast.textContent = msg;
      this.studioToast.classList.add('show');
      clearTimeout(this._toastTimer);
      this._toastTimer = setTimeout(() => {
        if (this.studioToast) this.studioToast.classList.remove('show');
      }, 2400);
    }

    _buildExportableConfig() {
      return {
        schemaVersion: '1.0.0',
        greeting: this.config.greeting || 'hello',
        separator: this.config.separator != null ? this.config.separator : ', ',
        userName: this.config.userName || 'abccd',
        subtitle: this.config.subtitle || '',
        preset: this.getActivePreset(),
        palette: this.config.palette || 'google',
        theme: this.config.theme || 'auto',
        sound: {
          enabled: Boolean(this.config.sound && this.config.sound.enabled),
          volume: this.config.sound && this.config.sound.volume != null ? this.config.sound.volume : 0.35,
        },
        timings: Object.assign({}, this.config.timings),
      };
    }

    _detectSpeedKey() {
      const w = (this.config.timings && this.config.timings.writingMs) || 2150;
      if (w <= 1850) return 'fast';
      if (w >= 2600) return 'slow';
      return 'normal';
    }

    _syncStudioInputs() {
      if (this.stName && document.activeElement !== this.stName) {
        this.stName.value = this.config.userName || '';
      }
      if (this.stGreeting && document.activeElement !== this.stGreeting) {
        this.stGreeting.value = this.config.greeting || 'hello';
      }
      if (this.stSubtitle && document.activeElement !== this.stSubtitle) {
        this.stSubtitle.value = this.config.subtitle || '';
      }
      const preset = this.getActivePreset();
      for (const btn of this.stPresetBtns) {
        btn.classList.toggle('active', btn.dataset.preset === preset);
      }
      const pal = String(this.config.palette || 'google').toLowerCase();
      for (const btn of this.stPaletteBtns) {
        btn.classList.toggle('active', btn.dataset.palette === pal);
      }
      const th = String(this.config.theme || 'auto').toLowerCase();
      for (const btn of this.stThemeBtns) {
        btn.classList.toggle('active', btn.dataset.theme === th);
      }
      const sp = this._detectSpeedKey();
      for (const btn of this.stSpeedBtns) {
        btn.classList.toggle('active', btn.dataset.speed === sp);
      }
      if (this.stSound) {
        this.stSound.checked = Boolean(this.config.sound && this.config.sound.enabled);
      }
    }

    /**
     * Immediately reflects text edits (English or CJK) on screen — if the animation
     * already moved past the text showcase stage (e.g. finished in Studio mode), jumps
     * cleanly to the completed writing showcase frame so every keystroke is visible live!
     */
    _autoSaveIfNativeStudio() {
      if (!this.native || !this.config.settingsMode) return;
      const exportCfg = this._buildExportableConfig();
      global.AntigravityBridge.postToNative('ui:save-config', { configJson: JSON.stringify(exportCfg) });
    }

    _previewTextLive() {
      this._applyModeAndTheme();
      this._resizeAndLayout();
      this._rebuildTimeline();
      if (this.currentStage !== 'writing') {
        this.setPaused(true);
        this.seekStage('writing', 0.92, false);
      } else {
        this._renderAtElapsed(this.elapsedMs, false);
      }
    }

    // ── DOM & Keyboard Bindings ──
    _bindEvents() {
      window.addEventListener('pointerdown', () => {
        this.soundEngine.unlock();
      }, { passive: true });

      window.addEventListener('resize', () => {
        this._resizeAndLayout();
        this._renderAtElapsed(this.elapsedMs, false);
      });

      window.addEventListener('keydown', (e) => {
        const tag = document.activeElement && document.activeElement.tagName;
        const inInput = tag === 'INPUT' || tag === 'TEXTAREA';
        if (e.key === 'Escape') {
          if (this.config.behavior && this.config.behavior.allowEscToCancel !== false) {
            global.AntigravityBridge.postToNative('ui:dismiss', { reason: 'esc' });
          }
          return;
        }
        if (inInput) return;

        if (!this.native && this.config.demoMode) {
          if (e.key === 'h' || e.key === 'H') {
            document.body.classList.toggle('hud-hidden');
          } else if (e.key === ' ') {
            e.preventDefault();
            this.setPaused(!this.paused);
          } else if (e.key === 'r' || e.key === 'R') {
            this.replay();
          }
        }
      });

      window.addEventListener('click', (e) => {
        if (e.target && e.target.closest && (e.target.closest('#demo-hud') || e.target.closest('#studio-panel'))) return;
        if (this.config.settingsMode) return;
        if (this.config.behavior && this.config.behavior.allowClickToSkip) {
          global.AntigravityBridge.postToNative('ui:dismiss', { reason: 'click' });
        }
      });

      if (this.hudReplay) {
        this.hudReplay.addEventListener('click', () => this.replay());
      }
      if (this.hudPlayPause) {
        this.hudPlayPause.addEventListener('click', () => this.setPaused(!this.paused));
      }
      if (this.hudNameInput) {
        this.hudNameInput.addEventListener('input', () => {
          this.config.userName = this.hudNameInput.value;
          this._previewTextLive();
        });
      }
      if (this.hudStudioToggle) {
        this.hudStudioToggle.addEventListener('click', () => {
          this._studioToggledByUser = true;
          const open = document.body.classList.toggle('studio-open');
          this.hudStudioToggle.classList.toggle('active', open);
        });
      }
      if (this.hudScrubber) {
        this.hudScrubber.addEventListener('input', () => {
          this.setPaused(true);
          this.seek(Number(this.hudScrubber.value) / 1000, false);
        });
      }
      for (const btn of this.hudStageBtns) {
        btn.addEventListener('click', () => {
          this.setPaused(true);
          this.seekStage(btn.dataset.stage, parseFloat(btn.dataset.p || '0.5'), false);
        });
      }
      if (this.hudThemeToggle) {
        this.hudThemeToggle.addEventListener('click', () => {
          this.config.theme = this.themeDark ? 'light' : 'dark';
          this._applyModeAndTheme();
          this._renderAtElapsed(this.elapsedMs, false);
        });
      }
      if (this.hudHide) {
        this.hudHide.addEventListener('click', () => {
          document.body.classList.add('hud-hidden');
        });
      }

      // Studio Settings panel bindings
      if (this.nativeSettingsTrigger) {
        this.nativeSettingsTrigger.addEventListener('click', (e) => {
          e.stopPropagation();
          this.config.settingsMode = true;
          this.config.demoMode = true;
          global.AntigravityBridge.postToNative('ui:open-settings', {});
          this._previewTextLive();
        });
      }
      if (this.studioClose) {
        this.studioClose.addEventListener('click', () => {
          if (this.config.settingsMode) {
            global.AntigravityBridge.postToNative('ui:dismiss', { reason: 'button' });
          } else {
            this._studioToggledByUser = true;
            document.body.classList.remove('studio-open');
            if (this.hudStudioToggle) this.hudStudioToggle.classList.remove('active');
          }
        });
      }
      if (this.stName) {
        this.stName.addEventListener('input', () => {
          this.config.userName = this.stName.value;
          this._previewTextLive();
        });
      }
      if (this.stGreeting) {
        this.stGreeting.addEventListener('input', () => {
          this.config.greeting = this.stGreeting.value;
          this._previewTextLive();
        });
      }
      if (this.stGreetingAuto) {
        this.stGreetingAuto.addEventListener('click', () => {
          this.config.greeting = this.config.greeting === 'auto' ? 'hello' : 'auto';
          this._applyModeAndTheme();
          this._resizeAndLayout();
          this._rebuildTimeline();
          this.replay();
        });
      }
      if (this.stSubtitle) {
        this.stSubtitle.addEventListener('input', () => {
          this.config.subtitle = this.stSubtitle.value;
          this._previewTextLive();
        });
      }
      if (this.stSubtitleAuto) {
        this.stSubtitleAuto.addEventListener('click', () => {
          this.config.subtitle = this.config.subtitle === 'auto' ? '' : 'auto';
          this._previewTextLive();
        });
      }
      for (const btn of this.stPresetBtns) {
        btn.addEventListener('click', () => {
          this.config.preset = btn.dataset.preset;
          this._applyModeAndTheme();
          this._resizeAndLayout();
          this._rebuildTimeline();
          this.replay();
          this._autoSaveIfNativeStudio();
        });
      }
      for (const btn of this.stPaletteBtns) {
        btn.addEventListener('click', () => {
          this.config.palette = btn.dataset.palette;
          this._applyModeAndTheme();
          this.replay();
          this._autoSaveIfNativeStudio();
        });
      }
      for (const btn of this.stThemeBtns) {
        btn.addEventListener('click', () => {
          this.config.theme = btn.dataset.theme;
          global.AntigravityBridge.postToNative('ui:theme-preview', { theme: this.config.theme });
          this._applyModeAndTheme();
          this.replay();
          this._autoSaveIfNativeStudio();
        });
      }
      const SPEED_MAP = {
        fast: { desktopBlurMs: 280, writingMs: 1700, writeHoldMs: 220, morphMs: 820, logoHoldMs: 360, enterAntigravityMs: 850 },
        normal: { desktopBlurMs: 350, writingMs: 2150, writeHoldMs: 300, morphMs: 1000, logoHoldMs: 450, enterAntigravityMs: 1050 },
        slow: { desktopBlurMs: 450, writingMs: 2900, writeHoldMs: 450, morphMs: 1250, logoHoldMs: 650, enterAntigravityMs: 1150 },
      };
      for (const btn of this.stSpeedBtns) {
        btn.addEventListener('click', () => {
          const sp = SPEED_MAP[btn.dataset.speed];
          if (!sp) return;
          this.config.timings = Object.assign({}, sp);
          this._applyModeAndTheme();
          this._rebuildTimeline();
          this.replay();
          this._autoSaveIfNativeStudio();
        });
      }
      if (this.stSound) {
        this.stSound.addEventListener('change', () => {
          this.config.sound = Object.assign({}, this.config.sound, { enabled: this.stSound.checked });
          this.soundEngine.configure(this.config.sound);
          this.soundEngine.unlock();
          if (this.stSound.checked) {
            this.soundEngine.playSettleChime();
          }
          this._autoSaveIfNativeStudio();
        });
      }
      if (this.stReplay) {
        this.stReplay.addEventListener('click', () => {
          this.soundEngine.unlock();
          this.replay();
        });
      }
      if (this.stSaveNative) {
        this.stSaveNative.addEventListener('click', () => {
          const exportCfg = this._buildExportableConfig();
          global.AntigravityBridge.postToNative('ui:save-config', { configJson: JSON.stringify(exportCfg) });
        });
      }
      if (this.stCopyJson) {
        this.stCopyJson.addEventListener('click', () => {
          const txt = JSON.stringify(this._buildExportableConfig(), null, 2);
          if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(txt).then(() => {
              this._showStudioToast('Copied config.json to clipboard!');
            }).catch(() => {
              this._showStudioToast('Clipboard unavailable — use Download');
            });
          } else {
            this._showStudioToast('Use Download to save config.json');
          }
        });
      }
      if (this.stDownloadJson) {
        this.stDownloadJson.addEventListener('click', () => {
          const txt = JSON.stringify(this._buildExportableConfig(), null, 2) + '\n';
          const blob = new Blob([txt], { type: 'application/json' });
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = 'config.json';
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
          setTimeout(() => URL.revokeObjectURL(url), 1000);
          this._showStudioToast('Downloaded config.json');
        });
      }
    }
  }

  // Instantiate & expose normative global controller `window.AntigravityHello`
  const app = new AntigravityHelloApp();

  global.AntigravityHello = {
    version: global.AntigravityBridge.PROTOCOL_VERSION,
    init: (cfg) => app.init(cfg),
    start: () => app.start(),
    replay: (overrides) => app.replay(overrides),
    seek: (t) => app.seek(t, false),
    seekStage: (stage, p) => app.seekStage(stage, p, false),
    setPaused: (paused) => app.setPaused(paused),
    getState: () => app.getState(),
    onNativeEvent: (ev) => app.onNativeEvent(ev),
  };

  // Boot cleanly on DOM ready
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
      app.boot().catch((err) => {
        global.AntigravityBridge.postToNative('ui:error', { message: String(err && err.message || err) });
      });
    });
  } else {
    app.boot().catch((err) => {
      global.AntigravityBridge.postToNative('ui:error', { message: String(err && err.message || err) });
    });
  }
})(window);

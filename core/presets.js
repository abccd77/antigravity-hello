/**
 * Antigravity Hello — Multi-Preset Visual Engine, Color Palettes, Smart Greeting & Subtitle
 *
 * 100% offline, zero-dependency module shared across macOS, Windows, and Browser Playground:
 *   - 4 curated palettes: "google" | "monochrome" | "aurora" | "sunset"
 *   - 3 animation presets: "hello" (classic cursive) | "orbit" (antigravity orbs) | "horizon" (prism beam)
 *   - Smart time-of-day greeting ("auto") & curated offline minimalist subtitles
 */
(function (global) {
  'use strict';

  const OFFLINE_QUOTES = [
    'Build something wonderful.',
    'Defy gravity. Create freely.',
    'Quiet focus, bright ideas.',
    'Craft with clarity.',
    'Make space for what matters.',
    'Lighter than air, sharper than glass.',
  ];

  // Pick one quote per session so scrubbing/replaying stays consistent during a run
  const SESSION_QUOTE = OFFLINE_QUOTES[Math.floor(Math.random() * OFFLINE_QUOTES.length)];

  /**
   * Unified palette definitions used by WebGL tubes, Emblem renderer, Orbit orbs, and Horizon beam.
   * Each palette specifies:
   *   - stops: 4 normalized RGB [0..1] colors for WebGL ribbon gradients
   *   - hex: 4 CSS hex colors for Canvas2D / UI badges
   *   - emblemBase: base hex fill for official Antigravity emblem field
   *   - emblemAnchors: 7 spatial color anchors matching official icon geometry
   *   - glowZones: 4 atmospheric light spill zones behind the emblem
   */
  const PALETTES = {
    google: {
      id: 'google',
      label: 'Google 4-Color',
      hex: ['#EA4335', '#FBBC05', '#34A853', '#4285F4'],
      rimRgb: [
        [1.000, 0.580, 0.522],
        [1.000, 0.890, 0.510],
        [0.486, 0.910, 0.643],
        [0.518, 0.761, 1.000],
      ],
      coreRgb: [
        [0.918, 0.263, 0.208],
        [0.984, 0.737, 0.020],
        [0.204, 0.659, 0.325],
        [0.259, 0.522, 0.957],
      ],
      emblemBase: '#3B86FF',
      emblemAnchors: [
        { x: 0.315, y: 0.385, r: 0.36, rgba: [66, 188, 108, 0.98] },
        { x: 0.425, y: 0.205, r: 0.28, rgba: [248, 186, 36, 0.98] },
        { x: 0.515, y: 0.145, r: 0.24, rgba: [245, 126, 44, 0.96] },
        { x: 0.620, y: 0.240, r: 0.32, rgba: [239, 76, 62, 0.98] },
        { x: 0.500, y: 0.505, r: 0.30, rgba: [59, 134, 255, 0.96] },
        { x: 0.175, y: 0.815, r: 0.34, rgba: [92, 162, 255, 0.95] },
        { x: 0.825, y: 0.815, r: 0.34, rgba: [62, 138, 255, 0.96] },
      ],
      glowZones: [
        { x: 30, y: 38, r: 44, rgb: [66, 188, 108] },
        { x: 48, y: 18, r: 42, rgb: [248, 174, 48] },
        { x: 66, y: 28, r: 42, rgb: [239, 82, 68] },
        { x: 50, y: 68, r: 54, rgb: [62, 138, 255] },
      ],
    },
    monochrome: {
      id: 'monochrome',
      label: 'Apple Silver',
      hex: ['#F8FAFC', '#E2E8F0', '#CBD5E1', '#FFFFFF'],
      rimRgb: [
        [0.97, 0.98, 1.00],
        [0.88, 0.91, 0.96],
        [0.94, 0.96, 0.99],
        [0.82, 0.87, 0.94],
      ],
      coreRgb: [
        [0.92, 0.94, 0.98],
        [0.82, 0.86, 0.92],
        [0.88, 0.91, 0.96],
        [0.76, 0.81, 0.89],
      ],
      emblemBase: '#DCE3EE',
      emblemAnchors: [
        { x: 0.315, y: 0.385, r: 0.36, rgba: [242, 246, 252, 0.98] },
        { x: 0.425, y: 0.205, r: 0.30, rgba: [255, 255, 255, 0.98] },
        { x: 0.515, y: 0.145, r: 0.26, rgba: [235, 240, 248, 0.96] },
        { x: 0.620, y: 0.240, r: 0.32, rgba: [218, 226, 238, 0.98] },
        { x: 0.500, y: 0.505, r: 0.34, rgba: [228, 235, 245, 0.96] },
        { x: 0.175, y: 0.815, r: 0.34, rgba: [210, 219, 232, 0.95] },
        { x: 0.825, y: 0.815, r: 0.34, rgba: [200, 210, 224, 0.96] },
      ],
      glowZones: [
        { x: 30, y: 38, r: 44, rgb: [226, 232, 240] },
        { x: 48, y: 18, r: 42, rgb: [255, 255, 255] },
        { x: 66, y: 28, r: 42, rgb: [203, 213, 225] },
        { x: 50, y: 68, r: 54, rgb: [226, 232, 240] },
      ],
    },
    aurora: {
      id: 'aurora',
      label: 'Aurora Borealis',
      hex: ['#34D399', '#38BDF8', '#818CF8', '#C084FC'],
      rimRgb: [
        [0.42, 0.94, 0.74],
        [0.45, 0.84, 1.00],
        [0.62, 0.66, 1.00],
        [0.82, 0.62, 1.00],
      ],
      coreRgb: [
        [0.20, 0.83, 0.60],
        [0.22, 0.74, 0.97],
        [0.51, 0.55, 0.97],
        [0.75, 0.52, 0.99],
      ],
      emblemBase: '#6366F1',
      emblemAnchors: [
        { x: 0.315, y: 0.385, r: 0.38, rgba: [52, 211, 153, 0.98] },
        { x: 0.425, y: 0.205, r: 0.30, rgba: [56, 189, 248, 0.98] },
        { x: 0.515, y: 0.145, r: 0.26, rgba: [129, 140, 248, 0.96] },
        { x: 0.620, y: 0.240, r: 0.34, rgba: [192, 132, 252, 0.98] },
        { x: 0.500, y: 0.505, r: 0.32, rgba: [99, 102, 241, 0.96] },
        { x: 0.175, y: 0.815, r: 0.34, rgba: [56, 189, 248, 0.95] },
        { x: 0.825, y: 0.815, r: 0.34, rgba: [168, 85, 247, 0.96] },
      ],
      glowZones: [
        { x: 30, y: 38, r: 44, rgb: [52, 211, 153] },
        { x: 48, y: 18, r: 42, rgb: [56, 189, 248] },
        { x: 66, y: 28, r: 42, rgb: [192, 132, 252] },
        { x: 50, y: 68, r: 54, rgb: [129, 140, 248] },
      ],
    },
    sunset: {
      id: 'sunset',
      label: 'Warm Sunset',
      hex: ['#FB7185', '#FDBA74', '#FACC15', '#E879F9'],
      rimRgb: [
        [1.00, 0.58, 0.64],
        [1.00, 0.78, 0.56],
        [1.00, 0.88, 0.48],
        [0.94, 0.60, 0.98],
      ],
      coreRgb: [
        [0.98, 0.44, 0.52],
        [0.99, 0.67, 0.36],
        [0.98, 0.80, 0.08],
        [0.91, 0.47, 0.97],
      ],
      emblemBase: '#F472B6',
      emblemAnchors: [
        { x: 0.315, y: 0.385, r: 0.36, rgba: [251, 113, 133, 0.98] },
        { x: 0.425, y: 0.205, r: 0.30, rgba: [253, 186, 116, 0.98] },
        { x: 0.515, y: 0.145, r: 0.26, rgba: [250, 204, 21, 0.96] },
        { x: 0.620, y: 0.240, r: 0.34, rgba: [232, 121, 249, 0.98] },
        { x: 0.500, y: 0.505, r: 0.32, rgba: [244, 114, 182, 0.96] },
        { x: 0.175, y: 0.815, r: 0.34, rgba: [251, 146, 60, 0.95] },
        { x: 0.825, y: 0.815, r: 0.34, rgba: [217, 70, 239, 0.96] },
      ],
      glowZones: [
        { x: 30, y: 38, r: 44, rgb: [251, 113, 133] },
        { x: 48, y: 18, r: 42, rgb: [253, 186, 116] },
        { x: 66, y: 28, r: 42, rgb: [232, 121, 249] },
        { x: 50, y: 68, r: 54, rgb: [244, 114, 182] },
      ],
    },
  };

  function getPalette(name, isDark) {
    const key = String(name || 'google').toLowerCase();
    const dark = isDark !== false;
    if (key === 'monochrome' && !dark) {
      // Light-mode Obsidian Titanium / Graphite Crystal so monochrome stays razor-crisp on bright frosted glass
      return {
        id: 'monochrome',
        label: 'Apple Graphite',
        hex: ['#0F172A', '#334155', '#475569', '#1E293B'],
        rimRgb: [
          [0.12, 0.16, 0.24],
          [0.24, 0.30, 0.40],
          [0.18, 0.23, 0.33],
          [0.09, 0.13, 0.20],
        ],
        coreRgb: [
          [0.08, 0.11, 0.18],
          [0.18, 0.23, 0.32],
          [0.14, 0.18, 0.26],
          [0.06, 0.09, 0.15],
        ],
        emblemBase: '#1E293B',
        emblemAnchors: [
          { x: 0.315, y: 0.385, r: 0.36, rgba: [51, 65, 85, 0.98] },
          { x: 0.425, y: 0.205, r: 0.30, rgba: [71, 85, 105, 0.98] },
          { x: 0.515, y: 0.145, r: 0.26, rgba: [30, 41, 59, 0.96] },
          { x: 0.620, y: 0.240, r: 0.32, rgba: [15, 23, 42, 0.98] },
          { x: 0.500, y: 0.505, r: 0.34, rgba: [30, 41, 59, 0.96] },
          { x: 0.175, y: 0.815, r: 0.34, rgba: [15, 23, 42, 0.95] },
          { x: 0.825, y: 0.815, r: 0.34, rgba: [15, 23, 42, 0.96] },
        ],
        glowZones: [
          { x: 30, y: 38, r: 44, rgb: [51, 65, 85] },
          { x: 48, y: 18, r: 42, rgb: [71, 85, 105] },
          { x: 66, y: 28, r: 42, rgb: [30, 41, 59] },
          { x: 50, y: 68, r: 54, rgb: [15, 23, 42] },
        ],
      };
    }
    if (key === 'aurora' && !dark) {
      // Deeper jewel-toned Aurora for crisp contrast on bright frosted glass
      return {
        id: 'aurora',
        label: 'Aurora Borealis',
        hex: ['#059669', '#0284C7', '#4F46E5', '#7C3AED'],
        rimRgb: [
          [0.04, 0.62, 0.45],
          [0.02, 0.52, 0.78],
          [0.31, 0.28, 0.88],
          [0.49, 0.23, 0.93],
        ],
        coreRgb: [
          [0.02, 0.52, 0.38],
          [0.01, 0.44, 0.68],
          [0.26, 0.22, 0.78],
          [0.42, 0.16, 0.84],
        ],
        emblemBase: '#4F46E5',
        emblemAnchors: [
          { x: 0.315, y: 0.385, r: 0.38, rgba: [5, 150, 105, 0.98] },
          { x: 0.425, y: 0.205, r: 0.30, rgba: [2, 132, 199, 0.98] },
          { x: 0.515, y: 0.145, r: 0.26, rgba: [79, 70, 229, 0.96] },
          { x: 0.620, y: 0.240, r: 0.34, rgba: [124, 58, 237, 0.98] },
          { x: 0.500, y: 0.505, r: 0.32, rgba: [67, 56, 202, 0.96] },
          { x: 0.175, y: 0.815, r: 0.34, rgba: [2, 132, 199, 0.95] },
          { x: 0.825, y: 0.815, r: 0.34, rgba: [109, 40, 217, 0.96] },
        ],
        glowZones: [
          { x: 30, y: 38, r: 44, rgb: [16, 185, 129] },
          { x: 48, y: 18, r: 42, rgb: [14, 165, 233] },
          { x: 66, y: 28, r: 42, rgb: [139, 92, 246] },
          { x: 50, y: 68, r: 54, rgb: [99, 102, 241] },
        ],
      };
    }
    if (key === 'sunset' && !dark) {
      // Richer coral-amber-magenta Sunset for crisp contrast on bright frosted glass
      return {
        id: 'sunset',
        label: 'Warm Sunset',
        hex: ['#E11D48', '#EA580C', '#D97706', '#A21CAF'],
        rimRgb: [
          [0.88, 0.14, 0.30],
          [0.92, 0.38, 0.08],
          [0.85, 0.48, 0.05],
          [0.68, 0.14, 0.72],
        ],
        coreRgb: [
          [0.78, 0.10, 0.24],
          [0.84, 0.30, 0.05],
          [0.76, 0.40, 0.03],
          [0.58, 0.10, 0.64],
        ],
        emblemBase: '#DB2777',
        emblemAnchors: [
          { x: 0.315, y: 0.385, r: 0.36, rgba: [225, 29, 72, 0.98] },
          { x: 0.425, y: 0.205, r: 0.30, rgba: [234, 88, 12, 0.98] },
          { x: 0.515, y: 0.145, r: 0.26, rgba: [217, 119, 6, 0.96] },
          { x: 0.620, y: 0.240, r: 0.34, rgba: [162, 28, 175, 0.98] },
          { x: 0.500, y: 0.505, r: 0.32, rgba: [219, 39, 119, 0.96] },
          { x: 0.175, y: 0.815, r: 0.34, rgba: [234, 88, 12, 0.95] },
          { x: 0.825, y: 0.815, r: 0.34, rgba: [147, 51, 234, 0.96] },
        ],
        glowZones: [
          { x: 30, y: 38, r: 44, rgb: [244, 63, 94] },
          { x: 48, y: 18, r: 42, rgb: [249, 115, 22] },
          { x: 66, y: 28, r: 42, rgb: [192, 38, 211] },
          { x: 50, y: 68, r: 54, rgb: [236, 72, 153] },
        ],
      };
    }
    return PALETTES[key] || PALETTES.google;
  }

  function resolveGreeting(rawGreeting) {
    const g = rawGreeting != null ? String(rawGreeting).trim() : 'hello';
    if (g.toLowerCase() !== 'auto') return g;
    const hour = new Date().getHours();
    if (hour >= 5 && hour < 12) return 'good morning';
    if (hour >= 12 && hour < 18) return 'good afternoon';
    if (hour >= 18 && hour < 23) return 'good evening';
    return 'late night';
  }

  function resolveSubtitle(rawSubtitle) {
    if (rawSubtitle == null) return '';
    const s = String(rawSubtitle).trim();
    if (!s) return '';
    if (s.toLowerCase() === 'auto') return SESSION_QUOTE;
    return s;
  }

  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  function smoothstep(e0, e1, x) {
    const t = clamp((x - e0) / (e1 - e0 || 1), 0, 1);
    return t * t * (3 - 2 * t);
  }

  function easeOutCubic(t) {
    t = clamp(t, 0, 1);
    return 1 - Math.pow(1 - t, 3);
  }

  function easeInOutCubic(t) {
    t = clamp(t, 0, 1);
    return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  }

  /**
   * Dedicated 2D high-DPI renderer for "orbit", "horizon", and shared minimalist subtitle overlay.
   */
  class PresetSceneRenderer {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d', { alpha: true });
      this.dpr = Math.min(window.devicePixelRatio || 1, 2.5);
      this.width = 1;
      this.height = 1;
      this.themeDark = true;
      this.palette = PALETTES.google;
    }

    resize(cssWidth, cssHeight) {
      this.dpr = Math.min(window.devicePixelRatio || 1, 2.5);
      this.width = Math.max(1, Math.round(cssWidth));
      this.height = Math.max(1, Math.round(cssHeight));
      this.canvas.width = Math.round(this.width * this.dpr);
      this.canvas.height = Math.round(this.height * this.dpr);
    }

    setTheme(isDark) {
      this.themeDark = Boolean(isDark);
      this.palette = getPalette(this.paletteName || 'google', this.themeDark);
    }

    setPalette(name) {
      this.paletteName = String(name || 'google').toLowerCase();
      this.palette = getPalette(this.paletteName, this.themeDark);
    }

    clear() {
      this.ctx.setTransform(1, 0, 0, 1, 0, 0);
      this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    }

    /**
     * Preset: "orbit" — Weightless Antigravity Luminous Wisps condensing directly into
     * the 4 exact spatial color anchors of the official Antigravity mark.
     */
    renderOrbit(stage, progress, logoRect, text, subtitle, globalFade) {
      this.clear();
      if (globalFade <= 0.002) return { emblemAlpha: 0 };

      const ctx = this.ctx;
      const cx = logoRect.cx;
      const cy = logoRect.cy;
      const baseRadius = Math.min(this.width, this.height) * 0.21;
      const pal = this.palette;

      // Exact spatial color anchors inside logoRect (0..1) corresponding to pal.glowZones[0..3]
      const logoTargets = [
        { x: logoRect.x + 0.315 * logoRect.size, y: logoRect.y + 0.385 * logoRect.size },
        { x: logoRect.x + 0.445 * logoRect.size, y: logoRect.y + 0.195 * logoRect.size },
        { x: logoRect.x + 0.625 * logoRect.size, y: logoRect.y + 0.255 * logoRect.size },
        { x: logoRect.x + 0.500 * logoRect.size, y: logoRect.y + 0.620 * logoRect.size },
      ];

      let emblemAlpha = 0;
      let orbAlpha = 0;
      let textAlpha = 0;
      let timeParam = 0;
      let convergeT = 0;
      let bloomScale = 1.0;

      if (stage === 'writing') {
        const enter = easeOutCubic(clamp(progress / 0.30, 0, 1));
        orbAlpha = enter * globalFade;
        timeParam = progress * Math.PI * 1.35;
        textAlpha = smoothstep(0.14, 0.42, progress) * globalFade;
      } else if (stage === 'morphing') {
        convergeT = easeInOutCubic(clamp(progress / 0.68, 0, 1));
        // Softly expand into atmospheric color spill as the official emblem blooms right out of them!
        bloomScale = 1.0 + 1.45 * smoothstep(0.32, 0.78, progress);
        orbAlpha = (1 - smoothstep(0.46, 0.86, progress)) * globalFade;
        timeParam = Math.PI * 1.35 + progress * Math.PI * 0.75 * (1 - convergeT * 0.7);
        textAlpha = (1 - smoothstep(0.06, 0.42, progress)) * globalFade;
        emblemAlpha = smoothstep(0.36, 0.82, progress);
      } else if (stage === 'logo-hold') {
        emblemAlpha = 1.0;
      } else if (stage === 'enter-antigravity') {
        emblemAlpha = 1.0;
      }

      const evalWispPos = (idx, tVal, conv) => {
        const angle = tVal + (idx * Math.PI * 2) / 4;
        const tilt = (idx - 1.5) * 0.36;
        const rx = baseRadius * (idx % 2 === 0 ? 1.08 : 0.84);
        const ry = baseRadius * (idx % 2 === 0 ? 0.46 : 0.62);
        const lx = Math.cos(angle) * rx;
        const ly = Math.sin(angle) * ry + Math.sin(angle * 2 + idx) * (baseRadius * 0.08);
        const ox = cx + lx * Math.cos(tilt) - ly * Math.sin(tilt);
        const oy = cy - 12 + lx * Math.sin(tilt) + ly * Math.cos(tilt);
        const tgt = logoTargets[idx];
        return {
          x: ox + (tgt.x - ox) * conv,
          y: oy + (tgt.y - oy) * conv,
          depth: 0.82 + 0.28 * (0.5 + 0.5 * Math.sin(angle)),
        };
      };

      ctx.save();
      ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

      if (orbAlpha > 0.002) {
        const wisps = [];
        for (let i = 0; i < 4; i++) {
          const pos = evalWispPos(i, timeParam, convergeT);
          wisps.push({ idx: i, pos, rgb: pal.glowZones[i].rgb });
        }
        wisps.sort((a, b) => a.pos.depth - b.pos.depth);

        ctx.save();
        ctx.globalCompositeOperation = this.themeDark ? 'screen' : 'source-over';
        const trailSteps = 10;
        const trailFade = 1 - smoothstep(0.20, 0.58, convergeT);

        for (const w of wisps) {
          const [rC, gC, bC] = w.rgb;
          const baseR = Math.max(12, logoRect.size * 0.095) * w.pos.depth;

          // Silky tapered comet tail along orbital path (dissolves smoothly as wisp settles into logo)
          if (trailFade > 0.02) {
            for (let s = trailSteps; s >= 1; s--) {
              const frac = s / trailSteps;
              const prevPos = evalWispPos(w.idx, timeParam - frac * 0.48, Math.max(0, convergeT - frac * 0.08));
              const tr = baseR * (1.0 - frac * 0.65) * 1.45;
              const ta = orbAlpha * trailFade * (1 - frac) * (this.themeDark ? 0.14 : 0.09);
              const tg = ctx.createRadialGradient(prevPos.x, prevPos.y, 0, prevPos.x, prevPos.y, tr);
              tg.addColorStop(0.0, `rgba(${rC}, ${gC}, ${bC}, ${ta.toFixed(4)})`);
              tg.addColorStop(1.0, `rgba(${rC}, ${gC}, ${bC}, 0)`);
              ctx.fillStyle = tg;
              ctx.beginPath();
              ctx.arc(prevPos.x, prevPos.y, tr, 0, Math.PI * 2);
              ctx.fill();
            }
          }

          // Ethereal atmospheric bloom (expands seamlessly into the icon's own color spill!)
          const haloR = baseR * 3.4 * bloomScale;
          const haloAlpha = orbAlpha * (this.themeDark ? 0.46 : 0.32);
          const halo = ctx.createRadialGradient(w.pos.x, w.pos.y, baseR * 0.08, w.pos.x, w.pos.y, haloR);
          halo.addColorStop(0.0, `rgba(${rC}, ${gC}, ${bC}, ${haloAlpha.toFixed(4)})`);
          halo.addColorStop(0.42, `rgba(${rC}, ${gC}, ${bC}, ${(haloAlpha * 0.36).toFixed(4)})`);
          halo.addColorStop(1.0, `rgba(${rC}, ${gC}, ${bC}, 0)`);
          ctx.fillStyle = halo;
          ctx.beginPath();
          ctx.arc(w.pos.x, w.pos.y, haloR, 0, Math.PI * 2);
          ctx.fill();

          // Soft luminous liquid-droplet core (no hard cartoonish sphere edge)
          const coreR = baseR * (1.15 - 0.25 * convergeT);
          const coreAlpha = orbAlpha * (1 - 0.55 * convergeT);
          const core = ctx.createRadialGradient(w.pos.x, w.pos.y, 0, w.pos.x, w.pos.y, coreR);
          core.addColorStop(0.0, `rgba(255, 255, 255, ${(coreAlpha * (this.themeDark ? 0.72 : 0.35)).toFixed(4)})`);
          core.addColorStop(0.45, `rgba(${rC}, ${gC}, ${bC}, ${(coreAlpha * 0.78).toFixed(4)})`);
          core.addColorStop(1.0, `rgba(${rC}, ${gC}, ${bC}, 0)`);
          ctx.fillStyle = core;
          ctx.beginPath();
          ctx.arc(w.pos.x, w.pos.y, coreR, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      if (textAlpha > 0.002 && text) {
        this._drawEditorialTitle(ctx, text, cx, cy + baseRadius * 0.96, textAlpha, 0.025);
      }

      if (subtitle && (stage === 'writing' || stage === 'logo-hold')) {
        const subAlpha =
          stage === 'writing'
            ? smoothstep(0.28, 0.56, progress) * globalFade * 0.72
            : Math.sin(clamp(progress, 0, 1) * Math.PI * 0.85 + 0.15) * globalFade * 0.72;
        this._drawSubtitle(ctx, subtitle, cx, cy + logoRect.size * 0.68, subAlpha);
      }

      ctx.restore();
      return { emblemAlpha };
    }

    /**
     * Preset: "horizon" — Minimalist Luminous Prism Horizon + Editorial Typography
     * Returns { emblemAlpha } so app.js blends the official Antigravity emblem seamlessly.
     */
    renderHorizon(stage, progress, logoRect, text, subtitle, globalFade) {
      this.clear();
      if (globalFade <= 0.002) return { emblemAlpha: 0 };

      const ctx = this.ctx;
      const cx = logoRect.cx;
      const cy = logoRect.cy;
      const maxBeamW = Math.min(this.width * 0.64, 720);
      const pal = this.palette;

      let emblemAlpha = 0;
      let beamWidth = 0;
      let beamAlpha = 0;
      let textAlpha = 0;
      let letterSpacingEm = 0.02;
      let textLift = 0;

      if (stage === 'writing') {
        const expand = easeOutCubic(clamp(progress / 0.45, 0, 1));
        beamWidth = maxBeamW * expand;
        beamAlpha = smoothstep(0.0, 0.25, progress) * globalFade;
        const textP = clamp((progress - 0.12) / 0.55, 0, 1);
        const textE = easeOutCubic(textP);
        textAlpha = textE * globalFade;
        letterSpacingEm = 0.10 - 0.08 * textE;
        textLift = (1 - textE) * 14;
      } else if (stage === 'morphing') {
        const shrink = easeInOutCubic(clamp(progress / 0.65, 0, 1));
        beamWidth = maxBeamW * (1 - shrink * 0.88);
        beamAlpha = (1 - smoothstep(0.45, 0.72, progress)) * globalFade;
        textAlpha = (1 - smoothstep(0.05, 0.40, progress)) * globalFade;
        textLift = -smoothstep(0.05, 0.40, progress) * 10;
        emblemAlpha = smoothstep(0.42, 0.78, progress);
      } else if (stage === 'logo-hold') {
        emblemAlpha = 1.0;
      } else if (stage === 'enter-antigravity') {
        emblemAlpha = 1.0;
      }

      ctx.save();
      ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

      // Luminous horizon spectrum line + soft atmospheric bloom
      if (beamAlpha > 0.002 && beamWidth > 4) {
        const beamY = cy + 16;
        const x0 = cx - beamWidth * 0.5;
        const x1 = cx + beamWidth * 0.5;

        const grad = ctx.createLinearGradient(x0, beamY, x1, beamY);
        grad.addColorStop(0.0, 'rgba(255,255,255,0)');
        grad.addColorStop(0.18, pal.hex[0]);
        grad.addColorStop(0.42, pal.hex[1]);
        grad.addColorStop(0.65, pal.hex[2]);
        grad.addColorStop(0.84, pal.hex[3]);
        grad.addColorStop(1.0, 'rgba(255,255,255,0)');

        // Soft vertical glow band
        ctx.save();
        ctx.globalCompositeOperation = this.themeDark ? 'screen' : 'source-over';
        ctx.globalAlpha = beamAlpha * (this.themeDark ? 0.34 : 0.22);
        ctx.fillStyle = grad;
        ctx.fillRect(x0, beamY - 12, beamWidth, 24);

        // Razor-clean luminous core beam
        ctx.globalAlpha = beamAlpha * 0.92;
        ctx.fillRect(x0, beamY - 1.25, beamWidth, 2.5);
        ctx.restore();
      }

      if (textAlpha > 0.002 && text) {
        this._drawEditorialTitle(ctx, text, cx, cy - 18 + textLift, textAlpha, letterSpacingEm);
      }

      if (subtitle && (stage === 'writing' || stage === 'logo-hold')) {
        const subAlpha =
          stage === 'writing'
            ? smoothstep(0.28, 0.56, progress) * globalFade * 0.72
            : Math.sin(clamp(progress, 0, 1) * Math.PI * 0.85 + 0.15) * globalFade * 0.72;
        const subY = stage === 'writing' ? cy + 48 : cy + logoRect.size * 0.68;
        this._drawSubtitle(ctx, subtitle, cx, subY, subAlpha);
      }

      ctx.restore();
      return { emblemAlpha };
    }

    /**
     * Renders ONLY the minimalist subtitle below the classic "hello" cursive / settled emblem.
     */
    renderSubtitleOnly(subtitle, logoRect, alpha) {
      this.clear();
      if (!subtitle || alpha <= 0.002) return;
      const ctx = this.ctx;
      ctx.save();
      ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      this._drawSubtitle(ctx, subtitle, logoRect.cx, logoRect.cy + logoRect.size * 0.68, alpha);
      ctx.restore();
    }

    _drawEditorialTitle(ctx, text, cx, y, alpha, letterSpacingEm) {
      // Refined Apple Editorial Serif display stack (New York / Iowan Old Style / Baskerville / Georgia)
      const fontFamily = '"New York", "Iowan Old Style", "Baskerville", "Palatino Linotype", "Georgia", serif';
      let fontSize = Math.round(clamp(this.width * 0.050, 34, 64));
      ctx.save();
      ctx.font = `italic 400 ${fontSize}px ${fontFamily}`;
      const maxW = this.width * 0.78;
      const measured = ctx.measureText(text).width || 1;
      if (measured > maxW) {
        fontSize = Math.max(24, Math.floor(fontSize * (maxW / measured)));
        ctx.font = `italic 400 ${fontSize}px ${fontFamily}`;
      }
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.globalAlpha = clamp(alpha, 0, 1);

      // Subtle metallic editorial ink gradient harmonized with dark/light translucent glass
      const halfW = Math.min(maxW, measured) * 0.55;
      const inkGrad = ctx.createLinearGradient(cx - halfW, y - fontSize * 0.5, cx + halfW, y + fontSize * 0.5);
      if (this.themeDark) {
        inkGrad.addColorStop(0.0, 'rgba(255, 255, 255, 0.98)');
        inkGrad.addColorStop(0.55, 'rgba(236, 242, 255, 0.94)');
        inkGrad.addColorStop(1.0, 'rgba(210, 224, 248, 0.88)');
      } else {
        inkGrad.addColorStop(0.0, 'rgba(15, 23, 42, 0.94)');
        inkGrad.addColorStop(0.55, 'rgba(30, 41, 59, 0.90)');
        inkGrad.addColorStop(1.0, 'rgba(51, 65, 85, 0.86)');
      }
      ctx.fillStyle = inkGrad;

      if (letterSpacingEm > 0.002 && typeof ctx.letterSpacing === 'undefined') {
        const spacingPx = fontSize * letterSpacingEm;
        const chars = Array.from(text);
        let totalW = 0;
        for (const ch of chars) totalW += ctx.measureText(ch).width + spacingPx;
        totalW -= spacingPx;
        let curX = cx - totalW * 0.5;
        ctx.textAlign = 'left';
        for (const ch of chars) {
          ctx.fillText(ch, curX, y);
          curX += ctx.measureText(ch).width + spacingPx;
        }
      } else {
        if ('letterSpacing' in ctx) {
          ctx.letterSpacing = `${letterSpacingEm.toFixed(3)}em`;
        }
        ctx.fillText(text, cx, y);
      }
      ctx.restore();
    }

    _drawSubtitle(ctx, subtitle, cx, y, alpha) {
      const fontSize = Math.round(clamp(this.width * 0.0145, 13, 16));
      ctx.save();
      ctx.font = `400 ${fontSize}px "SF Pro Text", -apple-system, BlinkMacSystemFont, "Segoe UI", system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.globalAlpha = clamp(alpha, 0, 1);
      ctx.fillStyle = this.themeDark
        ? 'rgba(236, 242, 255, 0.60)'
        : 'rgba(24, 34, 54, 0.62)';
      ctx.fillText(subtitle, cx, y);
      ctx.restore();
    }
  }

  global.AntigravityPresets = {
    PALETTES,
    OFFLINE_QUOTES,
    getPalette,
    resolveGreeting,
    resolveSubtitle,
    PresetSceneRenderer,
  };
})(window);

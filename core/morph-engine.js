/**
 * Antigravity Hello — Apple-Style Fluid Continuity Stroke-to-Logo Morph Engine
 *
 * Smoothly deforms any calligraphic cursive phrase ("hello, abccd" or custom name)
 * directly into the exact official Antigravity mark from core/logo-spec.json
 * (morphCenterline -> exact fillPath), preserving Google 4-color Liquid Glass continuity.
 */
(function (global) {
  'use strict';

  /**
   * Embedded offline fallback copy of core/logo-spec.json (verbatim IoU 98.71% geometry)
   * used ONLY if direct file:// CORS blocks fetch('./logo-spec.json') in a browser.
   * Live core/logo-spec.json is always preferred and loaded first.
   */
  const FALLBACK_LOGO_SPEC = {
    schemaVersion: '1.0.0',
    name: 'Antigravity Official Mark',
    viewBox: '0 0 100 100',
    fillPath:
      'M 50.00 11.27 C 41.27 11.27, 35.91 19.33, 33.50 25.86 ' +
      'C 28.29 37.76, 26.21 50.67, 21.77 62.95 ' +
      'C 19.11 71.74, 13.63 78.19, 8.14 85.86 ' +
      'C 7.99 87.78, 9.51 88.79, 11.40 88.73 ' +
      'C 19.85 86.74, 25.67 78.53, 29.68 71.95 ' +
      'C 34.72 64.56, 38.37 52.86, 50.00 52.86 ' +
      'C 61.63 52.86, 65.28 64.56, 70.32 71.95 ' +
      'C 74.33 78.53, 80.15 86.74, 88.60 88.73 ' +
      'C 90.49 88.79, 92.01 87.78, 91.86 85.86 ' +
      'C 86.37 78.19, 80.89 71.74, 78.23 62.95 ' +
      'C 73.79 50.67, 71.71 37.76, 66.50 25.86 ' +
      'C 64.09 19.33, 58.73 11.27, 50.00 11.27 Z',
    morphCenterline: {
      path:
        'M 10.80 87.10 C 18.50 81.20, 24.50 71.50, 29.80 59.80 ' +
        'C 35.50 47.20, 40.20 32.06, 50.00 32.06 ' +
        'C 59.80 32.06, 64.50 47.20, 70.20 59.80 ' +
        'C 75.50 71.50, 81.50 81.20, 89.20 87.10',
      samples: [
        { t: 0.0, x: 10.8, y: 87.1, halfWidth: 1.61 },
        { t: 0.0317, x: 14.14, y: 84.21, halfWidth: 3.3 },
        { t: 0.0635, x: 17.15, y: 80.98, halfWidth: 4.27 },
        { t: 0.1111, x: 21.15, y: 75.7, halfWidth: 4.81 },
        { t: 0.1746, x: 25.7, y: 68.13, halfWidth: 5.43 },
        { t: 0.254, x: 30.52, y: 58.19, halfWidth: 6.42 },
        { t: 0.3333, x: 34.91, y: 48.05, halfWidth: 8.3 },
        { t: 0.4127, x: 40.18, y: 38.36, halfWidth: 10.65 },
        { t: 0.4603, x: 44.8, y: 33.66, halfWidth: 13.43 },
        { t: 0.4921, x: 48.9, y: 32.13, halfWidth: 16.64 },
        { t: 0.5079, x: 51.1, y: 32.13, halfWidth: 16.64 },
        { t: 0.5397, x: 55.2, y: 33.66, halfWidth: 13.43 },
        { t: 0.5873, x: 59.82, y: 38.36, halfWidth: 10.65 },
        { t: 0.6667, x: 65.09, y: 48.05, halfWidth: 8.3 },
        { t: 0.746, x: 69.48, y: 58.19, halfWidth: 6.42 },
        { t: 0.8254, x: 74.3, y: 68.13, halfWidth: 5.43 },
        { t: 0.8889, x: 78.85, y: 75.7, halfWidth: 4.81 },
        { t: 0.9365, x: 82.85, y: 80.98, halfWidth: 4.27 },
        { t: 0.9683, x: 85.86, y: 84.21, halfWidth: 3.3 },
        { t: 1.0, x: 89.2, y: 87.1, halfWidth: 1.61 },
      ],
    },
  };

  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  function smoothstep(e0, e1, x) {
    const t = clamp((x - e0) / (e1 - e0 || 1), 0, 1);
    return t * t * (3 - 2 * t);
  }

  // Apple-style fluid cubic ease (silky start, buoyant mid, magnetic settle)
  function easeInOutCubic(t) {
    t = clamp(t, 0, 1);
    return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  }

  function easeOutQuint(t) {
    t = clamp(t, 0, 1);
    return 1 - Math.pow(1 - t, 5);
  }

  /**
   * Load core/logo-spec.json asynchronously with graceful offline file:// fallback.
   */
  async function loadLogoSpec(url) {
    const targetUrl = url || './logo-spec.json';
    try {
      const resp = await fetch(targetUrl, { cache: 'no-store' });
      if (resp && resp.ok) {
        const json = await resp.json();
        if (json && json.fillPath && json.morphCenterline) {
          return json;
        }
      }
    } catch (_err) {
      // Direct file:// open with strict browser CORS falls back cleanly to embedded verbatim spec
    }
    return FALLBACK_LOGO_SPEC;
  }

  /**
   * Compute centered square logo viewport rect matching the 0..100 viewBox.
   */
  function computeLogoRect(width, height) {
    const size = Math.max(120, Math.min(width * 0.34, height * 0.44, 310));
    return {
      x: (width - size) * 0.5,
      y: (height - size) * 0.5 - height * 0.01,
      w: size,
      h: size,
      cx: width * 0.5,
      cy: height * 0.5 - height * 0.01,
      size,
    };
  }

  /**
   * Sample `morphCenterline` at normalized parameter `t` in [0, 1], returning screen-space {x, y, r}.
   */
  function sampleCenterlineAt(samples, t, logoRect) {
    t = clamp(t, 0, 1);
    const n = samples.length;
    if (n === 0) return { x: logoRect.cx, y: logoRect.cy, r: 10 };
    if (t <= samples[0].t) {
      return toScreenSample(samples[0], logoRect);
    }
    if (t >= samples[n - 1].t) {
      return toScreenSample(samples[n - 1], logoRect);
    }
    let lo = 0, hi = n - 1;
    while (lo + 1 < hi) {
      const mid = (lo + hi) >> 1;
      if (samples[mid].t <= t) lo = mid;
      else hi = mid;
    }
    const a = samples[lo];
    const b = samples[hi];
    const span = b.t - a.t;
    const f = span > 1e-6 ? (t - a.t) / span : 0;
    const x = a.x + (b.x - a.x) * f;
    const y = a.y + (b.y - a.y) * f;
    const hw = a.halfWidth + (b.halfWidth - a.halfWidth) * f;
    return toScreenSample({ x, y, halfWidth: hw }, logoRect);
  }

  function toScreenSample(s, logoRect) {
    const scale = logoRect.size / 100;
    return {
      x: logoRect.x + s.x * scale,
      y: logoRect.y + s.y * scale,
      r: Math.max(3.2, s.halfWidth * scale),
    };
  }

  /**
   * Precompute morph plans binding every cursive stroke in `layoutData.strokes`
   * onto `logoSpec.morphCenterline` in screen coordinates.
   */
  function buildMorphPlan(layoutData, logoSpec, width, height) {
    const logoRect = computeLogoRect(width, height);
    const samples = (logoSpec && logoSpec.morphCenterline && logoSpec.morphCenterline.samples) || FALLBACK_LOGO_SPEC.morphCenterline.samples;
    const strokes = layoutData.strokes || [];

    // Separate primary word ribbons vs small accents (comma, i-dots, t-crossbars)
    const primaryIndices = [];
    const accentIndices = [];
    let totalPrimaryLen = 0;

    for (let i = 0; i < strokes.length; i++) {
      const st = strokes[i];
      if (st.isAccent || st.length < layoutData.scale * 0.9) {
        accentIndices.push(i);
      } else {
        primaryIndices.push(i);
        totalPrimaryLen += Math.max(st.length, 1);
      }
    }

    // Fallback if user entered only punctuation/1 tiny char
    if (primaryIndices.length === 0 && strokes.length > 0) {
      primaryIndices.push(0);
      totalPrimaryLen = Math.max(strokes[0].length, 1);
      accentIndices.length = 0;
      for (let i = 1; i < strokes.length; i++) accentIndices.push(i);
    }

    // Crown apex target for merging accents cleanly into the glowing liquid crown
    const crownTarget = sampleCenterlineAt(samples, 0.5, logoRect);

    const plans = [];
    let tCursor = 0;

    for (let pIdx = 0; pIdx < primaryIndices.length; pIdx++) {
      const sIdx = primaryIndices[pIdx];
      const stroke = strokes[sIdx];
      const frac = Math.max(stroke.length, 1) / totalPrimaryLen;
      const tStart = tCursor;
      const tEnd = Math.min(1, tCursor + frac);
      tCursor += frac;

      // Resample source stroke to uniform 160 points for ultra-silky fluid bending
      const numPts = Math.max(80, Math.min(200, Math.round(stroke.length / 4.2)));
      const srcPts = global.SVGPathParser.resamplePolyline(stroke.points, numPts, false);
      const dstPts = new Array(numPts);
      const ctrlPts = new Array(numPts);

      // Assign continuous color parameter across the full phrase
      const colorStart = tStart;
      const colorSpan = tEnd - tStart;

      for (let i = 0; i < numPts; i++) {
        const u = numPts > 1 ? i / (numPts - 1) : 0;
        const targetT = tStart + u * (tEnd - tStart);
        const dst = sampleCenterlineAt(samples, targetT, logoRect);
        const src = srcPts[i];

        // Compute sweeping zero-gravity orbital Bezier midpoint (lifts upward and curves organically!)
        const mx = (src.x + dst.x) * 0.5;
        const my = (src.y + dst.y) * 0.5;
        const dx = dst.x - src.x;
        const dy = dst.y - src.y;
        const dist = Math.hypot(dx, dy) || 1;
        // Gentle orbital lift toward upper arch + subtle swirl proportional to offset from center
        const sideSign = src.x < logoRect.cx ? -1 : 1;
        const liftY = -Math.min(height * 0.11, dist * 0.24 + 28) * Math.sin(Math.PI * clamp(targetT, 0.08, 0.92));
        const swirlX = -dy * 0.14 * sideSign;
        const swirlY = dx * 0.08 * sideSign;

        dstPts[i] = {
          x: dst.x,
          y: dst.y,
          r: dst.r,
          u,
          colorU: colorStart + u * colorSpan,
        };
        ctrlPts[i] = {
          x: mx + swirlX,
          y: my + liftY + swirlY,
        };
        src.colorU = colorStart + u * colorSpan;
      }

      plans.push({
        kind: 'primary',
        strokeIndex: sIdx,
        srcPts,
        ctrlPts,
        dstPts,
        tStart,
        tEnd,
        colorStart,
        colorSpan,
      });
    }

    // Accent strokes (comma, dots, crossbars) sweep gracefully into the glowing glass crown & fuse
    for (let aIdx = 0; aIdx < accentIndices.length; aIdx++) {
      const sIdx = accentIndices[aIdx];
      const stroke = strokes[sIdx];
      const numPts = Math.max(20, Math.min(48, stroke.points.length));
      const srcPts = global.SVGPathParser.resamplePolyline(stroke.points, numPts, false);
      const dstPts = new Array(numPts);
      const ctrlPts = new Array(numPts);

      for (let i = 0; i < numPts; i++) {
        const u = numPts > 1 ? i / (numPts - 1) : 0;
        const src = srcPts[i];
        const dst = sampleCenterlineAt(samples, 0.48 + u * 0.04, logoRect);
        dstPts[i] = { x: dst.x, y: dst.y, r: dst.r * 0.45, u, colorU: 0.48 + u * 0.04 };
        ctrlPts[i] = {
          x: (src.x + crownTarget.x) * 0.5,
          y: Math.min(src.y, crownTarget.y) - 48,
        };
        src.colorU = 0.45 + u * 0.08;
      }

      plans.push({
        kind: 'accent',
        strokeIndex: sIdx,
        srcPts,
        ctrlPts,
        dstPts,
        colorStart: 0.45,
        colorSpan: 0.1,
      });
    }

    return {
      logoSpec,
      logoRect,
      plans,
    };
  }

  /**
   * Evaluate the fluid morph at `morphT` in [0, 1].
   * Returns:
   *   - ribbons: array of active WebGL 3D Liquid Glass tube ribbons
   *   - emblemAlpha: 0..1 smooth refinement into exact official `fillPath` 3D Liquid Glass mark
   *   - logoRect: screen bounding box of the Antigravity icon
   */
  function evaluateMorph(morphPlan, morphT) {
    const t = clamp(morphT, 0, 1);
    const ribbons = [];
    const logoRect = morphPlan.logoRect;

    // Smooth cross-refinement from fused crystal arch ribbon -> exact official `fillPath` thin crystal mark
    const emblemAlpha = smoothstep(0.54, 0.76, t);
    const tubeRefineFade = 1.0 - smoothstep(0.56, 0.72, t);

    // Cap late-morph tube crown thickness safely below inner arch curvature radius so the tube
    // stays 100% sleek & crease-free while LiquidGlassEmblemRenderer blooms into exact fillPath!
    const maxTubeCrownR = logoRect.size * 0.084;

    if (tubeRefineFade > 0.002) {
      for (let p = 0; p < morphPlan.plans.length; p++) {
        const plan = morphPlan.plans[p];

        if (plan.kind === 'accent') {
          // Accents (comma, i-dots) melt swiftly and cleanly within the first 14% of morph
          // so zero stray curved sliver ever lingers in the gap!
          const aT = easeInOutCubic(clamp(t / 0.14, 0, 1));
          const aOpacity = (1.0 - smoothstep(0.01, 0.14, t)) * tubeRefineFade;
          if (aOpacity <= 0.002) continue;

          const pts = new Array(plan.srcPts.length);
          for (let i = 0; i < plan.srcPts.length; i++) {
            const s = plan.srcPts[i];
            // Gently drift slightly upward while dissolving smoothly in place
            const x = s.x;
            const y = s.y - aT * 8.0;
            const r = s.r * (1 - aT * 0.45);
            pts[i] = { x, y, r, u: s.u, colorU: s.colorU };
          }
          ribbons.push({
            points: pts,
            opacity: aOpacity,
            radiusScale: 1.0,
            noSplit: true,
          });
          continue;
        }

        // Primary word ribbons: C2 silky fluid uncurl -> pure smooth orbital arch -> Antigravity emblem!
        const n = plan.srcPts.length;
        const pts = new Array(n);

        // Smooth tube radius adaptation (clean sleek arch thickness, never lumpy or folded)
        const radiusBlend = easeInOutCubic(clamp((t - 0.36) / 0.38, 0, 1));

        for (let i = 0; i < n; i++) {
          const s = plan.srcPts[i];
          const c = plan.ctrlPts[i];
          const d = plan.dstPts[i];

          const distFromCrown = Math.abs((plan.tStart + s.u * (plan.tEnd - plan.tStart)) - 0.5) * 2.0;
          const delay = distFromCrown * 0.05;
          const span = 0.62;
          const rawLocal = clamp((t - delay) / span, 0, 1);
          const lt = easeInOutCubic(rawLocal);

          const mt = 1 - lt;
          const x = mt * mt * s.x + 2 * mt * lt * c.x + lt * lt * d.x;
          const y = mt * mt * s.y + 2 * mt * lt * c.y + lt * lt * d.y;

          const targetR = Math.min(d.r, maxTubeCrownR);
          const sleekR = s.r * (1.0 - 0.08 * Math.sin(Math.PI * clamp(t / 0.54, 0, 1)));
          const r = sleekR + (targetR - sleekR) * radiusBlend;

          pts[i] = {
            x,
            y,
            r,
            u: s.u,
            colorU: s.colorU,
          };
        }

        // Strong smooth C2 Gaussian curve fairing during early/mid morph (0.04..0.62) eliminates
        // ALL wavy letter-loop ripples so the ribbon flows like pure silky liquid crystal!
        const relaxPasses = Math.round(smoothstep(0.04, 0.30, t) * (1 - smoothstep(0.55, 0.76, t)) * 52);
        for (let pass = 0; pass < relaxPasses; pass++) {
          for (let i = 1; i < n - 1; i++) {
            pts[i].x = pts[i].x * 0.5 + (pts[i - 1].x + pts[i + 1].x) * 0.25;
            pts[i].y = pts[i].y * 0.5 + (pts[i - 1].y + pts[i + 1].y) * 0.25;
          }
        }

        // Pull smoothly onto the pure C2 Antigravity arch centerline by t = 0.48 (zero bumpy legs at t=0.55!)
        const snapT = easeInOutCubic(clamp((t - 0.22) / 0.28, 0, 1));
        if (snapT > 0.001) {
          for (let i = 0; i < n; i++) {
            const d = plan.dstPts[i];
            pts[i].x = pts[i].x + (d.x - pts[i].x) * snapT;
            pts[i].y = pts[i].y + (d.y - pts[i].y) * snapT;
          }
        }

        ribbons.push({
          points: pts,
          opacity: tubeRefineFade,
          radiusScale: 1.0,
          noSplit: t > 0.12,
          _planKind: 'primary',
        });
      }
    }

    // Fuse all primary word ribbons into ONE seamless continuous C2 crystal arch early (t >= 0.30)
    // with zero segment overlap and clean monotonic resampling (eliminates any overlap bars on legs!)
    if (t >= 0.30 && ribbons.length > 1) {
      const primaries = ribbons.filter((r) => r._planKind === 'primary');
      if (primaries.length >= 2) {
        const rawFused = [];
        for (let p = 0; p < primaries.length; p++) {
          const pts = primaries[p].points;
          const startI = p === 0 ? 0 : 1;
          for (let i = startI; i < pts.length; i++) {
            rawFused.push({ x: pts[i].x, y: pts[i].y, r: pts[i].r, colorU: pts[i].colorU });
          }
        }
        // Smooth C2 fairing across every ribbon junction so the fused arch is 100% seamless!
        const smoothIter = Math.round(6 + smoothstep(0.30, 0.55, t) * 14);
        for (let pass = 0; pass < smoothIter; pass++) {
          for (let i = 1; i < rawFused.length - 1; i++) {
            rawFused[i].x = rawFused[i].x * 0.5 + (rawFused[i - 1].x + rawFused[i + 1].x) * 0.25;
            rawFused[i].y = rawFused[i].y * 0.5 + (rawFused[i - 1].y + rawFused[i + 1].y) * 0.25;
            rawFused[i].r = rawFused[i].r * 0.5 + (rawFused[i - 1].r + rawFused[i + 1].r) * 0.25;
          }
        }
        const resampled = global.SVGPathParser.resamplePolyline(rawFused, 160, false);
        const colorAlignT = smoothstep(0.30, 0.56, t);
        for (let i = 0; i < resampled.length; i++) {
          const prevC = resampled[i].colorU != null ? resampled[i].colorU : resampled[i].u;
          resampled[i].colorU = prevC + (resampled[i].u - prevC) * colorAlignT;
        }
        const nonPrimaries = ribbons.filter((r) => r._planKind !== 'primary');
        ribbons.length = 0;
        for (const r of nonPrimaries) ribbons.push(r);
        ribbons.push({
          points: resampled,
          opacity: tubeRefineFade,
          radiusScale: 1.0,
          noSplit: true,
        });
      }
    }

    return {
      ribbons,
      emblemAlpha,
      logoRect,
    };
  }

  global.MorphEngine = {
    FALLBACK_LOGO_SPEC,
    loadLogoSpec,
    computeLogoRect,
    buildMorphPlan,
    evaluateMorph,
  };
})(window);

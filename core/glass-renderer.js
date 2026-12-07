/**
 * Antigravity Hello — Apple Liquid Glass 3D Translucent Tube & Emblem Renderer
 *
 * Physically inspired 3D Liquid Glass renderer matching Apple's iconic "hello"
 * translucent crystal tube aesthetic adapted to Google's 4-color palette:
 *   #4285F4 (Blue), #EA4335 (Red), #FBBC05 (Yellow), #34A853 (Green)
 *
 * Key optical traits:
 *   - Translucent smoky/refracted cylindrical glass core (backdrop & under-strokes show through)
 *   - Luminous Google 4-color Fresnel outer walls with subtle chromatic dispersion
 *   - Crisp top-left specular highlight + opposite-wall internal refracted caustic glow
 *   - Sequential depth-chunk rendering with real 3D contact ambient occlusion shadows
 *     at every self-crossing loop (h, e, l, l, o, a, b, c, d, etc.)
 *   - Smooth Google 4-color spatial migration during morph -> exact Antigravity icon colors
 *   - Matching 3D Liquid Glass Emblem renderer for exact logo-spec.json `fillPath`
 */
(function (global) {
  'use strict';

  const VS_SOURCE = `
    attribute vec2 aPos;
    attribute vec2 aNormal;
    attribute vec2 aUv;       // x = arc distance from chunk start (px), y = cross-section v (-1..1)
    attribute vec2 aCapUv;    // (0,0) on body; (cx,cy) in unit disk on hemispherical end caps
    attribute float aRadius;
    attribute float aColorU;  // normalized 0..1 color flow parameter

    uniform vec2 uResolution;

    varying vec2 vNormal;
    varying vec2 vUv;
    varying vec2 vCapUv;
    varying float vRadius;
    varying float vColorU;
    varying vec2 vScreenUv;
    varying vec2 vPosPx;

    void main() {
      vec2 clip = (aPos / uResolution) * 2.0 - 1.0;
      clip.y = -clip.y;
      gl_Position = vec4(clip, 0.0, 1.0);
      vNormal = aNormal;
      vUv = aUv;
      vCapUv = aCapUv;
      vRadius = aRadius;
      vColorU = aColorU;
      vScreenUv = aPos / uResolution;
      vPosPx = aPos;
    }
  `;

  const FS_SOURCE = `
    precision highp float;

    varying vec2 vNormal;
    varying vec2 vUv;
    varying vec2 vCapUv;
    varying float vRadius;
    varying float vColorU;
    varying vec2 vScreenUv;
    varying vec2 vPosPx;

    uniform float uTime;
    uniform float uOpacity;
    uniform int uPass;           // 0 = ambient caustic shadow, 1 = contact crossing AO, 2 = 3D optical crystal tube
    uniform float uIsCap;        // 0.0 = cylinder body, 1.0 = hemispherical end cap
    uniform float uShadowFade;   // >0.0 fades contact shadow near smooth chunk start join
    uniform float uThemeDark;    // 1.0 dark backdrop, 0.0 light backdrop
    uniform float uMorphT;       // 0.0 cursive wordmark -> 1.0 official Antigravity spatial colors
    uniform vec4 uLogoRect;      // (x, y, width, height) of Antigravity mark viewBox in px
    uniform float uSpecular;     // specular intensity multiplier
    uniform float uGlintPos;     // < -0.5 inactive; -0.25..1.25 sweeps pearlescent studio glint across screen X
    uniform vec3 uPalRim0;
    uniform vec3 uPalRim1;
    uniform vec3 uPalRim2;
    uniform vec3 uPalRim3;
    uniform vec3 uPalCore0;
    uniform vec3 uPalCore1;
    uniform vec3 uPalCore2;
    uniform vec3 uPalCore3;
    uniform float uUseGoogleLogoField; // 1.0 = exact 7-anchor Google logo field, 0.0 = active palette spatial field

    // Dynamic 4-stop Satin Crystal Rim Palette (defaults to Google 4-color; supports monochrome/aurora/sunset)
    vec3 googleRimPalette(float t) {
      float p = clamp(t, 0.0, 1.0) * 3.0;
      if (p < 1.0) return mix(uPalRim0, uPalRim1, smoothstep(0.0, 1.0, p));
      if (p < 2.0) return mix(uPalRim1, uPalRim2, smoothstep(0.0, 1.0, p - 1.0));
      return mix(uPalRim2, uPalRim3, smoothstep(0.0, 1.0, p - 2.0));
    }

    // Dynamic 4-stop inner core tint
    vec3 googleCorePalette(float t) {
      float p = clamp(t, 0.0, 1.0) * 3.0;
      if (p < 1.0) return mix(uPalCore0, uPalCore1, smoothstep(0.0, 1.0, p));
      if (p < 2.0) return mix(uPalCore1, uPalCore2, smoothstep(0.0, 1.0, p - 1.0));
      return mix(uPalCore2, uPalCore3, smoothstep(0.0, 1.0, p - 2.0));
    }

    // Official Antigravity spatial 4-color field harmonized with LiquidGlassEmblemRenderer._colorCanvas
    // so the ribbon -> official emblem cross-refinement (morphT 0.54..0.76) has zero color-temperature jump!
    vec3 antigravityRimColor(vec2 posPx) {
      vec2 lv = (posPx - uLogoRect.xy) / max(uLogoRect.zw, vec2(1.0));
      vec3 rimBlue   = vec3(0.286, 0.584, 1.000); // Vivid Antigravity Blue (core, inner arch, both legs)
      vec3 rimGreen  = vec3(0.298, 0.776, 0.467); // Official Emerald Green (mid-left shoulder)
      vec3 rimYellow = vec3(0.988, 0.776, 0.216); // Official Warm Gold (upper-left crown)
      vec3 rimAmber  = vec3(0.976, 0.545, 0.235); // Official Orange-Amber (top apex blend)
      vec3 rimRed    = vec3(0.953, 0.345, 0.290); // Official Coral-Red (upper-right crown)

      float wGreen  = exp(-dot(lv - vec2(0.315, 0.385), lv - vec2(0.315, 0.385)) * 18.0) * 1.45;
      float wYellow = exp(-dot(lv - vec2(0.425, 0.205), lv - vec2(0.425, 0.205)) * 22.0) * 1.45;
      float wAmber  = exp(-dot(lv - vec2(0.515, 0.145), lv - vec2(0.515, 0.145)) * 26.0) * 1.35;
      float wRed    = exp(-dot(lv - vec2(0.620, 0.240), lv - vec2(0.620, 0.240)) * 18.0) * 1.45;
      float wBlue   = 0.50 + exp(-dot(lv - vec2(0.500, 0.505), lv - vec2(0.500, 0.505)) * 10.0)
                    + exp(-dot(lv - vec2(0.175, 0.815), lv - vec2(0.175, 0.815)) * 9.0)
                    + exp(-dot(lv - vec2(0.825, 0.815), lv - vec2(0.825, 0.815)) * 9.0);

      vec3 sum = rimGreen * wGreen + rimYellow * wYellow + rimAmber * wAmber + rimRed * wRed + rimBlue * wBlue;
      return clamp(sum / max(wGreen + wYellow + wAmber + wRed + wBlue, 0.001), 0.0, 1.0);
    }

    vec3 antigravityCoreColor(vec2 posPx) {
      vec2 lv = (posPx - uLogoRect.xy) / max(uLogoRect.zw, vec2(1.0));
      vec3 cBlue   = vec3(0.231, 0.525, 1.000); // #3B86FF
      vec3 cGreen  = vec3(0.259, 0.737, 0.424); // #42BC6C
      vec3 cYellow = vec3(0.973, 0.729, 0.141); // #F8BA24
      vec3 cAmber  = vec3(0.961, 0.494, 0.173); // #F57E2C
      vec3 cRed    = vec3(0.937, 0.298, 0.243); // #EF4C3E

      float wGreen  = exp(-dot(lv - vec2(0.315, 0.385), lv - vec2(0.315, 0.385)) * 18.0) * 1.40;
      float wYellow = exp(-dot(lv - vec2(0.425, 0.205), lv - vec2(0.425, 0.205)) * 22.0) * 1.40;
      float wAmber  = exp(-dot(lv - vec2(0.515, 0.145), lv - vec2(0.515, 0.145)) * 26.0) * 1.30;
      float wRed    = exp(-dot(lv - vec2(0.620, 0.240), lv - vec2(0.620, 0.240)) * 18.0) * 1.40;
      float wBlue   = 0.55 + exp(-dot(lv - vec2(0.500, 0.505), lv - vec2(0.500, 0.505)) * 10.0)
                    + exp(-dot(lv - vec2(0.175, 0.815), lv - vec2(0.175, 0.815)) * 9.0)
                    + exp(-dot(lv - vec2(0.825, 0.815), lv - vec2(0.825, 0.815)) * 9.0);

      return clamp((cGreen * wGreen + cYellow * wYellow + cAmber * wAmber + cRed * wRed + cBlue * wBlue) / max(wGreen + wYellow + wAmber + wRed + wBlue, 0.001), 0.0, 1.0);
    }

    vec3 evalRimColor(float tNorm, vec2 posPx) {
      vec3 wordCol = googleRimPalette(tNorm);
      if (uMorphT <= 0.001) return wordCol;
      vec3 logoCol = uUseGoogleLogoField > 0.5 ? antigravityRimColor(posPx) : googleRimPalette(clamp((posPx.x - uLogoRect.x) / max(uLogoRect.z, 1.0), 0.0, 1.0));
      return mix(wordCol, logoCol, smoothstep(0.15, 0.85, uMorphT));
    }

    vec3 evalCoreTint(float tNorm, vec2 posPx) {
      vec3 wordCol = googleCorePalette(tNorm);
      if (uMorphT <= 0.001) return wordCol;
      vec3 logoCol = uUseGoogleLogoField > 0.5 ? antigravityCoreColor(posPx) : googleCorePalette(clamp((posPx.x - uLogoRect.x) / max(uLogoRect.z, 1.0), 0.0, 1.0));
      return mix(wordCol, logoCol, smoothstep(0.15, 0.85, uMorphT));
    }

    void main() {
      float capLen = length(vCapUv);
      float d = uIsCap > 0.5 ? capLen : abs(vUv.y);
      if (d >= 1.0) discard;

      float invR = 1.0 / max(vRadius, 2.0);
      // Smooth continuous spatial gradient across the wordmark: Red -> Gold -> Emerald -> Sapphire
      float tNorm = clamp(vColorU * 0.72 + (vScreenUv.x - 0.18) * 0.44, 0.0, 1.0);
      vec3 rimCol  = evalRimColor(tNorm, vPosPx);
      vec3 coreTint = evalCoreTint(tNorm, vPosPx);

      // ── Pass 0: Soft self-colored ambient light spill into the frosted glass environment ──
      if (uPass == 0) {
        float soft = exp(-d * d * 3.6) * (1.0 - smoothstep(0.72, 1.0, d));
        vec3 darkHint = vec3(0.008, 0.012, 0.022);
        vec3 col = uThemeDark > 0.5
          ? mix(darkHint, rimCol * 0.82, 0.62)
          : mix(vec3(0.72, 0.76, 0.84), coreTint * 0.85, 0.48);
        float a = soft * (uThemeDark > 0.5 ? 0.18 : 0.12) * uOpacity;
        gl_FragColor = vec4(col * a, a);
        return;
      }

      // ── Pass 1: Whisper-subtle clean layered contact shadow where ribbons cross ──
      if (uPass == 1) {
        float joinFade = uShadowFade > 0.5
          ? smoothstep(vRadius * 1.80, vRadius * 3.80, vUv.x)
          : 1.0;
        float coreFalloff = pow(1.0 - d, 1.95);
        float a = coreFalloff * joinFade * (uThemeDark > 0.5 ? 0.22 : 0.13) * uOpacity;
        vec3 shadowCol = vec3(0.004, 0.006, 0.012);
        gl_FragColor = vec4(shadowCol * a, a);
        return;
      }

      // ── Pass 2: BORDERLESS SELF-COLORED FROSTED-GLASS CALLIGRAPHIC RIBBON ──
      // Harmonized with the borderless Antigravity icon: smooth translucent Google 4-color
      // satin glass body with soft self-colored edge luminescence (ZERO stark white outline!)
      float edgeAA = 1.0 - smoothstep(1.0 - invR * 1.65, 1.0, d);

      // Gentle soft self-colored edge luminescence (no white sticker border)
      float distFromEdgePx = (1.0 - d) * vRadius;
      float softEdge = 1.0 - smoothstep(0.60, 2.20, distFromEdgePx);

      // Understated silky studio light sweep gliding across completed wordmark before morphing
      float glintDiag = vScreenUv.x * 1.06 - vScreenUv.y * 0.16;
      float glintBand = uGlintPos > -0.45
        ? exp(-pow((glintDiag - uGlintPos) * 5.6, 2.0))
        : 0.0;

      // Smooth, flat, serene translucent frosted-crystal glass body
      vec3 satinBodyDark  = mix(rimCol * 0.90, coreTint * 1.08, 0.22);
      vec3 satinBodyLight = mix(coreTint * 0.92, rimCol * 0.85, 0.42);
      vec3 glassBody = uThemeDark > 0.5 ? satinBodyDark : satinBodyLight;

      // Soft self-colored edge tint (matches local Google hue harmoniously, zero white outline)
      vec3 selfEdgeColor = mix(glassBody, rimCol * 1.10, 0.52);

      vec3 color = mix(glassBody, selfEdgeColor, softEdge * 0.55);
      // Whisper-subtle silky light breath
      color += mix(rimCol, vec3(1.0), 0.45) * glintBand * 0.20 * uSpecular;

      // Harmonious frosted-glass translucency (~0.84 dark / ~0.88 light) so backdrop breathes through gently
      float baseAlpha = uThemeDark > 0.5 ? 0.84 : 0.88;
      float alpha = baseAlpha * edgeAA * uOpacity;

      gl_FragColor = vec4(color * alpha, alpha);
    }
  `;

  /**
   * Split a polyline stroke into smooth sequential Depth Chunks so that:
   *  - Sharp cusps/hairpins split cleanly with rounded glass caps
   *  - Self-crossing loops (h, e, l, l, o, b, d) split at their top apex so the downstroke
   *    casts a real 3D contact shadow onto the upstroke underneath!
   */
  function splitIntoDepthChunks(points) {
    if (!points || points.length < 2) return [];
    // Compute exact continuous tangents across the unbroken stroke BEFORE splitting so
    // smooth apex joins share bit-for-bit identical cross-section edges (zero crack, zero double-blend seam!)
    const fullN = points.length;
    const preTx = new Float32Array(fullN);
    const preTy = new Float32Array(fullN);
    for (let i = 0; i < fullN; i++) {
      const a = points[Math.max(0, i - 1)];
      const b = points[Math.min(fullN - 1, i + 1)];
      const dx = b.x - a.x, dy = b.y - a.y;
      const m = Math.hypot(dx, dy) || 1;
      preTx[i] = dx / m;
      preTy[i] = dy / m;
    }

    const chunks = [];
    let startIdx = 0;
    let accumAngle = 0;
    let accumLen = 0;
    let prevSmoothSplit = false;
    let prevCuspSplit = false;

    for (let i = 1; i < fullN - 1; i++) {
      const p0 = points[i - 1];
      const p1 = points[i];
      const p2 = points[i + 1];

      const dx1 = p1.x - p0.x, dy1 = p1.y - p0.y;
      const dx2 = p2.x - p1.x, dy2 = p2.y - p1.y;
      const l1 = Math.hypot(dx1, dy1);
      const l2 = Math.hypot(dx2, dy2);
      if (l1 < 1e-4 || l2 < 1e-4) continue;

      const dot = Math.max(-1, Math.min(1, (dx1 * dx2 + dy1 * dy2) / (l1 * l2)));
      const ang = Math.acos(dot);
      accumAngle += ang;
      accumLen += l1;

      const isCusp = dot < 0.42;
      const isLoopApex = accumAngle >= 2.55 && accumLen > (p1.r || 10) * 3.8;

      if (isCusp || isLoopApex) {
        // Exact zero-overlap handoff at vertex `i` (eliminates transverse double-blend seam rings!)
        const sub = points.slice(startIdx, i + 1);
        if (sub.length >= 2) {
          chunks.push({
            points: sub,
            smoothJoinStart: prevSmoothSplit,
            smoothJoinEnd: !isCusp,
            // Avoid double-capping at an internal hairpin cusp (eliminates bright pinpoint cusp glints!)
            suppressStartCap: prevSmoothSplit || prevCuspSplit,
            suppressEndCap: !isCusp,
            startTan: prevSmoothSplit ? [preTx[startIdx], preTy[startIdx]] : null,
            endTan: !isCusp ? [preTx[i], preTy[i]] : null,
          });
        }
        startIdx = i;
        accumAngle = 0;
        accumLen = 0;
        prevSmoothSplit = !isCusp;
        prevCuspSplit = isCusp;
      }
    }

    const tail = points.slice(startIdx);
    if (tail.length >= 2) {
      chunks.push({
        points: tail,
        smoothJoinStart: prevSmoothSplit,
        smoothJoinEnd: false,
        suppressStartCap: prevSmoothSplit || prevCuspSplit,
        suppressEndCap: false,
        startTan: prevSmoothSplit ? [preTx[startIdx], preTy[startIdx]] : null,
        endTan: null,
      });
    }

    return chunks;
  }

  function computePolylineLength(pts) {
    let l = 0;
    for (let i = 1; i < pts.length; i++) {
      l += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
    }
    return l;
  }

  /**
   * Precompute curvature-weighted cumulative pen-time along a calligraphic stroke so
   * the pen naturally slows slightly around tight loops/apexes (h, l, b, d, o, e)
   * and glides briskly through sweeping connectors.
   */
  function buildCurvatureTimeTable(points) {
    const n = points ? points.length : 0;
    if (n < 2) return null;
    const cumTime = new Float32Array(n);
    let total = 0;
    for (let i = 1; i < n; i++) {
      const p0 = points[i - 1];
      const p1 = points[i];
      const seg = Math.hypot(p1.x - p0.x, p1.y - p0.y);
      let turnWeight = 0;
      if (i < n - 1 && seg > 1e-4) {
        const p2 = points[i + 1];
        const dx1 = p1.x - p0.x, dy1 = p1.y - p0.y;
        const dx2 = p2.x - p1.x, dy2 = p2.y - p1.y;
        const l2 = Math.hypot(dx2, dy2);
        if (l2 > 1e-4) {
          const dot = Math.max(-1, Math.min(1, (dx1 * dx2 + dy1 * dy2) / (seg * l2)));
          turnWeight = Math.min(1.4, Math.acos(dot) * 1.15);
        }
      }
      total += seg * (1.0 + turnWeight);
      cumTime[i] = total;
    }
    points._curvatureCumTime = cumTime;
    points._curvatureTotalTime = total > 1e-5 ? total : 1;
    return cumTime;
  }

  function sliceStrokePoints(points, progress) {
    if (!points || points.length < 2 || progress <= 0.0005) return [];
    if (progress >= 0.9995) return points;

    const cumTime = points._curvatureCumTime || buildCurvatureTimeTable(points);
    const totalTime = points._curvatureTotalTime || 1;
    const targetTime = totalTime * progress;

    const out = [points[0]];
    let drawnLen = 0;

    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1];
      const b = points[i];
      const seg = Math.hypot(b.x - a.x, b.y - a.y);
      if (cumTime[i] >= targetTime) {
        const span = cumTime[i] - cumTime[i - 1];
        const f = span > 1e-5 ? Math.max(0, Math.min(1, (targetTime - cumTime[i - 1]) / span)) : 0;
        drawnLen += seg * f;
        out.push({
          x: a.x + (b.x - a.x) * f,
          y: a.y + (b.y - a.y) * f,
          tx: a.tx + (b.tx - a.tx) * f,
          ty: a.ty + (b.ty - a.ty) * f,
          nx: a.nx + (b.nx - a.nx) * f,
          ny: a.ny + (b.ny - a.ny) * f,
          r: a.r + (b.r - a.r) * f,
          u: a.u + (b.u - a.u) * f,
          colorU: a.colorU != null && b.colorU != null ? a.colorU + (b.colorU - a.colorU) * f : undefined,
          len: drawnLen,
        });
        break;
      }
      drawnLen += seg;
      out.push(b);
    }

    // Subtle dynamic leading-tip nib taper while actively writing (recovers smoothly as progress -> 1.0)
    const tipFadeOut = progress < 0.94 ? 1.0 : Math.max(0, (1.0 - progress) / 0.06);
    if (tipFadeOut > 0.01 && out.length >= 3 && drawnLen > 12) {
      const taperLen = Math.min(drawnLen * 0.22, Math.max(18, (out[out.length - 1].r || 10) * 3.2));
      let backDist = 0;
      for (let i = out.length - 1; i >= 1; i--) {
        const uTip = Math.max(0, Math.min(1, backDist / taperLen));
        if (uTip >= 1.0) break;
        const smooth = uTip * uTip * (3 - 2 * uTip);
        const scale = 1.0 - (1.0 - smooth) * 0.24 * tipFadeOut;
        const p = out[i];
        out[i] = {
          x: p.x,
          y: p.y,
          tx: p.tx,
          ty: p.ty,
          nx: p.nx,
          ny: p.ny,
          r: p.r * scale,
          u: p.u,
          colorU: p.colorU,
          len: p.len,
        };
        backDist += Math.hypot(out[i].x - out[i - 1].x, out[i].y - out[i - 1].y);
      }
    }

    return out;
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // WebGL1 Liquid Glass Tube Renderer (with Canvas 2D fallback)
  // ─────────────────────────────────────────────────────────────────────────────
  class LiquidGlassRenderer {
    constructor(canvas) {
      this.canvas = canvas;
      this.dpr = Math.min(window.devicePixelRatio || 1, 2.5);
      this.width = 1;
      this.height = 1;
      this.themeDark = true;
      this.specularIntensity = 1.0;

      this.gl = null;
      this.ctx2d = null;
      this.mode = 'none';
      this._initContext();
    }

    _initContext() {
      const glOpts = {
        alpha: true,
        antialias: true,
        premultipliedAlpha: true,
        preserveDrawingBuffer: true,
        powerPreference: 'high-performance',
      };
      const gl = this.canvas.getContext('webgl', glOpts) || this.canvas.getContext('experimental-webgl', glOpts);

      if (gl && this._initWebGL(gl)) {
        this.gl = gl;
        this.mode = 'webgl';
      } else {
        this.ctx2d = this.canvas.getContext('2d', { alpha: true });
        this.mode = '2d';
      }
    }

    _compileShader(gl, type, src) {
      const s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
        console.warn('[LiquidGlassRenderer] Shader compile error:', gl.getShaderInfoLog(s));
        gl.deleteShader(s);
        return null;
      }
      return s;
    }

    _initWebGL(gl) {
      const vs = this._compileShader(gl, gl.VERTEX_SHADER, VS_SOURCE);
      const fs = this._compileShader(gl, gl.FRAGMENT_SHADER, FS_SOURCE);
      if (!vs || !fs) return false;

      const prog = gl.createProgram();
      gl.attachShader(prog, vs);
      gl.attachShader(prog, fs);
      gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
        console.warn('[LiquidGlassRenderer] Program link error:', gl.getProgramInfoLog(prog));
        return false;
      }

      this.program = prog;
      this.vbo = gl.createBuffer();
      this.attribs = {
        aPos: gl.getAttribLocation(prog, 'aPos'),
        aNormal: gl.getAttribLocation(prog, 'aNormal'),
        aUv: gl.getAttribLocation(prog, 'aUv'),
        aCapUv: gl.getAttribLocation(prog, 'aCapUv'),
        aRadius: gl.getAttribLocation(prog, 'aRadius'),
        aColorU: gl.getAttribLocation(prog, 'aColorU'),
      };
      this.uniforms = {
        uResolution: gl.getUniformLocation(prog, 'uResolution'),
        uTime: gl.getUniformLocation(prog, 'uTime'),
        uOpacity: gl.getUniformLocation(prog, 'uOpacity'),
        uPass: gl.getUniformLocation(prog, 'uPass'),
        uIsCap: gl.getUniformLocation(prog, 'uIsCap'),
        uShadowFade: gl.getUniformLocation(prog, 'uShadowFade'),
        uThemeDark: gl.getUniformLocation(prog, 'uThemeDark'),
        uMorphT: gl.getUniformLocation(prog, 'uMorphT'),
        uLogoRect: gl.getUniformLocation(prog, 'uLogoRect'),
        uSpecular: gl.getUniformLocation(prog, 'uSpecular'),
        uGlintPos: gl.getUniformLocation(prog, 'uGlintPos'),
        uPalRim0: gl.getUniformLocation(prog, 'uPalRim0'),
        uPalRim1: gl.getUniformLocation(prog, 'uPalRim1'),
        uPalRim2: gl.getUniformLocation(prog, 'uPalRim2'),
        uPalRim3: gl.getUniformLocation(prog, 'uPalRim3'),
        uPalCore0: gl.getUniformLocation(prog, 'uPalCore0'),
        uPalCore1: gl.getUniformLocation(prog, 'uPalCore1'),
        uPalCore2: gl.getUniformLocation(prog, 'uPalCore2'),
        uPalCore3: gl.getUniformLocation(prog, 'uPalCore3'),
        uUseGoogleLogoField: gl.getUniformLocation(prog, 'uUseGoogleLogoField'),
      };

      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.disable(gl.DEPTH_TEST);
      return true;
    }

    resize(cssWidth, cssHeight) {
      this.dpr = Math.min(window.devicePixelRatio || 1, 2.5);
      this.width = Math.max(1, Math.round(cssWidth));
      this.height = Math.max(1, Math.round(cssHeight));
      this.canvas.width = Math.round(this.width * this.dpr);
      this.canvas.height = Math.round(this.height * this.dpr);
      if (this.gl) {
        this.gl.viewport(0, 0, this.canvas.width, this.canvas.height);
      }
    }

    setTheme(isDark) {
      this.themeDark = Boolean(isDark);
      if (this.paletteName && global.AntigravityPresets && global.AntigravityPresets.getPalette) {
        this.palette = global.AntigravityPresets.getPalette(this.paletteName, this.themeDark);
      }
    }

    setSpecularIntensity(val) {
      this.specularIntensity = typeof val === 'number' ? Math.max(0, Math.min(2, val)) : 1.0;
    }

    setPalette(name) {
      this.paletteName = String(name || 'google').toLowerCase();
      if (global.AntigravityPresets && global.AntigravityPresets.getPalette) {
        this.palette = global.AntigravityPresets.getPalette(this.paletteName, this.themeDark);
      }
    }

    clear() {
      if (this.mode === 'webgl') {
        const gl = this.gl;
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);
      } else if (this.ctx2d) {
        this.ctx2d.setTransform(1, 0, 0, 1, 0, 0);
        this.ctx2d.clearRect(0, 0, this.canvas.width, this.canvas.height);
      }
    }

    renderRibbons(ribbons, options) {
      const opts = options || {};
      const time = opts.time || 0;
      const globalOpacity = opts.opacity != null ? opts.opacity : 1.0;
      const morphT = opts.morphT || 0;
      const logoRect = opts.logoRect || { x: this.width * 0.35, y: this.height * 0.3, w: 200, h: 200 };
      const glintPos = opts.glintPos != null ? opts.glintPos : -1.0;

      this.clear();
      if (!ribbons || ribbons.length === 0 || globalOpacity <= 0.002) return;

      if (this.mode === 'webgl') {
        this._renderWebGL(ribbons, time, globalOpacity, morphT, logoRect, glintPos);
      } else {
        this._renderCanvas2D(ribbons, time, globalOpacity);
      }
    }

    _renderWebGL(ribbons, time, globalOpacity, morphT, logoRect, glintPos) {
      const gl = this.gl;
      gl.useProgram(this.program);
      gl.uniform2f(this.uniforms.uResolution, this.width, this.height);
      gl.uniform1f(this.uniforms.uTime, time);
      gl.uniform1f(this.uniforms.uThemeDark, this.themeDark ? 1.0 : 0.0);
      gl.uniform1f(this.uniforms.uMorphT, morphT);
      gl.uniform4f(this.uniforms.uLogoRect, logoRect.x, logoRect.y, logoRect.w, logoRect.h);
      gl.uniform1f(this.uniforms.uSpecular, this.specularIntensity);
      gl.uniform1f(this.uniforms.uGlintPos, glintPos);

      const pal = this.palette || (global.AntigravityPresets ? global.AntigravityPresets.getPalette('google') : null);
      const rim = pal ? pal.rimRgb : [
        [1.000, 0.580, 0.522],
        [1.000, 0.890, 0.510],
        [0.486, 0.910, 0.643],
        [0.518, 0.761, 1.000],
      ];
      const core = pal ? pal.coreRgb : [
        [0.918, 0.263, 0.208],
        [0.984, 0.737, 0.020],
        [0.204, 0.659, 0.325],
        [0.259, 0.522, 0.957],
      ];
      gl.uniform3f(this.uniforms.uPalRim0, rim[0][0], rim[0][1], rim[0][2]);
      gl.uniform3f(this.uniforms.uPalRim1, rim[1][0], rim[1][1], rim[1][2]);
      gl.uniform3f(this.uniforms.uPalRim2, rim[2][0], rim[2][1], rim[2][2]);
      gl.uniform3f(this.uniforms.uPalRim3, rim[3][0], rim[3][1], rim[3][2]);
      gl.uniform3f(this.uniforms.uPalCore0, core[0][0], core[0][1], core[0][2]);
      gl.uniform3f(this.uniforms.uPalCore1, core[1][0], core[1][1], core[1][2]);
      gl.uniform3f(this.uniforms.uPalCore2, core[2][0], core[2][1], core[2][2]);
      gl.uniform3f(this.uniforms.uPalCore3, core[3][0], core[3][1], core[3][2]);
      gl.uniform1f(this.uniforms.uUseGoogleLogoField, (!pal || pal.id === 'google') ? 1.0 : 0.0);

      const allChunks = [];
      for (let r = 0; r < ribbons.length; r++) {
        const rib = ribbons[r];
        if (!rib.points || rib.points.length < 2) continue;
        const opacity = (rib.opacity != null ? rib.opacity : 1.0) * globalOpacity;
        if (opacity <= 0.002) continue;
        const radiusScale = rib.radiusScale != null ? rib.radiusScale : 1.0;
        // During late morph when strokes converge cleanly onto the smooth arch centerline,
        // keep the chunk continuous so the arch swells smoothly without internal shadow splits.
        const chunks = rib.noSplit
          ? [{
              points: rib.points,
              smoothJoinStart: false,
              smoothJoinEnd: false,
              suppressStartCap: false,
              suppressEndCap: false,
              startTan: null,
              endTan: null,
            }]
          : splitIntoDepthChunks(rib.points);
        for (let c = 0; c < chunks.length; c++) {
          allChunks.push({
            points: chunks[c].points,
            smoothJoinStart: chunks[c].smoothJoinStart,
            smoothJoinEnd: chunks[c].smoothJoinEnd,
            suppressStartCap: chunks[c].suppressStartCap,
            suppressEndCap: chunks[c].suppressEndCap,
            startTan: chunks[c].startTan,
            endTan: chunks[c].endTan,
            opacity,
            radiusScale,
            colorOffset: rib.colorOffset || 0,
            colorSpan: rib.colorSpan != null ? rib.colorSpan : 1.0,
          });
        }
      }

      // Pass 0: Wide soft floating colored caustic + ambient drop shadow under all ribbons
      for (let i = 0; i < allChunks.length; i++) {
        this._drawChunkPass(allChunks[i], 0, 1.95, 2, 12, false);
      }

      // Sequential per-chunk: Pass 1 (3D Contact AO shadow) -> Pass 2 (3D Fresnel Liquid Glass tube)
      for (let i = 0; i < allChunks.length; i++) {
        const ch = allChunks[i];
        this._drawChunkPass(ch, 1, 1.24, 1.5, 3.0, ch.smoothJoinStart);
        this._drawChunkPass(ch, 2, 1.0, 0, 0, false);
      }
    }

    _drawChunkPass(chunk, passId, widthMult, offX, offY, fadeShadowStart) {
      const gl = this.gl;
      const pts = chunk.points;
      const n = pts.length;
      if (n < 2) return;

      gl.uniform1i(this.uniforms.uPass, passId);
      gl.uniform1f(this.uniforms.uOpacity, chunk.opacity);
      gl.uniform1f(this.uniforms.uShadowFade, fadeShadowStart ? 1.0 : 0.0);

      // Precompute smooth tangents & cumulative arc-length for accurate multi-step curvature window
      const txArr = new Float32Array(n);
      const tyArr = new Float32Array(n);
      const segLens = new Float32Array(n);
      const cumLen = new Float32Array(n);
      for (let i = 0; i < n; i++) {
        const p = pts[i];
        if (i > 0) {
          segLens[i] = Math.hypot(p.x - pts[i - 1].x, p.y - pts[i - 1].y);
          cumLen[i] = cumLen[i - 1] + segLens[i];
        }
        let tx, ty;
        if (i === 0 && chunk.startTan) {
          tx = chunk.startTan[0];
          ty = chunk.startTan[1];
        } else if (i === n - 1 && chunk.endTan) {
          tx = chunk.endTan[0];
          ty = chunk.endTan[1];
        } else if (i === 0) {
          tx = pts[1].x - p.x;
          ty = pts[1].y - p.y;
        } else if (i === n - 1) {
          tx = p.x - pts[n - 2].x;
          ty = p.y - pts[n - 2].y;
        } else {
          tx = pts[i + 1].x - pts[i - 1].x;
          ty = pts[i + 1].y - pts[i - 1].y;
        }
        const m = Math.hypot(tx, ty) || 1;
        txArr[i] = tx / m;
        tyArr[i] = ty / m;
      }

      // Compute curvature-safe left & right rail positions across a wider arc window (prevents dense-curve folding!)
      const lxArr = new Float32Array(n);
      const lyArr = new Float32Array(n);
      const rxArr = new Float32Array(n);
      const ryArr = new Float32Array(n);
      const rArr = new Float32Array(n);
      const curvWin = Math.max(2, Math.min(8, Math.round(n * 0.035)));

      for (let i = 0; i < n; i++) {
        const p = pts[i];
        const tx = txArr[i];
        const ty = tyArr[i];
        const nx = -ty;
        const ny = tx;

        const r = Math.max(1.5, (p.r || 10) * chunk.radiusScale * widthMult);
        rArr[i] = r;
        let rLeft = r;
        let rRight = r;

        if (i > 0 && i < n - 1) {
          const i0 = Math.max(0, i - curvWin);
          const i1 = Math.min(n - 1, i + curvWin);
          const cross = txArr[i0] * tyArr[i1] - tyArr[i0] * txArr[i1];
          const dot = Math.max(-1, Math.min(1, txArr[i0] * txArr[i1] + tyArr[i0] * tyArr[i1]));
          const turnAng = Math.acos(dot);
          const arcSpan = cumLen[i1] - cumLen[i0];
          if (turnAng > 0.015 && arcSpan > 0.5) {
            const curvR = arcSpan / turnAng;
            const maxSafe = Math.max(r * 0.12, curvR * 0.56);
            if (cross > 0) rRight = Math.min(rRight, maxSafe);
            else rLeft = Math.min(rLeft, maxSafe);
          }
        }

        const cx = p.x + offX;
        const cy = p.y + offY;
        lxArr[i] = cx - nx * rLeft;
        lyArr[i] = cy - ny * rLeft;
        rxArr[i] = cx + nx * rRight;
        ryArr[i] = cy + ny * rRight;

        // Hard geometric non-inversion safeguard: inner rail may NEVER step backward past previous rail!
        if (i > 0) {
          const dLx = lxArr[i] - lxArr[i - 1];
          const dLy = lyArr[i] - lyArr[i - 1];
          if (dLx * tx + dLy * ty < 0) {
            lxArr[i] = lxArr[i - 1];
            lyArr[i] = lyArr[i - 1];
          }
          const dRx = rxArr[i] - rxArr[i - 1];
          const dRy = ryArr[i] - ryArr[i - 1];
          if (dRx * tx + dRy * ty < 0) {
            rxArr[i] = rxArr[i - 1];
            ryArr[i] = ryArr[i - 1];
          }
        }
      }

      const stride = 10;
      const neededVerts = n * 2 + 4;
      if (!this._verts || this._verts.length < neededVerts * stride) {
        this._verts = new Float32Array(Math.max(neededVerts * stride * 2, 16384));
      }
      const v = this._verts;
      let ptr = 0;

      for (let i = 0; i < n; i++) {
        const p = pts[i];
        const nx = -tyArr[i];
        const ny = txArr[i];
        const r = rArr[i];
        const arcDist = cumLen[i];
        const colorU = p.colorU != null ? p.colorU : (chunk.colorOffset + (p.u || 0) * chunk.colorSpan);

        v[ptr++] = lxArr[i];
        v[ptr++] = lyArr[i];
        v[ptr++] = nx;
        v[ptr++] = ny;
        v[ptr++] = arcDist;
        v[ptr++] = -1.0;
        v[ptr++] = 0.0;
        v[ptr++] = 0.0;
        v[ptr++] = r;
        v[ptr++] = colorU;

        v[ptr++] = rxArr[i];
        v[ptr++] = ryArr[i];
        v[ptr++] = nx;
        v[ptr++] = ny;
        v[ptr++] = arcDist;
        v[ptr++] = 1.0;
        v[ptr++] = 0.0;
        v[ptr++] = 0.0;
        v[ptr++] = r;
        v[ptr++] = colorU;
      }

      gl.uniform1f(this.uniforms.uIsCap, 0.0);
      this._uploadAndDraw(v.subarray(0, ptr), gl.TRIANGLE_STRIP, n * 2);

      // Draw hemispherical rounded caps on open ends only (never double-capped at smooth joins or internal cusps!)
      if (!chunk.suppressStartCap) {
        const p0 = pts[0];
        const r0 = rArr[0];
        const col0 = p0.colorU != null ? p0.colorU : (chunk.colorOffset + (p0.u || 0) * chunk.colorSpan);
        this._drawHalfCap(p0.x + offX, p0.y + offY, -txArr[0], -tyArr[0], r0, 0, col0);
      }
      if (!chunk.suppressEndCap) {
        const pN = pts[n - 1];
        const rN = rArr[n - 1];
        const colN = pN.colorU != null ? pN.colorU : (chunk.colorOffset + (pN.u || 0) * chunk.colorSpan);
        this._drawHalfCap(pN.x + offX, pN.y + offY, txArr[n - 1], tyArr[n - 1], rN, cumLen[n - 1], colN);
      }
    }

    _drawHalfCap(cx, cy, dirX, dirY, r, arcDist, colorU) {
      const gl = this.gl;
      const segs = 12;
      const stride = 10;
      const count = segs + 2;
      if (!this._capVerts || this._capVerts.length < count * stride) {
        this._capVerts = new Float32Array(count * stride);
      }
      const v = this._capVerts;
      let ptr = 0;

      v[ptr++] = cx;
      v[ptr++] = cy;
      v[ptr++] = dirX;
      v[ptr++] = dirY;
      v[ptr++] = arcDist;
      v[ptr++] = 0.0;
      v[ptr++] = 0.0;
      v[ptr++] = 0.0;
      v[ptr++] = r;
      v[ptr++] = colorU;

      const baseAng = Math.atan2(dirY, dirX);
      for (let i = 0; i <= segs; i++) {
        const ang = baseAng - Math.PI * 0.5 + (Math.PI * i) / segs;
        const ux = Math.cos(ang);
        const uy = Math.sin(ang);
        v[ptr++] = cx + ux * r;
        v[ptr++] = cy + uy * r;
        v[ptr++] = ux;
        v[ptr++] = uy;
        v[ptr++] = arcDist;
        v[ptr++] = 1.0;
        v[ptr++] = ux;
        v[ptr++] = uy;
        v[ptr++] = r;
        v[ptr++] = colorU;
      }

      gl.uniform1f(this.uniforms.uIsCap, 1.0);
      this._uploadAndDraw(v.subarray(0, ptr), gl.TRIANGLE_FAN, count);
    }

    _uploadAndDraw(floatView, drawMode, vertexCount) {
      const gl = this.gl;
      const strideBytes = 10 * 4;
      gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo);
      gl.bufferData(gl.ARRAY_BUFFER, floatView, gl.STREAM_DRAW);

      const a = this.attribs;
      gl.enableVertexAttribArray(a.aPos);
      gl.vertexAttribPointer(a.aPos, 2, gl.FLOAT, false, strideBytes, 0);

      gl.enableVertexAttribArray(a.aNormal);
      gl.vertexAttribPointer(a.aNormal, 2, gl.FLOAT, false, strideBytes, 8);

      gl.enableVertexAttribArray(a.aUv);
      gl.vertexAttribPointer(a.aUv, 2, gl.FLOAT, false, strideBytes, 16);

      gl.enableVertexAttribArray(a.aCapUv);
      gl.vertexAttribPointer(a.aCapUv, 2, gl.FLOAT, false, strideBytes, 24);

      gl.enableVertexAttribArray(a.aRadius);
      gl.vertexAttribPointer(a.aRadius, 1, gl.FLOAT, false, strideBytes, 32);

      gl.enableVertexAttribArray(a.aColorU);
      gl.vertexAttribPointer(a.aColorU, 1, gl.FLOAT, false, strideBytes, 36);

      gl.drawArrays(drawMode, 0, vertexCount);
    }

    _renderCanvas2D(ribbons, time, globalOpacity) {
      const ctx = this.ctx2d;
      ctx.save();
      ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      const grad = ctx.createLinearGradient(this.width * 0.14, 0, this.width * 0.86, 0);
      grad.addColorStop(0.0, '#4285F4');
      grad.addColorStop(0.33, '#EA4335');
      grad.addColorStop(0.66, '#FBBC05');
      grad.addColorStop(1.0, '#34A853');

      for (const rib of ribbons) {
        if (!rib.points || rib.points.length < 2) continue;
        const opacity = (rib.opacity != null ? rib.opacity : 1.0) * globalOpacity;
        if (opacity <= 0.002) continue;
        const chunks = splitIntoDepthChunks(rib.points);
        const rBase = (rib.points[0].r || 10) * (rib.radiusScale || 1.0);

        for (const ch of chunks) {
          const buildPath = () => {
            ctx.beginPath();
            ctx.moveTo(ch.points[0].x, ch.points[0].y);
            for (let i = 1; i < ch.points.length; i++) {
              ctx.lineTo(ch.points[i].x, ch.points[i].y);
            }
          };

          ctx.save();
          ctx.globalAlpha = 0.42 * opacity;
          ctx.strokeStyle = 'rgba(8, 12, 24, 0.85)';
          ctx.lineWidth = rBase * 2.3;
          ctx.shadowColor = 'rgba(0, 0, 0, 0.5)';
          ctx.shadowBlur = 10;
          ctx.shadowOffsetY = 4;
          buildPath();
          ctx.stroke();
          ctx.restore();

          ctx.save();
          ctx.globalAlpha = 0.92 * opacity;
          ctx.strokeStyle = grad;
          ctx.lineWidth = rBase * 2.0;
          buildPath();
          ctx.stroke();

          ctx.globalAlpha = 0.52 * opacity;
          ctx.strokeStyle = this.themeDark ? '#0e131e' : '#263042';
          ctx.lineWidth = rBase * 1.18;
          buildPath();
          ctx.stroke();

          ctx.globalAlpha = 0.65 * opacity;
          ctx.strokeStyle = 'rgba(255,255,255,0.85)';
          ctx.lineWidth = Math.max(1.5, rBase * 0.24);
          ctx.translate(-rBase * 0.32, -rBase * 0.36);
          buildPath();
          ctx.stroke();
          ctx.restore();
        }
      }
      ctx.restore();
    }
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // 3D Liquid Glass Antigravity Official Emblem Renderer (exact logo-spec.json fillPath)
  // ─────────────────────────────────────────────────────────────────────────────
  class LiquidGlassEmblemRenderer {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d', { alpha: true });
      this.dpr = Math.min(window.devicePixelRatio || 1, 2.5);
      this.width = 1;
      this.height = 1;
      this.themeDark = true;
      this.specularIntensity = 1.0;

      // Offscreen color-field texture for official / palette Antigravity gradient
      this.paletteName = 'google';
      this.palette = global.AntigravityPresets ? global.AntigravityPresets.getPalette('google') : null;
      this._colorCanvas = document.createElement('canvas');
      this._colorCanvas.width = 256;
      this._colorCanvas.height = 256;
      this._buildOfficialColorField();
    }

    setPalette(name) {
      const next = String(name || 'google').toLowerCase();
      if (next === this.paletteName && this.palette) return;
      this.paletteName = next;
      if (global.AntigravityPresets && global.AntigravityPresets.getPalette) {
        this.palette = global.AntigravityPresets.getPalette(next);
      }
      this._buildOfficialColorField();
    }

    _buildOfficialColorField() {
      const c = this._colorCanvas;
      const ctx = c.getContext('2d');
      const S = c.width;
      ctx.clearRect(0, 0, S, S);

      const pal = this.palette || (global.AntigravityPresets ? global.AntigravityPresets.getPalette('google') : null);
      ctx.fillStyle = pal ? pal.emblemBase : '#3B86FF';
      ctx.fillRect(0, 0, S, S);

      const anchors = pal
        ? pal.emblemAnchors.map((a) => ({
            x: a.x,
            y: a.y,
            r: a.r,
            color: `rgba(${a.rgba[0]}, ${a.rgba[1]}, ${a.rgba[2]}, ${a.rgba[3]})`,
          }))
        : [
            { x: 0.315, y: 0.385, r: 0.36, color: 'rgba(66, 188, 108, 0.98)' },
            { x: 0.425, y: 0.205, r: 0.28, color: 'rgba(248, 186, 36, 0.98)' },
            { x: 0.515, y: 0.145, r: 0.24, color: 'rgba(245, 126, 44, 0.96)' },
            { x: 0.620, y: 0.240, r: 0.32, color: 'rgba(239, 76, 62, 0.98)' },
            { x: 0.500, y: 0.505, r: 0.30, color: 'rgba(59, 134, 255, 0.96)' },
            { x: 0.175, y: 0.815, r: 0.34, color: 'rgba(92, 162, 255, 0.95)' },
            { x: 0.825, y: 0.815, r: 0.34, color: 'rgba(62, 138, 255, 0.96)' },
          ];

      for (const a of anchors) {
        const gx = a.x * S, gy = a.y * S, gr = a.r * S;
        const grad = ctx.createRadialGradient(gx, gy, gr * 0.05, gx, gy, gr);
        grad.addColorStop(0.0, a.color);
        grad.addColorStop(0.55, a.color.replace(/[\d.]+\)$/, '0.45)'));
        grad.addColorStop(1.0, a.color.replace(/[\d.]+\)$/, '0.0)'));
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, S, S);
      }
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
      if (global.AntigravityPresets && global.AntigravityPresets.getPalette) {
        this.palette = global.AntigravityPresets.getPalette(this.paletteName || 'google', this.themeDark);
      }
      this._buildOfficialColorField();
    }

    setSpecularIntensity(val) {
      this.specularIntensity = typeof val === 'number' ? Math.max(0, Math.min(2, val)) : 1.0;
    }

    setPalette(name) {
      this.paletteName = String(name || 'google').toLowerCase();
      if (global.AntigravityPresets && global.AntigravityPresets.getPalette) {
        this.palette = global.AntigravityPresets.getPalette(this.paletteName, this.themeDark);
      }
      this._buildOfficialColorField();
    }

    clear() {
      this.ctx.setTransform(1, 0, 0, 1, 0, 0);
      this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    }

    /**
     * Render the exact Antigravity official mark (`fillPath` from core/logo-spec.json)
     * in ultra-minimalist thin laser-cut crystal glass (zero extra rings/shapes).
     */
    renderEmblem(fillPathStr, logoRect, options) {
      const opts = options || {};
      const alpha = opts.alpha != null ? opts.alpha : 1.0;
      const scalePulse = opts.scale != null ? opts.scale : 1.0;
      const sheenPos = opts.sheenPos != null ? opts.sheenPos : null;
      const spillBoost = opts.spillBoost != null ? opts.spillBoost : 1.0;

      this.clear();
      if (!fillPathStr || alpha <= 0.002) return;

      const ctx = this.ctx;
      const cx = logoRect.x + logoRect.w * 0.5;
      const cy = logoRect.y + logoRect.h * 0.5;
      const path2d = new Path2D(fillPathStr);
      const s = (logoRect.w / 100) * scalePulse;

      ctx.save();
      ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      ctx.globalAlpha = Math.max(0, Math.min(1, alpha));

      // Move into 0..100 logo viewBox space centered at (cx, cy)
      ctx.translate(cx - 50 * s, cy - 50 * s);
      ctx.scale(s, s);

      // ── Layer 0: Soft, Feathered Multi-Color Atmospheric Light Spill into Frosted Glass ──
      // Gently diffuses local Google 4-color light into the surrounding frosted surface so the
      // borderless icon feels natively embedded in the frosted glass environment (NOT pasted on top!)
      const spillAlpha = alpha * (this.themeDark ? 0.20 : 0.13) * Math.min(1.35, spillBoost);
      const spillRadiusScale = 1.0 + Math.max(0, spillBoost - 1.0) * 0.55;
      const palZones = this.palette && this.palette.glowZones
        ? this.palette.glowZones
        : [
            { x: 30, y: 38, r: 44, rgb: [66, 188, 108] },
            { x: 48, y: 18, r: 42, rgb: [248, 174, 48] },
            { x: 66, y: 28, r: 42, rgb: [239, 82, 68] },
            { x: 50, y: 68, r: 54, rgb: [62, 138, 255] },
          ];
      const glowZones = palZones.map((z) => ({
        x: z.x,
        y: z.y,
        r: z.r * spillRadiusScale,
        col: `rgba(${z.rgb[0]}, ${z.rgb[1]}, ${z.rgb[2]}, 1)`,
      }));
      ctx.save();
      ctx.globalCompositeOperation = this.themeDark ? 'screen' : 'source-over';
      for (const gz of glowZones) {
        const g = ctx.createRadialGradient(gz.x, gz.y, 2, gz.x, gz.y, gz.r);
        g.addColorStop(0.0, gz.col.replace('1)', `${(spillAlpha * 0.95).toFixed(4)})`));
        g.addColorStop(0.45, gz.col.replace('1)', `${(spillAlpha * 0.38).toFixed(4)})`));
        g.addColorStop(1.0, gz.col.replace('1)', '0)'));
        ctx.fillStyle = g;
        ctx.fillRect(gz.x - gz.r, gz.y - gz.r, gz.r * 2, gz.r * 2);
      }
      ctx.restore();

      // Clip interior cleanly to exact borderless official fillPath (ZERO white border!)
      ctx.save();
      ctx.clip(path2d);

      // ── Layer 1: Pure Borderless Translucent Google 4-Color Frosted Glass Body (~0.88-0.92) ──
      // Frosted backdrop breathes gently through the glass so it merges effortlessly with the environment
      ctx.save();
      ctx.globalAlpha = alpha * (this.themeDark ? 0.88 : 0.92);
      ctx.drawImage(this._colorCanvas, 0, 0, 100, 100);
      // Whisper-soft atmospheric integration veil (no stark white rim, no sticker flatness)
      ctx.globalCompositeOperation = 'screen';
      const atmGrad = ctx.createLinearGradient(18, 10, 82, 90);
      atmGrad.addColorStop(0.0, 'rgba(255, 252, 246, 0.10)');
      atmGrad.addColorStop(0.5, 'rgba(255, 255, 255, 0.03)');
      atmGrad.addColorStop(1.0, 'rgba(190, 220, 255, 0.06)');
      ctx.globalAlpha = alpha * (this.themeDark ? 0.70 : 0.45);
      ctx.fillStyle = atmGrad;
      ctx.fillRect(0, 0, 100, 100);
      ctx.restore();

      // ── Layer 2: Deterministic Silky Internal Light Breath Sweep (triggered on logo-hold) ──
      if (sheenPos != null && sheenPos > -0.6 && sheenPos < 1.6) {
        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        const sx0 = sheenPos * 100 - 24;
        const sx1 = sheenPos * 100 + 24;
        const sheenGrad = ctx.createLinearGradient(sx0, 0, sx1, 100);
        sheenGrad.addColorStop(0.0, 'rgba(255,255,255,0)');
        sheenGrad.addColorStop(0.5, `rgba(255,255,255,${0.18 * this.specularIntensity})`);
        sheenGrad.addColorStop(1.0, 'rgba(255,255,255,0)');
        ctx.globalAlpha = alpha;
        ctx.fillStyle = sheenGrad;
        ctx.fillRect(0, 0, 100, 100);
        ctx.restore();
      }

      ctx.restore(); // End clip(path2d) — ZERO white outer border stroke!

      ctx.restore();
    }
  }

  global.LiquidGlassRenderer = LiquidGlassRenderer;
  global.LiquidGlassEmblemRenderer = LiquidGlassEmblemRenderer;
  global.LiquidGlassUtils = {
    sliceStrokePoints,
    splitIntoDepthChunks,
    buildCurvatureTimeTable,
  };
})(window);

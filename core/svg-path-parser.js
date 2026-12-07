/**
 * Antigravity Hello — Zero-dependency SVG Path Parser & Arc-Length Resampler
 * Converts any SVG path `d` string (M/L/H/V/C/S/Q/T/A/Z, upper & lower)
 * into clean subpaths of cubic Beziers and uniformly resampled polylines.
 */
(function (global) {
  'use strict';

  const CMD_REGEX = /([a-zA-Z])|([-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?)/g;

  function tokenize(d) {
    const tokens = [];
    let m;
    CMD_REGEX.lastIndex = 0;
    while ((m = CMD_REGEX.exec(d)) !== null) {
      if (m[1]) tokens.push({ type: 'cmd', value: m[1] });
      else tokens.push({ type: 'num', value: parseFloat(m[2]) });
    }
    return tokens;
  }

  /**
   * Convert SVG elliptical arc to one or more cubic Bezier segments.
   * Implements W3C SVG 1.1 F.6.5 & F.6.6 endpoint-to-center parameterization.
   */
  function arcToCubics(x1, y1, rx, ry, phiDeg, largeArcFlag, sweepFlag, x2, y2) {
    if (Math.hypot(x2 - x1, y2 - y1) < 1e-7) return [];
    rx = Math.abs(rx);
    ry = Math.abs(ry);
    if (rx < 1e-7 || ry < 1e-7) {
      return [[x1, y1, x1 + (x2 - x1) / 3, y1 + (y2 - y1) / 3, x1 + 2 * (x2 - x1) / 3, y1 + 2 * (y2 - y1) / 3, x2, y2]];
    }

    const phi = (phiDeg * Math.PI) / 180;
    const cosPhi = Math.cos(phi);
    const sinPhi = Math.sin(phi);

    const dx2 = (x1 - x2) / 2;
    const dy2 = (y1 - y2) / 2;
    const x1p = cosPhi * dx2 + sinPhi * dy2;
    const y1p = -sinPhi * dx2 + cosPhi * dy2;

    let rxSq = rx * rx;
    let rySq = ry * ry;
    const x1pSq = x1p * x1p;
    const y1pSq = y1p * y1p;

    const lambda = x1pSq / rxSq + y1pSq / rySq;
    if (lambda > 1) {
      const scale = Math.sqrt(lambda);
      rx *= scale;
      ry *= scale;
      rxSq = rx * rx;
      rySq = ry * ry;
    }

    const sign = largeArcFlag === sweepFlag ? -1 : 1;
    const num = Math.max(0, rxSq * rySq - rxSq * y1pSq - rySq * x1pSq);
    const den = rxSq * y1pSq + rySq * x1pSq;
    const coef = sign * Math.sqrt(den > 1e-12 ? num / den : 0);

    const cxp = (coef * rx * y1p) / ry;
    const cyp = (-coef * ry * x1p) / rx;

    const cx = cosPhi * cxp - sinPhi * cyp + (x1 + x2) / 2;
    const cy = sinPhi * cxp + cosPhi * cyp + (y1 + y2) / 2;

    function vecAngle(ux, uy, vx, vy) {
      const dot = ux * vx + uy * vy;
      const len = Math.hypot(ux, uy) * Math.hypot(vx, vy);
      let ang = Math.acos(Math.max(-1, Math.min(1, len > 0 ? dot / len : 1)));
      if (ux * vy - uy * vx < 0) ang = -ang;
      return ang;
    }

    const ux = (x1p - cxp) / rx;
    const uy = (y1p - cyp) / ry;
    const vx = (-x1p - cxp) / rx;
    const vy = (-y1p - cyp) / ry;

    const theta1 = vecAngle(1, 0, ux, uy);
    let dTheta = vecAngle(ux, uy, vx, vy);
    if (!sweepFlag && dTheta > 0) dTheta -= 2 * Math.PI;
    if (sweepFlag && dTheta < 0) dTheta += 2 * Math.PI;

    const segs = Math.max(1, Math.ceil(Math.abs(dTheta) / (Math.PI / 2)));
    const delta = dTheta / segs;
    const alpha = (4 / 3) * Math.tan(delta / 4);

    const cubics = [];
    for (let i = 0; i < segs; i++) {
      const t1 = theta1 + i * delta;
      const t2 = t1 + delta;
      const cos1 = Math.cos(t1), sin1 = Math.sin(t1);
      const cos2 = Math.cos(t2), sin2 = Math.sin(t2);

      const p1x = cos1, p1y = sin1;
      const c1x = cos1 - alpha * sin1, c1y = sin1 + alpha * cos1;
      const c2x = cos2 + alpha * sin2, c2y = sin2 - alpha * cos2;
      const p2x = cos2, p2y = sin2;

      const mapPt = (px, py) => [
        cx + cosPhi * rx * px - sinPhi * ry * py,
        cy + sinPhi * rx * px + cosPhi * ry * py,
      ];

      const P1 = mapPt(p1x, p1y);
      const C1 = mapPt(c1x, c1y);
      const C2 = mapPt(c2x, c2y);
      const P2 = mapPt(p2x, p2y);
      cubics.push([P1[0], P1[1], C1[0], C1[1], C2[0], C2[1], P2[0], P2[1]]);
    }
    return cubics;
  }

  /**
   * Parse SVG path `d` into subpaths:
   * Each subpath = { closed: boolean, cubics: Array<[x0,y0,cx1,cy1,cx2,cy2,x1,y1]> }
   */
  function parsePathToSubpaths(d) {
    if (!d || typeof d !== 'string') return [];
    const tokens = tokenize(d);
    const subpaths = [];
    let current = null;

    let idx = 0;
    let cmd = null;
    let x = 0, y = 0;
    let startX = 0, startY = 0;
    let lastCx = 0, lastCy = 0;
    let lastCmd = '';

    const hasNum = () => idx < tokens.length && tokens[idx].type === 'num';
    const nextNum = () => (idx < tokens.length && tokens[idx].type === 'num' ? tokens[idx++].value : 0);

    function ensureSubpath() {
      if (!current) {
        current = { closed: false, cubics: [] };
        subpaths.push(current);
      }
    }

    function pushLine(x0, y0, x1, y1) {
      if (Math.hypot(x1 - x0, y1 - y0) < 1e-6) return;
      ensureSubpath();
      current.cubics.push([
        x0, y0,
        x0 + (x1 - x0) / 3, y0 + (y1 - y0) / 3,
        x0 + (2 * (x1 - x0)) / 3, y0 + (2 * (y1 - y0)) / 3,
        x1, y1,
      ]);
    }

    while (idx < tokens.length) {
      if (tokens[idx].type === 'cmd') {
        cmd = tokens[idx++].value;
      } else if (!cmd) {
        idx++;
        continue;
      }

      const rel = cmd === cmd.toLowerCase();
      const C = cmd.toUpperCase();

      if (C === 'M') {
        let first = true;
        while (hasNum()) {
          const nx = nextNum() + (rel ? x : 0);
          const ny = nextNum() + (rel ? y : 0);
          if (first) {
            current = { closed: false, cubics: [] };
            subpaths.push(current);
            x = startX = nx;
            y = startY = ny;
            first = false;
          } else {
            pushLine(x, y, nx, ny);
            x = nx;
            y = ny;
          }
          lastCx = x;
          lastCy = y;
          lastCmd = first ? 'M' : 'L';
        }
        cmd = rel ? 'l' : 'L';
      } else if (C === 'L') {
        while (hasNum()) {
          const nx = nextNum() + (rel ? x : 0);
          const ny = nextNum() + (rel ? y : 0);
          pushLine(x, y, nx, ny);
          x = nx;
          y = ny;
          lastCx = x;
          lastCy = y;
          lastCmd = 'L';
        }
      } else if (C === 'H') {
        while (hasNum()) {
          const nx = nextNum() + (rel ? x : 0);
          pushLine(x, y, nx, y);
          x = nx;
          lastCx = x;
          lastCy = y;
          lastCmd = 'H';
        }
      } else if (C === 'V') {
        while (hasNum()) {
          const ny = nextNum() + (rel ? y : 0);
          pushLine(x, y, x, ny);
          y = ny;
          lastCx = x;
          lastCy = y;
          lastCmd = 'V';
        }
      } else if (C === 'C') {
        while (hasNum()) {
          const c1x = nextNum() + (rel ? x : 0);
          const c1y = nextNum() + (rel ? y : 0);
          const c2x = nextNum() + (rel ? x : 0);
          const c2y = nextNum() + (rel ? y : 0);
          const nx = nextNum() + (rel ? x : 0);
          const ny = nextNum() + (rel ? y : 0);
          ensureSubpath();
          current.cubics.push([x, y, c1x, c1y, c2x, c2y, nx, ny]);
          lastCx = c2x;
          lastCy = c2y;
          x = nx;
          y = ny;
          lastCmd = 'C';
        }
      } else if (C === 'S') {
        while (hasNum()) {
          const c1x = lastCmd === 'C' || lastCmd === 'S' ? 2 * x - lastCx : x;
          const c1y = lastCmd === 'C' || lastCmd === 'S' ? 2 * y - lastCy : y;
          const c2x = nextNum() + (rel ? x : 0);
          const c2y = nextNum() + (rel ? y : 0);
          const nx = nextNum() + (rel ? x : 0);
          const ny = nextNum() + (rel ? y : 0);
          ensureSubpath();
          current.cubics.push([x, y, c1x, c1y, c2x, c2y, nx, ny]);
          lastCx = c2x;
          lastCy = c2y;
          x = nx;
          y = ny;
          lastCmd = 'S';
        }
      } else if (C === 'Q') {
        while (hasNum()) {
          const qx = nextNum() + (rel ? x : 0);
          const qy = nextNum() + (rel ? y : 0);
          const nx = nextNum() + (rel ? x : 0);
          const ny = nextNum() + (rel ? y : 0);
          const c1x = x + (2 / 3) * (qx - x);
          const c1y = y + (2 / 3) * (qy - y);
          const c2x = nx + (2 / 3) * (qx - nx);
          const c2y = ny + (2 / 3) * (qy - ny);
          ensureSubpath();
          current.cubics.push([x, y, c1x, c1y, c2x, c2y, nx, ny]);
          lastCx = qx;
          lastCy = qy;
          x = nx;
          y = ny;
          lastCmd = 'Q';
        }
      } else if (C === 'T') {
        while (hasNum()) {
          const qx = lastCmd === 'Q' || lastCmd === 'T' ? 2 * x - lastCx : x;
          const qy = lastCmd === 'Q' || lastCmd === 'T' ? 2 * y - lastCy : y;
          const nx = nextNum() + (rel ? x : 0);
          const ny = nextNum() + (rel ? y : 0);
          const c1x = x + (2 / 3) * (qx - x);
          const c1y = y + (2 / 3) * (qy - y);
          const c2x = nx + (2 / 3) * (qx - nx);
          const c2y = ny + (2 / 3) * (qy - ny);
          ensureSubpath();
          current.cubics.push([x, y, c1x, c1y, c2x, c2y, nx, ny]);
          lastCx = qx;
          lastCy = qy;
          x = nx;
          y = ny;
          lastCmd = 'T';
        }
      } else if (C === 'A') {
        while (hasNum()) {
          const rx = nextNum();
          const ry = nextNum();
          const rot = nextNum();
          const largeArc = nextNum();
          const sweep = nextNum();
          const nx = nextNum() + (rel ? x : 0);
          const ny = nextNum() + (rel ? y : 0);
          ensureSubpath();
          const segs = arcToCubics(x, y, rx, ry, rot, largeArc ? 1 : 0, sweep ? 1 : 0, nx, ny);
          for (let i = 0; i < segs.length; i++) current.cubics.push(segs[i]);
          x = nx;
          y = ny;
          lastCx = x;
          lastCy = y;
          lastCmd = 'A';
        }
      } else if (C === 'Z') {
        if (current) {
          pushLine(x, y, startX, startY);
          current.closed = true;
        }
        x = startX;
        y = startY;
        lastCx = x;
        lastCy = y;
        lastCmd = 'Z';
        cmd = null;
      } else {
        cmd = null;
      }
    }

    return subpaths.filter((sp) => sp.cubics.length > 0);
  }

  function evalCubic(c, t) {
    const mt = 1 - t;
    const mt2 = mt * mt;
    const t2 = t * t;
    const x = mt2 * mt * c[0] + 3 * mt2 * t * c[2] + 3 * mt * t2 * c[4] + t2 * t * c[6];
    const y = mt2 * mt * c[1] + 3 * mt2 * t * c[3] + 3 * mt * t2 * c[5] + t2 * t * c[7];
    const dx = 3 * mt2 * (c[2] - c[0]) + 6 * mt * t * (c[4] - c[2]) + 3 * t2 * (c[6] - c[4]);
    const dy = 3 * mt2 * (c[3] - c[1]) + 6 * mt * t * (c[5] - c[3]) + 3 * t2 * (c[7] - c[5]);
    return { x, y, dx, dy };
  }

  /**
   * Sample a list of cubic segments densely, then resample to `numPoints`
   * uniformly spaced by arc-length.
   */
  function sampleCubicsUniform(cubics, numPoints, closed) {
    if (!cubics || cubics.length === 0) return [];
    const dense = [];
    const stepsPerCubic = 24;
    let totalLen = 0;

    for (let i = 0; i < cubics.length; i++) {
      const c = cubics[i];
      const startStep = i === 0 ? 0 : 1;
      for (let s = startStep; s <= stepsPerCubic; s++) {
        const t = s / stepsPerCubic;
        const pt = evalCubic(c, t);
        if (dense.length > 0) {
          const prev = dense[dense.length - 1];
          totalLen += Math.hypot(pt.x - prev.x, pt.y - prev.y);
        }
        dense.push({ x: pt.x, y: pt.y, len: totalLen });
      }
    }

    if (totalLen < 1e-6 || dense.length < 2) {
      const p = dense[0] || { x: 0, y: 0 };
      return Array.from({ length: numPoints }, (_, i) => ({
        x: p.x,
        y: p.y,
        tx: 1,
        ty: 0,
        nx: 0,
        ny: 1,
        u: numPoints > 1 ? i / (numPoints - 1) : 0,
        len: 0,
      }));
    }

    const out = [];
    let dIdx = 0;
    for (let i = 0; i < numPoints; i++) {
      const u = numPoints > 1 ? i / (numPoints - 1) : 0;
      const targetLen = u * totalLen;
      while (dIdx < dense.length - 2 && dense[dIdx + 1].len < targetLen) {
        dIdx++;
      }
      const a = dense[dIdx];
      const b = dense[dIdx + 1];
      const seg = b.len - a.len;
      const f = seg > 1e-7 ? Math.max(0, Math.min(1, (targetLen - a.len) / seg)) : 0;
      out.push({
        x: a.x + (b.x - a.x) * f,
        y: a.y + (b.y - a.y) * f,
        u,
        len: targetLen,
      });
    }

    // Compute smooth unit tangents and normals
    const n = out.length;
    for (let i = 0; i < n; i++) {
      const prev = i > 0 ? out[i - 1] : closed ? out[n - 2] : out[0];
      const next = i < n - 1 ? out[i + 1] : closed ? out[1] : out[n - 1];
      let tx = next.x - prev.x;
      let ty = next.y - prev.y;
      const mag = Math.hypot(tx, ty) || 1;
      tx /= mag;
      ty /= mag;
      out[i].tx = tx;
      out[i].ty = ty;
      out[i].nx = -ty;
      out[i].ny = tx;
    }

    out.totalLength = totalLen;
    return out;
  }

  /**
   * Resample an existing polyline (array of {x, y, ...}) uniformly by arc-length.
   */
  function resamplePolyline(points, numPoints, closed) {
    if (!points || points.length === 0) return [];
    if (points.length === 1) {
      const p = points[0];
      return Array.from({ length: numPoints }, (_, i) => ({
        x: p.x,
        y: p.y,
        r: p.r != null ? p.r : 1,
        u: numPoints > 1 ? i / (numPoints - 1) : 0,
        tx: 1,
        ty: 0,
        nx: 0,
        ny: 1,
      }));
    }

    const cum = [0];
    let total = 0;
    for (let i = 1; i < points.length; i++) {
      total += Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y);
      cum.push(total);
    }

    const out = [];
    let j = 0;
    for (let i = 0; i < numPoints; i++) {
      const u = numPoints > 1 ? i / (numPoints - 1) : 0;
      const target = u * total;
      while (j < points.length - 2 && cum[j + 1] < target) j++;
      const a = points[j];
      const b = points[j + 1];
      const seg = cum[j + 1] - cum[j];
      const f = seg > 1e-7 ? Math.max(0, Math.min(1, (target - cum[j]) / seg)) : 0;
      out.push({
        x: a.x + (b.x - a.x) * f,
        y: a.y + (b.y - a.y) * f,
        r: (a.r != null ? a.r : 1) + ((b.r != null ? b.r : 1) - (a.r != null ? a.r : 1)) * f,
        u,
        len: target,
        colorU: a.colorU != null && b.colorU != null ? a.colorU + (b.colorU - a.colorU) * f : undefined,
      });
    }

    const n = out.length;
    for (let i = 0; i < n; i++) {
      const prev = i > 0 ? out[i - 1] : closed ? out[n - 2] : out[0];
      const next = i < n - 1 ? out[i + 1] : closed ? out[1] : out[n - 1];
      let tx = next.x - prev.x;
      let ty = next.y - prev.y;
      const mag = Math.hypot(tx, ty) || 1;
      tx /= mag;
      ty /= mag;
      out[i].tx = tx;
      out[i].ty = ty;
      out[i].nx = -ty;
      out[i].ny = tx;
    }

    out.totalLength = total;
    return out;
  }

  function computeBounds(pointLists) {
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const pts of pointLists) {
      for (const p of pts) {
        if (p.x < minX) minX = p.x;
        if (p.y < minY) minY = p.y;
        if (p.x > maxX) maxX = p.x;
        if (p.y > maxY) maxY = p.y;
      }
    }
    if (!isFinite(minX)) return { minX: 0, minY: 0, maxX: 1, maxY: 1, width: 1, height: 1, cx: 0.5, cy: 0.5 };
    return {
      minX,
      minY,
      maxX,
      maxY,
      width: maxX - minX,
      height: maxY - minY,
      cx: (minX + maxX) / 2,
      cy: (minY + maxY) / 2,
    };
  }

  global.SVGPathParser = {
    parsePathToSubpaths,
    sampleCubicsUniform,
    resamplePolyline,
    computeBounds,
    evalCubic,
  };
})(window);

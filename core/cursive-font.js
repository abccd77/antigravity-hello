/**
 * Antigravity Hello — v3 Apple Keynote Sculptural Cursive Calligraphy Engine
 *
 * Modeled directly on Apple's Liquid Glass "hello" wordmark:
 *   - Equal architectural cap height on all ascenders (h, l, l, b, d = -1.62)
 *   - Confident, plump, serene near-uniform architectural stroke weight (~0.93x..1.05x)
 *   - Generous open loops & plump rounded bowls with clean non-colliding spacing on "abccd"
 *   - Editorial Apple framing (~55% viewport width) with calm architectural negative space
 *   - Full ASCII support (a-z, A-Z, 0-9, punctuation) with zero external dependencies
 */
(function (global) {
  'use strict';

  /**
   * Unified Apple architectural cursive metrics:
   *   baseline  =  0.00
   *   x-height  = -0.96
   *   ascender  = -1.62  (ALL ascenders h, l, l, b, d share exact equal cap height!)
   *   descender = +0.72
   */
  const GLYPHS = {
    // ── Exact Apple "hello" geometry (pixel-matched to reference proportions) ──
    h: {
      advance: 1.12,
      connectIn: true,
      connectOut: true,
      entry: [0.0, -0.26],
      exit: [1.12, -0.26],
      strokes: [
        {
          // Crisp diagonal left entry tick -> poised equal-height open loop -> clean stem -> wide open arch
          d: 'M -0.22 -0.14 C 0.08 -0.28 0.46 -0.84 0.58 -1.36 C 0.64 -1.60 0.44 -1.66 0.30 -1.50 ' +
             'C 0.16 -1.32 0.10 -0.64 0.08 0.00 ' +
             'C 0.14 -0.44 0.36 -0.94 0.64 -0.96 C 0.88 -0.98 0.88 -0.52 0.82 -0.18 ' +
             'C 0.78 0.02 0.94 0.06 1.12 -0.26',
        },
      ],
    },
    e: {
      advance: 0.84,
      connectIn: true,
      connectOut: true,
      entry: [0.0, -0.26],
      exit: [0.84, -0.26],
      strokes: [
        {
          // Plump open Apple "e" with smooth rounded baseline (zero bottom kink)
          d: 'M 0.00 -0.26 C 0.28 -0.40 0.58 -0.58 0.62 -0.80 C 0.64 -0.98 0.44 -1.02 0.28 -0.90 ' +
             'C 0.08 -0.74 0.02 -0.32 0.18 -0.08 C 0.32 0.10 0.62 0.02 0.84 -0.26',
        },
      ],
    },
    l: {
      advance: 0.74,
      connectIn: true,
      connectOut: true,
      entry: [0.0, -0.26],
      exit: [0.74, -0.26],
      strokes: [
        {
          // Equal-height (-1.62) open teardrop loop with calm generous interior space
          d: 'M 0.00 -0.26 C 0.24 -0.56 0.56 -1.10 0.62 -1.44 C 0.66 -1.64 0.44 -1.66 0.30 -1.50 ' +
             'C 0.16 -1.30 0.06 -0.66 0.14 -0.18 C 0.18 0.06 0.48 0.06 0.74 -0.26',
        },
      ],
    },
    o: {
      advance: 0.94,
      connectIn: true,
      connectOut: true,
      highExit: true,
      entry: [0.0, -0.26],
      exit: [0.94, -0.76],
      strokes: [
        {
          // Clean plump oval closing smoothly into Apple's crisp horizontal wavy exit ribbon
          d: 'M 0.00 -0.26 C 0.12 -0.62 0.32 -0.96 0.56 -0.96 C 0.74 -0.96 0.82 -0.74 0.76 -0.44 ' +
             'C 0.70 -0.08 0.44 0.08 0.22 -0.02 C 0.02 -0.12 0.02 -0.48 0.16 -0.76 ' +
             'C 0.28 -0.98 0.58 -0.98 0.72 -0.82 C 0.80 -0.74 0.86 -0.74 0.94 -0.76',
          wordEndTail: ' C 1.06 -0.78 1.14 -0.68 1.26 -0.84',
        },
      ],
    },

    // ── Clean, breathable, non-colliding "abccd" (zero knotted overlaps!) ──
    a: {
      advance: 1.06,
      connectIn: true,
      connectOut: true,
      entry: [0.0, -0.26],
      exit: [1.06, -0.26],
      strokes: [
        {
          // Clean single-pass open oval bowl closing smoothly at top-right -> crisp right stem
          d: 'M 0.70 -0.78 C 0.58 -0.98 0.30 -1.00 0.14 -0.76 C -0.02 -0.50 0.02 -0.10 0.24 0.00 ' +
             'C 0.46 0.10 0.68 -0.22 0.76 -0.80 C 0.72 -0.48 0.70 -0.16 0.76 -0.02 ' +
             'C 0.80 0.08 0.94 -0.04 1.06 -0.26',
        },
      ],
    },
    b: {
      advance: 1.12,
      connectIn: true,
      connectOut: true,
      highExit: true,
      entry: [0.0, -0.26],
      exit: [1.12, -0.58],
      strokes: [
        {
          // Equal-height (-1.62) open loop -> open round bottom belly -> calm clean horizontal bridge (ZERO knot!)
          d: 'M 0.00 -0.26 C 0.24 -0.56 0.56 -1.10 0.62 -1.44 C 0.66 -1.64 0.44 -1.66 0.30 -1.50 ' +
             'C 0.16 -1.30 0.06 -0.66 0.14 -0.18 C 0.18 0.08 0.54 0.08 0.72 -0.18 ' +
             'C 0.86 -0.38 0.84 -0.66 0.76 -0.64 C 0.88 -0.62 1.00 -0.60 1.12 -0.58',
        },
      ],
    },
    c: {
      advance: 0.92,
      connectIn: true,
      connectOut: true,
      entry: [0.0, -0.26],
      exit: [0.92, -0.26],
      strokes: [
        {
          // Clean open calligraphic crescent with generous negative space & crisp open mouth
          d: 'M 0.68 -0.82 C 0.54 -1.00 0.26 -1.00 0.12 -0.76 C -0.04 -0.50 0.02 -0.10 0.26 0.00 ' +
             'C 0.48 0.10 0.74 -0.04 0.92 -0.26',
        },
      ],
    },
    d: {
      advance: 1.12,
      connectIn: true,
      connectOut: true,
      entry: [0.0, -0.26],
      exit: [1.12, -0.26],
      strokes: [
        {
          // Plump open a-like bowl flowing cleanly into matching equal-height (-1.62) ascender loop -> serene exit
          d: 'M 0.70 -0.78 C 0.58 -0.98 0.30 -1.00 0.14 -0.76 C -0.02 -0.50 0.02 -0.10 0.24 0.00 ' +
             'C 0.46 0.10 0.66 -0.22 0.78 -0.76 C 0.88 -1.12 0.98 -1.44 0.96 -1.56 ' +
             'C 0.94 -1.66 0.74 -1.66 0.68 -1.48 C 0.60 -1.22 0.60 -0.54 0.68 -0.08 ' +
             'C 0.72 0.08 0.94 0.02 1.12 -0.26',
          wordEndTail: ' C 1.20 -0.36 1.28 -0.44 1.34 -0.48',
        },
      ],
    },

    // ── Remaining lowercase cursive alphabet (unified -1.62 ascender, +0.72 descender) ──
    f: {
      advance: 0.88,
      connectIn: true,
      connectOut: true,
      entry: [0.0, -0.26],
      exit: [0.88, -0.26],
      strokes: [
        {
          d: 'M 0.00 -0.26 C 0.24 -0.56 0.56 -1.12 0.62 -1.46 C 0.66 -1.64 0.46 -1.66 0.34 -1.48 ' +
             'C 0.20 -1.26 0.10 -0.14 0.02 0.42 C -0.02 0.68 0.16 0.76 0.30 0.56 ' +
             'C 0.42 0.38 0.42 0.08 0.34 -0.10 C 0.48 -0.06 0.68 -0.08 0.88 -0.26',
        },
      ],
    },
    g: {
      advance: 1.00,
      connectIn: true,
      connectOut: true,
      entry: [0.0, -0.26],
      exit: [1.00, -0.26],
      strokes: [
        {
          d: 'M 0.70 -0.78 C 0.58 -0.98 0.30 -1.00 0.14 -0.76 C -0.02 -0.50 0.02 -0.10 0.24 0.00 ' +
             'C 0.44 0.10 0.68 -0.22 0.76 -0.80 C 0.68 -0.28 0.56 0.32 0.40 0.60 ' +
             'C 0.28 0.78 0.06 0.74 0.10 0.50 C 0.16 0.24 0.56 0.00 1.00 -0.26',
        },
      ],
    },
    i: {
      advance: 0.60,
      connectIn: true,
      connectOut: true,
      entry: [0.0, -0.26],
      exit: [0.60, -0.26],
      strokes: [
        {
          d: 'M 0.00 -0.26 C 0.14 -0.48 0.28 -0.76 0.34 -0.94 C 0.26 -0.56 0.20 -0.18 0.24 -0.04 ' +
             'C 0.28 0.08 0.46 -0.04 0.60 -0.26',
        },
        {
          d: 'M 0.40 -1.28 C 0.42 -1.30 0.45 -1.28 0.44 -1.24',
          isAccent: true,
        },
      ],
    },
    j: {
      advance: 0.64,
      connectIn: true,
      connectOut: true,
      entry: [0.0, -0.26],
      exit: [0.64, -0.26],
      strokes: [
        {
          d: 'M 0.00 -0.26 C 0.14 -0.50 0.30 -0.76 0.36 -0.94 C 0.28 -0.42 0.16 0.30 0.04 0.58 ' +
             'C -0.06 0.78 -0.22 0.70 -0.16 0.46 C -0.10 0.22 0.26 0.00 0.64 -0.26',
        },
        {
          d: 'M 0.42 -1.28 C 0.44 -1.30 0.47 -1.28 0.46 -1.24',
          isAccent: true,
        },
      ],
    },
    k: {
      advance: 1.04,
      connectIn: true,
      connectOut: true,
      entry: [0.0, -0.26],
      exit: [1.04, -0.26],
      strokes: [
        {
          d: 'M 0.00 -0.26 C 0.24 -0.56 0.56 -1.10 0.62 -1.44 C 0.66 -1.64 0.44 -1.66 0.30 -1.50 ' +
             'C 0.16 -1.30 0.10 -0.66 0.06 0.00 C 0.14 -0.38 0.34 -0.92 0.58 -0.94 ' +
             'C 0.76 -0.96 0.78 -0.66 0.56 -0.50 C 0.42 -0.40 0.36 -0.42 0.48 -0.34 ' +
             'C 0.62 -0.24 0.66 -0.06 0.76 0.00 C 0.84 0.06 0.96 -0.08 1.04 -0.26',
        },
      ],
    },
    m: {
      advance: 1.54,
      connectIn: true,
      connectOut: true,
      entry: [0.0, -0.26],
      exit: [1.54, -0.26],
      strokes: [
        {
          d: 'M 0.00 -0.26 C 0.10 -0.58 0.24 -0.94 0.38 -0.94 C 0.50 -0.94 0.46 -0.50 0.36 -0.02 ' +
             'C 0.46 -0.44 0.66 -0.94 0.82 -0.94 C 0.94 -0.94 0.90 -0.48 0.80 -0.02 ' +
             'C 0.90 -0.44 1.10 -0.94 1.26 -0.94 C 1.38 -0.94 1.32 -0.46 1.26 -0.14 ' +
             'C 1.22 0.04 1.38 0.04 1.54 -0.26',
        },
      ],
    },
    n: {
      advance: 1.10,
      connectIn: true,
      connectOut: true,
      entry: [0.0, -0.26],
      exit: [1.10, -0.26],
      strokes: [
        {
          d: 'M 0.00 -0.26 C 0.10 -0.58 0.24 -0.94 0.38 -0.94 C 0.50 -0.94 0.46 -0.50 0.36 -0.02 ' +
             'C 0.46 -0.44 0.68 -0.94 0.84 -0.94 C 0.96 -0.94 0.90 -0.46 0.82 -0.14 ' +
             'C 0.78 0.04 0.94 0.04 1.10 -0.26',
        },
      ],
    },
    p: {
      advance: 1.02,
      connectIn: true,
      connectOut: true,
      entry: [0.0, -0.26],
      exit: [1.02, -0.26],
      strokes: [
        {
          d: 'M 0.00 -0.26 C 0.14 -0.52 0.28 -0.82 0.36 -0.98 C 0.24 -0.42 0.10 0.26 0.00 0.68 ' +
             'C 0.12 0.24 0.24 -0.38 0.36 -0.80 C 0.52 -0.98 0.80 -0.94 0.82 -0.62 ' +
             'C 0.84 -0.24 0.58 0.04 0.36 -0.04 C 0.26 -0.08 0.28 -0.18 0.48 -0.08 ' +
             'C 0.66 0.00 0.84 -0.06 1.02 -0.26',
        },
      ],
    },
    q: {
      advance: 1.02,
      connectIn: true,
      connectOut: true,
      entry: [0.0, -0.26],
      exit: [1.02, -0.26],
      strokes: [
        {
          d: 'M 0.70 -0.78 C 0.58 -0.98 0.30 -1.00 0.14 -0.76 C -0.02 -0.50 0.02 -0.10 0.24 0.00 ' +
             'C 0.44 0.10 0.68 -0.22 0.76 -0.80 C 0.66 -0.26 0.54 0.32 0.46 0.68 ' +
             'C 0.62 0.66 0.78 0.36 0.66 0.06 C 0.60 -0.04 0.82 -0.08 1.02 -0.26',
        },
      ],
    },
    r: {
      advance: 0.82,
      connectIn: true,
      connectOut: true,
      entry: [0.0, -0.26],
      exit: [0.82, -0.26],
      strokes: [
        {
          d: 'M 0.00 -0.26 C 0.14 -0.54 0.28 -0.88 0.36 -0.96 C 0.44 -0.88 0.58 -0.88 0.66 -0.92 ' +
             'C 0.58 -0.62 0.48 -0.24 0.52 -0.06 C 0.56 0.08 0.70 -0.06 0.82 -0.26',
        },
      ],
    },
    s: {
      advance: 0.84,
      connectIn: true,
      connectOut: true,
      entry: [0.0, -0.26],
      exit: [0.84, -0.26],
      strokes: [
        {
          d: 'M 0.00 -0.26 C 0.18 -0.50 0.38 -0.80 0.48 -0.96 C 0.60 -0.74 0.68 -0.42 0.54 -0.12 ' +
             'C 0.44 0.06 0.16 0.06 0.14 -0.10 C 0.12 -0.20 0.30 -0.18 0.46 -0.08 ' +
             'C 0.58 0.00 0.72 -0.08 0.84 -0.26',
        },
      ],
    },
    t: {
      advance: 0.76,
      connectIn: true,
      connectOut: true,
      entry: [0.0, -0.26],
      exit: [0.76, -0.26],
      strokes: [
        {
          d: 'M 0.00 -0.26 C 0.18 -0.60 0.42 -1.10 0.50 -1.42 C 0.38 -1.00 0.26 -0.42 0.30 -0.06 ' +
             'C 0.32 0.08 0.56 0.02 0.76 -0.26',
        },
        {
          d: 'M 0.18 -1.04 C 0.36 -1.08 0.56 -1.10 0.72 -1.10',
          isAccent: true,
        },
      ],
    },
    u: {
      advance: 1.04,
      connectIn: true,
      connectOut: true,
      entry: [0.0, -0.26],
      exit: [1.04, -0.26],
      strokes: [
        {
          d: 'M 0.00 -0.26 C 0.12 -0.50 0.24 -0.76 0.28 -0.94 C 0.18 -0.50 0.12 -0.10 0.28 0.00 ' +
             'C 0.44 0.10 0.70 -0.34 0.80 -0.94 C 0.72 -0.50 0.66 -0.16 0.72 -0.02 ' +
             'C 0.78 0.08 0.92 -0.06 1.04 -0.26',
        },
      ],
    },
    v: {
      advance: 0.96,
      connectIn: true,
      connectOut: true,
      highExit: true,
      entry: [0.0, -0.26],
      exit: [0.96, -0.68],
      strokes: [
        {
          d: 'M 0.00 -0.26 C 0.10 -0.58 0.24 -0.94 0.36 -0.94 C 0.42 -0.94 0.30 -0.18 0.38 0.00 ' +
             'C 0.48 0.14 0.72 -0.34 0.82 -0.88 C 0.80 -0.72 0.86 -0.66 0.96 -0.68',
        },
      ],
    },
    w: {
      advance: 1.40,
      connectIn: true,
      connectOut: true,
      highExit: true,
      entry: [0.0, -0.26],
      exit: [1.40, -0.68],
      strokes: [
        {
          d: 'M 0.00 -0.26 C 0.12 -0.52 0.24 -0.76 0.28 -0.94 C 0.18 -0.50 0.12 -0.10 0.28 0.00 ' +
             'C 0.44 0.10 0.66 -0.32 0.76 -0.92 C 0.68 -0.48 0.62 -0.10 0.76 0.00 ' +
             'C 0.92 0.10 1.16 -0.34 1.26 -0.88 C 1.24 -0.72 1.30 -0.66 1.40 -0.68',
        },
      ],
    },
    x: {
      advance: 0.94,
      connectIn: true,
      connectOut: true,
      entry: [0.0, -0.26],
      exit: [0.94, -0.26],
      strokes: [
        {
          d: 'M 0.00 -0.26 C 0.14 -0.58 0.26 -0.94 0.40 -0.94 C 0.52 -0.94 0.56 -0.20 0.68 -0.02 ' +
             'C 0.74 0.08 0.84 -0.06 0.94 -0.26',
        },
        {
          d: 'M 0.16 -0.04 C 0.36 -0.34 0.58 -0.70 0.80 -0.94',
          isAccent: true,
        },
      ],
    },
    y: {
      advance: 1.02,
      connectIn: true,
      connectOut: true,
      entry: [0.0, -0.26],
      exit: [1.02, -0.26],
      strokes: [
        {
          d: 'M 0.00 -0.26 C 0.12 -0.52 0.24 -0.78 0.28 -0.94 C 0.18 -0.50 0.12 -0.10 0.28 0.00 ' +
             'C 0.46 0.12 0.70 -0.34 0.80 -0.94 C 0.70 -0.34 0.56 0.30 0.40 0.60 ' +
             'C 0.28 0.78 0.06 0.72 0.10 0.48 C 0.16 0.24 0.58 0.00 1.02 -0.26',
        },
      ],
    },
    z: {
      advance: 0.92,
      connectIn: true,
      connectOut: true,
      entry: [0.0, -0.26],
      exit: [0.92, -0.26],
      strokes: [
        {
          d: 'M 0.00 -0.26 C 0.16 -0.60 0.34 -0.96 0.58 -0.94 C 0.70 -0.92 0.44 -0.42 0.26 -0.16 ' +
             'C 0.48 -0.22 0.64 0.04 0.50 0.46 C 0.38 0.74 0.10 0.74 0.14 0.50 ' +
             'C 0.18 0.24 0.54 0.00 0.92 -0.26',
        },
      ],
    },

    // ── Refined Punctuation & Space ──
    ',': {
      advance: 0.48,
      connectIn: false,
      connectOut: false,
      strokes: [
        {
          d: 'M 0.22 -0.06 C 0.24 0.08 0.18 0.22 0.08 0.30',
          isAccent: true,
          radiusScale: 0.78,
          taperStart: 0.92,
          taperEnd: 0.48,
        },
      ],
    },
    '.': {
      advance: 0.40,
      connectIn: false,
      connectOut: false,
      strokes: [
        { d: 'M 0.18 -0.06 C 0.22 -0.08 0.24 -0.04 0.21 0.00', isAccent: true, radiusScale: 0.85 },
      ],
    },
    '!': {
      advance: 0.54,
      connectIn: false,
      connectOut: false,
      strokes: [
        { d: 'M 0.40 -1.58 C 0.32 -1.12 0.26 -0.70 0.22 -0.36' },
        { d: 'M 0.18 -0.06 C 0.22 -0.08 0.24 -0.04 0.21 0.00', isAccent: true, radiusScale: 0.85 },
      ],
    },
    '?': {
      advance: 0.88,
      connectIn: false,
      connectOut: false,
      strokes: [
        { d: 'M 0.18 -1.28 C 0.28 -1.62 0.78 -1.64 0.78 -1.26 C 0.78 -0.94 0.38 -0.84 0.32 -0.42' },
        { d: 'M 0.28 -0.06 C 0.32 -0.08 0.34 -0.04 0.31 0.00', isAccent: true, radiusScale: 0.85 },
      ],
    },
    '-': {
      advance: 0.70,
      connectIn: false,
      connectOut: false,
      strokes: [{ d: 'M 0.12 -0.48 C 0.28 -0.50 0.44 -0.50 0.58 -0.50', isAccent: true }],
    },
    '_': {
      advance: 0.84,
      connectIn: false,
      connectOut: false,
      strokes: [{ d: 'M 0.06 0.14 C 0.30 0.14 0.54 0.14 0.78 0.14', isAccent: true }],
    },
    "'": {
      advance: 0.38,
      connectIn: false,
      connectOut: false,
      strokes: [{ d: 'M 0.22 -1.42 C 0.20 -1.26 0.15 -1.16 0.10 -1.10', isAccent: true, radiusScale: 0.82 }],
    },
    ' ': {
      advance: 0.64,
      connectIn: false,
      connectOut: false,
      strokes: [],
    },

    // ── Poised Uppercase Cursive Capitals (A-Z, unified -1.60 cap height) ──
    A: {
      advance: 1.26,
      connectIn: false,
      connectOut: true,
      exit: [1.26, -0.26],
      strokes: [
        { d: 'M 0.08 -0.02 C 0.34 -0.62 0.62 -1.30 0.82 -1.60 C 0.82 -1.06 0.84 -0.46 0.90 -0.06 C 0.94 0.08 1.12 -0.04 1.26 -0.26' },
        { d: 'M 0.28 -0.56 C 0.54 -0.62 0.82 -0.64 1.04 -0.62', isAccent: true },
      ],
    },
    B: {
      advance: 1.18,
      connectIn: false,
      connectOut: false,
      strokes: [
        { d: 'M 0.44 -1.56 C 0.32 -1.02 0.20 -0.42 0.12 0.00 C 0.24 -0.56 0.36 -1.14 0.46 -1.56 C 0.86 -1.70 1.14 -1.40 0.98 -1.08 C 0.86 -0.82 0.56 -0.76 0.40 -0.76 C 0.84 -0.78 1.10 -0.44 0.92 -0.14 C 0.76 0.10 0.34 0.08 0.14 -0.08' },
      ],
    },
    C: {
      advance: 1.08,
      connectIn: false,
      connectOut: true,
      exit: [1.08, -0.26],
      strokes: [
        { d: 'M 0.96 -1.34 C 0.92 -1.66 0.48 -1.70 0.24 -1.36 C 0.00 -0.96 -0.02 -0.30 0.28 -0.04 C 0.52 0.14 0.86 0.00 1.08 -0.26' },
      ],
    },
    D: {
      advance: 1.20,
      connectIn: false,
      connectOut: false,
      strokes: [
        { d: 'M 0.44 -1.56 C 0.32 -1.02 0.20 -0.44 0.12 -0.02 C 0.34 -0.02 0.78 0.04 0.98 -0.34 C 1.18 -0.74 1.12 -1.34 0.84 -1.54 C 0.62 -1.68 0.26 -1.58 0.16 -1.32' },
      ],
    },
    E: {
      advance: 1.06,
      connectIn: false,
      connectOut: true,
      exit: [1.06, -0.26],
      strokes: [
        { d: 'M 0.94 -1.48 C 0.78 -1.68 0.34 -1.62 0.24 -1.30 C 0.16 -1.00 0.42 -0.82 0.68 -0.80 C 0.32 -0.80 0.04 -0.52 0.12 -0.18 C 0.20 0.10 0.72 0.08 1.06 -0.26' },
      ],
    },
    F: {
      advance: 1.08,
      connectIn: false,
      connectOut: false,
      strokes: [
        { d: 'M 0.14 -1.50 C 0.46 -1.62 0.82 -1.64 1.04 -1.56' },
        { d: 'M 0.54 -1.54 C 0.42 -1.02 0.28 -0.42 0.18 0.00' },
        { d: 'M 0.22 -0.80 C 0.46 -0.82 0.70 -0.84 0.86 -0.82', isAccent: true },
      ],
    },
    G: {
      advance: 1.18,
      connectIn: false,
      connectOut: true,
      exit: [1.18, -0.26],
      strokes: [
        { d: 'M 0.96 -1.34 C 0.92 -1.66 0.48 -1.70 0.24 -1.36 C 0.00 -0.96 0.00 -0.30 0.28 -0.04 C 0.54 0.14 0.88 -0.10 0.92 -0.56 L 0.56 -0.56 C 0.86 -0.56 0.90 -0.16 1.18 -0.26' },
      ],
    },
    H: {
      advance: 1.30,
      connectIn: false,
      connectOut: true,
      exit: [1.30, -0.26],
      strokes: [
        { d: 'M 0.42 -1.58 C 0.30 -1.04 0.18 -0.44 0.10 0.00' },
        { d: 'M 1.06 -1.58 C 0.94 -1.04 0.82 -0.42 0.78 -0.06 C 0.76 0.08 1.06 -0.04 1.30 -0.26' },
        { d: 'M 0.26 -0.80 C 0.54 -0.84 0.82 -0.84 1.02 -0.80', isAccent: true },
      ],
    },
    I: {
      advance: 0.80,
      connectIn: false,
      connectOut: true,
      exit: [0.80, -0.26],
      strokes: [
        { d: 'M 0.16 -1.48 C 0.36 -1.64 0.68 -1.62 0.64 -1.40 C 0.54 -0.96 0.38 -0.40 0.28 -0.04 C 0.26 0.06 0.56 -0.04 0.80 -0.26' },
      ],
    },
    J: {
      advance: 0.90,
      connectIn: false,
      connectOut: true,
      exit: [0.90, -0.26],
      strokes: [
        { d: 'M 0.22 -1.46 C 0.44 -1.64 0.78 -1.62 0.72 -1.32 C 0.60 -0.80 0.42 0.10 0.24 0.52 C 0.12 0.76 -0.10 0.66 -0.02 0.42 C 0.08 0.16 0.52 -0.02 0.90 -0.26' },
      ],
    },
    K: {
      advance: 1.20,
      connectIn: false,
      connectOut: true,
      exit: [1.20, -0.26],
      strokes: [
        { d: 'M 0.42 -1.58 C 0.30 -1.04 0.18 -0.44 0.10 0.00' },
        { d: 'M 1.02 -1.54 C 0.76 -1.20 0.48 -0.92 0.28 -0.76 C 0.54 -0.62 0.74 -0.22 0.86 -0.04 C 0.92 0.08 1.08 -0.08 1.20 -0.26' },
      ],
    },
    L: {
      advance: 1.08,
      connectIn: false,
      connectOut: true,
      exit: [1.08, -0.26],
      strokes: [
        { d: 'M 0.54 -1.56 C 0.40 -1.04 0.24 -0.44 0.16 -0.04 C 0.12 0.06 0.44 -0.04 0.70 -0.02 C 0.86 0.00 0.98 -0.10 1.08 -0.26' },
      ],
    },
    M: {
      advance: 1.58,
      connectIn: false,
      connectOut: true,
      exit: [1.58, -0.26],
      strokes: [
        { d: 'M 0.10 0.00 C 0.22 -0.56 0.38 -1.22 0.48 -1.58 C 0.54 -1.06 0.62 -0.58 0.70 -0.28 C 0.90 -0.74 1.12 -1.22 1.30 -1.58 C 1.22 -1.00 1.16 -0.40 1.18 -0.04 C 1.20 0.08 1.42 -0.04 1.58 -0.26' },
      ],
    },
    N: {
      advance: 1.28,
      connectIn: false,
      connectOut: true,
      exit: [1.28, -0.26],
      strokes: [
        { d: 'M 0.10 0.00 C 0.22 -0.56 0.38 -1.22 0.46 -1.58 C 0.62 -1.06 0.78 -0.46 0.90 -0.02 C 1.00 -0.56 1.12 -1.12 1.22 -1.58' },
      ],
    },
    O: {
      advance: 1.20,
      connectIn: false,
      connectOut: false,
      strokes: [
        { d: 'M 0.74 -1.60 C 0.34 -1.66 0.06 -1.16 0.08 -0.60 C 0.10 -0.08 0.44 0.12 0.78 -0.06 C 1.10 -0.24 1.18 -0.92 1.02 -1.36 C 0.92 -1.60 0.62 -1.64 0.48 -1.50' },
      ],
    },
    P: {
      advance: 1.12,
      connectIn: false,
      connectOut: false,
      strokes: [
        { d: 'M 0.42 -1.56 C 0.30 -1.02 0.18 -0.42 0.10 0.00 C 0.22 -0.56 0.34 -1.14 0.44 -1.56 C 0.86 -1.70 1.14 -1.36 0.98 -1.00 C 0.86 -0.74 0.54 -0.70 0.32 -0.72' },
      ],
    },
    Q: {
      advance: 1.24,
      connectIn: false,
      connectOut: true,
      exit: [1.24, -0.26],
      strokes: [
        { d: 'M 0.74 -1.60 C 0.34 -1.66 0.06 -1.16 0.08 -0.60 C 0.10 -0.08 0.44 0.12 0.78 -0.06 C 1.10 -0.24 1.18 -0.92 1.02 -1.36 C 0.92 -1.60 0.62 -1.64 0.48 -1.50' },
        { d: 'M 0.62 -0.32 C 0.80 -0.16 1.00 0.04 1.24 -0.26', isAccent: true },
      ],
    },
    R: {
      advance: 1.20,
      connectIn: false,
      connectOut: true,
      exit: [1.20, -0.26],
      strokes: [
        { d: 'M 0.42 -1.56 C 0.30 -1.02 0.18 -0.42 0.10 0.00 C 0.22 -0.56 0.34 -1.14 0.44 -1.56 C 0.86 -1.70 1.12 -1.36 0.96 -1.02 C 0.84 -0.76 0.54 -0.72 0.36 -0.72 C 0.64 -0.66 0.78 -0.26 0.90 -0.04 C 0.96 0.08 1.10 -0.08 1.20 -0.26' },
      ],
    },
    S: {
      advance: 1.06,
      connectIn: false,
      connectOut: true,
      exit: [1.06, -0.26],
      strokes: [
        { d: 'M 0.92 -1.42 C 0.82 -1.68 0.34 -1.66 0.26 -1.32 C 0.18 -1.00 0.86 -0.82 0.82 -0.36 C 0.78 0.04 0.30 0.12 0.12 -0.14 C 0.08 -0.20 0.26 -0.22 0.44 -0.10 C 0.64 0.04 0.88 -0.04 1.06 -0.26' },
      ],
    },
    T: {
      advance: 1.10,
      connectIn: false,
      connectOut: false,
      strokes: [
        { d: 'M 0.12 -1.52 C 0.46 -1.62 0.80 -1.64 1.06 -1.56' },
        { d: 'M 0.60 -1.58 C 0.48 -1.04 0.34 -0.44 0.26 0.00' },
      ],
    },
    U: {
      advance: 1.22,
      connectIn: false,
      connectOut: true,
      exit: [1.22, -0.26],
      strokes: [
        { d: 'M 0.34 -1.56 C 0.20 -0.98 0.06 -0.26 0.30 -0.02 C 0.56 0.18 0.90 -0.42 1.06 -1.56 C 0.96 -0.98 0.88 -0.34 0.92 -0.04 C 0.94 0.08 1.10 -0.04 1.22 -0.26' },
      ],
    },
    V: {
      advance: 1.18,
      connectIn: false,
      connectOut: false,
      strokes: [
        { d: 'M 0.24 -1.56 C 0.30 -0.96 0.36 -0.36 0.46 0.00 C 0.70 -0.46 0.96 -1.06 1.12 -1.58' },
      ],
    },
    W: {
      advance: 1.56,
      connectIn: false,
      connectOut: false,
      strokes: [
        { d: 'M 0.18 -1.56 C 0.24 -0.96 0.30 -0.36 0.38 0.00 C 0.56 -0.40 0.72 -0.82 0.82 -1.12 C 0.88 -0.72 0.92 -0.32 0.98 0.00 C 1.18 -0.46 1.38 -1.06 1.50 -1.58' },
      ],
    },
    X: {
      advance: 1.14,
      connectIn: false,
      connectOut: true,
      exit: [1.14, -0.26],
      strokes: [
        { d: 'M 0.26 -1.54 C 0.48 -1.06 0.72 -0.46 0.88 -0.04 C 0.94 0.08 1.06 -0.08 1.14 -0.26' },
        { d: 'M 0.10 -0.02 C 0.40 -0.52 0.74 -1.08 1.02 -1.56', isAccent: true },
      ],
    },
    Y: {
      advance: 1.14,
      connectIn: false,
      connectOut: true,
      exit: [1.14, -0.26],
      strokes: [
        { d: 'M 0.26 -1.56 C 0.22 -1.10 0.32 -0.66 0.54 -0.64 C 0.76 -0.60 0.96 -1.10 1.06 -1.56 C 0.92 -0.92 0.72 0.10 0.54 0.56 C 0.42 0.80 0.18 0.72 0.24 0.48 C 0.30 0.22 0.72 -0.02 1.14 -0.26' },
      ],
    },
    Z: {
      advance: 1.10,
      connectIn: false,
      connectOut: true,
      exit: [1.10, -0.26],
      strokes: [
        { d: 'M 0.24 -1.52 C 0.50 -1.62 0.80 -1.62 1.00 -1.54 C 0.70 -1.04 0.38 -0.46 0.12 -0.04 C 0.42 -0.06 0.74 0.02 1.10 -0.26' },
      ],
    },

    // ── Digits (0-9) ──
    '0': {
      advance: 1.02,
      connectIn: false,
      connectOut: false,
      strokes: [{ d: 'M 0.62 -1.50 C 0.32 -1.56 0.08 -1.06 0.10 -0.52 C 0.12 -0.04 0.40 0.10 0.66 -0.06 C 0.94 -0.20 1.00 -0.86 0.86 -1.30 C 0.78 -1.50 0.54 -1.54 0.46 -1.42' }],
    },
    '1': {
      advance: 0.72,
      connectIn: false,
      connectOut: false,
      strokes: [{ d: 'M 0.24 -1.24 C 0.38 -1.36 0.50 -1.46 0.56 -1.54 C 0.46 -1.02 0.36 -0.48 0.28 0.00' }],
    },
    '2': {
      advance: 0.98,
      connectIn: false,
      connectOut: false,
      strokes: [{ d: 'M 0.20 -1.22 C 0.34 -1.58 0.86 -1.62 0.86 -1.22 C 0.86 -0.82 0.38 -0.38 0.10 -0.02 C 0.38 -0.04 0.66 -0.02 0.90 -0.06' }],
    },
    '3': {
      advance: 0.96,
      connectIn: false,
      connectOut: false,
      strokes: [{ d: 'M 0.22 -1.32 C 0.42 -1.62 0.88 -1.56 0.84 -1.18 C 0.80 -0.92 0.54 -0.82 0.40 -0.80 C 0.74 -0.78 0.94 -0.46 0.78 -0.14 C 0.64 0.10 0.28 0.08 0.12 -0.14' }],
    },
    '4': {
      advance: 1.00,
      connectIn: false,
      connectOut: false,
      strokes: [
        { d: 'M 0.66 -1.52 C 0.44 -1.10 0.20 -0.70 0.08 -0.46 L 0.90 -0.50' },
        { d: 'M 0.70 -1.52 C 0.62 -1.00 0.54 -0.48 0.48 0.00' },
      ],
    },
    '5': {
      advance: 0.98,
      connectIn: false,
      connectOut: false,
      strokes: [{ d: 'M 0.88 -1.50 L 0.34 -1.48 L 0.24 -0.86 C 0.54 -1.00 0.92 -0.76 0.82 -0.28 C 0.74 0.08 0.30 0.10 0.12 -0.14' }],
    },
    '6': {
      advance: 0.98,
      connectIn: false,
      connectOut: false,
      strokes: [{ d: 'M 0.80 -1.48 C 0.46 -1.56 0.12 -1.04 0.10 -0.44 C 0.08 0.06 0.46 0.10 0.70 -0.14 C 0.90 -0.34 0.82 -0.74 0.48 -0.76 C 0.24 -0.78 0.12 -0.56 0.12 -0.36' }],
    },
    '7': {
      advance: 0.96,
      connectIn: false,
      connectOut: false,
      strokes: [{ d: 'M 0.18 -1.46 C 0.46 -1.52 0.72 -1.54 0.92 -1.50 C 0.70 -1.02 0.44 -0.48 0.28 0.00' }],
    },
    '8': {
      advance: 0.98,
      connectIn: false,
      connectOut: false,
      strokes: [{ d: 'M 0.60 -1.52 C 0.34 -1.56 0.22 -1.28 0.34 -1.04 C 0.48 -0.78 0.86 -0.60 0.78 -0.22 C 0.72 0.08 0.26 0.10 0.16 -0.18 C 0.06 -0.46 0.44 -0.76 0.72 -1.00 C 0.92 -1.18 0.86 -1.48 0.60 -1.52' }],
    },
    '9': {
      advance: 0.98,
      connectIn: false,
      connectOut: false,
      strokes: [{ d: 'M 0.80 -1.18 C 0.76 -1.50 0.40 -1.58 0.20 -1.30 C 0.04 -1.08 0.12 -0.72 0.44 -0.70 C 0.66 -0.68 0.80 -0.92 0.82 -1.20 C 0.72 -0.76 0.54 -0.22 0.34 0.02' }],
    },
  };

  function translateCubics(cubics, dx, dy) {
    return cubics.map((c) => [
      c[0] + dx, c[1] + dy,
      c[2] + dx, c[3] + dy,
      c[4] + dx, c[5] + dy,
      c[6] + dx, c[7] + dy,
    ]);
  }

  function makeLigatureCubic(p0, t0, p1, t1) {
    const dist = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]);
    if (dist < 1e-4) return null;
    const h = Math.min(dist * 0.40, 0.22);
    return [
      p0[0], p0[1],
      p0[0] + t0[0] * h, p0[1] + t0[1] * h,
      p1[0] - t1[0] * h, p1[1] - t1[1] * h,
      p1[0], p1[1],
    ];
  }

  function smoothstep(e0, e1, x) {
    const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0 || 1)));
    return t * t * (3 - 2 * t);
  }

  /**
   * Layout any phrase (e.g. "hello, abccd" or custom user name) into serene, plump,
   * architectural Apple cursive strokes with equal cap heights & breathable non-colliding joins.
   */
  function buildPhraseStrokes(text) {
    const phrase = (text && String(text).trim()) ? String(text) : 'hello, abccd';
    const rawRibbons = [];
    const accentRibbons = [];

    let cursorX = 0;
    let currentRibbon = null;
    let prevGlyph = null;
    let prevChar = '';
    let prevExitPt = null;
    let prevExitTan = [1, 0];

    function flushRibbon() {
      if (currentRibbon && currentRibbon.cubics.length > 0) {
        rawRibbons.push(currentRibbon);
      }
      currentRibbon = null;
    }

    for (let i = 0; i < phrase.length; i++) {
      const ch = phrase[i];
      const nextCh = i + 1 < phrase.length ? phrase[i + 1] : '';
      const isWordEnd = !nextCh || nextCh === ' ' || nextCh === ',' || nextCh === '.' || nextCh === '!' || nextCh === '?';

      const glyph = GLYPHS[ch] || GLYPHS[ch.toLowerCase()] || GLYPHS[' '];

      if (!glyph.strokes || glyph.strokes.length === 0) {
        flushRibbon();
        cursorX += glyph.advance;
        prevGlyph = null;
        prevChar = ch;
        continue;
      }

      // Generous breathable kerning after high-exit letters (b -> c) and between consecutive c's!
      if (prevGlyph && prevGlyph.highExit && glyph.connectIn) {
        cursorX += 0.08;
      }
      if ((prevChar === 'c' && (ch === 'c' || ch === 'd')) || (prevChar === 'a' && ch === 'b')) {
        cursorX += 0.04;
      }
      if (ch === ',' || ch === '.') {
        cursorX += 0.02;
      }

      const mainSpec = glyph.strokes[0];
      let dStr = mainSpec.d;
      if (isWordEnd && mainSpec.wordEndTail) {
        dStr += mainSpec.wordEndTail;
      }

      const subpaths = global.SVGPathParser.parsePathToSubpaths(dStr);
      // Equal cap height across all ascenders (NO artificial scaleY jitter on double-l!)
      const mainCubics = subpaths.length > 0
        ? translateCubics(subpaths[0].cubics, cursorX, 0)
        : [];

      // Letters starting on an open upper-right crescent (a, c, d, g, q) look vastly cleaner &
      // more breathable in thick sculpted glass when given a clean crisp pen-lift entry instead
      // of dragging a thick overlapping connector wire straight across the middle of their bowl!
      const isOpenBowlStart = (ch === 'a' || ch === 'c' || ch === 'd' || ch === 'g' || ch === 'q');
      const canJoin = Boolean(
        currentRibbon &&
        prevGlyph &&
        prevGlyph.connectOut &&
        glyph.connectIn &&
        !isOpenBowlStart &&
        mainCubics.length > 0
      );

      if (canJoin) {
        const firstC = mainCubics[0];
        const startPt = [firstC[0], firstC[1]];
        const inTanRaw = [firstC[2] - firstC[0], firstC[3] - firstC[1]];
        const inMag = Math.hypot(inTanRaw[0], inTanRaw[1]) || 1;
        const inTan = [inTanRaw[0] / inMag, inTanRaw[1] / inMag];

        if (prevGlyph.highExit) {
          const lifted = mainCubics.slice();
          const c0 = lifted[0].slice();
          c0[0] = prevExitPt[0];
          c0[1] = prevExitPt[1];
          c0[2] = prevExitPt[0] + (c0[4] - prevExitPt[0]) * 0.44;
          c0[3] = prevExitPt[1] + (c0[5] - prevExitPt[1]) * 0.36;
          lifted[0] = c0;
          for (const c of lifted) currentRibbon.cubics.push(c);
        } else {
          const bridge = makeLigatureCubic(prevExitPt, prevExitTan, startPt, inTan);
          if (bridge) currentRibbon.cubics.push(bridge);
          for (const c of mainCubics) currentRibbon.cubics.push(c);
        }
      } else {
        flushRibbon();
        if (mainCubics.length > 0) {
          currentRibbon = {
            cubics: mainCubics.slice(),
            isAccent: Boolean(mainSpec.isAccent),
            radiusScale: mainSpec.radiusScale != null ? mainSpec.radiusScale : 1.0,
            taperStart: mainSpec.taperStart != null ? mainSpec.taperStart : 0.90,
            taperEnd: mainSpec.taperEnd != null ? mainSpec.taperEnd : 0.88,
          };
        }
      }

      if (currentRibbon && currentRibbon.cubics.length > 0) {
        const lastC = currentRibbon.cubics[currentRibbon.cubics.length - 1];
        prevExitPt = [lastC[6], lastC[7]];
        const outRaw = [lastC[6] - lastC[4], lastC[7] - lastC[5]];
        const outMag = Math.hypot(outRaw[0], outRaw[1]) || 1;
        prevExitTan = [outRaw[0] / outMag, outRaw[1] / outMag];
      }

      for (let s = 1; s < glyph.strokes.length; s++) {
        const sp = glyph.strokes[s];
        const sSub = global.SVGPathParser.parsePathToSubpaths(sp.d);
        if (sSub.length > 0) {
          const cList = translateCubics(sSub[0].cubics, cursorX, 0);
          accentRibbons.push({
            cubics: cList,
            isAccent: Boolean(sp.isAccent),
            radiusScale: sp.radiusScale != null ? sp.radiusScale : 0.86,
            taperStart: 0.90,
            taperEnd: 0.86,
            afterWordIndex: rawRibbons.length,
          });
        }
      }

      if (!glyph.connectOut) {
        flushRibbon();
      }

      cursorX += glyph.advance;
      if (isWordEnd && mainSpec.wordEndTail) {
        cursorX += 0.16;
      }
      prevGlyph = glyph;
      prevChar = ch;
    }

    flushRibbon();

    const orderedRibbons = [];
    for (let r = 0; r < rawRibbons.length; r++) {
      orderedRibbons.push(rawRibbons[r]);
      for (const acc of accentRibbons) {
        if (acc.afterWordIndex === r) orderedRibbons.push(acc);
      }
    }
    for (const acc of accentRibbons) {
      if (acc.afterWordIndex >= rawRibbons.length) orderedRibbons.push(acc);
    }

    // Sample all ribbons uniformly with confident, plump architectural Apple stroke weight (~0.93x..1.05x)
    const strokes = [];
    let totalArcLength = 0;

    for (let idx = 0; idx < orderedRibbons.length; idx++) {
      const rib = orderedRibbons[idx];
      const coarse = global.SVGPathParser.sampleCubicsUniform(rib.cubics, 64, false);
      const len = coarse.totalLength || 0.2;
      const numPts = Math.max(24, Math.min(480, Math.round(len * 48)));
      const pts = global.SVGPathParser.sampleCubicsUniform(rib.cubics, numPts, false);

      const rawR = new Float32Array(pts.length);
      for (let i = 0; i < pts.length; i++) {
        const p = pts[i];
        // Slender, razor-refined calligraphic ribbon modulation (0.84x sleek upstrokes -> 1.10x poised downstrokes)
        const nibContrast = Math.max(-1, Math.min(1, p.ty * 0.90 - p.tx * 0.22));
        let r = 0.97 + 0.13 * nibContrast;
        r = Math.max(0.84, Math.min(1.10, r));

        // Delicately tapered precision-cut terminals (refined calligraphic poise, zero bulbous tips!)
        const startFade = Math.min(1, p.len / 0.24);
        const endFade = Math.min(1, (pts.totalLength - p.len) / 0.28);
        const tipScaleStart = 0.64 + 0.36 * smoothstep(0, 1, startFade);
        const tipScaleEnd = 0.60 + 0.40 * smoothstep(0, 1, endFade);
        r *= Math.min(tipScaleStart, tipScaleEnd);

        r *= (rib.radiusScale != null ? rib.radiusScale : 1.0);
        if (rib.isAccent && len < 0.22) {
          r = 0.92 * (rib.radiusScale || 1.0);
        }
        rawR[i] = r;
      }

      for (let pass = 0; pass < 4; pass++) {
        for (let i = 1; i < pts.length - 1; i++) {
          rawR[i] = rawR[i] * 0.5 + (rawR[i - 1] + rawR[i + 1]) * 0.25;
        }
      }
      for (let i = 0; i < pts.length; i++) {
        pts[i].r = rawR[i];
      }

      const startArc = totalArcLength;
      totalArcLength += Math.max(len, 0.22);
      strokes.push({
        id: idx,
        points: pts,
        length: len,
        isAccent: rib.isAccent,
        startArc,
        endArc: totalArcLength,
      });
    }

    const bounds = global.SVGPathParser.computeBounds(strokes.map((s) => s.points));

    // Brief fluid transitions between strokes (almost seamless continuous flow!)
    const penLiftPause = 0.018;
    const totalPauses = Math.max(0, strokes.length - 1) * penLiftPause;
    const activeTime = Math.max(0.45, 1.0 - totalPauses);
    let tCursor = 0;
    for (let i = 0; i < strokes.length; i++) {
      const s = strokes[i];
      const frac = Math.max(s.length, 0.22) / (totalArcLength || 1);
      const dur = frac * activeTime;
      s.writeStart = tCursor;
      s.writeEnd = tCursor + dur;
      tCursor = s.writeEnd + penLiftPause;
    }

    return {
      text: phrase,
      strokes,
      bounds,
      totalLength: totalArcLength,
    };
  }

  /**
   * Transform phrase strokes into calm Apple Design Gallery proportions (~46% viewport width)
   * floating effortlessly in vast serene negative space, with slender architectural ribbon weight.
   */
  function layoutStrokesToViewport(phraseData, width, height) {
    const b = phraseData.bounds;
    const safeW = width * 0.48;
    const safeH = height * 0.18;

    const scaleX = safeW / Math.max(b.width, 3.2);
    const scaleY = safeH / Math.max(b.height, 1.7);
    const maxScale = Math.min(width, height) * 0.105;
    const scale = Math.min(scaleX, scaleY, maxScale);

    const cx = width * 0.5;
    const cy = height * 0.50;
    const offsetX = cx - b.cx * scale;
    const offsetY = cy - b.cy * scale;

    // Slender, precision-cut architectural calligraphic glass ribbon (~40% slimmer than balloon tubes!)
    const baseRadius = Math.max(3.6, Math.min(9.2, scale * 0.094));

    const screenStrokes = phraseData.strokes.map((s) => {
      const pts = s.points.map((p) => ({
        x: p.x * scale + offsetX,
        y: p.y * scale + offsetY,
        tx: p.tx,
        ty: p.ty,
        nx: p.nx,
        ny: p.ny,
        u: p.u,
        len: p.len * scale,
        r: p.r * baseRadius,
      }));
      pts.totalLength = s.points.totalLength * scale;
      return {
        id: s.id,
        points: pts,
        length: pts.totalLength,
        isAccent: s.isAccent,
        writeStart: s.writeStart,
        writeEnd: s.writeEnd,
        baseRadius,
      };
    });

    return {
      text: phraseData.text,
      strokes: screenStrokes,
      scale,
      baseRadius,
      bounds: {
        minX: b.minX * scale + offsetX,
        maxX: b.maxX * scale + offsetX,
        minY: b.minY * scale + offsetY,
        maxY: b.maxY * scale + offsetY,
        width: b.width * scale,
        height: b.height * scale,
        cx,
        cy,
      },
    };
  }

  global.CursiveFont = {
    GLYPHS,
    buildPhraseStrokes,
    layoutStrokesToViewport,
  };
})(window);

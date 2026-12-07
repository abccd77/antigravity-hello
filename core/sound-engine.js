/**
 * Antigravity Hello — 100% Offline Web Audio Crystalline Glass Chime Engine
 *
 * Synthesizes an understated, Vision Pro / macOS-inspired crystalline glass
 * harmonic chime completely offline using Web Audio API (zero audio assets,
 * zero network requests). Disabled by default; enabled via config.sound.enabled.
 */
(function (global) {
  'use strict';

  class SoundEngine {
    constructor() {
      this.ctx = null;
      this.enabled = false;
      this.volume = 0.35;
      this.unlocked = false;
    }

    configure(soundCfg) {
      if (!soundCfg || typeof soundCfg !== 'object') return;
      if (soundCfg.enabled != null) this.enabled = Boolean(soundCfg.enabled);
      if (typeof soundCfg.volume === 'number' && !Number.isNaN(soundCfg.volume)) {
        this.volume = Math.max(0, Math.min(1, soundCfg.volume));
      }
    }

    _ensureContext() {
      if (this.ctx) return this.ctx;
      const AudioCtx = global.AudioContext || global.webkitAudioContext;
      if (!AudioCtx) return null;
      try {
        this.ctx = new AudioCtx();
      } catch (_err) {
        return null;
      }
      return this.ctx;
    }

    unlock() {
      const ctx = this._ensureContext();
      if (!ctx) return;
      if (ctx.state === 'suspended') {
        ctx.resume().then(() => {
          this.unlocked = true;
        }).catch(() => {
          // Autoplay policy will unlock on next user gesture
        });
      } else {
        this.unlocked = true;
      }
    }

    /**
     * Plays a delicate, airy crystalline glass chord (Dmaj9 shimmer)
     * timed with the Antigravity mark settling in logo-hold.
     */
    playSettleChime() {
      if (!this.enabled || this.volume <= 0.005) return;
      const ctx = this._ensureContext();
      if (!ctx) return;

      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }
      if (ctx.state !== 'running') return;

      const now = ctx.currentTime + 0.015;
      const masterGain = ctx.createGain();
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(2400, now);
      filter.frequency.exponentialRampToValueAtTime(920, now + 1.65);

      masterGain.gain.setValueAtTime(0.0001, now);
      masterGain.gain.linearRampToValueAtTime(this.volume * 0.24, now + 0.055);
      masterGain.gain.exponentialRampToValueAtTime(0.0001, now + 1.85);

      filter.connect(masterGain);
      masterGain.connect(ctx.destination);

      // Serene open glass voicing: D4 (warm body), A4 (pure fifth), E5 (airy ninth), F#5 (luminous shimmer)
      const partials = [
        { freq: 293.66, type: 'sine', amp: 0.42, delay: 0.0, decay: 1.75 },
        { freq: 440.00, type: 'sine', amp: 0.30, delay: 0.025, decay: 1.55 },
        { freq: 659.25, type: 'sine', amp: 0.18, delay: 0.055, decay: 1.35 },
        { freq: 739.99, type: 'triangle', amp: 0.08, delay: 0.085, decay: 1.15 },
      ];

      for (const p of partials) {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = p.type;
        osc.frequency.setValueAtTime(p.freq, now + p.delay);
        // Subtle gentle upward shimmer detune
        osc.frequency.exponentialRampToValueAtTime(p.freq * 1.0018, now + p.delay + p.decay);

        g.gain.setValueAtTime(0.0001, now + p.delay);
        g.gain.linearRampToValueAtTime(p.amp, now + p.delay + 0.04);
        g.gain.exponentialRampToValueAtTime(0.0001, now + p.delay + p.decay);

        osc.connect(g);
        g.connect(filter);
        osc.start(now + p.delay);
        osc.stop(now + p.delay + p.decay + 0.05);
      }
    }
  }

  global.AntigravitySoundEngine = SoundEngine;
})(window);

'use strict';
/* Tiny WebAudio synth — no assets, fully offline. */
window.GameAudio = (() => {
  let ctx = null, muted = false;
  function ensure() {
    if (!ctx) { try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { /* no audio */ } }
    if (ctx && ctx.state === 'suspended') ctx.resume();
  }
  function tone(freq, dur, type, gain, slideTo) {
    if (muted) return; ensure(); if (!ctx) return;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type || 'sine'; o.frequency.value = freq;
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + dur);
    g.gain.setValueAtTime(gain || 0.06, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
    o.connect(g).connect(ctx.destination); o.start(); o.stop(ctx.currentTime + dur);
  }
  return {
    toggleMute() { muted = !muted; return muted; },
    step() { tone(180 + Math.random() * 40, 0.05, 'triangle', 0.02); },
    ember() { tone(880, 0.12, 'sine', 0.05, 1320); },
    key() { tone(660, 0.15, 'triangle', 0.07, 990); },
    gate() { tone(140, 0.35, 'sawtooth', 0.05, 70); },
    hurt() { tone(220, 0.25, 'square', 0.06, 110); },
    portal() { tone(440, 0.3, 'sine', 0.06, 1760); },
    feat() { [660, 880, 1100].forEach((f, i) => setTimeout(() => tone(f, 0.16, 'triangle', 0.06), i * 90)); },
    win() { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.25, 'triangle', 0.07), i * 130)); },
    lose() { tone(330, 0.7, 'sawtooth', 0.05, 82); },
    event() { tone(196, 0.4, 'triangle', 0.07, 294); },
    strike() { tone(1200, 0.1, 'square', 0.05, 300); },
  };
})();

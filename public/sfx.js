/* Sound effects, synthesised in the browser with the Web Audio API.
   No audio files: nothing to download, nothing to license, works offline.
   The context is created on the first user gesture, as browsers require. */
(function (root) {
  'use strict';

  var ctx = null;
  var muted = false;
  try { muted = localStorage.getItem('hsk.sound') === 'off'; } catch (e) {}

  function ac() {
    if (!ctx) {
      var C = root.AudioContext || root.webkitAudioContext;
      if (!C) return null;
      try { ctx = new C(); } catch (e) { return null; }
    }
    if (ctx.state === 'suspended' && ctx.resume) ctx.resume();
    return ctx;
  }

  function noise(c, dur) {
    var n = Math.max(1, Math.floor(c.sampleRate * dur));
    var buf = c.createBuffer(1, n, c.sampleRate);
    var d = buf.getChannelData(0);
    for (var i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    return buf;
  }

  /* a short filtered noise burst — the click of shell on wood */
  function clack(c, at, freq, gain, dur) {
    var src = c.createBufferSource();
    src.buffer = noise(c, dur);
    var bp = c.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = freq;
    bp.Q.value = 1.1;
    var g = c.createGain();
    g.gain.setValueAtTime(0.0001, at);
    g.gain.linearRampToValueAtTime(gain, at + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    src.connect(bp);
    bp.connect(g);
    g.connect(c.destination);
    src.start(at);
    src.stop(at + dur + 0.02);
  }

  function tone(c, at, freq, dur, gain, type, slideTo) {
    var o = c.createOscillator();
    var g = c.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(freq, at);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, at + dur);
    g.gain.setValueAtTime(0.0001, at);
    g.gain.linearRampToValueAtTime(gain, at + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    o.connect(g);
    g.connect(c.destination);
    o.start(at);
    o.stop(at + dur + 0.02);
  }

  function play(fn) {
    if (muted) return;
    var c = ac();
    if (!c) return;
    try { fn(c, c.currentTime + 0.01); } catch (e) { /* audio blocked: stay silent */ }
  }

  var SFX = {
    /* the shells in the hand and on the board */
    shake: function () {
      play(function (c, t) {
        for (var i = 0; i < 7; i++) {
          var at = t + i * 0.055 + Math.random() * 0.02;
          clack(c, at, 1600 + Math.random() * 1900, 0.05 + Math.random() * 0.05, 0.045);
        }
      });
    },

    /* one shell settling */
    land: function () {
      play(function (c, t) {
        clack(c, t, 2400, 0.10, 0.05);
        clack(c, t + 0.07, 1800, 0.06, 0.04);
        tone(c, t, 120, 0.09, 0.05, 'sine');
      });
    },

    /* the die instead of shells */
    dice: function () {
      play(function (c, t) {
        for (var i = 0; i < 5; i++) {
          clack(c, t + i * 0.05 + Math.random() * 0.015, 900 + Math.random() * 700, 0.07, 0.035);
        }
        tone(c, t + 0.28, 150, 0.12, 0.06, 'sine');
      });
    },

    /* a ladder: three rising notes */
    ladder: function () {
      play(function (c, t) {
        [523.25, 659.25, 783.99].forEach(function (f, i) {
          tone(c, t + i * 0.085, f, 0.16, 0.055, 'triangle');
        });
      });
    },

    /* a snake: the floor falls away */
    snake: function () {
      play(function (c, t) {
        tone(c, t, 440, 0.45, 0.06, 'sine', 110);
        clack(c, t + 0.02, 700, 0.05, 0.16);
      });
    },

    /* the darshan */
    win: function () {
      play(function (c, t) {
        [523.25, 659.25, 783.99, 1046.5].forEach(function (f, i) {
          tone(c, t + i * 0.11, f, 0.55, 0.05, 'triangle');
        });
        tone(c, t + 0.5, 1046.5, 0.8, 0.035, 'sine');
      });
    },

    /* a shell landing face down: no step */
    thud: function () {
      play(function (c, t) {
        tone(c, t, 180, 0.14, 0.05, 'sine', 90);
      });
    },

    isMuted: function () { return muted; },
    setMuted: function (v) {
      muted = !!v;
      try { localStorage.setItem('hsk.sound', muted ? 'off' : 'on'); } catch (e) {}
      return muted;
    },
    toggle: function () { return SFX.setMuted(!muted); },
    /* called on a gesture so mobile browsers unlock audio early */
    unlock: function () { ac(); }
  };

  root.SFX = SFX;
  if (typeof module === 'object' && module.exports) module.exports = SFX;
})(typeof self !== 'undefined' ? self : this);

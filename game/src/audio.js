// audio.js — all sound synthesized with WebAudio, no external files.
// Music: light looping synth arpeggio. SFX: thud, crack, boom, click, fanfare.
var TW = window.TW || (window.TW = {});

TW.Audio = (function () {
  var ctx = null;
  var master = null;
  var musicTimer = null;
  var muted = false;
  var step = 0;
  // Cheerful pentatonic arpeggio, C major pentatonic.
  var MELODY = [261.63, 329.63, 392.00, 523.25, 392.00, 329.63, 293.66, 392.00,
                329.63, 392.00, 523.25, 659.25, 523.25, 392.00, 329.63, 293.66];
  var BASS = [130.81, 130.81, 196.00, 196.00, 130.81, 130.81, 196.00, 146.83];

  function ensure() {
    if (ctx) return ctx;
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = muted ? 0 : 0.9;
      master.connect(ctx.destination);
    } catch (e) { ctx = null; }
    return ctx;
  }

  function tone(freq, dur, type, vol, when, slideTo) {
    if (!ensure() || muted) return;
    try {
      var t = ctx.currentTime + (when || 0);
      var o = ctx.createOscillator();
      var g = ctx.createGain();
      o.type = type || 'sine';
      o.frequency.setValueAtTime(freq, t);
      if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(vol || 0.2, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g); g.connect(master);
      o.start(t); o.stop(t + dur + 0.05);
    } catch (e) { /* audio is best-effort */ }
  }

  function noise(dur, vol, filterFreq, when) {
    if (!ensure() || muted) return;
    try {
      var t = ctx.currentTime + (when || 0);
      var len = Math.max(1, Math.floor(ctx.sampleRate * dur));
      var buf = ctx.createBuffer(1, len, ctx.sampleRate);
      var d = buf.getChannelData(0);
      for (var i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
      var src = ctx.createBufferSource();
      src.buffer = buf;
      var f = ctx.createBiquadFilter();
      f.type = 'lowpass'; f.frequency.value = filterFreq || 800;
      var g = ctx.createGain();
      g.gain.setValueAtTime(vol || 0.3, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      src.connect(f); f.connect(g); g.connect(master);
      src.start(t); src.stop(t + dur + 0.05);
    } catch (e) { /* audio is best-effort */ }
  }

  function startMusic() {
    if (musicTimer || !ensure()) return;
    try { if (ctx.state === 'suspended') ctx.resume(); } catch (e) {}
    musicTimer = setInterval(function () {
      if (muted) { step++; return; }
      var n = MELODY[step % MELODY.length];
      tone(n, 0.34, 'triangle', 0.055);
      tone(n * 2, 0.18, 'sine', 0.02);
      if (step % 2 === 0) tone(BASS[(step / 2) % BASS.length | 0], 0.5, 'sine', 0.07);
      step++;
    }, 210);
  }

  function stopMusic() {
    if (musicTimer) { clearInterval(musicTimer); musicTimer = null; }
  }

  return {
    unlock: function () { ensure(); if (ctx && ctx.state === 'suspended') ctx.resume(); startMusic(); },
    setMuted: function (m) {
      muted = !!m;
      if (master) master.gain.value = muted ? 0 : 0.9;
      return muted;
    },
    isMuted: function () { return muted; },
    click: function () { tone(660, 0.07, 'square', 0.06); },
    place: function () { tone(330, 0.09, 'triangle', 0.14); tone(495, 0.1, 'triangle', 0.09, 0.05); },
    erase: function () { tone(220, 0.12, 'sawtooth', 0.07, 0, 110); },
    thud: function (force) {
      var v = Math.min(0.5, 0.08 + force * 0.05);
      tone(90 + Math.random() * 30, 0.16, 'sine', v, 0, 45);
      noise(0.1, v * 0.5, 500);
    },
    crack: function () { noise(0.16, 0.35, 2600); tone(1400, 0.08, 'square', 0.05, 0, 700); },
    boom: function () {
      tone(70, 0.7, 'sine', 0.5, 0, 30);
      noise(0.6, 0.5, 420);
      noise(0.3, 0.3, 1800);
    },
    launch: function () { noise(0.35, 0.22, 1200); tone(180, 0.3, 'sawtooth', 0.08, 0, 520); },
    win: function () {
      var seq = [523.25, 659.25, 783.99, 1046.5];
      for (var i = 0; i < seq.length; i++) tone(seq[i], 0.35, 'triangle', 0.16, i * 0.13);
      tone(1318.5, 0.6, 'triangle', 0.1, 0.55);
    },
    lose: function () {
      tone(392, 0.3, 'triangle', 0.12, 0, 330);
      tone(311, 0.45, 'triangle', 0.12, 0.25, 262);
    }
  };
})();

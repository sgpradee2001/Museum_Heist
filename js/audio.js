// Lightweight Web Audio sound effects (no external files required)
window.GameAudio = (function () {
  let ctx = null;
  let muted = false;

  function ensureContext() {
    if (!ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) ctx = new AudioCtx();
    }
    if (ctx && ctx.state === "suspended") {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function tone(freq, duration, type = "sine", volume = 0.08, endFreq = null, delay = 0) {
    if (muted) return;
    const ac = ensureContext();
    if (!ac) return;
    const now = ac.currentTime + delay;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ac.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  return {
    unlock() {
      ensureContext();
    },
    isMuted() {
      return muted;
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    pickup() {
      tone(587.33, 0.12, "triangle", 0.1);
      tone(880, 0.18, "triangle", 0.1, null, 0.07);
      tone(1174.66, 0.24, "sine", 0.08, null, 0.14);
    },
    unlockExit() {
      tone(440, 0.12, "sine", 0.08);
      tone(554.37, 0.12, "sine", 0.08, null, 0.08);
      tone(659.25, 0.28, "triangle", 0.09, null, 0.16);
    },
    switchToggle() {
      tone(520, 0.08, "square", 0.05, 310);
    },
    smoke() {
      tone(220, 0.26, "sawtooth", 0.04, 80);
    },
    caught() {
      tone(320, 0.18, "sawtooth", 0.08, 160);
      tone(220, 0.28, "sawtooth", 0.09, 90, 0.14);
    },
    suspicious() {
      tone(480, 0.12, "triangle", 0.05, 620);
    },
    alarmPulse() {
      tone(740, 0.14, "sawtooth", 0.045, 580);
      tone(580, 0.14, "sawtooth", 0.04, 460, 0.16);
    },
    alarmClear() {
      tone(520, 0.12, "sine", 0.045, 660);
    },
    win() {
      tone(523.25, 0.14, "triangle", 0.09);
      tone(659.25, 0.14, "triangle", 0.09, null, 0.1);
      tone(783.99, 0.16, "triangle", 0.09, null, 0.2);
      tone(1046.5, 0.36, "triangle", 0.1, null, 0.3);
    },
  };
})();

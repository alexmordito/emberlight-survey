// Tiny Web Audio bleeps: a pickup chirp, a survey chime, a hit thud and a dock
// hum. The context is created only after the first user gesture, as browsers
// require, and M toggles mute.

export function createAudio() {
  let ctx = null;
  let muted = false;

  function ensure() {
    if (ctx === null) {
      try {
        ctx = new (window.AudioContext || window.webkitAudioContext)();
      } catch {
        ctx = null;
      }
    }
    if (ctx !== null && ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  function tone(freq, dur, type, gain, slide) {
    if (muted) return;
    const ac = ensure();
    if (ac === null) return;
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ac.currentTime);
    if (slide) osc.frequency.exponentialRampToValueAtTime(slide, ac.currentTime + dur);
    g.gain.setValueAtTime(gain, ac.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + dur);
    osc.connect(g);
    g.connect(ac.destination);
    osc.start();
    osc.stop(ac.currentTime + dur);
  }

  return {
    unlock() { ensure(); },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    get muted() { return muted; },
    crystal() { tone(880, 0.12, 'sine', 0.08, 1320); },
    surveyed() { tone(523, 0.14, 'sine', 0.09); setTimeout(() => tone(784, 0.22, 'sine', 0.09), 120); },
    hit() { tone(160, 0.2, 'sawtooth', 0.1, 60); },
    docked() { tone(392, 0.3, 'triangle', 0.07, 523); },
    complete() { [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => tone(f, 0.25, 'sine', 0.09), i * 130)); },
  };
}

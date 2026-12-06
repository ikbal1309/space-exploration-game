// Tiny synthesized sound effects: one oscillator per blip, no audio files. Audio starts
// only after the player's first gesture, so browsers never block it.

export function createAudio() {
  let context = null;

  function ensure() {
    if (!context) {
      try {
        const AudioContext = window.AudioContext || window.webkitAudioContext;
        context = new AudioContext();
      } catch {
        context = null;
      }
    }
    if (context && context.state === 'suspended') context.resume().catch(() => {});
    return context;
  }

  function blip(freq, seconds, type, gainValue, slideTo) {
    const ctx = ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, now + seconds);
    gain.gain.setValueAtTime(gainValue, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + seconds);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + seconds + 0.02);
  }

  return {
    /** First user gesture: unlock audio. */
    unlock() {
      ensure();
    },
    scan() {
      blip(880, 0.18, 'sine', 0.08, 1320);
    },
    pickup() {
      blip(523, 0.12, 'triangle', 0.1, 784);
      setTimeout(() => blip(784, 0.2, 'triangle', 0.1, 1046), 90);
    },
    relic() {
      blip(392, 0.25, 'sine', 0.12, 392);
      setTimeout(() => blip(523, 0.25, 'sine', 0.12, 523), 140);
      setTimeout(() => blip(659, 0.4, 'sine', 0.12, 659), 280);
    },
    hit() {
      blip(160, 0.25, 'sawtooth', 0.14, 60);
    },
    win() {
      [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => blip(f, 0.3, 'triangle', 0.1), i * 130));
    },
    over() {
      blip(220, 0.7, 'sawtooth', 0.12, 55);
    },
  };
}

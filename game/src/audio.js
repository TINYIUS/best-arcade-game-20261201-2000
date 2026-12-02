// All sound is synthesised with WebAudio: no audio files, no network.
// Created lazily on the first user gesture (browsers block audio before one);
// every call is guarded so a missing AudioContext never breaks the game.

const NOTE = { C4: 261.63, E4: 329.63, G4: 392.0, A4: 440.0, C5: 523.25, E5: 659.25, G5: 783.99, A5: 880.0 };

export function createSound() {
  let ctx = null;
  let master = null;
  let musicGain = null;
  let muted = false;
  let musicTimer = null;
  let musicStep = 0;

  // A slow, dreamy pad: two detuned triangle waves through a low-pass filter,
  // plus a soft pentatonic pluck that walks the scale. Quiet on purpose.
  const PAD_CHORDS = [
    [NOTE.C4, NOTE.E4, NOTE.G4],
    [NOTE.A4, NOTE.C5, NOTE.E5],
    [NOTE.C4, NOTE.G4, NOTE.C5],
    [NOTE.E4, NOTE.G4, NOTE.A5],
  ];
  const PLUCK_SCALE = [NOTE.C5, NOTE.E5, NOTE.G5, NOTE.A5, NOTE.C5 * 2, NOTE.G5, NOTE.E5, NOTE.A5];

  function ensure() {
    if (ctx) return true;
    try {
      const AC = window.AudioContext ?? window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = muted ? 0 : 0.5;
      master.connect(ctx.destination);
      musicGain = ctx.createGain();
      musicGain.gain.value = 0.16;
      musicGain.connect(master);
    } catch {
      return false;
    }
    return true;
  }

  function tone({ freq, freqEnd, type = 'sine', dur = 0.15, vol = 0.2, when = 0, slide = false }) {
    if (!ensure() || muted) return;
    try {
      const t0 = ctx.currentTime + when;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t0);
      if (slide && freqEnd) osc.frequency.exponentialRampToValueAtTime(Math.max(1, freqEnd), t0 + dur);
      gain.gain.setValueAtTime(0, t0);
      gain.gain.linearRampToValueAtTime(vol, t0 + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      osc.connect(gain);
      gain.connect(master);
      osc.start(t0);
      osc.stop(t0 + dur + 0.05);
    } catch {
      // Sound is decoration: never let it stop the game.
    }
  }

  function noise({ dur = 0.2, vol = 0.2, freq = 1200, when = 0 }) {
    if (!ensure() || muted) return;
    try {
      const t0 = ctx.currentTime + when;
      const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
      const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = freq;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(vol, t0);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(master);
      src.start(t0);
    } catch {
      // Sound is decoration: never let it stop the game.
    }
  }

  function startMusic() {
    if (!ensure() || musicTimer !== null) return;
    musicTimer = window.setInterval(() => {
      if (muted || !ctx) return;
      try {
        const chord = PAD_CHORDS[musicStep % PAD_CHORDS.length];
        const t0 = ctx.currentTime;
        for (const freq of chord) {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'triangle';
          osc.frequency.value = freq;
          osc.detune.value = 4;
          gain.gain.setValueAtTime(0, t0);
          gain.gain.linearRampToValueAtTime(0.05, t0 + 0.4);
          gain.gain.linearRampToValueAtTime(0.0001, t0 + 1.9);
          osc.connect(gain);
          gain.connect(musicGain);
          osc.start(t0);
          osc.stop(t0 + 2);
        }
        const pluck = PLUCK_SCALE[musicStep % PLUCK_SCALE.length];
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = pluck;
        gain.gain.setValueAtTime(0, t0 + 0.1);
        gain.gain.linearRampToValueAtTime(0.09, t0 + 0.12);
        gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.9);
        osc.connect(gain);
        gain.connect(musicGain);
        osc.start(t0 + 0.1);
        osc.stop(t0 + 1);
        musicStep += 1;
      } catch {
        // Music is decoration: never let it stop the game.
      }
    }, 500);
  }

  return {
    /** Call from any user gesture; also starts the music the first time. */
    unlock() {
      if (ensure() && ctx.state === 'suspended') ctx.resume().catch(() => {});
      startMusic();
    },
    toggleMute() {
      muted = !muted;
      if (master && ctx) master.gain.value = muted ? 0 : 0.5;
      return muted;
    },
    get muted() {
      return muted;
    },
    shoot() {
      tone({ freq: 880, freqEnd: 220, type: 'square', dur: 0.07, vol: 0.05 });
    },
    pop(comboStep) {
      // The kill pop climbs in pitch with the combo: the reward you can hear.
      const base = 300 + Math.min(comboStep, 24) * 18;
      tone({ freq: base, freqEnd: base * 1.6, type: 'triangle', dur: 0.12, vol: 0.14, slide: true });
      noise({ dur: 0.08, vol: 0.08, freq: 2400 });
    },
    pickup(links) {
      const step = Math.min(links, 24);
      tone({ freq: 520 + step * 22, type: 'sine', dur: 0.1, vol: 0.12 });
      tone({ freq: 780 + step * 22, type: 'sine', dur: 0.12, vol: 0.08, when: 0.04 });
    },
    dash() {
      noise({ dur: 0.16, vol: 0.12, freq: 3200 });
      tone({ freq: 240, freqEnd: 720, type: 'sine', dur: 0.16, vol: 0.08, slide: true });
    },
    hit() {
      tone({ freq: 160, freqEnd: 55, type: 'sawtooth', dur: 0.35, vol: 0.22, slide: true });
      noise({ dur: 0.25, vol: 0.18, freq: 900 });
    },
    waveClear() {
      tone({ freq: NOTE.C5, type: 'triangle', dur: 0.16, vol: 0.14 });
      tone({ freq: NOTE.E5, type: 'triangle', dur: 0.16, vol: 0.14, when: 0.09 });
      tone({ freq: NOTE.G5, type: 'triangle', dur: 0.28, vol: 0.16, when: 0.18 });
    },
    boss() {
      tone({ freq: 98, freqEnd: 65, type: 'sawtooth', dur: 0.5, vol: 0.16, slide: true });
      tone({ freq: 147, freqEnd: 98, type: 'sawtooth', dur: 0.5, vol: 0.1, slide: true, when: 0.05 });
    },
    gameOver() {
      const seq = [NOTE.A4, NOTE.G4, NOTE.E4, NOTE.C4];
      seq.forEach((freq, i) => tone({ freq, type: 'triangle', dur: 0.4, vol: 0.15, when: i * 0.22 }));
    },
    start() {
      tone({ freq: NOTE.C4, type: 'triangle', dur: 0.12, vol: 0.14 });
      tone({ freq: NOTE.G4, type: 'triangle', dur: 0.12, vol: 0.14, when: 0.08 });
      tone({ freq: NOTE.C5, type: 'triangle', dur: 0.24, vol: 0.16, when: 0.16 });
    },
  };
}

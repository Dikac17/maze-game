// audio.js — the whole soundscape is synthesized with WebAudio: a slow deep-sea
// pad, rising bubbles, soft swim strokes, pearl chimes, a sonar ping and the
// buzz of a jellyfish sting. No audio files, nothing loaded from anywhere.
// Sound only starts after the player's first key or click (autoplay rules).

export function createSeaAudio() {
  let context = null;
  let master = null;
  let muted = false;
  let bubbleTimer = null;

  function ensureContext() {
    if (context) {
      if (context.state === 'suspended') context.resume();
      return true;
    }
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return false;
    context = new AudioCtor();
    master = context.createGain();
    master.gain.value = muted ? 0 : 0.5;
    master.connect(context.destination);
    startDeepPad();
    scheduleBubbles();
    return true;
  }

  function startDeepPad() {
    const padGain = context.createGain();
    padGain.gain.value = 0.045;
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 420;
    padGain.connect(filter).connect(master);
    for (const frequency of [55, 82.4, 110, 164.8]) {
      const osc = context.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = frequency;
      const voiceGain = context.createGain();
      voiceGain.gain.value = frequency < 100 ? 0.7 : 0.32;
      osc.connect(voiceGain).connect(padGain);
      osc.start();
    }
    const lfo = context.createOscillator();
    lfo.frequency.value = 0.07;
    const lfoGain = context.createGain();
    lfoGain.gain.value = 150;
    lfo.connect(lfoGain).connect(filter.frequency);
    lfo.start();
  }

  function scheduleBubbles() {
    const blip = () => {
      if (!muted) bubbleBlip(320 + Math.random() * 520);
      bubbleTimer = window.setTimeout(blip, 1400 + Math.random() * 3600);
    };
    bubbleTimer = window.setTimeout(blip, 900);
  }

  function bubbleBlip(startFrequency) {
    if (!context) return;
    const now = context.currentTime;
    const osc = context.createOscillator();
    const gain = context.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(startFrequency, now);
    osc.frequency.exponentialRampToValueAtTime(startFrequency * 1.9, now + 0.16);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.05, now + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.2);
    osc.connect(gain).connect(master);
    osc.start(now);
    osc.stop(now + 0.22);
  }

  function tone({ frequency, endFrequency, type = 'sine', seconds = 0.25, volume = 0.16, delay = 0 }) {
    if (!context || muted) return;
    const now = context.currentTime + delay;
    const osc = context.createOscillator();
    const gain = context.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(frequency, now);
    if (endFrequency) osc.frequency.exponentialRampToValueAtTime(endFrequency, now + seconds);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + seconds);
    osc.connect(gain).connect(master);
    osc.start(now);
    osc.stop(now + seconds + 0.05);
  }

  function playEvent(name) {
    if (!context || muted) return;
    switch (name) {
      case 'step':
        tone({ frequency: 190, endFrequency: 130, type: 'triangle', seconds: 0.09, volume: 0.028 });
        break;
      case 'pearl':
        tone({ frequency: 880, seconds: 0.35, volume: 0.14 });
        tone({ frequency: 1318, seconds: 0.45, volume: 0.12, delay: 0.09 });
        break;
      case 'gateOpen':
        for (const [i, f] of [523, 659, 784, 1046].entries()) {
          tone({ frequency: f, seconds: 0.6, volume: 0.13, delay: i * 0.11 });
        }
        break;
      case 'sonar':
        tone({ frequency: 1560, endFrequency: 1180, seconds: 0.7, volume: 0.1 });
        tone({ frequency: 1560, endFrequency: 1180, seconds: 0.7, volume: 0.045, delay: 0.45 });
        break;
      case 'marker':
        tone({ frequency: 660, endFrequency: 990, type: 'triangle', seconds: 0.16, volume: 0.09 });
        break;
      case 'sting':
        tone({ frequency: 220, endFrequency: 55, type: 'sawtooth', seconds: 0.5, volume: 0.16 });
        tone({ frequency: 440, endFrequency: 110, type: 'square', seconds: 0.35, volume: 0.06 });
        break;
      case 'urchin':
        tone({ frequency: 340, endFrequency: 180, type: 'triangle', seconds: 0.22, volume: 0.1 });
        break;
      case 'levelComplete':
      case 'depth':
        for (const [i, f] of [392, 523, 659].entries()) {
          tone({ frequency: f, seconds: 0.5, volume: 0.11, delay: i * 0.1 });
        }
        break;
      case 'win':
        for (const [i, f] of [523, 659, 784, 1046, 1318].entries()) {
          tone({ frequency: f, seconds: 0.9, volume: 0.13, delay: i * 0.14 });
        }
        break;
      default:
        break;
    }
  }

  function toggleMute() {
    muted = !muted;
    if (master) master.gain.value = muted ? 0 : 0.5;
    return muted;
  }

  return { ensureContext, playEvent, toggleMute, isMuted: () => muted };
}

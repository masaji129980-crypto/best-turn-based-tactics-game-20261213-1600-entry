// Emberfall Tactics — sound: tiny synthesized blips through WebAudio, no audio files.
// Everything is generated at runtime, so the game ships no sound assets at all.
let audioCtx = null;

function ctx() {
  if (!audioCtx) {
    try {
      audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    } catch {
      audioCtx = null;
    }
  }
  if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
  return audioCtx;
}

function tone(freq, dur, type = 'sine', vol = 0.08, when = 0) {
  const ac = ctx();
  if (!ac) return;
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(vol, ac.currentTime + when);
  gain.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + when + dur);
  osc.connect(gain);
  gain.connect(ac.destination);
  osc.start(ac.currentTime + when);
  osc.stop(ac.currentTime + when + dur);
}

export function playSound(name) {
  try {
    switch (name) {
      case 'select': tone(660, 0.07, 'sine', 0.05); break;
      case 'move': tone(440, 0.08, 'triangle', 0.06); tone(520, 0.08, 'triangle', 0.05, 0.06); break;
      case 'hit': tone(220, 0.12, 'square', 0.07); tone(160, 0.14, 'square', 0.06, 0.05); break;
      case 'kill': tone(330, 0.1, 'square', 0.07); tone(220, 0.12, 'square', 0.07, 0.08); tone(140, 0.2, 'square', 0.07, 0.16); break;
      case 'miss': tone(300, 0.16, 'sine', 0.05); tone(240, 0.18, 'sine', 0.04, 0.08); break;
      case 'heal': tone(520, 0.12, 'sine', 0.06); tone(780, 0.16, 'sine', 0.05, 0.09); break;
      case 'wall': tone(180, 0.15, 'triangle', 0.08); break;
      case 'ability': tone(587, 0.1, 'triangle', 0.06); tone(880, 0.14, 'triangle', 0.05, 0.07); break;
      case 'endturn': tone(392, 0.1, 'sine', 0.05); tone(311, 0.12, 'sine', 0.05, 0.08); break;
      case 'start': tone(523, 0.1, 'triangle', 0.06); tone(659, 0.1, 'triangle', 0.06, 0.08); tone(784, 0.16, 'triangle', 0.06, 0.16); break;
      case 'win': [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.18, 'triangle', 0.07, i * 0.12)); break;
      case 'lose': [392, 330, 262, 196].forEach((f, i) => tone(f, 0.2, 'sine', 0.06, i * 0.14)); break;
      default: break;
    }
  } catch {
    // Sound is garnish: a game that cannot make noise still plays.
  }
}

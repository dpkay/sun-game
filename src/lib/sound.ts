let enabled = true;
let ctx: AudioContext | null = null;

export function setSoundEnabled(on: boolean): void {
  enabled = on;
}

function getCtx(): AudioContext | null {
  if (!enabled) return null;
  try {
    if (!ctx) {
      const Ctor: typeof AudioContext =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (!Ctor) return null;
      ctx = new Ctor();
    }
    if (ctx.state === 'suspended') {
      void ctx.resume();
    }
    return ctx;
  } catch {
    return null;
  }
}

type OscType = 'sine' | 'triangle';

function playNote(
  audio: AudioContext,
  freq: number,
  start: number,
  duration: number,
  type: OscType,
  peak: number
): void {
  const osc = audio.createOscillator();
  const gain = audio.createGain();
  osc.type = type;
  osc.frequency.value = freq;

  const t0 = audio.currentTime + start;
  const t1 = t0 + duration;
  gain.gain.setValueAtTime(0.0001, t0);
  gain.gain.exponentialRampToValueAtTime(peak, t0 + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, t1);

  osc.connect(gain);
  gain.connect(audio.destination);
  osc.start(t0);
  osc.stop(t1 + 0.02);
}

export function blip(): void {
  const audio = getCtx();
  if (!audio) return;
  try {
    playNote(audio, 660, 0, 0.07, 'sine', 0.06);
    playNote(audio, 880, 0.07, 0.08, 'sine', 0.06);
  } catch {
    /* never throw */
  }
}

export function chimeSunrise(): void {
  const audio = getCtx();
  if (!audio) return;
  try {
    // C5 E5 G5 rising
    playNote(audio, 523.25, 0.0, 0.22, 'triangle', 0.07);
    playNote(audio, 659.25, 0.2, 0.22, 'triangle', 0.07);
    playNote(audio, 783.99, 0.4, 0.24, 'triangle', 0.07);
  } catch {
    /* never throw */
  }
}

export function chimeSunset(): void {
  const audio = getCtx();
  if (!audio) return;
  try {
    // G5 E5 C5 falling
    playNote(audio, 783.99, 0.0, 0.22, 'triangle', 0.07);
    playNote(audio, 659.25, 0.2, 0.22, 'triangle', 0.07);
    playNote(audio, 523.25, 0.4, 0.24, 'triangle', 0.07);
  } catch {
    /* never throw */
  }
}

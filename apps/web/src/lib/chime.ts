let context: AudioContext | null = null;

/** Browsers only allow sound after a tap, so call this from a click handler. */
export async function unlockSound(): Promise<boolean> {
  try {
    context ??= new AudioContext();
    await context.resume();
  } catch {
    return false; // no audio on this device
  }
  return isSoundOn();
}

export const isSoundOn = () => context?.state === 'running';

/** Two bell-like notes, loud enough for a waiting room. */
export function chime() {
  if (!context || !isSoundOn()) return;
  [880, 1174.7].forEach((frequency, index) => {
    const start = context!.currentTime + index * 0.28;
    const oscillator = new OscillatorNode(context!, { frequency, type: 'triangle' });
    const gain = new GainNode(context!, { gain: 0 });
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(0.9, start + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, start + 0.9);
    oscillator.connect(gain).connect(context!.destination);
    oscillator.start(start);
    oscillator.stop(start + 1);
  });
}

/** Does nothing on iPhones: their browsers can't vibrate from a web page. */
export const vibrate = () => navigator.vibrate?.([400, 150, 400]);

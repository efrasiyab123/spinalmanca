export type GameSoundId = "turn" | "spin" | "correct" | "wrong" | "timer";

const STORAGE_KEY = "spin-sound-settings";

export interface SoundSettings {
  muted: boolean;
  volume: number;
}

export function loadSoundSettings(): SoundSettings {
  if (typeof window === "undefined") return { muted: false, volume: 0.7 };
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { muted: false, volume: 0.7 };
    const parsed = JSON.parse(raw) as SoundSettings;
    return {
      muted: !!parsed.muted,
      volume: typeof parsed.volume === "number" ? Math.min(1, Math.max(0, parsed.volume)) : 0.7,
    };
  } catch {
    return { muted: false, volume: 0.7 };
  }
}

export function saveSoundSettings(settings: SoundSettings): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
}

let audioCtx: AudioContext | null = null;

function getCtx(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!audioCtx) {
    audioCtx = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
  }
  return audioCtx;
}

function tone(
  frequency: number,
  duration: number,
  volume: number,
  type: OscillatorType = "sine"
): void {
  const ctx = getCtx();
  if (!ctx) return;
  if (ctx.state === "suspended") void ctx.resume();

  const gain = ctx.createGain();
  const osc = ctx.createOscillator();
  osc.type = type;
  osc.frequency.value = frequency;
  gain.gain.value = volume;
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start();
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
  osc.stop(ctx.currentTime + duration);
}

export function playGameSound(id: GameSoundId, volume = 0.7): void {
  const v = Math.min(1, Math.max(0, volume));
  switch (id) {
    case "turn":
      tone(880, 0.15, v * 0.4);
      setTimeout(() => tone(1174, 0.2, v * 0.5), 120);
      break;
    case "spin":
      tone(440, 0.08, v * 0.25, "triangle");
      setTimeout(() => tone(554, 0.08, v * 0.25, "triangle"), 80);
      setTimeout(() => tone(659, 0.12, v * 0.3, "triangle"), 160);
      break;
    case "correct":
      tone(523, 0.12, v * 0.4);
      setTimeout(() => tone(659, 0.12, v * 0.45), 100);
      setTimeout(() => tone(784, 0.2, v * 0.5), 200);
      break;
    case "wrong":
      tone(220, 0.25, v * 0.35, "sawtooth");
      break;
    case "timer":
      tone(988, 0.06, v * 0.25);
      break;
  }
}

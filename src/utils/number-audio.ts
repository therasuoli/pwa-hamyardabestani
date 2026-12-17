/**
 * Compose the audio-id sequence that speaks a Persian number, e.g.
 * ۱۲۳ → «صد و بیست‌وسه». Bundled number files cover 0..100, round
 * hundreds (۲۰۰..۹۰۰) and ۱۰۰۰ — any larger number is spelled out
 * from those parts (see scripts/generate-audio.py for the inventory).
 *
 * Pure function, no DOM dependency, so quiz generators (core) can use it.
 */
export type AudioId = string;

const DIRECT_MAX = 100;

export function numberAudioIds(n: number): AudioId[] {
  const safe = Math.max(0, Math.floor(n));
  if (safe <= DIRECT_MAX) return [`num-${safe}`];
  if (safe === 1000) return ['num-1000'];
  if (safe % 100 === 0 && safe < 1000) return [`num-${safe}`];

  const parts: AudioId[] = [];
  let rest = safe;
  if (rest >= 1000) {
    const thousands = Math.floor(rest / 1000);
    parts.push(...numberAudioIds(thousands), 'num-1000');
    rest -= thousands * 1000;
  }
  if (rest >= 100) {
    const hundreds = Math.floor(rest / 100) * 100;
    parts.push(`num-${hundreds}`);
    rest -= hundreds;
  }
  if (rest > 0) {
    parts.push('op-and', ...numberAudioIds(rest));
  } else if (parts.length === 0) {
    parts.push('num-0');
  }
  return parts;
}

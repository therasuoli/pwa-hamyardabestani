import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as fs from 'node:fs';
import * as path from 'node:path';
import {
  PRAISE_IDS,
  TRY_AGAIN_IDS,
  audioUrl,
  cancelSpeech,
  numberAudioIds,
  playId,
  playSequence,
  playTryAgain,
  readingWordAudioId,
  useAudioHint,
  useAudioSettings,
} from './audio';
import { speakExampleWord, speakLetter } from './speech';

/* ---------------------------------------------------------------- */
/* Fake HTMLAudioElement                                             */
/* ---------------------------------------------------------------- */

const played: string[] = [];

class FakeAudio {
  static instances: FakeAudio[] = [];
  static autoComplete = true;
  /** When set, the next play() call rejects with an error of this name. */
  static failNextPlayWith: string | null = null;

  src: string;
  volume = 1;
  paused = false;
  private listeners: Record<string, Array<() => void>> = {};

  constructor(src: string) {
    this.src = src;
    FakeAudio.instances.push(this);
  }

  addEventListener(type: string, cb: () => void): void {
    (this.listeners[type] ??= []).push(cb);
  }

  play(): Promise<void> {
    this.paused = false;
    if (FakeAudio.failNextPlayWith) {
      const name = FakeAudio.failNextPlayWith;
      FakeAudio.failNextPlayWith = null;
      const err = new Error('playback blocked');
      err.name = name;
      return Promise.reject(err);
    }
    played.push(this.src.replace(/^.*\/audio\//, ''));
    if (FakeAudio.autoComplete) {
      queueMicrotask(() => this.fire('ended'));
    }
    return Promise.resolve();
  }

  pause(): void {
    this.paused = true;
  }

  end(): void {
    this.fire('ended');
  }

  private fire(type: string): void {
    for (const cb of this.listeners[type] ?? []) cb();
  }
}

function shortSrc(src: string): string {
  return src.replace(/^.*\/audio\//, '');
}

beforeEach(() => {
  played.length = 0;
  FakeAudio.instances.length = 0;
  FakeAudio.autoComplete = true;
  FakeAudio.failNextPlayWith = null;
  localStorage.removeItem('hamyar.audio');
  useAudioSettings.setState({ sfxEnabled: true, voiceEnabled: true, volume: 0.9 });
  useAudioHint.setState({ visible: false });
  vi.stubGlobal('Audio', FakeAudio);
});

afterEach(() => {
  vi.unstubAllGlobals();
  cancelSpeech();
});

describe('audio settings', () => {
  it('persists settings to localStorage', () => {
    useAudioSettings.getState().setVoiceEnabled(false);
    useAudioSettings.getState().setVolume(0.5);
    const raw = JSON.parse(localStorage.getItem('hamyar.audio')!) as { voiceEnabled: boolean; volume: number };
    expect(raw.voiceEnabled).toBe(false);
    expect(raw.volume).toBe(0.5);
  });

  it('clamps volume into 0..1', () => {
    useAudioSettings.getState().setVolume(5);
    expect(useAudioSettings.getState().volume).toBe(1);
    useAudioSettings.getState().setVolume(-2);
    expect(useAudioSettings.getState().volume).toBe(0);
  });
});

describe('playback', () => {
  it('builds URLs under the app base path', () => {
    expect(audioUrl('letter-be')).toMatch(/audio\/letter-be\.mp3$/);
  });

  it('plays a clip and reports the id', async () => {
    await playId('letter-be');
    expect(played).toEqual(['letter-be.mp3']);
  });

  it('plays sequences in order', async () => {
    await playSequence(['num-3', 'op-plus', 'num-4']);
    expect(played).toEqual(['num-3.mp3', 'op-plus.mp3', 'num-4.mp3']);
  });

  it('does not create Audio when voice is disabled', async () => {
    useAudioSettings.getState().setVoiceEnabled(false);
    await playId('fx-praise-1');
    await playSequence(['letter-be']);
    expect(played).toEqual([]);
  });

  it('cancelSpeech stops the rest of a sequence', async () => {
    FakeAudio.autoComplete = false;
    const seq = playSequence(['letter-be', 'word-be', 'fx-praise-1']);

    await vi.waitFor(() => expect(FakeAudio.instances.length).toBe(1));
    FakeAudio.instances[0].end(); // finish first clip

    await vi.waitFor(() => expect(FakeAudio.instances.length).toBe(2));
    cancelSpeech(); // user navigated away / new question
    FakeAudio.instances[1].end(); // finish current clip

    await seq;
    expect(played.map(shortSrc)).toEqual(['letter-be.mp3', 'word-be.mp3']);
  });

  it('cancelSpeech pauses the clip that is currently playing', async () => {
    FakeAudio.autoComplete = false;
    void playId('letter-be');
    await vi.waitFor(() => expect(FakeAudio.instances.length).toBe(1));

    expect(FakeAudio.instances[0].paused).toBe(false);
    cancelSpeech();
    expect(FakeAudio.instances[0].paused).toBe(true);
  });

  it('a new clip pauses the previous one (one voice at a time)', async () => {
    FakeAudio.autoComplete = false;
    void playId('letter-be');
    await vi.waitFor(() => expect(FakeAudio.instances.length).toBe(1));

    void playId('letter-alef');
    await vi.waitFor(() => expect(FakeAudio.instances.length).toBe(2));
    expect(FakeAudio.instances[0].paused).toBe(true);
    expect(FakeAudio.instances[1].paused).toBe(false);
    cancelSpeech();
  });

  it('a blocked clip shows the hint and is replayed on the next gesture', async () => {
    FakeAudio.autoComplete = false;
    FakeAudio.failNextPlayWith = 'NotAllowedError';

    await playId('letter-be');
    expect(played).toEqual([]); // blocked — nothing played
    expect(useAudioHint.getState().visible).toBe(true); // hint shown

    // The child touches the screen once → the missed clip is replayed.
    // (The retry first plays the silent unlock WAV — a data URI — then the clip.)
    window.dispatchEvent(new Event('pointerdown'));
    await vi.waitFor(() =>
      expect(played.map(shortSrc).filter((s) => !s.startsWith('data:'))).toEqual(['letter-be.mp3']),
    );
    expect(useAudioHint.getState().visible).toBe(false);
    cancelSpeech();
  });
});

describe('number composition', () => {
  it('maps direct hits to a single file', () => {
    expect(numberAudioIds(0)).toEqual(['num-0']);
    expect(numberAudioIds(7)).toEqual(['num-7']);
    expect(numberAudioIds(42)).toEqual(['num-42']);
    expect(numberAudioIds(99)).toEqual(['num-99']);
    expect(numberAudioIds(100)).toEqual(['num-100']);
    expect(numberAudioIds(500)).toEqual(['num-500']);
    expect(numberAudioIds(1000)).toEqual(['num-1000']);
  });

  it('composes hundreds numbers with و (and)', () => {
    // ۱۲۳ = صد و بیست‌وسه
    expect(numberAudioIds(123)).toEqual(['num-100', 'op-and', 'num-23']);
    // ۱۵۰ = صد و پنجاه
    expect(numberAudioIds(150)).toEqual(['num-100', 'op-and', 'num-50']);
    // ۱۰۵ = صد و پنج
    expect(numberAudioIds(105)).toEqual(['num-100', 'op-and', 'num-5']);
    // ۳۴۵ = سیصد و چهل‌وپنج
    expect(numberAudioIds(345)).toEqual(['num-300', 'op-and', 'num-45']);
    // ۹۹۹ = نهصد و نود و نه
    expect(numberAudioIds(999)).toEqual(['num-900', 'op-and', 'num-99']);
  });

  it('only references bundled number files or op-and', () => {
    const ids = new Set<string>();
    for (const n of [101, 111, 119, 120, 123, 200, 205, 250, 299, 345, 500, 576, 909, 999, 1000]) {
      for (const id of numberAudioIds(n)) ids.add(id);
    }
    for (const id of ids) {
      expect(id).toMatch(/^num-\d+$|^op-and$/);
    }
  });
});

describe('domain helpers', () => {
  it('speakLetter / speakExampleWord speak the bundled MP3 when AI is unavailable', async () => {
    // In tests the AI layer is offline by design (see puter.ts) — the
    // unified pipeline falls back to the bundled clips.
    await speakLetter('be');
    await speakExampleWord('be');
    expect(played).toEqual(['letter-be.mp3', 'word-be.mp3']);
    expect(readingWordAudioId(3)).toBe('read-3');
  });

  it('praise and try-again ids are from the bundled set', async () => {
    await playTryAgain();
    expect(played[0]).toMatch(/^fx-try-[12]\.mp3$/);
    expect(PRAISE_IDS).toContain('fx-praise-1');
    expect(TRY_AGAIN_IDS).toContain('fx-try-2');
  });
});

/* ---------------------------------------------------------------- */
/* Asset coverage: every content item must have its audio file       */
/* (files live in public/audio — read directly from disk)            */
/* ---------------------------------------------------------------- */

describe('audio asset coverage', () => {
  const audioDir = path.resolve(__dirname, '../../public/audio');

  function exists(id: string): boolean {
    return fs.existsSync(path.join(audioDir, `${id}.mp3`));
  }

  it('every letter has name + example word audio', async () => {
    const { PERSIAN_ALPHABET } = await import('../content/alphabet');
    for (const l of PERSIAN_ALPHABET) {
      expect(exists(`letter-${l.id}`), `missing letter audio for ${l.id}`).toBe(true);
      expect(exists(`word-${l.id}`), `missing word audio for ${l.id}`).toBe(true);
    }
  });

  it('the first READING_AUDIO_COUNT reading words have audio (the rest are silent by design)', async () => {
    const { READING_WORDS, READING_AUDIO_COUNT } = await import('../content/reading-words');
    // v0.5.0 policy: bundled audio covers the first 16 words (read-0 … read-15).
    // Words appended later are shown numbered, without a speaker button, so the
    // UI must never try to play audio that does not exist.
    expect(READING_AUDIO_COUNT).toBeLessThanOrEqual(READING_WORDS.length);
    for (let i = 0; i < READING_AUDIO_COUNT; i++) {
      expect(exists(`read-${i}`), `missing read audio index ${i}`).toBe(true);
    }
    expect(exists(`read-${READING_AUDIO_COUNT}`)).toBe(false); // first silent word
  });

  it('numbers 0..100, hundreds and 1000 have audio', () => {
    for (let n = 0; n <= 100; n++) expect(exists(`num-${n}`), `missing num-${n}`).toBe(true);
    for (const n of [200, 300, 400, 500, 600, 700, 800, 900, 1000]) {
      expect(exists(`num-${n}`), `missing num-${n}`).toBe(true);
    }
  });

  it('prompt templates, operators and feedback phrases have audio', () => {
    const required = [
      'op-plus', 'op-minus', 'op-times', 'op-equals', 'op-and', 'q-howmuch',
      'prompt-letter-name', 'prompt-next-letter', 'prompt-missing-letter',
      'prompt-count-dots', 'prompt-choose-sum', 'prompt-choose-difference',
      'prompt-choose-product', 'prompt-which-bigger', 'prompt-listen',
      'fx-praise-1', 'fx-praise-2', 'fx-praise-3', 'fx-praise-4',
      'fx-try-1', 'fx-try-2', 'fx-done', 'fx-welcome', 'fx-great',
    ];
    for (const id of required) expect(exists(id), `missing audio ${id}`).toBe(true);
  });

  it('per-letter prompt variants have audio', async () => {
    const { PERSIAN_ALPHABET } = await import('../content/alphabet');
    for (const l of PERSIAN_ALPHABET) {
      expect(exists(`prompt-find-letter-${l.id}`)).toBe(true);
      expect(exists(`prompt-first-letter-${l.id}`)).toBe(true);
    }
  });
});

import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  VOICE_ASR_MODEL,
  _resetVoiceInputForTests,
  cleanTranscript,
  deleteVoiceModel,
  isVoiceInputSupported,
  isVoiceRecording,
  mixToMono,
  resampleLinear,
  startVoiceRecording,
  stopVoiceRecordingAndTranscribe,
  useVoiceInput,
} from './voice-input';

/**
 * The spoken-question contract: recording never throws, transcripts are
 * cleaned Persian (ی/ک), pure DSP helpers are deterministic, and in tests
 * (no media stack) every entry point degrades to a safe no-op.
 */

// The dynamic import must never touch the real (large) runtime in tests.
vi.mock('@huggingface/transformers', () => ({
  pipeline: vi.fn(),
}));

describe('model constant', () => {
  it('pins the Persian Whisper-tiny (Apache-2.0 onnx-community build)', () => {
    expect(VOICE_ASR_MODEL).toBe('onnx-community/whisper-tiny-fa-ONNX');
  });
});

describe('mixToMono', () => {
  it('averages stereo channels', () => {
    const left = new Float32Array([0, 1]);
    const right = new Float32Array([1, 0]);
    expect(Array.from(mixToMono([left, right]))).toEqual([0.5, 0.5]);
  });

  it('passes a mono channel through unchanged', () => {
    const mono = new Float32Array([0.25, -0.5]);
    expect(mixToMono([mono])).toBe(mono);
  });

  it('handles empty input', () => {
    expect(mixToMono([]).length).toBe(0);
  });

  it('tolerates uneven channel lengths', () => {
    const a = new Float32Array([1, 1, 1]);
    const b = new Float32Array([0, 0]);
    const out = mixToMono([a, b]);
    expect(Array.from(out)).toEqual([0.5, 0.5, 0.5]);
  });
});

describe('resampleLinear', () => {
  it('is identity when rates match', () => {
    const data = new Float32Array([0.1, 0.2, 0.3]);
    expect(resampleLinear(data, 16_000, 16_000)).toBe(data);
  });

  it('halves the length when downsampling 2x', () => {
    const data = new Float32Array([0, 1, 0, 1, 0, 1]);
    const out = resampleLinear(data, 32_000, 16_000);
    expect(out.length).toBe(3);
  });

  it('interpolates values instead of picking samples', () => {
    // 30k→20k: ratio 1.5, so position 1 falls exactly between samples 1 and 2.
    const out = resampleLinear(new Float32Array([0, 1, 2, 3]), 30_000, 20_000);
    expect(out[0]).toBeCloseTo(0);
    expect(out[1]).toBeCloseTo(1.5);
  });

  it('never returns an empty buffer for non-empty input', () => {
    const out = resampleLinear(new Float32Array([0.7]), 48_000, 16_000);
    expect(out.length).toBe(1);
  });
});

describe('cleanTranscript', () => {
  it('normalizes Arabic letters to Persian', () => {
    expect(cleanTranscript('كلمه ياد دادن')).toBe('کلمه یاد دادن');
  });

  it('strips zero-width noise and collapses spaces', () => {
    expect(cleanTranscript('  سلام\u200b چطوری\u200c؟  ')).toBe('سلام چطوری؟');
  });

  it('returns empty string for silence or filler', () => {
    expect(cleanTranscript('   ')).toBe('');
  });
});

describe('device gating (test environment has no media stack)', () => {
  beforeEach(() => {
    _resetVoiceInputForTests();
  });

  it('reports unsupported in tests', () => {
    expect(isVoiceInputSupported()).toBe(false);
  });

  it('startVoiceRecording resolves false and flags «unsupported»', async () => {
    expect(await startVoiceRecording()).toBe(false);
    expect(useVoiceInput.getState().state).toBe('unsupported');
  });

  it('stopVoiceRecordingAndTranscribe resolves null without throwing', async () => {
    expect(await stopVoiceRecordingAndTranscribe()).toBeNull();
  });

  it('isVoiceRecording is false outside a session', () => {
    expect(isVoiceRecording()).toBe(false);
  });

  it('deleteVoiceModel clears the store state', async () => {
    useVoiceInput.getState().set({ state: 'error', message: 'stale' });
    await deleteVoiceModel();
    expect(useVoiceInput.getState().state).toBe('idle');
    expect(useVoiceInput.getState().message).toBe('');
    expect(useVoiceInput.getState().modelProgress).toBeNull();
  });
});

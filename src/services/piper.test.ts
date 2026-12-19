import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  invertPhonemeMap,
  isPiperEngineSupported,
  PIPER_VOICE_SOURCES,
  pcmToWavBytes,
  synthesizePiper,
  usePiperDownload,
} from './piper';

/**
 * The v1.3.0 open-source Piper voice layer. In the test environment the
 * WASM engine is deliberately disabled (like the old Puter layer was
 * «offline») — these tests pin the graceful-degradation contract and the
 * pure helpers the browser path depends on.
 */

describe('engine support & graceful degradation', () => {
  it('is disabled in the test environment (never loads WASM in vitest)', () => {
    expect(isPiperEngineSupported()).toBe(false);
  });

  it('synthesis resolves null (never throws) when the engine is unavailable', async () => {
    expect(await synthesizePiper('سلام بچه‌ها')).toBeNull();
    expect(await synthesizePiper('')).toBeNull();
  });
});

describe('voice sources (v1.6.0 repo-shipped assets)', () => {
  it('downloads from the same-origin repository copy FIRST, upstream HF only as fallback', () => {
    // The upstream Hugging Face host refuses Iranian IPs — the reason the
    // old download always failed for the actual audience. The repository
    // copy served by GitHub Pages must be the primary source.
    for (const sources of [PIPER_VOICE_SOURCES.config, PIPER_VOICE_SOURCES.model]) {
      expect(sources.length).toBeGreaterThanOrEqual(2);
      expect(sources[0].startsWith('/')).toBe(true); // same-origin, no third-party host
      expect(sources[0]).toContain('/models/piper/');
      expect(sources[1]).toContain('huggingface.co'); // silent fallback only
    }
  });

  it('stores the voice under the canonical repository URL keys', () => {
    expect(PIPER_VOICE_SOURCES.config[0].endsWith('fa_IR-mana-medium.onnx.json')).toBe(true);
    expect(PIPER_VOICE_SOURCES.model[0].endsWith('fa_IR-mana-medium.onnx')).toBe(true);
  });

  it('downloadPiperVoice fetches the repo copy and stores it under the repo key', async () => {
    const { downloadPiperVoice } = await import('./piper');
    const put = vi.fn(async () => undefined);
    const storeMock = { put, match: vi.fn(async () => undefined) };
    vi.stubGlobal('caches', { open: vi.fn(async () => storeMock) });
    const calls: string[] = [];
    vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => {
      calls.push(String(input));
      return new Response('x', { status: 200 });
    }));
    expect(await downloadPiperVoice()).toBe(true);
    expect(calls.length).toBe(2);
    expect(calls[0].startsWith('/')).toBe(true);
    expect(calls[1].startsWith('/')).toBe(true);
    expect(calls[0].endsWith('fa_IR-mana-medium.onnx.json')).toBe(true);
    expect(calls[1].endsWith('fa_IR-mana-medium.onnx')).toBe(true);
    expect(put).toHaveBeenCalledWith(PIPER_VOICE_SOURCES.config[0], expect.anything());
    expect(put).toHaveBeenCalledWith(PIPER_VOICE_SOURCES.model[0], expect.anything());
  });
});

describe('pcmToWavBytes', () => {
  it('writes a valid mono 16-bit WAV header and clamps extremes', () => {
    const pcm = new Float32Array([0, 0.5, 1.5, -1.5, -1]);
    const bytes = new DataView(pcmToWavBytes(pcm, 22050));

    const tag = (offset: number, length: number): string => {
      let text = '';
      for (let i = 0; i < length; i += 1) text += String.fromCharCode(bytes.getUint8(offset + i));
      return text;
    };
    expect(tag(0, 4)).toBe('RIFF');
    expect(tag(8, 4)).toBe('WAVE');
    expect(tag(12, 4)).toBe('fmt ');
    expect(bytes.getUint32(16, true)).toBe(16); // fmt chunk size
    expect(bytes.getUint16(20, true)).toBe(1); // PCM
    expect(bytes.getUint16(22, true)).toBe(1); // mono
    expect(bytes.getUint32(24, true)).toBe(22050); // sample rate
    expect(bytes.getUint16(34, true)).toBe(16); // bits per sample
    expect(tag(36, 4)).toBe('data');
    expect(bytes.getUint32(40, true)).toBe(pcm.length * 2); // 16-bit samples

    // silence → 0, extremes clamped into int16 range
    // samples: 0, 0.5, 1.5, -1.5, -1 → offsets 44, 46, 48, 50, 52
    // -1 maps to the int16 minimum exactly (-32768), like the engine does.
    expect(bytes.getInt16(44, true)).toBe(0);
    expect(bytes.getInt16(46, true)).toBe(16383);
    expect(bytes.getInt16(48, true)).toBe(32767);
    expect(bytes.getInt16(50, true)).toBe(-32768);
    expect(bytes.getInt16(52, true)).toBe(-32768);
  });
});

describe('invertPhonemeMap', () => {
  it('maps ids back to phonemes using the first id of each entry', () => {
    const inverted = invertPhonemeMap({ آ: [2, 3], ب: [5], '_': [1] });
    expect(inverted[2]).toBe('آ');
    expect(inverted[5]).toBe('ب');
    expect(inverted[1]).toBe('_');
    expect(inverted[3]).toBeUndefined(); // only the FIRST id of each phoneme
  });
});

describe('download state store', () => {
  beforeEach(() => {
    usePiperDownload.setState({ state: 'idle', progress: null, message: '' });
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    usePiperDownload.setState({ state: 'idle', progress: null, message: '' });
  });

  it('reports an honest error state when the download fails (never throws)', async () => {
    const { downloadPiperVoice } = await import('./piper');
    const storeMock = { put: vi.fn(async () => undefined), match: vi.fn(async () => undefined) };
    vi.stubGlobal('caches', { open: vi.fn(async () => storeMock) });
    vi.stubGlobal('fetch', vi.fn(async () => Promise.reject(new TypeError('fetch failed'))));
    expect(await downloadPiperVoice()).toBe(false);
    expect(usePiperDownload.getState().state).toBe('error');
  });
});

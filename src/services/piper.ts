/**
 * «صدای اپن‌سورس Piper» — a fully FREE, offline, open-source Persian voice
 * for the whole app (v1.3.0).
 *
 * This replaces the Puter/OpenAI TTS path entirely: no credit, no «low
 * balance», no network needed after the one-time voice download.
 *
 * Components (all MIT-licensed, attributed in THIRD_PARTY_NOTICES.md):
 * - **Piper** (Rhasspy) — the open-source neural TTS engine;
 *   phonemizer build from DavidCks/piper-wasm (glue JS + WASM + espeak data)
 * - **onnxruntime-web** — runs the voice model locally in the browser
 * - **Mana-Persian-Piper** — a natural Persian voice fine-tuned by the
 *   Mana-TTS project (MIT), ~۶۳ مگابایت, downloaded ONCE and cached in the
 *   Cache API so it keeps working fully offline afterwards.
 *
 * Graceful by design: if anything is missing (old browser, download
 * failed, tests), every function resolves null/false and the app falls
 * back to the free device Persian voice + bundled MP3s. Nothing throws
 * on the critical path.
 */

import { create } from 'zustand';

/* ------------------------------------------------------------------ */
/* Assets                                                              */
/* ------------------------------------------------------------------ */

const VOICE_ID = 'fa_IR-mana-medium';
const VOICE_BASE = 'https://huggingface.co/MahtaFetrat/Mana-Persian-Piper/resolve/main/';
const VOICE_CONFIG_URL = `${VOICE_BASE}${VOICE_ID}.onnx.json`;
const VOICE_MODEL_URL = `${VOICE_BASE}${VOICE_ID}.onnx`;
/** Approximate download size shown to parents before they opt in. */
export const PIPER_VOICE_SIZE_MB = 63;

const ENGINE_GH = 'https://cdn.jsdelivr.net/gh/DavidCks/piper-wasm@main/build/';
const ENGINE_GH_FALLBACK = 'https://raw.githubusercontent.com/DavidCks/piper-wasm/main/build/';
const PHONEMIZE_JS = 'piper_phonemize.js';
const PHONEMIZE_WASM = 'piper_phonemize.wasm';
const PHONEMIZE_DATA = 'piper_phonemize.data';
/** onnxruntime-web WASM binaries (loaded by ort itself from this prefix). */
const ORT_WASM_BASE = 'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.20.1/dist/';

const VOICE_CACHE = 'hamyar-piper-voice';
const AUDIO_CACHE = 'hamyar-piper-audio';
const AUDIO_MEMORY_CAP = 60;

/* ------------------------------------------------------------------ */
/* Types (strict — no `any`)                                           */
/* ------------------------------------------------------------------ */

interface PiperVoiceConfig {
  audio: { sample_rate: number };
  espeak: { voice: string };
  inference: { noise_scale: number; length_scale: number; noise_w: number };
  num_speakers: number;
  speaker_id_map: Record<string, number>;
  phoneme_id_map: Record<string, number[]>;
}

interface PhonemizeModule {
  callMain(args: string[]): void;
}

type PhonemizeFactory = (moduleArg?: {
  print?(data: string): void;
  printErr?(message: string): void;
  locateFile?(url: string, scriptDirectory: string): string;
}) => Promise<PhonemizeModule>;

interface OrtTensor {
  new (type: 'int64' | 'float32', data: BigInt64Array | Float32Array, dims: number[]): unknown;
}
interface OrtSession {
  run(feeds: Record<string, unknown>): Promise<{ output: { data: Float32Array } }>;
  release?(): void;
}
interface OrtNamespace {
  env: { wasm: { wasmPaths?: string; numThreads?: number; proxy?: boolean } };
  InferenceSession: {
    create(uri: string): Promise<OrtSession>;
    Tensor: OrtTensor;
  };
}
interface OrtModule {
  env: OrtNamespace['env'];
  InferenceSession: OrtNamespace['InferenceSession'];
}

interface PiperEngine {
  phonemize(text: string): Promise<{ phoneme_ids: number[] }>;
  infer(phonemeIds: number[]): Promise<Float32Array>;
  sampleRate: number;
}

/* ------------------------------------------------------------------ */
/* Pure helpers (unit-tested)                                          */
/* ------------------------------------------------------------------ */

/** Convert mono float PCM [-1, 1] into a 16-bit WAV file buffer. */
export function pcmToWavBytes(pcm: Float32Array, sampleRate: number): ArrayBuffer {
  const numChannels = 1;
  const bytesPerSample = 2;
  const blockAlign = numChannels * bytesPerSample;
  const dataSize = pcm.length * bytesPerSample;
  const buffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(buffer);

  const writeText = (offset: number, text: string): void => {
    for (let i = 0; i < text.length; i += 1) view.setUint8(offset + i, text.charCodeAt(i));
  };

  writeText(0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeText(8, 'WAVE');
  writeText(12, 'fmt ');
  view.setUint32(16, 16, true); // fmt chunk size
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * blockAlign, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, 16, true);
  writeText(36, 'data');
  view.setUint32(40, dataSize, true);

  let offset = 44;
  for (let i = 0; i < pcm.length; i += 1) {
    const clamped = Math.max(-1, Math.min(1, pcm[i]));
    view.setInt16(offset, clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff, true);
    offset += bytesPerSample;
  }
  return buffer;
}

/** Invert the voice config's phoneme_id_map (id → phoneme char). */
export function invertPhonemeMap(map: PiperVoiceConfig['phoneme_id_map']): Record<number, string> {
  const inverted: Record<number, string> = {};
  for (const [phoneme, ids] of Object.entries(map)) {
    const first = ids[0];
    if (typeof first === 'number') inverted[first] = phoneme;
  }
  return inverted;
}

/* ------------------------------------------------------------------ */
/* Engine availability & status store                                  */
/* ------------------------------------------------------------------ */

/** True when the device can run the Piper WASM engine at all. */
export function isPiperEngineSupported(): boolean {
  if (import.meta.env?.MODE === 'test') return false; // tests never load WASM
  if (typeof window === 'undefined' || typeof document === 'undefined') return false;
  if (typeof WebAssembly === 'undefined' || typeof caches === 'undefined') return false;
  return true;
}

export type PiperDownloadState = 'idle' | 'downloading' | 'ready' | 'error';

interface PiperStore {
  state: PiperDownloadState;
  /** 0..100 download progress (null while not downloading). */
  progress: number | null;
  message: string;
  set: (patch: Partial<Omit<PiperStore, 'set'>>) => void;
}

export const usePiperDownload = create<PiperStore>((set) => ({
  state: 'idle',
  progress: null,
  message: '',
  set: (patch) => set(patch),
}));

/* ------------------------------------------------------------------ */
/* Caches                                                              */
/* ------------------------------------------------------------------ */

async function cacheOpen(name: string): Promise<Cache | null> {
  try {
    if (typeof caches === 'undefined') return null;
    return await caches.open(name);
  } catch {
    return null;
  }
}

/** Is the Persian voice already downloaded (offline-ready)? */
export async function isPiperVoiceReady(): Promise<boolean> {
  const cache = await cacheOpen(VOICE_CACHE);
  if (!cache) return false;
  try {
    const config = await cache.match(VOICE_CONFIG_URL);
    const model = await cache.match(VOICE_MODEL_URL);
    return Boolean(config && model);
  } catch {
    return false;
  }
}

/**
 * Download the voice once into the Cache API. Streams progress 0..100.
 * Resolves true only when BOTH files are stored; never throws.
 */
export async function downloadPiperVoice(onProgress?: (percent: number) => void): Promise<boolean> {
  const cache = await cacheOpen(VOICE_CACHE);
  if (!cache) return false;
  const store = usePiperDownload.getState();
  store.set({ state: 'downloading', progress: 0, message: '' });
  const report = (p: number): void => {
    const clamped = Math.max(0, Math.min(100, Math.round(p)));
    store.set({ progress: clamped });
    onProgress?.(clamped);
  };
  try {
    const configResponse = await fetch(VOICE_CONFIG_URL);
    if (!configResponse.ok) throw new Error(`config-${configResponse.status}`);
    await cache.put(VOICE_CONFIG_URL, configResponse.clone());

    const modelResponse = await fetch(VOICE_MODEL_URL);
    if (!modelResponse.ok) throw new Error(`model-${modelResponse.status}`);

    const total = Number(modelResponse.headers.get('content-length') ?? 0);
    if (modelResponse.body && total > 0) {
      const reader = modelResponse.body.getReader();
      const chunks: Uint8Array[] = [];
      let loaded = 0;
      for (;;) {
        const step = await reader.read();
        if (step.done) break;
        chunks.push(step.value);
        loaded += step.value.byteLength;
        report((loaded / total) * 100);
      }
      const blob = new Blob(chunks as BlobPart[], { type: 'application/octet-stream' });
      await cache.put(VOICE_MODEL_URL, new Response(blob, { headers: modelResponse.headers }));
    } else {
      await cache.put(VOICE_MODEL_URL, modelResponse.clone());
      report(100);
    }
    store.set({ state: 'ready', progress: 100 });
    return true;
  } catch (error) {
    store.set({
      state: 'error',
      progress: null,
      message: error instanceof Error ? error.message : 'download-failed',
    });
    return false;
  }
}

/** Remove the downloaded voice (frees ~۶۳ مگابایت) and stop the engine. */
export async function deletePiperVoice(): Promise<void> {
  try {
    if (typeof caches !== 'undefined') {
      await caches.delete(VOICE_CACHE);
      await caches.delete(AUDIO_CACHE);
    }
  } catch {
    // storage unavailable — nothing to delete
  }
  enginePromise = null;
  engine = null;
  aiAudioMemory.clear();
  usePiperDownload.getState().set({ state: 'idle', progress: null, message: '' });
}

/** Fetch with a Cache-API fallback: cache first, then network. */
async function fetchCached(cache: Cache | null, url: string): Promise<Response | null> {
  try {
    const hit = cache ? await cache.match(url) : null;
    if (hit && hit.ok) return hit;
    const response = await fetch(url);
    if (response.ok && cache) await cache.put(url, response.clone());
    return response.ok ? response : null;
  } catch {
    return null;
  }
}

/* ------------------------------------------------------------------ */
/* Engine loading                                                      */
/* ------------------------------------------------------------------ */

let enginePromise: Promise<PiperEngine | null> | null = null;
let engine: { session: OrtSession; config: PiperVoiceConfig; phonemize: PhonemizeModule; idToPhoneme: Record<number, string> } | null =
  null;

/** text → blob URL of the rendered WAV (instant replays). */
const aiAudioMemory = new Map<string, string>();
const inFlight = new Map<string, Promise<string | null>>();

function rememberUrl(text: string, url: string): string {
  if (aiAudioMemory.size >= AUDIO_MEMORY_CAP) {
    const oldest = aiAudioMemory.keys().next().value;
    if (oldest !== undefined) aiAudioMemory.delete(oldest);
  }
  aiAudioMemory.set(text, url);
  return url;
}

/** Load the classic-script emscripten glue and return its factory. */
function loadPhonemizeFactory(): Promise<PhonemizeFactory | null> {
  return new Promise((resolve) => {
    const existing = (window as unknown as { createPiperPhonemize?: PhonemizeFactory }).createPiperPhonemize;
    if (existing) {
      resolve(existing);
      return;
    }
    const script = document.createElement('script');
    script.src = `${ENGINE_GH}${PHONEMIZE_JS}`;
    script.async = true;
    const timer = window.setTimeout(() => resolve(null), 20_000);
    script.onload = () => {
      window.clearTimeout(timer);
      resolve((window as unknown as { createPiperPhonemize?: PhonemizeFactory }).createPiperPhonemize ?? null);
    };
    script.onerror = () => {
      window.clearTimeout(timer);
      resolve(null);
    };
    document.head.appendChild(script);
  });
}

async function buildEngine(): Promise<PiperEngine | null> {
  const voiceCache = await cacheOpen(VOICE_CACHE);
  const [config, model] = await Promise.all([
    fetchCached(voiceCache, VOICE_CONFIG_URL),
    fetchCached(voiceCache, VOICE_MODEL_URL),
  ]);
  if (!config || !model) return null;
  const voiceConfig: unknown = await config.json();
  if (!isVoiceConfig(voiceConfig)) return null;
  const modelUrl = URL.createObjectURL(await model.blob());

  const ort: OrtModule | null = await import('onnxruntime-web')
    .then((m) => m as unknown as OrtModule)
    .catch(() => null);
  if (!ort) return null;
  ort.env.wasm.wasmPaths = ORT_WASM_BASE;
  ort.env.wasm.numThreads = 1; // GitHub Pages has no COOP/COEP → single-thread
  ort.env.wasm.proxy = false;

  const factory = await loadPhonemizeFactory();
  if (!factory) return null;

  const engineCache = await cacheOpen('hamyar-piper-engine');
  const [wasmResponse, dataResponse] = await Promise.all([
    fetchCached(engineCache, `${ENGINE_GH}${PHONEMIZE_WASM}`),
    fetchCached(engineCache, `${ENGINE_GH}${PHONEMIZE_DATA}`),
  ]);
  if (!wasmResponse || !dataResponse) return null;
  const wasmUrl = URL.createObjectURL(await wasmResponse.blob());
  const dataUrl = URL.createObjectURL(await dataResponse.blob());

  let callback: ((data: string) => void) | null = null;
  const module = await factory({
    print: (data: string) => {
      callback?.(data);
      callback = null;
    },
    printErr: () => {}, // progress chatter from the phonemizer — ignored
    locateFile: (url: string) => {
      if (url.endsWith('.wasm')) return wasmUrl;
      if (url.endsWith('.data')) return dataUrl;
      return url;
    },
  }).catch(() => null);
  if (!module) return null;

  let session: OrtSession;
  try {
    session = await ort.InferenceSession.create(modelUrl);
  } catch {
    return null;
  }

  engine = { session, config: voiceConfig, phonemize: module, idToPhoneme: invertPhonemeMap(voiceConfig.phoneme_id_map) };

  return {
    sampleRate: voiceConfig.audio.sample_rate,
    async phonemize(text: string): Promise<{ phoneme_ids: number[] }> {
      return new Promise((resolve, reject) => {
        callback = (data: string) => {
          try {
            const parsed: unknown = JSON.parse(data);
            const ids = (parsed as { phoneme_ids?: unknown }).phoneme_ids;
            if (Array.isArray(ids) && ids.every((n) => typeof n === 'number')) {
              resolve({ phoneme_ids: ids });
              return;
            }
            reject(new Error('bad-phoneme-json'));
          } catch (e) {
            reject(e instanceof Error ? e : new Error('phonemize-failed'));
          }
        };
        try {
          module.callMain([
            '-l',
            voiceConfig.espeak.voice,
            '--input',
            JSON.stringify([{ text }]),
            '--espeak_data',
            '/espeak-ng-data',
          ]);
        } catch (e) {
          reject(e instanceof Error ? e : new Error('phonemize-crashed'));
        }
      });
    },
    async infer(phonemeIds: number[]): Promise<Float32Array> {
      const { Tensor } = ort.InferenceSession;
      const feeds: Record<string, unknown> = {
        input: new Tensor('int64', BigInt64Array.from(phonemeIds.map((n) => BigInt(n))), [1, phonemeIds.length]),
        input_lengths: new Tensor('int64', BigInt64Array.from([BigInt(phonemeIds.length)]), [1]),
        scales: new Tensor('float32', new Float32Array([voiceConfig.inference.noise_scale, voiceConfig.inference.length_scale, voiceConfig.inference.noise_w]), [3]),
      };
      if (Object.keys(voiceConfig.speaker_id_map).length > 0) {
        feeds.sid = new Tensor('int64', BigInt64Array.from([BigInt(0)]), [1]);
      }
      const result = await session.run(feeds);
      return result.output.data;
    },
  };
}

/** Narrowly validate the voice config JSON (never trust a download). */
function isVoiceConfig(value: unknown): value is PiperVoiceConfig {
  if (value === null || typeof value !== 'object') return false;
  const v = value as Partial<PiperVoiceConfig>;
  return (
    typeof v.audio?.sample_rate === 'number' &&
    typeof v.espeak?.voice === 'string' &&
    typeof v.inference?.noise_scale === 'number' &&
    typeof v.inference?.length_scale === 'number' &&
    typeof v.inference?.noise_w === 'number' &&
    typeof v.num_speakers === 'number' &&
    v.phoneme_id_map !== undefined &&
    typeof v.phoneme_id_map === 'object'
  );
}

/** Get (and memoize) the engine, or null when it cannot start. */
function getEngine(): Promise<PiperEngine | null> {
  if (!isPiperEngineSupported()) return Promise.resolve(null);
  if (!enginePromise) enginePromise = buildEngine().catch(() => null);
  return enginePromise;
}

/* ------------------------------------------------------------------ */
/* Public synthesis API                                                */
/* ------------------------------------------------------------------ */

/** Total failures since last success — after 2, rest until next reload. */
let synthFailures = 0;

/**
 * Synthesize Persian text with the open-source Piper voice. Resolves a
 * playable blob URL, or null when Piper is unavailable (voice not
 * downloaded, engine failed, offline caches empty). Results are cached
 * (memory → Cache API) so replays are instant and free forever.
 */
export async function synthesizePiper(text: string, timeoutMs = 15_000): Promise<string | null> {
  const clean = text.trim();
  if (!clean || !isPiperEngineSupported() || synthFailures >= 2) return null;

  const memo = aiAudioMemory.get(clean);
  if (memo) return memo;
  const running = inFlight.get(clean);
  if (running) return running;

  const job = (async (): Promise<string | null> => {
    const cache = await cacheOpen(AUDIO_CACHE);
    try {
      if (cache) {
        const hit = await cache.match(`https://hamyar.local/piper/${encodeURIComponent(clean)}`);
        if (hit && hit.ok) return rememberUrl(clean, URL.createObjectURL(await hit.blob()));
      }

      const eng = await getEngine();
      if (!eng) return null;
      const phonemes = await eng.phonemize(clean);
      const pcm = await eng.infer(phonemes.phoneme_ids);
      const wav = pcmToWavBytes(pcm, eng.sampleRate);
      const blob = new Blob([wav], { type: 'audio/wav' });
      const url = rememberUrl(clean, URL.createObjectURL(blob));
      synthFailures = 0;
      if (cache) {
        await cache.put(`https://hamyar.local/piper/${encodeURIComponent(clean)}`, new Response(blob));
      }
      return url;
    } catch {
      synthFailures += 1;
      return null;
    }
  })();

  inFlight.set(clean, job);
  try {
    return await Promise.race([
      job,
      new Promise<null>((resolve) => setTimeout(() => resolve(null), timeoutMs)),
    ]);
  } finally {
    inFlight.delete(clean);
  }
}

/** Pre-warm status for the settings UI (used right after enabling). */
export async function piperReadyForSpeech(): Promise<boolean> {
  if (!isPiperEngineSupported()) return false;
  return isPiperVoiceReady();
}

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
 *   Mana-TTS project (MIT), ~۶۱ مگابایت. Since v1.6.0 the voice, the
 *   phonemizer build AND the onnxruntime WASM all ship INSIDE this
 *   repository (public/models/piper/, public/models/ort/) and are served
 *   same-origin by GitHub Pages — Hugging Face, the upstream host,
 *   refuses Iranian IPs, which is exactly why the old remote-only
 *   download («دانلود و سیو») never worked there. The upstream URLs stay
 *   as silent fallbacks only.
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

/** Primary source: the same-origin copy shipped in the repository. */
const VOICE_REPO_BASE = `${import.meta.env.BASE_URL}models/piper/`;
/** Upstream host — silent fallback only (it blocks Iranian IPs). */
const VOICE_FALLBACK_BASE = 'https://huggingface.co/MahtaFetrat/Mana-Persian-Piper/resolve/main/';
/** Canonical Cache-API keys — ALWAYS the repository URL, so one stored
 * copy is found no matter which source delivered the bytes. */
const VOICE_CONFIG_URL = `${VOICE_REPO_BASE}${VOICE_ID}.onnx.json`;
const VOICE_MODEL_URL = `${VOICE_REPO_BASE}${VOICE_ID}.onnx`;
const VOICE_CONFIG_FALLBACK_URL = `${VOICE_FALLBACK_BASE}${VOICE_ID}.onnx.json`;
const VOICE_MODEL_FALLBACK_URL = `${VOICE_FALLBACK_BASE}${VOICE_ID}.onnx`;
/** Approximate download size shown to parents before they opt in. */
export const PIPER_VOICE_SIZE_MB = 61;

/**
 * Exported for tests: the download must try the same-origin repository
 * copy FIRST and only then the remote upstream.
 */
export const PIPER_VOICE_SOURCES = {
  config: [VOICE_CONFIG_URL, VOICE_CONFIG_FALLBACK_URL],
  model: [VOICE_MODEL_URL, VOICE_MODEL_FALLBACK_URL],
} as const;

const ENGINE_GH = 'https://cdn.jsdelivr.net/gh/DavidCks/piper-wasm@main/build/';
const ENGINE_GH_FALLBACK = 'https://raw.githubusercontent.com/DavidCks/piper-wasm/main/build/';
/** Repository copy of the phonemizer build (public/models/piper/). */
const ENGINE_REPO_BASE = `${import.meta.env.BASE_URL}models/piper/`;
const PHONEMIZE_JS = 'piper_phonemize.js';
const PHONEMIZE_WASM = 'piper_phonemize.wasm';
const PHONEMIZE_DATA = 'piper_phonemize.data';
/** onnxruntime-web WASM binaries — repository copy first
 * (public/models/ort/), npm CDN as fallback. ort fetches these itself
 * from the configured prefix. */
const ORT_WASM_REPO_BASE = `${import.meta.env.BASE_URL}models/ort/`;
const ORT_WASM_CDN_FALLBACK = 'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.20.1/dist/';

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
    create(uri: string | ArrayBufferView | ArrayBuffer): Promise<OrtSession>;
  };
  /** In onnxruntime-web the Tensor CLASS lives on the top-level ort
   * namespace — NOT on InferenceSession (reading it from there yields
   * undefined → «$ is not a constructor» at inference time). */
  Tensor: OrtTensor;
}
interface OrtModule {
  env: OrtNamespace['env'];
  InferenceSession: OrtNamespace['InferenceSession'];
  Tensor: OrtNamespace['Tensor'];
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

/* ------------------------------------------------------------------ */
/* Stall-guarded fetching                                              */
/* ------------------------------------------------------------------ */

/** Abort a transfer once it stops making progress for this long. */
const FETCH_STALL_MS = 20_000;

/** A fetch that can self-cancel when the transfer stops moving. */
interface GuardedResponse {
  response: Response;
  /** Re-arm the watchdog — call for every body chunk that arrives. */
  touch: () => void;
  /** Cancel the watchdog (all bytes are already in memory). */
  stop: () => void;
}

/**
 * fetch whose transfer self-cancels when nothing arrives within `stallMs`
 * (neither the response headers nor any further body bytes). On the
 * throttled mobile networks this app actually runs on, a stalled ۶۱MB
 * voice download used to sit at «در حال دانلود… ۰٪» forever — now it
 * becomes an honest, retryable error state instead of a silent hang.
 */
async function fetchStallGuarded(url: string, stallMs: number): Promise<GuardedResponse | null> {
  const controller = new AbortController();
  let timer = 0;
  const arm = (): void => {
    window.clearTimeout(timer);
    timer = window.setTimeout(() => controller.abort(), stallMs);
  };
  arm();
  try {
    const response = await fetch(url, { signal: controller.signal });
    if (!response.ok) {
      window.clearTimeout(timer);
      return null;
    }
    return { response, touch: arm, stop: () => window.clearTimeout(timer) };
  } catch {
    window.clearTimeout(timer);
    return null;
  }
}

/** Read a response body into one buffer, touching the stall guard per chunk. */
async function responseToArrayBuffer(response: Response, touch?: () => void): Promise<ArrayBuffer> {
  if (!response.body || !touch) return response.arrayBuffer();
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  for (;;) {
    const step = await reader.read();
    if (step.done) break;
    chunks.push(step.value);
    touch();
  }
  const bytes = new Blob(chunks as BlobPart[]);
  chunks.length = 0; // free the raw chunks before the final copy
  return bytes.arrayBuffer();
}

/** Try each source in order; resolve the first OK response (or null). */
async function fetchFirst(urls: readonly string[]): Promise<Response | null> {
  for (const url of urls) {
    const guard = await fetchStallGuarded(url, FETCH_STALL_MS);
    if (guard) {
      guard.stop();
      return guard.response;
    }
  }
  return null;
}

/**
 * Download the voice once into the Cache API. Streams progress 0..100.
 * The same-origin repository copy is tried first; the upstream HF host
 * is a silent fallback. Resolves true only when BOTH files are stored;
 * never throws.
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
    // Each source is fetched with a stall guard: a transfer that stops
    // moving for FETCH_STALL_MS aborts itself and the NEXT source (the
    // upstream fallback) gets its own fresh attempt.
    let configResponse: Response | null = null;
    for (const url of PIPER_VOICE_SOURCES.config) {
      const guard = await fetchStallGuarded(url, FETCH_STALL_MS);
      if (guard) {
        guard.stop(); // tiny JSON — headers imply the body follows at once
        configResponse = guard.response;
        break;
      }
    }
    if (!configResponse) throw new Error('config-unreachable');
    await cache.put(VOICE_CONFIG_URL, configResponse.clone());

    let modelGuard: GuardedResponse | null = null;
    for (const url of PIPER_VOICE_SOURCES.model) {
      const guard = await fetchStallGuarded(url, FETCH_STALL_MS);
      if (guard) {
        modelGuard = guard;
        break;
      }
    }
    if (!modelGuard) throw new Error('model-unreachable');

    const modelResponse = modelGuard.response;
    const total = Number(modelResponse.headers.get('content-length') ?? 0);
    if (modelResponse.body && total > 0) {
      const reader = modelResponse.body.getReader();
      const chunks: Uint8Array[] = [];
      let loaded = 0;
      for (;;) {
        const step = await reader.read(); // the watchdog aborts this read on a stall
        if (step.done) break;
        chunks.push(step.value);
        loaded += step.value.byteLength;
        modelGuard.touch();
        report((loaded / total) * 100);
      }
      modelGuard.stop(); // all bytes in memory — no abort needed during the write
      const blob = new Blob(chunks as BlobPart[], { type: 'application/octet-stream' });
      chunks.length = 0; // free the raw bytes before the (slow) cache write
      await cache.put(VOICE_MODEL_URL, new Response(blob, { headers: modelResponse.headers }));
    } else {
      modelGuard.stop();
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

/** Remove the downloaded voice (frees ~۶۱ مگابایت) and stop the engine. */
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
  engineFailedAt = 0;
  engine = null;
  for (const url of aiAudioMemory.values()) {
    try {
      URL.revokeObjectURL(url);
    } catch {
      // already revoked
    }
  }
  aiAudioMemory.clear();
  inFlight.clear();
  usePiperDownload.getState().set({ state: 'idle', progress: null, message: '' });
}

/**
 * Fetch with a Cache-API fallback: any cached copy first, then each
 * source in order (repository copy, then upstream). Successful bytes
 * are always stored under the FIRST (canonical) URL so later lookups
 * find them regardless of which source served them. Network transfers
 * carry a stall guard; the returned wrapper lets the caller keep the
 * guard alive while the body is being read.
 */
async function fetchCachedGuarded(cache: Cache | null, urls: readonly string[]): Promise<GuardedResponse | null> {
  try {
    for (const url of urls) {
      const hit = cache ? await cache.match(url) : null;
      if (hit && hit.ok) {
        return { response: hit, touch: () => {}, stop: () => {} };
      }
    }
    for (const url of urls) {
      const guard = await fetchStallGuarded(url, FETCH_STALL_MS);
      if (guard) {
        try {
          if (cache) await cache.put(urls[0], guard.response.clone());
        } catch {
          // storage full — the in-memory copy still works for this session
        }
        return guard;
      }
    }
    return null;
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
/** When the last engine build failed — a rebuild is allowed after a cooldown. */
let engineFailedAt = 0;
/** After a failed build, wait this long before a new utterance may retry. */
const ENGINE_RETRY_AFTER_MS = 60_000;

/** text → blob URL of the rendered WAV (instant replays). */
const aiAudioMemory = new Map<string, string>();
const inFlight = new Map<string, Promise<string | null>>();

function rememberUrl(text: string, url: string): string {
  if (aiAudioMemory.size >= AUDIO_MEMORY_CAP) {
    const oldest = aiAudioMemory.keys().next().value;
    if (oldest !== undefined) {
      const oldUrl = aiAudioMemory.get(oldest);
      aiAudioMemory.delete(oldest);
      // Each entry is a rendered WAV (potentially megabytes) — actually
      // releasing the evicted blob is what keeps long sessions from
      // slowly filling the renderer's memory.
      if (oldUrl && oldUrl !== url) {
        try {
          URL.revokeObjectURL(oldUrl);
        } catch {
          // already revoked
        }
      }
    }
  }
  aiAudioMemory.set(text, url);
  return url;
}

/**
 * Load the classic-script emscripten glue and return its factory.
 * The repository copy is tried first, then the upstream CDNs.
 */
function loadPhonemizeFactory(): Promise<PhonemizeFactory | null> {
  return new Promise((resolve) => {
    const existing = (window as unknown as { createPiperPhonemize?: PhonemizeFactory }).createPiperPhonemize;
    if (existing) {
      resolve(existing);
      return;
    }
    const sources = [`${ENGINE_REPO_BASE}${PHONEMIZE_JS}`, `${ENGINE_GH}${PHONEMIZE_JS}`, `${ENGINE_GH_FALLBACK}${PHONEMIZE_JS}`];
    const script = document.createElement('script');
    script.async = true;
    const timer = window.setTimeout(() => resolve(null), 20_000);
    script.onload = () => {
      window.clearTimeout(timer);
      resolve((window as unknown as { createPiperPhonemize?: PhonemizeFactory }).createPiperPhonemize ?? null);
    };
    script.onerror = () => {
      // This source is unreachable — try the next one, else give up.
      const next = sources.indexOf(script.src) + 1;
      if (next < sources.length) {
        script.src = sources[next];
      } else {
        window.clearTimeout(timer);
        resolve(null);
      }
    };
    script.src = sources[0];
    document.head.appendChild(script);
  });
}

async function buildEngine(): Promise<PiperEngine | null> {
  const voiceCache = await cacheOpen(VOICE_CACHE);
  const [configGuard, modelGuard] = await Promise.all([
    fetchCachedGuarded(voiceCache, PIPER_VOICE_SOURCES.config),
    fetchCachedGuarded(voiceCache, PIPER_VOICE_SOURCES.model),
  ]);
  if (!configGuard || !modelGuard) return null;
  const voiceConfig: unknown = await configGuard.response.json();
  configGuard.stop();
  if (!isVoiceConfig(voiceConfig)) return null;
  // The weights as ONE typed buffer (not a blob URL): with the proxy
  // worker, ort hands the bytes straight to its worker — no second fetch,
  // no cross-context blob-URL quirks.
  const modelBuffer = new Uint8Array(await responseToArrayBuffer(modelGuard.response, modelGuard.touch));
  modelGuard.stop();

  const ort: OrtModule | null = await import('onnxruntime-web')
    .then((m) => m as unknown as OrtModule)
    .catch(() => null);
  if (!ort) return null;
  // GitHub Pages has no COOP/COEP → single thread. PROXY FIRST: with
  // env.wasm.proxy the session init (۶۱MB into the WASM heap) and EVERY
  // later synthesis run inside ort's own worker — the main thread (and
  // the whole UI) no longer freezes, which was the «هنگ کردن پس از
  // دانلود فایل صوتی» bug. The in-page (blocking) mode stays as the
  // automatic fallback for browsers/contexts that refuse the proxy.
  ort.env.wasm.numThreads = 1;

  const factory = await loadPhonemizeFactory();
  if (!factory) return null;

  const engineCache = await cacheOpen('hamyar-piper-engine');
  const [wasmGuard, dataGuard] = await Promise.all([
    fetchCachedGuarded(engineCache, [`${ENGINE_REPO_BASE}${PHONEMIZE_WASM}`, `${ENGINE_GH}${PHONEMIZE_WASM}`, `${ENGINE_GH_FALLBACK}${PHONEMIZE_WASM}`]),
    fetchCachedGuarded(engineCache, [`${ENGINE_REPO_BASE}${PHONEMIZE_DATA}`, `${ENGINE_GH}${PHONEMIZE_DATA}`, `${ENGINE_GH_FALLBACK}${PHONEMIZE_DATA}`]),
  ]);
  if (!wasmGuard || !dataGuard) return null;
  const wasmUrl = URL.createObjectURL(new Blob([await responseToArrayBuffer(wasmGuard.response, wasmGuard.touch)]));
  const dataUrl = URL.createObjectURL(new Blob([await responseToArrayBuffer(dataGuard.response, dataGuard.touch)]));
  wasmGuard.stop();
  dataGuard.stop();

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

  let session: OrtSession | null = null;
  for (const proxy of [true, false]) {
    ort.env.wasm.proxy = proxy;
    for (const base of [ORT_WASM_REPO_BASE, ORT_WASM_CDN_FALLBACK]) {
      ort.env.wasm.wasmPaths = base;
      try {
        session = await ort.InferenceSession.create(modelBuffer);
        break;
      } catch {
        // This proxy/prefix combination failed (rare) — the next one gets a try.
      }
    }
    if (session) break;
  }
  if (!session) return null;
  // The engine module has already fetched the wasm + data by now — the
  // temporary object URLs are no longer needed.
  try {
    URL.revokeObjectURL(wasmUrl);
    URL.revokeObjectURL(dataUrl);
  } catch {
    // nothing to revoke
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
      const { Tensor } = ort;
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

/**
 * Get (and memoize) the engine, or null when it cannot start. A FAILED
 * build no longer sticks forever: the promise is dropped so a later
 * utterance (after a short cooldown) may rebuild it — previously one
 * unlucky build (flaky network at launch) silently disabled the open-
 * source voice until the next full page reload.
 */
function getEngine(): Promise<PiperEngine | null> {
  if (!isPiperEngineSupported()) return Promise.resolve(null);
  if (enginePromise) return enginePromise;
  if (engineFailedAt && Date.now() - engineFailedAt < ENGINE_RETRY_AFTER_MS) {
    return Promise.resolve(null);
  }
  const building = buildEngine().catch(() => null);
  enginePromise = building.then((result) => {
    if (result) return result;
    engineFailedAt = Date.now();
    enginePromise = null; // allow a later retry
    return null;
  });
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

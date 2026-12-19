/**
 * «مغز محلی» — the in-browser open-source LLM engine (WebLLM + Qwen3).
 *
 * This is the heart of the user's proposed free architecture: the tutor
 * brain runs ON THE DEVICE via WebGPU, powered by **Qwen3-0.6B** (Apache-
 * 2.0 open weights) compiled by **WebLLM/MLC** to WebGPU+WASM. Consequences:
 *
 *   - 100% FREE — no API, no key, no «low balance», no rate limit;
 *   - OFFLINE — after the one-time download (~۳۳۵MB) WebLLM keeps the
 *     weights in the browser Cache API, so the tutor works with the
 *     internet off, exactly like the rest of the app;
 *   - PRIVATE — nothing leaves the device: no fetch is made at all
 *     during generation;
 *   - MODERN — WebGPU inference with MLC's prebuilt quantized kernels.
 *
 * v1.5.0 — «مدل داخل مخزن»: the weights ship INSIDE this repository
 * (public/models/qwen3-0.6b-q4f16_1/) and are served SAME-ORIGIN by
 * GitHub Pages, together with the WebGPU model library (.wasm). This
 * removes the Hugging Face dependency entirely — huggingface.co blocks
 * Iranian IPs, so for the app's real users the stock prebuilt URLs never
 * worked reliably. The stock prebuilt (HF CDN) remains an automatic
 * fallback purely for resilience. WebLLM caches whichever copy it loads
 * in its own browser cache; the service worker deliberately never
 * double-caches these files (see vite.config.ts).
 *
 * The engine is a dynamic import, so the ~2MB WebLLM runtime never lands
 * in the app's initial bundle; the weights download ONLY when the parent
 * explicitly opts in from تنظیمات (respects school data budgets). A
 * child's tap can NEVER start a download — the tutor chat uses
 * ensureLocalEngine(), which resolves null when no copy is cached.
 *
 * Chain position: this engine is the PRIMARY tutor brain once ready; the
 * free Pollinations cloud remains the automatic fallback (services/tutor.ts).
 */

import { create } from 'zustand';
import type { MLCEngineInterface, ModelRecord } from '@mlc-ai/web-llm';
import type { AiChatMessage } from './ai';
import { withTimeout } from '../utils/async';

/**
 * The WebLLM RUNTIME loads lazily from jsDelivr (the same pattern as the
 * Piper WASM engine) so the ~6MB library never enters the app's precache
 * bundle; the npm package stays in devDependencies for TYPES only.
 * The ~۳۳۵MB model weights live in WebLLM's own browser cache.
 */
const WEBLLM_RUNTIME_URL = 'https://cdn.jsdelivr.net/npm/@mlc-ai/web-llm@0.2.89/+esm';

type WebLlmModule = typeof import('@mlc-ai/web-llm');

/** Load the WebLLM module: CDN in the app, the (mocked) package in tests. */
function loadWebLlm(): Promise<WebLlmModule> {
  const specifier =
    import.meta.env?.MODE === 'test' ? '@mlc-ai/web-llm' : WEBLLM_RUNTIME_URL;
  return import(/* @vite-ignore */ specifier) as Promise<WebLlmModule>;
}

/* ------------------------------------------------------------------ */
/* Model selection                                                     */
/* ------------------------------------------------------------------ */

/** Primary: the smallest Qwen3 (Apache-2.0), 4-bit/fp16 MLC build. */
export const LOCAL_MODEL_PRIMARY = 'Qwen3-0.6B-q4f16_1-MLC';
/** Fallback brain for devices where the primary prebuilt is unavailable. */
export const LOCAL_MODEL_FALLBACK = 'Qwen2.5-0.5B-Instruct-q4f16_1-MLC';

/**
 * The honest, MEASURED download size of the vendored weights
 * (du -sh public/models/qwen3-0.6b-q4f16_1 → ~۳۴۲MB; the 9 shards +
 * tokenizer + wasm lib are ~335MiB of payloads).
 */
export const LOCAL_MODEL_SIZE_HINT_MB = 335;

/** Vendored weight directory inside the repository (public/…). */
const MODEL_DIR = 'models/qwen3-0.6b-q4f16_1';
/** The WebGPU model library, vendored next to the weights. */
const MODEL_LIB_FILE = 'Qwen3-0.6B-q4f16_1_cs1k-webgpu.wasm';
/** Same-origin module worker that runs the whole engine (see public/…). */
const ENGINE_WORKER_FILE = 'webllm-engine-worker.js';
/** If the worker (or its CDN runtime import) is not up after this long, fall back. */
const WORKER_START_TIMEOUT_MS = 20_000;

function engineWorkerUrl(): string {
  const base: string = import.meta.env?.BASE_URL ?? '/';
  return `${base}${ENGINE_WORKER_FILE}`;
}

/** Same-origin base URL of the vendored weights (BASE_URL = '/pwa-hamyardabestani/' on Pages). */
function vendoredModelUrl(): string {
  const base: string = import.meta.env?.BASE_URL ?? '/';
  const origin = base.endsWith('/') ? base.slice(0, -1) : base;
  return `${origin}/${MODEL_DIR}`;
}

/**
 * The prebuilt record for LOCAL_MODEL_PRIMARY with its URLs overridden to
 * the repository copies. Everything else (overrides, VRAM hint, …) is
 * kept from the stock entry so the engine behaves identically.
 * When the stock list is unavailable (tests, CDN shape changes), a
 * minimal record with the same contract is built.
 */
async function vendoredModelRecord(webllm: WebLlmModule): Promise<ModelRecord> {
  const url = vendoredModelUrl();
  const stock = webllm.prebuiltAppConfig?.model_list?.find(
    (m) => m.model_id === LOCAL_MODEL_PRIMARY,
  );
  if (!stock) {
    return {
      model: url,
      model_id: LOCAL_MODEL_PRIMARY,
      model_lib: `${url}/${MODEL_LIB_FILE}`,
      low_resource_required: true,
      overrides: { context_window_size: 4096 },
    };
  }
  return { ...stock, model: url, model_lib: `${url}/${MODEL_LIB_FILE}` };
}

/** True when the VENDORED (repository) copy is fully cached on the device. */
async function isVendoredCopyCached(webllm: WebLlmModule, record: ModelRecord): Promise<boolean> {
  try {
    return await webllm.hasModelInCache(record.model_id, { model_list: [record] });
  } catch {
    return false;
  }
}

/** True when the STOCK (Hugging Face) prebuilt copy is cached (old installs). */
async function isStockCopyCached(webllm: WebLlmModule): Promise<boolean> {
  try {
    return await webllm.hasModelInCache(LOCAL_MODEL_PRIMARY);
  } catch {
    return false;
  }
}

/** True when this device exposes WebGPU (required by WebLLM). */
export function isWebGpuAvailable(): boolean {
  if (import.meta.env?.MODE === 'test') return false; // tests never load models
  if (typeof navigator === 'undefined') return false;
  return 'gpu' in navigator && navigator.gpu !== undefined && navigator.gpu !== null;
}

/** Cached result of the async adapter probe (null = not probed yet). */
let webGpuProbeResult: boolean | null = null;

/**
 * HONEST WebGPU support check. `isWebGpuAvailable()` only sees whether the
 * `navigator.gpu` OBJECT exists — on several real devices/headless contexts
 * it exists but `requestAdapter()` resolves null, and the parent would be
 * offered a doomed ~۳۳۵MB download that fails after minutes («هنگ کردن /
 * آماده‌سازی نشد» reports). This probes the actual GPU adapter ONCE and
 * remembers the answer for the whole session.
 */
export async function probeWebGpuSupport(): Promise<boolean> {
  if (!isWebGpuAvailable()) {
    webGpuProbeResult = false;
    return false;
  }
  if (webGpuProbeResult !== null) return webGpuProbeResult;
  try {
    const gpu = (navigator as unknown as { gpu?: { requestAdapter(): Promise<unknown> } }).gpu;
    const adapter = gpu ? await gpu.requestAdapter() : null;
    webGpuProbeResult = adapter !== null && adapter !== undefined;
  } catch {
    webGpuProbeResult = false;
  }
  return webGpuProbeResult;
}

/* ------------------------------------------------------------------ */
/* Status store (mirrors the Piper voice download store)               */
/* ------------------------------------------------------------------ */

export type LocalLlmState = 'unsupported' | 'idle' | 'loading' | 'ready' | 'error';

interface LocalLlmStore {
  state: LocalLlmState;
  /** 0..100 weight-download progress (null while not loading). */
  progress: number | null;
  /** Raw MLC progress text (English, kept short for the UI). */
  message: string;
  /** True when the load has made no progress for a long while. */
  stalled: boolean;
  set: (patch: Partial<Omit<LocalLlmStore, 'set'>>) => void;
}

export const useLocalLlm = create<LocalLlmStore>((set) => ({
  state: 'idle',
  progress: null,
  message: '',
  stalled: false,
  set: (patch) => set(patch),
}));

/* ------------------------------------------------------------------ */
/* Stall watchdog (honest feedback for a frozen download)               */
/* ------------------------------------------------------------------ */

/** Show the «stalled» hint after this much time without any progress. */
const STALL_AFTER_MS = 90_000;
const STALL_CHECK_INTERVAL_MS = 15_000;

let lastProgressAt = 0;
let stallTimer: number | null = null;

function noteProgress(): void {
  lastProgressAt = Date.now();
  if (useLocalLlm.getState().stalled) useLocalLlm.getState().set({ stalled: false });
}

function startStallWatch(): void {
  stopStallWatch();
  lastProgressAt = Date.now();
  stallTimer = window.setInterval(() => {
    if (Date.now() - lastProgressAt > STALL_AFTER_MS) {
      useLocalLlm.getState().set({ stalled: true });
    }
  }, STALL_CHECK_INTERVAL_MS);
}

function stopStallWatch(): void {
  if (stallTimer !== null) {
    window.clearInterval(stallTimer);
    stallTimer = null;
  }
}

/* ------------------------------------------------------------------ */
/* Engine lifecycle                                                    */
/* ------------------------------------------------------------------ */

let enginePromise: Promise<MLCEngineInterface> | null = null;
let engine: MLCEngineInterface | null = null;
/** The dedicated worker running the engine (null on the classic path). */
let engineWorker: Worker | null = null;
/** Set once loading failed, so callers fail fast instead of re-downloading. */
let lastError: string | null = null;

/** True when the weights are cached and the engine can start (or has). */
export async function isLocalModelReady(): Promise<boolean> {
  if (!isWebGpuAvailable()) return false;
  if (engine !== null) return true;
  try {
    const webllm = await loadWebLlm();
    const record = await vendoredModelRecord(webllm);
    return (await isVendoredCopyCached(webllm, record)) || (await isStockCopyCached(webllm));
  } catch {
    return false;
  }
}

/**
 * Get the running engine WITHOUT ever downloading anything. This is the
 * only path the tutor chat uses: if the parent has not downloaded the
 * model yet, it resolves null immediately and the free cloud brain takes
 * over — a child's tap must NEVER start a ~۳۳۵MB transfer.
 */
export async function ensureLocalEngine(): Promise<MLCEngineInterface | null> {
  if (engine !== null) return engine;
  if (lastError !== null) return null; // fail fast until resetLocalLlmError()
  if (!isWebGpuAvailable()) {
    useLocalLlm.getState().set({ state: 'unsupported' });
    return null;
  }
  try {
    const webllm = await loadWebLlm();
    const record = await vendoredModelRecord(webllm);
    const vendoredCached = await isVendoredCopyCached(webllm, record);
    const stockCached = vendoredCached ? false : await isStockCopyCached(webllm);
    if (!vendoredCached && !stockCached) return null; // not downloaded yet
  } catch {
    return null;
  }
  return startEngine();
}

/**
 * The explicit تنظیمات opt-in: download the weights once (with progress)
 * and leave the engine ready. Resolves true only on success; never throws.
 */
export async function downloadLocalModel(): Promise<boolean> {
  resetLocalLlmError();
  const instance = await startEngine();
  return instance !== null;
}

/**
 * Create the engine INSIDE a dedicated worker: the ~۳۳۵MB weight download,
 * the tokenizer load, the GPU shader compilation and every generation step
 * then run OFF the main thread — the UI (and the download progress bar)
 * stay responsive, which was the «هنگ کردن مغز محلی» bug. Resolves null
 * when the worker path cannot start (old WebView, blocked CDN, no Worker
 * support) — the caller then falls back to the classic in-page engine.
 */
async function workerEngineAttempt(
  webllm: WebLlmModule,
  record: ModelRecord,
  useVendored: boolean,
  onProgress: (progress: number, text: string) => void,
): Promise<MLCEngineInterface | null> {
  if (typeof Worker === 'undefined') return null;
  let worker: Worker | null = null;
  try {
    worker = new Worker(engineWorkerUrl(), { type: 'module' });
    const w = worker;
    return await new Promise<MLCEngineInterface>((resolve, reject) => {
      let sawProgress = false;
      const watchdog = window.setTimeout(() => {
        if (!sawProgress) reject(new Error('worker-start-timeout'));
      }, WORKER_START_TIMEOUT_MS);
      const onWorkerError = (): void => reject(new Error('worker-start-failed'));
      w.addEventListener('error', onWorkerError);
      const engineConfig = {
        ...(useVendored ? { appConfig: { model_list: [record] } } : {}),
        initProgressCallback: (r: { progress: number; text: string }) => {
          // First progress event ⇒ the worker is alive and talking; the
          // start deadline no longer applies (the download itself may
          // legitimately take many minutes).
          sawProgress = true;
          window.clearTimeout(watchdog);
          noteProgress();
          onProgress(r.progress, r.text);
        },
      };
      webllm.CreateWebWorkerMLCEngine(w, LOCAL_MODEL_PRIMARY, engineConfig).then(
        (created) => {
          window.clearTimeout(watchdog);
          w.removeEventListener('error', onWorkerError);
          engineWorker = w; // remembered so «حذف مدل» can free it too
          resolve(created);
        },
        (err: unknown) => {
          window.clearTimeout(watchdog);
          reject(err instanceof Error ? err : new Error(String(err)));
        },
      );
    });
  } catch {
    try {
      worker?.terminate();
    } catch {
      // already dead
    }
    return null;
  }
}

/**
 * Create the engine from the copy the device already holds (never a
 * download); with no cached copy, the VENDORED weights are downloaded —
 * this path is reached only through the explicit تنظیمات opt-in.
 * In web-llm 0.2.x the engine resolves the string model id against
 * `engineConfig.appConfig`: passing our config selects the vendored
 * (repository) URLs, passing no config selects the stock prebuilt
 * (Hugging Face). If the chosen source fails (deploy without the files,
 * blocked CDN, …) the other source is tried exactly once.
 *
 * The WORKER engine is always tried first (the anti-freeze fix); this
 * classic in-page path is the fallback for environments that refuse it.
 */
async function createEngine(
  webllm: WebLlmModule,
  record: ModelRecord,
  onProgress: (progress: number, text: string) => void,
): Promise<MLCEngineInterface> {
  const vendoredConfig = {
    appConfig: { model_list: [record] },
    initProgressCallback: (r: { progress: number; text: string }) => {
      noteProgress();
      onProgress(r.progress, r.text);
    },
  };
  const stockConfig = {
    initProgressCallback: (r: { progress: number; text: string }) => {
      noteProgress();
      onProgress(r.progress, r.text);
    },
  };
  const vendoredCached = await isVendoredCopyCached(webllm, record);
  const stockCached = vendoredCached ? false : await isStockCopyCached(webllm);
  // Prefer the copy the device ALREADY holds; with nothing cached,
  // download the vendored (repository) weights.
  const vendoredFirst = vendoredCached || !stockCached;

  if (typeof Worker !== 'undefined') {
    const inWorker = await workerEngineAttempt(webllm, record, vendoredFirst, onProgress);
    if (inWorker) return inWorker;
    const inWorkerFallback = await workerEngineAttempt(webllm, record, !vendoredFirst, onProgress);
    if (inWorkerFallback) return inWorkerFallback;
    // fall through to the classic in-page engine
  }
  try {
    return await webllm.CreateMLCEngine(LOCAL_MODEL_PRIMARY, vendoredFirst ? vendoredConfig : stockConfig);
  } catch {
    return await webllm.CreateMLCEngine(LOCAL_MODEL_PRIMARY, vendoredFirst ? stockConfig : vendoredConfig);
  }
}

/** Create (or join) the engine-start promise; stores its progress. */
function startEngine(): Promise<MLCEngineInterface | null> {
  if (engine !== null) return Promise.resolve(engine);
  if (enginePromise === null) {
    enginePromise = (async (): Promise<MLCEngineInterface> => {
      const webllm = await loadWebLlm();
      const record = await vendoredModelRecord(webllm);
      useLocalLlm.getState().set({ state: 'loading', progress: 0, message: '', stalled: false });
      startStallWatch();
      const created = await createEngine(webllm, record, (progress, text) => {
        useLocalLlm.getState().set({
          state: 'loading',
          progress: Math.round(Math.max(0, Math.min(1, progress)) * 100),
          message: text.slice(0, 140),
        });
      });
      stopStallWatch();
      engine = created;
      useLocalLlm.getState().set({ state: 'ready', progress: 100, message: '', stalled: false });
      return created;
    })().catch((error: unknown) => {
      enginePromise = null;
      stopStallWatch();
      lastError = error instanceof Error ? `${error.name}: ${error.message}` : 'engine-load-failed';
      useLocalLlm.getState().set({ state: 'error', progress: null, message: lastError });
      throw error;
    });
  }
  return enginePromise.catch(() => null);
}

/** Clear the sticky failure so a retry (e.g. after freeing storage) works. */
export function resetLocalLlmError(): void {
  lastError = null;
  stopStallWatch();
  useLocalLlm.getState().set({ state: 'idle', progress: null, message: '', stalled: false });
}

/* ------------------------------------------------------------------ */
/* Qwen3 <think> stripping                                             */
/* ------------------------------------------------------------------ */

/**
 * Qwen3 emits a reasoning trace inside <think>…</think> before the final
 * answer. A child must never see it. Also collapses the leftover blank
 * lines the tags leave behind.
 */
export function stripThinkingTrace(text: string): string {
  return text
    .replace(/<think>[\s\S]*?<\/think>/g, '')
    .replace(/<\/?think>/g, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/* ------------------------------------------------------------------ */
/* Tutor generation                                                    */
/* ------------------------------------------------------------------ */

/**
 * Generation guard so a slow device cannot burn minutes on one reply.
 * Uses the SHARED, regression-tested utils/async withTimeout (the former
 * local copy cleared its own timer on creation, so the timeout never
 * fired — a hung generation blocked the cloud fallback forever).
 */
const GENERATION_TIMEOUT_MS = 60_000;
/** Generous budget: if Qwen3 emits a <think> trace it is stripped below. */
const MAX_COMPLETION_TOKENS = 400;

/**
 * One tutor turn on the DEVICE. Returns null on any failure (caller falls
 * back to the free cloud brain). Never throws; never touches the network.
 * Note: WebLLM's create() has no abort signal — a timed-out generation
 * may still finish in the background, but the caller has already moved on.
 */
export async function localTutorReply(
  history: readonly AiChatMessage[],
  systemPrompt: string,
): Promise<string | null> {
  const instance = await ensureLocalEngine();
  if (!instance) return null;
  try {
    const messages = [
      { role: 'system' as const, content: systemPrompt },
      ...history.slice(-13),
    ];
    const completion = await withTimeout(
      instance.chat.completions.create({
        messages,
        temperature: 0.8,
        max_tokens: MAX_COMPLETION_TOKENS,
      }),
      GENERATION_TIMEOUT_MS,
      'generation-timeout',
    );
    const content = completion.choices[0]?.message?.content;
    if (typeof content !== 'string') return null;
    const clean = stripThinkingTrace(content);
    return clean || null;
  } catch {
    return null;
  }
}

/**
 * Remove the model from the browser Cache API and free the storage
 * (the تنظیمات «حذف مدل» action). The engine is torn down first, then
 * BOTH the vendored (repository) copy and any old stock (Hugging Face)
 * copy are purged, so «حذف» always truly frees the space.
 */
export async function deleteLocalModel(): Promise<void> {
  try {
    if (engine !== null) {
      await engine.unload();
    }
  } catch {
    // engine already gone
  }
  engine = null;
  enginePromise = null;
  lastError = null;
  stopStallWatch();
  try {
    engineWorker?.terminate();
  } catch {
    // already terminated
  }
  engineWorker = null;
  try {
    const webllm = await loadWebLlm();
    const record = await vendoredModelRecord(webllm);
    await webllm
      .deleteModelAllInfoInCache(record.model_id, { model_list: [record] })
      .catch(() => undefined);
    await webllm.deleteModelAllInfoInCache(record.model_id).catch(() => undefined);
  } catch {
    // nothing cached, or storage unavailable
  }
  useLocalLlm.getState().set({ state: 'idle', progress: null, message: '', stalled: false });
}

/** Test-only: reset every module-internal handle. */
export function _resetLocalLlmForTests(): void {
  engine = null;
  enginePromise = null;
  lastError = null;
  stopStallWatch();
  try {
    engineWorker?.terminate();
  } catch {
    // already terminated
  }
  engineWorker = null;
  useLocalLlm.getState().set({ state: 'idle', progress: null, message: '', stalled: false });
}

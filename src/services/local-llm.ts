/**
 * «مغز محلی» — the in-browser open-source LLM engine (WebLLM + Qwen3).
 *
 * This is the heart of the user's proposed free architecture: the tutor
 * brain runs ON THE DEVICE via WebGPU, powered by **Qwen3-0.6B** (Apache-
 * 2.0 open weights) compiled by **WebLLM/MLC** to WebGPU+WASM. Consequences:
 *
 *   - 100% FREE — no API, no key, no «low balance», no rate limit;
 *   - OFFLINE — after the one-time download (~۵۰۰MB) WebLLM keeps the
 *     weights in the browser Cache API, so the tutor works with the
 *     internet off, exactly like the rest of the app;
 *   - PRIVATE — nothing leaves the device: no fetch is made at all
 *     during generation;
 *   - MODERN — WebGPU inference with MLC's prebuilt quantized kernels.
 *
 * The engine is a dynamic import, so the ~2MB WebLLM runtime never lands
 * in the app's initial bundle; the weights download ONLY when the parent
 * explicitly opts in from تنظیمات (respects school data budgets).
 *
 * Chain position: this engine is the PRIMARY tutor brain once ready; the
 * free Pollinations cloud remains the automatic fallback (services/tutor.ts).
 */

import { create } from 'zustand';
import type { MLCEngineInterface } from '@mlc-ai/web-llm';
import type { AiChatMessage } from './ai';

/**
 * The WebLLM RUNTIME loads lazily from jsDelivr (the same pattern as the
 * Piper WASM engine) so the ~6MB library never enters the app's precache
 * bundle; the npm package stays in devDependencies for TYPES only.
 * The ~۵۰۰MB model weights live in WebLLM's own browser cache.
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

/** The honest download size hint shown in تنظیمات (approximate, in MB). */
export const LOCAL_MODEL_SIZE_HINT_MB = 500;

/** True when this device exposes WebGPU (required by WebLLM). */
export function isWebGpuAvailable(): boolean {
  if (import.meta.env?.MODE === 'test') return false; // tests never load models
  if (typeof navigator === 'undefined') return false;
  return 'gpu' in navigator && navigator.gpu !== undefined && navigator.gpu !== null;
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
  set: (patch: Partial<Omit<LocalLlmStore, 'set'>>) => void;
}

export const useLocalLlm = create<LocalLlmStore>((set) => ({
  state: 'idle',
  progress: null,
  message: '',
  set: (patch) => set(patch),
}));

/* ------------------------------------------------------------------ */
/* Engine lifecycle                                                    */
/* ------------------------------------------------------------------ */

let enginePromise: Promise<MLCEngineInterface> | null = null;
let engine: MLCEngineInterface | null = null;
/** Set once loading failed, so callers fail fast instead of re-downloading. */
let lastError: string | null = null;

/** True when the weights are cached and the engine can start (or has). */
export async function isLocalModelReady(): Promise<boolean> {
  if (!isWebGpuAvailable()) return false;
  if (engine !== null) return true;
  try {
    const webllm = await loadWebLlm();
    return await webllm.hasModelInCache(LOCAL_MODEL_PRIMARY);
  } catch {
    return false;
  }
}

/**
 * Get the running engine WITHOUT ever downloading anything. This is the
 * only path the tutor chat uses: if the parent has not downloaded the
 * model yet, it resolves null immediately and the free cloud brain takes
 * over — a child's tap must NEVER start a ~۵۰۰MB transfer.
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
    if (!(await webllm.hasModelInCache(LOCAL_MODEL_PRIMARY))) return null; // not downloaded yet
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

/** Create (or join) the engine-start promise; stores its progress. */
function startEngine(): Promise<MLCEngineInterface | null> {
  if (engine !== null) return Promise.resolve(engine);
  if (enginePromise === null) {
    enginePromise = (async (): Promise<MLCEngineInterface> => {
      const webllm = await loadWebLlm();
      useLocalLlm.getState().set({ state: 'loading', progress: 0, message: '' });
      const created = await webllm.CreateMLCEngine(LOCAL_MODEL_PRIMARY, {
        initProgressCallback: (report) => {
          useLocalLlm.getState().set({
            state: 'loading',
            progress: Math.round(Math.max(0, Math.min(1, report.progress)) * 100),
            message: report.text.slice(0, 140),
          });
        },
      });
      engine = created;
      useLocalLlm.getState().set({ state: 'ready', progress: 100, message: '' });
      return created;
    })().catch((error: unknown) => {
      enginePromise = null;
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
  useLocalLlm.getState().set({ state: 'idle', progress: null, message: '' });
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

/** Generation guard so a slow device cannot burn minutes on one reply. */
const GENERATION_TIMEOUT_MS = 60_000;
/** Generous budget: if Qwen3 emits a <think> trace it is stripped below. */
const MAX_COMPLETION_TOKENS = 400;

/** Race a task against a hard timeout (WebLLM's create() has no signal). */
function withTimeout<T>(task: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | null = null;
  try {
    return Promise.race([
      task,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error('generation-timeout')), ms);
      }),
    ]);
  } finally {
    if (timer !== null) clearTimeout(timer);
  }
}

/**
 * One tutor turn on the DEVICE. Returns null on any failure (caller falls
 * back to the free cloud brain). Never throws; never touches the network.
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
 * (the تنظیمات «حذف مدل» action). The engine is torn down first.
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
  try {
    const webllm = await loadWebLlm();
    await webllm.deleteModelAllInfoInCache(LOCAL_MODEL_PRIMARY);
  } catch {
    // nothing cached, or storage unavailable
  }
  useLocalLlm.getState().set({ state: 'idle', progress: null, message: '' });
}

/** Test-only: reset every module-internal handle. */
export function _resetLocalLlmForTests(): void {
  engine = null;
  enginePromise = null;
  lastError = null;
  useLocalLlm.getState().set({ state: 'idle', progress: null, message: '' });
}

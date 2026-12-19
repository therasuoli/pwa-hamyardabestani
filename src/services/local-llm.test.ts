import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  LOCAL_MODEL_FALLBACK,
  LOCAL_MODEL_PRIMARY,
  _resetLocalLlmForTests,
  deleteLocalModel,
  ensureLocalEngine,
  isLocalModelReady,
  isWebGpuAvailable,
  localTutorReply,
  resetLocalLlmError,
  stripThinkingTrace,
  useLocalLlm,
} from './local-llm';

/**
 * The local brain contract: WebLLM+Qwen3 stays OUT of tests (the WebGPU
 * engine is device-only by design), the module NEVER throws, and the
 * Qwen3 <think> trace never reaches a child.
 */

// The dynamic import must resolve to a controlled stub everywhere.
// v1.5.0: the module reads `prebuiltAppConfig.model_list` to build the
// vendored (repository) model record, so the stub must export it —
// Vitest's strict mock namespace THROWS on any unexported property read.
vi.mock('@mlc-ai/web-llm', () => ({
  hasModelInCache: vi.fn(async () => false),
  deleteModelAllInfoInCache: vi.fn(async () => undefined),
  CreateMLCEngine: vi.fn(),
  prebuiltAppConfig: {
    model_list: [
      {
        model: 'https://huggingface.co/Qwen/Qwen3-0.6B/resolve/main/',
        model_id: 'Qwen3-0.6B-q4f16_1-MLC',
        model_lib:
          'https://huggingface.co/Qwen/Qwen3-0.6B/resolve/main/Qwen3-0.6B-q4f16_1_cs1k-webgpu.wasm',
        low_resource_required: true,
        overrides: { context_window_size: 4096 },
      },
    ],
  },
}));

describe('model constants', () => {
  it('pins the Apache-2.0 Qwen3 brain and its fallback', () => {
    expect(LOCAL_MODEL_PRIMARY).toBe('Qwen3-0.6B-q4f16_1-MLC');
    expect(LOCAL_MODEL_FALLBACK).toBe('Qwen2.5-0.5B-Instruct-q4f16_1-MLC');
  });
});

describe('stripThinkingTrace', () => {
  it('removes the full Qwen3 reasoning block', () => {
    const raw = '<think>باید درباره ستاره‌ها فکر کنم…</think>ستاره‌ها خودشان نور ندارند.';
    expect(stripThinkingTrace(raw)).toBe('ستاره‌ها خودشان نور ندارند.');
  });

  it('removes stray unclosed think tags too', () => {
    expect(stripThinkingTrace('</think>پاسخ نهایی')).toBe('پاسخ نهایی');
    expect(stripThinkingTrace('<think>نیمه‌کاره')).toBe('نیمه‌کاره');
  });

  it('collapses the blank lines the tags leave behind', () => {
    expect(stripThinkingTrace('سلام\n\n\n\nدوست من')).toBe('سلام\n\nدوست من');
  });

  it('keeps a clean answer untouched', () => {
    expect(stripThinkingTrace('دو زاویه قائمه هرکدام ۹۰ درجه‌اند.')).toBe(
      'دو زاویه قائمه هرکدام ۹۰ درجه‌اند.',
    );
  });
});

describe('device gating (test environment has no WebGPU)', () => {
  beforeEach(() => {
    _resetLocalLlmForTests();
  });

  it('reports WebGPU as unavailable in tests', () => {
    expect(isWebGpuAvailable()).toBe(false);
  });

  it('ensureLocalEngine resolves null and flags «unsupported» — never throws', async () => {
    expect(await ensureLocalEngine()).toBeNull();
    expect(useLocalLlm.getState().state).toBe('unsupported');
  });

  it('isLocalModelReady is false without WebGPU even if the cache lied', async () => {
    expect(await isLocalModelReady()).toBe(false);
  });

  it('localTutorReply resolves null without ever throwing', async () => {
    await expect(
      localTutorReply([{ role: 'user', content: 'سلام' }], 'تو دانشیار هستی.'),
    ).resolves.toBeNull();
  });

  it('resetLocalLlmError returns the store to idle', () => {
    useLocalLlm.getState().set({ state: 'error', message: 'x' });
    resetLocalLlmError();
    expect(useLocalLlm.getState().state).toBe('idle');
    expect(useLocalLlm.getState().message).toBe('');
  });
});

describe('deleteLocalModel', () => {
  it('clears the model cache through WebLLM and resets the store', async () => {
    useLocalLlm.getState().set({ state: 'ready', progress: 100, message: 'old' });
    const webllm = await import('@mlc-ai/web-llm');
    await deleteLocalModel();
    expect(webllm.deleteModelAllInfoInCache).toHaveBeenCalledWith('Qwen3-0.6B-q4f16_1-MLC');
    expect(useLocalLlm.getState().state).toBe('idle');
    expect(useLocalLlm.getState().progress).toBeNull();
  });
});

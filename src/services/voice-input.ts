/**
 * «پرسش گفتاری» — the child SPEAKS a question, the browser transcribes it
 * offline (Transformers.js + Whisper-tiny-fa).
 *
 * This is the second pillar of the proposed open-source stack:
 * **Transformers.js** (Hugging Face, Apache-2.0) runs
 * **onnx-community/whisper-tiny-fa-ONNX** (Apache-2.0 — Whisper-tiny
 * fine-tuned on Common Voice for PERSIAN) entirely on the device via
 * ONNX Runtime Web. The Web Speech recognition API is unavailable or
 * Google-gated on many Android browsers, so this local model fills a real
 * gap for six-year-olds who cannot type yet.
 *
 * Cost: nothing. After the one-time ~۴۰MB download the model lives in the
 * browser «transformers-cache», so it works offline like every other part
 * of the app. Privacy: audio NEVER leaves the device — recording and
 * inference are 100% local.
 *
 * Everything is a dynamic import, so transformers.js (~2MB runtime) never
 * lands in the initial bundle and never loads until the parent taps the
 * microphone.
 */

import { create } from 'zustand';

/**
 * The Transformers.js RUNTIME loads lazily from jsDelivr (the official
 * CDN usage the Hugging Face docs recommend) so the ~6MB library never
 * enters the app's precache bundle; the npm package stays in
 * devDependencies for TYPES only. Model weights live in the browser
 * «transformers-cache» after their one-time ~۴۰MB download.
 */
const TRANSFORMERS_RUNTIME_URL = 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2';

type TransformersModule = typeof import('@huggingface/transformers');

/** Load transformers.js: CDN in the app, the (mocked) package in tests. */
function loadTransformers(): Promise<TransformersModule> {
  const specifier =
    import.meta.env?.MODE === 'test' ? '@huggingface/transformers' : TRANSFORMERS_RUNTIME_URL;
  return import(/* @vite-ignore */ specifier) as Promise<TransformersModule>;
}

/** Persian-adapted Whisper-tiny, ONNX, Apache-2.0 (onnx-community). */
export const VOICE_ASR_MODEL = 'onnx-community/whisper-tiny-fa-ONNX';

/** Whisper expects 16 kHz mono PCM. */
const TARGET_SAMPLE_RATE = 16_000;
/** Kid questions are short; a hard cap keeps memory and latency sane. */
const MAX_RECORD_MS = 15_000;
/** First run may download the model; later runs are cached and fast. */
const TRANSCRIBE_TIMEOUT_MS = 120_000;

/* ------------------------------------------------------------------ */
/* Status store                                                        */
/* ------------------------------------------------------------------ */

export type VoiceInputState = 'unsupported' | 'idle' | 'recording' | 'transcribing' | 'error';

interface VoiceInputStore {
  state: VoiceInputState;
  /** 0..100 aggregate model-download progress (null when not downloading). */
  modelProgress: number | null;
  message: string;
  set: (patch: Partial<Omit<VoiceInputStore, 'set'>>) => void;
}

export const useVoiceInput = create<VoiceInputStore>((set) => ({
  state: 'idle',
  modelProgress: null,
  message: '',
  set: (patch) => set(patch),
}));

/** True when this device can record + decode audio at all. */
export function isVoiceInputSupported(): boolean {
  if (import.meta.env?.MODE === 'test') return false; // tests never touch media
  if (typeof navigator === 'undefined') return false;
  const media = (navigator as Navigator).mediaDevices;
  return (
    typeof media?.getUserMedia === 'function' &&
    typeof MediaRecorder !== 'undefined' &&
    typeof AudioContext !== 'undefined'
  );
}

/* ------------------------------------------------------------------ */
/* PURE audio helpers (unit-tested, no browser APIs)                   */
/* ------------------------------------------------------------------ */

/** Mixdown N channels to mono by averaging. */
export function mixToMono(channels: readonly Float32Array[]): Float32Array {
  if (channels.length === 0) return new Float32Array(0);
  if (channels.length === 1) return channels[0];
  const length = channels[0].length;
  const mono = new Float32Array(length);
  for (let i = 0; i < length; i += 1) {
    let sum = 0;
    for (const channel of channels) sum += channel[i] ?? 0;
    mono[i] = sum / channels.length;
  }
  return mono;
}

/** Deterministic linear resampler (native decode rate → 16 kHz). */
export function resampleLinear(data: Float32Array, fromRate: number, toRate: number): Float32Array {
  if (fromRate === toRate || data.length === 0) return data;
  const ratio = fromRate / toRate;
  const outLength = Math.max(1, Math.floor(data.length / ratio));
  const out = new Float32Array(outLength);
  for (let i = 0; i < outLength; i += 1) {
    const position = i * ratio;
    const left = Math.floor(position);
    const right = Math.min(left + 1, data.length - 1);
    const fraction = position - left;
    out[i] = data[left] * (1 - fraction) + data[right] * fraction;
  }
  return out;
}

/**
 * Clean a Whisper transcript into a child's question: Persian ی/ک, no
 * zero-width noise, trimmed, single spaces. Returns '' for silence.
 */
export function cleanTranscript(raw: string): string {
  return raw
    .replace(/ي/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/[\u200b-\u200f\u0640]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/* ------------------------------------------------------------------ */
/* Recorder + ASR engine                                               */
/* ------------------------------------------------------------------ */

interface AsrPipeline {
  (audio: Float32Array): Promise<{ text?: string } | Array<{ text?: string }>>;
}

let recorder: MediaRecorder | null = null;
let recorderStream: MediaStream | null = null;
let recorderChunks: Blob[] = [];
let autoStopTimer: number | null = null;
let asrPromise: Promise<AsrPipeline | null> | null = null;

function pickRecorderMime(): string | undefined {
  if (typeof MediaRecorder === 'undefined' || typeof MediaRecorder.isTypeSupported !== 'function') {
    return undefined;
  }
  const candidates = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus'];
  return candidates.find((type) => MediaRecorder.isTypeSupported(type));
}

/** Lazily create (and cache) the local Whisper-fa pipeline. Never throws. */
async function ensureAsrPipeline(): Promise<AsrPipeline | null> {
  if (asrPromise !== null) return asrPromise;
  asrPromise = (async (): Promise<AsrPipeline | null> => {
    const { pipeline } = await loadTransformers();
    const asr = await pipeline('automatic-speech-recognition', VOICE_ASR_MODEL, {
      dtype: 'q8',
      device: 'wasm',
      progress_callback: (info: { status?: string; progress?: number }) => {
        if (info.status === 'progress_total' && typeof info.progress === 'number') {
          useVoiceInput.getState().set({ modelProgress: Math.round(info.progress) });
        }
      },
    });
    return asr as unknown as AsrPipeline;
  })().catch((error: unknown) => {
    asrPromise = null;
    useVoiceInput.getState().set({
      state: 'error',
      modelProgress: null,
      message: error instanceof Error ? error.message.slice(0, 140) : 'asr-load-failed',
    });
    return null;
  });
  return asrPromise;
}

function stopTracks(): void {
  recorderStream?.getTracks().forEach((track) => track.stop());
  recorderStream = null;
}

/** Begin recording the child's question. Resolves false when impossible. */
export async function startVoiceRecording(): Promise<boolean> {
  if (!isVoiceInputSupported()) {
    useVoiceInput.getState().set({ state: 'unsupported' });
    return false;
  }
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const mimeType = pickRecorderMime();
    const instance = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
    recorderChunks = [];
    instance.ondataavailable = (event) => {
      if (event.data.size > 0) recorderChunks.push(event.data);
    };
    instance.start();
    recorder = instance;
    recorderStream = stream;
    useVoiceInput.getState().set({ state: 'recording', message: '' });
    // Hard cap: a six-year-old holding the mic cannot OOM the device.
    autoStopTimer = window.setTimeout(() => void stopVoiceRecordingAndTranscribe(), MAX_RECORD_MS);
    return true;
  } catch (error) {
    useVoiceInput.getState().set({
      state: 'error',
      message: error instanceof Error ? error.name : 'mic-denied',
    });
    return false;
  }
}

/**
 * True when a recording session is live (drives the pulsing mic button).
 */
export function isVoiceRecording(): boolean {
  return recorder !== null && recorder.state === 'recording';
}

/** Abort the session without transcribing (the «لغو» path). */
export function cancelVoiceRecording(): void {
  if (autoStopTimer !== null) {
    window.clearTimeout(autoStopTimer);
    autoStopTimer = null;
  }
  try {
    if (recorder && recorder.state !== 'inactive') recorder.stop();
  } catch {
    // already stopped
  }
  recorder = null;
  stopTracks();
  recorderChunks = [];
  useVoiceInput.getState().set({ state: 'idle' });
}

/**
 * Stop recording, decode locally, resample to 16 kHz mono and transcribe
 * with the on-device Whisper-fa model. Resolves the cleaned Persian
 * question, or null on any failure. Never throws.
 */
export async function stopVoiceRecordingAndTranscribe(): Promise<string | null> {
  const instance = recorder;
  if (!instance || instance.state === 'inactive') {
    cancelVoiceRecording();
    return null;
  }
  if (autoStopTimer !== null) {
    window.clearTimeout(autoStopTimer);
    autoStopTimer = null;
  }
  recorder = null;

  const stopped = new Promise<void>((resolve) => {
    const previous = instance.onstop;
    instance.onstop = () => {
      previous?.call(instance, new Event('stop'));
      resolve();
    };
  });
  try {
    instance.stop();
  } catch {
    // already stopped
  }
  stopTracks();
  await stopped;
  const chunks = recorderChunks;
  recorderChunks = [];
  if (chunks.length === 0) {
    useVoiceInput.getState().set({ state: 'idle' });
    return null;
  }

  useVoiceInput.getState().set({ state: 'transcribing', message: '' });
  try {
    const blob = new Blob(chunks as BlobPart[], { type: instance.mimeType || 'audio/webm' });
    const asr = await withTimeout(ensureAsrPipeline(), TRANSCRIBE_TIMEOUT_MS);
    if (!asr) return null;

    const pcm = await decodeToMono16k(blob);
    if (pcm.length === 0) {
      useVoiceInput.getState().set({ state: 'idle' });
      return null;
    }
    const output = await withTimeout(asr(pcm), TRANSCRIBE_TIMEOUT_MS);
    const text = Array.isArray(output) ? (output[0]?.text ?? '') : (output.text ?? '');
    const question = cleanTranscript(typeof text === 'string' ? text : '');
    useVoiceInput.getState().set({ state: 'idle', modelProgress: null });
    return question || null;
  } catch (error) {
    useVoiceInput.getState().set({
      state: 'error',
      modelProgress: null,
      message: error instanceof Error ? error.message.slice(0, 140) : 'transcribe-failed',
    });
    return null;
  }
}

async function withTimeout<T>(task: Promise<T>, ms: number): Promise<T> {
  let timer: number | null = null;
  try {
    return await Promise.race([
      task,
      new Promise<never>((_, reject) => {
        timer = window.setTimeout(() => reject(new Error('timeout')), ms);
      }),
    ]);
  } finally {
    if (timer !== null) window.clearTimeout(timer);
  }
}

/** Decode any recorded container to 16 kHz mono PCM (fully local). */
async function decodeToMono16k(blob: Blob): Promise<Float32Array> {
  const buffer = await blob.arrayBuffer();
  const context = new AudioContext();
  try {
    const audio = await context.decodeAudioData(buffer);
    const channels: Float32Array[] = [];
    for (let c = 0; c < audio.numberOfChannels; c += 1) {
      channels.push(audio.getChannelData(c));
    }
    const mono = mixToMono(channels);
    return resampleLinear(mono, audio.sampleRate, TARGET_SAMPLE_RATE);
  } finally {
    void context.close();
  }
}

/** Remove the ASR model from the browser cache (frees ~۴۰MB). */
export async function deleteVoiceModel(): Promise<void> {
  asrPromise = null;
  try {
    if (typeof caches !== 'undefined') await caches.delete('transformers-cache');
  } catch {
    // storage unavailable
  }
  useVoiceInput.getState().set({ state: 'idle', modelProgress: null, message: '' });
}

/** Test-only: reset every module-internal handle. */
export function _resetVoiceInputForTests(): void {
  recorder = null;
  recorderStream = null;
  recorderChunks = [];
  autoStopTimer = null;
  asrPromise = null;
  useVoiceInput.getState().set({ state: 'idle', modelProgress: null, message: '' });
}

/*
 * همیار دبستانی — WebLLM engine worker (the «مغز محلی» anti-freeze fix).
 *
 * Runs the whole on-device brain (weight download, tokenizer, GPU shader
 * compile, generation) inside a dedicated worker so the UI thread NEVER
 * freezes — previously CreateMLCEngine ran in the page and the whole app
 * hung during the ~۳۳۵MB download/load. The handler below is the official
 * web-llm wiring: it owns an MLCEngine and relays every message between
 * the page and the engine.
 *
 * The runtime is imported from the same CDN the page uses (CacheFirst in
 * the service worker → works offline after the first use). If this import
 * fails, the page's watchdog detects the dead worker and transparently
 * falls back to the classic in-page engine.
 */
import { WebWorkerMLCEngineHandler } from 'https://cdn.jsdelivr.net/npm/@mlc-ai/web-llm@0.2.89/+esm';

const handler = new WebWorkerMLCEngineHandler();

self.onmessage = (msg) => {
  handler.onmessage(msg);
};

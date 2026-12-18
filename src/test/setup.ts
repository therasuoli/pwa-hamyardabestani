import '@testing-library/jest-dom/vitest';
import 'fake-indexeddb/auto';

/**
 * jsdom implements `new Audio()` but its play() only logs "Not implemented",
 * which spams test output. Provide a tiny stand-in so the audio service
 * resolves silently in component tests (the audio service itself has its
 * own dedicated tests with a fuller fake in src/services/audio.test.ts).
 */
class TestAudioStub {
  src: string;
  volume = 1;
  private listeners = new Map<string, Array<() => void>>();

  constructor(src: string) {
    this.src = src;
  }

  addEventListener(type: string, cb: () => void): void {
    if (!this.listeners.has(type)) this.listeners.set(type, []);
    this.listeners.get(type)!.push(cb);
  }

  play(): Promise<void> {
    // finish "playback" on the next microtask so sequences advance in tests
    queueMicrotask(() => {
      for (const cb of this.listeners.get('ended') ?? []) cb();
    });
    return Promise.resolve();
  }
}

if (typeof window !== 'undefined') {
  (window as unknown as { Audio: unknown }).Audio = TestAudioStub;

  // Node 22 exposes an experimental global localStorage that may be
  // unavailable when Vitest is run without --localstorage-file. It can
  // shadow jsdom's browser implementation, so explicitly use jsdom's
  // Storage object for tests that exercise persisted browser state.
  let storage: Storage;
  try {
    storage = window.localStorage;
    if (!storage) throw new Error('jsdom Storage unavailable');
  } catch {
    const values = new Map<string, string>();
    storage = {
      get length() {
        return values.size;
      },
      clear: () => values.clear(),
      getItem: (key) => values.get(key) ?? null,
      key: (index) => Array.from(values.keys())[index] ?? null,
      removeItem: (key) => void values.delete(key),
      setItem: (key, value) => void values.set(key, String(value)),
    };
  }

  Object.defineProperty(window, 'localStorage', { configurable: true, value: storage });
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: storage });
}

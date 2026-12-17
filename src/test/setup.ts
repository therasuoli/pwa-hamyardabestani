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
}

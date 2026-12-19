import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  _resetAiStateForTests,
  chatWithTutor,
  classifyAiFailure,
  isAiQuotaBlocked,
  lastAiFailureKind,
  parseChatText,
  resetAiQuotaBlock,
  secondsUntilNextFreeCall,
  setAiKey,
  getAiKey,
  FREE_INTERVAL_MS,
  type AiChatMessage,
} from './ai';

/**
 * The v1.3.0 free AI layer (Pollinations). Pins the contract that keeps
 * the app «کاملاً رایگان»: no key needed, self-gating on the 45s free
 * tier, honest failure kinds, and device-local-only key storage.
 */

const turn = (content: string): AiChatMessage => ({ role: 'user', content });

describe('classifyAiFailure', () => {
  it('maps HTTP 429 / 402 and limit messages to «rate»', () => {
    expect(classifyAiFailure(429, '')).toBe('rate');
    expect(classifyAiFailure(402, '')).toBe('rate');
    expect(classifyAiFailure(null, 'Free limit reached: 1 reply every 45 seconds')).toBe('rate');
    expect(classifyAiFailure(null, 'Too many requests')).toBe('rate');
  });

  it('maps auth errors to «auth»', () => {
    expect(classifyAiFailure(401, '')).toBe('auth');
    expect(classifyAiFailure(403, '')).toBe('auth');
    expect(classifyAiFailure(null, 'A valid API key is required')).toBe('auth');
  });

  it('maps network trouble to «network» and the rest to «unknown»', () => {
    expect(classifyAiFailure(null, new TypeError('fetch failed'))).toBe('network');
    expect(classifyAiFailure(500, 'server exploded')).toBe('unknown');
  });
});

describe('parseChatText', () => {
  it('returns plain text replies as-is (trimmed)', () => {
    expect(parseChatText('  سلام بچه‌ها!  ')).toBe('سلام بچه‌ها!');
    expect(parseChatText('')).toBeNull();
  });

  it('reads OpenAI-shaped JSON bodies', () => {
    const raw = JSON.stringify({ choices: [{ message: { content: 'پاسخ مدل' } }] });
    expect(parseChatText(raw)).toBe('پاسخ مدل');
  });

  it('rejects structured error bodies so they never reach a child', () => {
    expect(parseChatText(JSON.stringify({ error: { code: 'FREE_LIMIT' } }))).toBeNull();
  });
});

describe('chatWithTutor', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-19T10:00:00Z'));
    _resetAiStateForTests();
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
    _resetAiStateForTests();
  });

  function stubFetchOk(text: string): ReturnType<typeof vi.fn> {
    const fetchMock = vi.fn(async () => new Response(text, { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
    return fetchMock;
  }

  it('returns null without any network call when offline', async () => {
    vi.stubGlobal(
      'navigator',
      Object.defineProperty({}, 'onLine', { value: false, configurable: true }),
    );
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    expect(await chatWithTutor([turn('سلام')])).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
    expect(lastAiFailureKind()).toBe('network');
  });

  it('talks to Pollinations and then self-gates the next free call for 45s', async () => {
    const fetchMock = stubFetchOk('پاسخ رایگان');
    expect(await chatWithTutor([turn('یک معما بپرس')])).toBe('پاسخ رایگان');
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const body = JSON.parse(String(fetchMock.mock.calls[0][1].body)) as {
      model: string;
      messages: { role: string; content: string }[];
      private: boolean;
    };
    expect(body.model).toBe('openai-fast');
    expect(body.private).toBe(true);
    expect(body.messages.some((m) => m.role === 'system' && m.content.includes('معلم مهربان'))).toBe(true);

    // Within the free window: instant honest «rate» failure, NO request sent.
    expect(await chatWithTutor([turn('سوال دوم')])).toBeNull();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(lastAiFailureKind()).toBe('rate');
    expect(secondsUntilNextFreeCall()).toBeGreaterThan(0);
    expect(secondsUntilNextFreeCall()).toBeLessThanOrEqual(FREE_INTERVAL_MS / 1000);
  });

  it('a free key bypasses the gate and is sent as Bearer', async () => {
    const fetchMock = stubFetchOk('اول');
    await chatWithTutor([turn('سلام')]);
    setAiKey('sk_free_key');
    expect(await chatWithTutor([turn('دوباره')])).toBe('اول');
    expect(fetchMock).toHaveBeenCalledTimes(2);
    const headers = fetchMock.mock.calls[1][1].headers as Record<string, string>;
    expect(headers.Authorization).toBe('Bearer sk_free_key');
    expect(secondsUntilNextFreeCall()).toBe(0);
  });

  it('a 429 becomes an honest «rate» failure, a 401 blocks until reset', async () => {
    const rateMock = vi.fn(async () => new Response('Free limit reached', { status: 429 }));
    vi.stubGlobal('fetch', rateMock);
    expect(await chatWithTutor([turn('سلام')])).toBeNull();
    expect(lastAiFailureKind()).toBe('rate');
    expect(isAiQuotaBlocked()).toBe(false);

    vi.advanceTimersByTime(FREE_INTERVAL_MS + 1);
    const authMock = vi.fn(async () => new Response('unauthorized', { status: 401 }));
    vi.stubGlobal('fetch', authMock);
    expect(await chatWithTutor([turn('سلام')])).toBeNull();
    expect(lastAiFailureKind()).toBe('auth');
    expect(isAiQuotaBlocked()).toBe(true);

    resetAiQuotaBlock();
    expect(isAiQuotaBlocked()).toBe(false);
  });

  it('a network error resolves null with kind «network» (never throws)', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => Promise.reject(new TypeError('fetch failed'))));
    expect(await chatWithTutor([turn('سلام')])).toBeNull();
    expect(lastAiFailureKind()).toBe('network');
  });

  it('stores the key device-locally and clears it completely', () => {
    setAiKey('  sk_key  ');
    expect(getAiKey()).toBe('sk_key');
    setAiKey('');
    expect(getAiKey()).toBe('');
  });
});

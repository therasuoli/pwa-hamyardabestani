import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  _resetAiStateForTests,
  chatWithTutor,
  type AiChatMessage,
} from './ai';
import { _resetLocalLlmForTests } from './local-llm';
import { askTutor, groundTutorTurn } from './tutor';

/**
 * The tutor chain contract: the on-device brain (WebLLM/Qwen3) answers
 * whenever possible, the free cloud brain (Pollinations) is the fallback,
 * and both are grounded in the child's OFFICIAL textbook. Neither brain
 * may receive anything except the typed question.
 */

vi.mock('./local-llm', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./local-llm')>();
  return {
    ...actual,
    isWebGpuAvailable: vi.fn((): boolean => false),
    localTutorReply: vi.fn(
      async (_history: readonly AiChatMessage[], _systemPrompt: string): Promise<string | null> => null,
    ),
  };
});

import { isWebGpuAvailable, localTutorReply } from './local-llm';

const mockedLocalReply = vi.mocked(localTutorReply);
const mockedWebGpu = vi.mocked(isWebGpuAvailable);

const user = (content: string): AiChatMessage => ({ role: 'user', content });

describe('groundTutorTurn', () => {
  it('grounds a math question in the profile-grade math book', () => {
    const book = groundTutorTurn([user('مساحت مستطیل چطوره؟')], 4);
    expect(book).not.toBeNull();
    const found = book as NonNullable<typeof book>;
    expect(found.book.subject).toBe('math');
    expect(found.book.grade).toBe(4);
    expect(found.localPath).toContain('/books/grade-4/C405.pdf');
  });

  it('ignores the grounding when the question names no subject', () => {
    expect(groundTutorTurn([user('سلام خوبی؟')], 2)).toBeNull();
  });

  it('uses the LAST user turn for grounding', () => {
    const history = [
      user('معنی داستان چیست؟'),
      { role: 'assistant', content: 'پاسخ قبلی' } as AiChatMessage,
      user('جاذبه زمین چیست؟'),
    ];
    const book = groundTutorTurn(history, 3);
    const found = book as NonNullable<typeof book>;
    expect(found.book.subject).toBe('science');
  });
});

describe('askTutor', () => {
  beforeEach(() => {
    _resetAiStateForTests();
    _resetLocalLlmForTests();
    mockedLocalReply.mockReset();
    mockedLocalReply.mockImplementation(async () => null);
    mockedWebGpu.mockReset();
    mockedWebGpu.mockImplementation(() => false);
    vi.restoreAllMocks();
  });

  it('prefers the on-device brain and reports engine «local»', async () => {
    mockedWebGpu.mockImplementation(() => true);
    mockedLocalReply.mockImplementation(async () => 'پاسخ محلی آفلاین');
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    const answer = await askTutor([user('جاذبه چیست؟')], 3);

    expect(answer).not.toBeNull();
    const found = answer as NonNullable<typeof answer>;
    expect(found.engine).toBe('local');
    expect(found.reply).toBe('پاسخ محلی آفلاین');
    expect(found.book?.book.subject).toBe('science');
    // The cloud brain must not be touched at all.
    expect(fetchMock).not.toHaveBeenCalled();
    // The local brain got the textbook-grounded prompt.
    const [historyArg, promptArg] = mockedLocalReply.mock.calls[0];
    expect(promptArg).toContain('علوم تجربی (سوم)');
    expect(promptArg).toContain('مثل معلم');
    expect(historyArg[0].content).toBe('جاذبه چیست؟');
  });

  it('falls back to the free cloud brain when the local one fails', async () => {
    mockedWebGpu.mockImplementation(() => true);
    mockedLocalReply.mockImplementation(async () => null);
    const fetchMock: ReturnType<typeof vi.fn> = vi.fn(async () => new Response('پاسخ ابری', { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);

    const answer = await askTutor([user('معنی واژه دوست چیست؟')], 2);

    expect(answer).not.toBeNull();
    const found = answer as NonNullable<typeof answer>;
    expect(found.engine).toBe('cloud');
    expect(found.reply).toBe('پاسخ ابری');
    expect(found.book?.book.subject).toBe('farsi');
    // The grounding reached the cloud request too.
    const body = JSON.parse(String(fetchMock.mock.calls[0][1].body)) as {
      messages: { role: string; content: string }[];
    };
    const system = body.messages.find((m) => m.role === 'system')?.content ?? '';
    expect(system).toContain('فارسی (دوم)');
  });

  it('still works fully offline-shaped: no WebGPU → cloud only', async () => {
    const fetchMock: ReturnType<typeof vi.fn> = vi.fn(async () => new Response('سلام بچه‌ها!', { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
    const answer = await askTutor([user('سلام دانشیار')], null);
    expect(answer?.engine).toBe('cloud');
    expect(mockedLocalReply).not.toHaveBeenCalled();
  });

  it('returns null when both brains fail (never throws)', async () => {
    mockedWebGpu.mockImplementation(() => true);
    mockedLocalReply.mockImplementation(async () => null);
    vi.stubGlobal('fetch', vi.fn(async () => Promise.reject(new TypeError('fetch failed'))));
    const answer = await askTutor([user('سلام')], null);
    expect(answer).toBeNull();
  });

  it('answers nothing for an empty history', async () => {
    expect(await askTutor([], null)).toBeNull();
    expect(mockedLocalReply).not.toHaveBeenCalled();
  });

  it('the cloud brain keeps its 45s self-gate inside the chain', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-19T10:00:00Z'));
    try {
      const fetchMock = vi.fn(async () => new Response('اول', { status: 200 }));
      vi.stubGlobal('fetch', fetchMock);
      expect((await askTutor([user('سلام')], null))?.reply).toBe('اول');
      expect(await askTutor([user('دوباره')], null)).toBeNull();
      expect(fetchMock).toHaveBeenCalledTimes(1);
    } finally {
      vi.useRealTimers();
      _resetAiStateForTests();
    }
  });
});

describe('chatWithTutor systemSuffix', () => {
  it('appends the grounding suffix to the kid-safe system prompt', async () => {
    const fetchMock: ReturnType<typeof vi.fn> = vi.fn(async () => new Response('باشه', { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
    const reply = await chatWithTutor([user('سلام')], {
      systemSuffix: 'دانش‌آموز پایه دوم است.',
    });
    expect(reply).toBe('باشه');
    const body = JSON.parse(String(fetchMock.mock.calls[0][1].body)) as {
      messages: { role: string; content: string }[];
    };
    const system = body.messages.find((m) => m.role === 'system')?.content ?? '';
    expect(system).toContain('معلم مهربان');
    expect(system).toContain('دانش‌آموز پایه دوم است.');
    _resetAiStateForTests();
  });
});

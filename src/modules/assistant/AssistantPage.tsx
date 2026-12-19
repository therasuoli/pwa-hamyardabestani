import { useEffect, useRef, useState } from 'react';
import { chatWithTutor, isAiQuotaBlocked, lastAiFailureKind, isOnline, resetAiQuotaBlock, secondsUntilNextFreeCall, type AiChatMessage } from '../../services/ai';
import { cancelPersianSpeech, speakPersian } from '../../services/speech';
import { sfxTap } from '../../services/audio';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { SpeakerIcon } from '../../components/QuizRunner';
import { AiBadge, TabIcon } from '../../components/ui/TabIcon';

interface ChatEntry {
  role: 'user' | 'assistant';
  content: string;
}

const PRESET_QUESTIONS = [
  'یک داستان کوتاه درباره‌ی یک سنجاب بازیگوش بگو',
  'معنی واژه‌ی «دوست» چیست؟',
  'یک معمای ساده برای من بپرس',
  'با حرف «ب» یک جمله قشنگ بساز',
  'چرا ستاره‌ها شب می‌درخشند؟',
  'چهار قاعده‌ی بهداشت را بگو',
];

const MAX_HISTORY = 12;
const MAX_INPUT = 200;

/**
 * «دانشیار هوشمند» — a kid-safe Persian AI tutor, 100% free and open.
 *
 * Powered by the open-source Pollinations API (no key, no account, no
 * balance). The rest of the app is fully offline; this page is the one
 * place that uses the network, and it says so clearly. Nothing about the
 * child (profile, name, progress) is ever sent — only the typed questions.
 */
export function AssistantPage() {
  const [history, setHistory] = useState<ChatEntry[]>([]);
  const [input, setInput] = useState('');
  const [thinking, setThinking] = useState(false);
  const [failed, setFailed] = useState(false);
  /** Index of the message currently being spoken aloud (or null). */
  const [speakingIndex, setSpeakingIndex] = useState<number | null>(null);
  const online = isOnline();
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const mountedRef = useRef(true);

  useEffect(
    () => () => {
      mountedRef.current = false;
      cancelPersianSpeech();
    },
    [],
  );
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [history.length, thinking]);

  /** Speak a message aloud; the speaker buttons become a stop control. */
  async function speakReply(content: string, index: number) {
    setSpeakingIndex(index);
    await speakPersian(content);
    if (mountedRef.current) setSpeakingIndex(null);
  }

  function toggleSpeak(content: string, index: number) {
    sfxTap();
    if (speakingIndex === index) {
      cancelPersianSpeech();
      setSpeakingIndex(null);
    } else {
      void speakReply(content, index);
    }
  }

  async function send(text: string) {
    const question = text.trim();
    if (!question || thinking || !online) return;
    sfxTap();
    setFailed(false);
    setInput('');
    const next: ChatEntry[] = [
      ...history,
      { role: 'user' as const, content: question },
    ].slice(-MAX_HISTORY);
    setHistory(next);
    setThinking(true);
    const reply = await chatWithTutor(next.map((m): AiChatMessage => ({ role: m.role, content: m.content })));
    setThinking(false);
    if (reply) {
      const withReply = [...next, { role: 'assistant' as const, content: reply }].slice(-MAX_HISTORY);
      setHistory(withReply);
      // The tutor speaks its answer like a real teacher — no tap needed.
      void speakReply(reply, withReply.length - 1);
    } else {
      setFailed(true);
    }
  }

  return (
    <div>
      <div className="flex items-center gap-2">
        <h1 className="text-2xl font-black text-slate-800">دانشیار هوشمند</h1>
        <AiBadge className="h-6 w-6" textClass="text-[11px]" />
      </div>
      <p className="mt-1 text-slate-500">
        هر سوالی درباره‌ی درس‌ها داری بپرس — دانشیار با هوش مصنوعی جواب می‌دهد.
      </p>

      {!online && (
        <Card className="mt-3 bg-amber-50">
          <p className="text-sm font-bold text-accent">
            این بخش به اینترنت نیاز دارد. بقیه‌ی برنامه‌ها بدون اینترنت هم کار می‌کنند.
          </p>
        </Card>
      )}

      <Card className="mt-3">
        <p className="text-xs font-bold text-slate-400">
          فقط متن سؤال تو برای دانشیار فرستاده می‌شود؛ مشخصات و پیشرفت تو هرگز جایی نمی‌رود.
        </p>
      </Card>

      {/* Conversation */}
      <div className="mt-4 space-y-3">
        {history.length === 0 && (
          <Card className="text-center">
            <span
              className="mx-auto flex h-16 w-16 items-center justify-center rounded-3xl bg-gradient-to-br from-violet-600 via-primary to-indigo-500 text-white shadow-toy animate-float"
              aria-hidden="true"
            >
              <TabIcon name="assistant" className="h-8 w-8" />
            </span>
            <p className="mt-2 font-black text-slate-700">سلام! من دانشیار هوشمند هستم.</p>
            <p className="mt-1 text-sm text-slate-500">یکی از سؤال‌های آماده را بزن یا خودت بنویس.</p>
          </Card>
        )}

        {history.map((entry, i) => (
          <div key={i} className={entry.role === 'user' ? 'flex justify-start' : 'flex justify-end'}>
            <div
              className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-6 shadow-sm ${
                entry.role === 'user' ? 'bg-primary-soft text-slate-800' : 'bg-white text-slate-700 border border-slate-100'
              }`}
            >
              <p className="whitespace-pre-wrap">{entry.content}</p>
              {entry.role === 'assistant' && (
                <button
                  type="button"
                  onClick={() => toggleSpeak(entry.content, i)}
                  className="mt-2 flex items-center gap-1 text-xs font-black text-primary active:scale-95"
                  aria-label={speakingIndex === i ? 'توقف خواندن پاسخ' : 'خواندن پاسخ با صدا'}
                >
                  <SpeakerIcon className="h-4 w-4" />
                  {speakingIndex === i ? 'توقف صدا' : 'بخوان برایم'}
                </button>
              )}
            </div>
          </div>
        ))}

        {thinking && (
          <div className="flex justify-end">
            <div className="rounded-2xl bg-white border border-slate-100 px-4 py-3 text-sm font-bold text-slate-400 shadow-sm">
              دانشیار دارد فکر می‌کند… 🤔
            </div>
          </div>
        )}

        {failed && (
          <Card className="bg-amber-50 text-center">
            <p className="text-sm font-bold leading-6 text-accent">
              {isAiQuotaBlocked()
                ? 'کلید سرویس پذیرفته نشد. از تنظیمات، کلید رایگان را بررسی کن — یا بدون کلید، هر ۴۵ ثانیه یک پاسخ می‌گیری.'
                : lastAiFailureKind() === 'rate'
                  ? `سرویس رایگان الان استراحت می‌کند (هر ۴۵ ثانیه یک پاسخ). ${secondsUntilNextFreeCall()} ثانیه دیگر دوباره امتحان کن؛ یا در تنظیمات یک کلید رایگان بگذار تا نامحدود شود.`
                  : 'ارتباط با دانشیار برقرار نشد. اینترنت را بررسی کن و دوباره امتحان کن.'}
            </p>
            <Button
              variant="secondary"
              className="mt-2"
              onClick={() => {
                resetAiQuotaBlock();
                void send(history[history.length - 1]?.content ?? '');
              }}
            >
              تلاش دوباره
            </Button>
          </Card>
        )}
        <div ref={bottomRef} />
      </div>

      {/* Preset chips */}
      <div className="mt-4 flex flex-wrap gap-2">
        {PRESET_QUESTIONS.map((q) => (
          <button
            key={q}
            type="button"
            disabled={thinking || !online}
            onClick={() => void send(q)}
            className="rounded-full bg-white border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-600 transition hover:border-primary-light active:scale-95 disabled:opacity-40"
          >
            {q}
          </button>
        ))}
      </div>

      {/* Composer */}
      <div className="sticky bottom-20 mt-3 flex items-center gap-2 rounded-2xl bg-white p-2 shadow-card border border-slate-100">
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') void send(input);
          }}
          maxLength={MAX_INPUT}
          disabled={thinking || !online}
          placeholder="سؤالت را بنویس…"
          aria-label="نوشتن سؤال از دانشیار هوشمند"
          className="min-w-0 flex-1 rounded-xl bg-slate-50 px-3 py-2.5 text-sm font-bold text-slate-700 outline-none placeholder:text-slate-300 disabled:opacity-40"
        />
        <button
          type="button"
          onClick={() => void send(input)}
          disabled={thinking || !online || input.trim().length === 0}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary text-xl text-white shadow transition active:scale-90 disabled:opacity-40"
          aria-label="فرستادن سؤال"
        >
          ➤
        </button>
      </div>
    </div>
  );
}

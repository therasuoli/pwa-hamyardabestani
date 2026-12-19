import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  cancelPersianSpeech,
  speakPersian,
} from '../../services/speech';
import { sfxTap } from '../../services/audio';
import {
  isAiQuotaBlocked,
  isOnline,
  lastAiFailureKind,
  resetAiQuotaBlock,
  secondsUntilNextFreeCall,
} from '../../services/ai';
import { askTutor, type TutorEngine } from '../../services/tutor';
import type { RetrievedBook } from '../../services/tutor-rag';
import {
  isWebGpuAvailable,
  useLocalLlm,
} from '../../services/local-llm';
import {
  isVoiceInputSupported,
  isVoiceRecording,
  startVoiceRecording,
  stopVoiceRecordingAndTranscribe,
  useVoiceInput,
} from '../../services/voice-input';
import { useActiveStudent } from '../../hooks/useActiveStudent';
import { toPersianDigits } from '../../utils/persian';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { SpeakerIcon } from '../../components/QuizRunner';
import { AiBadge, TabIcon } from '../../components/ui/TabIcon';

interface ChatEntry {
  role: 'user' | 'assistant';
  content: string;
  /** Which brain produced this assistant reply. */
  engine?: TutorEngine;
  /** The official textbook this reply was grounded in. */
  book?: RetrievedBook;
}

const PRESET_QUESTIONS = [
  'یک داستان کوتاه درباره‌ی یک سنجاب بازیگوش بگو',
  'معنی واژه‌ی «دوست» چیست؟',
  'چرا ستاره‌ها شب می‌درخشند؟',
  'مساحت مستطیل را چطور حساب کنم؟',
  'سوره حمد چند آیه دارد؟',
  'با حرف «ب» یک جمله قشنگ بساز',
];

const MAX_HISTORY = 12;
const MAX_INPUT = 200;

function engineLabel(engine: TutorEngine): string {
  return engine === 'local' ? 'مغز محلی آفلاین' : 'ابری رایگان';
}

/**
 * «دانشیار هوشمند» — the kid-safe Persian AI tutor on the open-source
 * stack: an on-device Qwen3 brain (WebLLM/WebGPU, free & offline) with
 * the free Pollinations cloud as fallback, grounded in the OFFICIAL
 * ministry textbooks (the «کتاب مرتبط» card). With the mic button a
 * child who cannot type yet can SPEAK the question — transcribed fully
 * on-device by Transformers.js Whisper-fa.
 */
export function AssistantPage() {
  const [history, setHistory] = useState<ChatEntry[]>([]);
  const [input, setInput] = useState('');
  const [thinking, setThinking] = useState(false);
  const [failed, setFailed] = useState(false);
  /** Index of the message currently being spoken aloud (or null). */
  const [speakingIndex, setSpeakingIndex] = useState<number | null>(null);
  const online = isOnline();
  const { student } = useActiveStudent();
  const localLlm = useLocalLlm();
  const voice = useVoiceInput();
  const localReady = localLlm.state === 'ready';
  const canChat = online || localReady;
  const micSupported = isVoiceInputSupported();
  const recording = isVoiceRecording() || voice.state === 'recording';
  const webGpu = isWebGpuAvailable();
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
    if (!question || thinking || !canChat) return;
    sfxTap();
    setFailed(false);
    setInput('');
    const next: ChatEntry[] = [
      ...history,
      { role: 'user' as const, content: question },
    ].slice(-MAX_HISTORY);
    setHistory(next);
    setThinking(true);
    const answer = await askTutor(
      next.map((m) => ({ role: m.role, content: m.content })),
      student?.grade ?? null,
    );
    setThinking(false);
    if (!mountedRef.current) return;
    if (answer) {
      const withReply: ChatEntry[] = [
        ...next,
        {
          role: 'assistant' as const,
          content: answer.reply,
          engine: answer.engine,
          book: answer.book ?? undefined,
        },
      ].slice(-MAX_HISTORY);
      setHistory(withReply);
      // The tutor speaks its answer like a real teacher — no tap needed.
      void speakReply(answer.reply, withReply.length - 1);
    } else {
      setFailed(true);
    }
  }

  /** The mic flow: tap to record, tap again to transcribe and send. */
  async function toggleMic() {
    sfxTap();
    if (recording) {
      const transcript = await stopVoiceRecordingAndTranscribe();
      if (transcript) await send(transcript);
      return;
    }
    await startVoiceRecording();
  }

  return (
    <div>
      <div className="flex items-center gap-2">
        <h1 className="text-2xl font-black text-slate-800">دانشیار هوشمند</h1>
        <AiBadge className="h-6 w-6" textClass="text-[11px]" />
      </div>
      <p className="mt-1 text-slate-500">
        هر سوالی درباره‌ی درس‌ها داری بپرس — دانشیار مثل معلمِ کتاب‌های رسمی جواب می‌دهد.
      </p>

      {!canChat && (
        <Card className="mt-3 bg-amber-50">
          <p className="text-sm font-bold text-accent">
            این بخش به اینترنت نیاز دارد. بقیه‌ی برنامه‌ها بدون اینترنت هم کار می‌کنند.
          </p>
        </Card>
      )}
      {!online && canChat && (
        <Card className="mt-3 bg-emerald-50">
          <p className="text-sm font-bold text-emerald-700">
            آفلاین هستی؛ دانشیار با «مغز محلی» روی همین دستگاه جواب می‌دهد.
          </p>
        </Card>
      )}
      {online && webGpu && !localReady && localLlm.state !== 'loading' && (
        <Card className="mt-3 bg-violet-50">
          <p className="text-xs font-bold leading-5 text-violet-700">
            پاسخ‌های نامحدود و آفلاین می‌خواهی؟ در تنظیمات، «مغز محلی» را یک‌بار دانلود کن.
          </p>
          <Link
            to="/settings"
            onClick={sfxTap}
            className="mt-2 inline-block rounded-xl bg-violet-600 px-3 py-1.5 text-xs font-black text-white shadow-sm active:scale-95"
          >
            رفتن به تنظیمات
          </Link>
        </Card>
      )}
      {localLlm.state === 'loading' && (
        <Card className="mt-3 bg-slate-50">
          <p className="text-xs font-bold text-slate-600">
            دانلود مغز محلی… {localLlm.progress !== null ? toPersianDigits(localLlm.progress) : '۰'}٪
          </p>
        </Card>
      )}

      <Card className="mt-3">
        <p className="text-xs font-bold text-slate-400">
          فقط متن سؤال تو استفاده می‌شود؛ مشخصات و پیشرفت تو هرگز جایی نمی‌رود. با «مغز محلی»، سؤال حتی از دستگاه بیرون هم نمی‌رود.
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
            <p className="mt-1 text-sm text-slate-500">یکی از سؤال‌های آماده را بزن، بنویس، یا با میکروفون بپرس.</p>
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
                <>
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => toggleSpeak(entry.content, i)}
                      className="flex items-center gap-1 text-xs font-black text-primary active:scale-95"
                      aria-label={speakingIndex === i ? 'توقف خواندن پاسخ' : 'خواندن پاسخ با صدا'}
                    >
                      <SpeakerIcon className="h-4 w-4" />
                      {speakingIndex === i ? 'توقف صدا' : 'بخوان برایم'}
                    </button>
                    {entry.engine && (
                      <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-black text-slate-500">
                        {engineLabel(entry.engine)}
                      </span>
                    )}
                  </div>
                  {entry.book && (
                    <Link
                      to={`/books/${entry.book.book.code}`}
                      onClick={sfxTap}
                      className="mt-2 flex items-center gap-1.5 rounded-xl bg-blue-50 px-3 py-2 text-xs font-black text-blue-700 transition active:scale-95"
                    >
                      <TabIcon name="books" className="h-4 w-4" />
                      از کتاب رسمی: {entry.book.book.title} — پایه {toPersianDigits(entry.book.grade)}
                    </Link>
                  )}
                </>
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

        {recording && (
          <div className="flex justify-end">
            <div className="flex items-center gap-2 rounded-2xl bg-red-50 border border-red-100 px-4 py-3 text-sm font-black text-red-600 shadow-sm">
              <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-red-500" aria-hidden="true" />
              در حال شنیدن… دوباره دکمه را بزن تا فرستاده شود
            </div>
          </div>
        )}

        {voice.state === 'transcribing' && (
          <div className="flex justify-end">
            <div className="rounded-2xl bg-white border border-slate-100 px-4 py-3 text-sm font-bold text-slate-400 shadow-sm">
              صدا را درون دستگاه تبدیل به نوشته می‌کنم…
            </div>
          </div>
        )}

        {failed && (
          <Card className="bg-amber-50 text-center">
            <p className="text-sm font-bold leading-6 text-accent">
              {isAiQuotaBlocked()
                ? 'کلید سرویس پذیرفته نشد. از تنظیمات، کلید رایگان را بررسی کن — یا بدون کلید، هر ۴۵ ثانیه یک پاسخ می‌گیری.'
                : lastAiFailureKind() === 'rate'
                  ? `سرویس رایگان الان استراحت می‌کند (هر ۴۵ ثانیه یک پاسخ). ${secondsUntilNextFreeCall()} ثانیه دیگر دوباره امتحان کن؛ یا در تنظیمات مغز محلی را دانلود کن تا نامحدود و آفلاین شود.`
                  : 'ارتباط با دانشیار برقرار نشد. اینترنت را بررسی کن و دوباره امتحان کن؛ یا مغز محلی را در تنظیمات دانلود کن تا آفلاین جواب بگیری.'}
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
            disabled={thinking || !canChat}
            onClick={() => void send(q)}
            className="rounded-full bg-white border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-600 transition hover:border-primary-light active:scale-95 disabled:opacity-40"
          >
            {q}
          </button>
        ))}
      </div>

      {/* Composer */}
      <div className="sticky bottom-20 mt-3 flex items-center gap-2 rounded-2xl bg-white p-2 shadow-card border border-slate-100">
        {micSupported && (
          <button
            type="button"
            onClick={() => void toggleMic()}
            disabled={thinking || !canChat}
            aria-label={recording ? 'پایان ضبط و فرستادن سؤال گفتاری' : 'گفتن سؤال با میکروفون'}
            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-xl shadow transition active:scale-90 disabled:opacity-40 ${
              recording ? 'bg-red-500 text-white animate-pulse' : 'bg-slate-100 text-slate-600'
            }`}
          >
            🎤
          </button>
        )}
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') void send(input);
          }}
          maxLength={MAX_INPUT}
          disabled={thinking || !canChat}
          placeholder="سؤالت را بنویس…"
          aria-label="نوشتن سؤال از دانشیار هوشمند"
          className="min-w-0 flex-1 rounded-xl bg-slate-50 px-3 py-2.5 text-sm font-bold text-slate-700 outline-none placeholder:text-slate-300 disabled:opacity-40"
        />
        <button
          type="button"
          onClick={() => void send(input)}
          disabled={thinking || !canChat || input.trim().length === 0}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary text-xl text-white shadow transition active:scale-90 disabled:opacity-40"
          aria-label="فرستادن سؤال"
        >
          ➤
        </button>
      </div>
    </div>
  );
}

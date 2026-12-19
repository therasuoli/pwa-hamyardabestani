import { Link } from 'react-router-dom';
import { useEffect, useState } from 'react';
import { useActiveStudent } from '../../hooks/useActiveStudent';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { StarBadge } from '../../components/ui/StarBadge';
import { toPersianDigits } from '../../utils/persian';
import { sfxTap, useAudioSettings } from '../../services/audio';
import { cancelPersianSpeech, speakId, speakPersian } from '../../services/speech';
import {
  PIPER_VOICE_SIZE_MB,
  deletePiperVoice,
  downloadPiperVoice,
  isPiperEngineSupported,
  isPiperVoiceReady,
  usePiperDownload,
} from '../../services/piper';
import { getAiKey, setAiKey } from '../../services/ai';
import {
  deleteLocalModel,
  downloadLocalModel,
  isWebGpuAvailable,
  LOCAL_MODEL_SIZE_HINT_MB,
  probeWebGpuSupport,
  useLocalLlm,
} from '../../services/local-llm';

const APP_VERSION = '1.4.0';

function Toggle({
  label,
  description,
  checked,
  onChange,
}: {
  label: string;
  description: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => {
        sfxTap();
        onChange(!checked);
      }}
      className="flex w-full items-center justify-between gap-3 rounded-2xl bg-slate-50 px-4 py-3 text-right transition hover:bg-slate-100"
    >
      <span className="min-w-0">
        <span className="block font-black text-slate-700">{label}</span>
        <span className="block text-xs text-slate-500">{description}</span>
      </span>
      <span
        className={`relative h-7 w-12 shrink-0 rounded-full transition ${checked ? 'bg-success' : 'bg-slate-300'}`}
        aria-hidden="true"
      >
        <span
          className={`absolute top-1 h-5 w-5 rounded-full bg-white shadow transition-all ${
            checked ? 'right-1' : 'right-6'
          }`}
        />
      </span>
    </button>
  );
}

export function SettingsPage() {
  const { student, loading } = useActiveStudent();
  const {
    sfxEnabled,
    voiceEnabled,
    volume,
    speechRate,
    piperEnabled,
    setSfxEnabled,
    setVoiceEnabled,
    setVolume,
    setSpeechRate,
    setPiperEnabled,
  } = useAudioSettings();
  const piperDownload = usePiperDownload();
  const localLlm = useLocalLlm();
  const [voicePlaying, setVoicePlaying] = useState(false);
  const [voiceReady, setVoiceReady] = useState<boolean | null>(null);
  const [keyInput, setKeyInput] = useState(getAiKey());
  const [keySaved, setKeySaved] = useState(false);
  // Honest WebGPU support: navigator.gpu alone can lie (the object exists,
  // but requestAdapter() resolves null) — probe the real adapter once.
  const [webGpuOk, setWebGpuOk] = useState<boolean>(() => isWebGpuAvailable());
  useEffect(() => {
    let cancelled = false;
    void probeWebGpuSupport().then((ok) => {
      if (!cancelled) setWebGpuOk(ok);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  function refreshVoiceReady(): void {
    void isPiperVoiceReady().then((ready) => setVoiceReady(ready));
  }

  async function downloadVoice(): Promise<void> {
    sfxTap();
    await downloadPiperVoice();
    refreshVoiceReady();
  }

  async function removeVoice(): Promise<void> {
    sfxTap();
    await deletePiperVoice();
    if (piperEnabled) setPiperEnabled(false);
    refreshVoiceReady();
  }

  function testVoice(): void {
    sfxTap();
    if (voicePlaying) {
      cancelPersianSpeech();
      setVoicePlaying(false);
      return;
    }
    setVoicePlaying(true);
    void speakPersian('سلام! من دانشیار هوشمند هستم؛ صدای من متن‌باز و کاملاً رایگان است و روان فارسی حرف می‌زنم .').then(
      () => setVoicePlaying(false),
    );
  }

  return (
    <div>
      <h1 className="text-2xl font-black text-slate-800">تنظیمات</h1>

      {/* Audio settings */}
      <Card className="mt-4">
        <p className="font-black text-slate-800">🔊 صدا و گفتار</p>
        <div className="mt-3 space-y-2">
          <Toggle
            label="صداهای بازی"
            description="نجوا‌ی درست/اشتباه و کلیک دکمه‌ها"
            checked={sfxEnabled}
            onChange={setSfxEnabled}
          />
          <Toggle
            label="گفتار آموزشی"
            description="خواندن حرف‌ها، کلمه‌ها و عدد‌ها با صدای فارسی"
            checked={voiceEnabled}
            onChange={setVoiceEnabled}
          />
        </div>
        <div className="mt-3 rounded-2xl bg-slate-50 px-4 py-3">
          <label htmlFor="audio-volume" className="block font-black text-slate-700">
            بلندی صدا: {toPersianDigits(Math.round(volume * 100))}٪
          </label>
          <input
            id="audio-volume"
            type="range"
            min={0}
            max={100}
            value={Math.round(volume * 100)}
            onChange={(e) => setVolume(Number(e.target.value) / 100)}
            className="mt-2 w-full accent-indigo-600"
            dir="ltr"
          />
        </div>
        <div className="mt-3 rounded-2xl bg-slate-50 px-4 py-3">
          <label htmlFor="speech-rate" className="block font-black text-slate-700">
            سرعت سخنگو: {toPersianDigits(Math.round(speechRate * 100))}٪
          </label>
          <input
            id="speech-rate"
            type="range"
            min={85}
            max={140}
            step={5}
            value={Math.round(speechRate * 100)}
            onChange={(e) => setSpeechRate(Number(e.target.value) / 100)}
            className="mt-2 w-full accent-indigo-600"
            dir="ltr"
          />
          <p className="mt-1 text-xs text-slate-500">پیش‌فرض ۱۱۵٪ — روان و کمی تندتر از معمول؛ برای تلفظ طبیعی‌تر، لحن صدا تغییر نمی‌کند.</p>
        </div>
        <Button
          variant="secondary"
          className="mt-3 w-full"
          onClick={() => {
            sfxTap();
            void speakId('fx-welcome');
          }}
        >
          آزمایش صدا 🔈
        </Button>
        <Button variant="secondary" className="mt-2 w-full" onClick={testVoice}>
          {voicePlaying ? 'توقف صدای هوشمند' : 'آزمایش صدای هوشمند 🤖'}
        </Button>
        <p className="mt-2 text-xs leading-5 text-slate-400">
          صداهای آموزشی داخل خود برنامه ذخیره شده‌اند و بدون اینترنت هم کار می‌کنند. به‌صورت پیش‌فرض همه‌ی بخش‌ها با
          صدای فارسی «رایگان» دستگاه حرف می‌زنند؛ صدای متن‌باز Piper اختیاری است و پس از یک بار دانلود، همیشه آفلاین
          و بدون هزینه کار می‌کند.
        </p>
      </Card>

      {/* Open-source Piper voice */}
      <Card className="mt-4">
        <p className="font-black text-slate-800">🗣️ صدای اپن‌سورس Piper (رایگان و آفلاین)</p>
        <p className="mt-1 text-sm leading-6 text-slate-500">
          صدای فارسی طبیعیِ متن‌باز (Mana — مجوز MIT) که داخل خود مرورگر ساخته می‌شود؛ نه حساب کاربری می‌خواهد، نه
          هزینه دارد و نه محدودیت است. فایل صدا داخل خود اپلیکیشن قرار دارد و فقط یک بار{' '}
          {toPersianDigits(PIPER_VOICE_SIZE_MB)} مگابایت از همین اپ دانلود و ذخیره می‌شود — حتی اگر یک سایت دیگر
          فیلتر یا محدود باشد، این دانلود کار می‌کند — و از آن پس حتی بدون اینترنت هم کار می‌کند.
        </p>
        {!isPiperEngineSupported() && (
          <p className="mt-2 rounded-xl bg-amber-50 px-3 py-2 text-xs font-bold text-accent">
            این مرورگر از موتور صوتی متن‌باز پشتیبانی نمی‌کند؛ صدای رایگان دستگاه به کار خود ادامه می‌دهد.
          </p>
        )}
        <p className="mt-2 text-xs font-bold text-slate-400">
          وضعیت صدا:{' '}
          {piperDownload.state === 'downloading'
            ? `در حال دانلود… ${toPersianDigits(piperDownload.progress ?? 0)}٪`
            : voiceReady === false
              ? 'دانلود نشده است'
              : voiceReady === true
                ? 'آماده است ✓'
                : 'بررسی نشده'}
        </p>
        {piperDownload.state === 'downloading' && (
          <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-200">
            <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${piperDownload.progress ?? 0}%` }} />
          </div>
        )}
        <div className="mt-3 grid grid-cols-2 gap-2">
          <Button variant="secondary" onClick={() => void downloadVoice()} disabled={!isPiperEngineSupported() || piperDownload.state === 'downloading'}>
            {voiceReady ? 'دانلود دوباره' : `دانلود صدا (${toPersianDigits(PIPER_VOICE_SIZE_MB)}MB)`}
          </Button>
          <Button variant="secondary" onClick={() => void removeVoice()} disabled={!isPiperEngineSupported()}>
            حذف صدا
          </Button>
        </div>
        <div className="mt-2">
          <Toggle
            label="استفاده از صدای Piper در همه‌ی بخش‌ها"
            description={
              voiceReady === true
                ? 'روشن = همه با صدای طبیعی متن‌باز حرف می‌زنند (آفلاین هم)'
                : 'برای فعال‌سازی، اول صدای Piper را دانلود کن'
            }
            checked={piperEnabled && voiceReady === true}
            onChange={(v) => {
              if (v && voiceReady !== true) return; // honest: nothing to enable yet
              setPiperEnabled(v);
            }}
          />
        </div>
        {piperDownload.state === 'error' && (
          <p className="mt-2 rounded-xl bg-amber-50 px-3 py-2 text-xs font-bold text-accent">
            دانلود انجام نشد — اینترنت را بررسی کن و دوباره امتحان کن.
          </p>
        )}
      </Card>

      {/* On-device open-source brain (WebLLM + Qwen3) */}
      <Card className="mt-4">
        <p className="font-black text-slate-800">🧠 مغز محلی دانشیار (متن‌باز و آفلاین)</p>
        <p className="mt-1 text-sm leading-6 text-slate-500">
          مدل متن‌باز Qwen3 (مجوز Apache-2.0) با موتور WebLLM روی همین دستگاه اجرا می‌شود؛ پاسخ‌ها نامحدود،
          بدون اینترنت و بدون هیچ هزینه‌ای است و سؤال حتی از دستگاه بیرون نمی‌رود. فقط یک بار حدود
          {' '}{toPersianDigits(LOCAL_MODEL_SIZE_HINT_MB)} مگابایت دانلود می‌شود.
        </p>
        {!webGpuOk ? (
          <p className="mt-2 rounded-xl bg-amber-50 px-3 py-2 text-xs font-bold text-accent">
            این دستگاه از WebGPU پشتیبانی نمی‌کند؛ دانشیار از مغز ابری رایگان استفاده می‌کند.
          </p>
        ) : (
          <>
            <p className="mt-2 text-xs font-bold text-slate-400">
              وضعیت مغز محلی:{' '}
              {localLlm.state === 'loading'
                ? `در حال آماده‌سازی… ${toPersianDigits(localLlm.progress ?? 0)}٪`
                : localLlm.state === 'ready'
                  ? 'آماده است ✓ (دانشیار آفلاین جواب می‌دهد)'
                  : localLlm.state === 'error'
                    ? 'آماده‌سازی نشد — دوباره امتحان کن'
                    : 'دانلود نشده است'}
            </p>
            {(localLlm.state === 'loading') && (
              <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-200">
                <div className="h-full rounded-full bg-violet-600 transition-all" style={{ width: `${localLlm.progress ?? 0}%` }} />
              </div>
            )}
            {localLlm.state === 'loading' && localLlm.message && (
              <p className="mt-1 truncate text-[10px] font-bold text-slate-300" dir="ltr">{localLlm.message}</p>
            )}
            {localLlm.state === 'loading' && localLlm.stalled && (
              <p className="mt-2 rounded-xl bg-amber-50 px-3 py-2 text-xs font-bold text-accent">
                مدتی است پیشرفتی ندیده شده — اینترنت را بررسی کن. اگر چند دقیقه دیگر هم پیشرفت نکرد، برنامه را کامل ببند و دوباره باز کن؛ دانلود از سر گرفته می‌شود.
              </p>
            )}
            <div className="mt-3 grid grid-cols-2 gap-2">
              <Button
                variant="secondary"
                onClick={() => void downloadLocalModel()}
                disabled={localLlm.state === 'loading' || localLlm.state === 'ready'}
              >
                {localLlm.state === 'ready' ? 'آماده است ✓' : `دانلود مغز محلی (~${toPersianDigits(LOCAL_MODEL_SIZE_HINT_MB)}MB)`}
              </Button>
              <Button
                variant="secondary"
                onClick={() => void deleteLocalModel()}
                disabled={localLlm.state === 'loading'}
              >
                حذف مدل
              </Button>
            </div>
            {localLlm.state === 'error' && (
              <p className="mt-2 rounded-xl bg-amber-50 px-3 py-2 text-xs font-bold text-accent">
                آماده‌سازی انجام نشد — فضای دستگاه و اینترنت را بررسی کن و دوباره امتحان کن.
              </p>
            )}
          </>
        )}
        <p className="mt-2 text-xs leading-5 text-slate-400">
          پاسخ‌های دانشیار بر پایه‌ی کتاب‌های رسمی وزارت آموزش‌وپرورش داده می‌شود؛ کتابِ مرتبطِ درس، زیر هر پاسخ دیده می‌شود.
        </p>
      </Card>

      {/* Free AI service (Pollinations) */}
      <Card className="mt-4">
        <p className="font-black text-slate-800">🤖 هوش مصنوعی رایگان (متن‌باز)</p>
        <p className="mt-1 text-sm leading-6 text-slate-500">
          «دانشیار هوشمند» و «تمرین تازه» با سرویس متن‌باز Pollinations کار می‌کنند — بدون ثبت‌نام، بدون کلید و بدون
          هیچ هزینه‌ای. نسخه‌ی رایگان هر ۴۵ ثانیه یک پاسخ می‌دهد؛ اگر کلید رایگان از enter.pollinations.ai بسازی
          (اختیاری)، پاسخ‌ها نامحدود می‌شوند. کلید فقط روی همین دستگاه ذخیره می‌شود.
        </p>
        <div className="mt-3 flex items-center gap-2">
          <input
            value={keyInput}
            onChange={(e) => setKeyInput(e.target.value)}
            placeholder="کلید رایگان Pollinations (اختیاری)"
            aria-label="کلید رایگان Pollinations"
            dir="ltr"
            className="min-w-0 flex-1 rounded-xl bg-slate-50 px-3 py-2.5 text-sm font-bold text-slate-700 outline-none placeholder:text-slate-300"
          />
          <Button
            variant="secondary"
            onClick={() => {
              sfxTap();
              setAiKey(keyInput);
              setKeySaved(true);
              window.setTimeout(() => setKeySaved(false), 1500);
            }}
          >
            {keySaved ? 'ذخیره شد ✓' : 'ذخیره کلید'}
          </Button>
        </div>
        <Link to="/assistant" className="mt-3 inline-block">
          <Button variant="secondary">رفتن به دانشیار هوشمند</Button>
        </Link>
      </Card>

      <Card className="mt-4">
        <p className="font-black text-slate-800">دانش‌آموز فعال</p>
        {loading ? (
          <p className="mt-2 text-sm text-slate-400">در حال بارگذاری…</p>
        ) : student ? (
          <div className="mt-2 flex items-center gap-3">
            <span
              className="flex h-10 w-10 items-center justify-center rounded-full font-black text-white"
              style={{ backgroundColor: student.avatarColor }}
            >
              {student.name.slice(0, 1)}
            </span>
            <div className="flex-1">
              <p className="font-bold text-slate-700">{student.name}</p>
              <p className="text-sm text-slate-500">پایه {toPersianDigits(student.grade)}</p>
            </div>
            <StarBadge stars={student.stars} />
          </div>
        ) : (
          <p className="mt-2 text-sm text-slate-500">پروفایلی انتخاب نشده است.</p>
        )}
        <Link to="/profiles" className="mt-3 inline-block">
          <Button variant="secondary">تغییر پروفایل</Button>
        </Link>
      </Card>

      <Card className="mt-4">
        <p className="font-black text-slate-800">داده‌ها و پشتیبان</p>
        <p className="mt-1 text-sm text-slate-500">
          همه اطلاعات فقط روی همین دستگاه (بدون سرور) ذخیره می‌شود. گرفتن پشتیبان و بازیابی در پنل والدین است.
        </p>
        <Link to="/parent" className="mt-3 inline-block">
          <Button variant="secondary">رفتن به پنل والدین</Button>
        </Link>
      </Card>

      <Card className="mt-4">
        <p className="font-black text-slate-800">نصب روی گوشی</p>
        <p className="mt-1 text-sm text-slate-500">
          همیار دبستانی یک اپ آفلاین است: در مرورگر گوشی، از منو گزینه «افزودن به صفحه اصلی» را انتخاب کن تا مثل
          بقیه اپ‌ها باز شود — حتی بدون اینترنت.
        </p>
      </Card>

      <Card className="mt-4">
        <p className="font-black text-slate-800">درباره همیار دبستانی</p>
        <ul className="mt-2 space-y-1 text-sm text-slate-600">
          <li>نسخه: {toPersianDigits(APP_VERSION)}</li>
          <li>مجوز: MIT (متن‌باز و رایگان)</li>
        </ul>
        <p className="mt-3 text-sm font-bold leading-6 text-slate-600">
          مکمل کمک آموزشی در منزل پایه اول تا ششم دبستان .
        </p>
      </Card>
    </div>
  );
}

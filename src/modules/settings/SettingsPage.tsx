import { Link } from 'react-router-dom';
import { useState } from 'react';
import { useActiveStudent } from '../../hooks/useActiveStudent';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { StarBadge } from '../../components/ui/StarBadge';
import { toPersianDigits } from '../../utils/persian';
import { sfxTap, useAudioSettings } from '../../services/audio';
import { cancelPersianSpeech, speakId, speakPersian } from '../../services/speech';

const APP_VERSION = '1.2.0';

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
    aiVoiceEnabled,
    setSfxEnabled,
    setVoiceEnabled,
    setVolume,
    setSpeechRate,
    setAiVoiceEnabled,
  } = useAudioSettings();
  const [aiVoicePlaying, setAiVoicePlaying] = useState(false);

  function testAiVoice(): void {
    sfxTap();
    if (aiVoicePlaying) {
      cancelPersianSpeech();
      setAiVoicePlaying(false);
      return;
    }
    setAiVoicePlaying(true);
    void speakPersian('سلام! من دانشیار هوشمند هستم؛ صدای من با هوش مصنوعی ساخته می‌شود و روان فارسی حرف می‌زنم .').then(
      () => setAiVoicePlaying(false),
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
          <Toggle
            label="صدای طبیعی هوش مصنوعی (Puter)"
            description="خاموش = صدای فارسی رایگان دستگاه (پیشنهاد ما). روشن = صدای OpenAI، ولی از اعتبار Puter مصرف می‌کند."
            checked={aiVoiceEnabled}
            onChange={setAiVoiceEnabled}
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
        <Button variant="secondary" className="mt-2 w-full" onClick={testAiVoice}>
          {aiVoicePlaying ? 'توقف صدای هوشمند' : 'آزمایش صدای هوشمند 🤖'}
        </Button>
        <p className="mt-2 text-xs leading-5 text-slate-400">
          صداهای آموزشی داخل خود برنامه ذخیره شده‌اند و بدون اینترنت هم کار می‌کنند. به‌صورت پیش‌فرض همه‌ی بخش‌ها با
          صدای فارسی «رایگان» دستگاه حرف می‌زنند؛ صدای هوش مصنوعی فقط با کلید بالا روشن می‌شود و هر جمله‌ی تازه از
          اعتبار Puter استفاده می‌کند.
        </p>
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
        <p className="font-black text-slate-800">🤖 هوش مصنوعی (Puter)</p>
        <p className="mt-1 text-sm leading-6 text-slate-500">
          «دانشیار هوشمند» و «تمرین تازه‌ی املا» با هوش مصنوعی Puter کار می‌کنند و فقط وقتی به اینترنت وصل باشی فعال
          می‌شوند. Puter مدل «کاربر هزینه می‌کند» دارد؛ اگر اعتبار حساب تمام شود، این دو بخش پیام مناسب نشان می‌دهند و
          بقیه‌ی برنامه — با صدای رایگان دستگاه و محتوای آفلاین — کامل به کار خود ادامه می‌دهد.
        </p>
        <Link to="/assistant" className="mt-3 inline-block">
          <Button variant="secondary">رفتن به دانشیار هوشمند</Button>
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

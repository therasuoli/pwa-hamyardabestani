import { useEffect } from 'react';
import { HashRouter, Link, Route, Routes } from 'react-router-dom';
import { AppShell } from './components/AppShell';
import { PwaUpdateBanner } from './components/PwaUpdateBanner';
import { warmAudioCache } from './services/audio';
import { warmSpeakerPhrases } from './services/speech';
import { startScheduleNotifier } from './services/schedule-notifier';
import { HomePage } from './modules/home/HomePage';
import { BooksPage } from './modules/books/BooksPage';
import { BookReaderPage } from './modules/books/BookReaderPage';
import { SubjectsPage } from './modules/subjects/SubjectsPage';
import { ProfilesPage } from './modules/profiles/ProfilesPage';
import { AlphabetPage } from './modules/alphabet/AlphabetPage';
import { AlphabetQuizPage } from './modules/alphabet/AlphabetQuizPage';
import { LetterDetailPage } from './modules/alphabet/LetterDetailPage';
import { HandwritingPage } from './modules/handwriting/HandwritingPage';
import { TracePage } from './modules/handwriting/TracePage';
import { MathPage } from './modules/math/MathPage';
import { MathQuizPage } from './modules/math/MathQuizPage';
import { ReadingPage } from './modules/reading/ReadingPage';
import { ReadingQuizPage } from './modules/reading/ReadingQuizPage';
import { DictationPage } from './modules/dictation/DictationPage';
import { DictationQuizPage } from './modules/dictation/DictationQuizPage';
import { AssistantPage } from './modules/assistant/AssistantPage';
import { ColorsPage } from './modules/colors/ColorsPage';
import { ColorsQuizPage } from './modules/colors/ColorsQuizPage';
import { GamesPage } from './modules/games/GamesPage';
import { MemoryGamePage } from './modules/games/MemoryGamePage';
import { CountGamePage } from './modules/games/CountGamePage';
import { ListenGamePage } from './modules/games/ListenGamePage';
import { NumbersPage } from './modules/math/NumbersPage';
import { ProgressPage } from './modules/progress/ProgressPage';
import { ParentPage } from './modules/parent/ParentPage';
import { SchedulePage } from './modules/schedule/SchedulePage';
import { SettingsPage } from './modules/settings/SettingsPage';

function NotFoundPage() {
  return (
    <div className="py-16 text-center">
      <p className="text-6xl font-black text-primary">۴۰۴</p>
      <p className="mt-4 text-slate-600">این صفحه پیدا نشد.</p>
      <Link to="/" className="mt-6 inline-block rounded-xl bg-primary px-6 py-3 font-bold text-white">
        بازگشت به خانه
      </Link>
    </div>
  );
}

export default function App() {
  // After 6 s (let the UI settle) start pre-caching the full audio set so
  // the app is fully audible offline; runs only once per session.
  useEffect(() => {
    const timer = window.setTimeout(() => void warmAudioCache(), 6000);
    return () => window.clearTimeout(timer);
  }, []);

  // After the bundled clips, pre-render the phrases the child hears ALL
  // the time (welcome, praise, try-again) into the AI-voice cache, so
  // those reactions play instantly — also offline once cached.
  useEffect(() => {
    const timer = window.setTimeout(() => warmSpeakerPhrases(), 12_000);
    return () => window.clearTimeout(timer);
  }, []);

  // The daily class-schedule alarm + notification loop (30 s tick while
  // the app is open; fires once per day at the parent-set time, with a
  // catch-up ring when the app opens after that time).
  useEffect(() => startScheduleNotifier(), []);

  return (
    <HashRouter>
      <PwaUpdateBanner />
      <Routes>
        <Route element={<AppShell />}>
          <Route path="/" element={<HomePage />} />
          <Route path="/profiles" element={<ProfilesPage />} />
          <Route path="/alphabet" element={<AlphabetPage />} />
          <Route path="/alphabet/quiz" element={<AlphabetQuizPage />} />
          <Route path="/alphabet/:id" element={<LetterDetailPage />} />
          <Route path="/handwriting" element={<HandwritingPage />} />
          <Route path="/handwriting/:id" element={<TracePage />} />
          <Route path="/math" element={<MathPage />} />
          <Route path="/math/quiz" element={<MathQuizPage />} />
          <Route path="/math/numbers" element={<NumbersPage />} />
          <Route path="/reading" element={<ReadingPage />} />
          <Route path="/reading/quiz" element={<ReadingQuizPage />} />
          <Route path="/dictation" element={<DictationPage />} />
          <Route path="/dictation/quiz" element={<DictationQuizPage />} />
          <Route path="/assistant" element={<AssistantPage />} />
          <Route path="/colors" element={<ColorsPage />} />
          <Route path="/colors/quiz" element={<ColorsQuizPage />} />
          <Route path="/games" element={<GamesPage />} />
          <Route path="/games/memory" element={<MemoryGamePage />} />
          <Route path="/games/count" element={<CountGamePage />} />
          <Route path="/games/listen" element={<ListenGamePage />} />
          <Route path="/progress" element={<ProgressPage />} />
          <Route path="/parent" element={<ParentPage />} />
          <Route path="/schedule" element={<SchedulePage />} />
          <Route path="/books" element={<BooksPage />} />
          <Route path="/books/:code" element={<BookReaderPage />} />
          <Route path="/subjects" element={<SubjectsPage />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    </HashRouter>
  );
}

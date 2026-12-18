export type TabIconName =
  | 'home'
  | 'games'
  | 'progress'
  | 'parent'
  | 'settings'
  | 'assistant'
  | 'more'
  | 'profile'
  | 'schedule'
  | 'books'
  | 'subjects';

/**
 * Modern stroke icons for the bottom toolbar (drawn inline, no emoji).
 * Shapes follow the widely-used 24x24 stroke style (rounded caps,
 * stroke = currentColor) so they scale crisply on every screen and can
 * inherit the active/inactive color from the tab itself.
 */
/** Shared glyph nodes for کتاب‌ها (books) and دروس (subjects) and بازی‌ها. */
const GAMES_GLYPH = (
  <>
    <line x1="6.2" y1="11.2" x2="10.2" y2="11.2" />
    <line x1="8.2" y1="9.2" x2="8.2" y2="13.2" />
    <line x1="14.9" y1="12.2" x2="15.02" y2="12.2" />
    <line x1="17.6" y1="10.2" x2="17.72" y2="10.2" />
    <path d="M16.6 5.4H7.4a4 4 0 0 0-3.98 3.6C3.1 11.9 2.6 14.9 2.6 16a2.8 2.8 0 0 0 2.8 2.8c.9 0 1.4-.5 1.9-1l1.3-1.3a1.9 1.9 0 0 1 1.35-.55h4.1c.5 0 .99.2 1.35.55L16.4 17.8c.5.5 1 1 1.9 1A2.8 2.8 0 0 0 21.1 16c0-1.1-.5-4.1-.82-6.99a4 4 0 0 0-3.68-3.61Z" />
  </>
);
const BOOKS_GLYPH = (
  <>
    <rect x="5" y="3.8" width="14" height="16.4" rx="2.4" />
    <path d="M8.6 3.8v16.4" />
    <path d="M11.6 8h4.8" />
    <path d="M11.6 11.4h4.8" />
  </>
);
const SUBJECTS_GLYPH = (
  <>
    <rect x="4" y="4" width="7" height="7" rx="2" />
    <rect x="13" y="4" width="7" height="7" rx="2" />
    <rect x="4" y="13" width="7" height="7" rx="2" />
    <rect x="13" y="13" width="7" height="7" rx="2" />
  </>
);

const PATHS: Record<TabIconName, React.ReactNode> = {
  home: (
    <>
      <path d="M3 10.6 12 3.4l9 7.2" />
      <path d="M5.2 9.6V19a1.6 1.6 0 0 0 1.6 1.6h2.9V15a1 1 0 0 1 1-1h2.6a1 1 0 0 1 1 1v5.6h2.9a1.6 1.6 0 0 0 1.6-1.6V9.6" />
    </>
  ),
  games: GAMES_GLYPH,
  progress: (
    <>
      <path d="M4 4v14.4A1.6 1.6 0 0 0 5.6 20H20" />
      <rect x="6.6" y="12.4" width="3.2" height="5.4" rx="1" />
      <rect x="11.7" y="8.6" width="3.2" height="9.2" rx="1" />
      <rect x="16.8" y="5.2" width="3.2" height="12.6" rx="1" />
    </>
  ),
  parent: (
    <>
      <path d="M15.5 20.6v-1.8a3.8 3.8 0 0 0-3.8-3.8H6.1a3.8 3.8 0 0 0-3.8 3.8v1.8" />
      <circle cx="8.9" cy="7.2" r="3.7" />
      <path d="M21.7 20.6v-1.8a3.8 3.8 0 0 0-2.85-3.68" />
      <path d="M15.8 3.6a3.7 3.7 0 0 1 0 7.2" />
    </>
  ),
  settings: (
    <>
      <path d="M12.22 2.8h-.44a1.9 1.9 0 0 0-1.9 1.9v.17a1.9 1.9 0 0 1-.95 1.64l-.41.24a1.9 1.9 0 0 1-1.9 0l-.14-.08a1.9 1.9 0 0 0-2.6.7l-.42.7a1.9 1.9 0 0 0 .7 2.6l.14.1a1.9 1.9 0 0 1 .95 1.63v.49a1.9 1.9 0 0 1-.95 1.65l-.14.09a1.9 1.9 0 0 0-.7 2.6l.42.7a1.9 1.9 0 0 0 2.6.7l.14-.08a1.9 1.9 0 0 1 1.9 0l.41.24a1.9 1.9 0 0 1 .95 1.64v.17a1.9 1.9 0 0 0 1.9 1.9h.44a1.9 1.9 0 0 0 1.9-1.9v-.17a1.9 1.9 0 0 1 .95-1.64l.41-.24a1.9 1.9 0 0 1 1.9 0l.14.08a1.9 1.9 0 0 0 2.6-.7l.42-.7a1.9 1.9 0 0 0-.7-2.6l-.14-.08a1.9 1.9 0 0 1-.95-1.65v-.49a1.9 1.9 0 0 1 .95-1.63l.14-.1a1.9 1.9 0 0 0 .7-2.6l-.42-.7a1.9 1.9 0 0 0-2.6-.7l-.14.08a1.9 1.9 0 0 1-1.9 0l-.41-.24a1.9 1.9 0 0 1-.95-1.64v-.17a1.9 1.9 0 0 0-1.9-1.9Z" />
      <circle cx="12" cy="12" r="2.8" />
    </>
  ),
  assistant: (
    <>
      <path d="M11.1 14.9a1.9 1.9 0 0 0-1.36-1.36L4.9 12.1a.46.46 0 0 1 0-.9l4.84-1.44A1.9 1.9 0 0 0 11.1 8.4l1.44-4.84a.46.46 0 0 1 .9 0l1.44 4.84a1.9 1.9 0 0 0 1.36 1.36l4.84 1.44a.46.46 0 0 1 0 .9l-4.84 1.44a1.9 1.9 0 0 0-1.36 1.36l-1.44 4.84a.46.46 0 0 1-.9 0Z" />
      <path d="M19.2 3.6v2.6" />
      <path d="M20.5 4.9h-2.6" />
      <path d="M4.4 17.2v2" />
      <path d="M5.4 18.2h-2" />
    </>
  ),
  more: (
    <>
      <circle cx="5.2" cy="12" r="1.5" fill="currentColor" stroke="none" />
      <circle cx="12" cy="12" r="1.5" fill="currentColor" stroke="none" />
      <circle cx="18.8" cy="12" r="1.5" fill="currentColor" stroke="none" />
    </>
  ),
  profile: (
    <>
      <circle cx="12" cy="8.2" r="3.7" />
      <path d="M5 20.4a7.3 7.3 0 0 1 14 0" />
    </>
  ),
  schedule: (
    <>
      <rect x="3.4" y="5" width="17.2" height="15.6" rx="2.6" />
      <path d="M8 3v4" />
      <path d="M16 3v4" />
      <path d="M3.4 10h17.2" />
      <path d="M8 14h3" />
      <path d="M8 17h6" />
    </>
  ),
  books: BOOKS_GLYPH,
  subjects: SUBJECTS_GLYPH,
};

export function TabIcon({ name, className }: { name: TabIconName; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.9}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      {PATHS[name]}
    </svg>
  );
}

/**
 * The «Ai» badge — the small AI symbol shown next to the smart assistant
 * (toolbar button, page header, home card).
 */
export function AiBadge({ className = '', textClass = 'text-[10px]' }: { className?: string; textClass?: string }) {
  return (
    <span
      className={`inline-flex items-center justify-center rounded-lg bg-gradient-to-br from-violet-600 to-primary font-black text-white shadow-sm ${className}`}
      aria-hidden="true"
    >
      <span className={textClass} style={{ letterSpacing: '0.02em' }}>
        Ai
      </span>
    </span>
  );
}

/* ------------------------------------------------------------------ */
/* Module glyphs — modern stroke icons for the home grid, the books    */
/* section and the دروس subject tiles (same 24×24 style as the tabs).   */
/* ------------------------------------------------------------------ */

export type ModuleIconName =
  | 'alphabet'
  | 'farsi'
  | 'math'
  | 'dictation'
  | 'colors'
  | 'handwriting'
  | 'reading'
  | 'games'
  | 'books'
  | 'subjects'
  | 'science'
  | 'social'
  | 'hedieh'
  | 'quran'
  | 'negarsh'
  | 'thinking'
  | 'work-tech'
  | 'assistant';

const MODULE_PATHS: Record<ModuleIconName, React.ReactNode> = {
  // فارسی — a speech bubble with two word lines (language arts).
  farsi: (
    <>
      <path d="M4.4 6.4c0-1.1.9-2 2-2h11.2c1.1 0 2 .9 2 2v7.2c0 1.1-.9 2-2 2H10l-4.2 3.4a.5.5 0 0 1-.8-.4v-3a2 2 0 0 1-2-2V6.4Z" />
      <path d="M8 7.8h8" />
      <path d="M8 10.8h5.6" />
    </>
  ),
  // الفبا — the «ب» bowl with its dot, inside an open-book outline.
  alphabet: (
    <>
      <path d="M5.6 6.6c0-1 .8-1.8 1.8-1.8h9.2c1 0 1.8.8 1.8 1.8v10.8c0 1-.8 1.8-1.8 1.8H7.4c-1 0-1.8-.8-1.8-1.8V6.6Z" />
      <path d="M7.6 12.4c0-1.9 2-3.3 4.4-3.3s4.4 1.4 4.4 3.3-2 3.2-4.4 3.2-4.4-1.3-4.4-3.2Z" />
      <circle cx="12" cy="18" r="0.9" fill="currentColor" stroke="none" />
    </>
  ),
  // ریاضی — a calculator: screen + four keys.
  math: (
    <>
      <rect x="4.6" y="3.4" width="14.8" height="17.2" rx="2.6" />
      <path d="M7.6 7.2h8.8" />
      <circle cx="8.6" cy="12.6" r="1" fill="currentColor" stroke="none" />
      <circle cx="12" cy="12.6" r="1" fill="currentColor" stroke="none" />
      <circle cx="15.4" cy="12.6" r="1" fill="currentColor" stroke="none" />
      <circle cx="8.6" cy="16.8" r="1" fill="currentColor" stroke="none" />
      <circle cx="12" cy="16.8" r="1" fill="currentColor" stroke="none" />
      <path d="M14.4 16.8h2" />
    </>
  ),
  // املا — a sheet with words and the pencil writing on it.
  dictation: (
    <>
      <rect x="4.4" y="3.6" width="12.4" height="16.8" rx="2.2" />
      <path d="M7.4 8h6.4" />
      <path d="M7.4 11.4h6.4" />
      <path d="M7.4 14.8h4" />
      <path d="m13.2 19.6 6.4-6.4a1.7 1.7 0 0 0-2.4-2.4l-6.4 6.4-.7 3.1 3.1-.7Z" />
    </>
  ),
  // رنگ‌ها — three overlapping colour dots (a mini palette).
  colors: (
    <>
      <circle cx="9" cy="9.4" r="4.1" />
      <circle cx="14.6" cy="9.8" r="4.1" />
      <circle cx="11.6" cy="14.6" r="4.1" />
    </>
  ),
  // خط‌نویسی — a pen nib drawing a line.
  handwriting: (
    <>
      <path d="M12 3.8 16.9 12v3.2L12 13.4l-4.9 1.8V12L12 3.8Z" />
      <path d="M12 13.4v3" />
      <circle cx="12" cy="11.4" r="1.1" />
      <path d="M5 20.4h14" />
    </>
  ),
  // خواندن — an open book.
  reading: (
    <>
      <path d="M12 6.8C10.4 5.5 8 4.8 4.6 4.8v13.4c3.4 0 5.8.7 7.4 2 1.6-1.3 4-2 7.4-2V4.8c-3.4 0-5.8.7-7.4 2Z" />
      <path d="M12 6.8v13.4" />
    </>
  ),
  // بازی‌ها — the game-pad (shared with the toolbar tab icon).
  games: GAMES_GLYPH,
  // کتاب‌ها — a closed textbook with a spine and title line.
  books: BOOKS_GLYPH,
  // دروس — a 2×2 grid of lesson tiles.
  subjects: SUBJECTS_GLYPH,
  // علوم — a lab flask with bubbles.
  science: (
    <>
      <path d="M9.4 3.8h5.2" />
      <path d="M10.4 3.8v5.6L5.6 17.2a2 2 0 0 0 1.8 3h9.2a2 2 0 0 0 1.8-3l-4.8-7.8V3.8" />
      <circle cx="10.4" cy="15.8" r="0.8" fill="currentColor" stroke="none" />
      <circle cx="13.6" cy="17.4" r="0.8" fill="currentColor" stroke="none" />
    </>
  ),
  // مطالعات اجتماعی — a globe with meridians.
  social: (
    <>
      <circle cx="12" cy="12" r="8.2" />
      <path d="M3.8 12h16.4" />
      <path d="M12 3.8c-5.4 5-5.4 11.4 0 16.4 5.4-5 5.4-11.4 0-16.4Z" />
    </>
  ),
  // هدیه‌ها — a gift box with a ribbon bow.
  hedieh: (
    <>
      <rect x="4.4" y="9.6" width="15.2" height="10.8" rx="2" />
      <path d="M12 9.6v10.8" />
      <path d="M4.4 13.4h15.2" />
      <path d="M12 9.6C10.8 7.4 9 6.2 7.6 6.6c-1.3.4-1.7 2-.6 3 .9.9 3 1 5 0Z" />
      <path d="M12 9.6c1.2-2.2 3-3.4 4.4-3 1.3.4 1.7 2 .6 3-.9.9-3 1-5 0Z" />
    </>
  ),
  // قرآن — an open book under a crescent.
  quran: (
    <>
      <path d="M12 12.4C10.6 11.2 8.4 10.6 5.4 10.6v8.8c3 0 5.2.6 6.6 1.8 1.4-1.2 3.6-1.8 6.6-1.8v-8.8c-3 0-5.2.6-6.6 1.8Z" />
      <path d="M12 12.4v8.8" />
      <path d="M15.8 3.4a3.4 3.4 0 1 0 2.6 5.6 4.4 4.4 0 1 1-2.6-5.6Z" />
    </>
  ),
  // نگارش — a fountain pen on a ruled line.
  negarsh: (
    <>
      <path d="m14.4 5.2 4.4 4.4-9.2 9.2-4.9 1 1-4.9 8.7-9.7Z" />
      <path d="m12.6 7.4 4.2 4.2" />
      <path d="M4.4 21.2h15.2" />
    </>
  ),
  // تفکر و پژوهش — a lightbulb.
  thinking: (
    <>
      <path d="M9.2 18.4v-1.2c0-1.1-.5-2.1-1.4-2.9a5.6 5.6 0 1 1 8.4 0c-.9.8-1.4 1.8-1.4 2.9v1.2" />
      <rect x="9.2" y="18.4" width="5.6" height="2.6" rx="1.3" />
    </>
  ),
  // کار و فناوری — a wrench.
  'work-tech': (
    <>
      <path d="M14.2 6.2a4.4 4.4 0 0 1 5.6-1.2l-3 3 .9 2.7 2.7.9 3-3a4.4 4.4 0 0 1-6.1 5.4L10 20.4a2.2 2.2 0 0 1-3.1-3.1l6.4-6.6a4.4 4.4 0 0 1 .9-4.5Z" />
      <path d="M8.6 15.2h.01" />
    </>
  ),
  // دانشیار هوشمند — the assistant sparkles (same shape as the tab icon).
  assistant: (
    <>
      <path d="M11.1 14.9a1.9 1.9 0 0 0-1.36-1.36L4.9 12.1a.46.46 0 0 1 0-.9l4.84-1.44A1.9 1.9 0 0 0 11.1 8.4l1.44-4.84a.46.46 0 0 1 .9 0l1.44 4.84a1.9 1.9 0 0 0 1.36 1.36l4.84 1.44a.46.46 0 0 1 0 .9l-4.84 1.44a1.9 1.9 0 0 0-1.36 1.36l-1.44 4.84a.46.46 0 0 1-.9 0Z" />
      <path d="M19.2 3.6v2.6" />
      <path d="M20.5 4.9h-2.6" />
      <path d="M4.4 17.2v2" />
      <path d="M5.4 18.2h-2" />
    </>
  ),
};

export function ModuleGlyph({ name, className }: { name: ModuleIconName; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      {MODULE_PATHS[name]}
    </svg>
  );
}

/** Per-module gradient tile of the home grid (icon sits on it, white stroke). */
export const MODULE_TILE_GRADIENTS: Record<ModuleIconName, string> = {
  farsi: 'bg-gradient-to-br from-indigo-400 to-blue-500',
  alphabet: 'bg-gradient-to-br from-indigo-500 to-violet-500',
  math: 'bg-gradient-to-br from-emerald-500 to-teal-500',
  dictation: 'bg-gradient-to-br from-teal-500 to-cyan-500',
  colors: 'bg-gradient-to-br from-pink-500 to-rose-500',
  handwriting: 'bg-gradient-to-br from-rose-500 to-orange-500',
  reading: 'bg-gradient-to-br from-amber-500 to-orange-400',
  games: 'bg-gradient-to-br from-sky-500 to-blue-500',
  books: 'bg-gradient-to-br from-blue-500 to-indigo-500',
  subjects: 'bg-gradient-to-br from-cyan-500 to-sky-500',
  assistant: 'bg-gradient-to-br from-violet-600 via-primary to-indigo-500',
  science: 'bg-gradient-to-br from-teal-500 to-emerald-500',
  social: 'bg-gradient-to-br from-amber-500 to-yellow-500',
  hedieh: 'bg-gradient-to-br from-sky-500 to-cyan-400',
  quran: 'bg-gradient-to-br from-green-600 to-emerald-500',
  negarsh: 'bg-gradient-to-br from-rose-500 to-pink-500',
  thinking: 'bg-gradient-to-br from-violet-500 to-purple-500',
  'work-tech': 'bg-gradient-to-br from-cyan-600 to-blue-500',
} as const;

export type TabIconName =
  | 'home'
  | 'games'
  | 'progress'
  | 'parent'
  | 'settings'
  | 'assistant'
  | 'more'
  | 'profile'
  | 'schedule';

/**
 * Modern stroke icons for the bottom toolbar (drawn inline, no emoji).
 * Shapes follow the widely-used 24x24 stroke style (rounded caps,
 * stroke = currentColor) so they scale crisply on every screen and can
 * inherit the active/inactive color from the tab itself.
 */
const PATHS: Record<TabIconName, React.ReactNode> = {
  home: (
    <>
      <path d="M3 10.6 12 3.4l9 7.2" />
      <path d="M5.2 9.6V19a1.6 1.6 0 0 0 1.6 1.6h2.9V15a1 1 0 0 1 1-1h2.6a1 1 0 0 1 1 1v5.6h2.9a1.6 1.6 0 0 0 1.6-1.6V9.6" />
    </>
  ),
  games: (
    <>
      <line x1="6.2" y1="11.2" x2="10.2" y2="11.2" />
      <line x1="8.2" y1="9.2" x2="8.2" y2="13.2" />
      <line x1="14.9" y1="12.2" x2="15.02" y2="12.2" />
      <line x1="17.6" y1="10.2" x2="17.72" y2="10.2" />
      <path d="M16.6 5.4H7.4a4 4 0 0 0-3.98 3.6C3.1 11.9 2.6 14.9 2.6 16a2.8 2.8 0 0 0 2.8 2.8c.9 0 1.4-.5 1.9-1l1.3-1.3a1.9 1.9 0 0 1 1.35-.55h4.1c.5 0 .99.2 1.35.55L16.4 17.8c.5.5 1 1 1.9 1A2.8 2.8 0 0 0 21.1 16c0-1.1-.5-4.1-.82-6.99a4 4 0 0 0-3.68-3.61Z" />
    </>
  ),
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

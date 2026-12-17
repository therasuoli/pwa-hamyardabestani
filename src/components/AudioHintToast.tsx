import { useEffect } from 'react';
import { useAudioHint } from '../services/audio';

/**
 * Small fixed toast: appears when the browser blocked a sound clip (mobile
 * autoplay policy) and hides itself as soon as the child touches the screen
 * again (which replays the missed clip) or after a few seconds.
 */
export function AudioHintToast() {
  const visible = useAudioHint((s) => s.visible);
  const hide = useAudioHint((s) => s.hide);

  useEffect(() => {
    if (!visible) return;
    const timer = window.setTimeout(hide, 5000);
    return () => window.clearTimeout(timer);
  }, [visible, hide]);

  if (!visible) return null;

  return (
    <div
      role="status"
      className="animate-pop fixed inset-x-3 top-16 z-30 mx-auto max-w-md rounded-2xl border border-amber-200 bg-white px-4 py-3 text-center shadow-toy"
    >
      <p className="text-sm font-black text-accent">🔊 برای پخش صدا، یک بار روی صفحه لمس کن</p>
    </div>
  );
}

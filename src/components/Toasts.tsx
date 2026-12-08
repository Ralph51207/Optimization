import { useEffect } from 'react';
import { useStore } from '../store/store';

/** Short notice when a badge is earned. It closes by itself after a few seconds. */
export default function Toasts() {
  const toasts = useStore((s) => s.toasts);
  const dismiss = useStore((s) => s.dismissToast);
  useEffect(() => {
    if (!toasts.length) return;
    const timers = toasts.map((t, i) => setTimeout(() => dismiss(t.id), 3200 + i * 400));
    return () => timers.forEach(clearTimeout);
  }, [toasts, dismiss]);
  return (
    <div className="toasts" aria-live="polite">
      {toasts.slice(-2).map((t) => (
        <div key={t.id} className="toast">
          <p>
            <strong>{t.title}</strong> {t.body}
          </p>
          <button type="button" className="link-btn" onClick={() => dismiss(t.id)}>
            Close
          </button>
        </div>
      ))}
    </div>
  );
}

import { useEffect } from 'react';
import { useStore } from '../store/store';
import Icon from './Icon';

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
          <Icon name="star" size={16} className="on" />
          <div>
            <b>{t.title}</b>
            <p>{t.body}</p>
          </div>
          <button type="button" className="icon-btn" aria-label="Dismiss" onClick={() => dismiss(t.id)}>
            <Icon name="x" size={12} />
          </button>
        </div>
      ))}
    </div>
  );
}

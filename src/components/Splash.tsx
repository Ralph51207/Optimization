import { useEffect } from 'react';

/** Short, skippable boot splash (once per session, never when effects are off). */
export default function Splash({ onDone }: { onDone: () => void }) {
  useEffect(() => {
    const t = setTimeout(onDone, 1300);
    const skip = () => onDone();
    window.addEventListener('keydown', skip);
    window.addEventListener('pointerdown', skip);
    return () => {
      clearTimeout(t);
      window.removeEventListener('keydown', skip);
      window.removeEventListener('pointerdown', skip);
    };
  }, [onDone]);
  return (
    <div className="splash" role="status" aria-label="Loading OptiQuest">
      <div className="splash-inner">
        <div className="splash-title">
          Opti<b>Quest</b>
        </div>
        <div className="splash-line">Booting optimizer…</div>
        <div className="splash-bar">
          <span />
        </div>
        <div className="splash-skip">press any key to skip</div>
      </div>
    </div>
  );
}

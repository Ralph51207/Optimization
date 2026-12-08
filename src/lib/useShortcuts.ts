import { useEffect, useRef } from 'react';
import type { Playback } from './usePlayback';
import { navigate } from './useRoute';

/** Global playback shortcuts; disabled while typing in a field. */
export function useShortcuts(pb: Playback | null, handlers: { onFit?: () => void; onRun?: () => void }) {
  const ref = useRef({ pb, handlers });
  ref.current = { pb, handlers };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      const typing = t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable);
      const { pb, handlers } = ref.current;
      if (typing) {
        if (e.key === 'Enter' && t!.tagName === 'INPUT' && t!.dataset.run !== 'off' && handlers.onRun) {
          e.preventDefault();
          handlers.onRun();
        }
        return;
      }
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === '?') {
        navigate('help', 'shortcuts');
        return;
      }
      if (t && t.tagName === 'BUTTON' && (e.key === ' ' || e.key === 'Enter')) return;
      if (!pb) return;
      switch (e.key) {
        case ' ':
          e.preventDefault();
          pb.toggle();
          break;
        case 'ArrowRight':
          e.preventDefault();
          pb.forward();
          break;
        case 'ArrowLeft':
          e.preventDefault();
          pb.back();
          break;
        case 'Home':
          e.preventDefault();
          pb.reset();
          break;
        case 'End':
          e.preventDefault();
          pb.end();
          break;
        case 'r':
        case 'R':
          pb.reset();
          break;
        case 'f':
        case 'F':
          handlers.onFit?.();
          break;
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
}

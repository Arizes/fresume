import { useEffect, useState } from 'react';

/**
 * Phones, in either orientation. The device sizes catch phones held sideways, and unlike `max-height`
 * they do not change when the on-screen keyboard opens. Keep in step with `phone` in index.css.
 */
const PHONE_QUERY = '(max-width: 767px), (max-device-width: 500px), (max-device-height: 500px)';

export function usePhone(): boolean {
  const [phone, setPhone] = useState(() => window.matchMedia(PHONE_QUERY).matches);
  useEffect(() => {
    // Not a matchMedia listener: those also fire while the page is laid out for printing.
    const update = () => setPhone(window.matchMedia(PHONE_QUERY).matches);
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, []);
  return phone;
}

interface CloseWatcherLike {
  onclose: (() => void) | null;
  destroy: () => void;
}

/** Closes a panel with Escape, or with the back gesture on Android, instead of leaving the editor. */
export function useCloseRequest(open: boolean, onClose: () => void) {
  useEffect(() => {
    if (!open) return;
    const Watcher = (window as unknown as { CloseWatcher?: new () => CloseWatcherLike }).CloseWatcher;
    if (Watcher) {
      const watcher = new Watcher();
      watcher.onclose = onClose;
      return () => watcher.destroy();
    }
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // Only opening and closing matter; a new callback must not restart the watcher.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);
}

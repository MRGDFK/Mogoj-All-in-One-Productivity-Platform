import { useCallback, useEffect, useRef, useState } from "react";

const SAVE_DELAY_MS = 800;

/**
 * A text field that saves itself: shortly after typing stops, on blur (`flush`) and when the screen closes.
 * Shows what was typed until the field is left, then follows the stored value again, unless `keep` is set.
 */
export function useAutosave(stored: string, save: (value: string) => void, { keep = false } = {}) {
  const [draft, setDraft] = useState<string | null>(null);
  const dirty = useRef<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const saveRef = useRef(save);
  useEffect(() => {
    saveRef.current = save;
  });

  const flush = useCallback(() => {
    clearTimeout(timer.current);
    if (dirty.current === null) return;
    const value = dirty.current;
    dirty.current = null;
    saveRef.current(value);
  }, []);
  useEffect(() => flush, [flush]);

  return {
    value: draft ?? stored,
    onChangeText(value: string) {
      setDraft(value);
      dirty.current = value;
      clearTimeout(timer.current);
      timer.current = setTimeout(flush, SAVE_DELAY_MS);
    },
    onBlur() {
      flush();
      if (!keep) setDraft(null);
    },
  };
}

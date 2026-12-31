import { useSyncExternalStore } from "react";

const QUERY = "(hover: hover) and (pointer: fine)";
const subscribe = (onChange: () => void) => {
  const media = window.matchMedia(QUERY);
  media.addEventListener("change", onChange);
  return () => media.removeEventListener("change", onChange);
};

/** Dragging is for a mouse. On touch a draggable element would swallow the scroll, so there a tap does the job. */
export function useFinePointer() {
  return useSyncExternalStore(subscribe, () => window.matchMedia(QUERY).matches, () => false);
}

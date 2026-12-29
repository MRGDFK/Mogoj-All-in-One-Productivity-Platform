import { MouseSensor, TouchSensor, useSensor, useSensors } from "@dnd-kit/core";

/** Mouse: drag after a few pixels. Touch: hold first, so a swipe that starts on a card still scrolls. */
export function useDragSensors(mouseDistance: number) {
  return useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: mouseDistance } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 250, tolerance: 8 } }),
  );
}

/** For buttons inside a draggable: pressing them must not start a drag. */
export const noDrag = {
  onMouseDown: (e: React.MouseEvent) => e.stopPropagation(),
  onTouchStart: (e: React.TouchEvent) => e.stopPropagation(),
};

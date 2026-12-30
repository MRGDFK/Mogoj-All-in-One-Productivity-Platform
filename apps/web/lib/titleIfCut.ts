import type { MouseEvent } from "react";

/**
 * Spread on a row's title button: the browser tooltip shows the full name only when the row cuts it off.
 * A tooltip repeating a name you can already read just covers what is next to it.
 */
export function titleIfCut(text: string) {
  return {
    onMouseEnter: (e: MouseEvent<HTMLElement>) => {
      const el = e.currentTarget;
      const label = el.querySelector('[class*="line-clamp"], .truncate') ?? el;
      // A few px of slack: letters with tails can overflow a tight line without being cut
      const cut = label.scrollWidth > label.clientWidth + 1 || label.scrollHeight > label.clientHeight + 6;
      el.title = cut ? text : "";
    },
  };
}

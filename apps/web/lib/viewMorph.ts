interface Edges {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/** Where one view draws a task, project or area */
interface Place {
  el: HTMLElement;
  /** The whole item, and the part of it its scrollers let through, once its view is on screen */
  full: Edges;
  seen: Edges;
  onScreen: boolean;
}

/** One item's trip between two views. With one side missing it shrinks away, or grows in, where it is. */
export interface Morph {
  from: Place | null;
  to: Place | null;
}

/** Leaves room to scroll a little while the animation runs */
const FAR = 300;
/** Less than this showing (px) counts as hidden */
const SLIVER = 6;

/**
 * Items (`data-morph={id}`) that move when `to` replaces `from`. Each has at least one place on
 * screen: a card can fly in from below the fold, or off to it.
 */
export function findMorphs(from: Element, to: Element): Morph[] {
  // The next panel waits beside the current one: same height, one or more panel widths away
  const before = placesIn(from, 0);
  const after = placesIn(to, to.getBoundingClientRect().left - from.getBoundingClientRect().left);
  const morphs: Morph[] = [];
  for (const [id, a] of before) {
    const b = after.get(id) ?? null;
    if (a.onScreen || b?.onScreen) morphs.push({ from: a, to: b });
  }
  for (const [id, b] of after) {
    if (b.onScreen && !before.has(id)) morphs.push({ from: null, to: b });
  }
  return morphs;
}

const inside = (a: Edges, b: Edges): Edges => ({
  left: Math.max(a.left, b.left),
  top: Math.max(a.top, b.top),
  right: Math.min(a.right, b.right),
  bottom: Math.min(a.bottom, b.bottom),
});

/** The panel's items by id, without those hidden inside a scroller. `aside` is how far away the panel waits. */
function placesIn(panel: Element, aside: number): Map<string, Place> {
  const windows = new Map<Element, Edges>();
  /** What the scrollers and clipping boxes from here up to the panel let through */
  const windowOf = (box: Element): Edges => {
    const known = windows.get(box);
    if (known) return known;
    let edges: Edges =
      box === panel || !box.parentElement
        ? { left: -Infinity, top: -Infinity, right: Infinity, bottom: Infinity }
        : windowOf(box.parentElement);
    const { overflowX, overflowY } = getComputedStyle(box);
    if (overflowX !== "visible" || overflowY !== "visible") {
      const { left, top, right, bottom } = box.getBoundingClientRect();
      const x = overflowX !== "visible";
      const y = overflowY !== "visible";
      edges = inside(edges, {
        left: x ? left : -Infinity,
        right: x ? right : Infinity,
        top: y ? top : -Infinity,
        bottom: y ? bottom : Infinity,
      });
    }
    windows.set(box, edges);
    return edges;
  };

  const places = new Map<string, Place>();
  for (const el of panel.querySelectorAll<HTMLElement>("[data-morph]")) {
    const box = el.getBoundingClientRect();
    const seen = inside(box, windowOf(el.parentElement!));
    if (seen.right - seen.left < Math.min(SLIVER, box.width) || seen.bottom - seen.top < Math.min(SLIVER, box.height)) continue;
    const shown = ({ left, top, right, bottom }: Edges): Edges => ({ left: left - aside, top, right: right - aside, bottom });
    places.set(el.dataset.morph!, {
      el,
      full: shown(box),
      seen: shown(seen),
      onScreen: seen.bottom > 0 && seen.top < window.innerHeight,
    });
  }
  return places;
}

/** Names one side of every trip, so the browser reads both sides as one moving thing; null clears both. */
export function setMorphNames(morphs: Morph[], side: "from" | "to" | null) {
  for (const { from, to } of morphs) {
    for (const place of [from, to]) {
      if (!place) continue;
      place.el.style.removeProperty("view-transition-name");
      place.el.style.removeProperty("view-transition-class");
    }
  }
  if (!side) return;
  morphs.forEach((morph, i) => {
    const place = morph[side];
    if (!place) return;
    place.el.style.setProperty("view-transition-name", `morph-${i}`);
    place.el.style.setProperty("view-transition-class", "morph");
  });
}

const cropped = ({ full, seen }: Place) =>
  seen.left - full.left > 1 || seen.top - full.top > 1 || full.right - seen.right > 1 || full.bottom - seen.bottom > 1;

/**
 * Sends items that a scroller partly hides (a project's bar can be months wide) from visible part to
 * visible part. Left to itself the browser moves the whole box, across the sidebar and off the page.
 * Call when the transition is ready: its own animations supply the timing and the page offset.
 */
export function cropMorphs(morphs: Morph[]) {
  const page = document.documentElement;
  morphs.forEach(({ from, to }, i) => {
    const first = from ?? to;
    const last = to ?? from;
    if (!first || !last || (!cropped(first) && !cropped(last))) return;
    const group = `::view-transition-group(morph-${i})`;
    const style = getComputedStyle(page, group);
    // Where the browser starts the whole box, which on phones is not quite the window's own position
    const start = new DOMMatrixReadOnly(style.transform);
    const x = start.m41 - first.full.left;
    const y = start.m42 - first.full.top;
    const timing = { duration: parseFloat(style.animationDuration) * 1000, fill: "both" } as const;
    const at = ({ seen }: Place) => ({
      transform: `translate(${seen.left + x}px, ${seen.top + y}px)`,
      width: `${seen.right - seen.left}px`,
      height: `${seen.bottom - seen.top}px`,
    });
    page.animate([at(first), at(last)], { ...timing, easing: style.animationTimingFunction, pseudoElement: group });
    for (const [side, place] of [["old", from], ["new", to]] as const) {
      if (!place) continue;
      const objectPosition = `${place.full.left - place.seen.left}px ${place.full.top - place.seen.top}px`;
      page.animate([{ objectPosition }, { objectPosition }], { ...timing, pseudoElement: `::view-transition-${side}(morph-${i})` });
    }
  });
}

/**
 * Stops the browser drawing items well outside the window, which it would otherwise do on every frame
 * (with 200 tasks that halved the frame rate). Each keeps its height, so nothing moves.
 * Only for the length of the animation: it would clip the glow of critical tasks. Returns the undo.
 */
export function pauseFarItems(root: Element, morphs: Morph[]): () => void {
  const flying = new Set(morphs.flatMap(({ from, to }) => [from?.el, to?.el]));
  const far: { el: HTMLElement; height: number }[] = [];
  for (const el of root.querySelectorAll<HTMLElement>("[data-morph]")) {
    if (flying.has(el)) continue;
    const box = el.getBoundingClientRect();
    if (box.bottom < -FAR || box.top > window.innerHeight + FAR) far.push({ el, height: box.height });
  }
  for (const { el, height } of far) {
    el.style.setProperty("height", `${height}px`);
    el.style.setProperty("content-visibility", "hidden");
  }
  return () => {
    for (const { el } of far) {
      el.style.removeProperty("height");
      el.style.removeProperty("content-visibility");
    }
  };
}

import { EMPTY_DRAFT, type InboxType } from "@mogoj/shared";

const EMPTY = { draft: EMPTY_DRAFT, description: "", type: "task" as InboxType };

/** What was being typed when Quick Capture closed without saving: a tap outside mustn't lose it. */
export const unsentCapture = { current: EMPTY };

export const clearUnsentCapture = () => {
  unsentCapture.current = EMPTY;
};

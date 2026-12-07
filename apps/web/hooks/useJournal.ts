"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { ApiResponse, JournalEntry, JournalListItem, UpsertJournalInput } from "@mogoj/shared";
import { api } from "@/lib/api";
import { getJournalDay } from "@/lib/journalDay";

const JOURNAL_KEY = ["journal"] as const;
const dayKey = (day: string) => [...JOURNAL_KEY, "day", day] as const;

const DEBOUNCE_MS = 800;
const ROLLOVER_CHECK_MS = 60_000;
const MAX_RETRY_DELAY_MS = 30_000;

export function useJournalList() {
  return useQuery({
    queryKey: JOURNAL_KEY,
    queryFn: async () => {
      const { data } = await api.get<ApiResponse<JournalListItem[]>>("/journal");
      if (!data.success) throw new Error(data.message);
      return data.data;
    },
  });
}

export function useJournalEntry(day: string | null) {
  return useQuery({
    queryKey: dayKey(day ?? ""),
    queryFn: async () => {
      const { data } = await api.get<ApiResponse<JournalEntry | null>>(`/journal/day/${day}`);
      if (!data.success) throw new Error(data.message);
      return data.data;
    },
    enabled: Boolean(day),
  });
}

async function putEntry(day: string, input: UpsertJournalInput, keepalive: boolean) {
  // keepalive lets the last save outlive a closing tab; the fetch adapter keeps axios' CSRF interceptor
  const config = keepalive ? { adapter: "fetch" as const, fetchOptions: { keepalive: true } } : undefined;
  const { data } = await api.put<ApiResponse<JournalEntry | null>>(`/journal/day/${day}`, input, config);
  if (!data.success) throw new Error(data.message);
  return data.data;
}

export function useDeleteJournal() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id }: { id: string; day: string }) => {
      const { data } = await api.delete<ApiResponse<null>>(`/journal/${id}`);
      if (!data.success) throw new Error(data.message);
    },
    onSuccess: (_, { day }) => {
      queryClient.setQueryData(dayKey(day), null);
      queryClient.invalidateQueries({ queryKey: JOURNAL_KEY, exact: true });
    },
  });
}

export type SaveStatus = "idle" | "saving" | "saved" | "error";

/**
 * Debounced autosave for one journal day. Mount it in a component keyed by the day: unmounting
 * (navigation, day rollover, closing the sheet) flushes the pending save for that day. Saves run
 * one at a time so an older one can never land after a newer one.
 */
export function useJournalAutosave(day: string) {
  const queryClient = useQueryClient();
  const [status, setStatus] = useState<SaveStatus>("idle");
  const pending = useRef<UpsertJournalInput | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const chain = useRef<Promise<void>>(Promise.resolve());
  const retries = useRef(0);
  const mounted = useRef(true);

  const flush = useCallback(
    (keepalive = false) => {
      clearTimeout(timer.current);
      const input = pending.current;
      if (!input) return chain.current;
      pending.current = null;
      if (mounted.current) setStatus("saving");
      chain.current = chain.current.then(async () => {
        try {
          const entry = await putEntry(day, input, keepalive);
          retries.current = 0;
          // Keep the cached entry equal to what was saved, so reopening the day never shows stale text
          queryClient.setQueryData(dayKey(day), entry);
          queryClient.invalidateQueries({ queryKey: JOURNAL_KEY, exact: true });
          if (mounted.current && !pending.current) setStatus("saved");
        } catch {
          // Put the failed edit back under any newer ones and retry with backoff
          pending.current = { ...input, ...pending.current };
          if (mounted.current) setStatus("error");
          if (!mounted.current && retries.current >= 5) return;
          const delay = Math.min(MAX_RETRY_DELAY_MS, 2_000 * 2 ** retries.current++);
          timer.current = setTimeout(() => void flush(), delay);
        }
      });
      return chain.current;
    },
    [day, queryClient],
  );

  const schedule = useCallback(
    (patch: UpsertJournalInput) => {
      pending.current = { ...pending.current, ...patch };
      clearTimeout(timer.current);
      timer.current = setTimeout(() => void flush(), DEBOUNCE_MS);
    },
    [flush],
  );

  useEffect(() => {
    mounted.current = true;
    const onPageHide = () => void flush(true);
    const onHidden = () => document.visibilityState === "hidden" && void flush(true);
    window.addEventListener("pagehide", onPageHide);
    document.addEventListener("visibilitychange", onHidden);
    return () => {
      window.removeEventListener("pagehide", onPageHide);
      document.removeEventListener("visibilitychange", onHidden);
      mounted.current = false;
      void flush();
    };
  }, [flush]);

  /** Drops unsaved edits (before a delete, so the unmount flush can't recreate the entry). */
  const cancel = useCallback(() => {
    clearTimeout(timer.current);
    pending.current = null;
  }, []);

  return { status, schedule, flush, cancel };
}

/**
 * Dev-only clock shift for testing the 4 AM rollover: open /my-day?journalNow=2026-12-05T03:59:30
 * and the app's journal clock starts there and keeps ticking. Ignored in production builds.
 */
function journalClockOffset(): number {
  if (process.env.NODE_ENV === "production" || typeof window === "undefined") return 0;
  const raw = new URLSearchParams(window.location.search).get("journalNow");
  const at = raw ? Date.parse(raw) : Number.NaN;
  return Number.isNaN(at) ? 0 : at - Date.now();
}

/**
 * Today's journal day, re-checked every minute and on window focus. null until mounted, because
 * the server can't know the viewer's timezone (rendering it there would mismatch on hydration).
 */
export function useJournalDay(): string | null {
  const [day, setDay] = useState<string | null>(null);
  useEffect(() => {
    const offset = journalClockOffset();
    const check = () => setDay(getJournalDay(new Date(Date.now() + offset)));
    check();
    const id = setInterval(check, ROLLOVER_CHECK_MS);
    window.addEventListener("focus", check);
    return () => {
      clearInterval(id);
      window.removeEventListener("focus", check);
    };
  }, []);
  return day;
}

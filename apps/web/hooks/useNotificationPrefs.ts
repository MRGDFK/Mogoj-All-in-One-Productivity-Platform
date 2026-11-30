"use client";

import { useCallback, useMemo } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { readNotificationPrefs, withNotificationPrefs, type AuthUser, type NotificationPrefs } from "@mogoj/shared";
import { ME_QUERY_KEY, useMe, useUpdateProfile } from "@/hooks/useAuth";
import { getApiErrorMessage } from "@/lib/api";

/** `preferences.notifications` plus an optimistic setter (same pattern as useQuickCaptureShortcut). */
export function useNotificationPrefs() {
  const queryClient = useQueryClient();
  const { data: me } = useMe();
  const { mutate } = useUpdateProfile();
  const prefs = useMemo(() => readNotificationPrefs(me?.preferences), [me?.preferences]);

  const setPrefs = useCallback(
    (next: NotificationPrefs) => {
      const current = queryClient.getQueryData<AuthUser | null>(ME_QUERY_KEY);
      if (!current) return;
      // PATCH /auth/profile replaces preferences wholesale, so always send the merged object
      const preferences = withNotificationPrefs(current.preferences, next);
      queryClient.setQueryData(ME_QUERY_KEY, { ...current, preferences });
      mutate(
        { preferences },
        {
          onError: (err) => {
            queryClient.setQueryData(ME_QUERY_KEY, current);
            toast.error(getApiErrorMessage(err) || "Couldn't save notification settings");
          },
        },
      );
    },
    [queryClient, mutate],
  );

  return { prefs, setPrefs };
}

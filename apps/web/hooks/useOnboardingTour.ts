"use client";

import { useCallback } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { shouldShowTour, withTourDone, withTourPending, type AuthUser } from "@mogoj/shared";
import { ME_QUERY_KEY, useMe, useUpdateProfile } from "@/hooks/useAuth";
import { getApiErrorMessage } from "@/lib/api";

type Prefs = AuthUser["preferences"];

/** Whether the first-run tour should show, plus optimistic finish/replay. */
export function useOnboardingTour() {
  const queryClient = useQueryClient();
  const { data: me } = useMe();
  const { mutate } = useUpdateProfile();

  const save = useCallback(
    (update: (prefs: Prefs) => Prefs) => {
      const current = queryClient.getQueryData<AuthUser | null>(ME_QUERY_KEY);
      if (!current) return;
      // PATCH /auth/profile replaces preferences wholesale, so always send the merged object
      const preferences = update(current.preferences);
      queryClient.setQueryData(ME_QUERY_KEY, { ...current, preferences });
      mutate(
        { preferences },
        {
          onError: (err) => {
            queryClient.setQueryData(ME_QUERY_KEY, current);
            toast.error(getApiErrorMessage(err) || "Couldn't save your progress");
          },
        },
      );
    },
    [queryClient, mutate],
  );

  return {
    open: shouldShowTour(me?.preferences),
    name: me?.name,
    finish: useCallback(() => save(withTourDone), [save]),
    replay: useCallback(() => save(withTourPending), [save]),
  };
}

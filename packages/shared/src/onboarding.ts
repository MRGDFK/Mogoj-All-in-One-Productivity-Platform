type Prefs = Record<string, unknown>;

// Set only on accounts created after the tour shipped, so existing users never see it.
export const NEW_USER_PREFERENCES: Prefs = { tourPending: true };

export function shouldShowTour(prefs: Prefs | undefined): boolean {
  return prefs?.tourPending === true;
}

/** Preferences with the tour finished or skipped. PATCH /auth/profile replaces preferences, so send all of it. */
export function withTourDone(prefs: Prefs | undefined): Prefs {
  return { ...(prefs ?? {}), tourPending: false };
}

/** Preferences with the tour queued again (Settings → Replay tour). */
export function withTourPending(prefs: Prefs | undefined): Prefs {
  return { ...(prefs ?? {}), tourPending: true };
}

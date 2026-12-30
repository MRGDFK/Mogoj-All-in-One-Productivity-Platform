/** Answer of GET /auth/signup-status. `opensAt` is set only while signup is waiting for its opening time. */
export interface SignupStatus {
  open: boolean;
  opensAt: string | null;
}

/** `allowed` is the master switch; `opensAt` (ISO with offset) only delays it. */
export function signupStatus({ allowed, opensAt, now }: { allowed: boolean; opensAt?: string; now: Date }): SignupStatus {
  if (!allowed) return { open: false, opensAt: null };
  if (opensAt && now.getTime() < Date.parse(opensAt)) return { open: false, opensAt };
  return { open: true, opensAt: null };
}

/** The announced day ("January 1"): the date as written in `opensAt`, the same for every viewer. */
export function openingDay(opensAt: string): string {
  return new Date(`${opensAt.slice(0, 10)}T12:00:00Z`).toLocaleDateString("en-US", { month: "long", day: "numeric", timeZone: "UTC" });
}

export const signupClosedMessage = ({ opensAt }: SignupStatus): string =>
  opensAt ? `Signup opens on ${openingDay(opensAt)}` : "Registration is disabled";

const HOUR = 60 * 60 * 1000;

/** How long an open page waits before asking again: until the opening, with a floor for clocks that run fast. */
export function signupRecheckMs(status: SignupStatus | undefined, now: Date): number | false {
  if (!status?.opensAt) return false;
  return Math.min(Math.max(Date.parse(status.opensAt) - now.getTime() + 1000, 15_000), HOUR);
}

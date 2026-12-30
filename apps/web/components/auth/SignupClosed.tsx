import { openingDay } from "@mogoj/shared";

/** What the sign-up page shows instead of the form until signup opens, or while it is switched off. */
export function SignupClosed({ opensAt }: { opensAt: string | null }) {
  if (!opensAt) {
    return (
      <>
        <h1 className="text-lg font-semibold">Signup is closed</h1>
        <p className="mt-1 text-sm text-muted-foreground">Mogoj isn&apos;t taking new accounts right now.</p>
      </>
    );
  }
  return (
    <>
      <h1 className="text-2xl font-semibold">Opens {openingDay(opensAt)}</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        You can create your free account from{" "}
        <time dateTime={opensAt} className="font-medium text-foreground">
          {new Date(opensAt).toLocaleString("en-US", { month: "long", day: "numeric", hour: "numeric", minute: "2-digit" })}
        </time>
        , your time. Leave this page open and the form appears by itself.
      </p>
    </>
  );
}

import { Fragment } from "react";
import Link from "next/link";
import { cn } from "@/lib/utils";

export interface SummaryPart {
  /** The bold bit: a count, "2 of 4", or "Nothing". */
  strong: string | number;
  text: string;
  tone?: "danger";
  /** Opens the matching filtered list. */
  href?: string;
}

const LINK =
  "rounded-sm underline-offset-4 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring";

function Words({ part: p }: { part: SummaryPart }) {
  return (
    <>
      <span className={cn("font-semibold tabular-nums", !p.tone && "text-foreground")}>{p.strong}</span>{" "}
      <span className={cn(p.tone && "font-semibold")}>{p.text}</span>
    </>
  );
}

/** "7 open, 2 overdue, 2 critical": the page's numbers as one sentence. Falsy parts are left out. */
export function SummaryLine({ parts }: { parts: (SummaryPart | false | null | undefined)[] }) {
  const shown = parts.filter((p): p is SummaryPart => Boolean(p));
  return (
    <>
      {shown.map((p, i) => (
        <Fragment key={p.text}>
          {i > 0 && ", "}
          {p.href ? (
            <Link href={p.href} className={cn(LINK, p.tone && "text-danger-text")}>
              <Words part={p} />
            </Link>
          ) : (
            <span className={cn(p.tone && "font-semibold text-danger-text")}>
              <Words part={p} />
            </span>
          )}
        </Fragment>
      ))}
    </>
  );
}

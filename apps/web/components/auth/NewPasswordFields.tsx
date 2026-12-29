"use client";

import { useId } from "react";
import { Check } from "lucide-react";
import { passwordRules, passwordsMatch, passwordStrength, type StrengthLevel } from "@mogoj/shared";
import { Input } from "@/components/shared/Input";
import { Label } from "@/components/shared/Label";
import { cn } from "@/lib/utils";

const STRENGTH_COLOR: Record<StrengthLevel, string> = {
  Weak: "var(--prio-critical)",
  Fair: "var(--prio-high)",
  Good: "var(--prio-medium)",
  Strong: "var(--prio-low)",
};

/** Fills and changes colour as the password gets harder to guess. Advice only: the checklist decides. */
function StrengthMeter({ password, known }: { password: string; known?: string[] }) {
  const { score, level } = passwordStrength(password, known);
  const color = level ? STRENGTH_COLOR[level] : "transparent";
  return (
    <div className="flex items-center gap-3 pt-1 text-xs">
      <div
        role="meter"
        aria-label="Password strength"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(score * 100)}
        aria-valuetext={level ?? "Nothing typed yet"}
        className="h-1.5 flex-1 overflow-hidden rounded-full bg-black/40 shadow-[inset_0_0_0_1px_rgb(255_255_255/0.08)]"
      >
        <div
          className="h-full w-full origin-left rounded-full transition-[scale,background-color] duration-(--dur-slow) ease-soft"
          style={{ scale: `${score} 1`, backgroundColor: color }}
        />
      </div>
      <span aria-hidden className="w-12 text-right text-muted-foreground">
        {level ?? "Strength"}
      </span>
    </div>
  );
}

/** Choosing a password: typed twice, with a strength meter and a checklist that ticks off each rule while typing. */
export function NewPasswordFields({
  label,
  password,
  onPassword,
  again,
  onAgain,
  known,
}: {
  label: string;
  password: string;
  onPassword: (value: string) => void;
  again: string;
  onAgain: (value: string) => void;
  /** Text that makes a password easier to guess: the person's name and email. */
  known?: string[];
}) {
  const listId = useId();
  const checks = [
    ...passwordRules(password),
    { id: "match", label: "Both passwords match", met: passwordsMatch(password, again) },
  ];

  return (
    <>
      <div className="space-y-1.5">
        <Label htmlFor="password">{label}</Label>
        <Input
          id="password"
          type="password"
          autoComplete="new-password"
          aria-describedby={listId}
          value={password}
          onChange={(e) => onPassword(e.target.value)}
          required
        />
        <StrengthMeter password={password} known={known} />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="password-again">Type it again</Label>
        <Input
          id="password-again"
          type="password"
          autoComplete="new-password"
          value={again}
          onChange={(e) => onAgain(e.target.value)}
          required
        />
      </div>
      <ul id={listId} className="grid gap-1.5 pt-0.5 text-xs">
        {checks.map(({ id, label: rule, met }) => (
          <li
            key={id}
            className={cn(
              "flex items-center gap-2 transition-colors duration-(--dur-base) ease-soft",
              met ? "text-foreground" : "text-muted-foreground",
            )}
          >
            <span
              aria-hidden
              className={cn(
                "flex size-3.5 shrink-0 items-center justify-center rounded-full border transition-colors duration-(--dur-base) ease-soft",
                met ? "border-brand bg-brand" : "border-white/25",
              )}
            >
              <Check
                strokeWidth={3.5}
                className={cn(
                  "size-2.5 text-background transition-[opacity,scale] duration-(--dur-base) ease-soft",
                  met ? "scale-100 opacity-100" : "scale-50 opacity-0",
                )}
              />
            </span>
            {rule}
            <span className="sr-only">{met ? " (done)" : " (not yet)"}</span>
          </li>
        ))}
      </ul>
      {/* Screen readers hear the count change, not the whole list on every key */}
      <p role="status" className="sr-only">
        {password &&
          `${checks.filter((c) => c.met).length} of ${checks.length} password checks done. Strength: ${passwordStrength(password, known).level}`}
      </p>
    </>
  );
}

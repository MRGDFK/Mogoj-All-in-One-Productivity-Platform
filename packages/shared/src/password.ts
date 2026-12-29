import { z } from "zod";

// What a new password needs: sign-up and reset, checked by the API and ticked off live on the web.
// Logging in never uses these, so passwords chosen before the rules keep working.

const RULES = [
  { id: "length", label: "8 characters or more", needs: "8 characters or more", test: (p: string) => p.length >= 8 },
  { id: "capital", label: "One capital letter", needs: "one capital letter", test: (p: string) => /\p{Lu}/u.test(p) },
  { id: "small", label: "One small letter", needs: "one small letter", test: (p: string) => /\p{Ll}/u.test(p) },
  // Not a letter (or a mark on one, like a Bangla vowel sign), number or space
  { id: "special", label: "One special character", needs: "one special character", test: (p: string) => /[^\p{L}\p{M}\p{N}\s]/u.test(p) },
] as const;

export interface PasswordRule {
  id: (typeof RULES)[number]["id"];
  label: string;
  met: boolean;
}

export function passwordRules(password: string): PasswordRule[] {
  return RULES.map(({ id, label, test }) => ({ id, label, met: test(password) }));
}

/** The password typed twice. An empty second field is not a match yet. */
export function passwordsMatch(password: string, again: string): boolean {
  return again.length > 0 && password === again;
}

export const newPasswordSchema = z
  .string()
  .max(72)
  .superRefine((password, ctx) => {
    for (const { needs, test } of RULES) {
      if (!test(password)) ctx.addIssue({ code: z.ZodIssueCode.custom, message: `Password needs ${needs}` });
    }
  });

export type StrengthLevel = "Weak" | "Fair" | "Good" | "Strong";

// What people reach for first. Compared after undoing swaps like @ for a and 0 for o.
const COMMON = [
  "password", "passw", "qwerty", "qwertz", "asdf", "zxcv", "admin", "welcome", "letmein", "iloveyou", "monkey", "dragon",
  "football", "cricket", "master", "login", "secret", "hello", "bangladesh", "bangla", "dhaka", "mogoj",
];
const SWAPS: Record<string, string> = { "@": "a", "4": "a", "3": "e", "1": "i", "!": "i", "0": "o", "$": "s", "5": "s", "7": "t" };

const FAIR = 0.5;
const GOOD = 0.7;
const STRONG_BITS = 70;

/**
 * A rough guess at how hard a password is to guess, for the live meter. Only advice: the rules above decide
 * what is accepted. Common words, `known` text (the person's name and email), years, runs like "abc" or "111"
 * and repeated chunks add almost nothing, so "Password1!" is weak although it passes every rule.
 */
export function passwordStrength(password: string, known: string[] = []): { score: number; level: StrengthLevel | null } {
  if (!password) return { score: 0, level: null };

  const text = password.toLowerCase().replace(/(.{2,}?)\1+/gu, "$1");
  const plain = [...text].map((c) => SWAPS[c] ?? c).join("");
  const words = [...COMMON, ...known.flatMap((k) => k.toLowerCase().split(/[^\p{L}\p{N}]+/u))].filter((w) => w.length >= 3);

  // Each guessable part counts as one character, wherever it sits
  const guessable = new Array<boolean>(text.length).fill(false);
  let characters = 0;
  const mark = (start: number, length: number) => {
    if (guessable.slice(start, start + length).every(Boolean)) return;
    guessable.fill(true, start, start + length);
    characters += 1;
  };
  for (const word of words) {
    for (const source of [text, plain]) {
      for (let at = source.indexOf(word); at !== -1; at = source.indexOf(word, at + word.length)) mark(at, word.length);
    }
  }
  for (const year of text.matchAll(/(?:19|20)\d\d/g)) mark(year.index, 4);
  for (let i = 0; i < text.length; i++) {
    if (guessable[i]) continue;
    const step = i > 0 && !guessable[i - 1] ? Math.abs(text.charCodeAt(i) - text.charCodeAt(i - 1)) : 2;
    characters += step <= 1 ? 0.25 : 1;
  }

  const alphabet =
    (/\p{Ll}/u.test(password) ? 26 : 0) +
    (/\p{Lu}/u.test(password) ? 26 : 0) +
    (/\p{N}/u.test(password) ? 10 : 0) +
    (/[^\p{Ll}\p{Lu}\p{N}]/u.test(password) ? 33 : 0);
  const bits = characters * Math.log2(alphabet);
  // A password we would refuse can't look good, and one that is too short stays weak
  const unmet = passwordRules(password).filter((r) => !r.met);
  const limit = unmet.some((r) => r.id === "length") ? FAIR - 0.01 : unmet.length ? GOOD - 0.01 : 1;
  const score = Math.min(bits / STRONG_BITS, limit);
  return { score, level: score >= 1 ? "Strong" : score >= GOOD ? "Good" : score >= FAIR ? "Fair" : "Weak" };
}

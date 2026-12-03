import Link from "next/link";
import { MogojMark } from "@/components/layout/MogojMark";

export default function LegalLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-2xl px-5 py-12">
      <Link href="/" className="mb-8 inline-flex items-center gap-2.5 text-lg font-medium">
        <MogojMark size={22} />
        Mogoj
      </Link>
      <article className="glass rounded-2xl border border-white/10 p-6 text-sm leading-relaxed text-muted-foreground sm:p-8 [&_a]:text-foreground [&_a]:underline [&_h1]:mb-1 [&_h1]:text-2xl [&_h1]:font-semibold [&_h1]:text-foreground [&_h2]:mt-8 [&_h2]:mb-2 [&_h2]:text-base [&_h2]:font-medium [&_h2]:text-foreground [&_li]:mb-1 [&_p]:mb-3 [&_ul]:mb-3 [&_ul]:list-disc [&_ul]:pl-5">
        {children}
      </article>
      <nav className="mt-6 flex gap-4 text-xs text-muted-foreground">
        <Link href="/privacy" className="hover:text-foreground">Privacy</Link>
        <Link href="/terms" className="hover:text-foreground">Terms</Link>
        <Link href="/login" className="hover:text-foreground">Log in</Link>
      </nav>
    </div>
  );
}

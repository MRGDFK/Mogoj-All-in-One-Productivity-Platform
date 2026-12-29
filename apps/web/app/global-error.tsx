"use client";

import "./globals.css";
import { ErrorScreen } from "@/components/shared/ErrorScreen";

/** Replaces the whole page when the root layout itself crashes. */
export default function GlobalError({ error }: { error: Error }) {
  return (
    <html lang="en" className="dark h-full antialiased">
      <body className="min-h-full">
        <ErrorScreen error={error} />
      </body>
    </html>
  );
}

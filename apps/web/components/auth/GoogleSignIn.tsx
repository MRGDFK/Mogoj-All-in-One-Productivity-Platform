"use client";

import { useEffect, useRef, useState } from "react";
import Script from "next/script";
import { Magnetic } from "@/components/auth/Magnetic";
import { useGoogleLogin } from "@/hooks/useAuth";
import { getApiErrorMessage } from "@/lib/api";
import { safeRedirectPath } from "@/lib/safeRedirect";

// Public by design (Google ships it in every sign-in page), so it lives in code; the env var overrides it.
const CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID || "801080388796-l4nf0jbv8pmlmu9kv6shg1h8vkh68e7h.apps.googleusercontent.com";

interface GoogleIdApi {
  initialize(config: { client_id: string; callback: (r: { credential: string }) => void }): void;
  renderButton(el: HTMLElement, options: Record<string, unknown>): void;
}
declare global {
  interface Window {
    google?: { accounts: { id: GoogleIdApi } };
  }
}

/** Google Identity Services button: the ID token goes to POST /auth/google, which sets our own session cookies. */
export function GoogleSignIn({ redirectTo = "/" }: { redirectTo?: string }) {
  const login = useGoogleLogin();
  const slot = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(() => typeof window !== "undefined" && !!window.google);
  const [error, setError] = useState<string | null>(null);

  // Latest handler without re-rendering Google's button on every render.
  const onCredential = useRef<(token: string) => void>(() => {});
  onCredential.current = async (idToken) => {
    setError(null);
    try {
      await login.mutateAsync({ idToken });
      // Full load: the router may hold a signed-out prefetch of "/" (the landing page).
      window.location.assign(safeRedirectPath(redirectTo));
    } catch (err) {
      setError(getApiErrorMessage(err));
    }
  };

  useEffect(() => {
    const google = window.google;
    if (!ready || !google || !CLIENT_ID || !slot.current) return;
    google.accounts.id.initialize({ client_id: CLIENT_ID, callback: ({ credential }) => onCredential.current(credential) });
    slot.current.replaceChildren(); // effects can run twice (Strict Mode); renderButton appends
    google.accounts.id.renderButton(slot.current, {
      theme: "filled_black",
      size: "large",
      shape: "pill",
      text: "continue_with",
      locale: "en", // the rest of the app is English; otherwise Google follows the browser language
      width: Math.min(slot.current.offsetWidth, 400),
    });
  }, [ready]);

  if (!CLIENT_ID) return null;

  return (
    <div className="mt-4 space-y-3">
      <Script src="https://accounts.google.com/gsi/client" strategy="afterInteractive" onReady={() => setReady(true)} />
      <div className="flex items-center gap-3 text-xs text-muted-foreground">
        <span className="h-px flex-1 bg-white/10" />
        or
        <span className="h-px flex-1 bg-white/10" />
      </div>
      {/* Google's iframe is light-scheme; matching it keeps the iframe transparent instead of a white box. */}
      <Magnetic>
        <div ref={slot} className="flex min-h-10 justify-center [color-scheme:light]" aria-busy={login.isPending} />
      </Magnetic>
      {error && <p className="text-sm text-destructive">{error}</p>}
    </div>
  );
}

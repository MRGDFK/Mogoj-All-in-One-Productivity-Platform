import { useEffect, useState } from "react";

/** The `#token=` of an emailed link. undefined until read, null when missing. */
export function useLinkToken(): string | null | undefined {
  const [token, setToken] = useState<string | null>();
  useEffect(() => {
    const found = new URLSearchParams(window.location.hash.slice(1)).get("token");
    // Strict Mode runs this twice, and the first run already cleared the address bar.
    setToken((known) => found ?? known ?? null);
    if (found) window.history.replaceState(null, "", window.location.pathname);
  }, []);
  return token;
}

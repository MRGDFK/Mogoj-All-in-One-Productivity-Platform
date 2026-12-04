import { useEffect, useState } from "react";
import { AppState } from "react-native";

/** The current time, refreshed every 30 seconds and whenever the app comes back to the foreground (e.g. from a notification). */
export function useNow(): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const tick = () => setNow(new Date());
    const id = setInterval(tick, 30_000);
    const sub = AppState.addEventListener("change", (s) => s === "active" && tick());
    return () => {
      clearInterval(id);
      sub.remove();
    };
  }, []);
  return now;
}

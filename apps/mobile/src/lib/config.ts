// Local dev: put EXPO_PUBLIC_API_URL=http://<your-mac-LAN-IP>:4000/api/v1 in
// apps/mobile/.env.local (phone and Mac on the same Wi-Fi). Defaults to production.
export const API_URL = process.env.EXPO_PUBLIC_API_URL ?? "https://mogoj-api.vercel.app/api/v1";

/** The website, for pages the app opens in the browser (sign-up, password reset). */
export const WEB_URL = "https://mogoj.app";

// Google's Web OAuth client ID (public). Mobile ID tokens are minted for it, which is what the API verifies.
export const GOOGLE_WEB_CLIENT_ID =
  process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID ?? "801080388796-l4nf0jbv8pmlmu9kv6shg1h8vkh68e7h.apps.googleusercontent.com";

// Local dev: put EXPO_PUBLIC_API_URL=http://<your-mac-LAN-IP>:4000/api/v1 in
// apps/mobile/.env.local (phone and Mac on the same Wi-Fi). Defaults to production.
export const API_URL = process.env.EXPO_PUBLIC_API_URL ?? "https://mogoj-api.vercel.app/api/v1";

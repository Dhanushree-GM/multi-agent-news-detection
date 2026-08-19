// Centralised API configuration. Reads from Vite env, falls back to localhost in dev.
// In production (Vercel), configure VITE_API_BASE_URL in the project's env settings.

const rawApiUrl =
  import.meta.env.VITE_API_BASE_URL ||
  (import.meta.env.DEV ? 'http://localhost:3000' : '');

/** Trailing-slash-stripped backend base URL. Always non-empty in dev. */
export const API_BASE_URL = rawApiUrl.replace(/\/+$/, '');

/** Header required to bypass the ngrok free-tier browser-warning page. */
export const NGROK_HEADERS = {
  'ngrok-skip-browser-warning': 'true',
};

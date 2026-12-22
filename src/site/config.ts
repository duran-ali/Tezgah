/** The site's Firebase project. Both values are public by design; what a visitor may do is decided by firebase/firestore.rules.
 * While they are empty the simulator works and the account sections say they are not open yet. */
export const API_KEY = import.meta.env.VITE_FIREBASE_API_KEY ?? '';
export const PROJECT = import.meta.env.VITE_FIREBASE_PROJECT_ID ?? '';
/** Talks to the local test server instead of the real one, see scripts/live.cjs. */
export const LOCAL = import.meta.env.VITE_FIREBASE_LOCAL === '1';
/** `npm run dev:demo`: accounts and comments live in this browser only, to try the pages without a server. */
export const DEMO = import.meta.env.VITE_DEMO === '1';

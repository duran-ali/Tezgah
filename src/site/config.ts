/** The site's Supabase project. Both values are public by design; what a visitor may do is decided by the database rules in supabase/migrations.
 * While they are empty the simulator works and the account sections say they are not open yet. */
export const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL ?? '';
export const SUPABASE_KEY = import.meta.env.VITE_SUPABASE_KEY ?? '';
/** `npm run dev:demo`: accounts and comments live in this browser only, to try the pages without a server. */
export const DEMO = import.meta.env.VITE_DEMO === '1';

/**
 * Where the app's data lives. The publishable key is meant to be public: row level security in the database decides
 * who can read what. Set the VITE_ variables to point a build at another project, such as the local stack.
 */
export const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL ?? 'https://qtfbhtuoyppmbwfwyrwl.supabase.co'
export const SUPABASE_KEY =
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ?? 'sb_publishable_-0faB_QsLRqHnFDI4658Ew_eJq4flJz'

/** The public web address, used for invite links made inside the Android and desktop apps. */
export const SITE_URL: string = import.meta.env.VITE_SITE_URL ?? 'https://yearn-couples.vercel.app'

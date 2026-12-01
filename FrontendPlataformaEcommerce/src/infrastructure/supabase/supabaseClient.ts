import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL =
  (import.meta.env.VITE_SUPABASE_URL as string) || 'https://xqwccxccuyoroxpwrraq.supabase.co';
const SUPABASE_ANON_KEY =
  (import.meta.env.VITE_SUPABASE_ANON_KEY as string) || 'sb_publishable_C4pxfz4jFTHMi_Hgplg7EQ_BUiEePvM';

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

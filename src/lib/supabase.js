import { createClient } from '@supabase/supabase-js';

const rawUrl = import.meta.env.VITE_SUPABASE_URL?.trim() || '';
const rawAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim() || '';

const isPlaceholderUrl =
  !rawUrl ||
  rawUrl.includes('your-project-ref') ||
  !/^https?:\/\/.+/i.test(rawUrl);

const isPlaceholderKey =
  !rawAnonKey ||
  rawAnonKey.includes('your-supabase-anon-key');

export const isSupabaseConfigured = !isPlaceholderUrl && !isPlaceholderKey;

// Gunakan nilai fallback inert agar aplikasi tetap bisa di-build dan dibuka tanpa crash sebelum .env diisi.
const safeUrl = isSupabaseConfigured ? rawUrl : 'https://placeholder.supabase.co';
const safeAnonKey = isSupabaseConfigured
  ? rawAnonKey
  : 'placeholder-anon-key-configure-env';

export const supabase = createClient(safeUrl, safeAnonKey, {
  auth: {
    persistSession: isSupabaseConfigured,
    autoRefreshToken: isSupabaseConfigured,
    detectSessionInUrl: isSupabaseConfigured,
  },
});

export const SUPABASE_CONFIG_ERROR =
  'Koneksi Supabase belum dikonfigurasi. Salin .env.example menjadi .env lalu isi VITE_SUPABASE_URL dan VITE_SUPABASE_ANON_KEY.';

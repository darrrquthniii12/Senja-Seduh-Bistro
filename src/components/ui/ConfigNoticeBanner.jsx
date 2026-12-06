import { AlertCircle } from 'lucide-react';
import { isSupabaseConfigured, SUPABASE_CONFIG_ERROR } from '../../lib/supabase';

export default function ConfigNoticeBanner() {
  if (isSupabaseConfigured) return null;

  return (
    <div
      role="status"
      className="border-b border-[#FCD34D] bg-[#FEF3C7] px-4 py-2.5 text-sm text-[#92400E]"
    >
      <div className="mx-auto flex max-w-6xl items-start gap-2.5">
        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
        <p className="leading-snug">{SUPABASE_CONFIG_ERROR}</p>
      </div>
    </div>
  );
}

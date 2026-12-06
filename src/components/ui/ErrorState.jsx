import { AlertCircle, RefreshCw } from 'lucide-react';

export default function ErrorState({
  title = 'Data tidak dapat dimuat',
  message = 'Terjadi gangguan saat mengambil data dari server.',
  onRetry,
}) {
  return (
    <div
      role="alert"
      className="flex flex-col items-start justify-between gap-4 rounded-2xl border border-[#FCA5A5] bg-[#FEE2E2] p-5 text-[#991B1B] sm:flex-row sm:items-center"
    >
      <div className="flex items-start gap-3">
        <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
        <div>
          <h2 className="text-base font-bold">{title}</h2>
          <p className="mt-1 text-sm leading-relaxed">{message}</p>
        </div>
      </div>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex min-h-[44px] shrink-0 items-center gap-2 rounded-xl border border-[#991B1B]/30 bg-white px-4 py-2 text-sm font-semibold text-[#991B1B] transition-colors hover:bg-[#FEF2F2]"
        >
          <RefreshCw className="h-4 w-4" aria-hidden="true" />
          Coba Lagi
        </button>
      )}
    </div>
  );
}

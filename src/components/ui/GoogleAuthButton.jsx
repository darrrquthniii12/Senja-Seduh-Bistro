export default function GoogleAuthButton({
  loading = false,
  disabled = false,
  onClick,
  label = 'Lanjutkan dengan Google',
}) {
  return (
    <button
      type="button"
      disabled={loading || disabled}
      onClick={onClick}
      className="inline-flex min-h-[44px] w-full items-center justify-center gap-3 rounded-xl border border-[#E8E1D5] bg-white px-4 py-2.5 text-sm font-semibold text-[#2C1E1A] shadow-sm transition-colors hover:bg-[#FAF7F2] active:bg-[#F3EDE2] focus-visible:ring-2 focus-visible:ring-[#B85C38] focus-visible:ring-offset-2 disabled:opacity-60"
    >
      <svg
        width="18"
        height="18"
        viewBox="0 0 24 24"
        aria-hidden="true"
        className="shrink-0"
      >
        <path
          fill="#4285F4"
          d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.3h6.44a5.51 5.51 0 0 1-2.39 3.61v3h3.87c2.26-2.08 3.57-5.15 3.57-8.64Z"
        />
        <path
          fill="#34A853"
          d="M12 24c3.24 0 5.95-1.07 7.93-2.91l-3.87-3c-1.07.72-2.45 1.15-4.06 1.15-3.12 0-5.77-2.11-6.72-4.95H1.29v3.1A12 12 0 0 0 12 24Z"
        />
        <path
          fill="#FBBC05"
          d="M5.28 14.29A7.2 7.2 0 0 1 4.9 12c0-.79.14-1.56.38-2.29v-3.1H1.29A12 12 0 0 0 0 12c0 1.94.46 3.77 1.29 5.39l3.99-3.1Z"
        />
        <path
          fill="#EA4335"
          d="M12 4.75c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.29 6.61l3.99 3.1c.95-2.84 3.6-4.96 6.72-4.96Z"
        />
      </svg>
      <span>{loading ? 'Menghubungkan ke Google...' : label}</span>
    </button>
  );
}

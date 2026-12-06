const TONE_CLASS = {
  success: 'bg-[#E6F4EA] text-[#1E5631] border-[#B7DFC2]',
  warning: 'bg-[#FEF3C7] text-[#92400E] border-[#FCD34D]',
  danger: 'bg-[#FEE2E2] text-[#991B1B] border-[#FCA5A5]',
  info: 'bg-[#E0F2FE] text-[#075985] border-[#BAE6FD]',
  gold: 'bg-[#C89B3C] text-[#2C1E1A] border-[#B2862C]',
  neutral: 'bg-[#F3EDE2] text-[#2C1E1A] border-[#E8E1D5]',
};

export default function StatusBadge({ label, tone = 'neutral', className = '' }) {
  const toneStyle = TONE_CLASS[tone] || TONE_CLASS.neutral;
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-1 text-xs font-semibold leading-none ${toneStyle} ${className}`}
    >
      {label}
    </span>
  );
}

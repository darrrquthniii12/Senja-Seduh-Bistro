import { Link } from 'react-router-dom';

export default function EmptyState({
  icon: Icon,
  title,
  description,
  actionLabel,
  actionTo,
  onAction,
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-[#E8E1D5] bg-white px-6 py-12 text-center">
      {Icon && (
        <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl border border-[#E8E1D5] bg-[#F3EDE2] text-[#6B5B53]">
          <Icon className="h-6 w-6" aria-hidden="true" />
        </div>
      )}
      <h2 className="text-lg font-bold text-[#2C1E1A]">{title}</h2>
      {description && (
        <p className="mt-2 max-w-md text-sm leading-relaxed text-[#6B5B53]">{description}</p>
      )}
      {actionLabel && actionTo && (
        <Link
          to={actionTo}
          className="mt-5 inline-flex min-h-[44px] items-center justify-center rounded-xl bg-[#B85C38] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#9A4929]"
        >
          {actionLabel}
        </Link>
      )}
      {actionLabel && !actionTo && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="mt-5 inline-flex min-h-[44px] items-center justify-center rounded-xl bg-[#B85C38] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#9A4929]"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
}

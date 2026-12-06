export function MenuCardSkeletonGrid({ count = 6 }) {
  return (
    <div role="status" aria-label="Memuat daftar menu" className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
      <span className="sr-only">Memuat daftar menu...</span>
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="overflow-hidden rounded-2xl border border-[#E8E1D5] bg-white"
        >
          <div className="aspect-[4/3] w-full animate-pulse bg-[#F3EDE2]" />
          <div className="space-y-3 p-5">
            <div className="h-5 w-24 animate-pulse rounded-full bg-[#F3EDE2]" />
            <div className="h-6 w-3/4 animate-pulse rounded-lg bg-[#F3EDE2]" />
            <div className="space-y-2">
              <div className="h-4 w-full animate-pulse rounded bg-[#F3EDE2]" />
              <div className="h-4 w-2/3 animate-pulse rounded bg-[#F3EDE2]" />
            </div>
            <div className="flex items-center justify-between pt-2">
              <div className="h-6 w-24 animate-pulse rounded bg-[#F3EDE2]" />
              <div className="h-11 w-28 animate-pulse rounded-xl bg-[#F3EDE2]" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

export function KpiSkeletonGrid({ count = 4 }) {
  return (
    <div role="status" aria-label="Memuat ringkasan data" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <span className="sr-only">Memuat ringkasan dashboard...</span>
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="rounded-xl border border-[#E8E1D5] bg-white p-5"
        >
          <div className="h-4 w-28 animate-pulse rounded bg-[#F3EDE2]" />
          <div className="mt-3 h-8 w-36 animate-pulse rounded bg-[#F3EDE2]" />
          <div className="mt-3 h-3.5 w-24 animate-pulse rounded bg-[#F3EDE2]" />
        </div>
      ))}
    </div>
  );
}

export function TableSkeleton({ rows = 5, columns = 5 }) {
  return (
    <div role="status" aria-label="Memuat tabel data" className="overflow-hidden rounded-xl border border-[#E8E1D5] bg-white">
      <span className="sr-only">Memuat data tabel...</span>
      <div className="border-b border-[#E8E1D5] bg-[#F3EDE2] px-4 py-3">
        <div className="h-4 w-48 animate-pulse rounded bg-[#E8E1D5]" />
      </div>
      <div className="divide-y divide-[#E8E1D5]">
        {Array.from({ length: rows }).map((_, rowIdx) => (
          <div
            key={rowIdx}
            className="grid gap-4 px-4 py-4"
            style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}
          >
            {Array.from({ length: columns }).map((__, colIdx) => (
              <div key={colIdx} className="h-4 animate-pulse rounded bg-[#F3EDE2]" />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

export function OrderListSkeleton({ count = 3 }) {
  return (
    <div role="status" aria-label="Memuat riwayat" className="space-y-4">
      <span className="sr-only">Memuat riwayat pesanan...</span>
      {Array.from({ length: count }).map((_, idx) => (
        <div key={idx} className="rounded-2xl border border-[#E8E1D5] bg-white p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="h-5 w-40 animate-pulse rounded bg-[#F3EDE2]" />
            <div className="h-6 w-24 animate-pulse rounded-full bg-[#F3EDE2]" />
          </div>
          <div className="mt-4 grid grid-cols-4 gap-2">
            {Array.from({ length: 4 }).map((__, stepIdx) => (
              <div key={stepIdx} className="h-2 animate-pulse rounded-full bg-[#F3EDE2]" />
            ))}
          </div>
          <div className="mt-4 h-4 w-2/3 animate-pulse rounded bg-[#F3EDE2]" />
        </div>
      ))}
    </div>
  );
}

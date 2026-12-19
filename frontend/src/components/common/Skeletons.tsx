export function CardSkeleton() {
  return (
    <div className="animate-pulse rounded-xl bg-[#191D25] border border-[#29313D]/60 overflow-hidden">
      <div className="aspect-[2/3] w-full bg-[#12151C]" />
      <div className="p-3 space-y-2">
        <div className="h-4 w-3/4 rounded bg-[#29313D]" />
        <div className="h-3 w-1/2 rounded bg-[#29313D]/70" />
      </div>
    </div>
  );
}

export function HeroSkeleton() {
  return (
    <div className="relative h-[520px] md:h-[600px] w-full animate-pulse bg-[#12151C] border-b border-[#29313D]">
      <div className="mx-auto flex h-full max-w-7xl items-end px-4 pb-16 sm:px-6 lg:px-8">
        <div className="max-w-xl space-y-4 w-full">
          <div className="h-5 w-32 rounded-full bg-[#29313D]" />
          <div className="h-12 w-3/4 rounded-lg bg-[#29313D]" />
          <div className="h-4 w-full rounded bg-[#29313D]/80" />
          <div className="h-4 w-2/3 rounded bg-[#29313D]/80" />
          <div className="flex gap-3 pt-2">
            <div className="h-11 w-36 rounded-full bg-[#29313D]" />
            <div className="h-11 w-28 rounded-full bg-[#29313D]/60" />
          </div>
        </div>
      </div>
    </div>
  );
}

export function RowSkeleton({ count = 6 }: { count?: number }) {
  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
      {Array.from({ length: count }).map((_, idx) => (
        <CardSkeleton key={idx} />
      ))}
    </div>
  );
}

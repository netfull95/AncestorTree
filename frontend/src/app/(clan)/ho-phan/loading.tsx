/**
 * @project AncestorTree
 * @file src/app/(clan)/ho-phan/loading.tsx
 * @description Loading state for the clan landing page
 * @version 1.0.0
 * @updated 2026-12-08
 */

import { Skeleton } from '@/components/ui/skeleton';

export default function HoPhanLoading() {
  return (
    <div className="min-h-screen bg-[#f7efe0]" aria-busy="true" aria-live="polite">
      <div className="bg-[#8b1e1e] px-5 py-16">
        <div className="mx-auto grid max-w-6xl gap-10 lg:grid-cols-2">
          <div className="space-y-4">
            <Skeleton className="h-6 w-40 bg-[#e8c65a]/30" />
            <Skeleton className="h-14 w-full max-w-md bg-[#e8c65a]/30" />
            <Skeleton className="h-6 w-48 bg-[#e8c65a]/30" />
            <Skeleton className="h-12 w-64 bg-[#e8c65a]/30" />
          </div>
          <Skeleton className="aspect-[1200/780] w-full bg-[#e8c65a]/20" />
        </div>
      </div>
      <div className="mx-auto max-w-6xl space-y-4 px-5 py-16">
        <Skeleton className="mx-auto h-8 w-64 bg-[#c9a227]/25" />
        <Skeleton className="h-48 w-full bg-[#c9a227]/15" />
      </div>
      <span className="sr-only">Đang tải trang dòng họ…</span>
    </div>
  );
}

/**
 * @project AncestorTree
 * @file src/app/(clan)/ho-phan/error.tsx
 * @description Error boundary for the clan landing page
 * @version 1.0.0
 * @updated 2026-12-08
 */

'use client';

import { RouteError } from '@/components/shared/route-error';

export default function HoPhanError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="min-h-[60vh] bg-[#f7efe0] py-10">
      <RouteError
        error={error}
        reset={reset}
        title="Không tải được trang dòng họ"
        defaultMessage="Đã xảy ra lỗi khi tải trang. Vui lòng thử lại sau ít phút."
      />
    </div>
  );
}

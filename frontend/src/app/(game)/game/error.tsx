/**
 * @project AncestorTree
 * @file src/app/(game)/game/error.tsx
 * @description Error boundary for the temple game page
 * @version 1.0.0
 * @updated 2026-12-02
 */

'use client';

import { RouteError } from '@/components/shared/route-error';

export default function GameError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="h-full overflow-y-auto bg-background">
      <RouteError
        error={error}
        reset={reset}
        title="Lỗi tải trò chơi"
        defaultMessage="Không tải được khuôn viên nhà thờ. Trình duyệt cần hỗ trợ WebGL."
      />
    </div>
  );
}

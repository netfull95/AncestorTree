/**
 * @project AncestorTree
 * @file src/app/(game)/game/loading.tsx
 * @description Loading state for the temple game page
 * @version 1.0.0
 * @updated 2026-12-02
 */

import { Loader2 } from 'lucide-react';

export default function GameLoading() {
  return (
    <div className="flex h-full items-center justify-center gap-2 bg-sky-200 text-sky-900">
      <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
      Đang tải trò chơi…
    </div>
  );
}

/**
 * @project AncestorTree
 * @file src/components/game/temple-scene/panels/honor-board-panel.tsx
 * @description Honor board ("Bảng vàng") panel: clan achievements (allowlisted via
 *              /api/game/content) grouped by year, then category; empty / error states.
 * @version 1.1.0
 * @updated 2026-12-08
 */
'use client';

import { useMemo } from 'react';
import { Award, Loader2, RotateCw, Star } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { AchievementCategory, GameContentAchievement } from '@/types';
import type { InteractionPanelProps } from '../interaction-panels';
import { GamePanelShell } from './board-panel-shell';
import { useBoardContent } from './board-content';
import { LoginGate, useGameAccess } from './login-gate';

const CATEGORY_LABELS: Record<AchievementCategory, string> = {
  hoc_tap: 'Học tập',
  su_nghiep: 'Sự nghiệp',
  cong_hien: 'Cống hiến',
  other: 'Khác',
};
const CATEGORY_ORDER: AchievementCategory[] = ['hoc_tap', 'su_nghiep', 'cong_hien', 'other'];

interface YearGroup {
  year: number | null;
  categories: { category: AchievementCategory; items: GameContentAchievement[] }[];
}

function groupAchievements(list: GameContentAchievement[]): YearGroup[] {
  const byYear = new Map<number | null, GameContentAchievement[]>();
  for (const a of list) {
    const arr = byYear.get(a.year) ?? [];
    arr.push(a);
    byYear.set(a.year, arr);
  }
  return [...byYear.entries()]
    .sort(([a], [b]) => (b ?? -Infinity) - (a ?? -Infinity))
    .map(([year, items]) => ({
      year,
      categories: CATEGORY_ORDER.map((category) => ({
        category,
        items: items
          .filter((i) => i.category === category)
          .sort((x, y) => Number(y.is_featured) - Number(x.is_featured)),
      })).filter((c) => c.items.length > 0),
    }));
}

export function HonorBoardPanel({ open, onClose }: InteractionPanelProps) {
  const access = useGameAccess();
  // Clan content is for verified members — don't fetch for guests.
  const { state, reload } = useBoardContent(open && access === 'member');
  const groups = useMemo(
    () => (state.status === 'ready' ? groupAchievements(state.data.achievements) : []),
    [state],
  );

  return (
    <GamePanelShell
      open={open}
      onClose={onClose}
      icon={<Award className="h-5 w-5 text-amber-600" aria-hidden="true" />}
      title="Bảng vàng"
      description="Ghi danh con cháu có thành tích, làm rạng danh dòng họ"
      className="sm:max-w-xl"
    >
      <LoginGate need="member" feature="xem bảng vàng của dòng họ">
        {state.status === 'loading' && (
          <p className="flex items-center justify-center gap-2 py-10 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            Đang tải bảng vàng…
          </p>
        )}

        {state.status === 'error' && (
          <div className="space-y-3 py-8 text-center text-sm">
            <p className="text-muted-foreground">Chưa tải được bảng vàng.</p>
            <Button variant="outline" size="sm" onClick={reload}>
              <RotateCw className="h-4 w-4" aria-hidden="true" />
              Thử lại
            </Button>
          </div>
        )}

        {state.status === 'ready' &&
          (groups.length === 0 ? (
            <div className="space-y-1 py-10 text-center text-sm">
              <p className="font-medium">Bảng vàng chưa có tên ai.</p>
              <p className="text-muted-foreground">Thành tích của con cháu sẽ được ghi danh tại đây.</p>
            </div>
          ) : (
            <div className="space-y-5">
              {groups.map((g) => (
                <section key={g.year ?? 'none'} aria-label={g.year ? `Năm ${g.year}` : 'Chưa rõ năm'}>
                  <h3 className="mb-2 border-b border-amber-300 pb-1 font-serif text-base font-semibold text-amber-800">
                    {g.year ? `Năm ${g.year}` : 'Chưa rõ năm'}
                  </h3>
                  <div className="space-y-3">
                    {g.categories.map((c) => (
                      <div key={c.category}>
                        <p className="mb-1 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                          {CATEGORY_LABELS[c.category]}
                        </p>
                        <ul className="space-y-1.5">
                          {c.items.map((a) => (
                            <li
                              key={a.id}
                              className="rounded-md border border-amber-200 bg-gradient-to-r from-amber-50 to-yellow-50 px-3 py-2 text-sm"
                            >
                              <p className="flex items-center gap-1.5 font-semibold text-amber-950">
                                {a.is_featured && (
                                  <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-500" aria-label="Tiêu biểu" />
                                )}
                                {a.person_name}
                              </p>
                              <p className="leading-snug">{a.title}</p>
                              {a.awarded_by && <p className="text-xs text-muted-foreground">{a.awarded_by}</p>}
                            </li>
                          ))}
                        </ul>
                      </div>
                    ))}
                  </div>
                </section>
              ))}
            </div>
          ))}
      </LoginGate>
    </GamePanelShell>
  );
}

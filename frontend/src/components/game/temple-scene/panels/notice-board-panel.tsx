/**
 * @project AncestorTree
 * @file src/components/game/temple-scene/panels/notice-board-panel.tsx
 * @description Notice board panel: latest clan posts (allowlisted via /api/game/content) as
 *              cards with photos; empty / error states.
 * @version 1.1.0
 * @updated 2026-12-08
 */
'use client';

import { Loader2, Newspaper, RotateCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { POST_TYPE_LABELS, type GameContentPost } from '@/types';
import type { InteractionPanelProps } from '../interaction-panels';
import { GamePanelShell } from './board-panel-shell';
import { useBoardContent } from './board-content';
import { LoginGate, useGameAccess } from './login-gate';

const DATE_FMT = new Intl.DateTimeFormat('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' });

function formatDate(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : DATE_FMT.format(d);
}

function PostCard({ post }: { post: GameContentPost }) {
  const [first, ...rest] = post.images;
  return (
    <article className="overflow-hidden rounded-lg border bg-amber-50/40 shadow-sm">
      {first && (
        // eslint-disable-next-line @next/next/no-img-element -- remote storage URLs, no next/image config
        <img src={first} alt="" loading="lazy" className="aspect-video w-full bg-muted object-cover" />
      )}
      {rest.length > 0 && (
        <div className="grid grid-cols-4 gap-1 px-1 pt-1">
          {rest.map((src) => (
            // eslint-disable-next-line @next/next/no-img-element -- remote storage URLs
            <img key={src} src={src} alt="" loading="lazy" className="aspect-square w-full rounded bg-muted object-cover" />
          ))}
        </div>
      )}
      <div className="space-y-1.5 p-3">
        <p className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-muted-foreground">
          <span className="rounded bg-amber-100 px-1.5 py-0.5 font-medium text-amber-900">
            {POST_TYPE_LABELS[post.post_type] ?? 'Chung'}
          </span>
          <span className="font-medium text-foreground">{post.author_name}</span>
          <time dateTime={post.created_at}>{formatDate(post.created_at)}</time>
        </p>
        {post.excerpt && <p className="whitespace-pre-line text-sm leading-relaxed">{post.excerpt}</p>}
      </div>
    </article>
  );
}

export function NoticeBoardPanel({ open, onClose }: InteractionPanelProps) {
  const access = useGameAccess();
  // Clan content is for verified members — don't fetch for guests.
  const { state, reload } = useBoardContent(open && access === 'member');

  return (
    <GamePanelShell
      open={open}
      onClose={onClose}
      icon={<Newspaper className="h-5 w-5 text-amber-700" aria-hidden="true" />}
      title="Bảng tin"
      description="Tin tức và ảnh kỷ niệm của dòng họ"
      className="sm:max-w-2xl"
    >
      <LoginGate need="member" feature="xem bảng tin của dòng họ">
        {state.status === 'loading' && (
          <p className="flex items-center justify-center gap-2 py-10 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            Đang tải bảng tin…
          </p>
        )}

        {state.status === 'error' && (
          <div className="space-y-3 py-8 text-center text-sm">
            <p className="text-muted-foreground">Chưa tải được bảng tin.</p>
            <Button variant="outline" size="sm" onClick={reload}>
              <RotateCw className="h-4 w-4" aria-hidden="true" />
              Thử lại
            </Button>
          </div>
        )}

        {state.status === 'ready' &&
          (state.data.posts.length === 0 ? (
            <div className="space-y-1 py-10 text-center text-sm">
              <p className="font-medium">Chưa có tin nào.</p>
              <p className="text-muted-foreground">Sắp tới, bạn sẽ đăng được ảnh và tin kỷ niệm ngay trong nhà thờ ảo.</p>
            </div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              {state.data.posts.map((post) => (
                <PostCard key={post.id} post={post} />
              ))}
            </div>
          ))}
      </LoginGate>
    </GamePanelShell>
  );
}

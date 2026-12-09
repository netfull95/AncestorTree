/**
 * @project AncestorTree
 * @file src/components/game/temple-scene/panels/login-gate.tsx
 * @description Account gate for important game features. Guests can explore freely; posting
 *              (chat, guestbook, feedback) needs a login, and clan content (posts, achievements,
 *              photos) needs a verified member account. Server routes enforce the same rules.
 * @version 1.0.0
 * @updated 2026-12-08
 */
'use client';

import type { ReactNode } from 'react';
import Link from 'next/link';
import { LogIn } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/components/auth/auth-provider';

export type GameAccess = 'loading' | 'guest' | 'pending' | 'member';

/** Login URL that brings the player back to the game afterwards. */
export const GAME_LOGIN_HREF = '/login?next=/game';

export function useGameAccess(): GameAccess {
  const { user, profile, isLoading, isVerified, isEditor } = useAuth();
  if (isLoading) return 'loading';
  if (!user || profile?.is_suspended) return 'guest';
  return isVerified || isEditor ? 'member' : 'pending';
}

export interface LoginGateProps {
  /** 'login' = any signed-in account, 'member' = verified clan member */
  need: 'login' | 'member';
  /** What the account unlocks, e.g. "gửi lời nhắn" */
  feature: string;
  children: ReactNode;
}

export function LoginGate({ need, feature, children }: LoginGateProps) {
  const access = useGameAccess();
  if (access === 'loading') return <p className="text-sm text-muted-foreground">Đang kiểm tra tài khoản…</p>;
  if (access === 'member' || (need === 'login' && access === 'pending')) return <>{children}</>;

  if (access === 'pending') {
    return (
      <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
        Tài khoản của bạn đang chờ ban quản lý dòng họ xác nhận. Sau khi được xác nhận, bạn sẽ {feature}.
      </div>
    );
  }
  return (
    <div className="space-y-2 rounded-lg border bg-muted/40 p-3 text-sm">
      <p>Đăng nhập để {feature}.</p>
      <Button asChild size="sm">
        <Link href={GAME_LOGIN_HREF}>
          <LogIn className="h-4 w-4" aria-hidden="true" />
          Đăng nhập
        </Link>
      </Button>
    </div>
  );
}

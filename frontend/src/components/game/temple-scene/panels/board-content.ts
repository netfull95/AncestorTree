/**
 * @project AncestorTree
 * @file src/components/game/temple-scene/panels/board-content.ts
 * @description Client hook for GET /api/game/content (notice board + honor board), with a
 *              short in-memory cache shared by both panels.
 * @version 1.0.0
 * @updated 2026-12-03
 */
'use client';

import { useEffect, useState } from 'react';
import type { GameContentResponse } from '@/types';

const CACHE_MS = 60_000;

let cache: { at: number; data: GameContentResponse } | null = null;
let inflight: Promise<GameContentResponse> | null = null;

function fetchContent(): Promise<GameContentResponse> {
  if (cache && Date.now() - cache.at < CACHE_MS) return Promise.resolve(cache.data);
  if (!inflight) {
    inflight = fetch('/api/game/content')
      .then(async (res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = (await res.json()) as GameContentResponse;
        const safe: GameContentResponse = {
          posts: Array.isArray(data.posts) ? data.posts : [],
          achievements: Array.isArray(data.achievements) ? data.achievements : [],
          available: data.available === true,
        };
        cache = { at: Date.now(), data: safe };
        return safe;
      })
      .finally(() => {
        inflight = null;
      });
  }
  return inflight;
}

export type BoardContentState =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'ready'; data: GameContentResponse };

/** Loads the board content while `open` is true. `reload()` bypasses the cache. */
export function useBoardContent(open: boolean): { state: BoardContentState; reload: () => void } {
  const [state, setState] = useState<BoardContentState>(() =>
    cache ? { status: 'ready', data: cache.data } : { status: 'loading' },
  );
  const [nonce, setNonce] = useState(0);

  useEffect(() => {
    if (!open) return;
    let alive = true;
    fetchContent()
      .then((data) => alive && setState({ status: 'ready', data }))
      .catch(() => alive && setState({ status: 'error' }));
    return () => {
      alive = false;
    };
  }, [open, nonce]);

  const reload = () => {
    cache = null;
    setState({ status: 'loading' });
    setNonce((n) => n + 1);
  };

  return { state, reload };
}

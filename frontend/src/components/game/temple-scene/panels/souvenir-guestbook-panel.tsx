/**
 * @project AncestorTree
 * @file src/components/game/temple-scene/panels/souvenir-guestbook-panel.tsx
 * @description Guestbook desk in the souvenir room: the souvenir panel opened on "Sổ lưu bút".
 * @version 1.0.0
 * @updated 2026-12-03
 */
'use client';

import type { InteractionPanelProps } from '../interaction-panels';
import { SouvenirRoomPanel } from './souvenir-room-panel';

export function SouvenirGuestbookPanel(props: InteractionPanelProps) {
  return <SouvenirRoomPanel {...props} initialTab="guestbook" />;
}

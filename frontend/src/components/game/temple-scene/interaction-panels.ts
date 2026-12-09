/**
 * @project AncestorTree
 * @file src/components/game/temple-scene/interaction-panels.ts
 * @description Registry: interaction point → DOM panel component. Points without an entry use
 *              the generic dialog in temple-game.tsx; 'joss-furnace' has its own ritual UI.
 * @version 1.0.1
 * @updated 2026-12-03
 */

import type { ComponentType } from 'react';
import type { CharacterConfig } from '../character-config';
import type { InteractionPointId } from './layout-data';
import { CaretakerDialogue } from './panels/caretaker-dialogue';
import { FishFeedingPanel } from './panels/fish-feeding-panel';
import { HonorBoardPanel } from './panels/honor-board-panel';
import { NoticeBoardPanel } from './panels/notice-board-panel';
import { SouvenirRoomPanel } from './panels/souvenir-room-panel';
import { SouvenirGuestbookPanel } from './panels/souvenir-guestbook-panel';

export interface InteractionPanelProps {
  open: boolean;
  onClose: () => void;
  /** Player's character (name etc.), e.g. for greetings or guestbook signatures */
  config: CharacterConfig;
}

export const INTERACTION_PANELS: Partial<Record<InteractionPointId, ComponentType<InteractionPanelProps>>> = {
  'npc-gate': CaretakerDialogue,
  'fish-basin': FishFeedingPanel,
  'notice-board': NoticeBoardPanel,
  'honor-board': HonorBoardPanel,
  'souvenir-room': SouvenirRoomPanel,
  guestbook: SouvenirGuestbookPanel,
};

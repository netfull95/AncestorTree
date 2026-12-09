/**
 * @project AncestorTree
 * @file src/components/game/temple-scene/interaction-content.ts
 * @description PLACEHOLDER dialog content for interaction points. Lines are drafts from
 *              MINI-GAME-SPEC.md §4 (pending user approval) — replace with real content /
 *              per-point components via TempleGame's onInteract path.
 * @version 1.1.0
 * @updated 2026-12-09
 */

import type { InteractionPointId } from './layout-data';

export interface InteractionContent {
  title: string;
  paragraphs: string[];
}

// TODO: user to approve wording (spec §4 "Lời thoại — bản nháp")
export const INTERACTION_CONTENT: Partial<Record<InteractionPointId, InteractionContent>> = {
  'npc-gate': {
    title: 'Cụ từ',
    paragraphs: [
      'Chào cháu, cháu về thăm nhà thờ họ đấy à. Các cụ vui lắm.',
      'Đi lại bằng phím mũi tên hoặc WASD, hoặc kéo nút tròn bên trái nếu cháu dùng điện thoại. Đến gần đồ vật thì bấm E hoặc nút bên phải để xem.',
      'Trước tiên cháu vào trong nhà thờ thắp nén hương trên bàn thờ tổ nhé. Cửa giữa ở hiên phía đông.',
    ],
  },
  incense: {
    title: 'Thắp hương',
    paragraphs: [
      'Sửa sang y phục cho chỉnh tề, giữ lòng thanh tịnh.',
      'Thắp hương số lẻ — thường là 1 hoặc 3 nén. Hai tay cầm hương ngang trán, vái 3 vái.',
      '(Nội dung thắp hương đầy đủ sẽ được bổ sung sau.)',
    ],
  },
  // TODO: placeholder — real content once the user describes the side altars
  'altar-left': {
    title: 'Ban thờ bên trái',
    paragraphs: [
      'Ban thờ bên trái trong gian thờ của nhà thờ họ.',
      'Đứng ngay ngắn trước ban thờ, chắp tay vái 3 vái.',
      '(Thông tin về ban thờ này sẽ được bổ sung sau.)',
    ],
  },
  'altar-right': {
    title: 'Ban thờ bên phải',
    paragraphs: [
      'Ban thờ bên phải trong gian thờ của nhà thờ họ.',
      'Đứng ngay ngắn trước ban thờ, chắp tay vái 3 vái.',
      '(Thông tin về ban thờ này sẽ được bổ sung sau.)',
    ],
  },
  'joss-furnace': {
    // Not shown: the furnace opens the joss-paper ritual (joss-offering.tsx) instead.
    title: 'Lò hóa vàng',
    paragraphs: ['Lò hóa vàng là nơi con cháu hóa vàng mã sau khi lễ tổ tiên.'],
  },
};

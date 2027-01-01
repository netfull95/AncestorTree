/**
 * @project AncestorTree
 * @file src/components/game/temple-scene/interaction-content.ts
 * @description PLACEHOLDER dialog content for interaction points. Lines are drafts from
 *              MINI-GAME-SPEC.md §4 (pending user approval) — replace with real content /
 *              per-point components via TempleGame's onInteract path.
 * @version 1.2.0
 * @updated 2027-01-01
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
    title: 'Ý nghĩa thắp hương',
    paragraphs: [
      'Nén hương gợi lòng biết ơn ông bà, tổ tiên và nhắc con cháu nhớ về cội nguồn, công sinh thành, dưỡng dục.',
      'Trong game, nhân vật châm một nén hương, nâng hương, vái rồi nhẹ nhàng dâng hương. Động tác chậm rãi cùng nhịp thở tự nhiên có thể giúp lòng lắng lại, dành một khoảng yên tĩnh để tưởng nhớ người thân.',
      'Vái thể hiện sự kính trọng; quỳ lạy thể hiện lòng thành và sự khiêm nhường. Nghi thức thực tế tùy nếp nhà, không lấy số nén hương hay số lần lễ để đo lòng hiếu kính.',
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

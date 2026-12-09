/**
 * @project AncestorTree
 * @file src/app/(game)/game/page.tsx
 * @description Mini game "Về thăm nhà thờ họ" — 3D low-poly temple grounds (third-person)
 * @version 1.0.0
 * @updated 2026-12-02
 */

import type { Metadata } from 'next';
import { TempleGame } from '@/components/game/temple-scene/temple-game';

export const metadata: Metadata = {
  title: 'Về thăm nhà thờ họ',
  description: 'Dạo quanh khuôn viên nhà thờ họ Phan trong không gian 3D.',
};

export default function GamePage() {
  return <TempleGame />;
}

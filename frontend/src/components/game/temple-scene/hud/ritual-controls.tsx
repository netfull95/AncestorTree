/**
 * @project AncestorTree
 * @file src/components/game/temple-scene/hud/ritual-controls.tsx
 * @description The ritual cluster shown inside the worship hall: Thắp hương is the round button in the
 *              thumb corner, Vái / Quỳ lạy / the meaning sit around it. While a ritual runs the buttons
 *              give way to the name of the current step, so nothing looks pressable when it is not.
 * @version 1.0.0
 * @updated 2027-01-01
 */
'use client';

import { ChevronsDown, Flame, Flower2, Info } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { RitualAction } from '../../character/character-actions';
import type { GameEventMap } from '../game-events';
import { ContextButton, ContextControls } from './context-button';

export type RitualProgress = GameEventMap['player-ritual'];
export const NO_RITUAL: RitualProgress = { step: null, canStop: false, finished: null };

/** Vái and quỳ lạy usually follow the offering: a still ring, no animation, points them out. */
const NEXT_STEP = 'border-amber-200 ring-2 ring-amber-200/60';

export interface RitualControlsProps {
  progress: RitualProgress;
  disabled: boolean;
  /** Title of the text the info button opens */
  infoTitle: string;
  onAction: (action: RitualAction) => void;
  onInfo: () => void;
}

/** Shortcuts match TEMPLE_ACTION_KEYS in control-state.ts. */
export function RitualControls({ progress, disabled, infoTitle, onAction, onInfo }: RitualControlsProps) {
  const { step, canStop, finished } = progress;
  const side = cn('absolute h-15 w-15 whitespace-nowrap px-0 text-[11px] leading-none [&>svg]:h-5 [&>svg]:w-5', finished === 'incense' && NEXT_STEP);
  return (
    <>
      <div role="status" className="pointer-events-none absolute bottom-12 right-8 z-20">
        {step && (
          <div className="w-40 rounded-2xl bg-black/50 px-2 py-2.5 text-center text-white">
            <p className="text-base font-semibold">{step}</p>
            <p className={cn('text-xs text-white/85', !canStop && 'invisible')}>Di chuyển để dừng lễ</p>
          </div>
        )}
      </div>
      {!step && (
        <ContextControls label="Hành lễ trong gian thờ">
          <ContextButton label="Thắp hương" title="Thắp hương (phím 1)" Icon={Flame} tone="solemn" disabled={disabled} onPress={() => onAction('incense')} />
          <ContextButton label="Vái" title="Vái (phím 2)" Icon={Flower2} tone="quiet" disabled={disabled} className={cn(side, 'bottom-3 right-[94px]')} onPress={() => onAction('vai')} />
          <ContextButton label="Quỳ lạy" title="Quỳ lạy (phím 3)" Icon={ChevronsDown} tone="quiet" disabled={disabled} className={cn(side, 'bottom-[79px] right-[59px]')} onPress={() => onAction('quy-lay')} />
          <ContextButton label="" ariaLabel={`Xem: ${infoTitle}`} title={`${infoTitle} (phím E)`} Icon={Info} tone="quiet" disabled={disabled} className="absolute bottom-[98px] right-0 h-11 w-11 border [&>svg]:mb-0 [&>svg]:h-5 [&>svg]:w-5" onPress={onInfo} />
        </ContextControls>
      )}
    </>
  );
}

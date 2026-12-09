/**
 * @project AncestorTree
 * @file src/components/game/temple-scene/hud/action-bar.tsx
 * @description On-screen action bar, vertically centred on the right edge: a column on desktop,
 *              a compact 2-column grid on touch devices (clear of the joystick bottom-left and the
 *              interact button bottom-right). Switches with the zone: outside Nhảy / Vẫy tay /
 *              Chào / Ngồi / Vái; inside the worship hall Vái / Quỳ lạy / Chào.
 * @version 1.1.0
 * @updated 2026-12-09
 */
'use client';

import { Flame, Armchair, ChevronsDown, ChevronsUp, Flower2, Hand, HandHeart, type LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { PlayerAction } from '../../character-config';

type ActionId = Exclude<PlayerAction, 'none'>;

interface ActionDef {
  id: ActionId;
  label: string;
  key: string;
  Icon: LucideIcon;
}

/** Outside the hall (keys match ACTION_KEYS in control-state.ts). */
export const OUTSIDE_ACTIONS: readonly ActionDef[] = [
  { id: 'jump', label: 'Nhảy', key: 'Space', Icon: ChevronsUp },
  { id: 'wave', label: 'Vẫy tay', key: '1', Icon: Hand },
  { id: 'greet', label: 'Chào', key: '2', Icon: HandHeart },
  { id: 'sit', label: 'Ngồi', key: '3', Icon: Armchair },
  { id: 'vai', label: 'Vái', key: '4', Icon: Flower2 },
];

/** Inside the worship hall (keys match TEMPLE_ACTION_KEYS in control-state.ts). */
export const TEMPLE_ACTIONS: readonly ActionDef[] = [
  { id: 'incense', label: 'Thắp hương', key: '1', Icon: Flame },
  { id: 'vai', label: 'Vái', key: '2', Icon: Flower2 },
  { id: 'quy-lay', label: 'Quỳ lạy', key: '3', Icon: ChevronsDown },
];

export interface ActionBarProps {
  disabled: boolean;
  /** Touch layout (vertical column on the right) */
  coarse: boolean;
  /** Player is inside the worship hall → ritual actions */
  inTemple: boolean;
  onAction: (action: ActionId) => void;
}

export function ActionBar({ disabled, coarse, inTemple, onAction }: ActionBarProps) {
  const actions = inTemple ? TEMPLE_ACTIONS : OUTSIDE_ACTIONS;
  return (
    <div
      role="toolbar"
      aria-label={inTemple ? 'Hành lễ trong gian thờ' : 'Hành động'}
      onPointerDown={(e) => e.stopPropagation()}
      className={cn(
        'absolute right-3 top-1/2 z-20 -translate-y-1/2 gap-1.5',
        coarse ? 'grid grid-cols-2' : 'flex flex-col',
      )}
    >
      {actions.map(({ id, label, key, Icon }) => (
        <button
          key={id}
          type="button"
          disabled={disabled}
          title={coarse ? label : `${label} (${key === 'Space' ? 'Phím cách' : `phím ${key}`})`}
          onClick={(e) => {
            onAction(id);
            // Keep keyboard focus off the button so Space does not re-trigger it.
            e.currentTarget.blur();
          }}
          className={cn(
            'flex touch-none select-none flex-col items-center justify-center rounded-xl font-medium text-white shadow-md outline-none transition',
            'active:scale-95 focus-visible:ring-2 focus-visible:ring-amber-300 disabled:opacity-40',
            inTemple ? 'bg-amber-900/70 hover:bg-amber-900/85' : 'bg-black/55 hover:bg-black/70',
            coarse ? 'h-14 w-14 text-[10px]' : 'h-14 w-16 text-xs',
          )}
        >
          <Icon className="mb-0.5 h-5 w-5" aria-hidden="true" />
          {label}
        </button>
      ))}
    </div>
  );
}

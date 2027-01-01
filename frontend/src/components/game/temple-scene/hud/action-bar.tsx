/**
 * @project AncestorTree
 * @file src/components/game/temple-scene/hud/action-bar.tsx
 * @description On-screen action bar outside the worship hall (Nhảy / Vẫy tay / Chào / Ngồi / Vái),
 *              vertically centred on the right edge: a column on desktop, a compact 2-column grid on
 *              touch devices (clear of the joystick bottom-left and the interact button
 *              bottom-right). Inside the hall ritual-controls.tsx takes over.
 * @version 1.2.0
 * @updated 2027-01-01
 */
'use client';

import { Armchair, ChevronsUp, Flower2, Hand, HandHeart, type LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { PlayerAction } from '../../character-config';

type ActionId = Exclude<PlayerAction, 'none'>;

interface ActionDef {
  id: ActionId;
  label: string;
  key: string;
  Icon: LucideIcon;
}

/** Keys match ACTION_KEYS in control-state.ts. */
const OUTSIDE_ACTIONS: readonly ActionDef[] = [
  { id: 'jump', label: 'Nhảy', key: 'Space', Icon: ChevronsUp },
  { id: 'wave', label: 'Vẫy tay', key: '1', Icon: Hand },
  { id: 'greet', label: 'Chào', key: '2', Icon: HandHeart },
  { id: 'sit', label: 'Ngồi', key: '3', Icon: Armchair },
  { id: 'vai', label: 'Vái', key: '4', Icon: Flower2 },
];

export interface ActionBarProps {
  disabled: boolean;
  /** Touch layout (vertical column on the right) */
  coarse: boolean;
  onAction: (action: ActionId) => void;
}

export function ActionBar({ disabled, coarse, onAction }: ActionBarProps) {
  return (
    <div
      role="toolbar"
      aria-label="Hành động"
      onPointerDown={(e) => e.stopPropagation()}
      className={cn(
        'absolute right-3 top-1/2 z-20 -translate-y-1/2 gap-1.5',
        coarse ? 'grid grid-cols-2' : 'flex flex-col',
      )}
    >
      {OUTSIDE_ACTIONS.map(({ id, label, key, Icon }) => (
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
            'bg-black/55 hover:bg-black/70 active:scale-95 focus-visible:ring-2 focus-visible:ring-amber-300 disabled:opacity-40',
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

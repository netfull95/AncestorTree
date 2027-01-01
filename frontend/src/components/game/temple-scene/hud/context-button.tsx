/**
 * @project AncestorTree
 * @file src/components/game/temple-scene/hud/context-button.tsx
 * @description The single round button bottom-right whose job follows the context: Xem at an
 *              interaction point, otherwise the current activity (câu cá, bắt vịt, kéo co…), pressed or
 *              held. Secondary actions sit to its left; HudHint is the short status line above.
 * @version 1.1.0
 * @updated 2027-01-01
 */
'use client';

import { useRef, type ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

/** Bottom-right cluster, clear of the joystick bottom-left. */
export function ContextControls({ label, children }: { label?: string; children: ReactNode }) {
  return (
    <div
      role={label ? 'toolbar' : undefined}
      aria-label={label}
      className="absolute bottom-10 right-8 z-20 flex items-end gap-2"
      onPointerDown={(e) => e.stopPropagation()}
    >
      {children}
    </div>
  );
}

export interface ContextButtonProps {
  label: string;
  ariaLabel?: string;
  Icon: LucideIcon;
  disabled: boolean;
  /** Draw attention while the button is available */
  pulse?: boolean;
  /** quiet: usable, but nothing to do yet; danger: let go; solemn: a ritual in the worship hall */
  tone?: 'quiet' | 'danger' | 'solemn';
  /** Tooltip, e.g. the keyboard shortcut */
  title?: string;
  className?: string;
  onPress?: () => void;
  /** Press-and-hold actions: true on press, false on release */
  onHold?: (holding: boolean) => void;
}

/**
 * Give it a `key` per action. The browser clicks whatever is under a lifted finger, so a press only
 * counts when it also started on this button (detail 0 = keyboard / assistive tech).
 */
export function ContextButton({ label, ariaLabel, Icon, disabled, pulse, tone, title, className, onPress, onHold }: ContextButtonProps) {
  const pressed = useRef(false);
  return (
    <button
      type="button"
      aria-label={ariaLabel}
      title={title}
      disabled={disabled}
      onClick={(e) => {
        const own = pressed.current || e.detail === 0;
        pressed.current = false;
        if (own) onPress?.();
      }}
      onPointerDown={(e) => {
        pressed.current = true;
        if (!onHold) return;
        e.preventDefault();
        e.currentTarget.setPointerCapture(e.pointerId);
        onHold(true);
      }}
      onPointerUp={onHold && (() => onHold(false))}
      onPointerCancel={onHold && (() => onHold(false))}
      onLostPointerCapture={onHold && (() => onHold(false))}
      onKeyDown={onHold && ((e) => {
        if (![' ', 'Enter'].includes(e.key)) return;
        e.preventDefault();
        if (!e.repeat) onHold(true);
      })}
      onKeyUp={onHold && ((e) => {
        if (![' ', 'Enter'].includes(e.key)) return;
        e.preventDefault();
        onHold(false);
      })}
      onBlur={onHold && (() => onHold(false))}
      className={cn(
        'relative flex h-20 w-20 touch-none select-none flex-col items-center justify-center rounded-full border-2 px-1.5 text-center text-xs font-semibold leading-tight shadow-lg outline-none transition',
        'focus-visible:ring-2 focus-visible:ring-amber-300',
        disabled ? 'border-white/50 bg-black/30 text-white/60'
          : tone === 'quiet' ? 'border-white/60 bg-black/50 text-white active:scale-95'
            : tone === 'danger' ? 'border-red-200 bg-red-600 text-white active:scale-95'
              : tone === 'solemn' ? 'border-amber-200/80 bg-amber-900/90 text-amber-50 active:scale-95'
                : 'border-amber-200 bg-amber-500 text-white active:scale-95 active:bg-amber-600',
        !disabled && pulse && 'animate-pulse',
        className,
      )}
    >
      <Icon className="mb-0.5 h-6 w-6 shrink-0" aria-hidden="true" />
      {label}
    </button>
  );
}

/** Smaller companion action, left of the round button. */
export function ContextSideButton({ label, ariaLabel, Icon, disabled, onPress }: Pick<ContextButtonProps, 'label' | 'ariaLabel' | 'Icon' | 'disabled' | 'onPress'>) {
  return (
    <button
      type="button"
      aria-label={ariaLabel}
      disabled={disabled}
      onClick={onPress}
      className="flex h-14 w-14 touch-none select-none flex-col items-center justify-center rounded-xl bg-black/55 text-center text-[10px] font-medium leading-tight text-white shadow-md outline-none transition hover:bg-black/70 focus-visible:ring-2 focus-visible:ring-amber-300 active:scale-95 disabled:opacity-40"
    >
      <Icon className="mb-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
      {label}
    </button>
  );
}

/** One short line above the bottom controls. */
export function HudHint({ children }: { children: ReactNode }) {
  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-44 z-20 flex justify-center px-3 md:bottom-16">
      <div role="status" className="rounded-full bg-black/70 px-4 py-2 text-center text-sm font-medium text-white shadow-lg">
        {children}
      </div>
    </div>
  );
}

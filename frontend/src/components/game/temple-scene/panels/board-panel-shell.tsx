/**
 * @project AncestorTree
 * @file src/components/game/temple-scene/panels/board-panel-shell.tsx
 * @description Shared panel shell for the caretaker / notice board / honor board panels:
 *              a bottom sheet on small screens, a centred dialog on desktop.
 * @version 1.0.0
 * @updated 2026-12-03
 */
'use client';

import type { ReactNode } from 'react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { cn } from '@/lib/utils';

/** Overrides DialogContent's centred layout with a bottom sheet below the `sm` breakpoint. */
const SHEET_CLASSES =
  'flex max-h-[85dvh] flex-col gap-3 overflow-hidden p-0 ' +
  'max-sm:top-auto max-sm:bottom-0 max-sm:left-0 max-sm:max-w-full max-sm:translate-x-0 max-sm:translate-y-0 ' +
  'max-sm:rounded-b-none max-sm:border-x-0 max-sm:border-b-0 max-sm:data-[state=open]:slide-in-from-bottom-8';

export interface GamePanelShellProps {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  description: ReactNode;
  /** Visually hide the description (still read by screen readers) */
  hideDescription?: boolean;
  icon?: ReactNode;
  className?: string;
  footer?: ReactNode;
  children: ReactNode;
}

export function GamePanelShell({
  open,
  onClose,
  title,
  description,
  hideDescription,
  icon,
  className,
  footer,
  children,
}: GamePanelShellProps) {
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className={cn(SHEET_CLASSES, className)}>
        <DialogHeader className="px-5 pt-5 text-left sm:px-6">
          <DialogTitle className="flex items-center gap-2">
            {icon}
            {title}
          </DialogTitle>
          <DialogDescription className={hideDescription ? 'sr-only' : undefined}>{description}</DialogDescription>
        </DialogHeader>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-5 sm:px-6">{children}</div>
        {footer && <div className="border-t px-5 py-3 sm:px-6">{footer}</div>}
      </DialogContent>
    </Dialog>
  );
}

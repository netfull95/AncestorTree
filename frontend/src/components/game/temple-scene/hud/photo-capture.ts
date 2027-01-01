/**
 * @project AncestorTree
 * @file src/components/game/temple-scene/hud/photo-capture.ts
 * @description "Chụp ảnh": asks the player's frame loop for a PNG of the 3D view (canvas only,
 *              no HUD) and downloads it as nha-tho-ho-phan-YYYYMMDD-HHmmss.png.
 * @version 1.0.1
 * @updated 2027-01-01
 */

import { toast } from 'sonner';
import { requestPhoto, type ControlState } from '../control-state';
import { GAME_TOAST } from './game-toast';

function timestamp(d: Date): string {
  const p2 = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}${p2(d.getMonth() + 1)}${p2(d.getDate())}-${p2(d.getHours())}${p2(d.getMinutes())}${p2(d.getSeconds())}`;
}

/** File name for a captured photo: nha-tho-ho-phan-YYYYMMDD-HHmmss.png */
export function photoFileName(d = new Date()): string {
  return `nha-tho-ho-phan-${timestamp(d)}.png`;
}

function downloadBlob(blob: Blob, name: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.rel = 'noopener';
  document.body.appendChild(link);
  link.click();
  link.remove();
  // Give the browser time to start the download before revoking.
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/** Capture the current 3D view on the next rendered frame and save it to the device. */
export function capturePhoto(controls: ControlState): void {
  if (controls.pendingPhoto) return; // already capturing
  const name = photoFileName();
  requestPhoto(controls, (blob) => {
    if (!blob) {
      toast.error('Không chụp được ảnh, vui lòng thử lại', GAME_TOAST);
      return;
    }
    downloadBlob(blob, name);
    toast.success('Đã lưu ảnh', GAME_TOAST);
  });
}

'use client';

import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import Image from 'next/image';
import { Download, Share } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter,
  DialogHeader, DialogTitle, DialogTrigger,
} from '@/components/ui/dialog';

interface InstallPrompt extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

function subscribeDisplayMode(callback: () => void) {
  const query = window.matchMedia('(display-mode: standalone)');
  query.addEventListener('change', callback);
  window.addEventListener('pageshow', callback);
  return () => {
    query.removeEventListener('change', callback);
    window.removeEventListener('pageshow', callback);
  };
}

function isStandalone() {
  return window.matchMedia('(display-mode: standalone)').matches
    || (navigator as Navigator & { standalone?: boolean }).standalone === true;
}

export function InstallShortcut() {
  const standalone = useSyncExternalStore(subscribeDisplayMode, isStandalone, () => false);
  const promptRef = useRef<InstallPrompt | null>(null);
  const [canInstall, setCanInstall] = useState(false);
  const [installed, setInstalled] = useState(false);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [ios, setIos] = useState(false);
  const [notice, setNotice] = useState('');

  useEffect(() => {
    const beforeInstall = (event: Event) => {
      event.preventDefault();
      promptRef.current = event as InstallPrompt;
      setCanInstall(true);
    };
    const afterInstall = () => {
      promptRef.current = null;
      setCanInstall(false);
      setInstalled(true);
      setOpen(false);
    };
    window.addEventListener('beforeinstallprompt', beforeInstall);
    window.addEventListener('appinstalled', afterInstall);
    return () => {
      window.removeEventListener('beforeinstallprompt', beforeInstall);
      window.removeEventListener('appinstalled', afterInstall);
    };
  }, []);

  async function install() {
    const prompt = promptRef.current;
    if (!prompt || busy) return;
    // A native installation event can only be used once.
    promptRef.current = null;
    setCanInstall(false);
    setBusy(true);
    setNotice('');
    try {
      await prompt.prompt();
      const choice = await prompt.userChoice;
      if (choice.outcome === 'accepted') {
        setNotice('Đã gửi yêu cầu cài đặt. Hãy kiểm tra icon trên màn hình chính sau khi trình duyệt hoàn tất.');
      } else {
        setNotice('Bạn có thể thêm lại sau bằng menu của trình duyệt theo hướng dẫn bên dưới.');
      }
    } catch {
      setNotice('Trình duyệt chưa mở được hộp cài đặt. Hãy thêm bằng menu theo hướng dẫn bên dưới.');
    } finally {
      setBusy(false);
    }
  }

  if (standalone || installed) return null;

  return (
    <Dialog open={open} onOpenChange={(value) => {
      if (value) {
        setIos(/iPad|iPhone|iPod/.test(navigator.userAgent)
          || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1));
      }
      setOpen(value);
    }}>
      <DialogTrigger asChild>
        <Button
          variant="outline"
          className="mt-4 min-h-11 h-auto w-full whitespace-normal rounded-sm border-[#e8c65a]/60 bg-transparent px-4 py-3 font-sans text-[#f6e3a8] hover:bg-[#e8c65a]/15 hover:text-white sm:w-auto"
        >
          <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
          Thêm vào màn hình chính
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[85dvh] overflow-y-auto font-sans">
        <DialogHeader>
          <Image src="/ho-phan/icons/icon-192.png" alt="Ấn họ Phan — 潘" width={64} height={64} className="mx-auto rounded-xl sm:mx-0" />
          <DialogTitle>Mở nhanh website họ Phan</DialogTitle>
          <DialogDescription>
            Thêm icon 潘 vào màn hình chính để mở trang Họ Phan Điệp Sơn như một ứng dụng. Cần kết nối Internet khi sử dụng.
          </DialogDescription>
        </DialogHeader>
        {canInstall && <Button onClick={install} disabled={busy}><Download aria-hidden="true" />Cài đặt website</Button>}
        {busy && <p role="status" className="text-sm">Đang chờ trình duyệt…</p>}
        {notice && <p role="status" className="text-sm">{notice}</p>}
        <div className="space-y-3 text-sm leading-relaxed">
          {ios ? (
            <>
              <p className="font-semibold">Trên iPhone / iPad (Safari)</p>
              <ol className="list-decimal space-y-2 pl-5">
                <li>Mở trang này trong Safari.</li>
                <li>Nhấn <Share className="inline h-4 w-4" aria-hidden="true" /> <strong>Chia sẻ</strong> trên thanh công cụ hoặc trong menu trình duyệt.</li>
                <li>Chọn <strong>Thêm vào MH chính</strong> (Add to Home Screen).</li>
                <li>Nếu có tùy chọn <strong>Mở dưới dạng ứng dụng web</strong>, hãy bật rồi nhấn <strong>Thêm</strong>.</li>
              </ol>
            </>
          ) : (
            <>
              <p className="font-semibold">Trên Android (Chrome)</p>
              <ol className="list-decimal space-y-2 pl-5">
                <li>Mở trang này trong Chrome.</li>
                <li>Nhấn menu <strong>⋮</strong> của trình duyệt.</li>
                <li>Chọn <strong>Thêm vào màn hình chính</strong> hoặc <strong>Cài đặt ứng dụng</strong>, rồi xác nhận.</li>
              </ol>
              <p>Trên máy tính, dùng nút cài đặt trên thanh địa chỉ hoặc menu của Chrome / Edge nếu có.</p>
            </>
          )}
          <p className="text-muted-foreground">Nếu đang xem trong Zalo / Facebook, hãy mở trang bằng Safari (iPhone) hoặc Chrome (Android) trước.</p>
        </div>
        <DialogFooter><DialogClose asChild><Button variant="outline">Đóng</Button></DialogClose></DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

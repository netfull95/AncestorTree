/**
 * @project AncestorTree
 * @file src/app/(clan)/ho-phan/page.tsx
 * @description Public clan introduction landing page for "Họ Phan làng Điệp Sơn" —
 *              hero, foreword/origin, timeline, ancestral hall, honours teaser,
 *              annual ceremonies, clan contact. Server component, anon read of clan_settings.
 * @version 1.0.0
 * @updated 2026-12-08
 */

import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { Noto_Serif } from 'next/font/google';
import { createClient } from '@supabase/supabase-js';
import {
  Award, CalendarDays, Flame, Footprints, GitBranch, LogIn, Mail, MapPin,
  Navigation, Phone, ScrollText, Sparkles, UserPlus,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { InstallShortcut } from '@/components/clan/install-shortcut';
import { CLAN_FULL_NAME, CLAN_NAME } from '@/lib/clan-config';
import type { ClanSettings } from '@/types';
import {
  CEREMONIES, CONTACT_PLACEHOLDER, FOREWORD_PLACEHOLDER, HERO_LOCATION, HERO_MOTTO,
  HERO_MOTTO_SUB, ORIGIN_FALLBACK, TEMPLE, TIMELINE,
} from './ho-phan-content';
import {
  ClanSeal, CloudDivider, FramedPanel, HP_COLORS, PendingMark, SectionHeading, cloudPatternUrl,
} from './ornaments';

const notoSerif = Noto_Serif({
  subsets: ['latin', 'vietnamese'],
  weight: 'variable',
  display: 'swap',
});

export const revalidate = 300;

const PAGE_TITLE = `${CLAN_FULL_NAME} — ${HERO_LOCATION}`;
const PAGE_DESCRIPTION = `Trang giới thiệu ${CLAN_FULL_NAME} (${HERO_LOCATION}): nguồn gốc dòng họ, nhà thờ họ, lễ trong năm và gia phả điện tử.`;

export const metadata: Metadata = {
  title: { absolute: PAGE_TITLE },
  description: PAGE_DESCRIPTION,
  alternates: { canonical: '/ho-phan' },
  openGraph: {
    title: PAGE_TITLE,
    description: `${HERO_MOTTO} — ${HERO_MOTTO_SUB}`,
    type: 'website',
    locale: 'vi_VN',
    url: '/ho-phan',
    images: [{ url: '/landing/cong-nha-tho-pixel.png', width: 1200, height: 780, alt: `Cổng nhà thờ ${CLAN_NAME}` }],
  },
};

// ─── Data ────────────────────────────────────────────────────────────────────

/** Only these clan-level columns are ever read — no member PII. */
type PublicClanSettings = Pick<
  ClanSettings,
  'clan_name' | 'clan_full_name' | 'clan_founding_year' | 'clan_origin' | 'clan_patriarch' | 'clan_description' | 'contact_email' | 'contact_phone'
>;

const PUBLIC_COLUMNS =
  'clan_name, clan_full_name, clan_founding_year, clan_origin, clan_patriarch, clan_description, contact_email, contact_phone';

/**
 * Read clan settings with the anon key (clan_settings has an anon SELECT policy),
 * so no service-role privileges are needed. Returns null on any failure.
 */
async function getPublicClanSettings(): Promise<PublicClanSettings | null> {
  if (process.env.NEXT_PUBLIC_DESKTOP_MODE === 'true') return null;
  const url = process.env.SUPABASE_INTERNAL_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) return null;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);
  try {
    const client = createClient(url, anonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { fetch: (input, init) => fetch(input, { ...init, signal: controller.signal }) },
    });
    const { data, error } = await client
      .from('clan_settings')
      .select(PUBLIC_COLUMNS)
      .limit(1)
      .maybeSingle<PublicClanSettings>();
    if (error || !data) return null;
    // Ignore a row that still holds another clan's seed data (e.g. the upstream default).
    if (data.clan_name !== CLAN_NAME && data.clan_full_name !== CLAN_FULL_NAME) return null;
    return data;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

function clean(value: string | number | null | undefined): string | null {
  if (value === null || value === undefined) return null;
  const text = String(value).trim();
  return text.length > 0 ? text : null;
}

// ─── Small building blocks ───────────────────────────────────────────────────

const PIXEL_STYLE = { imageRendering: 'pixelated' as const };

const SECTION_LINKS = [
  { href: '#loi-tua', label: 'Lời tựa' },
  { href: '#dong-thoi-gian', label: 'Dòng thời gian' },
  { href: '#nha-tho', label: 'Nhà thờ họ' },
  { href: '#vinh-danh', label: 'Vinh danh' },
  { href: '#le-trong-nam', label: 'Lễ trong năm' },
  { href: '#lien-he', label: 'Liên hệ' },
];

function FactRow({ label, value, pending }: { label: string; value: string; pending: boolean }) {
  return (
    <div className="border-b border-dashed border-[#c9a227]/50 py-3 last:border-b-0">
      <dt className="font-sans text-xs font-semibold uppercase tracking-wider text-[#7a5a0c]">{label}</dt>
      <dd className="mt-1 flex flex-wrap items-center gap-2 text-lg text-[#2b1d14]">
        {pending ? <PendingMark /> : value}
      </dd>
    </div>
  );
}

// ─── Page ────────────────────────────────────────────────────────────────────

export default async function HoPhanLandingPage() {
  const settings = await getPublicClanSettings();

  const description = clean(settings?.clan_description);
  const origin = clean(settings?.clan_origin);
  const patriarch = clean(settings?.clan_patriarch);
  const foundingYear = clean(settings?.clan_founding_year);
  const contactPhone = clean(settings?.contact_phone);
  const contactEmail = clean(settings?.contact_email);
  const forewordParagraphs = description ? description.split(/\n{2,}|\r\n\r\n/) : FOREWORD_PLACEHOLDER;

  return (
    <div
      className={`${notoSerif.className} bg-[#f7efe0] text-[#2b1d14]`}
      style={{ backgroundImage: cloudPatternUrl(HP_COLORS.gold, 0.07) }}
    >
      {/* ── 1. Hero ─────────────────────────────────────────────────────── */}
      <section
        aria-labelledby="hero-title"
        className="relative overflow-hidden text-[#fbf3df]"
        style={{
          backgroundColor: HP_COLORS.sonDeep,
          backgroundImage: `${cloudPatternUrl(HP_COLORS.goldLight, 0.1)}, radial-gradient(120% 90% at 20% 0%, ${HP_COLORS.sonLight} 0%, ${HP_COLORS.son} 45%, ${HP_COLORS.sonDeep} 100%)`,
        }}
      >
        <div className="pointer-events-none absolute inset-x-0 top-0 h-1.5 bg-[#c9a227]" aria-hidden="true" />
        <div className="relative mx-auto grid max-w-6xl items-center gap-10 px-5 pb-14 pt-12 sm:px-8 lg:grid-cols-[1.05fr_1fr] lg:gap-14 lg:pb-20 lg:pt-16">
          <div className="text-center lg:text-left">
            <div className="flex items-center justify-center gap-3 lg:justify-start">
              <ClanSeal size={52} />
              <p className="font-sans text-xs font-semibold uppercase tracking-[0.3em] text-[#e8c65a]">
                Gia phả · Nhà thờ họ
              </p>
            </div>
            <h1 id="hero-title" className="mt-6 text-balance text-4xl font-bold leading-[1.15] text-[#f6e3a8] sm:text-5xl lg:text-6xl">
              {CLAN_FULL_NAME}
            </h1>
            <p className="mt-3 flex items-center justify-center gap-2 text-lg text-[#f3e6c8] lg:justify-start">
              <MapPin className="h-5 w-5 text-[#e8c65a]" aria-hidden="true" />
              {HERO_LOCATION}
            </p>
            <div className="mt-6 flex justify-center lg:justify-start">
              <CloudDivider color={HP_COLORS.goldLight} />
            </div>
            {/* TODO(ho-phan): nội dung chờ dòng họ cung cấp — câu châm ngôn (HERO_MOTTO in ho-phan-content.ts) */}
            <p className="mt-5 text-2xl italic text-[#fbf3df] sm:text-3xl">“{HERO_MOTTO}”</p>
            <p className="mt-2 text-base text-[#f3e6c8]">{HERO_MOTTO_SUB}</p>

            <div className="mt-8 flex flex-col items-stretch gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-center lg:justify-start">
              <Button
                asChild
                size="lg"
                className="h-12 rounded-sm bg-[#e8c65a] px-6 text-base font-semibold text-[#5e1010] shadow-md hover:bg-[#f6d77a] focus-visible:ring-[#f6e3a8]"
              >
                <Link href="/game">
                  <Flame className="h-5 w-5" aria-hidden="true" />
                  Về thăm nhà thờ ảo
                </Link>
              </Button>
              <Button
                asChild
                size="lg"
                variant="outline"
                className="h-12 rounded-sm border-[#e8c65a] bg-transparent px-6 text-base text-[#f6e3a8] hover:bg-[#e8c65a]/15 hover:text-[#fbf3df]"
              >
                <Link href="/tree">
                  <GitBranch className="h-5 w-5" aria-hidden="true" />
                  Xem cây gia phả
                </Link>
              </Button>
              <Button
                asChild
                size="lg"
                variant="outline"
                className="h-12 rounded-sm border-[#e8c65a]/60 bg-transparent px-6 text-base text-[#f3e6c8] hover:bg-[#e8c65a]/15 hover:text-[#fbf3df]"
              >
                <Link href="/register-member">
                  <UserPlus className="h-5 w-5" aria-hidden="true" />
                  Đăng ký thành viên
                </Link>
              </Button>
            </div>
            <InstallShortcut />
            <p className="mt-5 font-sans text-sm text-[#f3e6c8]">
              Đã là thành viên?{' '}
              <Link href="/login" className="inline-flex items-center gap-1 font-semibold text-[#f6e3a8] underline underline-offset-4 hover:text-white">
                <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
                Đăng nhập
              </Link>
            </p>
          </div>

          <figure className="mx-auto w-full max-w-xl">
            <div className="rounded-sm border-[3px] border-double border-[#e8c65a] bg-[#5e1010] p-2 shadow-2xl">
              <Image
                src="/landing/cong-nha-tho-pixel.png"
                alt={`Tranh pixel cổng nhà thờ ${CLAN_NAME}: cổng tam quan mái ngói đỏ, biển "Nhà thờ họ Phan", hai cột câu đối và cánh cổng sắt màu vàng`}
                width={1200}
                height={780}
                priority
                sizes="(min-width: 1024px) 560px, 92vw"
                className="h-auto w-full"
                style={PIXEL_STYLE}
              />
            </div>
            <figcaption className="mt-3 text-center font-sans text-xs text-[#f3e6c8]/90">
              Cổng nhà thờ họ — tranh pixel trong nhà thờ ảo
            </figcaption>
          </figure>
        </div>
        <div className="h-1.5 bg-[#c9a227]" aria-hidden="true" />
      </section>

      {/* In-page navigation */}
      <nav aria-label="Các mục trên trang" className="border-b border-[#c9a227]/40 bg-[#efe3c8]/80">
        <ul className="mx-auto flex max-w-6xl gap-1 overflow-x-auto px-4 py-2 font-sans text-sm sm:justify-center">
          {SECTION_LINKS.map((link) => (
            <li key={link.href} className="shrink-0">
              <a
                href={link.href}
                className="block rounded-sm px-3 py-1.5 text-[#5e1010] transition-colors hover:bg-[#8b1e1e] hover:text-[#fbf3df]"
              >
                {link.label}
              </a>
            </li>
          ))}
        </ul>
      </nav>

      {/* ── 2. Lời tựa & nguồn gốc ──────────────────────────────────────── */}
      <section aria-labelledby="loi-tua-title" id="loi-tua" className="scroll-mt-16 px-5 py-16 sm:px-8 sm:py-20">
        <div className="mx-auto max-w-6xl">
          <SectionHeading id="loi-tua-title" eyebrow="Phả ký" title="Lời tựa & nguồn gốc dòng họ" />
          <div className="grid gap-8 lg:grid-cols-[1.6fr_1fr]">
            <FramedPanel>
              <div className="flex items-center justify-between gap-3">
                <h3 className="flex items-center gap-2 text-xl font-bold text-[#8b1e1e]">
                  <ScrollText className="h-5 w-5 text-[#c9a227]" aria-hidden="true" />
                  Lời tựa
                </h3>
                {!description && <PendingMark />}
              </div>
              {/* TODO(ho-phan): nội dung chờ dòng họ cung cấp — lời tựa (clan_settings.clan_description or FOREWORD_PLACEHOLDER) */}
              <div className="mt-4 space-y-4 text-[17px] leading-8 text-[#3b2a1e]">
                {forewordParagraphs.map((paragraph, index) => (
                  <p key={index} className={index === 0 ? 'first-letter:float-left first-letter:mr-2 first-letter:text-5xl first-letter:font-bold first-letter:leading-none first-letter:text-[#8b1e1e]' : undefined}>
                    {paragraph}
                  </p>
                ))}
              </div>
              <p className="mt-6 text-right italic text-[#7a5a0c]">— Ban liên lạc {CLAN_FULL_NAME}</p>
            </FramedPanel>

            <FramedPanel className="bg-[#fbf3df]">
              <div className="flex items-start justify-between gap-4">
                <h3 className="text-xl font-bold text-[#8b1e1e]">Cội nguồn</h3>
                <ClanSeal size={56} />
              </div>
              {/* TODO(ho-phan): nội dung chờ dòng họ cung cấp — Thủy tổ, năm lập họ, nguyên quán (clan_settings or ORIGIN_FALLBACK) */}
              <dl className="mt-2">
                <FactRow label="Thủy tổ" value={patriarch ?? ORIGIN_FALLBACK.patriarch} pending={!patriarch} />
                <FactRow label="Năm lập họ" value={foundingYear ?? ORIGIN_FALLBACK.foundingYear} pending={!foundingYear} />
                <FactRow label="Quê gốc" value={origin ?? ORIGIN_FALLBACK.origin} pending={false} />
              </dl>
            </FramedPanel>
          </div>
        </div>
      </section>

      {/* ── 3. Dòng thời gian ──────────────────────────────────────────── */}
      <section aria-labelledby="dong-thoi-gian-title" id="dong-thoi-gian" className="scroll-mt-16 bg-[#efe3c8]/60 px-5 py-16 sm:px-8 sm:py-20">
        <div className="mx-auto max-w-5xl">
          <SectionHeading
            id="dong-thoi-gian-title"
            eyebrow="Biên niên"
            title="Dòng thời gian"
            intro="Những dấu mốc gắn với sự hình thành và phát triển của dòng họ qua các đời."
          />
          {/* TODO(ho-phan): nội dung chờ dòng họ cung cấp — mốc lịch sử (TIMELINE in ho-phan-content.ts) */}
          <div className="relative mx-auto max-w-4xl">
            <div className="absolute bottom-2 left-[15px] top-2 w-px bg-[#c9a227] md:left-1/2 md:-translate-x-1/2" aria-hidden="true" />
            <ol className="relative">
            {TIMELINE.map((item, index) => {
              const right = index % 2 === 1;
              return (
                <li key={`${item.title}-${index}`} className="relative mb-8 pl-12 last:mb-0 md:grid md:grid-cols-2 md:gap-12 md:pl-0">
                  <span
                    className="absolute left-[7px] top-5 h-[18px] w-[18px] rotate-45 border-2 border-[#c9a227] bg-[#8b1e1e] md:left-1/2 md:-translate-x-1/2"
                    aria-hidden="true"
                  />
                  <div className={right ? 'md:col-start-2' : 'md:col-start-1 md:text-right'}>
                    <div className="rounded-sm border border-[#c9a227]/60 bg-[#fffaf0] p-5 shadow-sm">
                      <div className={`flex flex-wrap items-center gap-2 ${right ? '' : 'md:justify-end'}`}>
                        {item.period && (
                          <span className="rounded-sm bg-[#8b1e1e] px-2.5 py-0.5 font-sans text-xs font-semibold tracking-wide text-[#f6e3a8]">
                            {item.period}
                          </span>
                        )}
                        {item.placeholder && <PendingMark />}
                      </div>
                      <h3 className="mt-3 text-lg font-bold text-[#5e1010]">{item.title}</h3>
                      <p className="mt-1.5 leading-relaxed text-[#4a3829]">{item.description}</p>
                    </div>
                  </div>
                </li>
              );
            })}
            </ol>
          </div>
        </div>
      </section>

      {/* ── 4. Nhà thờ họ ──────────────────────────────────────────────── */}
      <section aria-labelledby="nha-tho-title" id="nha-tho" className="scroll-mt-16 px-5 py-16 sm:px-8 sm:py-20">
        <div className="mx-auto max-w-6xl">
          <SectionHeading id="nha-tho-title" eyebrow="Từ đường" title={TEMPLE.name} />
          <div className="grid items-start gap-8 lg:grid-cols-2">
            <figure>
              <div className="rounded-sm border-[3px] border-double border-[#c9a227] bg-[#fffaf0] p-2 shadow-md">
                <Image
                  src="/landing/mat-dung-pixel.png"
                  alt={`Tranh pixel toàn cảnh khuôn viên nhà thờ ${CLAN_NAME}: nhà thờ mái ngói đỏ, hàng cau, tường bao có tranh và cổng tam quan`}
                  width={1152}
                  height={600}
                  sizes="(min-width: 1024px) 560px, 92vw"
                  className="h-auto w-full"
                  style={PIXEL_STYLE}
                />
              </div>
              <figcaption className="mt-3 text-center font-sans text-xs text-[#5a4636]">
                Khuôn viên nhà thờ họ — tranh pixel
              </figcaption>
            </figure>

            <div className="space-y-6">
              <div>
                <p className="flex items-start gap-2 text-lg font-semibold text-[#2b1d14]">
                  <MapPin className="mt-1 h-5 w-5 shrink-0 text-[#8b1e1e]" aria-hidden="true" />
                  <span>{TEMPLE.address}</span>
                </p>
                {/* TODO(ho-phan): nội dung chờ dòng họ cung cấp — mô tả nhà thờ (TEMPLE.description in ho-phan-content.ts) */}
                <p className="mt-3 leading-relaxed text-[#4a3829]">
                  {TEMPLE.description} {TEMPLE.placeholder && <PendingMark />}
                </p>
                <div className="mt-5 flex flex-col gap-3 sm:flex-row">
                  <Button asChild className="h-11 rounded-sm bg-[#8b1e1e] px-5 text-[#fbf3df] hover:bg-[#a52a2a]">
                    <a href={TEMPLE.mapsUrl} target="_blank" rel="noopener noreferrer">
                      <MapPin className="h-4 w-4" aria-hidden="true" />
                      Mở Google Maps
                      <span className="sr-only">(mở trong thẻ mới)</span>
                    </a>
                  </Button>
                  <Button
                    asChild
                    variant="outline"
                    className="h-11 rounded-sm border-[#8b1e1e] bg-transparent px-5 text-[#8b1e1e] hover:bg-[#8b1e1e]/10 hover:text-[#5e1010]"
                  >
                    <a href={TEMPLE.directionsUrl} target="_blank" rel="noopener noreferrer">
                      <Navigation className="h-4 w-4" aria-hidden="true" />
                      Chỉ đường
                      <span className="sr-only">(mở trong thẻ mới)</span>
                    </a>
                  </Button>
                </div>
              </div>

              <FramedPanel tone="son">
                <p className="font-sans text-xs font-semibold uppercase tracking-[0.25em] text-[#e8c65a]">Nhà thờ ảo</p>
                <h3 className="mt-2 text-2xl font-bold text-[#f6e3a8]">Về thăm nhà thờ họ, dù ở bất cứ đâu</h3>
                <p className="mt-3 leading-relaxed text-[#f3e6c8]">
                  Khuôn viên nhà thờ được dựng lại trong một không gian ảo để con cháu ở xa vẫn có thể về thăm:
                </p>
                <ul className="mt-4 grid gap-2 sm:grid-cols-2">
                  {[
                    { icon: Footprints, text: 'Dạo quanh sân và gian thờ' },
                    { icon: Flame, text: 'Thắp nén hương tưởng nhớ tổ tiên' },
                    { icon: Sparkles, text: 'Hóa vàng trong ngày lễ' },
                    { icon: Award, text: 'Xem bảng vàng con cháu' },
                  ].map(({ icon: Icon, text }) => (
                    <li key={text} className="flex items-center gap-2 text-[#fbf3df]">
                      <Icon className="h-4 w-4 shrink-0 text-[#e8c65a]" aria-hidden="true" />
                      {text}
                    </li>
                  ))}
                </ul>
                <Button
                  asChild
                  className="mt-6 h-11 rounded-sm bg-[#e8c65a] px-5 font-semibold text-[#5e1010] hover:bg-[#f6d77a]"
                >
                  <Link href="/game">
                    <Flame className="h-4 w-4" aria-hidden="true" />
                    Vào nhà thờ ảo
                  </Link>
                </Button>
              </FramedPanel>
            </div>
          </div>
        </div>
      </section>

      {/* ── 5. Vinh danh con cháu ──────────────────────────────────────── */}
      <section aria-labelledby="vinh-danh-title" id="vinh-danh" className="scroll-mt-16 bg-[#efe3c8]/60 px-5 py-16 sm:px-8 sm:py-20">
        <div className="mx-auto max-w-4xl">
          <SectionHeading id="vinh-danh-title" eyebrow="Bảng vàng" title="Vinh danh con cháu" />
          <FramedPanel className="text-center">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full border-2 border-[#c9a227] bg-[#8b1e1e]">
              <Award className="h-8 w-8 text-[#f6e3a8]" aria-hidden="true" />
            </div>
            <p className="mx-auto mt-5 max-w-2xl text-lg leading-relaxed text-[#3b2a1e]">
              Dòng họ trân trọng ghi danh những người con hiếu học, thành đạt và có nhiều đóng góp cho quê hương.
              Bảng vàng là thông tin nội bộ, chỉ thành viên dòng họ mới xem được.
            </p>
            <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
              <Button asChild className="h-11 rounded-sm bg-[#8b1e1e] px-5 text-[#fbf3df] hover:bg-[#a52a2a]">
                <Link href="/login">
                  <LogIn className="h-4 w-4" aria-hidden="true" />
                  Đăng nhập để xem bảng vàng
                </Link>
              </Button>
              <Button
                asChild
                variant="outline"
                className="h-11 rounded-sm border-[#8b1e1e] bg-transparent px-5 text-[#8b1e1e] hover:bg-[#8b1e1e]/10 hover:text-[#5e1010]"
              >
                <Link href="/game">
                  <Award className="h-4 w-4" aria-hidden="true" />
                  Xem bảng vàng trong nhà thờ ảo
                </Link>
              </Button>
            </div>
          </FramedPanel>
        </div>
      </section>

      {/* ── 6. Lễ trong năm ────────────────────────────────────────────── */}
      <section aria-labelledby="le-trong-nam-title" id="le-trong-nam" className="scroll-mt-16 px-5 py-16 sm:px-8 sm:py-20">
        <div className="mx-auto max-w-6xl">
          <SectionHeading
            id="le-trong-nam-title"
            eyebrow="Tế lễ"
            title="Lễ trong năm"
            intro="Những dịp con cháu về nhà thờ họ dâng hương, sum họp."
          />
          {/* TODO(ho-phan): nội dung chờ dòng họ cung cấp — ngày lễ (CEREMONIES in ho-phan-content.ts) */}
          <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {CEREMONIES.map((ceremony) => (
              <li key={ceremony.name} className="flex flex-col rounded-sm border border-[#c9a227]/60 bg-[#fffaf0] p-5 shadow-sm">
                <div className="flex items-center justify-between gap-2">
                  <CalendarDays className="h-6 w-6 text-[#8b1e1e]" aria-hidden="true" />
                  {ceremony.placeholder && <PendingMark />}
                </div>
                <h3 className="mt-3 text-xl font-bold text-[#5e1010]">{ceremony.name}</h3>
                <p className="mt-1 font-sans text-sm font-semibold text-[#7a5a0c]">{ceremony.date}</p>
                <p className="mt-3 leading-relaxed text-[#4a3829]">{ceremony.description}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* ── 7. Ban liên lạc ─────────────────────────────────────────────── */}
      <section
        aria-labelledby="lien-he-title"
        id="lien-he"
        className="scroll-mt-16 px-5 py-16 sm:px-8 sm:py-20"
        style={{ backgroundColor: HP_COLORS.son, backgroundImage: cloudPatternUrl(HP_COLORS.goldLight, 0.1) }}
      >
        <div className="mx-auto max-w-3xl text-center">
          <SectionHeading
            id="lien-he-title"
            eyebrow="Liên lạc"
            title="Ban liên lạc dòng họ"
            intro="Con cháu muốn bổ sung thông tin gia phả, góp tư liệu hay hỏi về ngày giỗ, xin liên hệ ban liên lạc."
            light
          />
          {/* TODO(ho-phan): nội dung chờ dòng họ cung cấp — clan_settings.contact_phone / contact_email (set in /admin/settings) */}
          {contactPhone || contactEmail ? (
            <div className="flex flex-col items-center justify-center gap-3 sm:flex-row">
              {contactPhone && (
                <a
                  href={`tel:${contactPhone.replace(/[^\d+]/g, '')}`}
                  className="inline-flex items-center gap-2 rounded-sm border border-[#e8c65a]/70 px-5 py-3 text-lg text-[#fbf3df] hover:bg-[#e8c65a]/15"
                >
                  <Phone className="h-5 w-5 text-[#e8c65a]" aria-hidden="true" />
                  {contactPhone}
                </a>
              )}
              {contactEmail && (
                <a
                  href={`mailto:${contactEmail}`}
                  className="inline-flex items-center gap-2 rounded-sm border border-[#e8c65a]/70 px-5 py-3 text-lg text-[#fbf3df] hover:bg-[#e8c65a]/15"
                >
                  <Mail className="h-5 w-5 text-[#e8c65a]" aria-hidden="true" />
                  {contactEmail}
                </a>
              )}
            </div>
          ) : (
            <p className="inline-flex flex-wrap items-center justify-center gap-2 rounded-sm border border-dashed border-[#e8c65a]/70 px-5 py-3 text-[#f3e6c8]">
              {CONTACT_PLACEHOLDER}
            </p>
          )}
        </div>
      </section>

      {/* ── 8. Footer ──────────────────────────────────────────────────── */}
      <footer className="border-t-4 border-double border-[#c9a227] bg-[#2b1d14] px-5 py-10 text-[#e9dcc0] sm:px-8">
        <div className="mx-auto flex max-w-6xl flex-col items-center gap-6 text-center md:flex-row md:justify-between md:text-left">
          <div className="flex items-center gap-3">
            <ClanSeal size={44} />
            <div>
              <p className="text-lg font-bold text-[#f6e3a8]">{CLAN_FULL_NAME}</p>
              <p className="font-sans text-sm text-[#cbb994]">{HERO_LOCATION}</p>
            </div>
          </div>
          <nav aria-label="Liên kết chân trang">
            <ul className="flex flex-wrap justify-center gap-x-6 gap-y-2 font-sans text-sm">
              <li><Link href="/tree" className="hover:text-[#f6e3a8] hover:underline">Gia phả</Link></li>
              <li><Link href="/game" className="hover:text-[#f6e3a8] hover:underline">Nhà thờ ảo</Link></li>
              <li><Link href="/ancestral-hall" className="hover:text-[#f6e3a8] hover:underline">Thông tin nhà thờ</Link></li>
              <li><Link href="/council" className="hover:text-[#f6e3a8] hover:underline">Hội đồng gia tộc</Link></li>
              <li><Link href="/register-member" className="hover:text-[#f6e3a8] hover:underline">Đăng ký thành viên</Link></li>
            </ul>
          </nav>
        </div>
        <p className="mx-auto mt-8 max-w-6xl border-t border-[#e9dcc0]/15 pt-5 text-center font-sans text-xs text-[#b8a888]">
          Powered by{' '}
          <a href="https://netfull.top/" className="underline underline-offset-2 hover:text-[#f6e3a8]">netFull</a>
        </p>
      </footer>
    </div>
  );
}

/**
 * @project AncestorTree
 * @file src/app/(clan)/layout.tsx
 * @description Clan-branded public route group (e.g. /ho-phan) — no software nav, no sidebar;
 *              each page renders its own clan header/footer.
 * @version 1.0.0
 * @updated 2026-12-08
 */

export default function ClanLayout({ children }: { children: React.ReactNode }) {
  return <div className="min-h-screen antialiased">{children}</div>;
}

/**
 * @project AncestorTree
 * @file src/app/(game)/layout.tsx
 * @description Game route group layout — full screen, no sidebar (providers come from the root layout)
 * @version 1.0.0
 * @updated 2026-12-02
 */

export default function GameLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <div className="fixed inset-0 overflow-hidden bg-sky-200">{children}</div>;
}

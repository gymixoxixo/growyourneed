import type { ReactNode } from "react";

export function WorkspaceShell({
  header,
  footer,
  rail,
  children,
  className = "",
}: {
  header: ReactNode;
  footer: ReactNode;
  rail: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`relative flex h-screen flex-col overflow-hidden font-sans text-sm text-[var(--color-ink)] md:text-base ${className}`}
    >
      <div className="bg-mesh-light">
        <div className="bg-dot-pattern"></div>
      </div>
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:z-200 focus:rounded-lg focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white"
        style={{ backgroundColor: "var(--app-primary, #4F46E5)" }}
      >
        Skip to main content
      </a>
      {header}
      <div className="flex min-h-0 flex-1">
        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
          <main
            id="main-content"
            className="motion-page relative flex min-h-0 min-w-0 flex-1 flex-col"
          >
            {children}
          </main>
          {footer}
        </div>
        {rail}
      </div>
    </div>
  );
}

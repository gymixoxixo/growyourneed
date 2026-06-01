import {
  ChevronLeft,
  ChevronRight,
  type LucideIcon,
} from "lucide-react";

export interface RightRailItem {
  label: string;
  icon: LucideIcon;
  color: string;
  active: boolean;
  accent?: boolean;
  ariaLabel?: string;
  title?: string;
  onClick: () => void;
}

export function RightSidebarRail({
  isOpen,
  language,
  items,
  onToggle,
}: {
  isOpen: boolean;
  language: string;
  items: RightRailItem[];
  onToggle: () => void;
}) {
  const showLeftChevron = isOpen
    ? language === "ar"
      ? ChevronLeft
      : ChevronRight
    : language === "ar"
      ? ChevronRight
      : ChevronLeft;
  const ToggleIcon = showLeftChevron;

  return (
    <div className="relative z-50 flex shrink-0">
      <button
        onClick={onToggle}
        className="absolute top-1/2 -inset-s-2.5 z-60 flex h-5 w-5 -translate-y-1/2 items-center justify-center rounded-full bg-white text-gray-500 shadow-md transition-all duration-300 hover:text-gray-800 sm:-inset-s-3 sm:h-6 sm:w-6 xl:-inset-s-4 xl:h-8 xl:w-8"
      >
        <ToggleIcon className="h-4 w-4 xl:h-5 xl:w-5" />
      </button>

      <div
        className={`flex overflow-hidden transition-all duration-300 ${
          isOpen ? "" : "w-0"
        }`}
      >
        <div className="flex flex-col pt-13 md:pt-18 xl:pt-24">
          <div
            className="flex-1 -me-px w-3 rounded-s-xl shadow-sm md:w-4 md:rounded-s-2xl xl:w-5"
            style={{ backgroundColor: "var(--app-sidebar-accent, #162d4a)" }}
          ></div>
        </div>
        <div
          className="glass-panel z-20 flex w-14 flex-1 flex-col items-center overflow-hidden rounded-ss-2xl py-1 sm:w-16 md:w-18 md:rounded-ss-3xl md:py-1.5 lg:w-20 lg:py-2 xl:w-24 xl:rounded-ss-[2.5rem]"
          style={{ color: "var(--app-sidebar-text, #6B7280)" }}
        >
          <nav
            aria-label="Main navigation"
            className="flex min-h-0 w-full flex-col gap-1 overflow-y-auto px-1 py-2 sm:px-1.5 md:px-2 md:py-2.5 xl:px-3"
          >
            {items.map((item, index) => (
              <div key={item.label} className="flex shrink-0 flex-col items-center">
                <button
                  onClick={item.onClick}
                  aria-label={item.ariaLabel ?? item.label}
                  aria-current={item.active ? "page" : undefined}
                  title={item.title ?? item.ariaLabel ?? item.label}
                  className={`btn-magnetic flex w-full flex-col items-center justify-center gap-1 rounded-xl px-1 py-2 transition md:gap-1.5 md:px-1.5 md:py-2.5 xl:px-2 ${
                    item.active && !item.accent
                      ? "glow-primary text-white"
                      : item.active && item.accent
                        ? "bg-linear-to-r from-indigo-500 via-cyan-500 to-sky-500 text-white"
                        : item.accent
                          ? "border border-cyan-200/50 bg-cyan-100/10 text-cyan-500 shadow-[0_0_15px_rgba(34,211,238,0.24)] hover:bg-cyan-100/20"
                          : "hover:bg-slate-300/20"
                  }`}
                  style={
                    item.active && !item.accent
                      ? { backgroundColor: "var(--app-primary, #4F46E5)" }
                      : undefined
                  }
                >
                  <item.icon
                    className={`h-4 w-4 md:h-5 md:w-5 xl:h-6 xl:w-6 ${
                      item.active ? "text-white" : item.color
                    }`}
                  />
                  <span className="px-0.5 text-center text-[9px] font-semibold leading-[1.08] sm:text-[10px] md:text-[10px] xl:text-[11px]">
                    {item.label}
                  </span>
                </button>
                {index < items.length - 1 ? (
                  <div className="mt-1 h-px w-full bg-linear-to-r from-transparent via-slate-200/80 to-transparent" />
                ) : null}
              </div>
            ))}
          </nav>
        </div>
      </div>
    </div>
  );
}

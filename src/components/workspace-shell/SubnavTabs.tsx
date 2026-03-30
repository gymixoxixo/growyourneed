import type { ElementType } from "react";

export interface SubnavTabItem {
  key: string;
  label: string;
  icon: ElementType;
}

export function SubnavTabs({
  items,
  activeKey,
  onSelect,
}: {
  items: SubnavTabItem[];
  activeKey: string;
  onSelect: (key: string) => void;
}) {
  return (
    <nav
      aria-label="Sub navigation"
      className="no-scrollbar flex w-fit shrink-0 overflow-x-auto rounded-xl text-white/70 shadow-sm md:rounded-2xl"
      role="tablist"
      style={{
        backgroundColor: "var(--app-subnav-bg, #1e3a5f)",
        color: "var(--app-subnav-text, #FFFFFF)",
      }}
    >
      {items.map((item) => {
        const isActive = activeKey === item.key;

        return (
          <button
            key={item.key}
            onClick={() => onSelect(item.key)}
            role="tab"
            aria-selected={isActive}
            className={`btn-magnetic flex items-center gap-0.5 whitespace-nowrap px-1.5 py-1 text-white transition-colors sm:gap-1 sm:px-2 sm:py-1.5 md:gap-1.5 md:px-2.5 md:py-2 xl:px-3 ${
              isActive
                ? "rounded-md bg-white/20 shadow-inner"
                : "hover:bg-white/10"
            }`}
          >
            <item.icon className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4" />
            <span className="text-[10px] sm:text-xs md:text-sm">
              {item.label}
            </span>
          </button>
        );
      })}
    </nav>
  );
}

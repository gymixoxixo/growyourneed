import {
  ChevronUp,
  Plus,
  type LucideIcon,
} from "lucide-react";

export interface ActionToolbarItem {
  label: string;
  icon: LucideIcon;
  onClick?: () => void;
  disabled?: boolean;
}

export function ActionToolbar({
  expanded,
  onToggle,
  actions,
  primaryLabel,
  onPrimaryAction,
}: {
  expanded: boolean;
  onToggle: () => void;
  actions: ActionToolbarItem[];
  primaryLabel: string;
  onPrimaryAction: () => void;
}) {
  return (
    <div className="z-20 shrink-0 ps-1 pe-2 pt-2 pb-1 md:ps-2 md:pe-3 md:pt-4 md:pb-1.5">
      <div
        className="flex w-full flex-row items-center justify-between gap-2 rounded-xl px-1.5 py-1 shadow-sm md:rounded-2xl md:gap-3 md:px-2 md:py-1 xl:px-3 xl:py-1.5"
        style={{
          backgroundColor: "var(--app-footer-bg, #FFFFFF)",
          color: "var(--app-footer-text, #6B7280)",
        }}
      >
        <div className="no-scrollbar flex max-w-[60%] items-center gap-1.5 overflow-x-auto md:max-w-none md:gap-3 xl:gap-6">
          <button
            onClick={onToggle}
            aria-label={expanded ? "Hide quick actions" : "Show quick actions"}
            aria-expanded={expanded}
            className="btn-magnetic glow-primary flex h-7 w-7 items-center justify-center rounded-md text-white shadow-md md:h-8 md:w-8 md:rounded-lg xl:h-9 xl:w-9"
            style={{ backgroundColor: "var(--app-primary, #4F46E5)" }}
          >
            {expanded ? (
              <ChevronUp className="h-4 w-4" />
            ) : (
              <Plus className="h-4 w-4" />
            )}
          </button>

          <div
            className={`flex items-center overflow-hidden transition-all duration-300 ${
              expanded ? "max-w-4xl opacity-100" : "max-w-0 opacity-0"
            }`}
          >
            <div className="flex min-w-max gap-1.5 px-0.5 md:gap-3 md:px-1 xl:gap-5">
              {actions.map((item) => (
                <button
                  key={item.label}
                  type="button"
                  onClick={item.onClick}
                  disabled={item.disabled}
                  className={`flex shrink-0 flex-col items-center gap-0.5 transition ${
                    item.disabled ? "opacity-40" : "opacity-90 hover:opacity-100"
                  }`}
                >
                  <div className="flex h-6 w-6 items-center justify-center rounded-full bg-white/60 text-slate-500 md:h-7 md:w-7 xl:h-8 xl:w-8">
                    <item.icon className="h-3.5 w-3.5 xl:h-4 xl:w-4" />
                  </div>
                  <span className="text-[9px] font-medium text-slate-500 md:text-[10px] xl:text-[11px]">
                    {item.label}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>

        <button
          className="btn-magnetic glow-primary shrink-0 whitespace-nowrap rounded-md px-2.5 py-1 text-[10px] font-semibold tracking-widest text-white uppercase shadow-md md:rounded-lg md:px-4 md:py-1.5 md:text-xs xl:rounded-xl xl:px-6 xl:py-2 xl:text-sm"
          style={{ backgroundColor: "var(--app-primary, #4F46E5)" }}
          onClick={onPrimaryAction}
        >
          {primaryLabel}
        </button>
      </div>
    </div>
  );
}

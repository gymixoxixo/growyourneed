import { ChevronUp, Plus, X } from "lucide-react";
import type { FooterAppItem } from "./FooterAppWindows";

function FooterActionButton({
  item,
  activeActionId,
  onActionSelect,
}: {
  item: FooterAppItem;
  activeActionId?: string | null;
  onActionSelect: (id: string) => void;
}) {
  return (
    <button
      type="button"
      onClick={() => onActionSelect(item.id)}
      disabled={item.disabled}
      aria-pressed={activeActionId === item.id}
      className={`flex shrink-0 flex-col items-center gap-0.5 transition ${
        item.disabled ? "opacity-40" : "opacity-90 hover:opacity-100"
      }`}
    >
      <div
        className={`flex h-8 w-8 items-center justify-center rounded-2xl md:h-9 md:w-9 xl:h-10 xl:w-10 ${
          activeActionId === item.id
            ? "bg-linear-to-b from-slate-100 to-white shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_8px_18px_rgba(15,23,42,0.12)] ring-2 ring-slate-300/70"
            : "bg-white/70 shadow-[inset_0_1px_0_rgba(255,255,255,0.85)] ring-1 ring-slate-200/70"
        }`}
      >
        <item.icon className="h-6 w-6 md:h-7 md:w-7 xl:h-8 xl:w-8" />
      </div>
      <span className="text-[9px] font-medium text-slate-500 md:text-[10px] xl:text-[11px]">
        {item.label}
      </span>
    </button>
  );
}

function MinimizedActionPill({
  item,
  onActionSelect,
  onActionClose,
}: {
  item: FooterAppItem;
  onActionSelect: (id: string) => void;
  onActionClose: (id: string) => void;
}) {
  return (
    <div
      data-footer-app-id={item.id}
      className="group flex shrink-0 items-center gap-2 rounded-full border border-slate-200/80 bg-white/85 px-3 py-1.5 text-[11px] font-semibold text-slate-600 shadow-sm transition hover:border-slate-300 hover:bg-white hover:text-slate-900"
    >
      <button
        type="button"
        onClick={() => onActionSelect(item.id)}
        className="flex min-w-0 items-center gap-2 rounded-full text-start transition hover:text-slate-900"
      >
        <item.icon className="h-5 w-5 shrink-0 transition" />
        <span className="max-w-24 truncate">{item.label}</span>
      </button>
      <button
        type="button"
        aria-label={`Close ${item.label}`}
        onClick={(event) => {
          event.stopPropagation();
          onActionClose(item.id);
        }}
        className="inline-flex h-5 w-5 items-center justify-center rounded-full text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
      >
        <X className="h-3 w-3" />
      </button>
    </div>
  );
}

export function ActionToolbar({
  expanded,
  onToggle,
  actions,
  minimizedActions,
  activeActionId,
  onActionSelect,
  onActionClose,
  primaryLabel,
  onPrimaryAction,
}: {
  expanded: boolean;
  onToggle: () => void;
  actions: FooterAppItem[];
  minimizedActions: FooterAppItem[];
  activeActionId?: string | null;
  onActionSelect: (id: string) => void;
  onActionClose: (id: string) => void;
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
        <div className="no-scrollbar flex min-w-0 flex-1 items-center gap-2 overflow-x-auto md:gap-3 xl:gap-4">
          <button
            type="button"
            onClick={onToggle}
            aria-label={expanded ? "Hide quick actions" : "Show quick actions"}
            aria-expanded={expanded}
            className="btn-magnetic glow-primary flex h-7 w-7 items-center justify-center rounded-md text-white shadow-md md:h-8 md:w-8 md:rounded-lg xl:h-9 xl:w-9"
            style={{ backgroundColor: "var(--app-primary, #4F46E5)" }}
          >
            {expanded ? <ChevronUp className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
          </button>

          <div
            className={`flex items-center overflow-hidden transition-all duration-300 ${
              expanded ? "max-w-4xl opacity-100" : "max-w-0 opacity-0"
            }`}
          >
            <div className="flex min-w-max gap-1.5 px-0.5 md:gap-3 md:px-1 xl:gap-5">
              {actions.map((item) => (
                <FooterActionButton
                  key={item.id}
                  item={item}
                  activeActionId={activeActionId}
                  onActionSelect={onActionSelect}
                />
              ))}
            </div>
          </div>

          {minimizedActions.length > 0 ? (
            <div className="flex min-w-max items-center gap-2 px-0.5 md:px-1">
              {minimizedActions.map((item) => (
                <MinimizedActionPill
                  key={item.id}
                  item={item}
                  onActionSelect={onActionSelect}
                  onActionClose={onActionClose}
                />
              ))}
            </div>
          ) : null}
        </div>

        <button
          type="button"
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

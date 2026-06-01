import { Maximize2, Minimize2, Minus, Settings, X } from "lucide-react";
import {
  type ReactNode,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { FooterAppIconComponent } from "../../footer-apps/icons";

export interface FooterAppItem {
  id: string;
  label: string;
  icon: FooterAppIconComponent;
  eyebrow?: string;
  route?: string;
  matchPrefixes?: string[];
  render?: () => ReactNode;
  disabled?: boolean;
}

const normalizePath = (value: string) => {
  const normalized = value.replace(/\/+$/, "");
  return normalized || "/";
};

export function matchesFooterAppPath(
  pathname: string,
  item: Pick<FooterAppItem, "route" | "matchPrefixes">,
) {
  const normalizedPath = normalizePath(pathname);
  const candidates = (item.matchPrefixes?.length ? item.matchPrefixes : item.route ? [item.route] : [])
    .map(normalizePath);

  return candidates.some((candidate) => {
    if (candidate === "/") return normalizedPath === "/";
    return normalizedPath === candidate || normalizedPath.startsWith(`${candidate}/`);
  });
}

export function useFooterAppManager({
  items,
  pathname,
  navigate,
  defaultBasePath,
}: {
  items: FooterAppItem[];
  pathname: string;
  navigate: (to: string) => void;
  defaultBasePath: string;
}) {
  const initialMatchedItem = items.find(
    (item) =>
      item.route &&
      matchesFooterAppPath(normalizePath(pathname || defaultBasePath), item),
  );
  const initialBasePath =
    initialMatchedItem && pathname
      ? normalizePath(defaultBasePath)
      : normalizePath(pathname || defaultBasePath);
  const [expanded, setExpanded] = useState(false);
  const [maximized, setMaximized] = useState(false);
  const [openItemIds, setOpenItemIds] = useState<string[]>(
    initialMatchedItem ? [initialMatchedItem.id] : [],
  );
  const [activeItemId, setActiveItemId] = useState<string | null>(
    initialMatchedItem?.id ?? null,
  );
  const [basePath, setBasePath] = useState(initialBasePath);
  const previousPathRef = useRef(normalizePath(pathname || defaultBasePath));

  const itemsById = useMemo(
    () => new Map(items.map((item) => [item.id, item])),
    [items],
  );

  const activeItem = activeItemId ? itemsById.get(activeItemId) ?? null : null;

  const minimizedItems = useMemo(
    () =>
      openItemIds
        .filter((id) => id !== activeItemId)
        .map((id) => itemsById.get(id))
        .filter((item): item is FooterAppItem => Boolean(item)),
    [activeItemId, itemsById, openItemIds],
  );

  useEffect(() => {
    const normalizedPath = normalizePath(pathname || defaultBasePath);
    const previousPath = previousPathRef.current;
    if (previousPath === normalizedPath) {
      return;
    }

    previousPathRef.current = normalizedPath;

    const matchedItem = items.find(
      (item) => item.route && matchesFooterAppPath(normalizedPath, item),
    );
    if (matchedItem && !matchedItem.disabled) {
      pinItem(matchedItem.id);
      setActiveItemId(matchedItem.id);
      return;
    }

    if (!activeItem) {
      setMaximized(false);
      setBasePath(normalizedPath);
      return;
    }

    if (!activeItem.route || !matchesFooterAppPath(normalizedPath, activeItem)) {
      setActiveItemId(null);
      setMaximized(false);
      setBasePath(normalizedPath);
    }
  }, [activeItem, defaultBasePath, pathname]);

  const pinItem = useCallback((id: string) => {
    setOpenItemIds((current) => [...current.filter((entry) => entry !== id), id]);
  }, []);

  const openApp = useCallback(
    (id: string) => {
      const item = itemsById.get(id);
      if (!item || item.disabled) return;

      pinItem(id);
      setActiveItemId(id);

      if (item.route) {
        navigate(item.route);
      }
    },
    [itemsById, navigate, pinItem],
  );

  const minimizeActiveApp = useCallback(() => {
    if (!activeItem) return;

    setActiveItemId(null);
    setMaximized(false);
    if (activeItem.route && matchesFooterAppPath(pathname, activeItem)) {
      navigate(basePath || defaultBasePath);
    }
  }, [activeItem, basePath, defaultBasePath, navigate, pathname]);

  const closeApp = useCallback(
    (id: string) => {
      const item = itemsById.get(id);
      if (!item) return;

      setOpenItemIds((current) => current.filter((entry) => entry !== id));

      if (activeItemId !== id) {
        return;
      }

      setActiveItemId(null);
      setMaximized(false);
      if (item.route && matchesFooterAppPath(pathname, item)) {
        navigate(basePath || defaultBasePath);
      }
    },
    [activeItemId, basePath, defaultBasePath, itemsById, navigate, pathname],
  );

  return {
    activeItem,
    activeItemId,
    basePath,
    expanded,
    maximized,
    minimizedItems,
    openApp,
    closeApp,
    minimizeActiveApp,
    setExpanded,
    setMaximized,
    toggleExpanded: () => setExpanded((current) => !current),
    toggleMaximized: () => setMaximized((current) => !current),
  };
}

export function FooterAppWindowFrame({
  item,
  isMaximized = false,
  onMinimize,
  onToggleMaximize,
  onClose,
  onSettings,
  children,
}: {
  item: FooterAppItem;
  isMaximized?: boolean;
  onMinimize: () => void;
  onToggleMaximize: () => void;
  onClose: () => void;
  onSettings?: (() => void) | null;
  children: ReactNode;
}) {
  useEffect(() => {
    if (!isMaximized) {
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onToggleMaximize();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isMaximized, onToggleMaximize]);

  return (
    <div
      data-testid="footer-app-window"
      className={
        isMaximized
          ? "fixed inset-0 z-[140] flex flex-col overflow-hidden bg-white/96 shadow-[0_30px_120px_rgba(15,23,42,0.32)] backdrop-blur-md"
          : "flex min-h-0 flex-1 flex-col overflow-hidden rounded-[2rem] border border-white/70 bg-white/95 shadow-[0_22px_80px_rgba(15,23,42,0.16)] backdrop-blur-sm"
      }
    >
      <div
        className={`flex items-center justify-between gap-4 border-b border-slate-200/80 bg-white/90 ${
          isMaximized ? "px-6 py-5 md:px-8" : "px-5 py-4"
        }`}
      >
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-linear-to-b from-white via-slate-50 to-slate-100 shadow-[inset_0_1px_0_rgba(255,255,255,0.85),0_8px_20px_rgba(15,23,42,0.1)] ring-1 ring-slate-200/80">
            <item.icon className="h-10 w-10" aria-hidden={true} />
          </div>
          <div className="min-w-0">
            <p className="text-[11px] font-black uppercase tracking-[0.18em] text-slate-400">
              {item.eyebrow || "App Window"}
            </p>
            <h2 className="truncate text-base font-black tracking-tight text-slate-950">
              {item.label}
            </h2>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {onSettings ? (
            <button
              type="button"
              onClick={onSettings}
              aria-label={`Open ${item.label} settings`}
              className="inline-flex h-10 w-10 items-center justify-center rounded-2xl border border-slate-200 bg-white text-slate-500 transition hover:border-slate-300 hover:bg-slate-50 hover:text-slate-800"
            >
              <Settings className="h-4 w-4" aria-hidden="true" />
            </button>
          ) : null}
          <button
            type="button"
            onClick={onToggleMaximize}
            aria-label={
              isMaximized ? `Restore ${item.label}` : `Maximize ${item.label}`
            }
            aria-pressed={isMaximized}
            className="inline-flex h-10 w-10 items-center justify-center rounded-2xl border border-slate-200 bg-white text-slate-500 transition hover:border-slate-300 hover:bg-slate-50 hover:text-slate-800"
          >
            {isMaximized ? (
              <Minimize2 className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Maximize2 className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
          <button
            type="button"
            onClick={onMinimize}
            aria-label={`Minimize ${item.label}`}
            className="inline-flex h-10 w-10 items-center justify-center rounded-2xl border border-slate-200 bg-white text-slate-500 transition hover:border-slate-300 hover:bg-slate-50 hover:text-slate-800"
          >
            <Minus className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label={`Close ${item.label}`}
            className="inline-flex h-10 w-10 items-center justify-center rounded-2xl border border-rose-100 bg-rose-50 text-rose-500 transition hover:border-rose-200 hover:bg-rose-100 hover:text-rose-700"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      <div className="flex min-h-0 flex-1 flex-col overflow-hidden bg-linear-to-b from-white to-slate-50/70">
        {children}
      </div>
    </div>
  );
}

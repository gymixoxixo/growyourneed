import { Maximize2, Minimize2, Minus, Settings, X } from "lucide-react";
import { type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from "react";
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
  const candidates = (
    item.matchPrefixes?.length ? item.matchPrefixes : item.route ? [item.route] : []
  ).map(normalizePath);

  return candidates.some((candidate) => {
    if (candidate === "/") return normalizedPath === "/";
    return normalizedPath === candidate || normalizedPath.startsWith(`${candidate}/`);
  });
}

interface InitialFooterAppState {
  activeItemId: string | null;
  basePath: string;
  openItemIds: string[];
}

const getInitialFooterAppState = (
  items: FooterAppItem[],
  pathname: string,
  defaultBasePath: string,
): InitialFooterAppState => {
  const normalizedPath = normalizePath(pathname || defaultBasePath);
  const initialMatchedItem = items.find(
    (item) => item.route && matchesFooterAppPath(normalizedPath, item),
  );

  return {
    activeItemId: initialMatchedItem?.id ?? null,
    basePath: initialMatchedItem && pathname ? normalizePath(defaultBasePath) : normalizedPath,
    openItemIds: initialMatchedItem ? [initialMatchedItem.id] : [],
  };
};

const useFooterAppCoreState = (
  items: FooterAppItem[],
  pathname: string,
  defaultBasePath: string,
) => {
  const initialStateRef = useRef<InitialFooterAppState | null>(null);

  if (!initialStateRef.current) {
    initialStateRef.current = getInitialFooterAppState(items, pathname, defaultBasePath);
  }

  const [expanded, setExpanded] = useState(false);
  const [maximized, setMaximized] = useState(false);
  const [openItemIds, setOpenItemIds] = useState<string[]>(initialStateRef.current.openItemIds);
  const [activeItemId, setActiveItemId] = useState<string | null>(
    initialStateRef.current.activeItemId,
  );
  const [basePath, setBasePath] = useState(initialStateRef.current.basePath);
  const previousPathRef = useRef(normalizePath(pathname || defaultBasePath));
  const itemsById = useMemo(() => new Map(items.map((item) => [item.id, item])), [items]);
  const activeItem = activeItemId ? (itemsById.get(activeItemId) ?? null) : null;

  const minimizedItems = useMemo(
    () =>
      openItemIds
        .filter((id) => id !== activeItemId)
        .map((id) => itemsById.get(id))
        .filter((item): item is FooterAppItem => Boolean(item)),
    [activeItemId, itemsById, openItemIds],
  );

  return {
    activeItem,
    activeItemId,
    basePath,
    expanded,
    itemsById,
    maximized,
    minimizedItems,
    openItemIds,
    previousPathRef,
    setActiveItemId,
    setBasePath,
    setExpanded,
    setMaximized,
    setOpenItemIds,
  };
};

interface FooterAppRouteSyncInput {
  activeItem: FooterAppItem | null;
  defaultBasePath: string;
  items: FooterAppItem[];
  pathname: string;
  pinItem: (id: string) => void;
  previousPathRef: React.MutableRefObject<string>;
  setActiveItemId: (id: string | null) => void;
  setBasePath: (path: string) => void;
  setMaximized: (value: boolean) => void;
}

const useFooterAppRouteSync = ({
  activeItem,
  defaultBasePath,
  items,
  pathname,
  pinItem,
  previousPathRef,
  setActiveItemId,
  setBasePath,
  setMaximized,
}: FooterAppRouteSyncInput) => {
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

    if (!(activeItem.route && matchesFooterAppPath(normalizedPath, activeItem))) {
      setActiveItemId(null);
      setMaximized(false);
      setBasePath(normalizedPath);
    }
  }, [
    activeItem,
    defaultBasePath,
    items,
    pathname,
    pinItem,
    previousPathRef,
    setActiveItemId,
    setBasePath,
    setMaximized,
  ]);
};

interface FooterAppActionInput {
  activeItem: FooterAppItem | null;
  activeItemId: string | null;
  basePath: string;
  defaultBasePath: string;
  itemsById: Map<string, FooterAppItem>;
  navigate: (to: string) => void;
  pathname: string;
  pinItem: (id: string) => void;
  setActiveItemId: (id: string | null) => void;
  setMaximized: (value: boolean) => void;
  setOpenItemIds: React.Dispatch<React.SetStateAction<string[]>>;
}

const useFooterAppActions = ({
  activeItem,
  activeItemId,
  basePath,
  defaultBasePath,
  itemsById,
  navigate,
  pathname,
  pinItem,
  setActiveItemId,
  setMaximized,
  setOpenItemIds,
}: FooterAppActionInput) => {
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
    [itemsById, navigate, pinItem, setActiveItemId],
  );

  const minimizeActiveApp = useCallback(() => {
    if (!activeItem) return;

    setActiveItemId(null);
    setMaximized(false);
    if (activeItem.route && matchesFooterAppPath(pathname, activeItem)) {
      navigate(basePath || defaultBasePath);
    }
  }, [activeItem, basePath, defaultBasePath, navigate, pathname, setActiveItemId, setMaximized]);

  const closeApp = useCallback(
    (id: string) => {
      const item = itemsById.get(id);
      if (!item) return;

      setOpenItemIds((current) => current.filter((entry) => entry !== id));

      if (activeItemId !== id) return;

      setActiveItemId(null);
      setMaximized(false);
      if (item.route && matchesFooterAppPath(pathname, item)) {
        navigate(basePath || defaultBasePath);
      }
    },
    [
      activeItemId,
      basePath,
      defaultBasePath,
      itemsById,
      navigate,
      pathname,
      setActiveItemId,
      setMaximized,
      setOpenItemIds,
    ],
  );

  return { closeApp, minimizeActiveApp, openApp };
};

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
  const state = useFooterAppCoreState(items, pathname, defaultBasePath);

  const pinItem = useCallback(
    (id: string) => {
      state.setOpenItemIds((current) => [...current.filter((entry) => entry !== id), id]);
    },
    [state.setOpenItemIds],
  );

  useFooterAppRouteSync({
    activeItem: state.activeItem,
    defaultBasePath,
    items,
    pathname,
    pinItem,
    previousPathRef: state.previousPathRef,
    setActiveItemId: state.setActiveItemId,
    setBasePath: state.setBasePath,
    setMaximized: state.setMaximized,
  });

  const { closeApp, minimizeActiveApp, openApp } = useFooterAppActions({
    activeItem: state.activeItem,
    activeItemId: state.activeItemId,
    basePath: state.basePath,
    defaultBasePath,
    itemsById: state.itemsById,
    navigate,
    pathname,
    pinItem,
    setActiveItemId: state.setActiveItemId,
    setMaximized: state.setMaximized,
    setOpenItemIds: state.setOpenItemIds,
  });

  return {
    activeItem: state.activeItem,
    activeItemId: state.activeItemId,
    basePath: state.basePath,
    expanded: state.expanded,
    maximized: state.maximized,
    minimizedItems: state.minimizedItems,
    openApp,
    closeApp,
    minimizeActiveApp,
    setExpanded: state.setExpanded,
    setMaximized: state.setMaximized,
    toggleExpanded: () => state.setExpanded((current) => !current),
    toggleMaximized: () => state.setMaximized((current) => !current),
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
            aria-label={isMaximized ? `Restore ${item.label}` : `Maximize ${item.label}`}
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

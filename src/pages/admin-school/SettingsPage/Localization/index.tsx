import {
  AlertTriangle,
  ArrowRight,
  Calendar,
  CheckCircle2,
  ChevronRight,
  Clock,
  DollarSign,
  Eye,
  Flag,
  Globe,
  Hash,
  Languages,
  Loader2,
  Map,
  MapPin,
  Radio,
  RotateCcw,
  Save,
  Settings2,
  Timer,
  Type,
} from "lucide-react";
import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useTranslation } from "react-i18next";
import ErrorState from "../../../../components/ErrorState";
import { useLocalizationSettings } from "../../../../hooks/admin-school/useSettings";

/* ═══════════ TILT HOOK ═══════════ */
function useTilt(ref: React.RefObject<HTMLDivElement | null>, intensity = 4) {
  const [pos, setPos] = useState({ x: 0, y: 0 });
  const [active, setActive] = useState(false);
  const onMove = useCallback(
    (e: React.MouseEvent) => {
      if (!ref.current) return;
      const r = ref.current.getBoundingClientRect();
      setPos({
        x: (e.clientX - r.left) / r.width - 0.5,
        y: (e.clientY - r.top) / r.height - 0.5,
      });
      setActive(true);
    },
    [ref],
  );
  const onLeave = useCallback(() => {
    setPos({ x: 0, y: 0 });
    setActive(false);
  }, []);
  const style: React.CSSProperties = {
    transform: `perspective(1200px) rotateY(${pos.x * intensity}deg) rotateX(${-pos.y * intensity}deg)`,
    transition: active
      ? "transform .05s ease-out"
      : "transform .6s cubic-bezier(.3,0,.2,1)",
    transformStyle: "preserve-3d" as const,
  };
  return { style, onMove, onLeave };
}

/* ═══════════ DATA ═══════════ */
const TABS = [
  {
    id: "region",
    label: "Region",
    icon: Globe,
    color: "#6366f1",
    bg: "linear-gradient(135deg, #6366f1, #4f46e5)",
    lightBg: "linear-gradient(145deg, #eef2ff, #e0e7ff)",
    border: "#c7d2fe",
  },
  {
    id: "language",
    label: "Language",
    icon: Languages,
    color: "#8b5cf6",
    bg: "linear-gradient(135deg, #8b5cf6, #7c3aed)",
    lightBg: "linear-gradient(145deg, #f3e8ff, #ede9fe)",
    border: "#d8b4fe",
  },
  {
    id: "timezone",
    label: "Timezone",
    icon: Map,
    color: "#0ea5e9",
    bg: "linear-gradient(135deg, #0ea5e9, #0284c7)",
    lightBg: "linear-gradient(145deg, #e0f2fe, #bae6fd)",
    border: "#7dd3fc",
  },
] as const;

const TIMEZONES = [
  {
    value: "UTC",
    label: "UTC (Coordinated Universal Time)",
    offset: "+00:00",
    region: "Universal",
    flag: "🌐",
  },
  {
    value: "America/New_York",
    label: "EST — New York",
    offset: "-05:00",
    region: "Americas",
    flag: "🇺🇸",
  },
  {
    value: "America/Chicago",
    label: "CST — Chicago",
    offset: "-06:00",
    region: "Americas",
    flag: "🇺🇸",
  },
  {
    value: "America/Los_Angeles",
    label: "PST — Los Angeles",
    offset: "-08:00",
    region: "Americas",
    flag: "🇺🇸",
  },
  {
    value: "America/Sao_Paulo",
    label: "BRT — São Paulo",
    offset: "-03:00",
    region: "Americas",
    flag: "🇧🇷",
  },
  {
    value: "Europe/London",
    label: "GMT — London",
    offset: "+00:00",
    region: "Europe",
    flag: "🇬🇧",
  },
  {
    value: "Europe/Paris",
    label: "CET — Paris",
    offset: "+01:00",
    region: "Europe",
    flag: "🇫🇷",
  },
  {
    value: "Europe/Moscow",
    label: "MSK — Moscow",
    offset: "+03:00",
    region: "Europe",
    flag: "🇷🇺",
  },
  {
    value: "Asia/Dubai",
    label: "GST — Dubai",
    offset: "+04:00",
    region: "Middle East",
    flag: "🇦🇪",
  },
  {
    value: "Asia/Kolkata",
    label: "IST — Mumbai",
    offset: "+05:30",
    region: "Asia",
    flag: "🇮🇳",
  },
  {
    value: "Asia/Tokyo",
    label: "JST — Tokyo",
    offset: "+09:00",
    region: "Asia",
    flag: "🇯🇵",
  },
  {
    value: "Asia/Shanghai",
    label: "CST — Shanghai",
    offset: "+08:00",
    region: "Asia",
    flag: "🇨🇳",
  },
  {
    value: "Australia/Sydney",
    label: "AEST — Sydney",
    offset: "+11:00",
    region: "Oceania",
    flag: "🇦🇺",
  },
];

const LANGUAGES = [
  { value: "English", code: "en", native: "English", flag: "🇬🇧", dir: "ltr" },
  { value: "Spanish", code: "es", native: "Español", flag: "🇪🇸", dir: "ltr" },
  { value: "French", code: "fr", native: "Français", flag: "🇫🇷", dir: "ltr" },
  { value: "Russian", code: "ru", native: "Русский", flag: "🇷🇺", dir: "ltr" },
  { value: "Arabic", code: "ar", native: "العربية", flag: "🇸🇦", dir: "rtl" },
];

const CURRENCIES = [
  {
    value: "USD",
    symbol: "$",
    name: "US Dollar",
    flag: "🇺🇸",
    color: "#10b981",
  },
  { value: "EUR", symbol: "€", name: "Euro", flag: "🇪🇺", color: "#3b82f6" },
  {
    value: "GBP",
    symbol: "£",
    name: "British Pound",
    flag: "🇬🇧",
    color: "#8b5cf6",
  },
  {
    value: "JPY",
    symbol: "¥",
    name: "Japanese Yen",
    flag: "🇯🇵",
    color: "#ef4444",
  },
  {
    value: "INR",
    symbol: "₹",
    name: "Indian Rupee",
    flag: "🇮🇳",
    color: "#f59e0b",
  },
  {
    value: "BRL",
    symbol: "R$",
    name: "Brazilian Real",
    flag: "🇧🇷",
    color: "#059669",
  },
];

const DATE_FORMATS = [
  {
    value: "YYYY-MM-DD",
    label: "YYYY-MM-DD",
    example: "2049-03-15",
    desc: "ISO Standard",
  },
  {
    value: "DD/MM/YYYY",
    label: "DD/MM/YYYY",
    example: "15/03/2049",
    desc: "European",
  },
  {
    value: "MM/DD/YYYY",
    label: "MM/DD/YYYY",
    example: "03/15/2049",
    desc: "American",
  },
  {
    value: "DD.MM.YYYY",
    label: "DD.MM.YYYY",
    example: "15.03.2049",
    desc: "German",
  },
  {
    value: "YYYY/MM/DD",
    label: "YYYY/MM/DD",
    example: "2049/03/15",
    desc: "East Asian",
  },
];

/* ═══════════ COMPONENT ═══════════ */
export default function Localization() {
  const { t, i18n } = useTranslation();
  const {
    data: settings,
    isLoading,
    updateSettings,
    isUpdating,
    isError,
  } = useLocalizationSettings();
  const [activeTab, setActiveTab] = useState("region");
  const [formData, setFormData] = useState({
    timezone: "UTC",
    date_format: "YYYY-MM-DD",
    currency: "USD",
    language: "English",
  });
  const [hasChanges, setHasChanges] = useState(false);
  const [time, setTime] = useState(new Date());

  const contentRef = useRef<HTMLDivElement>(null);
  const navRef = useRef<HTMLDivElement>(null);
  const contentTilt = useTilt(contentRef, 3);
  const navTilt = useTilt(navRef, 5);

  useEffect(() => {
    const id = setInterval(() => setTime(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    if (settings) {
      setFormData({
        timezone: settings.timezone ?? "UTC",
        date_format: settings.date_format ?? "YYYY-MM-DD",
        currency: settings.currency ?? "USD",
        language: settings.language ?? "English",
      });
      setHasChanges(false);
    }
  }, [settings]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    updateSettings(formData);

    const lang = LANGUAGES.find((l) => l.value === formData.language);
    if (lang) {
      i18n.changeLanguage(lang.code);
      document.dir = lang.dir;
    }
    setHasChanges(false);
  };

  const handleChange = (name: string, value: string) => {
    setFormData((prev) => ({ ...prev, [name]: value }));
    setHasChanges(true);
  };

  const handleReset = () => {
    if (settings) {
      setFormData({
        timezone: settings.timezone ?? "UTC",
        date_format: settings.date_format ?? "YYYY-MM-DD",
        currency: settings.currency ?? "USD",
        language: settings.language ?? "English",
      });
      setHasChanges(false);
    }
  };

  const currentTz = useMemo(
    () => TIMEZONES.find((tz) => tz.value === formData.timezone),
    [formData.timezone],
  );
  const currentLang = LANGUAGES.find((l) => l.value === formData.language);
  const currentCurrency = CURRENCIES.find((c) => c.value === formData.currency);
  const currentDateFmt = DATE_FORMATS.find(
    (d) => d.value === formData.date_format,
  );

  /* ═══ LOADING ═══ */
  if (isLoading) {
    return (
      <>
        <style>{baseStyles}</style>
        <div
          className="flex-1 flex flex-col items-center justify-center min-h-100"
          style={{ background: bgGradient }}
          role="status"
        >
          <div
            className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl sm:rounded-3xl flex items-center justify-center"
            style={{
              background: "linear-gradient(145deg,#f8fafc,#fff,#f1f5f9)",
              boxShadow:
                "0 20px 50px rgba(0,0,0,.06), 0 1px 3px rgba(0,0,0,.04), inset 0 2px 0 #fff, inset 0 -1px 0 rgba(0,0,0,.03)",
              border: "1px solid rgba(0,0,0,.04)",
            }}
          >
            <Loader2 className="w-7 h-7 sm:w-9 sm:h-9 text-indigo-500 animate-spin" />
          </div>
          <p className="mt-4 text-xs sm:text-sm font-semibold text-slate-400 tracking-wide">
            Loading Settings…
          </p>
        </div>
      </>
    );
  }

  /* ═══ RENDER ═══ */
  return (
    <>
      <style>{baseStyles}</style>

      <div
        className="flex-1 flex flex-col min-h-0 relative overflow-hidden"
        style={{ background: bgGradient }}
      >
        {/* BG texture */}
        <div
          className="fixed inset-0 pointer-events-none opacity-[0.3]"
          style={{
            backgroundImage:
              "radial-gradient(circle at 1px 1px, rgba(0,0,0,.015) 1px, transparent 0)",
            backgroundSize: "24px 24px",
          }}
        />
        <div
          className="fixed inset-0 pointer-events-none"
          style={{
            background:
              "radial-gradient(ellipse at 25% 15%, rgba(99,102,241,.025) 0%, transparent 55%), radial-gradient(ellipse at 75% 85%, rgba(139,92,246,.02) 0%, transparent 50%)",
          }}
        />

        <div className="flex-1 flex flex-col lg:flex-row px-3 sm:px-4 md:px-6 lg:px-8 gap-3 sm:gap-4 lg:gap-6 overflow-hidden min-h-0 relative z-10 py-4 sm:py-5 lg:py-6">
          {/* ═══════════════════════════════════════
              LEFT NAV — MATERIAL PILL
              ═══════════════════════════════════════ */}
          <div
            ref={navRef}
            onMouseMove={navTilt.onMove}
            onMouseLeave={navTilt.onLeave}
            style={{ ...navTilt.style, animation: "lsSlideIn .6s ease-out" }}
            className="shrink-0"
          >
            <div className="ls-nav-pill">
              {/* Top highlight */}
              <div
                className="absolute top-0 inset-x-[15%] h-px"
                style={{
                  background:
                    "linear-gradient(90deg, transparent, rgba(255,255,255,.2), transparent)",
                }}
              />
              {/* Inner texture */}
              <div
                className="absolute inset-0 rounded-[inherit] pointer-events-none opacity-[0.03]"
                style={{
                  backgroundImage:
                    "repeating-linear-gradient(180deg, transparent, transparent 2px, rgba(255,255,255,.08) 2px, rgba(255,255,255,.08) 3px)",
                }}
              />

              <div className="relative z-10 flex flex-row lg:flex-col items-center gap-1 sm:gap-1.5 lg:gap-2">
                {TABS.map((tab, i) => {
                  const isActive = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      onClick={() => setActiveTab(tab.id)}
                      className="ls-nav-btn group/nav"
                      style={{
                        animation: `lsSlideIn .5s ease-out ${i * 0.08}s both`,
                        background: isActive
                          ? "rgba(255,255,255,.15)"
                          : "transparent",
                        boxShadow: isActive
                          ? "inset 0 1px 0 rgba(255,255,255,.1), 0 2px 8px rgba(0,0,0,.15)"
                          : "none",
                      }}
                    >
                      {/* Active indicator */}
                      {isActive && (
                        <div
                          className="absolute start-0 lg:start-auto lg:top-0 w-0.75 lg:w-full h-full lg:h-0.75 rounded-full"
                          style={{
                            background: "#fff",
                            boxShadow: "0 0 8px rgba(255,255,255,.4)",
                            animation: "lsPop .3s ease-out",
                          }}
                        />
                      )}

                      <div
                        className="w-8 h-8 sm:w-9 sm:h-9 lg:w-10 lg:h-10 rounded-lg sm:rounded-xl flex items-center justify-center transition-all duration-300"
                        style={{
                          background: isActive
                            ? "rgba(255,255,255,.2)"
                            : "rgba(255,255,255,.06)",
                          boxShadow: isActive
                            ? "inset 0 1px 0 rgba(255,255,255,.15)"
                            : "none",
                        }}
                      >
                        <tab.icon
                          className="w-4 h-4 sm:w-[1.1rem] sm:h-[1.1rem] lg:w-5 lg:h-5 transition-all duration-300"
                          style={{
                            color: isActive ? "#fff" : "rgba(255,255,255,.45)",
                          }}
                        />
                      </div>
                      <span
                        className="hidden lg:block text-[0.6rem] font-bold uppercase tracking-[0.14em] transition-colors duration-300"
                        style={{
                          color: isActive ? "#fff" : "rgba(255,255,255,.4)",
                        }}
                      >
                        {tab.label}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Clock */}
              <div className="hidden lg:flex flex-col items-center mt-4 pt-4 border-t border-white/10">
                <Timer className="w-3.5 h-3.5 text-white/25 mb-1" />
                <span className="text-[0.55rem] font-mono text-white/35">
                  {time.toLocaleTimeString([], {
                    hour: "2-digit",
                    minute: "2-digit",
                    second: "2-digit",
                  })}
                </span>
              </div>
            </div>
          </div>

          {/* ═══════════════════════════════════════
              MAIN CONTENT
              ═══════════════════════════════════════ */}
          <div
            ref={contentRef}
            onMouseMove={contentTilt.onMove}
            onMouseLeave={contentTilt.onLeave}
            style={{
              ...contentTilt.style,
              animation: "lsSlideIn .7s ease-out .1s both",
            }}
            className="flex-1 min-h-0 min-w-0"
          >
            <div className="ls-content-card">
              {/* Top highlight */}
              <div
                className="absolute top-0 inset-x-[5%] h-px z-20"
                style={{
                  background:
                    "linear-gradient(90deg, transparent, rgba(255,255,255,.95), transparent)",
                }}
              />
              {/* Noise */}
              <div
                className="absolute inset-0 rounded-[inherit] pointer-events-none opacity-[0.012] z-1"
                style={{
                  backgroundImage: `url("data:image/svg+xml,%3Csvg viewBox='0 0 256 256' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.85' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E")`,
                }}
              />

              <div className="relative z-10 h-full flex flex-col">
                {/* ── HEADER ── */}
                <div
                  className="shrink-0 pb-5 sm:pb-6 mb-5 sm:mb-6"
                  style={{
                    borderBottom: "1px solid #f1f5f9",
                  }}
                >
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="ls-header-icon">
                        {(() => {
                          const tab = TABS.find((t) => t.id === activeTab)!;
                          return (
                            <div
                              className="w-full h-full rounded-[inherit] flex items-center justify-center"
                              style={{
                                background: tab.bg,
                                boxShadow: `0 4px 14px ${tab.color}30, inset 0 1px 0 rgba(255,255,255,.15), inset 0 -1px 0 rgba(0,0,0,.1)`,
                              }}
                            >
                              <tab.icon className="w-5 h-5 sm:w-[1.35rem] sm:h-[1.35rem] text-white" />
                            </div>
                          );
                        })()}
                        <div
                          className="absolute inset-0 rounded-[inherit] pointer-events-none"
                          style={{
                            background:
                              "linear-gradient(145deg, rgba(255,255,255,.25) 0%, transparent 50%, rgba(0,0,0,.05) 100%)",
                          }}
                        />
                      </div>
                      <div>
                        <h1 className="text-lg sm:text-xl lg:text-2xl font-black text-slate-800 tracking-tight">
                          {activeTab === "region" &&
                            (t("settings.localization_title") ||
                              "Regional Settings")}
                          {activeTab === "language" && "Language & Display"}
                          {activeTab === "timezone" && "Timezone Configuration"}
                        </h1>
                        <p className="text-[0.65rem] sm:text-xs text-slate-400 mt-0.5">
                          {activeTab === "region" &&
                            (t("settings.configure_regional") ||
                              "Configure regional preferences")}
                          {activeTab === "language" &&
                            "Choose your display language and text direction"}
                          {activeTab === "timezone" &&
                            "Set your local timezone for accurate scheduling"}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      {hasChanges && (
                        <div
                          className="ls-badge-amber"
                          style={{ animation: "lsSlideIn .3s ease-out" }}
                        >
                          <AlertTriangle className="w-3 h-3 text-amber-500" />
                          Unsaved
                        </div>
                      )}
                      <div className="ls-pill hidden sm:flex">
                        <CheckCircle2 className="w-3 h-3 text-emerald-500" />
                        <span className="text-[0.6rem] font-semibold text-emerald-600">
                          Active
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* ── CONTENT ── */}
                <form
                  onSubmit={handleSubmit}
                  className="flex-1 overflow-y-auto ls-scroll space-y-5 sm:space-y-6"
                >
                  {/* ═══ REGION TAB ═══ */}
                  {activeTab === "region" && (
                    <div
                      className="space-y-5 sm:space-y-6"
                      style={{ animation: "lsSlideIn .4s ease-out" }}
                    >
                      {/* Currency */}
                      <div
                        style={{
                          animation: "lsSlideIn .4s ease-out .05s both",
                        }}
                      >
                        <div className="flex items-center gap-2 mb-3">
                          <div className="ls-section-icon-emerald">
                            <DollarSign className="w-3.5 h-3.5 text-emerald-500" />
                          </div>
                          <span className="ls-section-label">Currency</span>
                          <div className="flex-1 h-px bg-linear-to-r from-slate-100 to-transparent" />
                        </div>

                        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 sm:gap-2.5">
                          {CURRENCIES.map((cur) => {
                            const selected = formData.currency === cur.value;
                            return (
                              <button
                                key={cur.value}
                                type="button"
                                onClick={() =>
                                  handleChange("currency", cur.value)
                                }
                                className="ls-option-card"
                                style={{
                                  background: selected
                                    ? `linear-gradient(145deg, ${cur.color}12, ${cur.color}08, ${cur.color}12)`
                                    : "linear-gradient(145deg, #f8fafc, #fff, #f8fafc)",
                                  borderColor: selected
                                    ? `${cur.color}40`
                                    : "#e2e8f0",
                                  boxShadow: selected
                                    ? `0 6px 18px ${cur.color}12, 0 1px 3px rgba(0,0,0,.03), inset 0 2px 0 rgba(255,255,255,.6)`
                                    : "0 1px 3px rgba(0,0,0,.03), inset 0 1px 0 rgba(255,255,255,.7)",
                                  transform: selected
                                    ? "translateY(-3px) scale(1.03)"
                                    : "translateY(0) scale(1)",
                                }}
                              >
                                <div className="absolute inset-0 rounded-[inherit] pointer-events-none ls-shine" />
                                <div className="relative z-10 flex flex-col items-center gap-1">
                                  <span className="text-lg sm:text-xl">
                                    {cur.flag}
                                  </span>
                                  <span
                                    className="text-base sm:text-lg font-black transition-colors"
                                    style={{
                                      color: selected ? cur.color : "#64748b",
                                    }}
                                  >
                                    {cur.symbol}
                                  </span>
                                  <span
                                    className="text-[0.55rem] font-bold transition-colors"
                                    style={{
                                      color: selected ? cur.color : "#94a3b8",
                                    }}
                                  >
                                    {cur.value}
                                  </span>
                                </div>
                                {selected && (
                                  <div
                                    className="absolute top-1 end-1 w-4 h-4 rounded-full flex items-center justify-center"
                                    style={{
                                      background: cur.color,
                                      boxShadow: `0 2px 6px ${cur.color}40`,
                                      animation: "lsPop .3s ease-out",
                                    }}
                                  >
                                    <CheckCircle2 className="w-2.5 h-2.5 text-white" />
                                  </div>
                                )}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {/* Date Format */}
                      <div
                        style={{
                          animation: "lsSlideIn .4s ease-out .12s both",
                        }}
                      >
                        <div className="flex items-center gap-2 mb-3">
                          <div className="ls-section-icon-amber">
                            <Hash className="w-3.5 h-3.5 text-amber-500" />
                          </div>
                          <span className="ls-section-label">Date Format</span>
                          <div className="flex-1 h-px bg-linear-to-r from-slate-100 to-transparent" />
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 sm:gap-3">
                          {DATE_FORMATS.map((fmt) => {
                            const selected = formData.date_format === fmt.value;
                            return (
                              <button
                                key={fmt.value}
                                type="button"
                                onClick={() =>
                                  handleChange("date_format", fmt.value)
                                }
                                className="ls-option-card-wide"
                                style={{
                                  background: selected
                                    ? "linear-gradient(145deg, #fffbeb, #fef3c7, #fffbeb)"
                                    : "linear-gradient(145deg, #f8fafc, #fff, #f8fafc)",
                                  borderColor: selected ? "#fde68a" : "#e2e8f0",
                                  boxShadow: selected
                                    ? "0 6px 18px rgba(245,158,11,.08), 0 1px 3px rgba(0,0,0,.03), inset 0 2px 0 rgba(255,255,255,.6)"
                                    : "0 1px 3px rgba(0,0,0,.03), inset 0 1px 0 rgba(255,255,255,.7)",
                                  transform: selected
                                    ? "translateY(-2px) scale(1.01)"
                                    : "translateY(0) scale(1)",
                                }}
                              >
                                <div className="absolute inset-0 rounded-[inherit] pointer-events-none ls-shine" />
                                <div className="relative z-10 flex items-center gap-3">
                                  <div
                                    className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl flex items-center justify-center shrink-0 transition-all duration-300"
                                    style={{
                                      background: selected
                                        ? "linear-gradient(135deg, #f59e0b, #d97706)"
                                        : "#e2e8f0",
                                      boxShadow: selected
                                        ? "0 3px 10px rgba(245,158,11,.2), inset 0 1px 0 rgba(255,255,255,.2)"
                                        : "inset 0 1px 0 rgba(255,255,255,.5)",
                                    }}
                                  >
                                    <Calendar
                                      className="w-4 h-4 transition-colors"
                                      style={{
                                        color: selected ? "#fff" : "#94a3b8",
                                      }}
                                    />
                                  </div>
                                  <div className="text-start">
                                    <div
                                      className="text-[0.72rem] sm:text-[0.78rem] font-bold font-mono transition-colors"
                                      style={{
                                        color: selected ? "#92400e" : "#475569",
                                      }}
                                    >
                                      {fmt.label}
                                    </div>
                                    <div className="text-[0.55rem] sm:text-[0.58rem] text-slate-400 mt-0.5">
                                      {fmt.desc} —{" "}
                                      <span className="font-mono">
                                        {fmt.example}
                                      </span>
                                    </div>
                                  </div>
                                </div>
                                {selected && (
                                  <div
                                    className="absolute top-1.5 end-1.5 w-4 h-4 rounded-full flex items-center justify-center"
                                    style={{
                                      background:
                                        "linear-gradient(135deg, #f59e0b, #d97706)",
                                      boxShadow:
                                        "0 2px 6px rgba(245,158,11,.3)",
                                      animation: "lsPop .3s ease-out",
                                    }}
                                  >
                                    <CheckCircle2 className="w-2.5 h-2.5 text-white" />
                                  </div>
                                )}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {/* Preview */}
                      <div
                        className="ls-preview-card"
                        style={{ animation: "lsSlideIn .4s ease-out .2s both" }}
                      >
                        <div className="ls-preview-icon-indigo">
                          <Eye className="w-4 h-4 text-indigo-500" />
                        </div>
                        <div>
                          <p className="text-[0.58rem] font-semibold text-slate-400 uppercase tracking-widest">
                            Current Configuration
                          </p>
                          <p className="text-[0.75rem] sm:text-[0.82rem] font-bold text-slate-700 mt-1">
                            {currentCurrency?.flag} {currentCurrency?.symbol}{" "}
                            {currentCurrency?.name}
                            <span className="text-slate-300 mx-1.5">•</span>
                            <span className="font-mono">
                              {currentDateFmt?.example}
                            </span>
                          </p>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* ═══ LANGUAGE TAB ═══ */}
                  {activeTab === "language" && (
                    <div
                      className="space-y-5 sm:space-y-6"
                      style={{ animation: "lsSlideIn .4s ease-out" }}
                    >
                      <div className="flex items-center gap-2 mb-1">
                        <div className="ls-section-icon-violet">
                          <Type className="w-3.5 h-3.5 text-violet-500" />
                        </div>
                        <span className="ls-section-label">
                          Display Language
                        </span>
                        <div className="flex-1 h-px bg-linear-to-r from-slate-100 to-transparent" />
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 sm:gap-3">
                        {LANGUAGES.map((lang, i) => {
                          const selected = formData.language === lang.value;
                          return (
                            <button
                              key={lang.value}
                              type="button"
                              onClick={() =>
                                handleChange("language", lang.value)
                              }
                              className="ls-option-card-wide"
                              style={{
                                animation: `lsSlideIn .4s ease-out ${0.05 * i}s both`,
                                background: selected
                                  ? "linear-gradient(145deg, #f3e8ff, #ede9fe, #f3e8ff)"
                                  : "linear-gradient(145deg, #f8fafc, #fff, #f8fafc)",
                                borderColor: selected ? "#d8b4fe" : "#e2e8f0",
                                boxShadow: selected
                                  ? "0 6px 18px rgba(139,92,246,.08), 0 1px 3px rgba(0,0,0,.03), inset 0 2px 0 rgba(255,255,255,.6)"
                                  : "0 1px 3px rgba(0,0,0,.03), inset 0 1px 0 rgba(255,255,255,.7)",
                                transform: selected
                                  ? "translateY(-2px) scale(1.01)"
                                  : "translateY(0) scale(1)",
                              }}
                            >
                              <div className="absolute inset-0 rounded-[inherit] pointer-events-none ls-shine" />
                              <div className="relative z-10 flex items-center gap-3">
                                <span className="text-2xl sm:text-3xl">
                                  {lang.flag}
                                </span>
                                <div className="text-start flex-1">
                                  <div
                                    className="text-[0.78rem] sm:text-[0.85rem] font-bold transition-colors"
                                    style={{
                                      color: selected ? "#6d28d9" : "#475569",
                                    }}
                                  >
                                    {lang.value}
                                  </div>
                                  <div className="text-[0.6rem] sm:text-[0.65rem] text-slate-400 mt-0.5">
                                    {lang.native}
                                    {lang.dir === "rtl" && (
                                      <span className="ms-1.5 ls-badge-tiny-blue">
                                        RTL
                                      </span>
                                    )}
                                  </div>
                                </div>
                              </div>
                              {selected && (
                                <div
                                  className="absolute top-1.5 end-1.5 w-4 h-4 sm:w-5 sm:h-5 rounded-full flex items-center justify-center"
                                  style={{
                                    background:
                                      "linear-gradient(135deg, #8b5cf6, #7c3aed)",
                                    boxShadow: "0 2px 6px rgba(139,92,246,.3)",
                                    animation: "lsPop .3s ease-out",
                                  }}
                                >
                                  <CheckCircle2 className="w-3 h-3 text-white" />
                                </div>
                              )}
                            </button>
                          );
                        })}
                      </div>

                      {/* Language tip */}
                      <div
                        className="ls-tip-card"
                        style={{ animation: "lsSlideIn .4s ease-out .3s both" }}
                      >
                        <div className="ls-tip-icon-violet">
                          <Flag className="w-3.5 h-3.5 text-violet-500" />
                        </div>
                        <div>
                          <p className="text-[0.65rem] sm:text-[0.7rem] font-semibold text-slate-500 flex items-center gap-1">
                            <Settings2 className="w-3 h-3 text-violet-400" />
                            About text direction
                          </p>
                          <p className="text-[0.55rem] sm:text-[0.6rem] text-slate-400 mt-0.5 leading-relaxed">
                            Choosing Arabic will automatically switch the
                            interface to right-to-left (RTL).
                            {currentLang && (
                              <span className="inline-flex items-center gap-0.5 ms-1">
                                <Radio className="w-2.5 h-2.5 text-violet-300" />
                                <span className="font-semibold">
                                  {currentLang.native}
                                </span>{" "}
                                ({currentLang.dir.toUpperCase()})
                              </span>
                            )}
                          </p>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* ═══ TIMEZONE TAB ═══ */}
                  {activeTab === "timezone" && (
                    <div
                      className="space-y-5 sm:space-y-6"
                      style={{ animation: "lsSlideIn .4s ease-out" }}
                    >
                      <div className="flex items-center gap-2 mb-1">
                        <div className="ls-section-icon-sky">
                          <MapPin className="w-3.5 h-3.5 text-sky-500" />
                        </div>
                        <span className="ls-section-label">
                          Select Timezone
                        </span>
                        <div className="flex-1 h-px bg-linear-to-r from-slate-100 to-transparent" />
                      </div>

                      <div className="space-y-2">
                        {(() => {
                          const groups: Record<string, typeof TIMEZONES> = {};
                          TIMEZONES.forEach((tz) => {
                            if (!groups[tz.region]) groups[tz.region] = [];
                            groups[tz.region].push(tz);
                          });
                          return Object.entries(groups).map(
                            ([region, zones], gi) => (
                              <div
                                key={region}
                                style={{
                                  animation: `lsSlideIn .4s ease-out ${gi * 0.06}s both`,
                                }}
                              >
                                <p className="text-[0.55rem] font-bold text-slate-300 uppercase tracking-[0.15em] mb-1.5 ms-0.5 flex items-center gap-1">
                                  <ChevronRight className="w-3 h-3" />
                                  {region}
                                </p>
                                <div className="space-y-1.5">
                                  {zones.map((tz) => {
                                    const selected =
                                      formData.timezone === tz.value;
                                    if (isError) return <ErrorState />;

                                    return (
                                      <button
                                        key={tz.value}
                                        type="button"
                                        onClick={() =>
                                          handleChange("timezone", tz.value)
                                        }
                                        className="ls-tz-card"
                                        style={{
                                          background: selected
                                            ? "linear-gradient(145deg, #e0f2fe, #bae6fd, #e0f2fe)"
                                            : "linear-gradient(145deg, #f8fafc, #fff, #f8fafc)",
                                          borderColor: selected
                                            ? "#7dd3fc"
                                            : "#e2e8f0",
                                          boxShadow: selected
                                            ? "0 4px 14px rgba(14,165,233,.06), 0 1px 3px rgba(0,0,0,.03), inset 0 2px 0 rgba(255,255,255,.55)"
                                            : "0 1px 2px rgba(0,0,0,.02), inset 0 1px 0 rgba(255,255,255,.7)",
                                          transform: selected
                                            ? "translateX(4px)"
                                            : "translateX(0)",
                                        }}
                                      >
                                        <div className="absolute inset-0 rounded-[inherit] pointer-events-none ls-shine" />
                                        <div className="relative z-10 flex items-center gap-3 w-full">
                                          <span className="text-base sm:text-lg shrink-0">
                                            {tz.flag}
                                          </span>
                                          <div className="flex-1 text-start min-w-0">
                                            <span
                                              className="text-[0.72rem] sm:text-[0.78rem] font-bold transition-colors truncate block"
                                              style={{
                                                color: selected
                                                  ? "#0369a1"
                                                  : "#475569",
                                              }}
                                            >
                                              {tz.label}
                                            </span>
                                          </div>
                                          <span
                                            className="text-[0.6rem] font-mono font-bold shrink-0 transition-colors"
                                            style={{
                                              color: selected
                                                ? "#0284c7"
                                                : "#94a3b8",
                                            }}
                                          >
                                            {tz.offset}
                                          </span>
                                          {selected && (
                                            <div
                                              className="w-5 h-5 rounded-full flex items-center justify-center shrink-0"
                                              style={{
                                                background:
                                                  "linear-gradient(135deg, #0ea5e9, #0284c7)",
                                                boxShadow:
                                                  "0 2px 6px rgba(14,165,233,.3)",
                                                animation: "lsPop .3s ease-out",
                                              }}
                                            >
                                              <CheckCircle2 className="w-3 h-3 text-white" />
                                            </div>
                                          )}
                                        </div>
                                      </button>
                                    );
                                  })}
                                </div>
                              </div>
                            ),
                          );
                        })()}
                      </div>

                      {/* Current tz preview */}
                      {currentTz && (
                        <div
                          className="ls-preview-card"
                          style={{
                            animation: "lsSlideIn .4s ease-out .25s both",
                          }}
                        >
                          <div className="ls-preview-icon-sky">
                            <Clock className="w-4 h-4 text-sky-500" />
                          </div>
                          <div>
                            <p className="text-[0.58rem] font-semibold text-slate-400 uppercase tracking-widest">
                              Current Time (
                              {currentTz.label.split("—")[0].trim()})
                            </p>
                            <p className="text-[0.82rem] sm:text-[0.92rem] font-black text-slate-700 font-mono mt-0.5">
                              {time.toLocaleTimeString([], {
                                hour: "2-digit",
                                minute: "2-digit",
                                second: "2-digit",
                                timeZone:
                                  currentTz.value === "UTC"
                                    ? "UTC"
                                    : currentTz.value,
                              })}
                              <span className="text-[0.6rem] font-semibold text-slate-400 ms-2 font-sans">
                                UTC{currentTz.offset}
                              </span>
                            </p>
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {/* ═══ ACTIONS ═══ */}
                  <div
                    className="pt-4 sm:pt-5 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3"
                    style={{
                      borderTop: "1px solid #f1f5f9",
                      animation: "lsSlideIn .5s ease-out .3s both",
                    }}
                  >
                    <div className="flex items-center gap-2">
                      {hasChanges && (
                        <button
                          type="button"
                          onClick={handleReset}
                          className="ls-btn-ghost"
                          style={{ animation: "lsSlideIn .25s ease-out" }}
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>Reset</span>
                        </button>
                      )}
                    </div>

                    <button
                      type="submit"
                      disabled={isUpdating || !hasChanges}
                      className="ls-btn-primary group/save"
                    >
                      <div
                        className="absolute inset-x-0 top-0 h-[45%] rounded-t-[inherit] pointer-events-none"
                        style={{
                          background:
                            "linear-gradient(to bottom, rgba(255,255,255,.18), transparent)",
                        }}
                      />
                      <div className="relative z-10 flex items-center justify-center gap-2">
                        {isUpdating ? (
                          <>
                            <Loader2 className="w-4 h-4 sm:w-[1.1rem] sm:h-[1.1rem] animate-spin" />
                            <span>Saving…</span>
                          </>
                        ) : (
                          <>
                            <Save className="w-4 h-4 sm:w-[1.1rem] sm:h-[1.1rem] transition-transform group-hover/save:-rotate-6" />
                            <span>
                              {t("settings.save_settings") || "Save Settings"}
                            </span>
                            <ArrowRight className="w-3.5 h-3.5 opacity-50" />
                          </>
                        )}
                      </div>
                    </button>
                  </div>
                </form>
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}

/* ═══════════ CONSTANTS ═══════════ */
const bgGradient =
  "linear-gradient(165deg, #f8fafc 0%, #f1f5f9 20%, #eef2ff 45%, #faf5ff 70%, #f8fafc 100%)";

/* ═══════════ STYLES ═══════════ */
const baseStyles = `
  @keyframes lsSlideIn {
    from { opacity: 0; transform: translateY(16px) scale(.98); }
    to   { opacity: 1; transform: translateY(0) scale(1); }
  }
  @keyframes lsPop {
    0%   { transform: scale(0); }
    60%  { transform: scale(1.25); }
    100% { transform: scale(1); }
  }

  .ls-scroll::-webkit-scrollbar { width: 5px; }
  .ls-scroll::-webkit-scrollbar-track { background: transparent; }
  .ls-scroll::-webkit-scrollbar-thumb { background: #e2e8f0; border-radius: 9px; }
  .ls-scroll::-webkit-scrollbar-thumb:hover { background: #cbd5e1; }

  /* ── NAV PILL ── */
  .ls-nav-pill {
    display: flex;
    flex-direction: row;
    padding: .6rem .5rem;
    border-radius: 1rem;
    background: linear-gradient(145deg, #6366f1, #4f46e5, #4338ca);
    border: 1px solid rgba(255,255,255,.08);
    box-shadow:
      0 20px 50px rgba(79,70,229,.18),
      0 6px 16px rgba(0,0,0,.08),
      inset 0 1px 0 rgba(255,255,255,.12),
      inset 0 -2px 4px rgba(0,0,0,.12);
    overflow: hidden;
    position: relative;
  }
  @media (min-width: 1024px) {
    .ls-nav-pill {
      flex-direction: column;
      padding: 1rem .65rem;
      border-radius: 1.4rem;
    }
  }

  .ls-nav-btn {
    position: relative;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: .25rem;
    padding: .45rem .5rem;
    border-radius: .65rem;
    cursor: pointer;
    transition: all .3s ease;
    border: none;
    background: transparent;
  }
  @media (min-width: 1024px) {
    .ls-nav-btn {
      padding: .55rem .65rem;
      border-radius: .85rem;
      gap: .35rem;
    }
  }

  /* ── CONTENT CARD ── */
  .ls-content-card {
    position: relative;
    height: 100%;
    border-radius: 1.3rem;
    padding: 1.25rem;
    background: linear-gradient(160deg, #ffffff 0%, #fefefe 25%, #faf8ff 50%, #f8fafc 100%);
    border: 1px solid rgba(0,0,0,.05);
    box-shadow:
      0 30px 80px rgba(99,102,241,.03),
      0 12px 30px rgba(0,0,0,.04),
      0 1px 3px rgba(0,0,0,.03),
      inset 0 2px 0 rgba(255,255,255,.9),
      inset 0 -2px 4px rgba(0,0,0,.01);
    overflow: hidden;
    display: flex;
    flex-direction: column;
  }
  @media (min-width: 640px) {
    .ls-content-card { padding: 1.5rem; border-radius: 1.5rem; }
  }
  @media (min-width: 1024px) {
    .ls-content-card { padding: 1.75rem 2rem; border-radius: 1.7rem; }
  }

  /* ── HEADER ICON ── */
  .ls-header-icon {
    position: relative;
    width: 2.5rem; height: 2.5rem;
    border-radius: .9rem;
    overflow: hidden; shrink: 0;
  }
  @media (min-width: 640px) {
    .ls-header-icon { width: 2.75rem; height: 2.75rem; border-radius: 1rem; }
  }

  /* ── SHINE ── */
  .ls-shine {
    background: linear-gradient(145deg, rgba(255,255,255,.5) 0%, transparent 40%, rgba(0,0,0,.01) 100%);
  }

  /* ── SECTION ICONS ── */
  .ls-section-icon-emerald {
    width: 1.5rem; height: 1.5rem; border-radius: .45rem; shrink: 0;
    display: flex; align-items: center; justify-content: center;
    background: linear-gradient(135deg, #ecfdf5, #d1fae5); border: 1px solid #a7f3d0;
    box-shadow: inset 0 1px 0 rgba(255,255,255,.5);
  }
  .ls-section-icon-amber {
    width: 1.5rem; height: 1.5rem; border-radius: .45rem; shrink: 0;
    display: flex; align-items: center; justify-content: center;
    background: linear-gradient(135deg, #fffbeb, #fef3c7); border: 1px solid #fde68a;
    box-shadow: inset 0 1px 0 rgba(255,255,255,.5);
  }
  .ls-section-icon-violet {
    width: 1.5rem; height: 1.5rem; border-radius: .45rem; shrink: 0;
    display: flex; align-items: center; justify-content: center;
    background: linear-gradient(135deg, #f3e8ff, #ede9fe); border: 1px solid #d8b4fe;
    box-shadow: inset 0 1px 0 rgba(255,255,255,.6);
  }
  .ls-section-icon-sky {
    width: 1.5rem; height: 1.5rem; border-radius: .45rem; shrink: 0;
    display: flex; align-items: center; justify-content: center;
    background: linear-gradient(135deg, #e0f2fe, #bae6fd); border: 1px solid #7dd3fc;
    box-shadow: inset 0 1px 0 rgba(255,255,255,.5);
  }

  .ls-section-label {
    font-size: .62rem; font-weight: 700; color: #64748b;
    text-transform: uppercase; letter-spacing: .15em;
  }
  @media (min-width: 640px) { .ls-section-label { font-size: .68rem; } }

  /* ── OPTION CARDS ── */
  .ls-option-card {
    position: relative; padding: .7rem; border-radius: .85rem; border: 1.5px solid;
    cursor: pointer; overflow: hidden; text-align: center;
    transition: all .35s cubic-bezier(.4,0,.2,1);
  }
  @media (min-width: 640px) { .ls-option-card { padding: .85rem; border-radius: 1rem; } }
  .ls-option-card:hover { transform: translateY(-2px) scale(1.02) !important; }

  .ls-option-card-wide {
    position: relative; padding: .75rem; border-radius: .85rem; border: 1.5px solid;
    cursor: pointer; overflow: hidden; text-align: left;
    transition: all .35s cubic-bezier(.4,0,.2,1);
  }
  @media (min-width: 640px) { .ls-option-card-wide { padding: .9rem 1rem; border-radius: 1rem; } }
  .ls-option-card-wide:hover { transform: translateY(-2px) scale(1.01) !important; }

  .ls-tz-card {
    position: relative; display: block; width: 100%;
    padding: .65rem .75rem; border-radius: .75rem; border: 1.5px solid;
    cursor: pointer; overflow: hidden; text-align: left;
    transition: all .3s cubic-bezier(.4,0,.2,1);
  }
  @media (min-width: 640px) { .ls-tz-card { padding: .75rem 1rem; border-radius: .85rem; } }
  .ls-tz-card:hover { transform: translateX(4px) !important; }

  /* ── PILLS & BADGES ── */
  .ls-pill {
    display: inline-flex; align-items: center; gap: .35rem;
    padding: .3rem .6rem; border-radius: .55rem;
    background: linear-gradient(145deg, #fff, #f8fafc);
    border: 1px solid #e2e8f0;
    box-shadow: 0 1px 2px rgba(0,0,0,.02), inset 0 1px 0 #fff;
  }

  .ls-badge-amber {
    display: inline-flex; align-items: center; gap: .35rem;
    padding: .25rem .55rem; border-radius: .5rem;
    font-size: .55rem; font-weight: 700; text-transform: uppercase; letter-spacing: .1em;
    color: #d97706;
    background: linear-gradient(135deg, #fef3c7, #fffbeb);
    border: 1px solid #fde68a;
    box-shadow: 0 1px 3px rgba(245,158,11,.06);
  }

  .ls-badge-tiny-blue {
    display: inline-flex; padding: .1rem .35rem; border-radius: .3rem;
    font-size: .45rem; font-weight: 800; text-transform: uppercase; letter-spacing: .08em;
    color: #0284c7; background: #e0f2fe; border: 1px solid #bae6fd;
    vertical-align: middle;
  }

  /* ── TIP CARD ── */
  .ls-tip-card {
    display: flex; align-items: flex-start; gap: .75rem;
    padding: .85rem 1rem; border-radius: .85rem;
    background: linear-gradient(145deg, #f5f3ff, #ede9fe, #f5f3ff);
    border: 1px solid #ddd6fe;
    box-shadow: 0 2px 8px rgba(139,92,246,.03), inset 0 1px 0 rgba(255,255,255,.5);
  }
  @media (min-width: 640px) { .ls-tip-card { padding: 1rem 1.15rem; border-radius: 1rem; } }
  .ls-tip-icon-violet {
    width: 1.75rem; height: 1.75rem; border-radius: .5rem; shrink: 0;
    display: flex; align-items: center; justify-content: center;
    background: linear-gradient(135deg, #ede9fe, #ddd6fe); border: 1px solid #c4b5fd;
    box-shadow: inset 0 1px 0 rgba(255,255,255,.5);
  }

  /* ── PREVIEW CARDS ── */
  .ls-preview-card {
    display: flex; align-items: center; gap: .75rem;
    padding: .85rem 1rem; border-radius: .85rem;
    background: linear-gradient(145deg, #eef2ff, #e0e7ff, #eef2ff);
    border: 1px solid #c7d2fe;
    box-shadow: 0 2px 8px rgba(99,102,241,.04), inset 0 1px 0 rgba(255,255,255,.5);
  }
  @media (min-width: 640px) { .ls-preview-card { padding: 1rem 1.15rem; border-radius: 1rem; } }
  .ls-preview-icon-indigo {
    width: 2rem; height: 2rem; border-radius: .6rem; shrink: 0;
    display: flex; align-items: center; justify-content: center;
    background: linear-gradient(135deg, #e0e7ff, #c7d2fe); border: 1px solid #a5b4fc;
    box-shadow: inset 0 1px 0 rgba(255,255,255,.5);
  }
  .ls-preview-icon-sky {
    width: 2rem; height: 2rem; border-radius: .6rem; shrink: 0;
    display: flex; align-items: center; justify-content: center;
    background: linear-gradient(135deg, #e0f2fe, #bae6fd); border: 1px solid #7dd3fc;
    box-shadow: inset 0 1px 0 rgba(255,255,255,.5);
  }

  /* ── BUTTONS ── */
  .ls-btn-primary {
    position: relative;
    width: 100%;
    padding: .75rem 1.5rem;
    border-radius: 1rem;
    font-size: .8rem;
    font-weight: 800;
    color: #fff;
    background: linear-gradient(145deg, #6366f1, #4f46e5, #4338ca);
    border: none;
    cursor: pointer;
    overflow: hidden;
    transition: all .35s cubic-bezier(.4,0,.2,1);
    box-shadow:
      0 8px 24px rgba(79,70,229,.22),
      0 2px 6px rgba(0,0,0,.08),
      inset 0 1px 0 rgba(255,255,255,.15),
      inset 0 -2px 0 rgba(0,0,0,.12);
  }
  @media (min-width: 640px) {
    .ls-btn-primary {
      width: auto;
      padding: .8rem 2rem;
      font-size: .85rem;
      border-radius: 1.1rem;
    }
  }
  .ls-btn-primary:hover:not(:disabled) {
    transform: translateY(-2px) scale(1.02);
    box-shadow:
      0 14px 35px rgba(79,70,229,.28),
      0 4px 10px rgba(0,0,0,.08),
      inset 0 1px 0 rgba(255,255,255,.2),
      inset 0 -2px 0 rgba(0,0,0,.15);
  }
  .ls-btn-primary:active:not(:disabled) {
    transform: translateY(1px) scale(.98);
    box-shadow:
      0 4px 12px rgba(79,70,229,.18),
      0 1px 3px rgba(0,0,0,.06),
      inset 0 2px 4px rgba(0,0,0,.12);
  }
  .ls-btn-primary:disabled { opacity: .35; cursor: not-allowed; }

  .ls-btn-ghost {
    display: flex; align-items: center; gap: .35rem;
    padding: .5rem .75rem; border-radius: .7rem;
    font-size: .72rem; font-weight: 600; color: #94a3b8;
    background: transparent; border: 1px solid transparent;
    cursor: pointer; transition: all .25s ease;
  }
  .ls-btn-ghost:hover {
    color: #64748b; background: #f1f5f9; border-color: #e2e8f0;
  }
`;

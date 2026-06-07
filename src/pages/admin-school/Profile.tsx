import { zodResolver } from "@hookform/resolvers/zod";
import {
  Activity,
  AlertTriangle,
  Award,
  Camera,
  CheckCircle2,
  ChevronRight,
  Clock,
  Database,
  Eye,
  Globe,
  Layers,
  Loader2,
  Lock,
  Mail,
  Radio,
  Save,
  Settings,
  Shield,
  Sparkles,
  Star,
  User,
  Zap,
} from "lucide-react";
import React, {
  useCallback,
  useMemo,
  useRef,
  useState,
} from "react";
import { useForm } from "react-hook-form";
import toast from "react-hot-toast";
import { useNavigate } from "react-router-dom";
import * as z from "zod";
import ErrorState from "../../components/ErrorState";
import {
  getAdminSettingsApiErrorMessage,
  useProfile,
  useProfileStats,
  useUpdateProfile,
  useUploadProfileAvatar,
} from "../../hooks/admin-school/useSettings";

const profileSchema = z.object({
  name: z.string().min(2, "Name must be at least 2 characters"),
  email: z.string().email("Invalid email address"),
});
type ProfileFormData = z.infer<typeof profileSchema>;

const formatProfileDate = (value: string | null | undefined) => {
  if (!value) return "Not recorded";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Not recorded";
  return date.toLocaleDateString([], {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
};

const formatProfileYear = (value: string | null | undefined) => {
  if (!value) return "Unknown";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Unknown";
  return String(date.getFullYear());
};

const formatStatValue = (
  value: number | undefined,
  state: { isLoading: boolean; isError: boolean },
) => {
  if (state.isLoading) return "...";
  if (state.isError || value === undefined) return "N/A";
  return value.toLocaleString();
};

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
      : "transform .7s cubic-bezier(.3,0,.2,1)",
    transformStyle: "preserve-3d" as const,
  };
  return { style, onMove, onLeave, pos };
}

export default function ProfilePage() {
  const navigate = useNavigate();
  const cardRef = useRef<HTMLDivElement>(null);
  const avatarRef = useRef<HTMLDivElement>(null);
  const statsRef = useRef<HTMLDivElement>(null);
  const cardTilt = useTilt(cardRef, 3);
  const avatarTilt = useTilt(avatarRef, 5);
  const statsTilt = useTilt(statsRef, 4);
  const avatarInputRef = useRef<HTMLInputElement>(null);
  const [focusedField, setFocusedField] = useState<string | null>(null);
  const [hoverStat, setHoverStat] = useState<number | null>(null);

  const {
    data: user,
    isLoading,
    isError,
    refetch,
  } = useProfile();
  const {
    data: profileStats,
    isLoading: statsLoading,
    isError: statsError,
  } = useProfileStats();
  const updateProfile = useUpdateProfile();
  const uploadProfileAvatar = useUploadProfileAvatar();

  const handleAvatarUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    uploadProfileAvatar.mutate(file, {
      onSuccess: () => {
        toast.success("Avatar updated");
      },
      onError: (error) => {
        toast.error(
          getAdminSettingsApiErrorMessage(error, "Failed to upload avatar"),
        );
      },
      onSettled: () => {
        if (avatarInputRef.current) avatarInputRef.current.value = "";
      },
    });
  };

  const {
    register,
    handleSubmit,
    formState: { errors, isDirty },
  } = useForm<ProfileFormData>({
    resolver: zodResolver(profileSchema),
    values: user ? { name: user.name, email: user.email } : undefined,
  });

  const stats = useMemo(
    () => [
      {
        icon: Activity,
        label: "Sessions",
        value: formatStatValue(profileStats?.sessions, {
          isLoading: statsLoading,
          isError: statsError,
        }),
        material: "linear-gradient(145deg,#dbeafe,#eff6ff,#bfdbfe)",
        accent: "#3b82f6",
        shadow: "rgba(59,130,246,.12)",
        iconBg: "linear-gradient(135deg,#3b82f6,#2563eb)",
        border: "#bfdbfe",
      },
      {
        icon: Zap,
        label: "Completion",
        value: statsLoading
          ? "..."
          : statsError || profileStats?.completion_rate === undefined
            ? "N/A"
            : `${profileStats.completion_rate}%`,
        material: "linear-gradient(145deg,#d1fae5,#ecfdf5,#a7f3d0)",
        accent: "#10b981",
        shadow: "rgba(16,185,129,.12)",
        iconBg: "linear-gradient(135deg,#10b981,#059669)",
        border: "#a7f3d0",
      },
      {
        icon: Database,
        label: "Documents",
        value: formatStatValue(profileStats?.documents, {
          isLoading: statsLoading,
          isError: statsError,
        }),
        material: "linear-gradient(145deg,#ede9fe,#f5f3ff,#ddd6fe)",
        accent: "#8b5cf6",
        shadow: "rgba(139,92,246,.12)",
        iconBg: "linear-gradient(135deg,#8b5cf6,#7c3aed)",
        border: "#ddd6fe",
      },
      {
        icon: Star,
        label: "Days Active",
        value: formatStatValue(profileStats?.days_active, {
          isLoading: statsLoading,
          isError: statsError,
        }),
        material: "linear-gradient(145deg,#fef3c7,#fffbeb,#fde68a)",
        accent: "#f59e0b",
        shadow: "rgba(245,158,11,.12)",
        iconBg: "linear-gradient(135deg,#f59e0b,#d97706)",
        border: "#fde68a",
      },
    ],
    [profileStats, statsError, statsLoading],
  );

  if (isLoading) {
    return (
      <>
        <style>{baseStyles}</style>
        <div
          className="flex-1 flex flex-col items-center justify-center min-h-screen"
          style={{ background: bgGradient }}
          role="status"
        >
          <div className="relative">
            <div
              className="w-20 h-20 rounded-3xl flex items-center justify-center"
              style={{
                background: "linear-gradient(145deg,#f8fafc,#fff,#f1f5f9)",
                boxShadow:
                  "0 25px 60px rgba(0,0,0,.08), 0 1px 3px rgba(0,0,0,.04), inset 0 2px 0 #fff, inset 0 -1px 0 rgba(0,0,0,.03)",
                border: "1px solid rgba(0,0,0,.04)",
              }}
            >
              <Loader2 className="w-9 h-9 text-indigo-500 animate-spin" />
            </div>
          </div>
          <p className="mt-5 text-sm font-semibold text-slate-400 tracking-wide">
            Loading Profile...
          </p>
        </div>
      </>
    );
  }

  const initials =
    user?.name?.[0]?.toUpperCase() || user?.email?.[0]?.toUpperCase() || "?";

  if (isError) return <ErrorState onRetry={() => void refetch()} />;

  return (
    <>
      <style>{baseStyles}</style>

      <div
        className="flex-1 flex flex-col overflow-hidden relative"
        style={{ background: bgGradient }}
      >
        {/* ═══ BG TEXTURE ═══ */}
        <div
          className="absolute inset-0 pointer-events-none opacity-[0.35]"
          style={{
            backgroundImage: `radial-gradient(circle at 1px 1px, rgba(0,0,0,.018) 1px, transparent 0)`,
            backgroundSize: "24px 24px",
          }}
        />
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              "radial-gradient(ellipse at 30% 20%, rgba(99,102,241,.03) 0%, transparent 60%), radial-gradient(ellipse at 70% 80%, rgba(244,114,182,.02) 0%, transparent 50%)",
          }}
        />

        {/* ═══ CONTENT ═══ */}
        <div className="relative z-10 px-3 sm:px-5 md:px-6 lg:px-8 xl:px-10 py-2 sm:py-3 md:py-3 max-w-7xl mx-auto w-full flex-1 flex flex-col min-h-0">
          {/* ── HEADER ── */}
          <div
            className="mb-2 md:mb-2 shrink-0"
            style={{ animation: "slideUp .6s ease-out" }}
          >
            <div className="flex items-center justify-between">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <div
                    className="w-1.5 h-1.5 rounded-full bg-emerald-400"
                    style={{
                      boxShadow: "0 0 6px rgba(52,211,153,.4)",
                      animation: "pulse2 2s ease-in-out infinite",
                    }}
                  />
                  <span className="text-[0.6rem] sm:text-[0.65rem] font-semibold text-slate-400 uppercase tracking-[0.2em]">
                    Profile Dashboard
                  </span>
                </div>
                <h1 className="text-2xl sm:text-3xl lg:text-[2.2rem] font-black text-slate-800 tracking-tight leading-none">
                  Your Profile
                </h1>
                <p className="text-[0.72rem] sm:text-xs text-slate-400 mt-1.5">
                  Manage your identity and preferences
                </p>
              </div>
              <div className="hidden sm:flex items-center gap-3">
                <div className="skeu-pill">
                  <Clock className="w-3 h-3 text-slate-400" />
                  <span className="text-[0.62rem] font-mono text-slate-500">
                    Since {formatProfileYear(user?.created_at)}
                  </span>
                </div>
                <div className="skeu-pill">
                  {user?.email_verified ? (
                    <CheckCircle2 className="w-3 h-3 text-emerald-500" />
                  ) : (
                    <AlertTriangle className="w-3 h-3 text-amber-500" />
                  )}
                  <span className="text-[0.62rem] font-semibold text-slate-500">
                    {user?.email_verified ? "Email verified" : "Email unverified"}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* ── MAIN BODY — 2-column on md+ ── */}
          <div className="flex-1 flex flex-col md:flex-row gap-2 md:gap-3 lg:gap-4 min-h-0 overflow-y-auto md:overflow-hidden no-scrollbar">
            {/* ── LEFT COLUMN ── */}
            <div className="md:w-[280px] lg:w-[320px] xl:w-[360px] shrink-0 flex flex-col gap-2 md:gap-3">
              {/* ── AVATAR CARD — BRUSHED TITANIUM ── */}
              <div
                ref={avatarRef}
                onMouseMove={avatarTilt.onMove}
                onMouseLeave={avatarTilt.onLeave}
                style={{
                  ...avatarTilt.style,
                  animation: "slideUp .7s ease-out .08s both",
                }}
                className="shrink-0"
              >
                <div className="skeu-card-titanium">
                  {/* Top shine */}
                  <div
                    className="absolute top-0 inset-x-0 h-px"
                    style={{
                      background:
                        "linear-gradient(90deg, transparent 10%, rgba(255,255,255,.9) 30%, rgba(255,255,255,.95) 50%, rgba(255,255,255,.9) 70%, transparent 90%)",
                    }}
                  />
                  {/* Brushed metal texture */}
                  <div
                    className="absolute inset-0 rounded-[inherit] pointer-events-none opacity-[0.02]"
                    style={{
                      backgroundImage: `repeating-linear-gradient(90deg, transparent, transparent 2px, rgba(0,0,0,.15) 2px, rgba(0,0,0,.15) 3px)`,
                    }}
                  />

                  <div className="relative z-10 flex flex-col items-center gap-3 md:gap-4">
                    {/* Avatar */}
                    <div className="relative group shrink-0">
                      <div className="avatar-ring">
                        <div
                          className="avatar-body"
                          style={{
                            background: user?.avatar_url
                              ? "transparent"
                              : "linear-gradient(135deg, #6366f1, #8b5cf6, #a78bfa)",
                          }}
                        >
                          {user?.avatar_url ? (
                            <img
                              src={user.avatar_url}
                              alt={user.name}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <span
                              className="text-2xl sm:text-3xl lg:text-4xl font-black text-white select-none"
                              style={{
                                textShadow:
                                  "0 2px 4px rgba(0,0,0,.2), 0 0 20px rgba(255,255,255,.1)",
                              }}
                            >
                              {initials}
                            </span>
                          )}
                          {/* Glass overlay */}
                          <div
                            className="absolute inset-0 rounded-[inherit]"
                            style={{
                              background:
                                "linear-gradient(145deg, rgba(255,255,255,.25) 0%, transparent 50%, rgba(0,0,0,.08) 100%)",
                            }}
                          />
                        </div>
                      </div>
                      {/* Camera button */}
                      <input
                        ref={avatarInputRef}
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={handleAvatarUpload}
                      />
                      <button
                        type="button"
                        onClick={() => avatarInputRef.current?.click()}
                        disabled={uploadProfileAvatar.isPending}
                        aria-label="Upload profile photo"
                        className="absolute -bottom-1 -end-1 sm:-bottom-1.5 sm:-end-1.5 w-8 h-8 sm:w-9 sm:h-9 rounded-xl flex items-center justify-center opacity-0 group-hover:opacity-100 transition-all duration-300 hover:scale-110"
                        style={{
                          background: "linear-gradient(135deg,#4f46e5,#7c3aed)",
                          boxShadow:
                            "0 4px 14px rgba(79,70,229,.35), 0 1px 3px rgba(0,0,0,.15), inset 0 1px 0 rgba(255,255,255,.2)",
                          border: "3px solid #f8fafc",
                        }}
                      >
                        {uploadProfileAvatar.isPending ? (
                          <Loader2 className="w-3.5 h-3.5 text-white animate-spin" />
                        ) : (
                          <Camera className="w-3.5 h-3.5 text-white" />
                        )}
                      </button>
                      {/* Email verification dot */}
                      <div
                        className="absolute -top-0.5 -end-0.5 w-5 h-5 rounded-full flex items-center justify-center bg-white"
                        style={{
                          boxShadow: "0 2px 6px rgba(0,0,0,.08)",
                          border: "2px solid #f8fafc",
                        }}
                      >
                        <div
                          className={`w-2.5 h-2.5 rounded-full ${
                            user?.email_verified
                              ? "bg-emerald-400"
                              : "bg-amber-400"
                          }`}
                          style={{
                            animation: "pulse2 2s ease-in-out infinite",
                            boxShadow: user?.email_verified
                              ? "0 0 6px rgba(52,211,153,.5)"
                              : "0 0 6px rgba(251,191,36,.5)",
                          }}
                        />
                      </div>
                    </div>

                    {/* Info */}
                    <div className="text-center min-w-0 w-full">
                      <h2 className="text-base sm:text-lg font-black text-slate-800 mb-0.5 tracking-tight truncate">
                        {user?.name}
                      </h2>
                      <p className="text-[0.7rem] text-slate-400 mb-2 truncate">
                        {user?.email}
                      </p>
                      <div className="flex flex-wrap items-center justify-center gap-1.5">
                        <span className="skeu-badge-indigo">
                          <Shield className="w-3 h-3" />
                          {user?.role || "User"}
                        </span>
                        <span className="skeu-badge-green">
                          <Award className="w-3 h-3" />
                          {user?.email_verified ? "Email verified" : "Email unverified"}
                        </span>
                        <span className="skeu-badge-neutral">
                          Since {formatProfileYear(user?.created_at)}
                        </span>
                      </div>
                    </div>

                    {/* Quick Actions */}
                    <div className="flex flex-row md:flex-col gap-2 w-full">
                      {[
                        {
                          icon: Eye,
                          label: "Activity Log",
                          color: "#6366f1",
                          path: "/logs",
                        },
                        {
                          icon: Settings,
                          label: "Settings",
                          color: "#64748b",
                          path: "/settings",
                        },
                      ].map(({ icon: Ic, label, color, path }, i) => (
                        <button
                          key={i}
                          type="button"
                          onClick={() => navigate(path)}
                          className="skeu-action-btn group/ab flex-1 md:flex-initial"
                        >
                          <Ic
                            className="w-4 h-4 transition-colors group-hover/ab:text-indigo-500"
                            style={{ color }}
                          />
                          <span className="text-[0.7rem] font-semibold text-slate-500 group-hover/ab:text-slate-700 transition-colors">
                            {label}
                          </span>
                          <ChevronRight className="w-3.5 h-3.5 text-slate-300 group-hover/ab:text-slate-500 group-hover/ab:translate-x-0.5 transition-all" />
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* ── RIGHT COLUMN ── */}
            <div className="flex-1 flex flex-col gap-2 md:gap-3 min-h-0">
              {/* ── STATS — MATERIAL CARDS ── */}
              <div
                ref={statsRef}
                onMouseMove={statsTilt.onMove}
                onMouseLeave={statsTilt.onLeave}
                style={{
                  ...statsTilt.style,
                  animation: "slideUp .75s ease-out .16s both",
                }}
                className="shrink-0"
              >
                <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                  {stats.map((s, i) => (
                    <div
                      key={i}
                      className="stat-material-card"
                      onMouseEnter={() => setHoverStat(i)}
                      onMouseLeave={() => setHoverStat(null)}
                      style={{
                        background: s.material,
                        borderColor: s.border,
                        boxShadow:
                          hoverStat === i
                            ? `0 20px 50px ${s.shadow}, 0 8px 20px rgba(0,0,0,.06), 0 1px 3px rgba(0,0,0,.04), inset 0 2px 0 rgba(255,255,255,.7), inset 0 -1px 0 rgba(0,0,0,.03)`
                            : `0 4px 16px ${s.shadow}, 0 1px 3px rgba(0,0,0,.04), inset 0 2px 0 rgba(255,255,255,.7), inset 0 -1px 0 rgba(0,0,0,.03)`,
                        transform:
                          hoverStat === i
                            ? "translateY(-6px) scale(1.02)"
                            : "translateY(0) scale(1)",
                      }}
                    >
                      {/* Shine overlay */}
                      <div
                        className="absolute inset-0 rounded-[inherit] pointer-events-none"
                        style={{
                          background:
                            "linear-gradient(145deg, rgba(255,255,255,.5) 0%, transparent 40%, rgba(0,0,0,.02) 100%)",
                        }}
                      />

                      <div className="relative z-10">
                        <div
                          className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl sm:rounded-2xl flex items-center justify-center mb-2 sm:mb-2.5 transition-all duration-400"
                          style={{
                            background: s.iconBg,
                            boxShadow:
                              hoverStat === i
                                ? `0 6px 18px ${s.shadow.replace(".12", ".3")}, inset 0 1px 0 rgba(255,255,255,.25)`
                                : `0 3px 10px ${s.shadow.replace(".12", ".2")}, inset 0 1px 0 rgba(255,255,255,.2)`,
                          }}
                        >
                          <s.icon className="w-4 h-4 sm:w-[1.15rem] sm:h-[1.15rem] text-white" />
                        </div>
                        <div
                          className="text-lg sm:text-xl font-black mb-0.5 transition-colors duration-400"
                          style={{ color: s.accent }}
                        >
                          {s.value}
                        </div>
                        <div
                          className="text-[0.58rem] sm:text-[0.65rem] font-semibold uppercase tracking-[0.14em]"
                          style={{ color: `${s.accent}90` }}
                        >
                          {s.label}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* ── FORM CARD — FROSTED CERAMIC ── */}
              <div
                ref={cardRef}
                onMouseMove={cardTilt.onMove}
                onMouseLeave={cardTilt.onLeave}
                style={{
                  ...cardTilt.style,
                  animation: "slideUp .8s ease-out .24s both",
                }}
                className="shrink-0"
              >
                <div className="skeu-card-ceramic">
                  {/* Top edge highlight */}
                  <div
                    className="absolute top-0 inset-x-[5%] h-px"
                    style={{
                      background:
                        "linear-gradient(90deg, transparent, rgba(255,255,255,.95), transparent)",
                    }}
                  />
                  {/* Subtle noise texture */}
                  <div
                    className="absolute inset-0 rounded-[inherit] pointer-events-none opacity-[0.012]"
                    style={{
                      backgroundImage: `url("data:image/svg+xml,%3Csvg viewBox='0 0 256 256' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.85' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E")`,
                    }}
                  />

                  <div className="relative z-10">
                    {/* Section Header */}
                    <div className="flex items-center gap-3 mb-3 sm:mb-4">
                      <div
                        className="w-10 h-10 sm:w-11 sm:h-11 rounded-2xl flex items-center justify-center"
                        style={{
                          background: "linear-gradient(135deg,#e0e7ff,#eef2ff)",
                          boxShadow:
                            "0 2px 8px rgba(99,102,241,.08), inset 0 1px 0 rgba(255,255,255,.8), inset 0 -1px 0 rgba(0,0,0,.03)",
                          border: "1px solid #c7d2fe",
                        }}
                      >
                        <Layers className="w-5 h-5 text-indigo-500" />
                      </div>
                      <div className="flex-1">
                        <h3 className="text-sm sm:text-base font-bold text-slate-800">
                          Identity Configuration
                        </h3>
                        <p className="text-[0.62rem] sm:text-[0.68rem] text-slate-400">
                          Update your profile information
                        </p>
                      </div>
                      {isDirty && (
                        <div
                          className="skeu-badge-amber"
                          style={{ animation: "slideUp .3s ease-out" }}
                        >
                          <div className="w-1.5 h-1.5 rounded-full bg-amber-400" />
                          Unsaved
                        </div>
                      )}
                    </div>

                    <form
                      onSubmit={handleSubmit((data) =>
                        updateProfile.mutate(data, {
                          onSuccess: () => {
                            toast.success("Profile synchronized successfully", {
                              style: {
                                background: "#fff",
                                color: "#1e293b",
                                borderRadius: "1rem",
                                border: "1px solid #e2e8f0",
                                boxShadow:
                                  "0 20px 60px rgba(0,0,0,.08), 0 1px 3px rgba(0,0,0,.06)",
                                fontWeight: 600,
                                fontSize: "0.82rem",
                              },
                              iconTheme: { primary: "#10b981", secondary: "#fff" },
                            });
                          },
                          onError: (error) => {
                            toast.error(
                              getAdminSettingsApiErrorMessage(error, "Sync failed"),
                              {
                                style: {
                                  background: "#fff",
                                  color: "#ef4444",
                                  borderRadius: "1rem",
                                  border: "1px solid #fecaca",
                                  boxShadow: "0 20px 60px rgba(0,0,0,.08)",
                                  fontWeight: 600,
                                  fontSize: "0.82rem",
                                },
                              },
                            );
                          },
                        }),
                      )}
                      className="space-y-2 sm:space-y-3"
                    >
                      {/* Name + Email — side-by-side on md+ */}
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-2 md:gap-3">
                        {/* Name */}
                        <div
                          style={{
                            animation: "slideUp .65s ease-out .3s both",
                          }}
                        >
                          <label htmlFor="profile-name" className="skeu-label">
                            Full Name
                          </label>
                          <div className="relative">
                            <div
                              className="absolute -inset-1 rounded-2xl transition-all duration-400 pointer-events-none"
                              style={{
                                boxShadow:
                                  focusedField === "name"
                                    ? "0 0 0 3px rgba(99,102,241,.1), 0 8px 25px rgba(99,102,241,.06)"
                                    : "none",
                              }}
                            />
                            <User
                              className="absolute inset-s-3.5 sm:inset-s-4 top-1/2 -translate-y-1/2 w-4 h-4 sm:w-[1.1rem] sm:h-[1.1rem] transition-colors duration-300 pointer-events-none z-10"
                              style={{
                                color:
                                  focusedField === "name"
                                    ? "#6366f1"
                                    : "#94a3b8",
                              }}
                              aria-hidden="true"
                            />
                            <input
                              id="profile-name"
                              type="text"
                              {...register("name")}
                              onFocus={() => setFocusedField("name")}
                              onBlur={() => setFocusedField(null)}
                              className={`skeu-input ${errors.name ? "skeu-input-error" : ""}`}
                            />
                          </div>
                          {errors.name && (
                            <p
                              className="skeu-error"
                              role="alert"
                              style={{ animation: "slideUp .2s ease-out" }}
                            >
                              <AlertTriangle className="w-3 h-3" />
                              {errors.name.message}
                            </p>
                          )}
                        </div>

                        {/* Email */}
                        <div
                          style={{
                            animation: "slideUp .65s ease-out .38s both",
                          }}
                        >
                          <label htmlFor="profile-email" className="skeu-label">
                            Email Address
                          </label>
                          <div className="relative">
                            <div
                              className="absolute -inset-1 rounded-2xl transition-all duration-400 pointer-events-none"
                              style={{
                                boxShadow:
                                  focusedField === "email"
                                    ? "0 0 0 3px rgba(99,102,241,.1), 0 8px 25px rgba(99,102,241,.06)"
                                    : "none",
                              }}
                            />
                            <Mail
                              className="absolute inset-s-3.5 sm:inset-s-4 top-1/2 -translate-y-1/2 w-4 h-4 sm:w-[1.1rem] sm:h-[1.1rem] transition-colors duration-300 pointer-events-none z-10"
                              style={{
                                color:
                                  focusedField === "email"
                                    ? "#6366f1"
                                    : "#94a3b8",
                              }}
                              aria-hidden="true"
                            />
                            <input
                              id="profile-email"
                              type="email"
                              {...register("email")}
                              onFocus={() => setFocusedField("email")}
                              onBlur={() => setFocusedField(null)}
                              className={`skeu-input ${errors.email ? "skeu-input-error" : ""}`}
                            />
                          </div>
                          {errors.email && (
                            <p
                              className="skeu-error"
                              role="alert"
                              style={{ animation: "slideUp .2s ease-out" }}
                            >
                              <AlertTriangle className="w-3 h-3" />
                              {errors.email.message}
                            </p>
                          )}
                        </div>
                      </div>

                      {/* Divider */}
                      <div className="flex items-center gap-3">
                        <div
                          className="flex-1 h-px"
                          style={{
                            background:
                              "linear-gradient(90deg, transparent, #e2e8f0, transparent)",
                          }}
                        />
                        <div
                          className="w-6 h-6 rounded-lg flex items-center justify-center"
                          style={{
                            background:
                              "linear-gradient(145deg,#f8fafc,#f1f5f9)",
                            boxShadow:
                              "0 1px 3px rgba(0,0,0,.04), inset 0 1px 0 #fff",
                            border: "1px solid #e2e8f0",
                          }}
                        >
                          <Radio className="w-3 h-3 text-slate-300" />
                        </div>
                        <div
                          className="flex-1 h-px"
                          style={{
                            background:
                              "linear-gradient(90deg, transparent, #e2e8f0, transparent)",
                          }}
                        />
                      </div>

                      {/* Account info */}
                      <div
                        className="grid grid-cols-1 sm:grid-cols-2 gap-3"
                        style={{ animation: "slideUp .65s ease-out .46s both" }}
                      >
                        <div className="skeu-info-tile-green">
                          <div className="skeu-info-icon-green">
                            <Award className="w-4 h-4 text-emerald-600" />
                          </div>
                          <div>
                            <div className="text-[0.58rem] sm:text-[0.63rem] font-semibold text-emerald-700/60 uppercase tracking-[0.12em]">
                              Email Status
                            </div>
                            <div className="text-[0.75rem] sm:text-[0.82rem] font-bold text-emerald-700">
                              {user?.email_verified ? "Verified" : "Unverified"}
                            </div>
                          </div>
                        </div>
                        <div className="skeu-info-tile-blue">
                          <div className="skeu-info-icon-blue">
                            <Clock className="w-4 h-4 text-blue-600" />
                          </div>
                          <div>
                            <div className="text-[0.58rem] sm:text-[0.63rem] font-semibold text-blue-700/60 uppercase tracking-[0.12em]">
                              Last Updated
                            </div>
                            <div className="text-[0.75rem] sm:text-[0.82rem] font-bold text-blue-700">
                              {formatProfileDate(user?.updated_at)}
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* Submit */}
                      <div
                        className="flex flex-col sm:flex-row items-center justify-end gap-3 pt-1"
                        style={{ animation: "slideUp .65s ease-out .54s both" }}
                      >
                        <button
                          type="submit"
                          disabled={updateProfile.isPending || !isDirty}
                          className="skeu-button-primary group/btn"
                        >
                          {/* 3D top face shine */}
                          <div
                            className="absolute inset-x-0 top-0 h-[45%] rounded-t-[inherit] pointer-events-none"
                            style={{
                              background:
                                "linear-gradient(to bottom, rgba(255,255,255,.18), transparent)",
                            }}
                          />
                          <div className="relative z-10 flex items-center justify-center gap-2.5">
                            {updateProfile.isPending ? (
                              <>
                                <Loader2 className="w-4 h-4 sm:w-5 sm:h-5 animate-spin" />
                                <span className="tracking-wide">Saving...</span>
                              </>
                            ) : (
                              <>
                                <Save className="w-4 h-4 sm:w-5 sm:h-5 transition-transform group-hover/btn:-rotate-6" />
                                <span className="tracking-wide">
                                  Save Changes
                                </span>
                                <Sparkles className="w-3.5 h-3.5 opacity-60" />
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

          {/* ── FOOTER STATUS ── */}
          <div
            className="mt-2 pb-1 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[0.55rem] sm:text-[0.6rem] shrink-0"
            style={{ animation: "slideUp .8s ease-out .8s both" }}
          >
            <span className="flex items-center gap-1.5 text-slate-400">
              <span
                className="w-1.5 h-1.5 rounded-full bg-emerald-400"
                style={{
                  animation: "pulse2 2s ease-in-out infinite",
                  boxShadow: "0 0 4px rgba(52,211,153,.3)",
                }}
              />
              Profile loaded
            </span>
            <span className="text-slate-200">-</span>
            <span className="flex items-center gap-1 text-slate-400">
              <Lock className="w-2.5 h-2.5 text-slate-300" />
              Signed in as {user?.role ?? "user"}
            </span>
            <span className="text-slate-200 hidden sm:inline">-</span>
            <span className="hidden sm:flex items-center gap-1 text-slate-400">
              <Globe className="w-2.5 h-2.5 text-slate-300" />
              Created {formatProfileDate(user?.created_at)}
            </span>
            <span className="text-slate-200 hidden md:inline">-</span>
            <span className="hidden md:inline font-mono text-slate-300">
              Updated {formatProfileDate(user?.updated_at)}
            </span>
          </div>
        </div>
      </div>
    </>
  );
}

/* ═══════════════ CONSTANTS ═══════════════ */
const bgGradient =
  "linear-gradient(165deg, #f8fafc 0%, #f1f5f9 25%, #eef2ff 50%, #faf5ff 75%, #fff1f2 100%)";

/* ═══════════════ STYLES ═══════════════ */
const baseStyles = `
  @keyframes slideUp {
    from { opacity: 0; transform: translateY(22px) scale(.98); }
    to   { opacity: 1; transform: translateY(0) scale(1); }
  }
  @keyframes pulse2 {
    0%,100% { opacity: 1; transform: scale(1); }
    50%     { opacity: .5; transform: scale(.8); }
  }
  @keyframes shimmerLight {
    0%   { background-position: -200% 0; }
    100% { background-position: 200% 0; }
  }

  .no-scrollbar::-webkit-scrollbar { display:none; }
  .no-scrollbar { -ms-overflow-style:none; scrollbar-width:none; }

  /* ── SKEU CARD: TITANIUM ── */
  .skeu-card-titanium {
    position: relative;
    border-radius: 1.4rem;
    padding: 1.2rem;
    background: linear-gradient(160deg, #f8fafc 0%, #ffffff 30%, #f8fafc 60%, #f1f5f9 100%);
    border: 1px solid rgba(0,0,0,.06);
    box-shadow:
      0 25px 70px rgba(0,0,0,.06),
      0 8px 24px rgba(0,0,0,.03),
      0 1px 3px rgba(0,0,0,.03),
      inset 0 2px 0 rgba(255,255,255,.85),
      inset 0 -2px 4px rgba(0,0,0,.015);
    overflow: hidden;
  }
  @media (min-width: 640px) {
    .skeu-card-titanium { padding: 1.35rem; border-radius: 1.6rem; }
  }
  @media (min-width: 1024px) {
    .skeu-card-titanium { padding: 1.5rem; border-radius: 1.8rem; }
  }

  /* ── SKEU CARD: CERAMIC ── */
  .skeu-card-ceramic {
    position: relative;
    border-radius: 1.4rem;
    padding: 1.2rem;
    background: linear-gradient(155deg, #ffffff 0%, #fefefe 30%, #faf8ff 60%, #f8fafc 100%);
    border: 1px solid rgba(0,0,0,.05);
    box-shadow:
      0 30px 80px rgba(99,102,241,.04),
      0 12px 30px rgba(0,0,0,.04),
      0 1px 3px rgba(0,0,0,.03),
      inset 0 2px 0 rgba(255,255,255,.9),
      inset 0 -2px 4px rgba(0,0,0,.01);
    overflow: hidden;
  }
  @media (min-width: 640px) {
    .skeu-card-ceramic { padding: 1.35rem; border-radius: 1.6rem; }
  }
  @media (min-width: 1024px) {
    .skeu-card-ceramic { padding: 1.5rem; border-radius: 1.8rem; }
  }

  /* ── SKEU CARD: DANGER ── */
  .skeu-card-danger {
    position: relative;
    border-radius: 1.2rem;
    padding: 1rem;
    background: linear-gradient(155deg, #fff5f5 0%, #fff 30%, #fef2f2 60%, #fff5f5 100%);
    border: 1px solid #fecaca;
    box-shadow:
      0 12px 35px rgba(239,68,68,.04),
      0 4px 12px rgba(0,0,0,.03),
      0 1px 2px rgba(0,0,0,.02),
      inset 0 2px 0 rgba(255,255,255,.8),
      inset 0 -1px 0 rgba(0,0,0,.01);
    overflow: hidden;
  }
  @media (min-width: 640px) {
    .skeu-card-danger { padding: 1.15rem; border-radius: 1.4rem; }
  }

  /* ── AVATAR ── */
  .avatar-ring {
    position: relative;
    padding: 4px;
    border-radius: 1.5rem;
    background: linear-gradient(135deg, #e0e7ff, #c7d2fe, #ddd6fe, #e0e7ff);
    box-shadow: 0 8px 24px rgba(99,102,241,.1), 0 2px 6px rgba(0,0,0,.04), inset 0 1px 0 rgba(255,255,255,.6);
  }
  .avatar-body {
    position: relative;
    width: 4rem; height: 4rem;
    border-radius: 1.25rem;
    display: flex; align-items: center; justify-content: center;
    overflow: hidden;
    box-shadow: inset 0 2px 4px rgba(255,255,255,.3), inset 0 -2px 4px rgba(0,0,0,.15), 0 4px 12px rgba(0,0,0,.1);
  }
  @media (min-width: 640px) {
    .avatar-body { width: 4.5rem; height: 4.5rem; border-radius: 1.4rem; }
  }
  @media (min-width: 1024px) {
    .avatar-body { width: 5rem; height: 5rem; border-radius: 1.5rem; }
  }

  /* ── STAT CARD ── */
  .stat-material-card {
    position: relative;
    border-radius: 1.1rem;
    padding: .75rem;
    border: 1px solid;
    cursor: default;
    overflow: hidden;
    transition: all .4s cubic-bezier(.4,0,.2,1);
  }
  @media (min-width: 640px) {
    .stat-material-card { padding: .85rem; border-radius: 1.3rem; }
  }

  /* ── INPUTS ── */
  .skeu-input {
    position: relative;
    width: 100%;
    padding: .6rem 1rem .6rem 2.5rem;
    border-radius: 1rem;
    font-size: .82rem;
    color: #1e293b;
    background: linear-gradient(145deg, #f8fafc, #fff, #f8fafc);
    border: 1.5px solid #e2e8f0;
    outline: none;
    transition: all .3s ease;
    box-shadow: inset 0 2px 4px rgba(0,0,0,.02), 0 1px 2px rgba(0,0,0,.02);
  }
  @media (min-width: 640px) {
    .skeu-input { padding: .7rem 1rem .7rem 3rem; font-size: .875rem; border-radius: 1.15rem; }
  }
  .skeu-input:focus {
    border-color: #a5b4fc;
    background: #fff;
    box-shadow: inset 0 1px 2px rgba(0,0,0,.01), 0 0 0 3px rgba(99,102,241,.08), 0 4px 16px rgba(99,102,241,.05);
  }
  .skeu-input::placeholder { color: #cbd5e1; }
  .skeu-input-error { border-color: #fca5a5 !important; }
  .skeu-input-error:focus { box-shadow: 0 0 0 3px rgba(239,68,68,.08) !important; }

  /* ── LABELS ── */
  .skeu-label {
    display: block;
    font-size: .7rem;
    font-weight: 700;
    color: #64748b;
    margin-bottom: .4rem;
    padding-left: .15rem;
    text-transform: uppercase;
    letter-spacing: .12em;
  }
  @media (min-width: 640px) { .skeu-label { font-size: .72rem; margin-bottom: .5rem; } }

  /* ── ERROR ── */
  .skeu-error {
    display: flex;
    align-items: center;
    gap: .35rem;
    font-size: .68rem;
    font-weight: 600;
    color: #ef4444;
    margin-top: .4rem;
    padding-left: .15rem;
  }

  /* ── BADGES ── */
  .skeu-badge-indigo {
    display: inline-flex; align-items: center; gap: .35rem;
    padding: .3rem .65rem; border-radius: .6rem;
    font-size: .6rem; font-weight: 700; text-transform: uppercase; letter-spacing: .12em;
    color: #4f46e5;
    background: linear-gradient(135deg, #e0e7ff, #eef2ff);
    border: 1px solid #c7d2fe;
    box-shadow: 0 1px 3px rgba(99,102,241,.06), inset 0 1px 0 rgba(255,255,255,.6);
  }
  @media (min-width: 640px) { .skeu-badge-indigo { font-size: .65rem; padding: .32rem .75rem; } }

  .skeu-badge-green {
    display: inline-flex; align-items: center; gap: .35rem;
    padding: .3rem .65rem; border-radius: .6rem;
    font-size: .6rem; font-weight: 700; text-transform: uppercase; letter-spacing: .12em;
    color: #059669;
    background: linear-gradient(135deg, #d1fae5, #ecfdf5);
    border: 1px solid #a7f3d0;
    box-shadow: 0 1px 3px rgba(16,185,129,.06), inset 0 1px 0 rgba(255,255,255,.5);
  }
  @media (min-width: 640px) { .skeu-badge-green { font-size: .65rem; padding: .32rem .75rem; } }

  .skeu-badge-neutral {
    display: inline-flex; align-items: center; gap: .25rem;
    padding: .3rem .65rem; border-radius: .6rem;
    font-size: .6rem; font-weight: 600; font-family: ui-monospace, monospace;
    color: #94a3b8;
    background: linear-gradient(135deg, #f1f5f9, #f8fafc);
    border: 1px solid #e2e8f0;
    box-shadow: 0 1px 2px rgba(0,0,0,.02), inset 0 1px 0 rgba(255,255,255,.7);
  }
  @media (min-width: 640px) { .skeu-badge-neutral { font-size: .65rem; padding: .32rem .75rem; } }

  .skeu-badge-amber {
    display: inline-flex; align-items: center; gap: .35rem;
    padding: .25rem .6rem; border-radius: .5rem;
    font-size: .55rem; font-weight: 700; text-transform: uppercase; letter-spacing: .1em;
    color: #d97706;
    background: linear-gradient(135deg, #fef3c7, #fffbeb);
    border: 1px solid #fde68a;
    box-shadow: 0 1px 3px rgba(245,158,11,.06);
  }

  /* ── PILL ── */
  .skeu-pill {
    display: inline-flex; align-items: center; gap: .35rem;
    padding: .35rem .7rem; border-radius: .65rem;
    background: linear-gradient(145deg, #fff, #f8fafc);
    border: 1px solid #e2e8f0;
    box-shadow: 0 1px 3px rgba(0,0,0,.03), inset 0 1px 0 #fff;
  }

  /* ── ACTION BUTTONS ── */
  .skeu-action-btn {
    display: flex; align-items: center; gap: .5rem;
    padding: .55rem .85rem; border-radius: .85rem;
    background: linear-gradient(145deg, #fff, #f8fafc);
    border: 1px solid #e2e8f0;
    box-shadow: 0 2px 6px rgba(0,0,0,.03), inset 0 1px 0 #fff, inset 0 -1px 0 rgba(0,0,0,.01);
    transition: all .25s ease;
    cursor: pointer;
  }
  .skeu-action-btn:hover {
    border-color: #c7d2fe;
    box-shadow: 0 6px 18px rgba(99,102,241,.06), inset 0 1px 0 #fff;
    transform: translateY(-1px);
  }

  /* ── PRIMARY BUTTON ── */
  .skeu-button-primary {
    position: relative;
    width: 100%;
    padding: .65rem 2rem;
    border-radius: 1rem;
    font-size: .82rem;
    font-weight: 800;
    color: #fff;
    background: linear-gradient(145deg, #6366f1, #4f46e5, #4338ca);
    border: none;
    cursor: pointer;
    overflow: hidden;
    transition: all .35s cubic-bezier(.4,0,.2,1);
    box-shadow:
      0 8px 24px rgba(79,70,229,.25),
      0 2px 6px rgba(0,0,0,.1),
      inset 0 1px 0 rgba(255,255,255,.15),
      inset 0 -2px 0 rgba(0,0,0,.15);
  }
  @media (min-width: 640px) {
    .skeu-button-primary { width: auto; padding: .7rem 2.5rem; font-size: .875rem; border-radius: 1.15rem; }
  }
  .skeu-button-primary:hover:not(:disabled) {
    transform: translateY(-2px) scale(1.01);
    box-shadow:
      0 14px 35px rgba(79,70,229,.3),
      0 4px 10px rgba(0,0,0,.1),
      inset 0 1px 0 rgba(255,255,255,.2),
      inset 0 -2px 0 rgba(0,0,0,.2);
  }
  .skeu-button-primary:active:not(:disabled) {
    transform: translateY(1px) scale(.98);
    box-shadow:
      0 4px 12px rgba(79,70,229,.2),
      0 1px 3px rgba(0,0,0,.08),
      inset 0 2px 4px rgba(0,0,0,.15);
  }
  .skeu-button-primary:disabled {
    opacity: .4;
    cursor: not-allowed;
  }

  /* ── DANGER BUTTON ── */
  .skeu-button-danger {
    width: 100%;
    padding: .6rem 1.25rem;
    border-radius: .85rem;
    font-size: .68rem;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: .1em;
    color: #ef4444;
    background: linear-gradient(145deg, #fff, #fef2f2);
    border: 1.5px solid #fecaca;
    cursor: pointer;
    transition: all .3s ease;
    box-shadow: 0 2px 6px rgba(239,68,68,.04), inset 0 1px 0 #fff;
  }
  @media (min-width: 640px) {
    .skeu-button-danger { width: auto; font-size: .72rem; padding: .65rem 1.5rem; }
  }
  .skeu-button-danger:hover {
    border-color: #f87171;
    background: linear-gradient(145deg, #fef2f2, #fee2e2);
    box-shadow: 0 6px 18px rgba(239,68,68,.08), inset 0 1px 0 #fff;
    transform: translateY(-1px);
  }

  /* ── INFO TILES ── */
  .skeu-info-tile-green {
    display: flex; align-items: center; gap: .75rem;
    padding: .85rem 1rem; border-radius: 1rem;
    background: linear-gradient(145deg, #ecfdf5, #d1fae5, #ecfdf5);
    border: 1px solid #a7f3d0;
    box-shadow: 0 2px 6px rgba(16,185,129,.04), inset 0 1px 0 rgba(255,255,255,.5), inset 0 -1px 0 rgba(0,0,0,.01);
  }
  @media (min-width: 640px) { .skeu-info-tile-green { padding: 1rem 1.15rem; border-radius: 1.15rem; } }

  .skeu-info-icon-green {
    width: 2.2rem; height: 2.2rem; border-radius: .75rem; shrink: 0;
    display: flex; align-items: center; justify-content: center;
    background: linear-gradient(135deg, #d1fae5, #a7f3d0);
    box-shadow: 0 2px 6px rgba(16,185,129,.08), inset 0 1px 0 rgba(255,255,255,.4);
    border: 1px solid #6ee7b7;
  }

  .skeu-info-tile-blue {
    display: flex; align-items: center; gap: .75rem;
    padding: .85rem 1rem; border-radius: 1rem;
    background: linear-gradient(145deg, #eff6ff, #dbeafe, #eff6ff);
    border: 1px solid #bfdbfe;
    box-shadow: 0 2px 6px rgba(59,130,246,.04), inset 0 1px 0 rgba(255,255,255,.5), inset 0 -1px 0 rgba(0,0,0,.01);
  }
  @media (min-width: 640px) { .skeu-info-tile-blue { padding: 1rem 1.15rem; border-radius: 1.15rem; } }

  .skeu-info-icon-blue {
    width: 2.2rem; height: 2.2rem; border-radius: .75rem; shrink: 0;
    display: flex; align-items: center; justify-content: center;
    background: linear-gradient(135deg, #dbeafe, #bfdbfe);
    box-shadow: 0 2px 6px rgba(59,130,246,.08), inset 0 1px 0 rgba(255,255,255,.4);
    border: 1px solid #93c5fd;
  }
`;

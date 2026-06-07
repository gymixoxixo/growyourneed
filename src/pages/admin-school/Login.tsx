import { isAxiosError } from "axios";
import {
  Atom,
  Brain,
  ChevronRight,
  Eye,
  EyeOff,
  Fingerprint,
  GraduationCap,
  Layers,
  Loader2,
  Lock,
  Mail,
  Radio,
  Rocket,
  Shield,
  Sparkles,
  Star,
  User,
  Zap,
} from "lucide-react";
import React, {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";
import loginLogo from "../../icon/dall-e-3_b_can_you_create_a_log-removebg-preview.png";
import apiClient from "../../lib/api-client";
import { persistAuthSession } from "../../lib/auth-session";
import {
  getDefaultRouteForUser,
  type StoredAuthUser,
} from "../../lib/auth-routing";

/* ═══════════════ TILT HOOK ═══════════════ */
function useTilt(ref: React.RefObject<HTMLDivElement | null>, intensity = 6) {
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
      ? "transform .06s ease-out"
      : "transform .7s cubic-bezier(.4,0,.2,1)",
    transformStyle: "preserve-3d" as const,
  };
  return { style, onMove, onLeave, pos, active };
}

/* ═══════════════ SUB-COMPONENTS ═══════════════ */

// Glass Card wrapper
function GlassCard({
  children,
  tilt,
  refObj,
  delay = "0s",
  borderColor = "#4f46e5",
}: {
  children: React.ReactNode;
  tilt: ReturnType<typeof useTilt>;
  refObj: React.Ref<HTMLDivElement>;
  delay?: string;
  borderColor?: string;
}) {
  return (
    <div
      ref={refObj}
      onMouseMove={tilt.onMove}
      onMouseLeave={tilt.onLeave}
      style={{
        ...tilt.style,
        animation: `fadeSlideUp .9s ease-out ${delay} both`,
      }}
    >
      <div className="relative rounded-[1.6rem] p-px overflow-hidden group/card">
        {/* Spinning border */}
        <div
          className="absolute inset-0 z-0"
          style={{ borderRadius: "inherit", overflow: "hidden" }}
        >
          <div
            className="absolute"
            style={{
              width: "220%",
              height: "220%",
              top: "-60%",
              left: "-60%",
              background: `conic-gradient(from 0deg,transparent 0%,${borderColor} 10%,#7c3aed 25%,#06b6d4 40%,transparent 52%)`,
              animation: "spinBorder 5s linear infinite",
              opacity: 0.7,
            }}
          />
        </div>

        {/* Main body */}
        <div
          className="relative z-10 rounded-[1.6rem] overflow-hidden"
          style={{
            background:
              "linear-gradient(160deg,rgba(10,8,28,.95) 0%,rgba(15,10,35,.92) 40%,rgba(8,10,24,.95) 100%)",
            backdropFilter: "blur(80px) saturate(180%)",
            WebkitBackdropFilter: "blur(80px) saturate(180%)",
            boxShadow:
              "0 35px 90px rgba(0,0,0,.6),inset 0 1px 0 rgba(255,255,255,.05),inset 0 -1px 0 rgba(0,0,0,.35)",
          }}
        >
          {/* Holographic sweep */}
          <div
            className="absolute inset-0 pointer-events-none opacity-[0.03]"
            style={{
              background:
                "linear-gradient(105deg,transparent 38%,rgba(99,102,241,.9) 44%,rgba(124,58,237,.7) 49%,transparent 54%)",
              backgroundSize: "250% 100%",
              animation: "shimmer 7s ease-in-out infinite",
            }}
          />
          {/* Scan lines */}
          <div
            className="absolute inset-0 pointer-events-none opacity-[0.018]"
            style={{
              background:
                "repeating-linear-gradient(0deg,transparent,transparent 2px,rgba(255,255,255,.4) 2px,rgba(255,255,255,.4) 4px)",
            }}
          />
          {/* Moving scan beam */}
          <div className="absolute inset-0 pointer-events-none overflow-hidden">
            <div
              className="absolute start-0 w-full h-[1.5px] opacity-[0.06]"
              style={{
                background:
                  "linear-gradient(90deg,transparent,#06b6d4 25%,#818cf8 50%,#06b6d4 75%,transparent)",
                animation: "scanDown 5s linear infinite",
              }}
            />
          </div>
          {/* Content */}
          <div className="relative z-10 p-6 sm:p-7 lg:p-8">{children}</div>
        </div>
      </div>
    </div>
  );
}

// Neo Input
function NeoInput({
  icon: Icon,
  label,
  name,
  type,
  value,
  onChange,
  placeholder,
  showToggle,
  show,
  onToggle,
}: {
  icon: React.ElementType;
  label: string;
  name: string;
  type: string;
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
  showToggle?: boolean;
  show?: boolean;
  onToggle?: () => void;
}) {
  const [focused, setFocused] = useState(false);
  const inputId = useId();
  return (
    <div>
      <label
        htmlFor={inputId}
        className="block text-[0.6rem] sm:text-[0.63rem] font-bold text-indigo-300/45 mb-1.5 ps-0.5 uppercase tracking-[0.2em]"
      >
        {label}
      </label>
      <div className="relative">
        <div
          className="absolute -inset-0.5 rounded-xl transition-opacity duration-500 blur-lg pointer-events-none"
          style={{
            background:
              "linear-gradient(135deg,rgba(99,102,241,.14),rgba(124,58,237,.1))",
            opacity: focused ? 1 : 0,
          }}
        />
        <Icon
          className="absolute inset-s-3 top-1/2 -translate-y-1/2 w-4 h-4 transition-colors duration-300 pointer-events-none z-10"
          style={{
            color: focused ? "rgba(129,140,248,.9)" : "rgba(99,102,241,.28)",
          }}
        />
        <input
          id={inputId}
          name={name}
          type={showToggle ? (show ? "text" : "password") : type}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          placeholder={placeholder}
          required
          className="input-neo relative w-full ps-9 pe-9 py-2.5 sm:py-3 rounded-xl text-[0.78rem] sm:text-[0.82rem] text-white/90 placeholder-gray-500/80 focus:outline-none transition-all duration-300 z-1"
          style={{
            background: "rgba(255,255,255,.02)",
            border: "1px solid rgba(99,102,241,.1)",
          }}
        />
        {showToggle && (
          <button
            type="button"
            onClick={onToggle}
            aria-label={show ? "Hide password" : "Show password"}
            className="absolute inset-e-3 top-1/2 -translate-y-1/2 text-gray-600 hover:text-indigo-400 transition-colors z-10"
          >
            {show ? (
              <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
            ) : (
              <Eye className="w-3.5 h-3.5" aria-hidden="true" />
            )}
          </button>
        )}
      </div>
    </div>
  );
}

// Neo Button
function NeoButton({
  loading,
  loadingText,
  text,
  icon: BtnIcon,
}: {
  loading: boolean;
  loadingText: string;
  text: string;
  icon: React.ElementType;
}) {
  return (
    <button
      type="submit"
      disabled={loading}
      className="btn-neo w-full py-2.5 sm:py-3 rounded-xl font-bold text-white text-[0.72rem] sm:text-[0.78rem] flex items-center justify-center gap-2 disabled:opacity-40 relative overflow-hidden"
      style={{
        background:
          "linear-gradient(135deg,#4f46e5 0%,#7c3aed 50%,#4f46e5 100%)",
        backgroundSize: "200% 200%",
        animation: "energyFlow 4s ease infinite",
        boxShadow: "0 0 22px rgba(79,70,229,.28),0 8px 30px rgba(0,0,0,.35)",
      }}
    >
      <div
        className="absolute inset-0 opacity-0 hover:opacity-100 transition-opacity duration-700 pointer-events-none"
        style={{
          background:
            "linear-gradient(90deg,transparent,rgba(255,255,255,.1),transparent)",
          backgroundSize: "200% 100%",
          animation: "shimmer 2.5s ease-in-out infinite",
        }}
      />
      {loading ? (
        <>
          <Loader2 className="w-4 h-4 animate-spin" />
          <span className="tracking-[0.14em]">{loadingText}</span>
          <span className="flex gap-0.5">
            {[0, 1, 2].map((d) => (
              <span
                key={d}
                className="w-1 h-1 rounded-full bg-white/70"
                style={{
                  animation: `dotPulse 1.2s ease-in-out ${d * 0.2}s infinite`,
                }}
              />
            ))}
          </span>
        </>
      ) : (
        <>
          <BtnIcon className="w-4 h-4" />
          <span className="tracking-[0.14em]">{text}</span>
          <Sparkles className="w-3.5 h-3.5 opacity-60" />
        </>
      )}
    </button>
  );
}

// Error display
function ErrorBox({ msg }: { msg: string }) {
  return (
    <div
      role="alert"
      aria-live="assertive"
      className="p-3 rounded-xl flex items-start gap-2 text-[0.72rem] sm:text-[0.78rem]"
      style={{
        background: "rgba(239,68,68,.07)",
        border: "1px solid rgba(239,68,68,.14)",
        color: "#f87171",
        animation: "glitch .3s ease-out, fadeSlideUp .3s ease-out",
        boxShadow: "0 0 18px rgba(239,68,68,.06)",
      }}
    >
      <Shield
        className="w-3.5 h-3.5 shrink-0 mt-0.5 opacity-80"
        aria-hidden="true"
      />
      <p>{msg}</p>
    </div>
  );
}

/* ═══════════════ MAIN COMPONENT ═══════════════ */
export default function AuthPage() {
  // Login state
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [loginLoading, setLoginLoading] = useState(false);
  const [loginError, setLoginError] = useState("");
  const [showLoginPw, setShowLoginPw] = useState(false);

  // Signup state
  const [signupName, setSignupName] = useState("");
  const [signupEmail, setSignupEmail] = useState("");
  const [signupPassword, setSignupPassword] = useState("");
  const [signupConfirm, setSignupConfirm] = useState("");
  const [signupLoading, setSignupLoading] = useState(false);
  const [signupError, setSignupError] = useState("");
  const [signupSuccess, setSignupSuccess] = useState(false);
  const [showSignupPw, setShowSignupPw] = useState(false);

  // Forgot password state
  const [showForgot, setShowForgot] = useState(false);
  const [forgotEmail, setForgotEmail] = useState("");
  const [forgotLoading, setForgotLoading] = useState(false);
  const [forgotError, setForgotError] = useState("");
  const [forgotSuccess, setForgotSuccess] = useState(false);

  // UI state
  const [activeCard, setActiveCard] = useState(0);
  const [mobileView, setMobileView] = useState<"login" | "signup">("login");
  const [mouseGlobal, setMouseGlobal] = useState({ x: 0.5, y: 0.5 });

  // Refs
  const loginRef = useRef<HTMLDivElement>(null);
  const signupRef = useRef<HTMLDivElement>(null);
  const centerRef = useRef<HTMLDivElement>(null);
  const loginTilt = useTilt(loginRef);
  const signupTilt = useTilt(signupRef);
  const centerTilt = useTilt(centerRef, 8);

  // Auto-rotate center cards
  useEffect(() => {
    const id = setInterval(() => setActiveCard((c) => (c + 1) % 4), 3500);
    return () => clearInterval(id);
  }, []);

  // Track global mouse for parallax
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      setMouseGlobal({
        x: e.clientX / window.innerWidth,
        y: e.clientY / window.innerHeight,
      });
    };
    window.addEventListener("mousemove", handler);
    return () => window.removeEventListener("mousemove", handler);
  }, []);

  // Particles
  const particles = useMemo(
    () =>
      Array.from({ length: 60 }, (_, i) => ({
        id: i,
        left: Math.random() * 100,
        top: Math.random() * 100,
        size: Math.random() * 3 + 0.5,
        dur: Math.random() * 20 + 8,
        delay: Math.random() * 20,
        color: ["#6366f1", "#8b5cf6", "#06b6d4", "#f472b6", "#34d399"][i % 5],
        opacity: Math.random() * 0.3 + 0.05,
      })),
    [],
  );

  // Floating icons for background
  const floatingIcons = useMemo(
    () => [
      { Icon: Brain, x: 8, y: 15, size: 24, delay: 0, dur: 18 },
      { Icon: Atom, x: 85, y: 20, size: 20, delay: 3, dur: 22 },
      { Icon: GraduationCap, x: 12, y: 75, size: 22, delay: 6, dur: 20 },
      { Icon: Rocket, x: 88, y: 70, size: 18, delay: 9, dur: 16 },
      { Icon: Star, x: 50, y: 8, size: 16, delay: 2, dur: 24 },
      { Icon: Layers, x: 45, y: 88, size: 20, delay: 5, dur: 19 },
    ],
    [],
  );

  // Login handler
  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginLoading(true);
    setLoginError("");
    try {
      const res = await apiClient.post("/auth/login", {
        email: loginEmail,
        password: loginPassword,
      });
      persistAuthSession({
        token: res.data.token,
        refreshToken: res.data.refreshToken,
        user: res.data.user as StoredAuthUser,
      });
      window.location.href = getDefaultRouteForUser(
        res.data.user as StoredAuthUser,
      );
    } catch (err) {
      setLoginError(
        isAxiosError(err)
          ? err.response?.data?.message ||
              "Authentication failed. Neural link interrupted."
          : "Authentication failed. Neural link interrupted.",
      );
    } finally {
      setLoginLoading(false);
    }
  };

  // Signup handler
  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    setSignupLoading(true);
    setSignupError("");
    setSignupSuccess(false);
    if (signupPassword !== signupConfirm) {
      setSignupError("Access keys do not match. Please re-enter.");
      setSignupLoading(false);
      return;
    }
    if (signupPassword.length < 6) {
      setSignupError("Access key must be at least 6 characters.");
      setSignupLoading(false);
      return;
    }
    try {
      await apiClient.post("/auth/register", {
        name: signupName,
        email: signupEmail,
        password: signupPassword,
      });
      setSignupSuccess(true);
      setSignupName("");
      setSignupEmail("");
      setSignupPassword("");
      setSignupConfirm("");
    } catch (err) {
      setSignupError(
        isAxiosError(err)
          ? err.response?.data?.message || "Registration failed."
          : "Registration failed.",
      );
    } finally {
      setSignupLoading(false);
    }
  };

  // Forgot password handler
  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setForgotLoading(true);
    setForgotError("");
    setForgotSuccess(false);
    try {
      await apiClient.post("/auth/forgot-password", { email: forgotEmail });
      setForgotSuccess(true);
    } catch (err) {
      setForgotError(
        isAxiosError(err)
          ? err.response?.data?.message || "Failed to send reset link."
          : "Failed to send reset link.",
      );
    } finally {
      setForgotLoading(false);
    }
  };

  // Center cards data
  const centerCards = [
    {
      icon: Brain,
      title: "Neural Adaptive Learning",
      desc: "AI-driven pathways that evolve with every interaction, delivering hyper-personalized curricula in real time.",
      color: "#818cf8",
      glow: "rgba(99,102,241,.3)",
      gradient: "linear-gradient(135deg,#4f46e5,#6366f1)",
      stat: "98.7%",
      statLabel: "Accuracy",
    },
    {
      icon: Atom,
      title: "Quantum Analytics Engine",
      desc: "Process millions of learning data-points instantly. Predict student outcomes before they happen.",
      color: "#06b6d4",
      glow: "rgba(6,182,212,.3)",
      gradient: "linear-gradient(135deg,#0891b2,#06b6d4)",
      stat: "2.4PB",
      statLabel: "Processed",
    },
    {
      icon: GraduationCap,
      title: "Holographic Classrooms",
      desc: "Immersive 3D environments that transcend physical boundaries. Learn anywhere in the metaverse.",
      color: "#a78bfa",
      glow: "rgba(167,139,250,.3)",
      gradient: "linear-gradient(135deg,#7c3aed,#a78bfa)",
      stat: "12K+",
      statLabel: "Students",
    },
    {
      icon: Rocket,
      title: "Warp-Speed Assessments",
      desc: "Real-time evaluation powered by neural networks. Instant feedback loops accelerate mastery.",
      color: "#f472b6",
      glow: "rgba(244,114,182,.3)",
      gradient: "linear-gradient(135deg,#ec4899,#f472b6)",
      stat: "0.3ms",
      statLabel: "Latency",
    },
  ];

  /* ═══════════════ RENDER ═══════════════ */
  return (
    <>
      <style>{`
        @keyframes gridScroll {
          0%   { transform: perspective(600px) rotateX(68deg) translateY(0); }
          100% { transform: perspective(600px) rotateX(68deg) translateY(70px); }
        }
        @keyframes orbFloat1 {
          0%,100% { transform: translate(0,0) scale(1); }
          25%     { transform: translate(50px,-70px) scale(1.18); }
          50%     { transform: translate(-20px,-30px) scale(.95); }
          75%     { transform: translate(-40px,40px) scale(1.08); }
        }
        @keyframes orbFloat2 {
          0%,100% { transform: translate(0,0) scale(1); }
          33%     { transform: translate(-60px,50px) scale(.82); }
          66%     { transform: translate(40px,-60px) scale(1.12); }
        }
        @keyframes orbFloat3 {
          0%,100% { transform: translate(0,0) scale(1); }
          50%     { transform: translate(70px,25px) scale(1.1); }
        }
        @keyframes particleRise {
          0%   { opacity: 0; transform: translateY(0) translateX(0) scale(0); }
          8%   { opacity: 1; transform: scale(1); }
          92%  { opacity: .8; }
          100% { opacity: 0; transform: translateY(-100vh) translateX(35px) scale(0); }
        }
        @keyframes ringPulse {
          0%,100% { transform: translate(-50%,-50%) scale(1);   opacity: .08; }
          50%     { transform: translate(-50%,-50%) scale(1.05); opacity: .2;  }
        }
        @keyframes spinBorder {
          from { transform: rotate(0deg); }
          to   { transform: rotate(360deg); }
        }
        @keyframes energyFlow {
          0%   { background-position: 0% 50%; }
          50%  { background-position: 100% 50%; }
          100% { background-position: 0% 50%; }
        }
        @keyframes shimmer {
          0%   { background-position: -200% 0; }
          100% { background-position: 200% 0; }
        }
        @keyframes fadeSlideUp {
          from { opacity: 0; transform: translateY(30px) scale(.97); }
          to   { opacity: 1; transform: translateY(0) scale(1); }
        }
        @keyframes float3d {
          0%,100% { transform: translateY(0) rotateY(0deg) rotateX(0deg); }
          25%     { transform: translateY(-16px) rotateY(5deg) rotateX(-3deg); }
          50%     { transform: translateY(-8px) rotateY(-3deg) rotateX(2deg); }
          75%     { transform: translateY(-22px) rotateY(-5deg) rotateX(-2deg); }
        }
        @keyframes iconDrift {
          0%,100% { transform: translateY(0) rotate(0deg); opacity:.06; }
          50%     { transform: translateY(-30px) rotate(15deg); opacity:.12; }
        }
        @keyframes glitch {
          0%,100% { transform: translate(0); }
          20%     { transform: translate(-2px,2px); }
          40%     { transform: translate(2px,-1px); }
          60%     { transform: translate(-1px,-2px); }
          80%     { transform: translate(1px,1px); }
        }
        @keyframes breathe {
          0%,100% { box-shadow: 0 0 20px rgba(99,102,241,.2), 0 0 60px rgba(99,102,241,.06); }
          50%     { box-shadow: 0 0 35px rgba(99,102,241,.45), 0 0 80px rgba(99,102,241,.14); }
        }
        @keyframes scanDown {
          0%   { top: -10%; }
          100% { top: 110%; }
        }
        @keyframes dotPulse {
          0%,100% { opacity: 1; transform: scale(1); }
          50%     { opacity: .35; transform: scale(.7); }
        }
        @keyframes orbit3d {
          0%   { transform: rotateY(0deg); }
          100% { transform: rotateY(360deg); }
        }
        @keyframes orbitReverse {
          0%   { transform: rotateY(360deg) rotateX(20deg); }
          100% { transform: rotateY(0deg) rotateX(20deg); }
        }
        @keyframes pulseGlow {
          0%,100% { transform: scale(1); opacity: .5; }
          50%     { transform: scale(1.15); opacity: 1; }
        }
        @keyframes cardEnter {
          from { opacity: 0; transform: translateY(40px) rotateX(15deg) scale(.88); }
          to   { opacity: 1; transform: translateY(0) rotateX(0deg) scale(1); }
        }
        @keyframes progressFill {
          from { width: 0%; }
          to   { width: 100%; }
        }
        @keyframes textGlow {
          0%,100% { text-shadow: 0 0 10px rgba(99,102,241,.2); }
          50%     { text-shadow: 0 0 25px rgba(99,102,241,.5), 0 0 50px rgba(124,58,237,.15); }
        }
        @keyframes waveform {
          0%,100% { height: 4px; }
          50%     { height: 16px; }
        }
        @keyframes lineSweep {
          0%   { stroke-dashoffset: 420; opacity: .12; }
          50%  { opacity: .35; }
          100% { stroke-dashoffset: 0; opacity: .12; }
        }
        @keyframes lineFloat {
          0%,100% { transform: translateY(0) translateX(0); }
          50%     { transform: translateY(-12px) translateX(6px); }
        }

        .holo-text {
          background: linear-gradient(135deg,#818cf8,#c084fc,#67e8f9,#c084fc,#818cf8);
          background-size: 400% 400%;
          animation: energyFlow 5s ease infinite;
          -webkit-background-clip: text;
          -webkit-text-fill-color: transparent;
          background-clip: text;
        }
        .input-neo:focus {
          box-shadow: 0 0 0 2px rgba(99,102,241,.18), 0 0 24px rgba(99,102,241,.1), inset 0 0 14px rgba(99,102,241,.03);
          border-color: rgba(99,102,241,.35) !important;
          background: rgba(99,102,241,.04) !important;
        }
        .btn-neo {
          transition: all .35s cubic-bezier(.4,0,.2,1);
        }
        .btn-neo:hover:not(:disabled) {
          box-shadow: 0 0 40px rgba(99,102,241,.45), 0 0 80px rgba(124,58,237,.12), 0 12px 40px rgba(0,0,0,.4);
          transform: translateY(-3px) scale(1.025);
        }
        .btn-neo:active:not(:disabled) {
          transform: translateY(0) scale(.97);
        }
        .no-scrollbar::-webkit-scrollbar { display: none; }
        .no-scrollbar { -ms-overflow-style: none; scrollbar-width: none; }
      `}</style>

      <main
        className="min-h-screen relative overflow-x-hidden no-scrollbar"
        role="main"
        aria-label="Authentication"
        style={{
          background:
            "radial-gradient(ellipse at 18% 35%,#1a0a3e 0%,#0d0b1a 42%,#030712 100%)",
        }}
      >
        {/* ═══════ BG: PERSPECTIVE GRID ═══════ */}
        <div
          className="fixed inset-0 overflow-hidden pointer-events-none"
          aria-hidden="true"
          style={{ perspective: "600px" }}
        >
          <div
            className="absolute w-[280%] h-[280%] -bottom-1/2 -start-[90%] opacity-[0.06]"
            style={{
              backgroundImage:
                "linear-gradient(rgba(99,102,241,.25) 1px,transparent 1px),linear-gradient(90deg,rgba(99,102,241,.25) 1px,transparent 1px)",
              backgroundSize: "80px 80px",
              animation: "gridScroll 5s linear infinite",
            }}
          />
        </div>

        {/* ═══════ BG: ORB GLOWS ═══════ */}
        <div aria-hidden="true">
          <div
            className="fixed w-120 h-120 rounded-full blur-[120px] opacity-[0.14] pointer-events-none"
            style={{
              background: "radial-gradient(circle,#4f46e5,transparent 70%)",
              top: "2%",
              left: "4%",
              animation: "orbFloat1 14s ease-in-out infinite",
              transform: `translate(${(mouseGlobal.x - 0.5) * 20}px, ${(mouseGlobal.y - 0.5) * 20}px)`,
            }}
          />
          <div
            className="fixed w-96 h-96 rounded-full blur-[100px] opacity-[0.1] pointer-events-none"
            style={{
              background: "radial-gradient(circle,#7c3aed,transparent 70%)",
              bottom: "5%",
              right: "5%",
              animation: "orbFloat2 16s ease-in-out infinite",
              transform: `translate(${(mouseGlobal.x - 0.5) * -15}px, ${(mouseGlobal.y - 0.5) * -15}px)`,
            }}
          />
          <div
            className="fixed w-72 h-72 rounded-full blur-[90px] opacity-[0.08] pointer-events-none"
            style={{
              background: "radial-gradient(circle,#06b6d4,transparent 70%)",
              top: "50%",
              left: "50%",
              animation: "orbFloat3 18s ease-in-out infinite",
            }}
          />

          {/* ═══════ BG: CONCENTRIC RINGS ═══════ */}
          {[500, 700, 900, 1100].map((s, i) => (
            <div
              key={s}
              className="fixed rounded-full pointer-events-none hidden md:block"
              style={{
                width: s,
                height: s,
                top: "50%",
                left: "50%",
                border: `1px solid rgba(99,102,241,${0.06 - i * 0.012})`,
                animation: `ringPulse ${4 + i * 2.5}s ease-in-out ${i * 0.5}s infinite`,
              }}
            />
          ))}

          {/* ═══════ BG: PARTICLES ═══════ */}
          {particles.map((p) => (
            <div
              key={p.id}
              className="fixed rounded-full pointer-events-none"
              style={{
                width: p.size,
                height: p.size,
                left: `${p.left}%`,
                top: `${p.top}%`,
                background: p.color,
                opacity: p.opacity,
                animation: `particleRise ${p.dur}s linear ${p.delay}s infinite`,
              }}
            />
          ))}

          {/* ═══════ BG: FLOATING ICONS ═══════ */}
          {floatingIcons.map(({ Icon, x, y, size, delay, dur }, i) => (
            <div
              key={i}
              className="fixed pointer-events-none hidden lg:block"
              style={{
                left: `${x}%`,
                top: `${y}%`,
                animation: `iconDrift ${dur}s ease-in-out ${delay}s infinite`,
              }}
            >
              <Icon
                style={{
                  width: size,
                  height: size,
                  color: "rgba(99,102,241,.08)",
                }}
              />
            </div>
          ))}

          {/* â•â•â•â•â•â•â• BG: NEURAL LINE SVG â•â•â•â•â•â•â• */}
          <div className="fixed inset-0 pointer-events-none" aria-hidden="true">
            <svg
              className="absolute start-[6%] top-[10%] w-60 h-40 opacity-30 hidden md:block"
              viewBox="0 0 240 160"
              style={{ animation: "lineFloat 14s ease-in-out infinite" }}
            >
              <defs>
                <linearGradient id="lineGradA" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#818cf8" stopOpacity="0.6" />
                  <stop offset="60%" stopColor="#06b6d4" stopOpacity="0.5" />
                  <stop offset="100%" stopColor="#a78bfa" stopOpacity="0.4" />
                </linearGradient>
              </defs>
              <path
                d="M10 120 L70 40 L140 65 L210 15"
                stroke="url(#lineGradA)"
                strokeWidth="1.3"
                fill="none"
                strokeLinecap="round"
                strokeDasharray="420"
                style={{ animation: "lineSweep 8s linear infinite" }}
              />
              <circle cx="70" cy="40" r="3" fill="#818cf8" opacity="0.7" />
              <circle cx="140" cy="65" r="3" fill="#06b6d4" opacity="0.7" />
              <circle cx="210" cy="15" r="3" fill="#a78bfa" opacity="0.7" />
            </svg>

            <svg
              className="absolute end-[4%] top-[18%] w-72 h-52 opacity-25 hidden lg:block"
              viewBox="0 0 320 220"
              style={{ animation: "lineFloat 18s ease-in-out infinite" }}
            >
              <defs>
                <linearGradient id="lineGradB" x1="0" y1="1" x2="1" y2="0">
                  <stop offset="0%" stopColor="#06b6d4" stopOpacity="0.5" />
                  <stop offset="55%" stopColor="#818cf8" stopOpacity="0.55" />
                  <stop offset="100%" stopColor="#f472b6" stopOpacity="0.4" />
                </linearGradient>
              </defs>
              <path
                d="M10 30 C 70 110, 150 10, 230 80 S 300 160, 310 60"
                stroke="url(#lineGradB)"
                strokeWidth="1.2"
                fill="none"
                strokeLinecap="round"
                strokeDasharray="520"
                style={{ animation: "lineSweep 10s linear infinite" }}
              />
              <circle cx="10" cy="30" r="2.5" fill="#06b6d4" opacity="0.7" />
              <circle cx="230" cy="80" r="2.5" fill="#818cf8" opacity="0.7" />
              <circle cx="310" cy="60" r="2.5" fill="#f472b6" opacity="0.7" />
            </svg>

            <svg
              className="absolute start-[8%] bottom-[6%] w-72 h-52 opacity-25 hidden lg:block"
              viewBox="0 0 320 220"
              style={{ animation: "lineFloat 16s ease-in-out infinite" }}
            >
              <defs>
                <linearGradient id="lineGradC" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#a78bfa" stopOpacity="0.5" />
                  <stop offset="60%" stopColor="#818cf8" stopOpacity="0.55" />
                  <stop offset="100%" stopColor="#34d399" stopOpacity="0.35" />
                </linearGradient>
              </defs>
              <path
                d="M20 190 L90 140 L150 170 L210 120 L300 150"
                stroke="url(#lineGradC)"
                strokeWidth="1.2"
                fill="none"
                strokeLinecap="round"
                strokeDasharray="500"
                style={{ animation: "lineSweep 9s linear infinite" }}
              />
              <circle cx="90" cy="140" r="2.5" fill="#a78bfa" opacity="0.7" />
              <circle cx="210" cy="120" r="2.5" fill="#818cf8" opacity="0.7" />
              <circle cx="300" cy="150" r="2.5" fill="#34d399" opacity="0.7" />
            </svg>
          </div>
        </div>
        {/* end aria-hidden decorative wrapper */}

        {/* ═══════════════════════════════════════
            HEADER / LOGO
            ═══════════════════════════════════════ */}
        <div
          className="relative z-10 pt-5 sm:pt-6 lg:pt-8 pb-3 sm:pb-4 lg:pb-6 flex items-center justify-center"
          style={{ animation: "fadeSlideUp .6s ease-out" }}
        >
          <div
            className="relative inline-flex items-center justify-center"
            style={{ animation: "float3d 8s ease-in-out infinite" }}
          >
            {/* Ambient glow */}
            <div
              className="absolute inset-0 rounded-[1.75rem]"
              style={{
                background:
                  "conic-gradient(from 120deg,#4f46e5,#7c3aed,#06b6d4,#4f46e5)",
                filter: "blur(20px)",
                opacity: 0.55,
                animation: "breathe 4s ease-in-out infinite",
              }}
            />

            {/* Logo frame */}
            <div
              className="relative rounded-[1.25rem] p-[0.45rem]"
              style={{
                background:
                  "linear-gradient(135deg,rgba(255,255,255,.08),rgba(255,255,255,.02))",
                border: "1px solid rgba(99,102,241,.28)",
                boxShadow:
                  "0 18px 55px rgba(0,0,0,.45), inset 0 1px 0 rgba(255,255,255,.12)",
                backdropFilter: "blur(14px)",
                WebkitBackdropFilter: "blur(14px)",
              }}
            >
              {/* Inner rim */}
              <div
                className="absolute inset-1 rounded-[1rem] pointer-events-none"
                style={{
                  border: "1px solid rgba(129,140,248,.35)",
                  boxShadow: "inset 0 0 18px rgba(79,70,229,.25)",
                }}
              />

              {/* Logo plate */}
              <div
                className="relative rounded-[0.95rem] px-3 py-2 sm:px-4 sm:py-2.5 overflow-hidden"
                style={{
                  background:
                    "linear-gradient(160deg,rgba(10,8,28,.92) 0%,rgba(15,10,35,.88) 40%,rgba(8,10,24,.92) 100%)",
                  boxShadow: "inset 0 1px 0 rgba(255,255,255,.08)",
                }}
              >
                {/* Top highlight */}
                <div
                  className="absolute inset-0 pointer-events-none"
                  style={{
                    background:
                      "linear-gradient(180deg,rgba(255,255,255,.18),transparent 45%)",
                    opacity: 0.35,
                  }}
                />

                <img
                  src={loginLogo}
                  alt="School logo"
                  className="relative h-12 sm:h-14 w-auto object-contain drop-shadow-[0_10px_24px_rgba(0,0,0,.45)]"
                  style={{
                    filter: "drop-shadow(0 0 16px rgba(99,102,241,.45))",
                  }}
                />
              </div>
            </div>
          </div>
        </div>

        {/* MOBILE TAB SWITCHER */}
        <div
          className="lg:hidden relative z-10 flex items-center justify-center gap-2 px-4 sm:px-6 mb-4 sm:mb-5"
          role="tablist"
          aria-label="Authentication mode"
          style={{ animation: "fadeSlideUp .65s ease-out .1s both" }}
        >
          {(["signup", "login"] as const).map((tab) => (
            <button
              key={tab}
              onClick={() => setMobileView(tab)}
              role="tab"
              aria-selected={mobileView === tab}
              className="flex-1 py-2.5 sm:py-3 rounded-xl text-[0.65rem] sm:text-[0.72rem] font-bold uppercase tracking-[0.14em] transition-all duration-500 flex items-center justify-center gap-1.5"
              style={{
                background:
                  mobileView === tab
                    ? "linear-gradient(135deg,rgba(79,70,229,.22),rgba(124,58,237,.15))"
                    : "rgba(255,255,255,.02)",
                border: `1px solid ${
                  mobileView === tab
                    ? "rgba(99,102,241,.3)"
                    : "rgba(99,102,241,.06)"
                }`,
                color: mobileView === tab ? "#a5b4fc" : "rgba(255,255,255,.25)",
                boxShadow:
                  mobileView === tab
                    ? "0 0 22px rgba(99,102,241,.1), inset 0 1px 0 rgba(255,255,255,.03)"
                    : "none",
              }}
            >
              {tab === "signup" ? (
                <>
                  <User className="w-3 h-3" /> Create Account
                </>
              ) : (
                <>
                  <Fingerprint className="w-3 h-3" /> Sign In
                </>
              )}
            </button>
          ))}
        </div>

        {/* ═══════════════════════════════════════
            MAIN 3-COLUMN LAYOUT
            ═══════════════════════════════════════ */}
        <div className="relative z-10 flex flex-col lg:flex-row items-center lg:items-stretch justify-center gap-4 sm:gap-5 lg:gap-5 xl:gap-7 2xl:gap-10 px-4 sm:px-6 lg:px-6 xl:px-10 2xl:px-16 pb-6 sm:pb-8 max-w-375 mx-auto min-h-0">
          {/* ═══════════ LEFT: SIGN UP ═══════════ */}
          <div
            className={`w-full max-w-md lg:max-w-84 xl:max-w-92 2xl:max-w-100 shrink-0 ${
              mobileView === "signup" ? "block" : "hidden lg:block"
            }`}
          >
            <GlassCard
              tilt={signupTilt}
              refObj={signupRef}
              delay=".15s"
              borderColor="#7c3aed"
            >
              {/* Header */}
              <div className="relative mb-5 sm:mb-6 text-center">
                <div className="flex items-center justify-center gap-2 mb-3">
                  <div className="h-px w-7 sm:w-9 bg-linear-to-r from-transparent to-purple-500/30" />
                  <div
                    className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl flex items-center justify-center"
                    style={{
                      background: "rgba(124,58,237,.1)",
                      border: "1px solid rgba(124,58,237,.15)",
                      boxShadow: "0 0 16px rgba(124,58,237,.1)",
                    }}
                  >
                    <User className="w-4 h-4 text-purple-400/70" />
                  </div>
                  <div className="h-px w-7 sm:w-9 bg-linear-to-l from-transparent to-purple-500/30" />
                </div>
                <h2
                  className="text-base sm:text-lg font-bold text-white/95 mb-1"
                  style={{
                    textShadow: "0 0 28px rgba(124,58,237,.2)",
                    animation: "textGlow 4s ease-in-out infinite",
                  }}
                >
                  Create Account
                </h2>
                <p className="text-[0.68rem] sm:text-[0.72rem] text-gray-500 tracking-wide">
                  Register your neural identity
                </p>
              </div>

              <form
                data-auth-form="signup"
                aria-label="Create EduFlow Pro account"
                onSubmit={handleSignup}
                className="space-y-3.5 sm:space-y-4"
              >
                <NeoInput
                  icon={User}
                  label="Full Designation"
                  name="name"
                  type="text"
                  value={signupName}
                  onChange={setSignupName}
                  placeholder="Dr. Nova Chen"
                />
                <NeoInput
                  icon={Mail}
                  label="Neural ID"
                  name="email"
                  type="email"
                  value={signupEmail}
                  onChange={setSignupEmail}
                  placeholder="nova@academy.edu"
                />
                <NeoInput
                  icon={Lock}
                  label="Access Key"
                  name="password"
                  type="password"
                  value={signupPassword}
                  onChange={setSignupPassword}
                  placeholder="Min 6 characters"
                  showToggle
                  show={showSignupPw}
                  onToggle={() => setShowSignupPw((p) => !p)}
                />
                <NeoInput
                  icon={Shield}
                  label="Confirm Access Key"
                  name="confirm-password"
                  type="password"
                  value={signupConfirm}
                  onChange={setSignupConfirm}
                  placeholder="Re-enter key"
                  showToggle
                  show={showSignupPw}
                  onToggle={() => setShowSignupPw((p) => !p)}
                />

                {signupError && <ErrorBox msg={signupError} />}

                {signupSuccess && (
                  <div
                    role="status"
                    aria-live="polite"
                    className="p-3 rounded-xl flex items-start gap-2 text-[0.72rem] sm:text-[0.78rem]"
                    style={{
                      background: "rgba(16,185,129,.07)",
                      border: "1px solid rgba(16,185,129,.15)",
                      color: "#34d399",
                      animation: "fadeSlideUp .35s ease-out",
                      boxShadow: "0 0 16px rgba(16,185,129,.06)",
                    }}
                  >
                    <Sparkles className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                    <p>
                      Neural ID registered successfully! You may now
                      authenticate.
                    </p>
                  </div>
                )}

                <NeoButton
                  loading={signupLoading}
                  loadingText="REGISTERING"
                  text="REGISTER IDENTITY"
                  icon={ChevronRight}
                />
              </form>

              <div
                className="mt-5 pt-4 sm:pt-5 text-center"
                style={{ borderTop: "1px solid rgba(124,58,237,.06)" }}
              >
                <p className="text-[0.68rem] sm:text-[0.72rem] text-gray-500">
                  Already registered?{" "}
                  <button
                    onClick={() => setMobileView("login")}
                    className="lg:hidden font-semibold hover:text-indigo-300 transition-colors"
                    style={{ color: "#818cf8" }}
                  >
                    Sign In →
                  </button>
                  <span
                    className="hidden lg:inline font-semibold"
                    style={{
                      color: "#818cf8",
                      textShadow: "0 0 10px rgba(99,102,241,.15)",
                    }}
                  >
                    Use the login panel →
                  </span>
                </p>
              </div>
            </GlassCard>
          </div>

          {/* CENTER: 3D LEARNING SHOWCASE */}
          <div
            className="hidden lg:flex w-full max-w-72 xl:max-w-88 2xl:max-w-104 shrink-0 flex-col items-center justify-center relative"
            style={{ animation: "fadeSlideUp .85s ease-out .3s both" }}
          >
            {/* 3D Scene */}
            <div
              ref={centerRef}
              onMouseMove={centerTilt.onMove}
              onMouseLeave={centerTilt.onLeave}
              style={{ ...centerTilt.style, perspective: "1000px" }}
              className="relative w-full aspect-3/4 flex items-center justify-center"
            >
              {/* Outer orbit ring */}
              <div
                className="absolute inset-6 xl:inset-8 rounded-full pointer-events-none"
                style={{
                  border: "1px solid rgba(99,102,241,.08)",
                  animation: "orbit3d 18s linear infinite",
                  transformStyle: "preserve-3d",
                }}
              >
                {[0, 72, 144, 216, 288].map((deg) => (
                  <div
                    key={deg}
                    className="absolute w-1.5 h-1.5 xl:w-2 xl:h-2 rounded-full"
                    style={{
                      background: `hsl(${deg}, 80%, 70%)`,
                      top: "50%",
                      left: "50%",
                      transform: `rotate(${deg}deg) translateX(${typeof window !== "undefined" && window.innerWidth >= 1280 ? 100 : 70}px) translateY(-50%)`,
                      boxShadow: `0 0 8px hsla(${deg}, 80%, 70%, .5)`,
                      animation: `pulseGlow 2.5s ease-in-out ${deg / 360}s infinite`,
                    }}
                  />
                ))}
              </div>

              {/* Inner orbit ring */}
              <div
                className="absolute inset-16 xl:inset-20 rounded-full pointer-events-none"
                style={{
                  border: "1px dashed rgba(6,182,212,.06)",
                  animation: "orbitReverse 12s linear infinite",
                  transformStyle: "preserve-3d",
                }}
              />

              {/* Middle orbit ring */}
              <div
                className="absolute inset-12 xl:inset-14 rounded-full pointer-events-none"
                style={{
                  border: "1px dotted rgba(124,58,237,.05)",
                  animation: "orbit3d 25s linear infinite reverse",
                  transformStyle: "preserve-3d",
                }}
              />

              {/* Hexagonal decorations */}
              {[
                { t: "6%", l: "14%", s: 26, d: 0 },
                { t: "78%", l: "76%", s: 20, d: 2.5 },
                { t: "16%", l: "82%", s: 16, d: 5 },
                { t: "82%", l: "10%", s: 22, d: 7 },
                { t: "45%", l: "5%", s: 14, d: 3 },
              ].map((h, i) => (
                <div
                  key={i}
                  className="absolute pointer-events-none"
                  style={{
                    top: h.t,
                    left: h.l,
                    width: h.s,
                    height: h.s,
                    border: "1px solid rgba(99,102,241,.07)",
                    borderRadius: "4px",
                    transform: "rotate(45deg)",
                    animation: `iconDrift ${7 + i * 1.5}s ease-in-out ${h.d}s infinite`,
                  }}
                />
              ))}

              {/* Waveform decoration */}
              <div className="absolute bottom-8 xl:bottom-10 left-1/2 -translate-x-1/2 flex items-end gap-0.75">
                {Array.from({ length: 15 }, (_, i) => (
                  <div
                    key={i}
                    className="w-0.5 rounded-full"
                    style={{
                      background: "rgba(99,102,241,.15)",
                      animation: `waveform ${1 + Math.random() * 0.8}s ease-in-out ${i * 0.08}s infinite`,
                      height: "4px",
                    }}
                  />
                ))}
              </div>

              {/* Centre feature cards */}
              <div
                className="relative w-48 xl:w-56 2xl:w-64 h-64 xl:h-72 2xl:h-80"
                style={{ transformStyle: "preserve-3d" }}
              >
                {centerCards.map((card, idx) => {
                  const isActive = idx === activeCard;
                  const diff = idx - activeCard;
                  return (
                    <div
                      key={idx}
                      className="absolute inset-0 rounded-2xl transition-all duration-800 ease-in-out overflow-hidden"
                      style={{
                        background:
                          "linear-gradient(155deg,rgba(12,10,30,.96),rgba(18,14,40,.92),rgba(8,10,24,.96))",
                        border: `1px solid ${isActive ? `${card.color}40` : "rgba(99,102,241,.06)"}`,
                        transform: `
                          translateY(${diff * 25}px)
                          translateZ(${isActive ? 50 : -25 * Math.abs(diff)}px)
                          scale(${isActive ? 1 : 0.9 - Math.abs(diff) * 0.03})
                          rotateX(${diff * -4}deg)
                        `,
                        opacity: isActive
                          ? 1
                          : Math.max(0.2, 0.5 - Math.abs(diff) * 0.15),
                        zIndex: isActive ? 10 : 5 - Math.abs(diff),
                        boxShadow: isActive
                          ? `0 0 50px ${card.glow}, 0 25px 70px rgba(0,0,0,.55), inset 0 1px 0 rgba(255,255,255,.04)`
                          : "0 12px 35px rgba(0,0,0,.3)",
                        pointerEvents: isActive ? "auto" : "none",
                        animation: isActive
                          ? "cardEnter .7s ease-out"
                          : undefined,
                      }}
                    >
                      {/* Card glow top */}
                      <div
                        className="absolute top-0 left-1/2 -translate-x-1/2 w-3/4 h-px transition-opacity duration-700"
                        style={{
                          background: `linear-gradient(90deg,transparent,${card.color}60,transparent)`,
                          opacity: isActive ? 1 : 0,
                        }}
                      />

                      <div className="relative z-10 p-5 xl:p-6 h-full flex flex-col">
                        {/* Icon */}
                        <div
                          className="w-10 h-10 xl:w-11 xl:h-11 rounded-xl flex items-center justify-center mb-3 xl:mb-4 transition-all duration-700"
                          style={{
                            background: `linear-gradient(135deg,${card.color}18,${card.color}06)`,
                            border: `1px solid ${card.color}28`,
                            boxShadow: isActive
                              ? `0 0 22px ${card.glow}`
                              : "none",
                          }}
                        >
                          <card.icon
                            className="w-5 h-5 xl:w-5.5 xl:h-5.5 transition-all duration-700"
                            style={{
                              color: card.color,
                              filter: isActive
                                ? `drop-shadow(0 0 6px ${card.glow})`
                                : "none",
                            }}
                          />
                        </div>

                        <h3 className="text-[0.78rem] xl:text-[0.85rem] font-bold text-white/92 mb-2 leading-snug">
                          {card.title}
                        </h3>
                        <p className="text-[0.62rem] xl:text-[0.68rem] text-gray-400/80 leading-relaxed flex-1">
                          {card.desc}
                        </p>

                        {/* Stats */}
                        <div className="mt-3 flex items-center justify-between">
                          <div>
                            <div
                              className="text-sm xl:text-base font-black transition-all duration-700"
                              style={{
                                color: card.color,
                                textShadow: isActive
                                  ? `0 0 12px ${card.glow}`
                                  : "none",
                              }}
                            >
                              {card.stat}
                            </div>
                            <div className="text-[0.55rem] text-gray-500 uppercase tracking-[0.15em]">
                              {card.statLabel}
                            </div>
                          </div>
                          <Radio
                            className="w-4 h-4 transition-all duration-700"
                            style={{
                              color: isActive
                                ? card.color
                                : "rgba(99,102,241,.15)",
                              animation: isActive
                                ? "pulseGlow 2s ease-in-out infinite"
                                : "none",
                            }}
                          />
                        </div>

                        {/* Progress bar */}
                        <div
                          className="mt-2.5 h-0.75 rounded-full overflow-hidden"
                          style={{ background: `${card.color}10` }}
                        >
                          <div
                            className="h-full rounded-full transition-all duration-1200 ease-out"
                            style={{
                              width: isActive ? "100%" : "0%",
                              background: `linear-gradient(90deg,${card.color},${card.color}66)`,
                              boxShadow: isActive
                                ? `0 0 8px ${card.glow}`
                                : "none",
                            }}
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Card navigation dots */}
            <div
              className="flex gap-2.5 mt-3 xl:mt-4"
              role="tablist"
              aria-label="Feature cards"
            >
              {centerCards.map((card, i) => (
                <button
                  key={i}
                  onClick={() => setActiveCard(i)}
                  role="tab"
                  aria-selected={i === activeCard}
                  aria-label={`Show ${card.title}`}
                  className="group relative w-2.5 h-2.5 rounded-full transition-all duration-500"
                  style={{
                    background:
                      i === activeCard ? card.color : "rgba(99,102,241,.15)",
                    boxShadow:
                      i === activeCard ? `0 0 12px ${card.glow}` : "none",
                    transform: i === activeCard ? "scale(1.35)" : "scale(1)",
                  }}
                >
                  {i === activeCard && (
                    <div
                      className="absolute -inset-0.75 rounded-full"
                      style={{
                        border: `1px solid ${card.color}40`,
                        animation: "pulseGlow 2s ease-in-out infinite",
                      }}
                    />
                  )}
                </button>
              ))}
            </div>
          </div>

          {/* ═══════════ RIGHT: LOGIN ═══════════ */}
          <div
            className={`w-full max-w-md lg:max-w-84 xl:max-w-92 2xl:max-w-100 shrink-0 ${
              mobileView === "login" ? "block" : "hidden lg:block"
            }`}
          >
            <GlassCard
              tilt={loginTilt}
              refObj={loginRef}
              delay=".45s"
              borderColor="#4f46e5"
            >
              {/* Header */}
              <div className="relative mb-5 sm:mb-6 text-center">
                <div className="flex items-center justify-center gap-2 mb-3">
                  <div className="h-px w-7 sm:w-9 bg-linear-to-r from-transparent to-indigo-500/30" />
                  <div
                    className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl flex items-center justify-center"
                    style={{
                      background: "rgba(79,70,229,.1)",
                      border: "1px solid rgba(79,70,229,.15)",
                      boxShadow: "0 0 16px rgba(79,70,229,.1)",
                    }}
                  >
                    <Fingerprint className="w-4 h-4 text-indigo-400/70" />
                  </div>
                  <div className="h-px w-7 sm:w-9 bg-linear-to-l from-transparent to-indigo-500/30" />
                </div>
                <h2
                  className="text-base sm:text-lg font-bold text-white/95 mb-1"
                  style={{
                    textShadow: "0 0 28px rgba(99,102,241,.2)",
                    animation: "textGlow 4s ease-in-out infinite",
                  }}
                >
                  Identity Verification
                </h2>
                <p className="text-[0.68rem] sm:text-[0.72rem] text-gray-500 tracking-wide">
                  Authenticate to access the neural network
                </p>
              </div>

              <form
                data-auth-form="login"
                aria-label="Sign in to EduFlow Pro"
                onSubmit={handleLogin}
                className="space-y-3.5 sm:space-y-4"
              >
                <NeoInput
                  icon={Mail}
                  label="Neural ID"
                  name="email"
                  type="email"
                  value={loginEmail}
                  onChange={setLoginEmail}
                  placeholder="user@example.com"
                />
                <NeoInput
                  icon={Lock}
                  label="Access Key"
                  name="password"
                  type="password"
                  value={loginPassword}
                  onChange={setLoginPassword}
                  placeholder="••••••••••••"
                  showToggle
                  show={showLoginPw}
                  onToggle={() => setShowLoginPw((p) => !p)}
                />

                {/* Remember / Forgot */}
                <div className="flex items-center justify-between px-0.5">
                  <label className="flex items-center gap-2 cursor-pointer group">
                    <div
                      className="w-4 h-4 rounded border flex items-center justify-center transition-all"
                      style={{
                        borderColor: "rgba(99,102,241,.2)",
                        background: "rgba(99,102,241,.04)",
                      }}
                    >
                      <div className="w-1.5 h-1.5 rounded-sm bg-indigo-400/0 group-hover:bg-indigo-400/30 transition-colors" />
                    </div>
                    <span className="text-[0.62rem] sm:text-[0.65rem] text-gray-500">
                      Remember device
                    </span>
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setShowForgot(true);
                      setForgotEmail("");
                      setForgotError("");
                      setForgotSuccess(false);
                    }}
                    className="text-[0.62rem] sm:text-[0.65rem] font-semibold transition-colors hover:text-indigo-300"
                    style={{
                      color: "#818cf8",
                      textShadow: "0 0 8px rgba(99,102,241,.15)",
                    }}
                  >
                    Reset access key
                  </button>
                </div>

                {loginError && <ErrorBox msg={loginError} />}

                <NeoButton
                  loading={loginLoading}
                  loadingText="AUTHENTICATING"
                  text="INITIALIZE SESSION"
                  icon={Zap}
                />
              </form>

              <div className="mt-3 rounded-2xl border border-white/6 bg-white/3 px-3 py-2 text-[0.6rem] sm:text-[0.63rem] text-gray-400">
                <p>Local demo access is available only when demo seeding is enabled.</p>
                <p>Use provisioned school or provider credentials for production.</p>
              </div>

              {/* SSO — Google + Microsoft */}
              <div className="mt-5 sm:mt-6">
                <div className="flex items-center gap-3 mb-4">
                  <div className="flex-1 h-px bg-linear-to-r from-transparent to-indigo-500/10" />
                  <span className="text-[0.55rem] sm:text-[0.6rem] text-gray-600 uppercase tracking-[0.2em]">
                    Or continue with
                  </span>
                  <div className="flex-1 h-px bg-linear-to-l from-transparent to-indigo-500/10" />
                </div>
                <div className="flex gap-2.5 sm:gap-3">
                  {/* Google */}
                  <a
                    href="/api/auth/google"
                    className="flex-1 py-2.5 rounded-xl flex items-center justify-center gap-2 text-[0.65rem] font-semibold text-white/70 hover:text-white transition-all duration-300 hover:scale-[1.02]"
                    style={{
                      background: "rgba(255,255,255,.04)",
                      border: "1px solid rgba(255,255,255,.08)",
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.borderColor = "rgba(234,67,53,.35)";
                      e.currentTarget.style.boxShadow =
                        "0 0 18px rgba(234,67,53,.12)";
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.borderColor =
                        "rgba(255,255,255,.08)";
                      e.currentTarget.style.boxShadow = "none";
                    }}
                  >
                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      viewBox="0 0 48 48"
                      className="w-3.5 h-3.5 sm:w-4 sm:h-4"
                      aria-hidden="true"
                    >
                      <path
                        fill="#EA4335"
                        d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                      />
                      <path
                        fill="#4285F4"
                        d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                      />
                      <path
                        fill="#FBBC05"
                        d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                      />
                      <path
                        fill="#34A853"
                        d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                      />
                    </svg>
                    Google
                  </a>

                  {/* Microsoft */}
                  <a
                    href="/api/auth/microsoft"
                    className="flex-1 py-2.5 rounded-xl flex items-center justify-center gap-2 text-[0.65rem] font-semibold text-white/70 hover:text-white transition-all duration-300 hover:scale-[1.02]"
                    style={{
                      background: "rgba(255,255,255,.04)",
                      border: "1px solid rgba(255,255,255,.08)",
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.borderColor = "rgba(0,120,212,.35)";
                      e.currentTarget.style.boxShadow =
                        "0 0 18px rgba(0,120,212,.12)";
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.borderColor =
                        "rgba(255,255,255,.08)";
                      e.currentTarget.style.boxShadow = "none";
                    }}
                  >
                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      viewBox="0 0 23 23"
                      className="w-3.5 h-3.5 sm:w-4 sm:h-4"
                      aria-hidden="true"
                    >
                      <path fill="#f25022" d="M1 1h10v10H1z" />
                      <path fill="#00a4ef" d="M1 12h10v10H1z" />
                      <path fill="#7fba00" d="M12 1h10v10H12z" />
                      <path fill="#ffb900" d="M12 12h10v10H12z" />
                    </svg>
                    Microsoft
                  </a>
                </div>
              </div>

              <div
                className="mt-5 pt-4 sm:pt-5 text-center"
                style={{ borderTop: "1px solid rgba(99,102,241,.06)" }}
              >
                <p className="text-[0.68rem] sm:text-[0.72rem] text-gray-500">
                  No credentials?{" "}
                  <button
                    onClick={() => setMobileView("signup")}
                    className="lg:hidden font-semibold hover:text-indigo-300 transition-colors"
                    style={{ color: "#818cf8" }}
                  >
                    ← Create Account
                  </button>
                  <a
                    href="mailto:support@eduflow.app"
                    className="hidden lg:inline font-semibold hover:text-indigo-300 transition-colors"
                    style={{
                      color: "#818cf8",
                      textShadow: "0 0 10px rgba(99,102,241,.15)",
                    }}
                  >
                    Request Access
                  </a>
                </p>
              </div>
            </GlassCard>
          </div>
        </div>
      </main>

      {/* ═══════ FORGOT PASSWORD MODAL ═══════ */}
      {showForgot && (
        <div
          className="fixed inset-0 z-[9999] flex items-center justify-center p-4"
          style={{
            background: "rgba(3,7,18,.85)",
            backdropFilter: "blur(12px)",
          }}
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowForgot(false);
          }}
        >
          <div
            className="relative w-full max-w-md rounded-2xl p-6 sm:p-8"
            style={{
              background:
                "linear-gradient(135deg,rgba(15,12,41,.95),rgba(20,16,50,.92))",
              border: "1px solid rgba(99,102,241,.12)",
              boxShadow:
                "0 0 60px rgba(99,102,241,.08), 0 25px 60px rgba(0,0,0,.5)",
              animation: "fadeSlideUp .4s ease-out",
            }}
          >
            <div className="absolute inset-0 rounded-2xl overflow-hidden pointer-events-none">
              <div
                className="absolute -top-1/2 -start-1/2 w-[200%] h-[200%] opacity-[0.02]"
                style={{
                  background:
                    "conic-gradient(from 0deg,#4f46e5,#7c3aed,#06b6d4,#4f46e5)",
                  animation: "spinBorder 12s linear infinite",
                }}
              />
            </div>

            <div className="relative z-10">
              <div className="flex items-center gap-3 mb-5">
                <div
                  className="w-10 h-10 rounded-xl flex items-center justify-center"
                  style={{
                    background: "rgba(99,102,241,.1)",
                    border: "1px solid rgba(99,102,241,.15)",
                  }}
                >
                  <Mail className="w-5 h-5 text-indigo-400" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-white/90">
                    Reset Access Key
                  </h3>
                  <p className="text-[0.65rem] text-gray-500">
                    Enter your Neural ID to receive a reset link
                  </p>
                </div>
              </div>

              {forgotSuccess ? (
                <div
                  className="p-4 rounded-xl text-center"
                  style={{
                    background: "rgba(52,211,153,.06)",
                    border: "1px solid rgba(52,211,153,.15)",
                  }}
                >
                  <div
                    className="w-12 h-12 mx-auto mb-3 rounded-full flex items-center justify-center"
                    style={{ background: "rgba(52,211,153,.1)" }}
                  >
                    <Sparkles className="w-6 h-6 text-emerald-400" />
                  </div>
                  <p className="text-[0.78rem] text-emerald-300 font-semibold mb-1">
                    Reset link transmitted
                  </p>
                  <p className="text-[0.68rem] text-gray-400">
                    Check your inbox for the password reset instructions.
                  </p>
                  <button
                    type="button"
                    onClick={() => setShowForgot(false)}
                    className="mt-4 px-6 py-2 rounded-xl text-[0.72rem] font-semibold text-white/80 hover:text-white transition-colors"
                    style={{
                      background: "rgba(99,102,241,.12)",
                      border: "1px solid rgba(99,102,241,.15)",
                    }}
                  >
                    Return to login
                  </button>
                </div>
              ) : (
                <form
                  data-auth-form="password-reset"
                  aria-label="Reset EduFlow Pro password"
                  onSubmit={handleForgotPassword}
                  className="space-y-4"
                >
                  <NeoInput
                    icon={Mail}
                    label="Neural ID (Email)"
                    name="email"
                    type="email"
                    value={forgotEmail}
                    onChange={setForgotEmail}
                    placeholder="your@email.edu"
                  />

                  {forgotError && <ErrorBox msg={forgotError} />}

                  <div className="flex gap-3">
                    <button
                      type="button"
                      onClick={() => setShowForgot(false)}
                      className="flex-1 py-2.5 rounded-xl text-[0.72rem] font-semibold text-gray-400 hover:text-white transition-colors"
                      style={{
                        background: "rgba(255,255,255,.03)",
                        border: "1px solid rgba(255,255,255,.06)",
                      }}
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={forgotLoading || !forgotEmail}
                      className="btn-neo flex-1 py-2.5 rounded-xl text-[0.72rem] font-bold text-white flex items-center justify-center gap-2 disabled:opacity-40"
                      style={{
                        background: "linear-gradient(135deg,#4f46e5,#7c3aed)",
                        boxShadow: "0 0 22px rgba(79,70,229,.28)",
                      }}
                    >
                      {forgotLoading ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          <span>Sending...</span>
                        </>
                      ) : (
                        <>
                          <Zap className="w-3.5 h-3.5" />
                          <span>Send Reset Link</span>
                        </>
                      )}
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}

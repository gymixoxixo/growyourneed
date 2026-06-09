import { type ReactNode, useId } from "react";

export interface FooterAppIconProps {
  className?: string;
  "aria-hidden"?: boolean;
  title?: string;
}

export type FooterAppIconComponent = (props: FooterAppIconProps) => ReactNode;

interface IconShellProps extends FooterAppIconProps {
  title: string;
  from: string;
  via: string;
  to: string;
  ambient: string;
  children: (baseId: string) => ReactNode;
}

function IconShell({
  className,
  "aria-hidden": ariaHidden = true,
  title,
  from,
  via,
  to,
  ambient,
  children,
}: IconShellProps) {
  const baseId = useId().replace(/:/g, "");
  const surfaceGradientId = `${baseId}-surface`;
  const rimGradientId = `${baseId}-rim`;
  const glowGradientId = `${baseId}-glow`;
  const shadowFilterId = `${baseId}-shadow`;
  const glossGradientId = `${baseId}-gloss`;
  const titleId = `${baseId}-title`;
  const isDecorative = ariaHidden !== false;

  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      className={className}
      aria-hidden={isDecorative}
      aria-labelledby={isDecorative ? undefined : titleId}
      focusable="false"
      role={isDecorative ? undefined : "img"}
    >
      <title id={titleId}>{title}</title>
      <defs>
        <linearGradient id={surfaceGradientId} x1="10" y1="8" x2="54" y2="56">
          <stop offset="0" stopColor={from} />
          <stop offset="0.55" stopColor={via} />
          <stop offset="1" stopColor={to} />
        </linearGradient>
        <linearGradient id={rimGradientId} x1="12" y1="10" x2="50" y2="54">
          <stop offset="0" stopColor="rgba(255,255,255,0.92)" />
          <stop offset="1" stopColor="rgba(255,255,255,0.22)" />
        </linearGradient>
        <radialGradient
          id={glowGradientId}
          cx="0"
          cy="0"
          r="1"
          gradientTransform="translate(20 16) rotate(45) scale(34 28)"
        >
          <stop offset="0" stopColor={ambient} stopOpacity="0.85" />
          <stop offset="1" stopColor={ambient} stopOpacity="0" />
        </radialGradient>
        <linearGradient id={glossGradientId} x1="18" y1="12" x2="40" y2="30">
          <stop offset="0" stopColor="rgba(255,255,255,0.72)" />
          <stop offset="1" stopColor="rgba(255,255,255,0)" />
        </linearGradient>
        <filter id={shadowFilterId} x="0" y="0" width="64" height="64" filterUnits="userSpaceOnUse">
          <feDropShadow dx="0" dy="10" stdDeviation="10" floodColor="#0f172a" floodOpacity="0.22" />
          <feDropShadow dx="0" dy="3" stdDeviation="3" floodColor="#0f172a" floodOpacity="0.18" />
        </filter>
      </defs>

      <g filter={`url(#${shadowFilterId})`}>
        <rect x="6" y="6" width="52" height="52" rx="17" fill={`url(#${surfaceGradientId})`} />
        <rect
          x="7.25"
          y="7.25"
          width="49.5"
          height="49.5"
          rx="15.75"
          stroke={`url(#${rimGradientId})`}
          strokeWidth="1.5"
        />
        <ellipse cx="23" cy="18" rx="18" ry="14" fill={`url(#${glowGradientId})`} />
        <path
          d="M15 15C15 12.791 16.791 11 19 11H41C45.418 11 49 14.582 49 19V21C49 22.105 48.105 23 47 23H19C16.791 23 15 21.209 15 19V15Z"
          fill={`url(#${glossGradientId})`}
          opacity="0.7"
        />
      </g>
      {children(baseId)}
    </svg>
  );
}

export function MediaAppIcon(props: FooterAppIconProps) {
  return (
    <IconShell
      {...props}
      title={props.title ?? "Media app"}
      from="#1d4ed8"
      via="#4338ca"
      to="#0f172a"
      ambient="#67e8f9"
    >
      {(baseId) => {
        const screenGradientId = `${baseId}-screen`;
        return (
          <>
            <defs>
              <linearGradient id={screenGradientId} x1="18" y1="20" x2="46" y2="42">
                <stop offset="0" stopColor="#dbeafe" />
                <stop offset="1" stopColor="#7dd3fc" />
              </linearGradient>
            </defs>
            <rect x="16" y="18" width="32" height="22" rx="8" fill="#0f172a" fillOpacity="0.22" />
            <rect x="18" y="20" width="28" height="18" rx="6" fill={`url(#${screenGradientId})`} />
            <path d="M29 25.5L37.5 29L29 32.5V25.5Z" fill="#1e3a8a" />
            <rect
              x="22"
              y="42.5"
              width="20"
              height="3.5"
              rx="1.75"
              fill="#bfdbfe"
              fillOpacity="0.9"
            />
            <rect x="15.5" y="23.5" width="2.5" height="3.5" rx="1.25" fill="#e0f2fe" />
            <rect x="15.5" y="29.5" width="2.5" height="3.5" rx="1.25" fill="#e0f2fe" />
            <rect x="46" y="23.5" width="2.5" height="3.5" rx="1.25" fill="#e0f2fe" />
            <rect x="46" y="29.5" width="2.5" height="3.5" rx="1.25" fill="#e0f2fe" />
          </>
        );
      }}
    </IconShell>
  );
}

export function StudioAppIcon(props: FooterAppIconProps) {
  return (
    <IconShell
      {...props}
      title={props.title ?? "Studio app"}
      from="#7c3aed"
      via="#db2777"
      to="#1f2937"
      ambient="#f9a8d4"
    >
      {() => (
        <>
          <rect x="15" y="17" width="20" height="26" rx="6" fill="#fdf2f8" fillOpacity="0.78" />
          <rect x="21" y="14" width="26" height="30" rx="7" fill="#ffffff" />
          <rect x="24.5" y="18.5" width="19" height="12" rx="4" fill="#fbcfe8" />
          <circle cx="29" cy="24" r="2.8" fill="#fb7185" />
          <path d="M35 28C36.8 24.4 39.1 22.6 43.5 21.5V30H35V28Z" fill="#a78bfa" />
          <path
            d="M18 41L33 26C34.4 24.6 36.7 24.6 38.1 26C39.5 27.4 39.5 29.7 38.1 31.1L23 46.2L17 47L18 41Z"
            fill="#fde68a"
          />
          <path d="M32 27L37 32" stroke="#7c2d12" strokeWidth="2" strokeLinecap="round" />
          <path
            d="M16 28.5H20.5"
            stroke="#ffffff"
            strokeOpacity="0.7"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          <path
            d="M16 33H19"
            stroke="#ffffff"
            strokeOpacity="0.55"
            strokeWidth="2"
            strokeLinecap="round"
          />
        </>
      )}
    </IconShell>
  );
}

export function MarketAppIcon(props: FooterAppIconProps) {
  return (
    <IconShell
      {...props}
      title={props.title ?? "Market app"}
      from="#f59e0b"
      via="#fb7185"
      to="#1f2937"
      ambient="#fde68a"
    >
      {() => (
        <>
          <path
            d="M21 20.5C21 15.806 24.806 12 29.5 12H34.5C39.194 12 43 15.806 43 20.5V22H39.5V20.9C39.5 17.366 36.634 14.5 33.1 14.5H30.9C27.366 14.5 24.5 17.366 24.5 20.9V22H21V20.5Z"
            fill="#fef3c7"
          />
          <path
            d="M18 22H46L43.8 42.7C43.55 45.04 41.58 46.8 39.22 46.8H24.78C22.42 46.8 20.45 45.04 20.2 42.7L18 22Z"
            fill="#fff7ed"
          />
          <path d="M23 28.5H41" stroke="#fb7185" strokeWidth="2.4" strokeLinecap="round" />
          <path d="M23 33.5H38" stroke="#f59e0b" strokeWidth="2.4" strokeLinecap="round" />
          <path d="M23 38.5H34" stroke="#fb7185" strokeWidth="2.4" strokeLinecap="round" />
          <path d="M40.5 14.5L47 21L39 29L32.5 22.5L40.5 14.5Z" fill="#fef08a" opacity="0.94" />
          <circle cx="41" cy="20.5" r="1.6" fill="#a16207" />
        </>
      )}
    </IconShell>
  );
}

export function FoodAppIcon(props: FooterAppIconProps) {
  return (
    <IconShell
      {...props}
      title={props.title ?? "Food app"}
      from="#f97316"
      via="#ef4444"
      to="#3f1d2e"
      ambient="#fdba74"
    >
      {() => (
        <>
          <rect x="17" y="18" width="30" height="26" rx="8" fill="#fff7ed" />
          <path
            d="M24 18C24 14.686 26.686 12 30 12H34C37.314 12 40 14.686 40 18V19.5H36.5V18C36.5 16.067 34.933 14.5 33 14.5H31C29.067 14.5 27.5 16.067 27.5 18V19.5H24V18Z"
            fill="#fed7aa"
          />
          <path d="M23 28H31.5" stroke="#fb923c" strokeWidth="2.6" strokeLinecap="round" />
          <path d="M23 33H41" stroke="#ef4444" strokeWidth="2.6" strokeLinecap="round" />
          <path d="M23 38H36.5" stroke="#fb923c" strokeWidth="2.6" strokeLinecap="round" />
          <circle cx="42.5" cy="26.5" r="4.5" fill="#fde68a" />
          <path d="M42.5 22.8V30.2" stroke="#b45309" strokeWidth="1.8" strokeLinecap="round" />
          <path d="M39 26.5H46" stroke="#b45309" strokeWidth="1.8" strokeLinecap="round" />
        </>
      )}
    </IconShell>
  );
}

export function BookingAppIcon(props: FooterAppIconProps) {
  return (
    <IconShell
      {...props}
      title={props.title ?? "Booking app"}
      from="#0ea5e9"
      via="#38bdf8"
      to="#1e293b"
      ambient="#bae6fd"
    >
      {() => (
        <>
          <rect x="16" y="16" width="32" height="30" rx="9" fill="#f8fafc" fillOpacity="0.96" />
          <path
            d="M22 38C26 30 31 31 34 24C36.2 19 43 20.5 43 26C43 31.8 35.7 38.3 32.4 40.7C31.7 41.2 30.8 41.2 30.1 40.7C28.7 39.7 25.3 37.1 22 38Z"
            fill="#38bdf8"
            opacity="0.95"
          />
          <circle cx="33" cy="25.5" r="3.1" fill="#e0f2fe" />
          <path
            d="M23 27L27.5 29.3L24.5 32.2"
            stroke="#0f172a"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path d="M20.5 41.5H43.5" stroke="#94a3b8" strokeWidth="2.6" strokeLinecap="round" />
          <path d="M22 20.5H28" stroke="#7dd3fc" strokeWidth="2" strokeLinecap="round" />
        </>
      )}
    </IconShell>
  );
}

export function WalletAppIcon(props: FooterAppIconProps) {
  return (
    <IconShell
      {...props}
      title={props.title ?? "Wallet app"}
      from="#10b981"
      via="#0f766e"
      to="#1f2937"
      ambient="#6ee7b7"
    >
      {() => (
        <>
          <path
            d="M16 24C16 20.686 18.686 18 22 18H40C43.314 18 46 20.686 46 24V40C46 43.314 43.314 46 40 46H22C18.686 46 16 43.314 16 40V24Z"
            fill="#ecfdf5"
          />
          <path
            d="M18.5 22.5H39C42.59 22.5 45.5 25.41 45.5 29V34H34.5C31.462 34 29 31.538 29 28.5C29 25.462 31.462 23 34.5 23H45.5"
            fill="#34d399"
            opacity="0.95"
          />
          <circle cx="35.5" cy="28.5" r="2.8" fill="#fef3c7" />
          <rect x="20.5" y="16" width="18" height="11" rx="3.5" fill="#93c5fd" />
          <rect x="23.5" y="20" width="12" height="2.5" rx="1.25" fill="#ffffff" />
          <circle cx="24" cy="39.5" r="5.5" fill="#fde68a" />
          <path d="M24 35.8V43.2" stroke="#a16207" strokeWidth="1.9" strokeLinecap="round" />
          <path d="M21 39.5H27" stroke="#a16207" strokeWidth="1.9" strokeLinecap="round" />
        </>
      )}
    </IconShell>
  );
}

export function ReligionAppIcon(props: FooterAppIconProps) {
  return (
    <IconShell
      {...props}
      title={props.title ?? "Religion app"}
      from="#14b8a6"
      via="#0f766e"
      to="#0f172a"
      ambient="#99f6e4"
    >
      {() => (
        <>
          <path d="M17 41C17 31.611 24.611 24 34 24C43.389 24 51 31.611 51 41H17Z" fill="#ecfeff" />
          <path
            d="M24 41V31.5C24 29.567 25.567 28 27.5 28H40.5C42.433 28 44 29.567 44 31.5V41"
            fill="#99f6e4"
          />
          <path d="M30 24C30 20.686 32.686 18 36 18C39.314 18 42 20.686 42 24H30Z" fill="#ccfbf1" />
          <rect x="31" y="28" width="2.6" height="13" rx="1.3" fill="#0f766e" />
          <path
            d="M14 20C17.866 17.5 22.024 16.8 25 19.5C21.585 19.5 20 22.033 20 25C17.238 25 15 22.762 15 20C15 19.658 15.035 19.323 15.102 19H14Z"
            fill="#fde68a"
          />
          <rect x="18" y="42.5" width="28" height="2.5" rx="1.25" fill="#5eead4" />
        </>
      )}
    </IconShell>
  );
}

export function SportAppIcon(props: FooterAppIconProps) {
  return (
    <IconShell
      {...props}
      title={props.title ?? "Sport app"}
      from="#22c55e"
      via="#0ea5e9"
      to="#0f172a"
      ambient="#86efac"
    >
      {() => (
        <>
          <path
            d="M16 39C19.6 30.2 26.4 25 32 25C37.6 25 44.4 30.2 48 39L45 44H19L16 39Z"
            fill="#e0f2fe"
          />
          <path d="M21 39H43" stroke="#38bdf8" strokeWidth="2.4" strokeLinecap="round" />
          <circle cx="32" cy="28.5" r="8.5" fill="#f8fafc" />
          <path d="M32 20V37" stroke="#94a3b8" strokeWidth="1.8" strokeLinecap="round" />
          <path d="M24.5 25L39.5 32" stroke="#94a3b8" strokeWidth="1.8" strokeLinecap="round" />
          <path d="M24.5 32L39.5 25" stroke="#94a3b8" strokeWidth="1.8" strokeLinecap="round" />
          <path d="M24 45.5H40" stroke="#22c55e" strokeWidth="2.6" strokeLinecap="round" />
          <path
            d="M27 18L29.3 12H34.7L37 18"
            stroke="#fde68a"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </>
      )}
    </IconShell>
  );
}

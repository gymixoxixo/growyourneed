import type { FooterAppTone } from "./types";

export const footerAppToneClasses: Record<
  FooterAppTone,
  {
    hero: string;
    badge: string;
    pill: string;
    soft: string;
    button: string;
    iconWrap: string;
  }
> = {
  indigo: {
    hero:
      "border-indigo-100 bg-gradient-to-br from-indigo-50 via-white to-sky-50",
    badge: "border-indigo-200 bg-white/90 text-indigo-700",
    pill: "border-indigo-200 bg-indigo-50 text-indigo-700",
    soft: "border-indigo-100 bg-indigo-50/70",
    button: "bg-indigo-600 text-white hover:bg-indigo-700",
    iconWrap: "bg-indigo-600 text-white",
  },
  violet: {
    hero:
      "border-violet-100 bg-gradient-to-br from-violet-50 via-white to-fuchsia-50",
    badge: "border-violet-200 bg-white/90 text-violet-700",
    pill: "border-violet-200 bg-violet-50 text-violet-700",
    soft: "border-violet-100 bg-violet-50/70",
    button: "bg-violet-600 text-white hover:bg-violet-700",
    iconWrap: "bg-violet-600 text-white",
  },
  amber: {
    hero:
      "border-amber-100 bg-gradient-to-br from-amber-50 via-white to-orange-50",
    badge: "border-amber-200 bg-white/90 text-amber-700",
    pill: "border-amber-200 bg-amber-50 text-amber-700",
    soft: "border-amber-100 bg-amber-50/70",
    button: "bg-amber-600 text-white hover:bg-amber-700",
    iconWrap: "bg-amber-600 text-white",
  },
  rose: {
    hero:
      "border-rose-100 bg-gradient-to-br from-rose-50 via-white to-orange-50",
    badge: "border-rose-200 bg-white/90 text-rose-700",
    pill: "border-rose-200 bg-rose-50 text-rose-700",
    soft: "border-rose-100 bg-rose-50/70",
    button: "bg-rose-600 text-white hover:bg-rose-700",
    iconWrap: "bg-rose-600 text-white",
  },
  sky: {
    hero:
      "border-sky-100 bg-gradient-to-br from-sky-50 via-white to-cyan-50",
    badge: "border-sky-200 bg-white/90 text-sky-700",
    pill: "border-sky-200 bg-sky-50 text-sky-700",
    soft: "border-sky-100 bg-sky-50/70",
    button: "bg-sky-600 text-white hover:bg-sky-700",
    iconWrap: "bg-sky-600 text-white",
  },
  emerald: {
    hero:
      "border-emerald-100 bg-gradient-to-br from-emerald-50 via-white to-amber-50",
    badge: "border-emerald-200 bg-white/90 text-emerald-700",
    pill: "border-emerald-200 bg-emerald-50 text-emerald-700",
    soft: "border-emerald-100 bg-emerald-50/70",
    button: "bg-emerald-600 text-white hover:bg-emerald-700",
    iconWrap: "bg-emerald-600 text-white",
  },
};

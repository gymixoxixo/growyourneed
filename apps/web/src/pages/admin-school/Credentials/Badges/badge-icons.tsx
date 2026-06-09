import {
  Award,
  BookOpen,
  CheckCircle2,
  Flame,
  Gift,
  Heart,
  type LucideIcon,
  Medal,
  ShieldCheck,
  Sparkles,
  Star,
  Target,
  Trophy,
} from "lucide-react";

export interface BadgeIconOption {
  value: string;
  labelKey: string;
  fallbackLabel: string;
  Icon: LucideIcon;
}

export const badgeIconOptions: BadgeIconOption[] = [
  {
    value: "star",
    labelKey: "credentials.badge_icon_star",
    fallbackLabel: "Star",
    Icon: Star,
  },
  {
    value: "trophy",
    labelKey: "credentials.badge_icon_trophy",
    fallbackLabel: "Trophy",
    Icon: Trophy,
  },
  {
    value: "award",
    labelKey: "credentials.badge_icon_award",
    fallbackLabel: "Award",
    Icon: Award,
  },
  {
    value: "gift",
    labelKey: "credentials.badge_icon_gift",
    fallbackLabel: "Gift",
    Icon: Gift,
  },
  {
    value: "medal",
    labelKey: "credentials.badge_icon_medal",
    fallbackLabel: "Medal",
    Icon: Medal,
  },
  {
    value: "sparkles",
    labelKey: "credentials.badge_icon_sparkles",
    fallbackLabel: "Sparkles",
    Icon: Sparkles,
  },
  {
    value: "target",
    labelKey: "credentials.badge_icon_target",
    fallbackLabel: "Target",
    Icon: Target,
  },
  {
    value: "book-open",
    labelKey: "credentials.badge_icon_book_open",
    fallbackLabel: "Book",
    Icon: BookOpen,
  },
  {
    value: "shield-check",
    labelKey: "credentials.badge_icon_shield_check",
    fallbackLabel: "Shield",
    Icon: ShieldCheck,
  },
  {
    value: "check-circle",
    labelKey: "credentials.badge_icon_check_circle",
    fallbackLabel: "Check",
    Icon: CheckCircle2,
  },
  {
    value: "flame",
    labelKey: "credentials.badge_icon_flame",
    fallbackLabel: "Flame",
    Icon: Flame,
  },
  {
    value: "heart",
    labelKey: "credentials.badge_icon_heart",
    fallbackLabel: "Heart",
    Icon: Heart,
  },
];

function normalizeIconName(icon?: string | null) {
  return (
    icon
      ?.trim()
      .toLowerCase()
      .replace(/[\s_]+/g, "-") ?? ""
  );
}

export function resolveBadgeIcon(icon?: string | null) {
  const normalized = normalizeIconName(icon);
  return badgeIconOptions.find((option) => option.value === normalized) ?? badgeIconOptions[0];
}

export function BadgeIconGlyph({ icon, className }: { icon?: string | null; className?: string }) {
  const { Icon } = resolveBadgeIcon(icon);
  return <Icon className={className} aria-hidden="true" />;
}

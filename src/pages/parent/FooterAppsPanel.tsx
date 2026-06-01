import {
  Clapperboard,
  Headphones,
  Heart,
  PartyPopper,
  PersonStanding,
  ShoppingBag,
  type LucideIcon,
} from "lucide-react";

type ParentFooterAppId =
  | "media"
  | "studio"
  | "gamification"
  | "market"
  | "leisure"
  | "lifestyle";

const appConfig: Record<
  ParentFooterAppId,
  {
    icon: LucideIcon;
    eyebrow: string;
    description: string;
    highlights: string[];
    quickStart: string[];
  }
> = {
  media: {
    icon: Clapperboard,
    eyebrow: "Family media hub",
    description:
      "Collect class moments, school memories, and family-ready media in one private space.",
    highlights: [
      "Browse school-shared photos and short videos in a single timeline.",
      "Save favorites for quick family access before events and celebrations.",
      "Track new uploads without leaving the parent workspace.",
    ],
    quickStart: [
      "Review newly shared moments from school.",
      "Pin important albums for the week.",
      "Keep a short list of items to download later.",
    ],
  },
  studio: {
    icon: Headphones,
    eyebrow: "Creative studio",
    description:
      "Prepare recordings, voice notes, and creative assets that support school communication at home.",
    highlights: [
      "Organize media briefs, voice ideas, and production checklists.",
      "Capture a simple flow for family storytelling and school showcases.",
      "Keep reusable templates ready for recurring creative work.",
    ],
    quickStart: [
      "Start with a weekly recording checklist.",
      "Keep reusable intros and sign-off notes in one place.",
      "Track what is ready, in review, or still missing.",
    ],
  },
  gamification: {
    icon: PartyPopper,
    eyebrow: "Motivation center",
    description:
      "Turn goals and milestones into a shared motivation board for families and learners.",
    highlights: [
      "Celebrate streaks, completed tasks, and academic wins.",
      "Create a simple reward rhythm that families can follow together.",
      "Use shared progress prompts to keep momentum visible.",
    ],
    quickStart: [
      "Set one weekly family challenge.",
      "Track recent wins and upcoming targets.",
      "Add a reward idea for the next milestone.",
    ],
  },
  market: {
    icon: ShoppingBag,
    eyebrow: "Marketplace",
    description:
      "Review learning tools, kits, and school-ready items before deciding what matters most.",
    highlights: [
      "Compare items for learning, events, and daily routines.",
      "Keep a shortlist of products that match current needs.",
      "Organize next-step notes before making a purchase decision.",
    ],
    quickStart: [
      "Create a shortlist for the current month.",
      "Separate essentials from nice-to-have items.",
      "Keep family feedback beside each option.",
    ],
  },
  leisure: {
    icon: PersonStanding,
    eyebrow: "Leisure planner",
    description:
      "Coordinate downtime, outings, and low-pressure family activities around school life.",
    highlights: [
      "Keep a light queue of family activities and weekend ideas.",
      "Balance rest, enrichment, and celebration in one overview.",
      "Capture simple notes that help with planning ahead.",
    ],
    quickStart: [
      "Add three easy after-school ideas.",
      "Flag one weekend plan as the family favorite.",
      "Keep a note for what to repeat next time.",
    ],
  },
  lifestyle: {
    icon: Heart,
    eyebrow: "Lifestyle planner",
    description:
      "Bring routines, wellbeing, and household planning into the same space as school priorities.",
    highlights: [
      "Keep practical family routines visible during busy school weeks.",
      "Track wellness themes that matter for learning readiness.",
      "Collect notes for habits the family wants to improve together.",
    ],
    quickStart: [
      "Review this week's routine checkpoints.",
      "Pick one wellbeing focus for the household.",
      "Add a habit note to revisit at the end of the week.",
    ],
  },
};

export default function ParentFooterAppsPanel({
  appId,
}: {
  appId: ParentFooterAppId;
}) {
  const app = appConfig[appId];
  const Icon = app.icon;

  return (
    <div className="flex h-full flex-col gap-5 overflow-y-auto px-5 py-5">
      <section className="rounded-[1.75rem] border border-slate-200 bg-white px-6 py-6 shadow-sm">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div className="flex items-start gap-4">
            <div className="flex h-14 w-14 items-center justify-center rounded-[1.5rem] bg-slate-900 text-white shadow-sm">
              <Icon className="h-6 w-6" />
            </div>
            <div>
              <p className="text-[11px] font-black uppercase tracking-[0.18em] text-slate-400">
                {app.eyebrow}
              </p>
              <h1 className="mt-1 text-2xl font-black tracking-tight text-slate-950">
                {appId.charAt(0).toUpperCase() + appId.slice(1)}
              </h1>
              <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">
                {app.description}
              </p>
            </div>
          </div>

          <div className="rounded-[1.5rem] border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-600">
            <p className="text-[11px] font-black uppercase tracking-[0.18em] text-slate-400">
              Status
            </p>
            <p className="mt-1 font-semibold text-slate-900">
              Planning preview
            </p>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[1.05fr,0.95fr]">
        <section className="rounded-[1.75rem] border border-slate-200 bg-white px-6 py-6 shadow-sm">
          <p className="text-[11px] font-black uppercase tracking-[0.18em] text-slate-400">
            Highlights
          </p>
          <div className="mt-4 grid gap-4">
            {app.highlights.map((highlight) => (
              <div
                key={highlight}
                className="rounded-[1.35rem] border border-slate-200 bg-slate-50 px-4 py-4 text-sm leading-6 text-slate-700"
              >
                {highlight}
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-[1.75rem] border border-slate-200 bg-white px-6 py-6 shadow-sm">
          <p className="text-[11px] font-black uppercase tracking-[0.18em] text-slate-400">
            Quick Start
          </p>
          <div className="mt-4 space-y-3">
            {app.quickStart.map((step, index) => (
              <div
                key={step}
                className="flex items-start gap-3 rounded-[1.35rem] border border-slate-200 bg-white px-4 py-4"
              >
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-900 text-xs font-black text-white">
                  {index + 1}
                </div>
                <p className="text-sm leading-6 text-slate-700">{step}</p>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}

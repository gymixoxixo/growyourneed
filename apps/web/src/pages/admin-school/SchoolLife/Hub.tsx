import {
  ArrowRight,
  Award,
  BarChart,
  BookOpen,
  Calendar,
  ClipboardList,
  Clock,
  FileText,
  Flag,
  PieChart,
  Shield,
  Target,
  TrendingUp,
  Users,
} from "lucide-react";
import { motion } from "motion/react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";

interface HubCard {
  icon: React.ElementType;
  label: string;
  key: string;
  color: string;
  bgColor: string;
  borderColor: string;
  description: string;
}

const groups: Record<string, HubCard[]> = {
  "daily-life": [
    {
      icon: Calendar,
      label: "Calendar",
      key: "calendar",
      color: "text-indigo-600",
      bgColor: "bg-indigo-50",
      borderColor: "border-indigo-100",
      description: "Events, holidays & academic calendar",
    },
    {
      icon: Shield,
      label: "Discipline",
      key: "discipline",
      color: "text-rose-600",
      bgColor: "bg-rose-50",
      borderColor: "border-rose-100",
      description: "Incidents, actions & behavior tracking",
    },
    {
      icon: Users,
      label: "Visitors",
      key: "visitors",
      color: "text-sky-600",
      bgColor: "bg-sky-50",
      borderColor: "border-sky-100",
      description: "Check-in, check-out & visitor logs",
    },
    {
      icon: Clock,
      label: "Substitutions",
      key: "substitutions",
      color: "text-amber-600",
      bgColor: "bg-amber-50",
      borderColor: "border-amber-100",
      description: "Teacher substitution management",
    },
  ],
  strategic: [
    {
      icon: Target,
      label: "Objectives",
      key: "objectives",
      color: "text-emerald-600",
      bgColor: "bg-emerald-50",
      borderColor: "border-emerald-100",
      description: "Strategic goals & targets",
    },
    {
      icon: TrendingUp,
      label: "KPIs",
      key: "kpis",
      color: "text-blue-600",
      bgColor: "bg-blue-50",
      borderColor: "border-blue-100",
      description: "Key performance indicators",
    },
    {
      icon: BarChart,
      label: "Progress",
      key: "progress",
      color: "text-violet-600",
      bgColor: "bg-violet-50",
      borderColor: "border-violet-100",
      description: "Track achievement progress",
    },
    {
      icon: Flag,
      label: "Milestones",
      key: "milestones",
      color: "text-orange-600",
      bgColor: "bg-orange-50",
      borderColor: "border-orange-100",
      description: "Key milestones & deadlines",
    },
  ],
  exams: [
    {
      icon: ClipboardList,
      label: "Schedule",
      key: "schedule",
      color: "text-indigo-600",
      bgColor: "bg-indigo-50",
      borderColor: "border-indigo-100",
      description: "Exam dates & timetable",
    },
    {
      icon: BarChart,
      label: "Results",
      key: "results",
      color: "text-emerald-600",
      bgColor: "bg-emerald-50",
      borderColor: "border-emerald-100",
      description: "Exam scores & analysis",
    },
    {
      icon: FileText,
      label: "Report Cards",
      key: "report-cards",
      color: "text-sky-600",
      bgColor: "bg-sky-50",
      borderColor: "border-sky-100",
      description: "Student report card generation",
    },
  ],
  library: [
    {
      icon: BookOpen,
      label: "Books",
      key: "books",
      color: "text-amber-600",
      bgColor: "bg-amber-50",
      borderColor: "border-amber-100",
      description: "Book catalog & management",
    },
    {
      icon: Award,
      label: "Lending",
      key: "lending",
      color: "text-violet-600",
      bgColor: "bg-violet-50",
      borderColor: "border-violet-100",
      description: "Borrow, return & due tracking",
    },
    {
      icon: PieChart,
      label: "Overview",
      key: "overview",
      color: "text-emerald-600",
      bgColor: "bg-emerald-50",
      borderColor: "border-emerald-100",
      description: "Library stats & dashboard",
    },
  ],
};

const groupTitles: Record<string, string> = {
  "daily-life": "school_life.daily_life_desc",
  strategic: "school_life.strategic_desc",
  exams: "school_life.exams_desc",
  library: "school_life.library_desc",
};

const groupFallbackTitles: Record<string, string> = {
  "daily-life": "Manage daily school operations — events, discipline, visitors & substitutions.",
  strategic: "Track strategic goals, KPIs, progress & milestones.",
  exams: "Manage exam schedules, results & report cards.",
  library: "Browse books, manage lending & view library stats.",
};

interface HubProps {
  group: string;
}

export default function Hub({ group }: HubProps) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const cards = groups[group] ?? groups["daily-life"];
  const fallbackDesc = groupFallbackTitles[group] ?? "";

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="flex-1 flex flex-col min-h-0 p-4 md:p-6"
    >
      <p className="text-sm text-gray-500 mb-4 md:mb-6">
        {t(groupTitles[group] ?? "school_life.daily_life_desc", fallbackDesc)}
      </p>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4">
        {cards.map((card, idx) => (
          <motion.button
            key={card.key}
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: idx * 0.06 }}
            onClick={() => navigate(`/school-life/${card.key}`)}
            className="group text-start bg-white border border-gray-100 rounded-2xl p-4 md:p-5 shadow-[0_4px_24px_rgb(0,0,0,0.03)] hover:shadow-lg transition-all duration-300 cursor-pointer flex flex-col gap-3"
          >
            <div className="flex items-center justify-between">
              <div
                className={`p-2.5 ${card.bgColor} rounded-xl border ${card.borderColor} group-hover:scale-110 transition-transform duration-300`}
              >
                <card.icon className={`w-5 h-5 ${card.color}`} />
              </div>
              <ArrowRight className="w-4 h-4 text-gray-300 group-hover:text-gray-500 group-hover:translate-x-0.5 transition-all" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-gray-900 mb-0.5">
                {t(`subnav.${card.key}`, card.label)}
              </h3>
              <p className="text-xs text-gray-400 leading-relaxed">{card.description}</p>
            </div>
          </motion.button>
        ))}
      </div>
    </motion.div>
  );
}

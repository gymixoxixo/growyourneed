import {
  AlertTriangle,
  BookMarked,
  BookOpen,
  Loader2,
  Users,
} from "lucide-react";
import { motion } from "motion/react";
import { useTranslation } from "react-i18next";
import ErrorState from "../../../components/ErrorState";
import { useLibraryStats } from "../../../hooks/admin-school/useLibrary";

export default function Overview() {
  const { t } = useTranslation();
  const { data: stats, isLoading, isError, refetch } = useLibraryStats();

  if (isLoading)
    return (
      <div className="flex-1 flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-indigo-500 animate-spin" />
      </div>
    );
  if (isError) {
    return (
      <ErrorState
        message={t("library.stats_load_error", "Failed to load library stats.")}
        onRetry={() => {
          void refetch();
        }}
      />
    );
  }

  const cards = [
    {
      label: t("library.total_books", "Total Books"),
      value: stats?.total_books ?? 0,
      icon: BookOpen,
      gradient: "bg-indigo-50",
      hoverGradient: "group-hover:bg-indigo-100",
      iconBg: "text-indigo-600",
    },
    {
      label: t("library.currently_issued", "Currently Issued"),
      value: stats?.issued_books ?? 0,
      icon: BookMarked,
      gradient: "bg-blue-50",
      hoverGradient: "group-hover:bg-blue-100",
      iconBg: "text-blue-600",
    },
    {
      label: t("library.overdue", "Overdue"),
      value: stats?.overdue_books ?? 0,
      icon: AlertTriangle,
      gradient: "bg-red-50",
      hoverGradient: "group-hover:bg-red-100",
      iconBg: "text-red-600",
    },
    {
      label: t("library.active_members", "Active Members"),
      value: stats?.total_members ?? 0,
      icon: Users,
      gradient: "bg-emerald-50",
      hoverGradient: "group-hover:bg-emerald-100",
      iconBg: "text-emerald-600",
    },
  ];

  const tips = [
    t(
      "library.tip_books",
      "Use the Books tab to manage your catalog - add, edit, or remove books.",
    ),
    t(
      "library.tip_lending",
      "Use the Lending tab to issue books to students/staff and process returns.",
    ),
    t(
      "library.tip_fines",
      "Late returns incur an automatic fine of $1 per day.",
    ),
    t(
      "library.tip_availability",
      "Book availability is automatically updated when books are issued or returned.",
    ),
  ];

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="flex-1 flex flex-col min-h-0 p-6"
    >
      <h2 className="text-xl font-bold text-gray-900 mb-6 shrink-0">
        {t("library.overview", "Library Overview")}
      </h2>
      <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-4 mb-8">
        {cards.map((card) => (
          <div
            key={card.label}
            className="bg-white border border-gray-100 shadow-[0_8px_30px_rgb(0,0,0,0.04)] rounded-xl lg:rounded-2xl p-4 relative overflow-hidden group hover:shadow-md transition-all duration-300"
          >
            <div
              className={`absolute -top-6 -end-6 w-24 h-24 ${card.gradient} ${card.hoverGradient} rounded-full blur-2xl transition-colors duration-500 opacity-60`}
            />
            <div className="relative">
              <div className="flex items-center justify-between mb-3">
                <div className="p-2 bg-gray-50 rounded-xl border border-gray-100 group-hover:scale-110 transition-transform duration-500">
                  <card.icon className={`w-5 h-5 ${card.iconBg}`} />
                </div>
              </div>
              <p className="text-[8px] uppercase tracking-[0.15em] text-gray-400 font-bold mb-0.5">
                {card.label}
              </p>
              <p className="text-2xl font-light tracking-tighter text-gray-900">
                {card.value}
              </p>
            </div>
          </div>
        ))}
      </div>
      <div className="bg-white border border-gray-100 rounded-2xl p-6">
        <h3 className="font-semibold text-gray-900 mb-4">
          {t("library.quick_tips", "Quick Tips")}
        </h3>
        <ul className="space-y-2 text-sm text-gray-600">
          {tips.map((tip) => (
            <li key={tip} className="flex items-start gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-indigo-500 mt-1.5 shrink-0" />
              <span>{tip}</span>
            </li>
          ))}
        </ul>
      </div>
    </motion.div>
  );
}

import {
  AlertTriangle,
  BookMarked,
  BookOpen,
  Loader2,
  Users,
} from "lucide-react";
import { motion } from "motion/react";
import ErrorState from "../../../components/ErrorState";
import { useLibraryStats } from "../../../hooks/admin-school/useLibrary";

export default function Overview() {
  const { data: stats, isLoading, isError } = useLibraryStats();

  if (isLoading)
    return (
      <div className="flex-1 flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-indigo-500 animate-spin" />
      </div>
    );
  if (isError) return <ErrorState />;

  const cards = [
    {
      label: "Total Books",
      value: stats?.total_books ?? 0,
      icon: BookOpen,
      gradient: "bg-indigo-50",
      hoverGradient: "group-hover:bg-indigo-100",
      iconBg: "text-indigo-600",
    },
    {
      label: "Currently Issued",
      value: stats?.issued_books ?? 0,
      icon: BookMarked,
      gradient: "bg-blue-50",
      hoverGradient: "group-hover:bg-blue-100",
      iconBg: "text-blue-600",
    },
    {
      label: "Overdue",
      value: stats?.overdue_books ?? 0,
      icon: AlertTriangle,
      gradient: "bg-red-50",
      hoverGradient: "group-hover:bg-red-100",
      iconBg: "text-red-600",
    },
    {
      label: "Active Members",
      value: stats?.total_members ?? 0,
      icon: Users,
      gradient: "bg-emerald-50",
      hoverGradient: "group-hover:bg-emerald-100",
      iconBg: "text-emerald-600",
    },
  ];

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="flex-1 flex flex-col min-h-0 p-6"
    >
      <h2 className="text-xl font-bold text-gray-900 mb-6 shrink-0">
        Library Overview
      </h2>
      <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-4 mb-8">
        {cards.map((c) => (
          <div
            key={c.label}
            className="bg-white border border-gray-100 shadow-[0_8px_30px_rgb(0,0,0,0.04)] rounded-xl lg:rounded-2xl p-4 relative overflow-hidden group hover:shadow-md transition-all duration-300"
          >
            <div
              className={`absolute -top-6 -end-6 w-24 h-24 ${c.gradient} ${c.hoverGradient} rounded-full blur-2xl transition-colors duration-500 opacity-60`}
            />
            <div className="relative">
              <div className="flex items-center justify-between mb-3">
                <div
                  className={`p-2 bg-gray-50 rounded-xl border border-gray-100 group-hover:scale-110 transition-transform duration-500`}
                >
                  <c.icon className={`w-5 h-5 ${c.iconBg}`} />
                </div>
              </div>
              <p className="text-[8px] uppercase tracking-[0.15em] text-gray-400 font-bold mb-0.5">
                {c.label}
              </p>
              <p className="text-2xl font-light tracking-tighter text-gray-900">
                {c.value}
              </p>
            </div>
          </div>
        ))}
      </div>
      <div className="bg-white border border-gray-100 rounded-2xl p-6">
        <h3 className="font-semibold text-gray-900 mb-4">Quick Tips</h3>
        <ul className="space-y-2 text-sm text-gray-600">
          <li className="flex items-start gap-2">
            <span className="w-1.5 h-1.5 rounded-full bg-indigo-500 mt-1.5 shrink-0" />
            Use the <strong>Books</strong> tab to manage your catalog — add,
            edit, or remove books.
          </li>
          <li className="flex items-start gap-2">
            <span className="w-1.5 h-1.5 rounded-full bg-indigo-500 mt-1.5 shrink-0" />
            Use the <strong>Lending</strong> tab to issue books to
            students/staff and process returns.
          </li>
          <li className="flex items-start gap-2">
            <span className="w-1.5 h-1.5 rounded-full bg-indigo-500 mt-1.5 shrink-0" />
            Late returns incur an automatic fine of $1 per day.
          </li>
          <li className="flex items-start gap-2">
            <span className="w-1.5 h-1.5 rounded-full bg-indigo-500 mt-1.5 shrink-0" />
            Book availability is automatically updated when books are issued or
            returned.
          </li>
        </ul>
      </div>
    </motion.div>
  );
}

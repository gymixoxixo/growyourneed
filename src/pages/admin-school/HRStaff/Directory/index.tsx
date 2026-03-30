import {
  Briefcase,
  Building,
  Loader2,
  Mail,
  Search,
  Shield,
  UserCheck,
  Users,
} from "lucide-react";
import { motion } from "motion/react";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import ErrorState from "../../../../components/ErrorState";
import { useStaffDirectory } from "../../../../hooks/admin-school/useStaff";
import type { User } from "../../../../types";

export default function Directory() {
  const { t } = useTranslation();
  const [searchQuery, setSearchQuery] = useState("");
  const { data: staff, isLoading, isError } = useStaffDirectory();

  const stats = useMemo(() => {
    const all = staff ?? [];
    const admins = all.filter((s: User) => s.role === "admin").length;
    const teachers = all.filter((s: User) => s.role === "teacher").length;
    const staffCount = all.filter((s: User) => s.role === "staff").length;
    return { total: all.length, admins, teachers, staff: staffCount };
  }, [staff]);

  if (isError) return <ErrorState />;

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="flex-1 flex flex-col min-h-0 gap-4 md:gap-6 px-1 sm:px-2 md:px-4"
    >
      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 shrink-0">
        {[
          {
            label: "Total Staff",
            value: stats.total,
            icon: Users,
            from: "from-indigo-500",
            to: "to-indigo-700",
            shadow: "shadow-indigo-500/20",
          },
          {
            label: "Admins",
            value: stats.admins,
            icon: Shield,
            from: "from-purple-500",
            to: "to-purple-700",
            shadow: "shadow-purple-500/20",
          },
          {
            label: "Teachers",
            value: stats.teachers,
            icon: UserCheck,
            from: "from-emerald-500",
            to: "to-emerald-700",
            shadow: "shadow-emerald-500/20",
          },
          {
            label: "Staff",
            value: stats.staff,
            icon: Briefcase,
            from: "from-blue-500",
            to: "to-blue-700",
            shadow: "shadow-blue-500/20",
          },
        ].map((s, i) => (
          <div
            key={i}
            className={`bg-linear-to-br ${s.from} ${s.to} rounded-2xl p-5 text-white shadow-lg ${s.shadow} relative overflow-hidden`}
          >
            <div className="absolute -inset-e-4 -top-4 w-24 h-24 rounded-full bg-white/10 blur-2xl" />
            <p className="text-sm font-medium text-white/80">{s.label}</p>
            <p className="text-2xl font-bold mt-1">{s.value}</p>
            <s.icon className="absolute bottom-3 inset-e-3 w-8 h-8 text-white/20" />
          </div>
        ))}
      </div>

      {/* Content Card */}
      <div className="bg-white rounded-2xl p-6 md:p-8 shadow-sm border border-gray-100 flex flex-col min-h-0 overflow-hidden flex-1">
        <h1 className="text-xl md:text-2xl font-black text-gray-900 mb-2 shrink-0 flex items-center gap-2">
          <Building className="w-5 h-5 text-indigo-500" />{" "}
          {t("hr.staff_directory")}
        </h1>
        <p className="text-gray-500 mb-3 text-xs md:text-sm shrink-0">
          {t("hr.browse_manage")}
        </p>

        <div className="relative mb-6 shrink-0">
          <Search className="absolute inset-s-4 top-1/2 -translate-y-1/2 text-gray-400 w-5 h-5" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by name, role, or email..."
            className="w-full ps-12 pe-4 py-3 bg-gray-50 border border-gray-200 rounded-2xl focus:ring-2 focus:ring-indigo-500 outline-none"
          />
        </div>

        <div className="flex-1 overflow-y-auto">
          {isLoading ? (
            <div className="flex justify-center py-20">
              <Loader2 className="w-8 h-8 animate-spin text-indigo-500" />
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {staff
                ?.filter((person: User) => {
                  if (!searchQuery) return true;
                  const q = searchQuery.toLowerCase();
                  return (
                    (person.name || "").toLowerCase().includes(q) ||
                    (person.email || "").toLowerCase().includes(q) ||
                    (person.role || "").toLowerCase().includes(q)
                  );
                })
                .map((person: User) => (
                  <div
                    key={person.id}
                    className="p-4 border border-gray-100 rounded-2xl hover:border-indigo-200 transition-colors bg-gray-50/20"
                  >
                    <div className="flex items-center gap-4">
                      <div className="w-12 h-12 bg-indigo-100 rounded-full flex items-center justify-center text-indigo-700 font-bold uppercase">
                        {person.name?.charAt(0)}
                      </div>
                      <div>
                        <h4 className="font-bold text-gray-900">
                          {person.name}
                        </h4>
                        <p className="text-xs text-indigo-600 font-medium uppercase tracking-wider flex items-center gap-1">
                          <Briefcase className="w-3 h-3" />
                          {person.role}
                        </p>
                      </div>
                    </div>
                    <div className="mt-4 pt-4 border-t border-gray-100 flex items-center gap-2 text-gray-500 text-sm">
                      <Mail className="w-4 h-4" />
                      <span className="truncate">{person.email}</span>
                    </div>
                  </div>
                ))}
            </div>
          )}
        </div>
      </div>
    </motion.div>
  );
}

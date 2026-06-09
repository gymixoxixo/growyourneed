import {
  Briefcase,
  Building,
  Loader2,
  type LucideIcon,
  Mail,
  Search,
  UserCheck,
  Users,
} from "lucide-react";
import { motion } from "motion/react";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import type {
  AdminHrStaffDirectoryMember,
  AdminHrStaffDirectorySummary,
} from "../../../../../shared/admin-users";
import ErrorState from "../../../../components/ErrorState";
import { type SummaryChipItem, SummaryChipStrip } from "../../../../components/SummaryChipStrip";
import { useHrStaffDirectory } from "../../../../hooks/admin-school/useStaff";

interface DirectoryController {
  searchQuery: string;
  setSearchQuery: (value: string) => void;
  filteredDirectory: AdminHrStaffDirectoryMember[];
  stats: AdminHrStaffDirectorySummary;
  isLoading: boolean;
  isError: boolean;
  retryDirectory: () => void;
}

interface DirectorySummaryChipOptions {
  key: string;
  label: string;
  value: number;
  icon: LucideIcon;
  color: keyof typeof SUMMARY_COLORS;
}

function summarizeDirectory(
  directory: AdminHrStaffDirectoryMember[],
): AdminHrStaffDirectorySummary {
  return directory.reduce<AdminHrStaffDirectorySummary>(
    (summary, person) => ({
      total: summary.total + 1,
      teachers: summary.teachers + (person.role === "teacher" ? 1 : 0),
      staff: summary.staff + (person.role === "staff" ? 1 : 0),
    }),
    { total: 0, teachers: 0, staff: 0 },
  );
}

function matchesDirectorySearch(person: AdminHrStaffDirectoryMember, query: string): boolean {
  if (!query) return true;
  return (
    (person.name ?? "").toLowerCase().includes(query) ||
    person.email.toLowerCase().includes(query) ||
    person.role.toLowerCase().includes(query)
  );
}

function displayName(person: AdminHrStaffDirectoryMember): string {
  return person.name?.trim() || person.email;
}

export default function Directory() {
  const controller = useDirectoryController();
  const { t } = useTranslation();

  if (controller.isError) {
    return (
      <ErrorState
        message={t("hr.staff_directory_error", "Failed to load staff directory.")}
        onRetry={controller.retryDirectory}
      />
    );
  }

  return <DirectoryView controller={controller} />;
}

function useDirectoryController(): DirectoryController {
  const [searchQuery, setSearchQuery] = useState("");
  const { data: directory, isLoading, isError, refetch } = useHrStaffDirectory();
  const stats = useMemo(() => summarizeDirectory(directory ?? []), [directory]);
  const filteredDirectory = useMemo(() => {
    const normalizedQuery = searchQuery.trim().toLowerCase();
    return (directory ?? []).filter((person) => matchesDirectorySearch(person, normalizedQuery));
  }, [directory, searchQuery]);

  return {
    searchQuery,
    setSearchQuery,
    filteredDirectory,
    stats,
    isLoading,
    isError,
    retryDirectory: () => {
      refetch();
    },
  };
}

function DirectoryView({ controller }: { controller: DirectoryController }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="flex-1 flex flex-col min-h-0 gap-4 md:gap-6 px-1 sm:px-2 md:px-4"
    >
      <DirectorySummary stats={controller.stats} />
      <DirectoryContent controller={controller} />
    </motion.div>
  );
}

function DirectorySummary({ stats }: { stats: AdminHrStaffDirectorySummary }) {
  const summaryItems = useDirectorySummaryItems(stats);

  return <SummaryChipStrip items={summaryItems} leading={<DirectoryTitle />} />;
}

function DirectoryTitle() {
  const { t } = useTranslation();

  return (
    <div>
      <h1 className="flex items-center gap-2 text-xl md:text-2xl font-black text-gray-900">
        <Building className="h-5 w-5 text-indigo-500" />
        {t("hr.staff_directory")}
      </h1>
      <p className="mt-0.5 text-xs text-gray-500 md:text-sm">{t("hr.browse_manage")}</p>
    </div>
  );
}

function useDirectorySummaryItems(stats: AdminHrStaffDirectorySummary): SummaryChipItem[] {
  const { t } = useTranslation();

  return [
    summaryChip({
      key: "staff",
      label: t("hr.total_staff", "Total Staff"),
      value: stats.total,
      icon: Users,
      color: "indigo",
    }),
    summaryChip({
      key: "teachers",
      label: t("hr.teachers", "Teachers"),
      value: stats.teachers,
      icon: UserCheck,
      color: "emerald",
    }),
    summaryChip({
      key: "other",
      label: t("hr.staff", "Staff"),
      value: stats.staff,
      icon: Briefcase,
      color: "sky",
    }),
  ];
}

function summaryChip(options: DirectorySummaryChipOptions): SummaryChipItem {
  const colors = SUMMARY_COLORS[options.color];

  return {
    key: options.key,
    label: options.label,
    value: options.value,
    icon: options.icon,
    iconClassName: colors.icon,
    iconContainerClassName: colors.iconContainer,
    surfaceClassName: colors.surface,
  };
}

const SUMMARY_COLORS = {
  indigo: {
    icon: "text-indigo-600",
    iconContainer: "bg-indigo-50",
    surface: "ring-indigo-100",
  },
  emerald: {
    icon: "text-emerald-600",
    iconContainer: "bg-emerald-50",
    surface: "ring-emerald-100",
  },
  sky: {
    icon: "text-sky-600",
    iconContainer: "bg-sky-50",
    surface: "ring-sky-100",
  },
} as const;

function DirectoryContent({ controller }: { controller: DirectoryController }) {
  return (
    <div className="bg-white rounded-2xl p-6 md:p-8 shadow-sm border border-gray-100 flex flex-col min-h-0 overflow-hidden flex-1">
      <DirectorySearch controller={controller} />
      <DirectoryList controller={controller} />
    </div>
  );
}

function DirectorySearch({ controller }: { controller: DirectoryController }) {
  const { t } = useTranslation();

  return (
    <div className="relative mb-6 shrink-0">
      <Search className="absolute inset-s-4 top-1/2 -translate-y-1/2 text-gray-400 w-5 h-5" />
      <input
        type="text"
        value={controller.searchQuery}
        onChange={(event) => controller.setSearchQuery(event.target.value)}
        placeholder={t("hr.search_directory", "Search by name, role, or email...")}
        className="w-full ps-12 pe-4 py-3 bg-gray-50 border border-gray-200 rounded-2xl focus:ring-2 focus:ring-indigo-500 outline-none"
      />
    </div>
  );
}

function DirectoryList({ controller }: { controller: DirectoryController }) {
  const hasSearch = controller.searchQuery.trim().length > 0;

  if (controller.isLoading) {
    return <DirectoryLoading />;
  }

  if (controller.filteredDirectory.length === 0) {
    return <DirectoryEmptyState hasSearch={hasSearch} />;
  }

  return (
    <div className="flex-1 overflow-y-auto">
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {controller.filteredDirectory.map((person) => (
          <DirectoryCard key={person.id} person={person} />
        ))}
      </div>
    </div>
  );
}

function DirectoryLoading() {
  return (
    <div className="flex justify-center py-20">
      <Loader2 className="w-8 h-8 animate-spin text-indigo-500" />
    </div>
  );
}

function DirectoryEmptyState({ hasSearch }: { hasSearch: boolean }) {
  const { t } = useTranslation();

  return (
    <div className="flex min-h-80 flex-col items-center justify-center rounded-2xl border border-dashed border-gray-200 bg-gray-50/60 px-6 py-12 text-center">
      <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-white text-indigo-500 shadow-sm ring-1 ring-gray-100">
        {hasSearch ? <Search className="h-6 w-6" /> : <Users className="h-6 w-6" />}
      </div>
      <h2 className="text-base font-bold text-gray-900">
        {hasSearch
          ? t("hr.no_matching_staff", "No matching staff found")
          : t("hr.no_staff_members", "No staff members found")}
      </h2>
      <p className="mt-2 max-w-md text-sm text-gray-500">
        {hasSearch
          ? t("hr.no_matching_staff_hint", "Try a different name, email, or role search.")
          : t(
              "hr.no_staff_members_hint",
              "Teachers and staff will appear here after they are created for this school.",
            )}
      </p>
    </div>
  );
}

function DirectoryCard({ person }: { person: AdminHrStaffDirectoryMember }) {
  const { t } = useTranslation();

  return (
    <div className="p-4 border border-gray-100 rounded-2xl hover:border-indigo-200 transition-colors bg-gray-50/20">
      <div className="flex items-center gap-4">
        <div className="w-12 h-12 bg-indigo-100 rounded-full flex items-center justify-center text-indigo-700 font-bold uppercase">
          {displayName(person).charAt(0)}
        </div>
        <div className="min-w-0">
          <h4 className="truncate font-bold text-gray-900">{displayName(person)}</h4>
          <p className="flex items-center gap-1 text-xs font-medium uppercase tracking-wider text-indigo-600">
            <Briefcase className="w-3 h-3" />
            {t(`hr.role.${person.role}`, person.role)}
          </p>
        </div>
      </div>
      <div className="mt-4 pt-4 border-t border-gray-100 flex items-center gap-2 text-gray-500 text-sm">
        <Mail className="w-4 h-4 shrink-0" />
        <span className="truncate">{person.email}</span>
      </div>
    </div>
  );
}

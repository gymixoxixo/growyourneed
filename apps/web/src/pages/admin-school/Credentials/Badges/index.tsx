import {
  AlertTriangle,
  Award,
  Edit2,
  Gift,
  Loader2,
  Star,
  Trash2,
  TrendingUp,
  Trophy,
  X,
} from "lucide-react";
import { motion } from "motion/react";
import type { ReactNode } from "react";
import { useMemo, useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import ConfirmModal from "../../../../components/ConfirmModal";
import ErrorState from "../../../../components/ErrorState";
import { SummaryChipStrip } from "../../../../components/SummaryChipStrip";
import {
  type Badge,
  type BadgeAward,
  type LeaderboardEntry,
  useAwardBadge,
  useBadgeAwards,
  useBadgeLeaderboard,
  useBadges,
  useDeleteBadge,
  useDeleteBadgeAward,
} from "../../../../hooks/admin-school/useBadges";
import { useStudents } from "../../../../hooks/admin-school/useStudents";
import { BadgeIconGlyph } from "./badge-icons";
import CreateBadgeModal from "./CreateBadgeModal";

type BadgeTab = "active" | "leaderboard";

function buildSummaryItems(t: ReturnType<typeof useTranslation>["t"], badges: Badge[]) {
  return [
    {
      key: "total",
      label: t("credentials.total_badges", "Total Badges"),
      value: badges.length,
      icon: Award,
      iconClassName: "text-amber-600",
      iconContainerClassName: "bg-amber-50",
      surfaceClassName: "ring-amber-100",
    },
    {
      key: "active",
      label: t("credentials.active", "Active"),
      value: badges.length,
      icon: TrendingUp,
      iconClassName: "text-emerald-600",
      iconContainerClassName: "bg-emerald-50",
      surfaceClassName: "ring-emerald-100",
    },
    {
      key: "mode",
      label: t("credentials.gamification", "Gamification"),
      value: t("common.enabled", "Enabled"),
      icon: Star,
      iconClassName: "text-orange-600",
      iconContainerClassName: "bg-orange-50",
      surfaceClassName: "ring-orange-100",
    },
  ];
}

function useBadgeModalState() {
  const [activeTab, setActiveTab] = useState<BadgeTab>("active");
  const [showModal, setShowModal] = useState(false);
  const [editTarget, setEditTarget] = useState<Badge | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);
  const [awardBadge, setAwardBadge] = useState<Badge | null>(null);
  const [awardHistoryBadge, setAwardHistoryBadge] = useState<Badge | null>(null);
  const [deleteAwardTarget, setDeleteAwardTarget] = useState<BadgeAward | null>(null);
  const [awardStudentId, setAwardStudentId] = useState("");
  const [awardNote, setAwardNote] = useState("");
  const badgeModalOpen = showModal || editTarget !== null;
  const openCreateBadge = () => {
    setEditTarget(null);
    setShowModal(true);
  };
  const openEditBadge = (badge: Badge) => {
    setShowModal(false);
    setEditTarget(badge);
  };
  const closeBadgeModal = () => {
    setShowModal(false);
    setEditTarget(null);
  };
  const openAwardBadge = (badge: Badge) => {
    setAwardBadge(badge);
    setAwardStudentId("");
    setAwardNote("");
  };
  const closeAwardBadge = () => {
    setAwardBadge(null);
    setAwardStudentId("");
    setAwardNote("");
  };

  return {
    activeTab,
    awardBadge,
    awardHistoryBadge,
    awardNote,
    awardStudentId,
    badgeModalOpen,
    closeAwardBadge,
    closeBadgeModal,
    deleteAwardTarget,
    deleteTarget,
    editTarget,
    openAwardBadge,
    openCreateBadge,
    openEditBadge,
    setActiveTab,
    setAwardHistoryBadge,
    setAwardNote,
    setAwardStudentId,
    setDeleteAwardTarget,
    setDeleteTarget,
  };
}

function useBadgesPageModel() {
  const { t } = useTranslation();
  const modal = useBadgeModalState();
  const { data: badges = [], isLoading, isError } = useBadges();
  const leaderboardQuery = useBadgeLeaderboard();
  const studentsQuery = useStudents();
  const awardsQuery = useBadgeAwards(modal.awardHistoryBadge?.id);
  const deleteBadge = useDeleteBadge();
  const awardBadgeMutation = useAwardBadge();
  const deleteBadgeAward = useDeleteBadgeAward();
  const summaryItems = useMemo(() => buildSummaryItems(t, badges), [badges, t]);
  const noStudentsAvailable =
    !(studentsQuery.isLoading || studentsQuery.isError) && (studentsQuery.data?.length ?? 0) === 0;

  return {
    ...modal,
    awardBadgeMutation,
    awardsError: awardsQuery.isError,
    awardsLoading: awardsQuery.isLoading,
    badgeAwards: awardsQuery.data ?? [],
    badges,
    deleteBadge,
    deleteBadgeAward,
    isError,
    isLoading,
    lbError: leaderboardQuery.isError,
    lbLoading: leaderboardQuery.isLoading,
    leaderboard: leaderboardQuery.data ?? [],
    noStudentsAvailable,
    refetchAwards: awardsQuery.refetch,
    refetchLeaderboard: leaderboardQuery.refetch,
    students: studentsQuery.data ?? [],
    studentsError: studentsQuery.isError,
    studentsLoading: studentsQuery.isLoading,
    summaryItems,
    t,
  };
}

type BadgesPageModel = ReturnType<typeof useBadgesPageModel>;

export default function Badges() {
  const model = useBadgesPageModel();
  if (model.isError) return <ErrorState />;
  return <BadgesLayout model={model} />;
}

function BadgesLayout({ model }: { model: BadgesPageModel }) {
  const { badgeModalOpen, closeBadgeModal, editTarget } = model;

  return (
    <motion.div
      animate={{ opacity: 1, y: 0 }}
      className="flex min-h-0 flex-1 flex-col gap-4 px-1 sm:px-2 md:gap-6 md:px-4"
      initial={{ opacity: 0, y: 24 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
    >
      <SummaryChipStrip items={model.summaryItems} />
      <BadgeTabs model={model} />
      <BadgeContent model={model} />
      <CreateBadgeModal isOpen={badgeModalOpen} badge={editTarget} onClose={closeBadgeModal} />
      <DeleteBadgeConfirm model={model} />
      <AwardHistoryModal model={model} />
      <DeleteAwardConfirm model={model} />
      <AwardBadgeModal model={model} />
    </motion.div>
  );
}

function BadgeTabs({ model }: { model: BadgesPageModel }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <BadgeTabButton
        active={model.activeTab === "active"}
        onClick={() => model.setActiveTab("active")}
      >
        <Award className="h-4 w-4" />
        {model.t("credentials.active", "Active")}
      </BadgeTabButton>
      <BadgeTabButton active onClick={model.openCreateBadge}>
        <Star className="h-4 w-4" />
        {model.t("common.create", "Create")}
      </BadgeTabButton>
      <BadgeTabButton
        active={model.activeTab === "leaderboard"}
        onClick={() => model.setActiveTab("leaderboard")}
      >
        <Trophy className="h-4 w-4" />
        {model.t("credentials.leaderboard", "Leaderboard")}
      </BadgeTabButton>
    </div>
  );
}

function BadgeTabButton({
  active,
  children,
  onClick,
}: {
  active: boolean;
  children: ReactNode;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 font-medium text-sm transition-all ${
        active
          ? "bg-indigo-600 text-white shadow-indigo-500/25 shadow-md"
          : "border border-gray-200 bg-white text-gray-600 hover:bg-gray-100"
      }`}
      onClick={onClick}
    >
      {children}
    </button>
  );
}

function BadgeContent({ model }: { model: BadgesPageModel }) {
  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-y-auto rounded-2xl border border-gray-100 bg-white p-4 shadow-sm md:p-6 xl:p-8">
      {model.activeTab === "leaderboard" ? (
        <LeaderboardContent model={model} />
      ) : (
        <ActiveBadgesContent model={model} />
      )}
    </div>
  );
}

function LeaderboardContent({ model }: { model: BadgesPageModel }) {
  return (
    <>
      <h1 className="mb-2 shrink-0 font-black text-2xl text-gray-900 md:text-3xl">
        {model.t("credentials.leaderboard", "Leaderboard")}
      </h1>
      <p className="mb-6 shrink-0 text-gray-500 text-sm">
        {model.t("credentials.leaderboard_hint", "Students ranked by badge count")}
      </p>
      <LeaderboardState model={model} />
    </>
  );
}

function LeaderboardState({ model }: { model: BadgesPageModel }) {
  if (model.lbLoading) return <CenteredSpinner />;
  if (model.lbError)
    return (
      <RetryState
        message={model.t(
          "credentials.leaderboard_load_failed",
          "Failed to load badge leaderboard.",
        )}
        onRetry={() => retryLeaderboard(model)}
        t={model.t}
      />
    );
  if (model.leaderboard.length === 0) return <EmptyLeaderboard model={model} />;
  return <LeaderboardTable leaderboard={model.leaderboard} t={model.t} />;
}

function retryLeaderboard(model: BadgesPageModel) {
  model.refetchLeaderboard().catch(() => {
    toast.error(
      model.t("credentials.leaderboard_load_failed", "Failed to load badge leaderboard."),
    );
  });
}

function CenteredSpinner() {
  return (
    <div className="flex items-center justify-center py-20">
      <Loader2 className="h-8 w-8 animate-spin text-indigo-500" />
    </div>
  );
}

function RetryState({
  message,
  onRetry,
  t,
}: {
  message: string;
  onRetry: () => void;
  t: ReturnType<typeof useTranslation>["t"];
}) {
  return (
    <div className="flex flex-col items-center justify-center py-16 text-center">
      <AlertTriangle className="mb-3 h-10 w-10 text-rose-500" />
      <p className="font-semibold text-gray-900 text-sm">{message}</p>
      <button
        type="button"
        className="mt-4 rounded-xl bg-indigo-600 px-4 py-2 font-medium text-sm text-white hover:bg-indigo-700"
        onClick={onRetry}
      >
        {t("common.retry", "Retry")}
      </button>
    </div>
  );
}

function EmptyLeaderboard({ model }: { model: BadgesPageModel }) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center py-12 text-center">
      <Trophy className="mb-6 h-16 w-16 text-gray-200" />
      <h2 className="mb-2 font-bold text-gray-900 text-xl">
        {model.t("credentials.no_rankings", "No Rankings Yet")}
      </h2>
      <p className="max-w-md text-gray-500 text-sm">
        {model.t(
          "credentials.no_rankings_hint",
          "Award badges to students to see them appear on the leaderboard.",
        )}
      </p>
    </div>
  );
}

function LeaderboardTable({
  leaderboard,
  t,
}: {
  leaderboard: LeaderboardEntry[];
  t: ReturnType<typeof useTranslation>["t"];
}) {
  return (
    <div className="overflow-hidden rounded-2xl border border-gray-100">
      <table className="w-full border-collapse text-start">
        <thead className="sticky top-0 z-10 bg-gray-50/50">
          <tr>
            <th className="w-16 px-4 py-3 text-start font-semibold text-gray-500 text-xs uppercase tracking-wider">
              {t("credentials.rank", "Rank")}
            </th>
            <th className="px-4 py-3 text-start font-semibold text-gray-500 text-xs uppercase tracking-wider">
              {t("credentials.student", "Student")}
            </th>
            <th className="w-32 px-4 py-3 text-end font-semibold text-gray-500 text-xs uppercase tracking-wider">
              {t("credentials.badges", "Badges")}
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-50">
          {leaderboard.map((entry, index) => (
            <LeaderboardRow entry={entry} key={entry.student_id} rank={index + 1} />
          ))}
        </tbody>
      </table>
    </div>
  );
}

function LeaderboardRow({ entry, rank }: { entry: LeaderboardEntry; rank: number }) {
  return (
    <tr className="transition-colors hover:bg-gray-50/50">
      <td className="px-4 py-3">
        {rank <= 3 ? (
          <Trophy className={`h-5 w-5 ${medalColor(rank)}`} fill="currentColor" />
        ) : (
          <span className="font-semibold text-gray-400 text-sm">{rank}</span>
        )}
      </td>
      <td className="px-4 py-3">
        <div className="flex items-center gap-3">
          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-indigo-100 font-bold text-indigo-600 text-xs">
            {studentInitials(entry.student_name)}
          </div>
          <span className="font-medium text-gray-900 text-sm">{entry.student_name}</span>
        </div>
      </td>
      <td className="px-4 py-3 text-end">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-2.5 py-1 font-semibold text-amber-700 text-xs">
          <Star className="h-3 w-3 fill-amber-500 text-amber-500" />
          {entry.badge_count}
        </span>
      </td>
    </tr>
  );
}

function medalColor(rank: number) {
  if (rank === 1) return "text-yellow-500";
  if (rank === 2) return "text-gray-400";
  if (rank === 3) return "text-amber-600";
  return "text-gray-300";
}

function studentInitials(name: string) {
  return name
    .split(" ")
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

function ActiveBadgesContent({ model }: { model: BadgesPageModel }) {
  return (
    <>
      <h1 className="mb-2 shrink-0 font-black text-2xl text-gray-900 md:mb-3 md:text-3xl">
        {model.t("credentials.badges_title")}
      </h1>
      <p className="mb-6 shrink-0 text-gray-500 text-sm md:mb-8 md:text-base xl:text-lg">
        {model.t("credentials.manage_digital")}
      </p>
      {model.isLoading ? <CenteredSpinner /> : <BadgeGrid model={model} />}
    </>
  );
}

function BadgeGrid({ model }: { model: BadgesPageModel }) {
  if (model.badges.length === 0) {
    return (
      <div className="col-span-full rounded-3xl border border-dashed py-20 text-center text-gray-500 italic">
        {model.t("credentials.no_badges")}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-2 gap-6 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
      {model.badges.map((badge) => (
        <BadgeCard badge={badge} key={badge.id} model={model} />
      ))}
    </div>
  );
}

function BadgeCard({ badge, model }: { badge: Badge; model: BadgesPageModel }) {
  return (
    <div className="group relative flex flex-col items-center rounded-3xl border border-gray-100 bg-gray-50 p-6 transition-all hover:border-indigo-200">
      <BadgeCardActions badge={badge} model={model} />
      <div className="mb-4 flex h-20 w-20 items-center justify-center rounded-full bg-white shadow-sm transition-transform group-hover:scale-110">
        <BadgeIconGlyph className="h-10 w-10 text-yellow-500" icon={badge.icon} />
      </div>
      <h3 className="mb-1 text-center font-bold text-gray-900">{badge.name}</h3>
      <p className="min-h-4 text-center text-[10px] text-gray-500">{badge.description}</p>
      {badge.criteria && (
        <p className="mt-2 line-clamp-2 text-center font-medium text-[10px] text-indigo-500">
          {badge.criteria}
        </p>
      )}
    </div>
  );
}

function BadgeCardActions({ badge, model }: { badge: Badge; model: BadgesPageModel }) {
  return (
    <div className="absolute top-2 end-2 flex gap-1 opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100">
      <IconButton
        label={model.t("credentials.view_awards", "View awards")}
        onClick={() => model.setAwardHistoryBadge(badge)}
      >
        <Trophy className="h-3.5 w-3.5" />
      </IconButton>
      <IconButton
        label={model.t("credentials.award_to_student", "Award to student")}
        onClick={() => model.openAwardBadge(badge)}
      >
        <Gift className="h-3.5 w-3.5" />
      </IconButton>
      <IconButton
        label={model.t("credentials.edit_badge", "Edit Badge")}
        onClick={() => model.openEditBadge(badge)}
      >
        <Edit2 className="h-3.5 w-3.5" />
      </IconButton>
      <IconButton
        label={model.t("credentials.delete_badge", "Delete Badge")}
        onClick={() => model.setDeleteTarget(badge.id)}
      >
        <Trash2 className="h-3.5 w-3.5" />
      </IconButton>
    </div>
  );
}

function IconButton({
  children,
  label,
  onClick,
}: {
  children: ReactNode;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      className="rounded-lg p-1.5 text-gray-400 transition-colors hover:bg-indigo-50 hover:text-indigo-600"
      onClick={onClick}
      title={label}
    >
      {children}
    </button>
  );
}

function DeleteBadgeConfirm({ model }: { model: BadgesPageModel }) {
  return (
    <ConfirmModal
      confirmLabel={model.t("common.delete", "Delete")}
      isOpen={Boolean(model.deleteTarget)}
      loading={model.deleteBadge.isPending}
      message={model.t(
        "credentials.delete_badge_message",
        "Are you sure you want to delete this badge?",
      )}
      title={model.t("credentials.delete_badge", "Delete Badge")}
      variant="danger"
      onCancel={() => model.setDeleteTarget(null)}
      onConfirm={() => confirmDeleteBadge(model)}
    />
  );
}

function confirmDeleteBadge(model: BadgesPageModel) {
  if (!model.deleteTarget) return;
  model.deleteBadge.mutate(model.deleteTarget, {
    onSuccess: () => {
      model.setDeleteTarget(null);
      toast.success(model.t("credentials.badge_deleted", "Badge deleted"));
    },
    onError: (error) =>
      toast.error(
        error instanceof Error
          ? error.message
          : model.t("credentials.badge_delete_failed", "Failed to delete badge"),
      ),
  });
}

function AwardHistoryModal({ model }: { model: BadgesPageModel }) {
  const awardHistoryBadge = model.awardHistoryBadge;
  if (!awardHistoryBadge) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
      <button
        type="button"
        aria-label={model.t("common.close", "Close")}
        className="absolute inset-0 h-full w-full cursor-default"
        onClick={() => model.setAwardHistoryBadge(null)}
      />
      <div
        aria-modal="true"
        className="relative flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl"
        role="dialog"
      >
        <AwardHistoryHeader badge={awardHistoryBadge} model={model} />
        <AwardHistoryContent model={model} />
      </div>
    </div>
  );
}

function AwardHistoryHeader({ badge, model }: { badge: Badge; model: BadgesPageModel }) {
  return (
    <div className="flex items-center justify-between border-gray-100 border-b p-6">
      <div>
        <h2 className="font-bold text-gray-900 text-lg">
          {model.t("credentials.award_history", "Award History")}
        </h2>
        <p className="mt-0.5 text-gray-500 text-sm">{badge.name}</p>
      </div>
      <button
        type="button"
        aria-label={model.t("common.close", "Close")}
        className="rounded-full p-2 text-gray-400 hover:bg-gray-100 hover:text-gray-600"
        onClick={() => model.setAwardHistoryBadge(null)}
      >
        <X className="h-5 w-5" />
      </button>
    </div>
  );
}

function AwardHistoryContent({ model }: { model: BadgesPageModel }) {
  return (
    <div className="min-h-0 flex-1 overflow-y-auto p-6">
      {model.awardsLoading && <CenteredSpinner />}
      {model.awardsError && (
        <RetryState
          message={model.t("credentials.awards_load_failed", "Failed to load badge awards.")}
          onRetry={() => retryAwards(model)}
          t={model.t}
        />
      )}
      {!(model.awardsLoading || model.awardsError) && <AwardHistoryList model={model} />}
    </div>
  );
}

function retryAwards(model: BadgesPageModel) {
  model.refetchAwards().catch(() => {
    toast.error(model.t("credentials.awards_load_failed", "Failed to load badge awards."));
  });
}

function AwardHistoryList({ model }: { model: BadgesPageModel }) {
  if (model.badgeAwards.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-center">
        <Trophy className="mb-4 h-14 w-14 text-gray-200" />
        <h3 className="font-bold text-base text-gray-900">
          {model.t("credentials.no_awards", "No awards yet")}
        </h3>
        <p className="mt-2 max-w-md text-gray-500 text-sm">
          {model.t(
            "credentials.no_awards_hint",
            "Award this badge to students to build its history.",
          )}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {model.badgeAwards.map((award) => (
        <AwardHistoryRow award={award} key={award.id} model={model} />
      ))}
    </div>
  );
}

function AwardHistoryRow({ award, model }: { award: BadgeAward; model: BadgesPageModel }) {
  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-gray-100 bg-gray-50/40 p-4 sm:flex-row sm:items-start sm:justify-between">
      <div className="min-w-0">
        <h3 className="font-semibold text-gray-900">{award.student_name}</h3>
        <p className="mt-1 text-gray-500 text-xs">
          {new Date(award.created_at).toLocaleDateString()}
        </p>
        {award.note && <p className="mt-2 text-gray-600 text-sm">{award.note}</p>}
      </div>
      <button
        type="button"
        className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-rose-100 bg-white px-3 py-2 font-semibold text-rose-600 text-xs hover:bg-rose-50 disabled:opacity-50"
        disabled={model.deleteBadgeAward.isPending}
        onClick={() => model.setDeleteAwardTarget(award)}
      >
        <Trash2 className="h-3.5 w-3.5" />
        {model.t("credentials.revoke_award", "Revoke")}
      </button>
    </div>
  );
}

function DeleteAwardConfirm({ model }: { model: BadgesPageModel }) {
  return (
    <ConfirmModal
      confirmLabel={model.t("credentials.revoke_award", "Revoke")}
      isOpen={Boolean(model.deleteAwardTarget)}
      loading={model.deleteBadgeAward.isPending}
      message={model.t(
        "credentials.revoke_award_message",
        "Are you sure you want to revoke this badge award?",
      )}
      title={model.t("credentials.revoke_award", "Revoke Award")}
      variant="danger"
      onCancel={() => model.setDeleteAwardTarget(null)}
      onConfirm={() => confirmDeleteAward(model)}
    />
  );
}

function confirmDeleteAward(model: BadgesPageModel) {
  if (!model.deleteAwardTarget) return;
  const { deleteAwardTarget, deleteBadgeAward, t } = model;

  deleteBadgeAward.mutate(deleteAwardTarget.id, {
    onSuccess: () => {
      model.setDeleteAwardTarget(null);
      toast.success(t("credentials.award_revoked", "Badge award revoked"));
    },
    onError: () =>
      toast.error(t("credentials.award_revoke_failed", "Failed to revoke badge award")),
  });
}

function AwardBadgeModal({ model }: { model: BadgesPageModel }) {
  const awardBadge = model.awardBadge;
  if (!awardBadge) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
      <button
        type="button"
        aria-label={model.t("common.close", "Close")}
        className="absolute inset-0 h-full w-full cursor-default"
        onClick={model.closeAwardBadge}
      />
      <div
        aria-modal="true"
        className="relative w-full max-w-md overflow-hidden rounded-2xl bg-white shadow-2xl"
        role="dialog"
      >
        <AwardBadgeHeader badge={awardBadge} model={model} />
        <AwardBadgeForm badge={awardBadge} model={model} />
      </div>
    </div>
  );
}

function AwardBadgeHeader({ badge, model }: { badge: Badge; model: BadgesPageModel }) {
  return (
    <div className="flex items-center justify-between border-gray-100 border-b p-6">
      <h2 className="font-bold text-gray-900 text-lg">
        {model.t("credentials.award_badge", "Award Badge")} &ldquo;{badge.name}&rdquo;
      </h2>
      <button
        type="button"
        aria-label={model.t("common.close", "Close")}
        className="rounded-full p-2 text-gray-400 hover:bg-gray-100 hover:text-gray-600"
        onClick={model.closeAwardBadge}
      >
        <X className="h-5 w-5" />
      </button>
    </div>
  );
}

function AwardBadgeForm({ badge, model }: { badge: Badge; model: BadgesPageModel }) {
  return (
    <form
      className="space-y-4 p-6"
      onSubmit={(event) => {
        event.preventDefault();
        submitAwardBadge(badge, model);
      }}
    >
      <StudentAwardField model={model} />
      <AwardNoteField model={model} />
      <AwardFormActions model={model} />
    </form>
  );
}

function submitAwardBadge(badge: Badge, model: BadgesPageModel) {
  if (!model.awardStudentId) {
    toast.error(model.t("credentials.student_required", "Student is required"));
    return;
  }
  const note = model.awardNote.trim();
  model.awardBadgeMutation.mutate(
    {
      badgeId: badge.id,
      student_id: model.awardStudentId,
      note: note || undefined,
    },
    {
      onSuccess: () => {
        toast.success(model.t("credentials.badge_awarded", "Badge awarded successfully"));
        model.closeAwardBadge();
      },
      onError: () =>
        toast.error(model.t("credentials.badge_award_failed", "Failed to award badge")),
    },
  );
}

function StudentAwardField({ model }: { model: BadgesPageModel }) {
  return (
    <div>
      <label
        className="mb-1.5 block font-medium text-gray-700 text-sm"
        htmlFor="badge-award-student"
      >
        {model.t("credentials.student", "Student")} *
      </label>
      <select
        required
        className="w-full rounded-xl border border-gray-200 bg-gray-50 px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
        disabled={model.studentsLoading || model.studentsError || model.noStudentsAvailable}
        id="badge-award-student"
        onChange={(event) => model.setAwardStudentId(event.target.value)}
        value={model.awardStudentId}
      >
        <option value="">{studentSelectLabel(model)}</option>
        {model.students.map((student) => (
          <option key={student.id} value={student.id}>
            {student.name}
          </option>
        ))}
      </select>
      {model.studentsError && (
        <p className="mt-1.5 font-medium text-rose-600 text-xs">
          {model.t("credentials.student_list_failed", "Student list could not be loaded.")}
        </p>
      )}
    </div>
  );
}

function studentSelectLabel(model: BadgesPageModel) {
  if (model.studentsLoading) return model.t("credentials.loading_students", "Loading students...");
  if (model.studentsError) {
    return model.t("credentials.student_list_failed", "Student list could not be loaded.");
  }
  if (model.noStudentsAvailable) {
    return model.t("credentials.no_students_available", "No students available");
  }
  return model.t("credentials.select_student", "Select a student");
}

function AwardNoteField({ model }: { model: BadgesPageModel }) {
  return (
    <div>
      <label className="mb-1.5 block font-medium text-gray-700 text-sm" htmlFor="badge-award-note">
        {model.t("credentials.note_optional", "Note (optional)")}
      </label>
      <input
        className="w-full rounded-xl border border-gray-200 bg-gray-50 px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
        id="badge-award-note"
        onChange={(event) => model.setAwardNote(event.target.value)}
        placeholder={model.t(
          "credentials.award_note_placeholder",
          "e.g. Outstanding performance in Math",
        )}
        type="text"
        value={model.awardNote}
      />
    </div>
  );
}

function AwardFormActions({ model }: { model: BadgesPageModel }) {
  return (
    <div className="flex justify-end gap-2 pt-2">
      <button
        type="button"
        className="rounded-xl bg-gray-100 px-4 py-2.5 font-medium text-gray-700 text-sm hover:bg-gray-200"
        onClick={model.closeAwardBadge}
      >
        {model.t("common.cancel", "Cancel")}
      </button>
      <button
        type="submit"
        className="rounded-xl bg-amber-600 px-4 py-2.5 font-medium text-sm text-white hover:bg-amber-700 disabled:opacity-50"
        disabled={
          model.awardBadgeMutation.isPending ||
          model.studentsLoading ||
          model.studentsError ||
          model.noStudentsAvailable
        }
      >
        {model.awardBadgeMutation.isPending
          ? model.t("credentials.awarding_badge", "Awarding...")
          : model.t("credentials.award_badge", "Award Badge")}
      </button>
    </div>
  );
}

import {
  DollarSign,
  Edit2,
  Loader2,
  Plus,
  Trash2,
  Trophy,
  X,
} from "lucide-react";
import { motion } from "motion/react";
import { useMemo, useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import {
  adminFundraisingCampaignStatuses,
  type AdminFundraisingCampaignStatus,
} from "../../../../../shared/admin-fundraising";
import ConfirmModal from "../../../../components/ConfirmModal";
import ErrorState from "../../../../components/ErrorState";
import {
  useAddDonation,
  useCreateCampaign,
  useDeleteCampaign,
  useFundraisingCampaigns,
  useUpdateCampaign,
  type FundraisingCampaign,
} from "../../../../hooks/admin-school/useAdminFundraising";

const STATUS_STYLE: Record<AdminFundraisingCampaignStatus, string> = {
  active: "bg-green-50 text-green-700",
  completed: "bg-indigo-50 text-indigo-700",
  cancelled: "bg-gray-100 text-gray-600",
  draft: "bg-amber-50 text-amber-600",
};

function titleCase(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

function isCampaignStatus(value: string): value is AdminFundraisingCampaignStatus {
  return adminFundraisingCampaignStatuses.some((status) => status === value);
}

function getErrorMessage(error: unknown, fallback: string) {
  return error instanceof Error && error.message ? error.message : fallback;
}

function dateInputValue(value: string | null) {
  return value ? value.split("T")[0] : "";
}

function ProgressBar({ percent }: { percent: number }) {
  const progress = Math.min(Math.max(percent, 0), 100);
  return (
    <div className="w-full h-2 bg-gray-100 rounded-full overflow-hidden">
      <div
        className="h-full bg-indigo-600 rounded-full transition-all"
        style={{ width: `${progress}%` }}
      />
    </div>
  );
}

export default function Fundraising() {
  const { t } = useTranslation();
  const [statusFilter, setStatusFilter] =
    useState<AdminFundraisingCampaignStatus | "">("");
  const campaignFilters = useMemo(
    () => ({ status: statusFilter || undefined }),
    [statusFilter],
  );
  const {
    data: campaigns = [],
    isLoading,
    isError,
    refetch,
  } = useFundraisingCampaigns(campaignFilters);
  const createCampaign = useCreateCampaign();
  const updateCampaign = useUpdateCampaign();
  const deleteCampaign = useDeleteCampaign();
  const addDonation = useAddDonation();

  const [showCampaignModal, setShowCampaignModal] = useState(false);
  const [showDonationModal, setShowDonationModal] = useState(false);
  const [editTarget, setEditTarget] = useState<FundraisingCampaign | null>(null);
  const [donationTarget, setDonationTarget] =
    useState<FundraisingCampaign | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [goalAmount, setGoalAmount] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [status, setStatus] = useState<AdminFundraisingCampaignStatus>("active");

  const [donorName, setDonorName] = useState("");
  const [donorEmail, setDonorEmail] = useState("");
  const [donorAmount, setDonorAmount] = useState("");
  const [isAnonymous, setIsAnonymous] = useState(false);
  const [donationMessage, setDonationMessage] = useState("");

  const money = useMemo(
    () =>
      new Intl.NumberFormat(undefined, {
        style: "currency",
        currency: "USD",
        maximumFractionDigits: 0,
      }),
    [],
  );

  const statusLabel = (campaignStatus: AdminFundraisingCampaignStatus) =>
    t(`fundraising.status.${campaignStatus}`, titleCase(campaignStatus));

  const openCreate = () => {
    setEditTarget(null);
    setTitle("");
    setDescription("");
    setGoalAmount("");
    setStartDate("");
    setEndDate("");
    setStatus("active");
    setShowCampaignModal(true);
  };

  const openEdit = (campaign: FundraisingCampaign) => {
    setEditTarget(campaign);
    setTitle(campaign.title);
    setDescription(campaign.description ?? "");
    setGoalAmount(String(campaign.goal_amount));
    setStartDate(dateInputValue(campaign.start_date));
    setEndDate(dateInputValue(campaign.end_date));
    setStatus(campaign.status);
    setShowCampaignModal(true);
  };

  const closeCampaignModal = () => {
    setShowCampaignModal(false);
    setEditTarget(null);
  };

  const openDonation = (campaign: FundraisingCampaign) => {
    setDonationTarget(campaign);
    setDonorName("");
    setDonorEmail("");
    setDonorAmount("");
    setIsAnonymous(false);
    setDonationMessage("");
    setShowDonationModal(true);
  };

  const closeDonationModal = () => {
    setShowDonationModal(false);
    setDonationTarget(null);
  };

  const handleSaveCampaign = async () => {
    const parsedGoal = Number(goalAmount);
    if (!title.trim() || !startDate || !Number.isFinite(parsedGoal)) {
      toast.error(t("fundraising.fill_required", "Fill in all required fields"));
      return;
    }
    if (parsedGoal <= 0) {
      toast.error(
        t("fundraising.goal_amount_required", "Goal amount must be positive"),
      );
      return;
    }

    const payload = {
      title: title.trim(),
      description: description.trim() || undefined,
      goal_amount: parsedGoal,
      start_date: startDate,
      end_date: endDate || undefined,
      status,
    };

    try {
      if (editTarget) {
        await updateCampaign.mutateAsync({ id: editTarget.id, ...payload });
        toast.success(t("fundraising.updated", "Campaign updated"));
      } else {
        await createCampaign.mutateAsync(payload);
        toast.success(t("fundraising.created", "Campaign created"));
      }
      closeCampaignModal();
    } catch (error) {
      toast.error(
        getErrorMessage(
          error,
          t("fundraising.save_error", "Could not save campaign"),
        ),
      );
    }
  };

  const handleAddDonation = async () => {
    const parsedAmount = Number(donorAmount);
    if (!donationTarget || !donorName.trim() || !Number.isFinite(parsedAmount)) {
      toast.error(
        t("fundraising.donation_required", "Fill in donor name and amount"),
      );
      return;
    }
    if (parsedAmount <= 0) {
      toast.error(
        t("fundraising.donation_amount_required", "Donation must be positive"),
      );
      return;
    }

    try {
      await addDonation.mutateAsync({
        campaign_id: donationTarget.id,
        donor_name: donorName.trim(),
        donor_email: donorEmail.trim() || undefined,
        amount: parsedAmount,
        is_anonymous: isAnonymous,
        message: donationMessage.trim() || undefined,
      });
      toast.success(t("fundraising.donation_added", "Donation recorded"));
      closeDonationModal();
    } catch (error) {
      toast.error(
        getErrorMessage(
          error,
          t("fundraising.donation_error", "Could not record donation"),
        ),
      );
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) {
      return;
    }
    try {
      await deleteCampaign.mutateAsync(deleteTarget);
      toast.success(t("fundraising.deleted", "Campaign deleted"));
      setDeleteTarget(null);
    } catch (error) {
      toast.error(
        getErrorMessage(
          error,
          t("fundraising.delete_error", "Could not delete campaign"),
        ),
      );
    }
  };

  const savingCampaign = createCampaign.isPending || updateCampaign.isPending;

  if (isLoading) {
    return (
      <div className="flex justify-center py-24">
        <Loader2
          className="w-8 h-8 animate-spin text-indigo-500"
          aria-label={t("common.loading", "Loading")}
        />
      </div>
    );
  }

  if (isError) {
    return (
      <ErrorState
        message={t("fundraising.load_failed", "Failed to load campaigns")}
        onRetry={() => void refetch()}
      />
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="flex-1 p-4 md:p-6"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between mb-6">
        <div className="flex items-center gap-2">
          <Trophy className="w-5 h-5 text-indigo-600" />
          <h2 className="font-semibold text-gray-800">
            {t("fundraising.title", "Fundraising Campaigns")}
          </h2>
        </div>
        <div className="flex flex-wrap gap-2">
          <select
            value={statusFilter}
            onChange={(event) => {
              const nextValue = event.target.value;
              setStatusFilter(
                nextValue && isCampaignStatus(nextValue) ? nextValue : "",
              );
            }}
            className="rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm focus:outline-none"
          >
            <option value="">{t("common.all", "All")}</option>
            {adminFundraisingCampaignStatuses.map((campaignStatus) => (
              <option key={campaignStatus} value={campaignStatus}>
                {statusLabel(campaignStatus)}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={openCreate}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-700 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            {t("fundraising.new_campaign", "New Campaign")}
          </button>
        </div>
      </div>

      {campaigns.length === 0 ? (
        <div className="flex flex-col items-center py-20 text-gray-400 gap-2">
          <Trophy className="w-10 h-10 text-gray-200" />
          <p className="text-sm">
            {t("fundraising.no_campaigns", "No campaigns yet")}
          </p>
        </div>
      ) : (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
          {campaigns.map((campaign) => {
            const progress =
              campaign.goal_amount > 0
                ? Math.round(
                    (campaign.raised_amount / campaign.goal_amount) * 100,
                  )
                : 0;
            return (
              <div
                key={campaign.id}
                className="bg-white rounded-2xl border border-gray-100 p-5 shadow-sm flex flex-col gap-3"
              >
                <div className="flex items-start justify-between">
                  <div className="flex-1 min-w-0">
                    <h3 className="font-semibold text-gray-800 truncate">
                      {campaign.title}
                    </h3>
                    {campaign.description && (
                      <p className="text-xs text-gray-500 mt-0.5 line-clamp-2">
                        {campaign.description}
                      </p>
                    )}
                  </div>
                  <span
                    className={`ms-2 shrink-0 text-xs px-2 py-0.5 rounded-full font-medium ${STATUS_STYLE[campaign.status]}`}
                  >
                    {statusLabel(campaign.status)}
                  </span>
                </div>
                <div>
                  <div className="flex justify-between text-xs text-gray-500 mb-1">
                    <span>
                      {t("fundraising.raised", "Raised")}:{" "}
                      <strong className="text-gray-800">
                        {money.format(campaign.raised_amount)}
                      </strong>
                    </span>
                    <span>
                      {t("fundraising.goal", "Goal")}:{" "}
                      <strong className="text-gray-800">
                        {money.format(campaign.goal_amount)}
                      </strong>
                    </span>
                  </div>
                  <ProgressBar percent={progress} />
                  <p className="text-xs text-indigo-600 font-medium mt-1">
                    {progress}%
                  </p>
                </div>
                <div className="text-xs text-gray-400">
                  {new Date(campaign.start_date).toLocaleDateString()}
                  {campaign.end_date
                    ? ` - ${new Date(campaign.end_date).toLocaleDateString()}`
                    : ""}
                  <span className="ms-2">
                    {t("fundraising.donor_count", {
                      defaultValue: "{{count}} donors",
                      count: campaign.donor_count,
                    })}
                  </span>
                </div>
                <div className="flex gap-2 mt-auto pt-2 border-t border-gray-50">
                  <button
                    type="button"
                    onClick={() => openDonation(campaign)}
                    className="flex-1 py-1.5 rounded-lg text-xs font-medium bg-indigo-50 text-indigo-600 hover:bg-indigo-100 cursor-pointer flex items-center justify-center gap-1"
                  >
                    <DollarSign className="w-3.5 h-3.5" />
                    {t("fundraising.add_donation", "Add Donation")}
                  </button>
                  <button
                    type="button"
                    onClick={() => openEdit(campaign)}
                    className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-500 cursor-pointer"
                    aria-label={t("common.edit", "Edit")}
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(campaign.id)}
                    className="p-1.5 rounded-lg hover:bg-red-50 text-red-400 cursor-pointer"
                    aria-label={t("common.delete", "Delete")}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {showCampaignModal && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md">
            <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
              <h3 className="font-semibold text-gray-800">
                {editTarget
                  ? t("fundraising.edit_campaign", "Edit Campaign")
                  : t("fundraising.new_campaign", "New Campaign")}
              </h3>
              <button
                type="button"
                onClick={closeCampaignModal}
                className="text-gray-400 hover:text-gray-600 cursor-pointer"
                aria-label={t("common.close", "Close")}
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 flex flex-col gap-4">
              <div>
                <label className="text-xs font-medium text-gray-500 mb-1 block">
                  {t("fundraising.campaign_title", "Title")} *
                </label>
                <input
                  value={title}
                  onChange={(event) => setTitle(event.target.value)}
                  className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-indigo-500"
                />
              </div>
              <div>
                <label className="text-xs font-medium text-gray-500 mb-1 block">
                  {t("fundraising.description", "Description")}
                </label>
                <textarea
                  value={description}
                  onChange={(event) => setDescription(event.target.value)}
                  rows={2}
                  className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-indigo-500 resize-none"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-medium text-gray-500 mb-1 block">
                    {t("fundraising.goal_amount", "Goal Amount")} *
                  </label>
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    value={goalAmount}
                    onChange={(event) => setGoalAmount(event.target.value)}
                    className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label className="text-xs font-medium text-gray-500 mb-1 block">
                    {t("fundraising.status", "Status")}
                  </label>
                  <select
                    value={status}
                    onChange={(event) => {
                      if (isCampaignStatus(event.target.value)) {
                        setStatus(event.target.value);
                      }
                    }}
                    className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-indigo-500"
                  >
                    {adminFundraisingCampaignStatuses.map((campaignStatus) => (
                      <option key={campaignStatus} value={campaignStatus}>
                        {statusLabel(campaignStatus)}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-medium text-gray-500 mb-1 block">
                    {t("fundraising.start_date", "Start Date")} *
                  </label>
                  <input
                    type="date"
                    value={startDate}
                    onChange={(event) => setStartDate(event.target.value)}
                    className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label className="text-xs font-medium text-gray-500 mb-1 block">
                    {t("fundraising.end_date", "End Date")}
                  </label>
                  <input
                    type="date"
                    value={endDate}
                    onChange={(event) => setEndDate(event.target.value)}
                    className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-indigo-500"
                  />
                </div>
              </div>
            </div>
            <div className="flex justify-end gap-2 px-6 pb-5">
              <button
                type="button"
                onClick={closeCampaignModal}
                className="px-4 py-2 rounded-xl border border-gray-200 text-sm text-gray-600 hover:bg-gray-50 cursor-pointer"
              >
                {t("common.cancel", "Cancel")}
              </button>
              <button
                type="button"
                onClick={() => void handleSaveCampaign()}
                disabled={savingCampaign}
                className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-700 disabled:opacity-60 cursor-pointer"
              >
                {savingCampaign
                  ? t("common.saving", "Saving...")
                  : t("common.save", "Save")}
              </button>
            </div>
          </div>
        </div>
      )}

      {showDonationModal && donationTarget && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md">
            <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
              <div>
                <h3 className="font-semibold text-gray-800">
                  {t("fundraising.record_donation", "Record Donation")}
                </h3>
                <p className="text-xs text-gray-400">{donationTarget.title}</p>
              </div>
              <button
                type="button"
                onClick={closeDonationModal}
                className="text-gray-400 hover:text-gray-600 cursor-pointer"
                aria-label={t("common.close", "Close")}
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 flex flex-col gap-4">
              <div>
                <label className="text-xs font-medium text-gray-500 mb-1 block">
                  {t("fundraising.donor_name", "Donor Name")} *
                </label>
                <input
                  value={donorName}
                  onChange={(event) => setDonorName(event.target.value)}
                  className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-indigo-500"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-medium text-gray-500 mb-1 block">
                    {t("fundraising.donor_email", "Email")}
                  </label>
                  <input
                    type="email"
                    value={donorEmail}
                    onChange={(event) => setDonorEmail(event.target.value)}
                    className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label className="text-xs font-medium text-gray-500 mb-1 block">
                    {t("fundraising.amount", "Amount")} *
                  </label>
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    value={donorAmount}
                    onChange={(event) => setDonorAmount(event.target.value)}
                    className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-indigo-500"
                  />
                </div>
              </div>
              <label className="flex items-center gap-2 text-sm text-gray-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isAnonymous}
                  onChange={(event) => setIsAnonymous(event.target.checked)}
                  className="rounded"
                />
                {t("fundraising.anonymous", "Anonymous donation")}
              </label>
              <div>
                <label className="text-xs font-medium text-gray-500 mb-1 block">
                  {t("fundraising.message", "Message")}
                </label>
                <textarea
                  value={donationMessage}
                  onChange={(event) => setDonationMessage(event.target.value)}
                  rows={2}
                  className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-indigo-500 resize-none"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 px-6 pb-5">
              <button
                type="button"
                onClick={closeDonationModal}
                className="px-4 py-2 rounded-xl border border-gray-200 text-sm text-gray-600 hover:bg-gray-50 cursor-pointer"
              >
                {t("common.cancel", "Cancel")}
              </button>
              <button
                type="button"
                onClick={() => void handleAddDonation()}
                disabled={addDonation.isPending}
                className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-700 disabled:opacity-60 cursor-pointer"
              >
                {addDonation.isPending
                  ? t("common.saving", "Saving...")
                  : t("fundraising.save_donation", "Save Donation")}
              </button>
            </div>
          </div>
        </div>
      )}

      <ConfirmModal
        isOpen={!!deleteTarget}
        title={t("fundraising.confirm_delete_title", "Delete Campaign?")}
        message={t(
          "fundraising.delete_confirm",
          "Delete this campaign? This cannot be undone.",
        )}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
        loading={deleteCampaign.isPending}
      />
    </motion.div>
  );
}

import { DollarSign, Edit2, Plus, Trash2, Trophy, X } from "lucide-react";
import { useState } from "react";
import { motion } from "motion/react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import ConfirmModal from "../../../../components/ConfirmModal";
import {
  useAddDonation,
  useCreateCampaign,
  useDeleteCampaign,
  useFundraisingCampaigns,
  useUpdateCampaign,
} from "../../../../hooks/admin-school/useAdminFundraising";

interface FundraisingCampaign {
  id: string;
  title: string;
  description: string | null;
  goal_amount: number;
  raised_amount: number;
  start_date: string;
  end_date: string | null;
  status: "active" | "completed" | "cancelled" | "draft";
  progress_percent?: number;
}

const STATUS_STYLE: Record<string, string> = {
  active: "bg-green-50 text-green-700",
  completed: "bg-indigo-50 text-indigo-700",
  cancelled: "bg-gray-100 text-gray-600",
  draft: "bg-amber-50 text-amber-600",
};

function ProgressBar({ percent }: { percent: number }) {
  const p = Math.min(Math.max(percent, 0), 100);
  return (
    <div className="w-full h-2 bg-gray-100 rounded-full overflow-hidden">
      <div
        className="h-full bg-indigo-600 rounded-full transition-all"
        style={{ width: `${p}%` }}
      />
    </div>
  );
}

export default function Fundraising() {
  const { t } = useTranslation();
  const {
    data: campaigns = [],
    isLoading,
    isError,
  } = useFundraisingCampaigns();
  const createCampaign = useCreateCampaign();
  const updateCampaign = useUpdateCampaign();
  const deleteCampaign = useDeleteCampaign();
  const addDonation = useAddDonation();

  const [showCampaignModal, setShowCampaignModal] = useState(false);
  const [showDonationModal, setShowDonationModal] = useState(false);
  const [editTarget, setEditTarget] = useState<FundraisingCampaign | null>(
    null,
  );
  const [donationTarget, setDonationTarget] =
    useState<FundraisingCampaign | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [goalAmount, setGoalAmount] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [status, setStatus] = useState<FundraisingCampaign["status"]>("active");

  const [donorName, setDonorName] = useState("");
  const [donorEmail, setDonorEmail] = useState("");
  const [donorAmount, setDonorAmount] = useState("");
  const [isAnonymous, setIsAnonymous] = useState(false);
  const [donationMessage, setDonationMessage] = useState("");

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

  const openEdit = (c: FundraisingCampaign) => {
    setEditTarget(c);
    setTitle(c.title);
    setDescription(c.description ?? "");
    setGoalAmount(String(c.goal_amount));
    setStartDate(c.start_date.split("T")[0]);
    setEndDate(c.end_date?.split("T")[0] ?? "");
    setStatus(c.status);
    setShowCampaignModal(true);
  };

  const openDonation = (c: FundraisingCampaign) => {
    setDonationTarget(c);
    setDonorName("");
    setDonorEmail("");
    setDonorAmount("");
    setIsAnonymous(false);
    setDonationMessage("");
    setShowDonationModal(true);
  };

  const handleSaveCampaign = async () => {
    if (!title.trim() || !goalAmount || !startDate) {
      toast.error(
        t("fundraising.fill_required", "Fill in all required fields"),
      );
      return;
    }
    try {
      if (editTarget) {
        await updateCampaign.mutateAsync({
          id: editTarget.id,
          title: title.trim(),
          description: description || undefined,
          goal_amount: Number(goalAmount),
          start_date: startDate,
          end_date: endDate || undefined,
          status,
        });
        toast.success(t("fundraising.updated", "Campaign updated"));
      } else {
        await createCampaign.mutateAsync({
          title: title.trim(),
          description: description || undefined,
          goal_amount: Number(goalAmount),
          start_date: startDate,
          end_date: endDate || undefined,
          status,
        });
        toast.success(t("fundraising.created", "Campaign created"));
      }
      setShowCampaignModal(false);
    } catch {
      toast.error(t("fundraising.save_error", "Could not save campaign"));
    }
  };

  const handleAddDonation = async () => {
    if (!donorName.trim() || !donorAmount || !donationTarget) {
      toast.error(
        t("fundraising.donation_required", "Fill in donor name and amount"),
      );
      return;
    }
    try {
      await addDonation.mutateAsync({
        campaign_id: donationTarget.id,
        donor_name: donorName.trim(),
        donor_email: donorEmail || undefined,
        amount: Number(donorAmount),
        is_anonymous: isAnonymous,
        message: donationMessage || undefined,
      });
      toast.success(t("fundraising.donation_added", "Donation recorded"));
      setShowDonationModal(false);
    } catch {
      toast.error(t("fundraising.donation_error", "Could not record donation"));
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteCampaign.mutateAsync(deleteTarget);
      toast.success(t("fundraising.deleted", "Campaign deleted"));
      setDeleteTarget(null);
    } catch {
      toast.error(t("fundraising.delete_error", "Could not delete campaign"));
    }
  };

  return (
    <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, type: "spring", bounce: 0.18 }} className="flex-1 p-4 md:p-6">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-2">
          <Trophy className="w-5 h-5 text-indigo-600" />
          <h2 className="font-semibold text-gray-800">
            {t("fundraising.title", "Fundraising Campaigns")}
          </h2>
        </div>
        <button
          onClick={openCreate}
          className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-700 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          {t("fundraising.new_campaign", "New Campaign")}
        </button>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-24">
          <div className="w-8 h-8 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
        </div>
      ) : isError ? (
        <div className="text-center py-16 text-red-500">
          {t("errors.load_failed", "Failed to load data")}
        </div>
      ) : (campaigns as FundraisingCampaign[]).length === 0 ? (
        <div className="flex flex-col items-center py-20 text-gray-400 gap-2">
          <Trophy className="w-10 h-10 text-gray-200" />
          <p className="text-sm">
            {t("fundraising.no_campaigns", "No campaigns yet")}
          </p>
        </div>
      ) : (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
          {(campaigns as FundraisingCampaign[]).map((c) => {
            const progress =
              c.progress_percent ??
              (c.goal_amount > 0
                ? Math.round((c.raised_amount / c.goal_amount) * 100)
                : 0);
            return (
              <div
                key={c.id}
                className="bg-white rounded-2xl border border-gray-100 p-5 shadow-sm flex flex-col gap-3"
              >
                <div className="flex items-start justify-between">
                  <div className="flex-1 min-w-0">
                    <h3 className="font-semibold text-gray-800 truncate">
                      {c.title}
                    </h3>
                    {c.description && (
                      <p className="text-xs text-gray-500 mt-0.5 line-clamp-2">
                        {c.description}
                      </p>
                    )}
                  </div>
                  <span
                    className={`ms-2 shrink-0 text-xs px-2 py-0.5 rounded-full font-medium ${STATUS_STYLE[c.status] ?? ""}`}
                  >
                    {c.status}
                  </span>
                </div>
                <div>
                  <div className="flex justify-between text-xs text-gray-500 mb-1">
                    <span>
                      {t("fundraising.raised", "Raised")}:{" "}
                      <strong className="text-gray-800">
                        ${c.raised_amount.toLocaleString()}
                      </strong>
                    </span>
                    <span>
                      {t("fundraising.goal", "Goal")}:{" "}
                      <strong className="text-gray-800">
                        ${c.goal_amount.toLocaleString()}
                      </strong>
                    </span>
                  </div>
                  <ProgressBar percent={progress} />
                  <p className="text-xs text-indigo-600 font-medium mt-1">
                    {progress}%
                  </p>
                </div>
                <div className="text-xs text-gray-400">
                  {new Date(c.start_date).toLocaleDateString()}
                  {c.end_date && (
                    <> — {new Date(c.end_date).toLocaleDateString()}</>
                  )}
                </div>
                <div className="flex gap-2 mt-auto pt-2 border-t border-gray-50">
                  <button
                    onClick={() => openDonation(c)}
                    className="flex-1 py-1.5 rounded-lg text-xs font-medium bg-indigo-50 text-indigo-600 hover:bg-indigo-100 cursor-pointer flex items-center justify-center gap-1"
                  >
                    <DollarSign className="w-3.5 h-3.5" />
                    {t("fundraising.add_donation", "Add Donation")}
                  </button>
                  <button
                    onClick={() => openEdit(c)}
                    className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-500 cursor-pointer"
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => setDeleteTarget(c.id)}
                    className="p-1.5 rounded-lg hover:bg-red-50 text-red-400 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Campaign Modal */}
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
                onClick={() => setShowCampaignModal(false)}
                className="text-gray-400 hover:text-gray-600 cursor-pointer"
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
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-indigo-500"
                />
              </div>
              <div>
                <label className="text-xs font-medium text-gray-500 mb-1 block">
                  {t("fundraising.description", "Description")}
                </label>
                <textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  rows={2}
                  className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-indigo-500 resize-none"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-medium text-gray-500 mb-1 block">
                    {t("fundraising.goal_amount", "Goal Amount ($)")} *
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={goalAmount}
                    onChange={(e) => setGoalAmount(e.target.value)}
                    className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label className="text-xs font-medium text-gray-500 mb-1 block">
                    {t("fundraising.status", "Status")}
                  </label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as typeof status)}
                    className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-indigo-500"
                  >
                    {(
                      ["active", "draft", "completed", "cancelled"] as const
                    ).map((s) => (
                      <option key={s} value={s}>
                        {s.charAt(0).toUpperCase() + s.slice(1)}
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
                    onChange={(e) => setStartDate(e.target.value)}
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
                    onChange={(e) => setEndDate(e.target.value)}
                    className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-indigo-500"
                  />
                </div>
              </div>
            </div>
            <div className="flex justify-end gap-2 px-6 pb-5">
              <button
                onClick={() => setShowCampaignModal(false)}
                className="px-4 py-2 rounded-xl border border-gray-200 text-sm text-gray-600 hover:bg-gray-50 cursor-pointer"
              >
                {t("common.cancel", "Cancel")}
              </button>
              <button
                onClick={handleSaveCampaign}
                disabled={createCampaign.isPending || updateCampaign.isPending}
                className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-700 disabled:opacity-60 cursor-pointer"
              >
                {t("common.save", "Save")}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Donation Modal */}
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
                onClick={() => setShowDonationModal(false)}
                className="text-gray-400 hover:text-gray-600 cursor-pointer"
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
                  onChange={(e) => setDonorName(e.target.value)}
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
                    onChange={(e) => setDonorEmail(e.target.value)}
                    className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label className="text-xs font-medium text-gray-500 mb-1 block">
                    {t("fundraising.amount", "Amount ($)")} *
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={donorAmount}
                    onChange={(e) => setDonorAmount(e.target.value)}
                    className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-indigo-500"
                  />
                </div>
              </div>
              <label className="flex items-center gap-2 text-sm text-gray-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isAnonymous}
                  onChange={(e) => setIsAnonymous(e.target.checked)}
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
                  onChange={(e) => setDonationMessage(e.target.value)}
                  rows={2}
                  className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-indigo-500 resize-none"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 px-6 pb-5">
              <button
                onClick={() => setShowDonationModal(false)}
                className="px-4 py-2 rounded-xl border border-gray-200 text-sm text-gray-600 hover:bg-gray-50 cursor-pointer"
              >
                {t("common.cancel", "Cancel")}
              </button>
              <button
                onClick={handleAddDonation}
                disabled={addDonation.isPending}
                className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-700 disabled:opacity-60 cursor-pointer"
              >
                {t("fundraising.save_donation", "Save Donation")}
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
      />
    </motion.div>
  );
}

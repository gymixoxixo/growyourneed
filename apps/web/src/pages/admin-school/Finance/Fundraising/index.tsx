import { DollarSign, Edit2, Loader2, Plus, Trash2, Trophy, X } from "lucide-react";
import { motion } from "motion/react";
import { useMemo, useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import {
  type AdminFundraisingCampaignStatus,
  adminFundraisingCampaignStatuses,
} from "../../../../../shared/admin-fundraising";
import ConfirmModal from "../../../../components/ConfirmModal";
import ErrorState from "../../../../components/ErrorState";
import {
  type FundraisingCampaign,
  useAddDonation,
  useCreateCampaign,
  useDeleteCampaign,
  useFundraisingCampaigns,
  useUpdateCampaign,
} from "../../../../hooks/admin-school/useAdminFundraising";

const STATUS_STYLE: Record<AdminFundraisingCampaignStatus, string> = {
  active: "bg-green-50 text-green-700",
  completed: "bg-indigo-50 text-indigo-700",
  cancelled: "bg-gray-100 text-gray-600",
  draft: "bg-amber-50 text-amber-600",
};

const moneyFormatter = new Intl.NumberFormat(undefined, {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});

const campaignFieldIds = {
  title: "fundraising-campaign-title",
  description: "fundraising-campaign-description",
  goalAmount: "fundraising-campaign-goal-amount",
  status: "fundraising-campaign-status",
  startDate: "fundraising-campaign-start-date",
  endDate: "fundraising-campaign-end-date",
} as const;

const donationFieldIds = {
  donorName: "fundraising-donor-name",
  donorEmail: "fundraising-donor-email",
  donorAmount: "fundraising-donor-amount",
  isAnonymous: "fundraising-donor-anonymous",
  message: "fundraising-donor-message",
} as const;

type Translation = ReturnType<typeof useTranslation>["t"];
type StatusLabel = (status: AdminFundraisingCampaignStatus) => string;

type CampaignFormState = {
  description: string;
  endDate: string;
  goalAmount: string;
  startDate: string;
  status: AdminFundraisingCampaignStatus;
  title: string;
};

type DonationFormState = {
  donorAmount: string;
  donorEmail: string;
  donorName: string;
  isAnonymous: boolean;
  message: string;
};

const emptyCampaignForm: CampaignFormState = {
  description: "",
  endDate: "",
  goalAmount: "",
  startDate: "",
  status: "active",
  title: "",
};

const emptyDonationForm: DonationFormState = {
  donorAmount: "",
  donorEmail: "",
  donorName: "",
  isAnonymous: false,
  message: "",
};

export default function Fundraising() {
  const { t } = useTranslation();
  const [statusFilter, setStatusFilter] = useState<AdminFundraisingCampaignStatus | "">("");
  const data = useFundraisingData(statusFilter);
  const dialogs = useFundraisingDialogs();
  const actions = useFundraisingActions({ dialogs, t });
  const statusLabel = useMemo(() => getStatusLabel(t), [t]);

  if (data.isLoading) return <FundraisingLoading t={t} />;
  if (data.isError) {
    return (
      <ErrorState
        message={t("fundraising.load_failed", "Failed to load campaigns")}
        onRetry={() => data.refetch()}
      />
    );
  }

  return (
    <FundraisingView
      actions={actions}
      data={data}
      dialogs={dialogs}
      statusFilter={statusFilter}
      statusLabel={statusLabel}
      t={t}
      onStatusFilterChange={setStatusFilter}
    />
  );
}

function useFundraisingData(statusFilter: AdminFundraisingCampaignStatus | "") {
  const campaignFilters = useMemo(() => ({ status: statusFilter || undefined }), [statusFilter]);
  const query = useFundraisingCampaigns(campaignFilters);
  return {
    campaigns: query.data ?? [],
    isError: query.isError,
    isLoading: query.isLoading,
    refetch: query.refetch,
  };
}

function useFundraisingDialogs() {
  const [showCampaignModal, setShowCampaignModal] = useState(false);
  const [showDonationModal, setShowDonationModal] = useState(false);
  const [editTarget, setEditTarget] = useState<FundraisingCampaign | null>(null);
  const [donationTarget, setDonationTarget] = useState<FundraisingCampaign | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);
  const [campaignForm, setCampaignForm] = useState<CampaignFormState>(emptyCampaignForm);
  const [donationForm, setDonationForm] = useState<DonationFormState>(emptyDonationForm);

  const openCreate = () => {
    setEditTarget(null);
    setCampaignForm(emptyCampaignForm);
    setShowCampaignModal(true);
  };
  const openEdit = (campaign: FundraisingCampaign) => {
    setEditTarget(campaign);
    setCampaignForm(getCampaignForm(campaign));
    setShowCampaignModal(true);
  };
  const openDonation = (campaign: FundraisingCampaign) => {
    setDonationTarget(campaign);
    setDonationForm(emptyDonationForm);
    setShowDonationModal(true);
  };

  return {
    campaignForm,
    closeCampaignModal: () => closeCampaignModal(setShowCampaignModal, setEditTarget),
    closeDonationModal: () => closeDonationModal(setShowDonationModal, setDonationTarget),
    deleteTarget,
    donationForm,
    donationTarget,
    editTarget,
    openCreate,
    openDonation,
    openEdit,
    setCampaignField: createFieldSetter(setCampaignForm),
    setDeleteTarget,
    setDonationField: createFieldSetter(setDonationForm),
    showCampaignModal,
    showDonationModal,
  };
}

function useFundraisingActions({ dialogs, t }: { dialogs: FundraisingDialogs; t: Translation }) {
  const createCampaign = useCreateCampaign();
  const updateCampaign = useUpdateCampaign();
  const deleteCampaign = useDeleteCampaign();
  const addDonation = useAddDonation();
  const saveCampaign = async () =>
    saveCampaignRecord({ createCampaign, dialogs, t, updateCampaign });
  const addDonationRecord = async () => recordDonation({ addDonation, dialogs, t });
  const deleteCampaignRecord = async () => removeCampaign({ deleteCampaign, dialogs, t });
  return {
    addDonation: addDonationRecord,
    deleteCampaign: deleteCampaignRecord,
    isAddingDonation: addDonation.isPending,
    isDeleting: deleteCampaign.isPending,
    isSavingCampaign: createCampaign.isPending || updateCampaign.isPending,
    saveCampaign,
  };
}

type FundraisingData = ReturnType<typeof useFundraisingData>;
type FundraisingDialogs = ReturnType<typeof useFundraisingDialogs>;
type FundraisingActions = ReturnType<typeof useFundraisingActions>;

function FundraisingView(props: {
  actions: FundraisingActions;
  data: FundraisingData;
  dialogs: FundraisingDialogs;
  statusFilter: AdminFundraisingCampaignStatus | "";
  statusLabel: StatusLabel;
  t: Translation;
  onStatusFilterChange: (status: AdminFundraisingCampaignStatus | "") => void;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="flex-1 p-4 md:p-6"
    >
      <FundraisingHeader {...props} />
      <FundraisingCampaignArea {...props} />
      {props.dialogs.showCampaignModal ? <CampaignModal {...props} /> : null}
      {props.dialogs.showDonationModal && props.dialogs.donationTarget ? (
        <DonationModal {...props} />
      ) : null}
      <FundraisingDeleteConfirm actions={props.actions} dialogs={props.dialogs} t={props.t} />
    </motion.div>
  );
}

function FundraisingHeader(props: {
  dialogs: FundraisingDialogs;
  statusFilter: AdminFundraisingCampaignStatus | "";
  statusLabel: StatusLabel;
  t: Translation;
  onStatusFilterChange: (status: AdminFundraisingCampaignStatus | "") => void;
}) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between mb-6">
      <div className="flex items-center gap-2">
        <Trophy className="w-5 h-5 text-indigo-600" />
        <h2 className="font-semibold text-gray-800">
          {props.t("fundraising.title", "Fundraising Campaigns")}
        </h2>
      </div>
      <div className="flex flex-wrap gap-2">
        <FundraisingStatusFilter {...props} />
        <button
          type="button"
          onClick={props.dialogs.openCreate}
          className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-700 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          {props.t("fundraising.new_campaign", "New Campaign")}
        </button>
      </div>
    </div>
  );
}

function FundraisingStatusFilter(props: {
  statusFilter: AdminFundraisingCampaignStatus | "";
  statusLabel: StatusLabel;
  t: Translation;
  onStatusFilterChange: (status: AdminFundraisingCampaignStatus | "") => void;
}) {
  return (
    <select
      aria-label={props.t("fundraising.status_filter", "Filter campaigns by status")}
      value={props.statusFilter}
      onChange={(event) => props.onStatusFilterChange(getStatusFilterValue(event.target.value))}
      className="rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm focus:outline-none"
    >
      <option value="">{props.t("common.all", "All")}</option>
      {adminFundraisingCampaignStatuses.map((status) => (
        <option key={status} value={status}>
          {props.statusLabel(status)}
        </option>
      ))}
    </select>
  );
}

function FundraisingCampaignArea(props: {
  actions: FundraisingActions;
  data: FundraisingData;
  dialogs: FundraisingDialogs;
  statusLabel: StatusLabel;
  t: Translation;
}) {
  if (props.data.campaigns.length === 0) return <FundraisingEmpty t={props.t} />;
  return (
    <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
      {props.data.campaigns.map((campaign) => (
        <CampaignCard key={campaign.id} campaign={campaign} {...props} />
      ))}
    </div>
  );
}

function FundraisingEmpty({ t }: { t: Translation }) {
  return (
    <div className="flex flex-col items-center py-20 text-gray-400 gap-2">
      <Trophy className="w-10 h-10 text-gray-200" />
      <p className="text-sm">{t("fundraising.no_campaigns", "No campaigns yet")}</p>
    </div>
  );
}

function CampaignCard(props: {
  campaign: FundraisingCampaign;
  dialogs: FundraisingDialogs;
  statusLabel: StatusLabel;
  t: Translation;
}) {
  const progress = getCampaignProgress(props.campaign);
  return (
    <div className="bg-white rounded-2xl border border-gray-100 p-5 shadow-sm flex flex-col gap-3">
      <CampaignCardHeader campaign={props.campaign} statusLabel={props.statusLabel} />
      <CampaignProgress campaign={props.campaign} progress={progress} t={props.t} />
      <CampaignCardMeta campaign={props.campaign} t={props.t} />
      <CampaignCardActions campaign={props.campaign} dialogs={props.dialogs} t={props.t} />
    </div>
  );
}

function CampaignCardHeader({
  campaign,
  statusLabel,
}: {
  campaign: FundraisingCampaign;
  statusLabel: StatusLabel;
}) {
  return (
    <div className="flex items-start justify-between">
      <div className="flex-1 min-w-0">
        <h3 className="font-semibold text-gray-800 truncate">{campaign.title}</h3>
        {campaign.description ? (
          <p className="text-xs text-gray-500 mt-0.5 line-clamp-2">{campaign.description}</p>
        ) : null}
      </div>
      <span
        className={`ms-2 shrink-0 text-xs px-2 py-0.5 rounded-full font-medium ${STATUS_STYLE[campaign.status]}`}
      >
        {statusLabel(campaign.status)}
      </span>
    </div>
  );
}

function CampaignProgress({
  campaign,
  progress,
  t,
}: {
  campaign: FundraisingCampaign;
  progress: number;
  t: Translation;
}) {
  return (
    <div>
      <div className="flex justify-between text-xs text-gray-500 mb-1">
        <span>
          {t("fundraising.raised", "Raised")}:{" "}
          <strong className="text-gray-800">{moneyFormatter.format(campaign.raised_amount)}</strong>
        </span>
        <span>
          {t("fundraising.goal", "Goal")}:{" "}
          <strong className="text-gray-800">{moneyFormatter.format(campaign.goal_amount)}</strong>
        </span>
      </div>
      <ProgressBar percent={progress} />
      <p className="text-xs text-indigo-600 font-medium mt-1">{progress}%</p>
    </div>
  );
}

function CampaignCardMeta({ campaign, t }: { campaign: FundraisingCampaign; t: Translation }) {
  return (
    <div className="text-xs text-gray-400">
      {new Date(campaign.start_date).toLocaleDateString()}
      {campaign.end_date ? ` - ${new Date(campaign.end_date).toLocaleDateString()}` : ""}
      <span className="ms-2">
        {t("fundraising.donor_count", {
          defaultValue: "{{count}} donors",
          count: campaign.donor_count,
        })}
      </span>
    </div>
  );
}

function CampaignCardActions({
  campaign,
  dialogs,
  t,
}: {
  campaign: FundraisingCampaign;
  dialogs: FundraisingDialogs;
  t: Translation;
}) {
  return (
    <div className="flex gap-2 mt-auto pt-2 border-t border-gray-50">
      <button
        type="button"
        onClick={() => dialogs.openDonation(campaign)}
        className="flex-1 py-1.5 rounded-lg text-xs font-medium bg-indigo-50 text-indigo-600 hover:bg-indigo-100 cursor-pointer flex items-center justify-center gap-1"
      >
        <DollarSign className="w-3.5 h-3.5" />
        {t("fundraising.add_donation", "Add Donation")}
      </button>
      <IconActionButton label={t("common.edit", "Edit")} onClick={() => dialogs.openEdit(campaign)}>
        <Edit2 className="w-3.5 h-3.5" />
      </IconActionButton>
      <IconActionButton
        label={t("common.delete", "Delete")}
        onClick={() => dialogs.setDeleteTarget(campaign.id)}
        danger
      >
        <Trash2 className="w-3.5 h-3.5" />
      </IconActionButton>
    </div>
  );
}

function CampaignModal(props: {
  actions: FundraisingActions;
  dialogs: FundraisingDialogs;
  statusLabel: StatusLabel;
  t: Translation;
}) {
  return (
    <ModalShell>
      <ModalHeader
        title={
          props.dialogs.editTarget
            ? props.t("fundraising.edit_campaign", "Edit Campaign")
            : props.t("fundraising.new_campaign", "New Campaign")
        }
        onClose={props.dialogs.closeCampaignModal}
        t={props.t}
      />
      <CampaignFields dialogs={props.dialogs} statusLabel={props.statusLabel} t={props.t} />
      <ModalActions
        isSaving={props.actions.isSavingCampaign}
        onCancel={props.dialogs.closeCampaignModal}
        onSave={props.actions.saveCampaign}
        saveLabel={props.t("common.save", "Save")}
        savingLabel={props.t("common.saving", "Saving...")}
        t={props.t}
      />
    </ModalShell>
  );
}

function CampaignFields({
  dialogs,
  statusLabel,
  t,
}: {
  dialogs: FundraisingDialogs;
  statusLabel: StatusLabel;
  t: Translation;
}) {
  const form = dialogs.campaignForm;
  return (
    <div className="p-6 flex flex-col gap-4">
      <TextField
        id={campaignFieldIds.title}
        label={`${t("fundraising.campaign_title", "Title")} *`}
        value={form.title}
        onChange={(value) => dialogs.setCampaignField("title", value)}
      />
      <TextAreaField
        id={campaignFieldIds.description}
        label={t("fundraising.description", "Description")}
        value={form.description}
        onChange={(value) => dialogs.setCampaignField("description", value)}
      />
      <div className="grid grid-cols-2 gap-3">
        <TextField
          id={campaignFieldIds.goalAmount}
          label={`${t("fundraising.goal_amount", "Goal Amount")} *`}
          value={form.goalAmount}
          onChange={(value) => dialogs.setCampaignField("goalAmount", value)}
          type="number"
          min="0"
          step="0.01"
        />
        <CampaignStatusField dialogs={dialogs} statusLabel={statusLabel} t={t} />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <TextField
          id={campaignFieldIds.startDate}
          label={`${t("fundraising.start_date", "Start Date")} *`}
          value={form.startDate}
          onChange={(value) => dialogs.setCampaignField("startDate", value)}
          type="date"
        />
        <TextField
          id={campaignFieldIds.endDate}
          label={t("fundraising.end_date", "End Date")}
          value={form.endDate}
          onChange={(value) => dialogs.setCampaignField("endDate", value)}
          type="date"
        />
      </div>
    </div>
  );
}

function CampaignStatusField({
  dialogs,
  statusLabel,
  t,
}: {
  dialogs: FundraisingDialogs;
  statusLabel: StatusLabel;
  t: Translation;
}) {
  return (
    <div>
      <label
        className="text-xs font-medium text-gray-500 mb-1 block"
        htmlFor={campaignFieldIds.status}
      >
        {t("fundraising.status", "Status")}
      </label>
      <select
        id={campaignFieldIds.status}
        value={dialogs.campaignForm.status}
        onChange={(event) =>
          dialogs.setCampaignField(
            "status",
            getCampaignStatusValue(event.target.value, dialogs.campaignForm.status),
          )
        }
        className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-indigo-500"
      >
        {adminFundraisingCampaignStatuses.map((status) => (
          <option key={status} value={status}>
            {statusLabel(status)}
          </option>
        ))}
      </select>
    </div>
  );
}

function DonationModal(props: {
  actions: FundraisingActions;
  dialogs: FundraisingDialogs;
  t: Translation;
}) {
  const target = props.dialogs.donationTarget;
  if (!target) return null;
  return (
    <ModalShell>
      <ModalHeader
        subtitle={target.title}
        title={props.t("fundraising.record_donation", "Record Donation")}
        onClose={props.dialogs.closeDonationModal}
        t={props.t}
      />
      <DonationFields dialogs={props.dialogs} t={props.t} />
      <ModalActions
        isSaving={props.actions.isAddingDonation}
        onCancel={props.dialogs.closeDonationModal}
        onSave={props.actions.addDonation}
        saveLabel={props.t("fundraising.save_donation", "Save Donation")}
        savingLabel={props.t("common.saving", "Saving...")}
        t={props.t}
      />
    </ModalShell>
  );
}

function DonationFields({ dialogs, t }: { dialogs: FundraisingDialogs; t: Translation }) {
  const form = dialogs.donationForm;
  return (
    <div className="p-6 flex flex-col gap-4">
      <TextField
        id={donationFieldIds.donorName}
        label={`${t("fundraising.donor_name", "Donor Name")} *`}
        value={form.donorName}
        onChange={(value) => dialogs.setDonationField("donorName", value)}
      />
      <div className="grid grid-cols-2 gap-3">
        <TextField
          id={donationFieldIds.donorEmail}
          label={t("fundraising.donor_email", "Email")}
          value={form.donorEmail}
          onChange={(value) => dialogs.setDonationField("donorEmail", value)}
          type="email"
        />
        <TextField
          id={donationFieldIds.donorAmount}
          label={`${t("fundraising.amount", "Amount")} *`}
          value={form.donorAmount}
          onChange={(value) => dialogs.setDonationField("donorAmount", value)}
          type="number"
          min="0"
          step="0.01"
        />
      </div>
      <CheckboxField
        id={donationFieldIds.isAnonymous}
        label={t("fundraising.anonymous", "Anonymous donation")}
        checked={form.isAnonymous}
        onChange={(checked) => dialogs.setDonationField("isAnonymous", checked)}
      />
      <TextAreaField
        id={donationFieldIds.message}
        label={t("fundraising.message", "Message")}
        value={form.message}
        onChange={(value) => dialogs.setDonationField("message", value)}
      />
    </div>
  );
}

function ModalShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-md">{children}</div>
    </div>
  );
}

function ModalHeader({
  onClose,
  subtitle,
  title,
  t,
}: {
  onClose: () => void;
  subtitle?: string;
  title: string;
  t: Translation;
}) {
  return (
    <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
      <div>
        <h3 className="font-semibold text-gray-800">{title}</h3>
        {subtitle ? <p className="text-xs text-gray-400">{subtitle}</p> : null}
      </div>
      <button
        type="button"
        onClick={onClose}
        className="text-gray-400 hover:text-gray-600 cursor-pointer"
        aria-label={t("common.close", "Close")}
      >
        <X className="w-5 h-5" />
      </button>
    </div>
  );
}

function ModalActions(props: {
  isSaving: boolean;
  onCancel: () => void;
  onSave: () => Promise<void>;
  saveLabel: string;
  savingLabel: string;
  t: Translation;
}) {
  return (
    <div className="flex justify-end gap-2 px-6 pb-5">
      <button
        type="button"
        onClick={props.onCancel}
        className="px-4 py-2 rounded-xl border border-gray-200 text-sm text-gray-600 hover:bg-gray-50 cursor-pointer"
      >
        {props.t("common.cancel", "Cancel")}
      </button>
      <button
        type="button"
        onClick={props.onSave}
        disabled={props.isSaving}
        className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-700 disabled:opacity-60 cursor-pointer"
      >
        {props.isSaving ? props.savingLabel : props.saveLabel}
      </button>
    </div>
  );
}

function TextField(props: {
  id: string;
  label: string;
  min?: string;
  onChange: (value: string) => void;
  step?: string;
  type?: string;
  value: string;
}) {
  return (
    <div>
      <label className="text-xs font-medium text-gray-500 mb-1 block" htmlFor={props.id}>
        {props.label}
      </label>
      <input
        id={props.id}
        type={props.type ?? "text"}
        min={props.min}
        step={props.step}
        value={props.value}
        onChange={(event) => props.onChange(event.target.value)}
        className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-indigo-500"
      />
    </div>
  );
}

function TextAreaField(props: {
  id: string;
  label: string;
  onChange: (value: string) => void;
  value: string;
}) {
  return (
    <div>
      <label className="text-xs font-medium text-gray-500 mb-1 block" htmlFor={props.id}>
        {props.label}
      </label>
      <textarea
        id={props.id}
        value={props.value}
        onChange={(event) => props.onChange(event.target.value)}
        rows={2}
        className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-indigo-500 resize-none"
      />
    </div>
  );
}

function CheckboxField(props: {
  checked: boolean;
  id: string;
  label: string;
  onChange: (checked: boolean) => void;
}) {
  return (
    <div className="flex items-center gap-2">
      <input
        id={props.id}
        type="checkbox"
        checked={props.checked}
        onChange={(event) => props.onChange(event.target.checked)}
        className="rounded"
      />
      <label className="text-sm text-gray-700 cursor-pointer" htmlFor={props.id}>
        {props.label}
      </label>
    </div>
  );
}

function IconActionButton(props: {
  children: React.ReactNode;
  danger?: boolean;
  label: string;
  onClick: () => void;
}) {
  const colorClass = props.danger
    ? "hover:bg-red-50 text-red-400"
    : "hover:bg-gray-100 text-gray-500";
  return (
    <button
      type="button"
      onClick={props.onClick}
      className={`p-1.5 rounded-lg cursor-pointer ${colorClass}`}
      aria-label={props.label}
    >
      {props.children}
    </button>
  );
}

function FundraisingDeleteConfirm({
  actions,
  dialogs,
  t,
}: {
  actions: FundraisingActions;
  dialogs: FundraisingDialogs;
  t: Translation;
}) {
  return (
    <ConfirmModal
      isOpen={Boolean(dialogs.deleteTarget)}
      title={t("fundraising.confirm_delete_title", "Delete Campaign?")}
      message={t("fundraising.delete_confirm", "Delete this campaign? This cannot be undone.")}
      onConfirm={actions.deleteCampaign}
      onCancel={() => dialogs.setDeleteTarget(null)}
      loading={actions.isDeleting}
    />
  );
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

function FundraisingLoading({ t }: { t: Translation }) {
  return (
    <div className="flex justify-center py-24">
      <Loader2
        className="w-8 h-8 animate-spin text-indigo-500"
        aria-label={t("common.loading", "Loading")}
      />
    </div>
  );
}

function createFieldSetter<T extends object>(setter: React.Dispatch<React.SetStateAction<T>>) {
  return <K extends keyof T>(field: K, value: T[K]) =>
    setter((current) => ({ ...current, [field]: value }));
}

function closeCampaignModal(
  setShow: (show: boolean) => void,
  setTarget: (target: FundraisingCampaign | null) => void,
) {
  setShow(false);
  setTarget(null);
}

function closeDonationModal(
  setShow: (show: boolean) => void,
  setTarget: (target: FundraisingCampaign | null) => void,
) {
  setShow(false);
  setTarget(null);
}

async function saveCampaignRecord(params: {
  createCampaign: ReturnType<typeof useCreateCampaign>;
  dialogs: FundraisingDialogs;
  t: Translation;
  updateCampaign: ReturnType<typeof useUpdateCampaign>;
}) {
  const result = getCampaignPayload(params.dialogs.campaignForm, params.t);
  if (!result.ok) {
    toast.error(result.message);
    return;
  }
  try {
    if (params.dialogs.editTarget)
      await params.updateCampaign.mutateAsync({
        id: params.dialogs.editTarget.id,
        ...result.payload,
      });
    else await params.createCampaign.mutateAsync(result.payload);
    toast.success(
      params.dialogs.editTarget
        ? params.t("fundraising.updated", "Campaign updated")
        : params.t("fundraising.created", "Campaign created"),
    );
    params.dialogs.closeCampaignModal();
  } catch (error) {
    toast.error(
      getErrorMessage(error, params.t("fundraising.save_error", "Could not save campaign")),
    );
  }
}

async function recordDonation(params: {
  addDonation: ReturnType<typeof useAddDonation>;
  dialogs: FundraisingDialogs;
  t: Translation;
}) {
  const result = getDonationPayload(params.dialogs, params.t);
  if (!result.ok) {
    toast.error(result.message);
    return;
  }
  try {
    await params.addDonation.mutateAsync(result.payload);
    toast.success(params.t("fundraising.donation_added", "Donation recorded"));
    params.dialogs.closeDonationModal();
  } catch (error) {
    toast.error(
      getErrorMessage(error, params.t("fundraising.donation_error", "Could not record donation")),
    );
  }
}

async function removeCampaign(params: {
  deleteCampaign: ReturnType<typeof useDeleteCampaign>;
  dialogs: FundraisingDialogs;
  t: Translation;
}) {
  if (!params.dialogs.deleteTarget) return;
  try {
    await params.deleteCampaign.mutateAsync(params.dialogs.deleteTarget);
    toast.success(params.t("fundraising.deleted", "Campaign deleted"));
    params.dialogs.setDeleteTarget(null);
  } catch (error) {
    toast.error(
      getErrorMessage(error, params.t("fundraising.delete_error", "Could not delete campaign")),
    );
  }
}

function getCampaignPayload(form: CampaignFormState, t: Translation) {
  const parsedGoal = Number(form.goalAmount);
  if (!(form.title.trim() && form.startDate && Number.isFinite(parsedGoal))) {
    return {
      ok: false as const,
      message: t("fundraising.fill_required", "Fill in all required fields"),
    };
  }
  if (parsedGoal <= 0) {
    return {
      ok: false as const,
      message: t("fundraising.goal_amount_required", "Goal amount must be positive"),
    };
  }
  return {
    ok: true as const,
    payload: {
      description: form.description.trim() || undefined,
      end_date: form.endDate || undefined,
      goal_amount: parsedGoal,
      start_date: form.startDate,
      status: form.status,
      title: form.title.trim(),
    },
  };
}

function getDonationPayload(dialogs: FundraisingDialogs, t: Translation) {
  const parsedAmount = Number(dialogs.donationForm.donorAmount);
  if (
    !(
      dialogs.donationTarget &&
      dialogs.donationForm.donorName.trim() &&
      Number.isFinite(parsedAmount)
    )
  ) {
    return {
      ok: false as const,
      message: t("fundraising.donation_required", "Fill in donor name and amount"),
    };
  }
  if (parsedAmount <= 0) {
    return {
      ok: false as const,
      message: t("fundraising.donation_amount_required", "Donation must be positive"),
    };
  }
  return {
    ok: true as const,
    payload: {
      amount: parsedAmount,
      campaign_id: dialogs.donationTarget.id,
      donor_email: dialogs.donationForm.donorEmail.trim() || undefined,
      donor_name: dialogs.donationForm.donorName.trim(),
      is_anonymous: dialogs.donationForm.isAnonymous,
      message: dialogs.donationForm.message.trim() || undefined,
    },
  };
}

function getCampaignForm(campaign: FundraisingCampaign): CampaignFormState {
  return {
    description: campaign.description ?? "",
    endDate: dateInputValue(campaign.end_date),
    goalAmount: String(campaign.goal_amount),
    startDate: dateInputValue(campaign.start_date),
    status: campaign.status,
    title: campaign.title,
  };
}

function getStatusLabel(t: Translation): StatusLabel {
  return (status) => t(`fundraising.status.${status}`, titleCase(status));
}

function getStatusFilterValue(value: string): AdminFundraisingCampaignStatus | "" {
  return value && isCampaignStatus(value) ? value : "";
}

function getCampaignStatusValue(value: string, fallback: AdminFundraisingCampaignStatus) {
  return isCampaignStatus(value) ? value : fallback;
}

function getCampaignProgress(campaign: FundraisingCampaign) {
  return campaign.goal_amount > 0
    ? Math.round((campaign.raised_amount / campaign.goal_amount) * 100)
    : 0;
}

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

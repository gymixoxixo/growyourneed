import { BookOpen, Edit2, Plus, Trash2, X } from "lucide-react";
import { motion } from "motion/react";
import { useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import {
  type AdminProfessionalDevRecord,
  type AdminProfessionalDevSummaryEntry,
  type AdminProfessionalDevType,
  type AdminTeacherOption,
  adminProfessionalDevTypes,
} from "../../../../../shared/admin-hr-performance";
import ConfirmModal from "../../../../components/ConfirmModal";
import {
  useCreatePdRecord,
  useDeletePdRecord,
  usePdSummary,
  useProfessionalDevRecords,
  useUpdatePdRecord,
} from "../../../../hooks/admin-school/useAdminProfessionalDev";
import { useTeacherDirectory } from "../../../../hooks/admin-school/useStaff";

type Translation = ReturnType<typeof useTranslation>["t"];
type ProfessionalDevTab = "records" | "summary";

type ProfessionalDevFormState = {
  teacherId: string;
  title: string;
  provider: string;
  pdDate: string;
  hours: string;
  pdType: AdminProfessionalDevType;
  notes: string;
};

type ProfessionalDevSavePayload = {
  title: string;
  provider: string;
  completed_date: string;
  hours: number;
  pd_type: AdminProfessionalDevType;
  notes: string;
};

type ProfessionalDevFormUpdate = <Field extends keyof ProfessionalDevFormState>(
  field: Field,
  value: ProfessionalDevFormState[Field],
) => void;

const TYPE_COLORS: Record<AdminProfessionalDevType, string> = {
  workshop: "bg-blue-50 text-blue-600",
  course: "bg-cyan-50 text-cyan-600",
  conference: "bg-purple-50 text-purple-600",
  coaching: "bg-orange-50 text-orange-600",
  certification: "bg-green-50 text-green-700",
  other: "bg-gray-100 text-gray-600",
};

const PD_TYPES = adminProfessionalDevTypes;

const FIELD_IDS = {
  teacher: "professional-dev-teacher",
  title: "professional-dev-title",
  provider: "professional-dev-provider",
  date: "professional-dev-date",
  hours: "professional-dev-hours",
  type: "professional-dev-type",
  notes: "professional-dev-notes",
} as const;

const EMPTY_FORM: ProfessionalDevFormState = {
  teacherId: "",
  title: "",
  provider: "",
  pdDate: "",
  hours: "",
  pdType: "workshop",
  notes: "",
};

function createEmptyForm(defaultTeacherId = ""): ProfessionalDevFormState {
  return {
    ...EMPTY_FORM,
    teacherId: defaultTeacherId,
  };
}

function createEditForm(record: AdminProfessionalDevRecord): ProfessionalDevFormState {
  return {
    teacherId: record.teacher_id,
    title: record.title,
    provider: record.provider ?? "",
    pdDate: record.completed_date?.slice(0, 10) ?? "",
    hours: String(record.hours),
    pdType: record.pd_type,
    notes: record.notes ?? "",
  };
}

function isProfessionalDevType(value: string): value is AdminProfessionalDevType {
  return adminProfessionalDevTypes.some((type) => type === value);
}

function parseHours(value: string): number | null {
  if (value.trim() === "") {
    return null;
  }

  const hours = Number(value);
  return Number.isFinite(hours) && hours >= 0 ? hours : null;
}

function buildSavePayload(form: ProfessionalDevFormState): ProfessionalDevSavePayload | null {
  const hours = parseHours(form.hours);

  if (!(form.title.trim() && form.pdDate) || hours === null) {
    return null;
  }

  return {
    title: form.title.trim(),
    provider: form.provider.trim(),
    completed_date: form.pdDate,
    hours,
    pd_type: form.pdType,
    notes: form.notes.trim(),
  };
}

function getErrorMessage(error: unknown, fallback: string) {
  return error instanceof Error && error.message.trim() ? error.message : fallback;
}

function formatProfessionalDevType(value: AdminProfessionalDevType) {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

function getTeacherSelectPlaceholder(
  teachersLoading: boolean,
  teachersError: boolean,
  teachers: AdminTeacherOption[],
  t: Translation,
) {
  if (teachersLoading) {
    return t("pd.loading_teachers", "Loading teachers...");
  }

  if (teachersError) {
    return t("pd.teachers_error", "Could not load teachers");
  }

  if (teachers.length === 0) {
    return t("pd.no_teachers", "No teachers available");
  }

  return t("pd.select_teacher", "Select a teacher");
}

function LoadingState() {
  return (
    <div className="flex justify-center py-24">
      <div className="w-8 h-8 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
    </div>
  );
}

function ProfessionalDevErrorState({ children }: { children: string }) {
  return (
    <div className="rounded-2xl border border-red-100 bg-red-50 px-4 py-8 text-center text-sm text-red-600">
      {children}
    </div>
  );
}

function useProfessionalDevData() {
  const { data: records = [], isLoading, isError } = useProfessionalDevRecords();
  const { data: summary = [], isLoading: summaryLoading, isError: summaryError } = usePdSummary();
  const {
    data: teachers = [],
    isLoading: teachersLoading,
    isError: teachersError,
  } = useTeacherDirectory();

  return {
    isError,
    isLoading,
    records,
    summary,
    summaryError,
    summaryLoading,
    teachers,
    teachersError,
    teachersLoading,
  };
}

function useProfessionalDevModalState(teachers: AdminTeacherOption[]) {
  const [showModal, setShowModal] = useState(false);
  const [editTarget, setEditTarget] = useState<AdminProfessionalDevRecord | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<ProfessionalDevTab>("records");
  const [form, setForm] = useState<ProfessionalDevFormState>(() => createEmptyForm());

  const updateForm: ProfessionalDevFormUpdate = (field, value) => {
    setForm((current) => ({ ...current, [field]: value }));
  };

  const openCreate = () => {
    setEditTarget(null);
    setForm(createEmptyForm(teachers[0]?.id ?? ""));
    setShowModal(true);
  };

  const openEdit = (record: AdminProfessionalDevRecord) => {
    setEditTarget(record);
    setForm(createEditForm(record));
    setShowModal(true);
  };

  const closeModal = () => {
    setShowModal(false);
  };

  return {
    activeTab,
    closeModal,
    deleteTarget,
    editTarget,
    form,
    isEditing: Boolean(editTarget),
    openCreate,
    openEdit,
    setActiveTab,
    setDeleteTarget,
    showModal,
    updateForm,
  };
}

type ProfessionalDevMutationParams = {
  closeModal: () => void;
  createRecord: ReturnType<typeof useCreatePdRecord>;
  deleteRecord: ReturnType<typeof useDeletePdRecord>;
  deleteTarget: string | null;
  editTarget: AdminProfessionalDevRecord | null;
  form: ProfessionalDevFormState;
  setDeleteTarget: (recordId: string | null) => void;
  t: Translation;
  updateRecord: ReturnType<typeof useUpdatePdRecord>;
};

function useProfessionalDevMutationHandlers({
  closeModal,
  createRecord,
  deleteRecord,
  deleteTarget,
  editTarget,
  form,
  setDeleteTarget,
  t,
  updateRecord,
}: ProfessionalDevMutationParams) {
  const handleSave = async () => {
    const payload = buildSavePayload(form);
    const selectedTeacherId = form.teacherId.trim();

    if (!(payload && (editTarget || selectedTeacherId))) {
      toast.error(t("pd.fill_required", "Fill in all required fields"));
      return;
    }

    try {
      if (editTarget) {
        await updateRecord.mutateAsync({ id: editTarget.id, ...payload });
        toast.success(t("pd.updated", "Record updated"));
      } else {
        await createRecord.mutateAsync({ teacher_id: selectedTeacherId, ...payload });
        toast.success(t("pd.created", "Record added"));
      }
      closeModal();
    } catch (error) {
      toast.error(getErrorMessage(error, t("pd.save_error", "Could not save record")));
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) {
      return;
    }

    try {
      await deleteRecord.mutateAsync(deleteTarget);
      toast.success(t("pd.deleted", "Record deleted"));
    } catch (error) {
      toast.error(getErrorMessage(error, t("pd.delete_error", "Could not delete record")));
    } finally {
      setDeleteTarget(null);
    }
  };

  return {
    handleDelete,
    handleSave,
  };
}

function useProfessionalDevController() {
  const { t } = useTranslation();
  const data = useProfessionalDevData();
  const createRecord = useCreatePdRecord();
  const updateRecord = useUpdatePdRecord();
  const deleteRecord = useDeletePdRecord();
  const modal = useProfessionalDevModalState(data.teachers);
  const actions = useProfessionalDevMutationHandlers({
    closeModal: modal.closeModal,
    createRecord,
    deleteRecord,
    deleteTarget: modal.deleteTarget,
    editTarget: modal.editTarget,
    form: modal.form,
    setDeleteTarget: modal.setDeleteTarget,
    t,
    updateRecord,
  });

  return {
    ...actions,
    ...data,
    ...modal,
    isSaving: createRecord.isPending || updateRecord.isPending,
    t,
  };
}

export default function ProfessionalDev() {
  const controller = useProfessionalDevController();

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="flex-1 p-4 md:p-6"
    >
      <ProfessionalDevHeader
        activeTab={controller.activeTab}
        onCreate={controller.openCreate}
        onTabChange={controller.setActiveTab}
        t={controller.t}
        teachers={controller.teachers}
        teachersLoading={controller.teachersLoading}
      />

      <ProfessionalDevContent
        activeTab={controller.activeTab}
        isError={controller.isError}
        isLoading={controller.isLoading}
        onDelete={controller.setDeleteTarget}
        onEdit={controller.openEdit}
        records={controller.records}
        summary={controller.summary}
        summaryError={controller.summaryError}
        summaryLoading={controller.summaryLoading}
        t={controller.t}
      />

      {controller.showModal && (
        <ProfessionalDevModal
          form={controller.form}
          isEditing={controller.isEditing}
          isSaving={controller.isSaving}
          onClose={controller.closeModal}
          onFormChange={controller.updateForm}
          onSave={controller.handleSave}
          t={controller.t}
          teachers={controller.teachers}
          teachersError={controller.teachersError}
          teachersLoading={controller.teachersLoading}
        />
      )}

      <ProfessionalDevConfirmDelete
        deleteTarget={controller.deleteTarget}
        onCancel={() => controller.setDeleteTarget(null)}
        onConfirm={controller.handleDelete}
        t={controller.t}
      />
    </motion.div>
  );
}

function ProfessionalDevHeader({
  activeTab,
  onCreate,
  onTabChange,
  t,
  teachers,
  teachersLoading,
}: {
  activeTab: ProfessionalDevTab;
  onCreate: () => void;
  onTabChange: (tab: ProfessionalDevTab) => void;
  t: Translation;
  teachers: AdminTeacherOption[];
  teachersLoading: boolean;
}) {
  return (
    <div className="flex items-center justify-between mb-5">
      <div className="flex items-center gap-2">
        <BookOpen className="w-5 h-5 text-indigo-600" />
        <h2 className="font-semibold text-gray-800">{t("pd.title", "Professional Development")}</h2>
      </div>
      <div className="flex items-center gap-2">
        <div className="flex bg-white border border-gray-200 rounded-xl overflow-hidden text-sm">
          <button
            type="button"
            onClick={() => onTabChange("records")}
            className={`px-4 py-1.5 cursor-pointer ${activeTab === "records" ? "bg-indigo-600 text-white" : "text-gray-500"}`}
          >
            {t("pd.tab_records", "Records")}
          </button>
          <button
            type="button"
            onClick={() => onTabChange("summary")}
            className={`px-4 py-1.5 cursor-pointer ${activeTab === "summary" ? "bg-indigo-600 text-white" : "text-gray-500"}`}
          >
            {t("pd.tab_summary", "Summary")}
          </button>
        </div>
        {activeTab === "records" && (
          <button
            type="button"
            onClick={onCreate}
            disabled={teachersLoading || teachers.length === 0}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-700 disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            {t("pd.add_record", "Add Record")}
          </button>
        )}
      </div>
    </div>
  );
}

function ProfessionalDevContent({
  activeTab,
  isError,
  isLoading,
  onDelete,
  onEdit,
  records,
  summary,
  summaryError,
  summaryLoading,
  t,
}: {
  activeTab: ProfessionalDevTab;
  isError: boolean;
  isLoading: boolean;
  onDelete: (recordId: string) => void;
  onEdit: (record: AdminProfessionalDevRecord) => void;
  records: AdminProfessionalDevRecord[];
  summary: AdminProfessionalDevSummaryEntry[];
  summaryError: boolean;
  summaryLoading: boolean;
  t: Translation;
}) {
  if (activeTab === "summary") {
    return (
      <ProfessionalDevSummary
        isError={summaryError}
        isLoading={summaryLoading}
        summary={summary}
        t={t}
      />
    );
  }

  return (
    <ProfessionalDevRecords
      isError={isError}
      isLoading={isLoading}
      onDelete={onDelete}
      onEdit={onEdit}
      records={records}
      t={t}
    />
  );
}

function ProfessionalDevSummary({
  isError,
  isLoading,
  summary,
  t,
}: {
  isError: boolean;
  isLoading: boolean;
  summary: AdminProfessionalDevSummaryEntry[];
  t: Translation;
}) {
  if (isLoading) {
    return <LoadingState />;
  }

  if (isError) {
    return (
      <ProfessionalDevErrorState>
        {t("pd.summary_error", "Could not load professional development summary")}
      </ProfessionalDevErrorState>
    );
  }

  return <ProfessionalDevSummaryTable summary={summary} t={t} />;
}

function ProfessionalDevSummaryTable({
  summary,
  t,
}: {
  summary: AdminProfessionalDevSummaryEntry[];
  t: Translation;
}) {
  const headers = [
    t("pd.teacher", "Teacher"),
    t("pd.total_hours", "Total Hours"),
    t("pd.record_count", "Records"),
  ];

  return (
    <div className="bg-white rounded-2xl border border-gray-100 overflow-x-auto shadow-sm">
      <table className="w-full text-sm">
        <thead className="bg-gray-50 border-b border-gray-100">
          <tr>
            {headers.map((header) => (
              <th
                key={header}
                className="px-4 py-3 text-start text-xs font-medium text-gray-500 uppercase"
              >
                {header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-50">
          {summary.map((summaryEntry) => (
            <tr key={summaryEntry.teacher_id} className="hover:bg-gray-50">
              <td className="px-4 py-3 font-medium text-gray-800">{summaryEntry.teacher_name}</td>
              <td className="px-4 py-3 font-semibold text-indigo-600">
                {summaryEntry.completed_hours}h
              </td>
              <td className="px-4 py-3 text-gray-600">{summaryEntry.total_activities}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {summary.length === 0 && (
        <p className="text-center py-12 text-sm text-gray-400">
          {t("pd.no_data", "No summary data")}
        </p>
      )}
    </div>
  );
}

function ProfessionalDevRecords({
  isError,
  isLoading,
  onDelete,
  onEdit,
  records,
  t,
}: {
  isError: boolean;
  isLoading: boolean;
  onDelete: (recordId: string) => void;
  onEdit: (record: AdminProfessionalDevRecord) => void;
  records: AdminProfessionalDevRecord[];
  t: Translation;
}) {
  if (isLoading) {
    return <LoadingState />;
  }

  if (isError) {
    return (
      <ProfessionalDevErrorState>
        {t("pd.records_error", "Could not load professional development records")}
      </ProfessionalDevErrorState>
    );
  }

  if (records.length === 0) {
    return <ProfessionalDevEmptyRecords t={t} />;
  }

  return (
    <ProfessionalDevRecordsTable onDelete={onDelete} onEdit={onEdit} records={records} t={t} />
  );
}

function ProfessionalDevEmptyRecords({ t }: { t: Translation }) {
  return (
    <div className="flex flex-col items-center py-20 text-gray-400 gap-2">
      <BookOpen className="w-10 h-10 text-gray-200" />
      <p className="text-sm">{t("pd.no_records", "No professional development records")}</p>
    </div>
  );
}

function ProfessionalDevRecordsTable({
  onDelete,
  onEdit,
  records,
  t,
}: {
  onDelete: (recordId: string) => void;
  onEdit: (record: AdminProfessionalDevRecord) => void;
  records: AdminProfessionalDevRecord[];
  t: Translation;
}) {
  const headers = [
    t("pd.teacher", "Teacher"),
    t("pd.title_label", "Title"),
    t("pd.provider", "Provider"),
    t("pd.type", "Type"),
    t("pd.hours", "Hours"),
    t("pd.date", "Date"),
    t("pd.actions", "Actions"),
  ];

  return (
    <div className="bg-white rounded-2xl border border-gray-100 overflow-x-auto shadow-sm">
      <table className="w-full text-sm">
        <thead className="bg-gray-50 border-b border-gray-100">
          <tr>
            {headers.map((header) => (
              <th
                key={header}
                className="px-4 py-3 text-start text-xs font-medium text-gray-500 uppercase"
              >
                {header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-50">
          {records.map((record) => (
            <tr key={record.id} className="hover:bg-gray-50 transition-colors">
              <td className="px-4 py-3 text-gray-700">
                {record.teacher_name || record.teacher_id}
              </td>
              <td className="px-4 py-3 font-medium text-gray-800">{record.title}</td>
              <td className="px-4 py-3 text-gray-500">{record.provider || "-"}</td>
              <td className="px-4 py-3">
                <span
                  className={`text-xs px-2 py-0.5 rounded-full font-medium ${TYPE_COLORS[record.pd_type] ?? ""}`}
                >
                  {formatProfessionalDevType(record.pd_type)}
                </span>
              </td>
              <td className="px-4 py-3 font-semibold text-gray-700">{record.hours}h</td>
              <td className="px-4 py-3 text-gray-500">
                {record.completed_date ? new Date(record.completed_date).toLocaleDateString() : "-"}
              </td>
              <td className="px-4 py-3 flex items-center gap-1">
                <button
                  type="button"
                  aria-label={t("pd.edit_record", "Edit Record")}
                  onClick={() => onEdit(record)}
                  className="p-1.5 rounded-lg hover:bg-indigo-50 text-indigo-600 cursor-pointer"
                >
                  <Edit2 className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  aria-label={t("pd.confirm_delete", "Delete Record?")}
                  onClick={() => onDelete(record.id)}
                  className="p-1.5 rounded-lg hover:bg-red-50 text-red-400 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function ProfessionalDevModal({
  form,
  isEditing,
  isSaving,
  onClose,
  onFormChange,
  onSave,
  t,
  teachers,
  teachersError,
  teachersLoading,
}: {
  form: ProfessionalDevFormState;
  isEditing: boolean;
  isSaving: boolean;
  onClose: () => void;
  onFormChange: ProfessionalDevFormUpdate;
  onSave: () => void;
  t: Translation;
  teachers: AdminTeacherOption[];
  teachersError: boolean;
  teachersLoading: boolean;
}) {
  return (
    <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-md max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100 sticky top-0 bg-white">
          <h3 className="font-semibold text-gray-800">
            {isEditing ? t("pd.edit_record", "Edit Record") : t("pd.add_record", "Add Record")}
          </h3>
          <button
            type="button"
            aria-label={t("common.close", "Close")}
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <ProfessionalDevForm
          form={form}
          isEditing={isEditing}
          onFormChange={onFormChange}
          t={t}
          teachers={teachers}
          teachersError={teachersError}
          teachersLoading={teachersLoading}
        />
        <div className="flex justify-end gap-2 px-6 pb-5">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-gray-200 text-sm text-gray-600 hover:bg-gray-50 cursor-pointer"
          >
            {t("common.cancel", "Cancel")}
          </button>
          <button
            type="button"
            onClick={onSave}
            disabled={isSaving}
            className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-700 disabled:opacity-60 cursor-pointer"
          >
            {t("common.save", "Save")}
          </button>
        </div>
      </div>
    </div>
  );
}

function ProfessionalDevForm({
  form,
  isEditing,
  onFormChange,
  t,
  teachers,
  teachersError,
  teachersLoading,
}: {
  form: ProfessionalDevFormState;
  isEditing: boolean;
  onFormChange: ProfessionalDevFormUpdate;
  t: Translation;
  teachers: AdminTeacherOption[];
  teachersError: boolean;
  teachersLoading: boolean;
}) {
  return (
    <div className="p-6 flex flex-col gap-4">
      {!isEditing && (
        <div>
          <label
            htmlFor={FIELD_IDS.teacher}
            className="text-xs font-medium text-gray-500 mb-1 block"
          >
            {t("pd.teacher", "Teacher")} *
          </label>
          <select
            id={FIELD_IDS.teacher}
            value={form.teacherId}
            onChange={(event) => onFormChange("teacherId", event.target.value)}
            disabled={teachersLoading || teachers.length === 0}
            className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-indigo-500"
          >
            <option value="">
              {getTeacherSelectPlaceholder(teachersLoading, teachersError, teachers, t)}
            </option>
            {teachers.map((teacher) => (
              <option key={teacher.id} value={teacher.id}>
                {teacher.name || teacher.email}
              </option>
            ))}
          </select>
        </div>
      )}
      <TextField
        id={FIELD_IDS.title}
        label={`${t("pd.title_label", "Title")} *`}
        value={form.title}
        onChange={(value) => onFormChange("title", value)}
      />
      <TextField
        id={FIELD_IDS.provider}
        label={t("pd.provider", "Provider")}
        value={form.provider}
        onChange={(value) => onFormChange("provider", value)}
      />
      <div className="grid grid-cols-2 gap-3">
        <TextField
          id={FIELD_IDS.date}
          label={`${t("pd.date", "Date")} *`}
          type="date"
          value={form.pdDate}
          onChange={(value) => onFormChange("pdDate", value)}
        />
        <TextField
          id={FIELD_IDS.hours}
          label={`${t("pd.hours", "Hours")} *`}
          min={0}
          step={0.5}
          type="number"
          value={form.hours}
          onChange={(value) => onFormChange("hours", value)}
        />
      </div>
      <ProfessionalDevTypeField form={form} onFormChange={onFormChange} t={t} />
      <div>
        <label htmlFor={FIELD_IDS.notes} className="text-xs font-medium text-gray-500 mb-1 block">
          {t("pd.notes", "Notes")}
        </label>
        <textarea
          id={FIELD_IDS.notes}
          value={form.notes}
          onChange={(event) => onFormChange("notes", event.target.value)}
          rows={2}
          className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-indigo-500 resize-none"
        />
      </div>
    </div>
  );
}

function TextField({
  id,
  label,
  min,
  onChange,
  step,
  type = "text",
  value,
}: {
  id: string;
  label: string;
  min?: number;
  onChange: (value: string) => void;
  step?: number;
  type?: "date" | "number" | "text";
  value: string;
}) {
  return (
    <div>
      <label htmlFor={id} className="text-xs font-medium text-gray-500 mb-1 block">
        {label}
      </label>
      <input
        id={id}
        min={min}
        onChange={(event) => onChange(event.target.value)}
        step={step}
        type={type}
        value={value}
        className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-indigo-500"
      />
    </div>
  );
}

function ProfessionalDevTypeField({
  form,
  onFormChange,
  t,
}: {
  form: ProfessionalDevFormState;
  onFormChange: ProfessionalDevFormUpdate;
  t: Translation;
}) {
  const handleTypeChange = (value: string) => {
    if (isProfessionalDevType(value)) {
      onFormChange("pdType", value);
    }
  };

  return (
    <div>
      <label htmlFor={FIELD_IDS.type} className="text-xs font-medium text-gray-500 mb-1 block">
        {t("pd.type", "Type")}
      </label>
      <select
        id={FIELD_IDS.type}
        value={form.pdType}
        onChange={(event) => handleTypeChange(event.target.value)}
        className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-indigo-500"
      >
        {PD_TYPES.map((type) => (
          <option key={type} value={type}>
            {formatProfessionalDevType(type)}
          </option>
        ))}
      </select>
    </div>
  );
}

function ProfessionalDevConfirmDelete({
  deleteTarget,
  onCancel,
  onConfirm,
  t,
}: {
  deleteTarget: string | null;
  onCancel: () => void;
  onConfirm: () => void;
  t: Translation;
}) {
  return (
    <ConfirmModal
      isOpen={Boolean(deleteTarget)}
      title={t("pd.confirm_delete", "Delete Record?")}
      message={t("pd.confirm_delete_msg", "This action cannot be undone.")}
      onConfirm={onConfirm}
      onCancel={onCancel}
    />
  );
}

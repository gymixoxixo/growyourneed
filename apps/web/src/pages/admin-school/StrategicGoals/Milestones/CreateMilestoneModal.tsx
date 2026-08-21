import { isAxiosError } from "axios";
import { Flag, Loader2, X } from "lucide-react";
import type { ChangeEvent, FormEvent } from "react";
import { useEffect, useRef, useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import {
  type AdminMilestoneCreatePayload,
  type AdminMilestoneStatus,
  adminMilestoneStatuses,
} from "../../../../../shared/admin-strategic-goals";
import { useObjectives } from "../../../../hooks/admin-school/useObjectives";
import { useCreateMilestone } from "../../../../hooks/admin-school/useStrategic";

interface CreateMilestoneModalProps {
  isOpen: boolean;
  onClose: () => void;
}

interface MilestoneFormState {
  title: string;
  description: string;
  due_date: string;
  status: AdminMilestoneStatus;
  objective_id: string;
}

const STATUS_OPTIONS: Array<{
  value: AdminMilestoneStatus;
  label: string;
  color: string;
}> = [
  {
    value: "pending",
    label: "Pending",
    color: "bg-gray-100 text-gray-600 border-gray-200",
  },
  {
    value: "in-progress",
    label: "In Progress",
    color: "bg-blue-50 text-blue-700 border-blue-200",
  },
  {
    value: "completed",
    label: "Completed",
    color: "bg-emerald-50 text-emerald-700 border-emerald-200",
  },
  {
    value: "cancelled",
    label: "Cancelled",
    color: "bg-rose-50 text-rose-700 border-rose-200",
  },
];

const initialForm: MilestoneFormState = {
  title: "",
  description: "",
  due_date: "",
  status: adminMilestoneStatuses[0],
  objective_id: "",
};

export default function CreateMilestoneModal({ isOpen, onClose }: CreateMilestoneModalProps) {
  const { t } = useTranslation();
  const [form, setForm] = useState<MilestoneFormState>(initialForm);
  const createMilestone = useCreateMilestone();
  const {
    data: objectives,
    isLoading: isObjectivesLoading,
    isError: isObjectivesError,
  } = useObjectives();
  const titleRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      setForm(initialForm);
      titleRef.current?.focus();
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const closeModal = (force = false) => {
    if (!force && createMilestone.isPending) return;
    onClose();
  };

  const setTextField =
    (field: keyof Pick<MilestoneFormState, "title" | "description" | "due_date">) =>
    (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      setForm((prev) => ({ ...prev, [field]: event.target.value }));
    };

  const submitMilestone = () => {
    if (!form.title.trim()) {
      toast.error(t("strategic.title_required", "Title is required"));
      return;
    }

    const payload: AdminMilestoneCreatePayload = {
      title: form.title.trim(),
      status: form.status,
    };
    if (form.description.trim()) {
      payload.description = form.description.trim();
    }
    if (form.due_date) {
      payload.due_date = form.due_date;
    }
    if (form.objective_id) {
      payload.objective_id = form.objective_id;
    }

    createMilestone.mutate(payload, {
      onSuccess: () => {
        toast.success(t("strategic.milestone_created", "Milestone created successfully"));
        closeModal(true);
      },
      onError: (error: Error) => {
        const fallback = t("strategic.milestone_create_failed", "Failed to create milestone");
        const message = isAxiosError(error) ? error.response?.data?.message || fallback : fallback;
        toast.error(message);
      },
    });
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    submitMilestone();
  };

  const inputClassName =
    "w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent focus:bg-white transition-all disabled:bg-gray-100 disabled:text-gray-400";
  const labelClassName = "block text-xs font-semibold text-gray-600 mb-1.5";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
      <button
        type="button"
        aria-label={t("common.close", "Close")}
        onClick={() => closeModal()}
        className="absolute inset-0 h-full w-full cursor-default"
      />
      <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[90vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        <div className="flex items-center justify-between px-6 py-5 border-b border-gray-100 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
              <Flag className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-gray-900">
                {t("strategic.new_milestone", "New Milestone")}
              </h2>
              <p className="text-xs text-gray-500">
                {t("strategic.track_milestone", "Track a strategic goal milestone")}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => closeModal()}
            disabled={createMilestone.isPending}
            aria-label={t("common.close", "Close")}
            className="p-2 rounded-xl text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto">
          <div className="px-6 py-5 space-y-5">
            <div>
              <label htmlFor="milestone-title" className={labelClassName}>
                {t("common.title", "Title")} *
              </label>
              <input
                ref={titleRef}
                id="milestone-title"
                type="text"
                value={form.title}
                onChange={setTextField("title")}
                placeholder={t(
                  "strategic.milestone_title_placeholder",
                  "e.g. Q3 Enrollment Target",
                )}
                className={inputClassName}
                required
              />
            </div>

            <div>
              <label htmlFor="milestone-description" className={labelClassName}>
                {t("common.description", "Description")}
              </label>
              <textarea
                id="milestone-description"
                value={form.description}
                onChange={setTextField("description")}
                placeholder={t(
                  "strategic.milestone_description_placeholder",
                  "Describe this milestone...",
                )}
                rows={3}
                className={`${inputClassName} resize-none`}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="milestone-due-date" className={labelClassName}>
                  {t("strategic.due_date", "Due Date")}
                </label>
                <input
                  id="milestone-due-date"
                  type="date"
                  value={form.due_date}
                  onChange={setTextField("due_date")}
                  className={inputClassName}
                />
              </div>
              <div>
                <label htmlFor="milestone-objective" className={labelClassName}>
                  {t("strategic.objective", "Objective")}
                </label>
                <select
                  id="milestone-objective"
                  value={form.objective_id}
                  onChange={(event) =>
                    setForm((prev) => ({
                      ...prev,
                      objective_id: event.target.value,
                    }))
                  }
                  disabled={isObjectivesLoading || isObjectivesError}
                  className={inputClassName}
                >
                  <option value="">
                    {isObjectivesLoading
                      ? t("strategic.loading_objectives", "Loading objectives")
                      : isObjectivesError
                        ? t("strategic.objectives_unavailable", "Objectives unavailable")
                        : t("strategic.no_linked_objective", "No linked objective")}
                  </option>
                  {(objectives ?? []).map((objective) => (
                    <option key={objective.id} value={objective.id}>
                      {objective.title}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <fieldset>
              <legend className={labelClassName}>{t("common.status", "Status")}</legend>
              <div className="flex flex-wrap gap-2 mt-0.5">
                {STATUS_OPTIONS.map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() => setForm((prev) => ({ ...prev, status: option.value }))}
                    aria-pressed={form.status === option.value}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-all ${
                      form.status === option.value
                        ? `${option.color} ring-2 ring-offset-1 ring-indigo-300`
                        : "bg-gray-50 text-gray-400 border-gray-200 hover:border-gray-300"
                    }`}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
            </fieldset>
          </div>
        </form>

        <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-gray-100 shrink-0">
          <button
            type="button"
            onClick={() => closeModal()}
            disabled={createMilestone.isPending}
            className="px-4 py-2.5 rounded-xl text-sm font-medium text-gray-700 hover:bg-gray-100 transition-colors"
          >
            {t("common.cancel")}
          </button>
          <button
            type="button"
            onClick={submitMilestone}
            disabled={createMilestone.isPending}
            className="px-5 py-2.5 rounded-xl text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 transition-colors flex items-center gap-2 disabled:opacity-50"
          >
            {createMilestone.isPending && <Loader2 className="w-4 h-4 animate-spin" />}
            {t("strategic.create_milestone", "Create Milestone")}
          </button>
        </div>
      </div>
    </div>
  );
}

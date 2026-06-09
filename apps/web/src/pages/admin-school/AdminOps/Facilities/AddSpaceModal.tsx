import { zodResolver } from "@hookform/resolvers/zod";
import { isAxiosError } from "axios";
import { Loader2, Map as MapIcon, X } from "lucide-react";
import { useEffect, useRef } from "react";
import type {
  FieldErrors,
  UseFormRegister,
  UseFormRegisterReturn,
  UseFormSetValue,
} from "react-hook-form";
import { useForm } from "react-hook-form";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import { z } from "zod";
import {
  type AdminFacility,
  type AdminFacilityCreatePayload,
  adminFacilityStatuses,
} from "../../../../../shared/admin-physical-ops";
import { useCreateFacility, useUpdateFacility } from "../../../../hooks/admin-school/useAdminOps";

const spaceFormSchema = z.object({
  name: z.string().min(1, "Space name is required"),
  type: z.string().default("classroom"),
  capacity: z.coerce.number().min(0).default(0),
  location: z.string().default(""),
  status: z.enum(adminFacilityStatuses).default("available"),
});
type SpaceFormData = z.infer<typeof spaceFormSchema>;
type Translate = ReturnType<typeof useTranslation>["t"];

interface AddSpaceModalProps {
  isOpen: boolean;
  onClose: () => void;
  facility?: AdminFacility | null;
}

const SPACE_TYPES = [
  { value: "classroom", label: "Classroom" },
  { value: "laboratory", label: "Laboratory" },
  { value: "office", label: "Office" },
  { value: "auditorium", label: "Auditorium" },
  { value: "library", label: "Library" },
  { value: "cafeteria", label: "Cafeteria" },
  { value: "gym", label: "Gymnasium" },
  { value: "storage", label: "Storage" },
  { value: "conference", label: "Conference Room" },
  { value: "other", label: "Other" },
] as const;

const STATUS_OPTIONS = [
  {
    value: "available",
    label: "Available",
    color: "bg-emerald-50 text-emerald-700 border-emerald-200",
  },
  {
    value: "occupied",
    label: "Occupied",
    color: "bg-blue-50 text-blue-700 border-blue-200",
  },
  {
    value: "maintenance",
    label: "Maintenance",
    color: "bg-amber-50 text-amber-700 border-amber-200",
  },
  {
    value: "reserved",
    label: "Reserved",
    color: "bg-purple-50 text-purple-700 border-purple-200",
  },
] as const;

const defaultValues: SpaceFormData = {
  name: "",
  type: "classroom",
  capacity: 0,
  location: "",
  status: "available",
};

const inputClass =
  "w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:bg-white transition-all";
const labelClass = "block text-sm font-medium text-gray-700 mb-1.5";

function formFromFacility(facility?: AdminFacility | null): SpaceFormData {
  if (!facility) {
    return defaultValues;
  }
  return {
    name: facility.name,
    type: facility.type ?? "classroom",
    capacity: facility.capacity ?? 0,
    location: facility.location ?? "",
    status: facility.status,
  };
}

function errorMessage(error: unknown, fallback: string) {
  if (isAxiosError<{ message?: string }>(error)) {
    return error.response?.data?.message ?? fallback;
  }
  return error instanceof Error && error.message ? error.message : fallback;
}

export default function AddSpaceModal(props: AddSpaceModalProps) {
  const model = useAddSpaceModalModel(props);

  if (!props.isOpen) {
    return null;
  }

  return <SpaceModalView model={model} />;
}

function useAddSpaceModalModel({ facility, isOpen, onClose }: AddSpaceModalProps) {
  const { t } = useTranslation();
  const form = useSpaceForm({ facility, isOpen });
  const createFacility = useCreateFacility();
  const updateFacility = useUpdateFacility();
  const isEditing = Boolean(facility);
  const onSubmit = async (data: SpaceFormData) => {
    try {
      const payload = toFacilityPayload(data);
      await saveFacility({ createFacility, facility, isEditing, payload, updateFacility });
      toast.success(getSpaceSuccessMessage(isEditing, t));
      onClose();
    } catch (error) {
      toast.error(errorMessage(error, t("admin_ops.space_save_failed", "Failed to save space")));
    }
  };

  return {
    form,
    isEditing,
    isSaving: createFacility.isPending || updateFacility.isPending,
    onClose,
    onSubmit,
    t,
  };
}

function useSpaceForm({ facility, isOpen }: { facility?: AdminFacility | null; isOpen: boolean }) {
  const form = useForm<SpaceFormData>({
    resolver: zodResolver(spaceFormSchema),
    defaultValues,
  });
  const nameRef = useRef<HTMLInputElement | null>(null);
  const nameRegistration = form.register("name");

  useEffect(() => {
    if (isOpen) {
      form.reset(formFromFacility(facility));
      nameRef.current?.focus();
    }
  }, [facility, form, isOpen]);

  return {
    currentStatus: form.watch("status"),
    errors: form.formState.errors,
    handleSubmit: form.handleSubmit,
    nameRegistration,
    register: form.register,
    setNameElement: (element: HTMLInputElement | null) => {
      nameRegistration.ref(element);
      nameRef.current = element;
    },
    setValue: form.setValue,
  };
}

async function saveFacility({
  createFacility,
  facility,
  isEditing,
  payload,
  updateFacility,
}: {
  createFacility: ReturnType<typeof useCreateFacility>;
  facility?: AdminFacility | null;
  isEditing: boolean;
  payload: AdminFacilityCreatePayload;
  updateFacility: ReturnType<typeof useUpdateFacility>;
}) {
  if (isEditing && facility) {
    await updateFacility.mutateAsync({ id: facility.id, ...payload });
    return;
  }

  await createFacility.mutateAsync(payload);
}

function toFacilityPayload(data: SpaceFormData): AdminFacilityCreatePayload {
  return {
    name: data.name.trim(),
    type: data.type.trim(),
    capacity: data.capacity,
    location: data.location.trim(),
    status: data.status,
  };
}

function getSpaceSuccessMessage(isEditing: boolean, t: Translate) {
  return isEditing
    ? t("admin_ops.space_updated", "Space updated successfully")
    : t("admin_ops.space_added", "Space added successfully");
}

function SpaceModalView({ model }: { model: ReturnType<typeof useAddSpaceModalModel> }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm">
      <button
        type="button"
        aria-label={model.t("common.close", "Close")}
        onClick={model.onClose}
        className="absolute inset-0 h-full w-full cursor-default"
      />
      <form
        role="dialog"
        aria-modal="true"
        aria-labelledby="space-modal-title"
        onSubmit={model.form.handleSubmit(model.onSubmit)}
        className="relative flex max-h-[90vh] w-full max-w-lg animate-in flex-col rounded-2xl bg-white shadow-2xl fade-in zoom-in-95 duration-200"
      >
        <SpaceModalHeader isEditing={model.isEditing} onClose={model.onClose} t={model.t} />
        <SpaceFormFields form={model.form} t={model.t} />
        <SpaceModalFooter
          isEditing={model.isEditing}
          isSaving={model.isSaving}
          onClose={model.onClose}
          t={model.t}
        />
      </form>
    </div>
  );
}

function SpaceModalHeader({
  isEditing,
  onClose,
  t,
}: {
  isEditing: boolean;
  onClose: () => void;
  t: Translate;
}) {
  return (
    <div className="flex shrink-0 items-start justify-between border-gray-100 border-b p-6">
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
          <MapIcon className="h-5 w-5" />
        </div>
        <div>
          <h2 id="space-modal-title" className="font-bold text-gray-900 text-lg">
            {isEditing
              ? t("admin_ops.edit_space", "Edit Space")
              : t("admin_ops.add_space", "Add Space")}
          </h2>
          <p className="text-gray-500 text-sm">
            {isEditing
              ? t("admin_ops.update_space_details", "Update room or facility space details")
              : t("admin_ops.register_space", "Register a new room or facility space")}
          </p>
        </div>
      </div>
      <button
        type="button"
        onClick={onClose}
        className="rounded-xl p-2 text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-600"
        aria-label={t("common.close", "Close")}
      >
        <X className="h-5 w-5" />
      </button>
    </div>
  );
}

function SpaceFormFields({ form, t }: { form: ReturnType<typeof useSpaceForm>; t: Translate }) {
  return (
    <div className="flex-1 space-y-5 overflow-y-auto p-6">
      <SpaceNameField form={form} t={t} />
      <SpaceTypeField register={form.register} t={t} />
      <div className="grid grid-cols-2 gap-4">
        <SpaceInputField
          id="space-capacity"
          label={t("admin_ops.capacity", "Capacity")}
          min="0"
          name="capacity"
          placeholder="0"
          register={form.register}
          type="number"
        />
        <SpaceInputField
          id="space-location"
          label={t("admin_ops.location", "Location")}
          name="location"
          placeholder={t("admin_ops.space_location_placeholder", "e.g. Building A, Floor 2")}
          register={form.register}
        />
      </div>
      <SpaceStatusField currentStatus={form.currentStatus} setValue={form.setValue} t={t} />
    </div>
  );
}

function SpaceNameField({
  form,
  t,
}: {
  form: {
    errors: FieldErrors<SpaceFormData>;
    nameRegistration: UseFormRegisterReturn<"name">;
    setNameElement: (element: HTMLInputElement | null) => void;
  };
  t: Translate;
}) {
  return (
    <div>
      <label htmlFor="space-name" className={labelClass}>
        {t("admin_ops.space_name", "Space Name")} <span className="text-rose-500">*</span>
      </label>
      <input
        {...form.nameRegistration}
        id="space-name"
        ref={form.setNameElement}
        type="text"
        placeholder={t("admin_ops.space_name_placeholder", "e.g. Room 101")}
        className={`w-full rounded-xl border bg-gray-50 px-3.5 py-2.5 text-sm transition-all focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500 ${form.errors.name ? "border-red-500" : "border-gray-200"}`}
      />
      {form.errors.name ? (
        <p className="mt-1 text-red-500 text-xs">
          {t("admin_ops.space_name_required", "Space name is required")}
        </p>
      ) : null}
    </div>
  );
}

function SpaceTypeField({
  register,
  t,
}: {
  register: UseFormRegister<SpaceFormData>;
  t: Translate;
}) {
  return (
    <div>
      <label htmlFor="space-type" className={labelClass}>
        {t("admin_ops.type", "Type")}
      </label>
      <select id="space-type" {...register("type")} className={inputClass}>
        {SPACE_TYPES.map((type) => (
          <option key={type.value} value={type.value}>
            {t(`admin_ops.space_types.${type.value}`, type.label)}
          </option>
        ))}
      </select>
    </div>
  );
}

function SpaceInputField({
  id,
  label,
  min,
  name,
  placeholder,
  register,
  type = "text",
}: {
  id: string;
  label: string;
  min?: string;
  name: "capacity" | "location";
  placeholder: string;
  register: UseFormRegister<SpaceFormData>;
  type?: "number" | "text";
}) {
  return (
    <div>
      <label htmlFor={id} className={labelClass}>
        {label}
      </label>
      <input
        id={id}
        {...register(name)}
        type={type}
        min={min}
        placeholder={placeholder}
        className={inputClass}
      />
    </div>
  );
}

function SpaceStatusField({
  currentStatus,
  setValue,
  t,
}: {
  currentStatus: SpaceFormData["status"];
  setValue: UseFormSetValue<SpaceFormData>;
  t: Translate;
}) {
  return (
    <fieldset className="min-w-0 border-0 p-0">
      <legend className="mb-2 block font-medium text-gray-700 text-sm">
        {t("admin_ops.status", "Status")}
      </legend>
      <div className="flex flex-wrap gap-2">
        {STATUS_OPTIONS.map((option) => (
          <SpaceStatusButton
            key={option.value}
            isSelected={currentStatus === option.value}
            option={option}
            setValue={setValue}
            t={t}
          />
        ))}
      </div>
    </fieldset>
  );
}

function SpaceStatusButton({
  isSelected,
  option,
  setValue,
  t,
}: {
  isSelected: boolean;
  option: (typeof STATUS_OPTIONS)[number];
  setValue: UseFormSetValue<SpaceFormData>;
  t: Translate;
}) {
  return (
    <button
      type="button"
      onClick={() => setValue("status", option.value)}
      className={`rounded-full border px-3.5 py-1.5 font-medium text-xs transition-all ${
        isSelected
          ? `${option.color} ring-2 ring-indigo-300`
          : "border-gray-200 bg-gray-50 text-gray-500 hover:bg-gray-100"
      }`}
    >
      {t(`admin_ops.space_status.${option.value}`, option.label)}
    </button>
  );
}

function SpaceModalFooter({
  isEditing,
  isSaving,
  onClose,
  t,
}: {
  isEditing: boolean;
  isSaving: boolean;
  onClose: () => void;
  t: Translate;
}) {
  return (
    <div className="flex shrink-0 items-center justify-end gap-3 border-gray-100 border-t p-6">
      <button
        type="button"
        onClick={onClose}
        className="rounded-xl bg-gray-100 px-5 py-2.5 font-medium text-gray-700 text-sm transition-colors hover:bg-gray-200"
      >
        {t("common.cancel", "Cancel")}
      </button>
      <button
        type="submit"
        disabled={isSaving}
        className="flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 font-medium text-sm text-white transition-colors hover:bg-indigo-700 disabled:opacity-50"
      >
        {isSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
        {isEditing
          ? t("common.save_changes", "Save Changes")
          : t("admin_ops.add_space", "Add Space")}
      </button>
    </div>
  );
}

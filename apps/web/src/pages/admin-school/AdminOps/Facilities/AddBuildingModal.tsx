import { isAxiosError } from "axios";
import { Building, Loader2, X } from "lucide-react";
import type { ChangeEvent, FormEvent } from "react";
import { useEffect, useRef, useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import type {
  AdminBuilding,
  AdminBuildingCreatePayload,
  AdminBuildingStatus,
  AdminBuildingType,
} from "../../../../../shared/admin-physical-ops";
import { useCreateBuilding, useUpdateBuilding } from "../../../../hooks/admin-school/useAdminOps";

interface AddBuildingModalProps {
  isOpen: boolean;
  onClose: () => void;
  building?: AdminBuilding | null;
}

type Translate = ReturnType<typeof useTranslation>["t"];

interface BuildingFormState {
  name: string;
  code: string;
  address: string;
  floors: string;
  year_built: string;
  area_sqft: string;
  building_type: AdminBuildingType;
  status: AdminBuildingStatus;
  contact_name: string;
  contact_phone: string;
  contact_email: string;
  description: string;
}

type BuildingTextField = Exclude<keyof BuildingFormState, "building_type" | "status">;

const BUILDING_TYPES = [
  { value: "academic", label: "Academic" },
  { value: "administrative", label: "Administrative" },
  { value: "residential", label: "Residential" },
  { value: "sports", label: "Sports" },
  { value: "library", label: "Library" },
  { value: "laboratory", label: "Laboratory" },
  { value: "auditorium", label: "Auditorium" },
  { value: "cafeteria", label: "Cafeteria" },
  { value: "other", label: "Other" },
] as const satisfies ReadonlyArray<{ value: AdminBuildingType; label: string }>;

const STATUS_OPTIONS = [
  {
    value: "active",
    label: "Active",
    color: "bg-emerald-50 text-emerald-700 border-emerald-200",
  },
  {
    value: "under_construction",
    label: "Under Construction",
    color: "bg-amber-50 text-amber-700 border-amber-200",
  },
  {
    value: "renovation",
    label: "Renovation",
    color: "bg-blue-50 text-blue-700 border-blue-200",
  },
  {
    value: "decommissioned",
    label: "Decommissioned",
    color: "bg-gray-100 text-gray-500 border-gray-200",
  },
] as const satisfies ReadonlyArray<{
  value: AdminBuildingStatus;
  label: string;
  color: string;
}>;

const emptyForm: BuildingFormState = {
  name: "",
  code: "",
  address: "",
  floors: "",
  year_built: "",
  area_sqft: "",
  building_type: "academic",
  status: "active",
  contact_name: "",
  contact_phone: "",
  contact_email: "",
  description: "",
};

const inputClass =
  "w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent focus:bg-white transition-all";
const labelClass = "block text-xs font-semibold text-gray-600 mb-1.5";

function formFromBuilding(building?: AdminBuilding | null): BuildingFormState {
  if (!building) {
    return emptyForm;
  }
  return {
    name: building.name,
    code: building.code ?? "",
    address: building.address ?? "",
    floors: building.floors == null ? "" : String(building.floors),
    year_built: building.year_built == null ? "" : String(building.year_built),
    area_sqft: building.area_sqft == null ? "" : String(building.area_sqft),
    building_type: building.building_type ?? "academic",
    status: building.status,
    contact_name: building.contact_name ?? "",
    contact_phone: building.contact_phone ?? "",
    contact_email: building.contact_email ?? "",
    description: building.description ?? "",
  };
}

function errorMessage(error: unknown, fallback: string) {
  if (!isAxiosError<{ message?: string }>(error)) {
    return error instanceof Error && error.message ? error.message : fallback;
  }
  return error.response?.data?.message ?? fallback;
}

export default function AddBuildingModal(props: AddBuildingModalProps) {
  const model = useAddBuildingModalModel(props);

  if (!props.isOpen) {
    return null;
  }

  return <BuildingModalView model={model} />;
}

function useAddBuildingModalModel({ building, isOpen, onClose }: AddBuildingModalProps) {
  const { t } = useTranslation();
  const [form, setForm] = useState<BuildingFormState>(emptyForm);
  const createBuilding = useCreateBuilding();
  const updateBuilding = useUpdateBuilding();
  const nameRef = useRef<HTMLInputElement>(null);
  const isEditing = Boolean(building);

  useEffect(() => {
    if (isOpen) {
      setForm(formFromBuilding(building));
      nameRef.current?.focus();
    }
  }, [building, isOpen]);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!form.name.trim()) {
      toast.error(t("admin_ops.building_name_required", "Building name is required"));
      return;
    }
    saveBuilding({
      building,
      createBuilding,
      isEditing,
      onClose,
      payload: toBuildingPayload(form),
      t,
      updateBuilding,
    });
  };

  return {
    form,
    handleSubmit,
    isEditing,
    isSaving: createBuilding.isPending || updateBuilding.isPending,
    nameRef,
    onClose,
    setBuildingType: (value: string) => setBuildingTypeValue(value, setForm),
    setField: (field: BuildingTextField) => setTextFieldValue(field, setForm),
    setStatus: (status: AdminBuildingStatus) => setForm((current) => ({ ...current, status })),
    t,
    title: isEditing
      ? t("admin_ops.edit_building", "Edit Building")
      : t("admin_ops.add_building", "Add Building"),
  };
}

function saveBuilding({
  building,
  createBuilding,
  isEditing,
  onClose,
  payload,
  t,
  updateBuilding,
}: {
  building?: AdminBuilding | null;
  createBuilding: ReturnType<typeof useCreateBuilding>;
  isEditing: boolean;
  onClose: () => void;
  payload: AdminBuildingCreatePayload;
  t: Translate;
  updateBuilding: ReturnType<typeof useUpdateBuilding>;
}) {
  if (isEditing && building) {
    updateBuilding.mutate(
      { id: building.id, ...payload },
      {
        onError: (error) => {
          toast.error(
            errorMessage(error, t("admin_ops.building_update_failed", "Failed to update building")),
          );
        },
        onSuccess: () => {
          toast.success(t("admin_ops.building_updated", "Building updated successfully"));
          onClose();
        },
      },
    );
    return;
  }

  createBuilding.mutate(payload, {
    onError: (error) => {
      toast.error(
        errorMessage(error, t("admin_ops.building_add_failed", "Failed to add building")),
      );
    },
    onSuccess: () => {
      toast.success(t("admin_ops.building_added", "Building added successfully"));
      onClose();
    },
  });
}

function setTextFieldValue(
  field: BuildingTextField,
  setForm: (updater: (current: BuildingFormState) => BuildingFormState) => void,
) {
  return (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    setForm((current) => ({ ...current, [field]: event.target.value }));
  };
}

function setBuildingTypeValue(
  value: string,
  setForm: (updater: (current: BuildingFormState) => BuildingFormState) => void,
) {
  if (isBuildingType(value)) {
    setForm((current) => ({ ...current, building_type: value }));
  }
}

function isBuildingType(value: string): value is AdminBuildingType {
  return BUILDING_TYPES.some((type) => type.value === value);
}

function toBuildingPayload(form: BuildingFormState): AdminBuildingCreatePayload {
  const payload: AdminBuildingCreatePayload = {
    address: form.address.trim(),
    building_type: form.building_type,
    code: form.code.trim(),
    contact_email: form.contact_email.trim(),
    contact_name: form.contact_name.trim(),
    contact_phone: form.contact_phone.trim(),
    description: form.description.trim(),
    name: form.name.trim(),
    status: form.status,
  };
  addNumericBuildingFields(payload, form);
  return payload;
}

function addNumericBuildingFields(
  payload: AdminBuildingCreatePayload,
  form: Pick<BuildingFormState, "area_sqft" | "floors" | "year_built">,
) {
  if (form.floors !== "") {
    payload.floors = Number.parseInt(form.floors, 10);
  }
  if (form.year_built !== "") {
    payload.year_built = Number.parseInt(form.year_built, 10);
  }
  if (form.area_sqft !== "") {
    payload.area_sqft = Number.parseFloat(form.area_sqft);
  }
}

function BuildingModalView({ model }: { model: ReturnType<typeof useAddBuildingModalModel> }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm">
      <button
        type="button"
        aria-label={model.t("common.close", "Close")}
        onClick={model.onClose}
        className="absolute inset-0 h-full w-full cursor-default"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="building-modal-title"
        className="relative flex max-h-[90vh] w-full max-w-2xl animate-in flex-col overflow-hidden rounded-2xl bg-white shadow-2xl fade-in zoom-in-95 duration-200"
      >
        <BuildingModalHeader model={model} />
        <form onSubmit={model.handleSubmit} className="flex min-h-0 flex-1 flex-col">
          <BuildingFormFields model={model} />
          <BuildingModalFooter model={model} />
        </form>
      </div>
    </div>
  );
}

function BuildingModalHeader({ model }: { model: ReturnType<typeof useAddBuildingModalModel> }) {
  return (
    <div className="flex shrink-0 items-center justify-between border-gray-100 border-b px-6 py-5">
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
          <Building className="h-5 w-5" />
        </div>
        <div>
          <h2 id="building-modal-title" className="font-bold text-gray-900 text-lg">
            {model.title}
          </h2>
          <p className="text-gray-500 text-xs">
            {model.isEditing
              ? model.t("admin_ops.update_campus_building", "Update campus building details")
              : model.t("admin_ops.register_campus_building", "Register a new campus building")}
          </p>
        </div>
      </div>
      <button
        type="button"
        onClick={model.onClose}
        className="rounded-xl p-2 text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-600"
        aria-label={model.t("common.close", "Close")}
      >
        <X className="h-5 w-5" />
      </button>
    </div>
  );
}

function BuildingFormFields({ model }: { model: ReturnType<typeof useAddBuildingModalModel> }) {
  return (
    <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
      <BuildingIdentityFields model={model} />
      <BuildingInputField
        id="building-address"
        label={model.t("admin_ops.address", "Address")}
        placeholder={model.t("admin_ops.full_street_address", "Full street address")}
        value={model.form.address}
        onChange={model.setField("address")}
      />
      <BuildingTypeAndStatusFields model={model} />
      <BuildingNumberFields model={model} />
      <BuildingContactFields model={model} />
      <BuildingDescriptionField model={model} />
    </div>
  );
}

function BuildingIdentityFields({ model }: { model: ReturnType<typeof useAddBuildingModalModel> }) {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
      <div className="sm:col-span-2">
        <label htmlFor="building-name" className={labelClass}>
          {model.t("admin_ops.building_name", "Building Name")} *
        </label>
        <input
          id="building-name"
          ref={model.nameRef}
          type="text"
          value={model.form.name}
          onChange={model.setField("name")}
          placeholder={model.t("admin_ops.building_name_placeholder", "e.g. Science Block A")}
          className={inputClass}
          required
        />
      </div>
      <BuildingInputField
        id="building-code"
        label={model.t("admin_ops.code", "Code")}
        placeholder="SBA"
        value={model.form.code}
        onChange={model.setField("code")}
      />
    </div>
  );
}

function BuildingInputField({
  id,
  label,
  max,
  min,
  onChange,
  placeholder,
  step,
  type = "text",
  value,
}: {
  id: string;
  label: string;
  max?: number;
  min?: number;
  onChange: (event: ChangeEvent<HTMLInputElement>) => void;
  placeholder: string;
  step?: string;
  type?: "email" | "number" | "tel" | "text";
  value: string;
}) {
  return (
    <div>
      <label htmlFor={id} className={labelClass}>
        {label}
      </label>
      <input
        id={id}
        type={type}
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        className={inputClass}
      />
    </div>
  );
}

function BuildingTypeAndStatusFields({
  model,
}: {
  model: ReturnType<typeof useAddBuildingModalModel>;
}) {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <BuildingTypeField model={model} />
      <BuildingStatusField model={model} />
    </div>
  );
}

function BuildingTypeField({ model }: { model: ReturnType<typeof useAddBuildingModalModel> }) {
  return (
    <div>
      <label htmlFor="building-type" className={labelClass}>
        {model.t("admin_ops.building_type", "Building Type")}
      </label>
      <select
        id="building-type"
        value={model.form.building_type}
        onChange={(event) => model.setBuildingType(event.target.value)}
        className={inputClass}
      >
        {BUILDING_TYPES.map((type) => (
          <option key={type.value} value={type.value}>
            {model.t(`admin_ops.building_types.${type.value}`, type.label)}
          </option>
        ))}
      </select>
    </div>
  );
}

function BuildingStatusField({ model }: { model: ReturnType<typeof useAddBuildingModalModel> }) {
  return (
    <fieldset className="min-w-0 border-0 p-0">
      <legend className={labelClass}>{model.t("admin_ops.status", "Status")}</legend>
      <div className="mt-0.5 flex flex-wrap gap-2">
        {STATUS_OPTIONS.map((option) => (
          <BuildingStatusButton key={option.value} model={model} option={option} />
        ))}
      </div>
    </fieldset>
  );
}

function BuildingStatusButton({
  model,
  option,
}: {
  model: ReturnType<typeof useAddBuildingModalModel>;
  option: (typeof STATUS_OPTIONS)[number];
}) {
  const isSelected = model.form.status === option.value;

  return (
    <button
      type="button"
      onClick={() => model.setStatus(option.value)}
      className={`rounded-lg border px-3 py-1.5 font-medium text-xs transition-all ${
        isSelected
          ? `${option.color} ring-2 ring-indigo-300 ring-offset-1`
          : "border-gray-200 bg-gray-50 text-gray-400 hover:border-gray-300"
      }`}
    >
      {model.t(`admin_ops.building_status.${option.value}`, option.label)}
    </button>
  );
}

function BuildingNumberFields({ model }: { model: ReturnType<typeof useAddBuildingModalModel> }) {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
      <BuildingInputField
        id="building-floors"
        label={model.t("admin_ops.floors", "Floors")}
        max={200}
        min={1}
        placeholder="3"
        type="number"
        value={model.form.floors}
        onChange={model.setField("floors")}
      />
      <BuildingInputField
        id="building-year-built"
        label={model.t("admin_ops.year_built", "Year Built")}
        max={new Date().getFullYear() + 5}
        min={1800}
        placeholder="2015"
        type="number"
        value={model.form.year_built}
        onChange={model.setField("year_built")}
      />
      <BuildingInputField
        id="building-area"
        label={model.t("admin_ops.area_sqft", "Area (sq ft)")}
        min={0}
        placeholder="25000"
        step="0.01"
        type="number"
        value={model.form.area_sqft}
        onChange={model.setField("area_sqft")}
      />
    </div>
  );
}

function BuildingContactFields({ model }: { model: ReturnType<typeof useAddBuildingModalModel> }) {
  return (
    <section className="pt-1">
      <p className="mb-3 font-semibold text-gray-500 text-xs uppercase tracking-wider">
        {model.t("admin_ops.building_contact", "Building Contact")}
      </p>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <BuildingInputField
          id="building-contact-name"
          label={model.t("common.name", "Name")}
          placeholder={model.t("admin_ops.manager_name", "Manager name")}
          value={model.form.contact_name}
          onChange={model.setField("contact_name")}
        />
        <BuildingInputField
          id="building-contact-phone"
          label={model.t("common.phone", "Phone")}
          placeholder="+1 555-1234"
          type="tel"
          value={model.form.contact_phone}
          onChange={model.setField("contact_phone")}
        />
        <BuildingInputField
          id="building-contact-email"
          label={model.t("common.email", "Email")}
          placeholder="manager@school.edu"
          type="email"
          value={model.form.contact_email}
          onChange={model.setField("contact_email")}
        />
      </div>
    </section>
  );
}

function BuildingDescriptionField({
  model,
}: {
  model: ReturnType<typeof useAddBuildingModalModel>;
}) {
  return (
    <div>
      <label htmlFor="building-description" className={labelClass}>
        {model.t("admin_ops.description", "Description")}
      </label>
      <textarea
        id="building-description"
        value={model.form.description}
        onChange={model.setField("description")}
        rows={3}
        placeholder={model.t(
          "admin_ops.building_notes_placeholder",
          "Additional notes about this building...",
        )}
        className={`${inputClass} resize-none`}
        maxLength={500}
      />
      <p className="mt-1 text-end text-gray-400 text-xs">{model.form.description.length}/500</p>
    </div>
  );
}

function BuildingModalFooter({ model }: { model: ReturnType<typeof useAddBuildingModalModel> }) {
  return (
    <div className="flex shrink-0 items-center justify-end gap-3 border-gray-100 border-t bg-gray-50/50 px-6 py-4">
      <button
        type="button"
        onClick={model.onClose}
        className="rounded-xl border border-gray-200 bg-white px-5 py-2.5 font-medium text-gray-700 text-sm transition-colors hover:bg-gray-50"
      >
        {model.t("common.cancel", "Cancel")}
      </button>
      <button
        type="submit"
        disabled={model.isSaving || !model.form.name.trim()}
        className="flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 font-medium text-sm text-white transition-colors hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {model.isSaving ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" />
            {model.isEditing
              ? model.t("common.saving", "Saving...")
              : model.t("common.adding", "Adding...")}
          </>
        ) : model.isEditing ? (
          model.t("common.save_changes", "Save Changes")
        ) : (
          model.t("admin_ops.add_building", "Add Building")
        )}
      </button>
    </div>
  );
}

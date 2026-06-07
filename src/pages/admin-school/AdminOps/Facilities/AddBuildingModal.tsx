import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from "react";
import { isAxiosError } from "axios";
import { Building, Loader2, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import toast from "react-hot-toast";
import {
  useCreateBuilding,
  useUpdateBuilding,
} from "../../../../hooks/admin-school/useAdminOps";
import type {
  AdminBuilding,
  AdminBuildingCreatePayload,
  AdminBuildingStatus,
  AdminBuildingType,
} from "../../../../../shared/admin-physical-ops";

interface AddBuildingModalProps {
  isOpen: boolean;
  onClose: () => void;
  building?: AdminBuilding | null;
}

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
] as const;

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
] as const;

const emptyForm = {
  name: "",
  code: "",
  address: "",
  floors: "",
  year_built: "",
  area_sqft: "",
  building_type: "academic" as AdminBuildingType,
  status: "active" as AdminBuildingStatus,
  contact_name: "",
  contact_phone: "",
  contact_email: "",
  description: "",
};

function formFromBuilding(building?: AdminBuilding | null) {
  if (!building) return emptyForm;
  return {
    name: building.name,
    code: building.code ?? "",
    address: building.address ?? "",
    floors: building.floors == null ? "" : String(building.floors),
    year_built:
      building.year_built == null ? "" : String(building.year_built),
    area_sqft: building.area_sqft == null ? "" : String(building.area_sqft),
    building_type: building.building_type ?? "academic",
    status: building.status,
    contact_name: building.contact_name ?? "",
    contact_phone: building.contact_phone ?? "",
    contact_email: building.contact_email ?? "",
    description: building.description ?? "",
  };
}

function errorMessage(err: Error, fallback: string) {
  if (isAxiosError(err)) {
    const message = err.response?.data?.message;
    return typeof message === "string" ? message : fallback;
  }
  return fallback;
}

export default function AddBuildingModal({
  isOpen,
  onClose,
  building,
}: AddBuildingModalProps) {
  const { t } = useTranslation();
  const [form, setForm] = useState(emptyForm);
  const createBuilding = useCreateBuilding();
  const updateBuilding = useUpdateBuilding();
  const overlayRef = useRef<HTMLDivElement>(null);
  const nameRef = useRef<HTMLInputElement>(null);
  const isEditing = !!building;
  const isSaving = createBuilding.isPending || updateBuilding.isPending;

  useEffect(() => {
    if (isOpen) {
      setForm(formFromBuilding(building));
      nameRef.current?.focus();
    }
  }, [isOpen, building]);

  if (!isOpen) return null;

  const set =
    (field: keyof typeof emptyForm) =>
    (e: ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
      setForm((prev) => ({ ...prev, [field]: e.target.value }));

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) {
      toast.error(t("admin_ops.building_name_required", "Building name is required"));
      return;
    }

    const payload: AdminBuildingCreatePayload = {
      name: form.name.trim(),
      building_type: form.building_type,
      status: form.status,
      code: form.code.trim(),
      address: form.address.trim(),
      contact_name: form.contact_name.trim(),
      contact_phone: form.contact_phone.trim(),
      contact_email: form.contact_email.trim(),
      description: form.description.trim(),
    };
    if (form.floors !== "") payload.floors = Number.parseInt(form.floors, 10);
    if (form.year_built !== "") {
      payload.year_built = Number.parseInt(form.year_built, 10);
    }
    if (form.area_sqft !== "") payload.area_sqft = Number.parseFloat(form.area_sqft);

    if (isEditing && building) {
      updateBuilding.mutate(
        {
          id: building.id,
          ...payload,
        },
        {
          onSuccess: () => {
            toast.success(
              t("admin_ops.building_updated", "Building updated successfully"),
            );
            onClose();
          },
          onError: (err) => {
            toast.error(
              errorMessage(
                err,
                t("admin_ops.building_update_failed", "Failed to update building"),
              ),
            );
          },
        },
      );
      return;
    }

    createBuilding.mutate(payload, {
      onSuccess: () => {
        toast.success(t("admin_ops.building_added", "Building added successfully"));
        onClose();
      },
      onError: (err) => {
        toast.error(
          errorMessage(
            err,
            t("admin_ops.building_add_failed", "Failed to add building"),
          ),
        );
      },
    });
  };

  const inputCls =
    "w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent focus:bg-white transition-all";
  const labelCls = "block text-xs font-semibold text-gray-600 mb-1.5";
  const title = isEditing
    ? t("admin_ops.edit_building", "Edit Building")
    : t("admin_ops.add_building", "Add Building");

  return (
    <div
      ref={overlayRef}
      onClick={(e) => e.target === overlayRef.current && onClose()}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4"
    >
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        <div className="flex items-center justify-between px-6 py-5 border-b border-gray-100 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
              <Building className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-gray-900">{title}</h2>
              <p className="text-xs text-gray-500">
                {isEditing
                  ? t("admin_ops.update_campus_building", "Update campus building details")
                  : t("admin_ops.register_campus_building", "Register a new campus building")}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition-colors"
            aria-label={t("common.close", "Close")}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto">
          <div className="px-6 py-5 space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="sm:col-span-2">
                <label className={labelCls}>
                  {t("admin_ops.building_name", "Building Name")} *
                </label>
                <input
                  ref={nameRef}
                  type="text"
                  value={form.name}
                  onChange={set("name")}
                  placeholder={t("admin_ops.building_name_placeholder", "e.g. Science Block A")}
                  className={inputCls}
                  required
                />
              </div>
              <div>
                <label className={labelCls}>{t("admin_ops.code", "Code")}</label>
                <input
                  type="text"
                  value={form.code}
                  onChange={set("code")}
                  placeholder="SBA"
                  className={inputCls}
                />
              </div>
            </div>

            <div>
              <label className={labelCls}>{t("admin_ops.address", "Address")}</label>
              <input
                type="text"
                value={form.address}
                onChange={set("address")}
                placeholder={t("admin_ops.full_street_address", "Full street address")}
                className={inputCls}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className={labelCls}>
                  {t("admin_ops.building_type", "Building Type")}
                </label>
                <select
                  value={form.building_type}
                  onChange={set("building_type")}
                  className={inputCls}
                >
                  {BUILDING_TYPES.map((type) => (
                    <option key={type.value} value={type.value}>
                      {t(`admin_ops.building_types.${type.value}`, type.label)}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className={labelCls}>{t("admin_ops.status", "Status")}</label>
                <div className="flex flex-wrap gap-2 mt-0.5">
                  {STATUS_OPTIONS.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() =>
                        setForm((prev) => ({ ...prev, status: opt.value }))
                      }
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-all ${
                        form.status === opt.value
                          ? `${opt.color} ring-2 ring-offset-1 ring-indigo-300`
                          : "bg-gray-50 text-gray-400 border-gray-200 hover:border-gray-300"
                      }`}
                    >
                      {t(`admin_ops.building_status.${opt.value}`, opt.label)}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className={labelCls}>{t("admin_ops.floors", "Floors")}</label>
                <input
                  type="number"
                  min="1"
                  max="200"
                  value={form.floors}
                  onChange={set("floors")}
                  placeholder="3"
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>
                  {t("admin_ops.year_built", "Year Built")}
                </label>
                <input
                  type="number"
                  min="1800"
                  max={new Date().getFullYear() + 5}
                  value={form.year_built}
                  onChange={set("year_built")}
                  placeholder="2015"
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>
                  {t("admin_ops.area_sqft", "Area (sq ft)")}
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={form.area_sqft}
                  onChange={set("area_sqft")}
                  placeholder="25000"
                  className={inputCls}
                />
              </div>
            </div>

            <div className="pt-1">
              <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-3">
                {t("admin_ops.building_contact", "Building Contact")}
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className={labelCls}>{t("common.name", "Name")}</label>
                  <input
                    type="text"
                    value={form.contact_name}
                    onChange={set("contact_name")}
                    placeholder={t("admin_ops.manager_name", "Manager name")}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className={labelCls}>{t("common.phone", "Phone")}</label>
                  <input
                    type="tel"
                    value={form.contact_phone}
                    onChange={set("contact_phone")}
                    placeholder="+1 555-1234"
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className={labelCls}>{t("common.email", "Email")}</label>
                  <input
                    type="email"
                    value={form.contact_email}
                    onChange={set("contact_email")}
                    placeholder="manager@school.edu"
                    className={inputCls}
                  />
                </div>
              </div>
            </div>

            <div>
              <label className={labelCls}>
                {t("admin_ops.description", "Description")}
              </label>
              <textarea
                value={form.description}
                onChange={set("description")}
                rows={3}
                placeholder={t("admin_ops.building_notes_placeholder", "Additional notes about this building...")}
                className={`${inputCls} resize-none`}
                maxLength={500}
              />
              <p className="text-xs text-gray-400 text-end mt-1">
                {form.description.length}/500
              </p>
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-gray-100 shrink-0 bg-gray-50/50">
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2.5 text-sm font-medium text-gray-700 bg-white border border-gray-200 rounded-xl hover:bg-gray-50 transition-colors"
            >
              {t("common.cancel", "Cancel")}
            </button>
            <button
              type="submit"
              disabled={isSaving || !form.name.trim()}
              className="px-5 py-2.5 text-sm font-medium text-white bg-indigo-600 rounded-xl hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center gap-2"
            >
              {isSaving ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  {isEditing
                    ? t("common.saving", "Saving...")
                    : t("common.adding", "Adding...")}
                </>
              ) : isEditing ? (
                t("common.save_changes", "Save Changes")
              ) : (
                t("admin_ops.add_building", "Add Building")
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

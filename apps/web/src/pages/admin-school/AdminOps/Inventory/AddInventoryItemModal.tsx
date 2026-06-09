import { isAxiosError } from "axios";
import { Loader2, Package, X } from "lucide-react";
import type { ChangeEvent, FormEvent } from "react";
import { useEffect, useRef, useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import type {
  AdminInventoryCreatePayload,
  AdminInventoryItem,
  AdminInventoryStatus,
} from "../../../../../shared/admin-physical-ops";
import { useCreateInventory, useUpdateInventory } from "../../../../hooks/admin-school/useAdminOps";

interface AddInventoryItemModalProps {
  isOpen: boolean;
  onClose: () => void;
  item?: AdminInventoryItem | null;
}

type Translate = ReturnType<typeof useTranslation>["t"];

interface InventoryFormState {
  item_name: string;
  category: string;
  quantity: string;
  minimum_quantity: string;
  unit: string;
  location: string;
  status: AdminInventoryStatus;
}

type InventoryTextField = Exclude<keyof InventoryFormState, "status">;

const STATUS_OPTIONS = [
  {
    value: "in-stock",
    label: "In Stock",
    color: "bg-emerald-50 text-emerald-700 border-emerald-200",
  },
  {
    value: "low-stock",
    label: "Low Stock",
    color: "bg-amber-50 text-amber-700 border-amber-200",
  },
  {
    value: "out-of-stock",
    label: "Out of Stock",
    color: "bg-rose-50 text-rose-700 border-rose-200",
  },
] as const satisfies ReadonlyArray<{
  value: AdminInventoryStatus;
  label: string;
  color: string;
}>;

const emptyForm: InventoryFormState = {
  item_name: "",
  category: "",
  quantity: "",
  minimum_quantity: "",
  unit: "",
  location: "",
  status: "in-stock",
};

const inputClass =
  "w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent focus:bg-white transition-all";
const labelClass = "block text-xs font-semibold text-gray-600 mb-1.5";

function formFromItem(item?: AdminInventoryItem | null): InventoryFormState {
  if (!item) {
    return emptyForm;
  }
  return {
    item_name: item.item_name,
    category: item.category ?? "",
    quantity: String(item.quantity),
    minimum_quantity: String(item.minimum_quantity),
    unit: item.unit ?? "",
    location: item.location ?? "",
    status: item.status,
  };
}

function errorMessage(error: unknown, fallback: string) {
  if (!isAxiosError<{ message?: string }>(error)) {
    return error instanceof Error && error.message ? error.message : fallback;
  }
  return error.response?.data?.message ?? fallback;
}

export default function AddInventoryItemModal(props: AddInventoryItemModalProps) {
  const model = useInventoryModalModel(props);

  if (!props.isOpen) {
    return null;
  }

  return <InventoryModalView model={model} />;
}

function useInventoryModalModel({ isOpen, item, onClose }: AddInventoryItemModalProps) {
  const { t } = useTranslation();
  const [form, setForm] = useState<InventoryFormState>(emptyForm);
  const createInventory = useCreateInventory();
  const updateInventory = useUpdateInventory();
  const nameRef = useRef<HTMLInputElement>(null);
  const isEditing = Boolean(item);

  useEffect(() => {
    if (isOpen) {
      setForm(formFromItem(item));
      nameRef.current?.focus();
    }
  }, [isOpen, item]);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!form.item_name.trim()) {
      toast.error(t("admin_ops.item_name_required", "Item name is required"));
      return;
    }
    saveInventoryItem({
      createInventory,
      form,
      isEditing,
      item,
      onClose,
      t,
      updateInventory,
    });
  };

  return {
    form,
    handleSubmit,
    isEditing,
    isSaving: createInventory.isPending || updateInventory.isPending,
    nameRef,
    onClose,
    setField: (field: InventoryTextField) => setInventoryTextField(field, setForm),
    setStatus: (status: AdminInventoryStatus) => setForm((current) => ({ ...current, status })),
    t,
    title: isEditing
      ? t("admin_ops.edit_item", "Edit Inventory Item")
      : t("admin_ops.add_inventory_item", "Add Inventory Item"),
  };
}

function saveInventoryItem({
  createInventory,
  form,
  isEditing,
  item,
  onClose,
  t,
  updateInventory,
}: {
  createInventory: ReturnType<typeof useCreateInventory>;
  form: InventoryFormState;
  isEditing: boolean;
  item?: AdminInventoryItem | null;
  onClose: () => void;
  t: Translate;
  updateInventory: ReturnType<typeof useUpdateInventory>;
}) {
  const payload = toInventoryPayload(form, { includeEmptyOptionalText: isEditing });

  if (isEditing && item) {
    updateInventory.mutate(
      { id: item.id, ...payload },
      {
        onError: (error) => {
          toast.error(
            errorMessage(error, t("admin_ops.item_update_failed", "Failed to update item")),
          );
        },
        onSuccess: () => {
          toast.success(t("admin_ops.item_updated", "Item updated successfully"));
          onClose();
        },
      },
    );
    return;
  }

  createInventory.mutate(payload, {
    onError: (error) => {
      toast.error(errorMessage(error, t("admin_ops.item_add_failed", "Failed to add item")));
    },
    onSuccess: () => {
      toast.success(t("admin_ops.item_added", "Item added successfully"));
      onClose();
    },
  });
}

function setInventoryTextField(
  field: InventoryTextField,
  setForm: (updater: (current: InventoryFormState) => InventoryFormState) => void,
) {
  return (event: ChangeEvent<HTMLInputElement>) => {
    setForm((current) => ({ ...current, [field]: event.target.value }));
  };
}

function toInventoryPayload(
  form: InventoryFormState,
  { includeEmptyOptionalText }: { includeEmptyOptionalText: boolean },
) {
  const payload: AdminInventoryCreatePayload = {
    item_name: form.item_name.trim(),
    status: form.status,
  };
  addInventoryNumbers(payload, form);
  addOptionalInventoryText(payload, form, includeEmptyOptionalText);
  return payload;
}

function addInventoryNumbers(
  payload: AdminInventoryCreatePayload,
  form: Pick<InventoryFormState, "minimum_quantity" | "quantity">,
) {
  if (form.quantity !== "") {
    payload.quantity = Number.parseInt(form.quantity, 10);
  }
  if (form.minimum_quantity !== "") {
    payload.minimum_quantity = Number.parseInt(form.minimum_quantity, 10);
  }
}

function addOptionalInventoryText(
  payload: AdminInventoryCreatePayload,
  form: Pick<InventoryFormState, "category" | "location" | "unit">,
  includeEmptyOptionalText: boolean,
) {
  const category = form.category.trim();
  const location = form.location.trim();
  const unit = form.unit.trim();

  if (category || includeEmptyOptionalText) {
    payload.category = category;
  }
  if (location || includeEmptyOptionalText) {
    payload.location = location;
  }
  if (unit || includeEmptyOptionalText) {
    payload.unit = unit;
  }
}

function InventoryModalView({ model }: { model: ReturnType<typeof useInventoryModalModel> }) {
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
        aria-labelledby="inventory-modal-title"
        className="relative flex max-h-[90vh] w-full max-w-2xl animate-in flex-col overflow-hidden rounded-2xl bg-white shadow-2xl fade-in zoom-in-95 duration-200"
      >
        <InventoryModalHeader model={model} />
        <form onSubmit={model.handleSubmit} className="flex min-h-0 flex-1 flex-col">
          <InventoryFormFields model={model} />
          <InventoryModalFooter model={model} />
        </form>
      </div>
    </div>
  );
}

function InventoryModalHeader({ model }: { model: ReturnType<typeof useInventoryModalModel> }) {
  return (
    <div className="flex shrink-0 items-center justify-between border-gray-100 border-b px-6 py-5">
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
          <Package className="h-5 w-5" />
        </div>
        <div>
          <h2 id="inventory-modal-title" className="font-bold text-gray-900 text-lg">
            {model.title}
          </h2>
          <p className="text-gray-500 text-xs">
            {model.isEditing
              ? model.t("admin_ops.update_asset_supply", "Update asset or supply details")
              : model.t("admin_ops.register_asset_supply", "Register a new asset or supply")}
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

function InventoryFormFields({ model }: { model: ReturnType<typeof useInventoryModalModel> }) {
  return (
    <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
      <InventoryIdentityFields model={model} />
      <InventoryQuantityFields model={model} />
      <InventoryTextInput
        id="inventory-location"
        label={model.t("admin_ops.location", "Location")}
        placeholder={model.t("admin_ops.location_placeholder", "e.g. Warehouse B, Shelf 3")}
        value={model.form.location}
        onChange={model.setField("location")}
      />
      <InventoryStatusField model={model} />
    </div>
  );
}

function InventoryIdentityFields({ model }: { model: ReturnType<typeof useInventoryModalModel> }) {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <div>
        <label htmlFor="inventory-item-name" className={labelClass}>
          {model.t("admin_ops.item_name", "Item Name")} *
        </label>
        <input
          id="inventory-item-name"
          ref={model.nameRef}
          type="text"
          value={model.form.item_name}
          onChange={model.setField("item_name")}
          placeholder={model.t("admin_ops.item_name_placeholder", "e.g. Whiteboard Marker")}
          className={inputClass}
          required
        />
      </div>
      <InventoryTextInput
        id="inventory-category"
        label={model.t("admin_ops.category", "Category")}
        placeholder={model.t("admin_ops.category_placeholder", "e.g. Office Supplies")}
        value={model.form.category}
        onChange={model.setField("category")}
      />
    </div>
  );
}

function InventoryQuantityFields({ model }: { model: ReturnType<typeof useInventoryModalModel> }) {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
      <InventoryTextInput
        id="inventory-quantity"
        label={model.t("admin_ops.quantity", "Quantity")}
        min={0}
        placeholder="100"
        type="number"
        value={model.form.quantity}
        onChange={model.setField("quantity")}
      />
      <InventoryTextInput
        id="inventory-minimum-quantity"
        label={model.t("admin_ops.minimum_quantity", "Min. Quantity")}
        min={0}
        placeholder="20"
        type="number"
        value={model.form.minimum_quantity}
        onChange={model.setField("minimum_quantity")}
      />
      <InventoryTextInput
        id="inventory-unit"
        label={model.t("admin_ops.unit", "Unit")}
        placeholder={model.t("admin_ops.unit_placeholder", "e.g. pcs, boxes")}
        value={model.form.unit}
        onChange={model.setField("unit")}
      />
    </div>
  );
}

function InventoryTextInput({
  id,
  label,
  min,
  onChange,
  placeholder,
  type = "text",
  value,
}: {
  id: string;
  label: string;
  min?: number;
  onChange: (event: ChangeEvent<HTMLInputElement>) => void;
  placeholder: string;
  type?: "number" | "text";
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
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        className={inputClass}
      />
    </div>
  );
}

function InventoryStatusField({ model }: { model: ReturnType<typeof useInventoryModalModel> }) {
  return (
    <fieldset className="min-w-0 border-0 p-0">
      <legend className={labelClass}>{model.t("admin_ops.status", "Status")}</legend>
      <div className="mt-0.5 flex flex-wrap gap-2">
        {STATUS_OPTIONS.map((option) => (
          <InventoryStatusButton key={option.value} model={model} option={option} />
        ))}
      </div>
    </fieldset>
  );
}

function InventoryStatusButton({
  model,
  option,
}: {
  model: ReturnType<typeof useInventoryModalModel>;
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
      {model.t(`admin_ops.inventory_status.${option.value}`, option.label)}
    </button>
  );
}

function InventoryModalFooter({ model }: { model: ReturnType<typeof useInventoryModalModel> }) {
  return (
    <div className="flex shrink-0 items-center justify-end gap-3 border-gray-100 border-t px-6 py-4">
      <button
        type="button"
        onClick={model.onClose}
        className="rounded-xl px-4 py-2.5 font-medium text-gray-700 text-sm transition-colors hover:bg-gray-100"
      >
        {model.t("common.cancel", "Cancel")}
      </button>
      <button
        type="submit"
        disabled={model.isSaving}
        className="flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 font-medium text-sm text-white transition-colors hover:bg-indigo-700 disabled:opacity-50"
      >
        {model.isSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
        {model.isEditing
          ? model.t("common.save_changes", "Save Changes")
          : model.t("admin_ops.add_item", "Add Item")}
      </button>
    </div>
  );
}

import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { isAxiosError } from "axios";
import { Loader2, Package, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import toast from "react-hot-toast";
import {
  useCreateInventory,
  useUpdateInventory,
} from "../../../../hooks/admin-school/useAdminOps";
import type {
  AdminInventoryCreatePayload,
  AdminInventoryItem,
  AdminInventoryStatus,
} from "../../../../../shared/admin-physical-ops";

interface AddInventoryItemModalProps {
  isOpen: boolean;
  onClose: () => void;
  item?: AdminInventoryItem | null;
}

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
] as const;

const emptyForm = {
  item_name: "",
  category: "",
  quantity: "",
  minimum_quantity: "",
  unit: "",
  location: "",
  status: "in-stock" as AdminInventoryStatus,
};

function formFromItem(item?: AdminInventoryItem | null) {
  if (!item) return emptyForm;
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

function errorMessage(err: Error, fallback: string) {
  if (isAxiosError(err)) {
    const message = err.response?.data?.message;
    return typeof message === "string" ? message : fallback;
  }
  return fallback;
}

export default function AddInventoryItemModal({
  isOpen,
  onClose,
  item,
}: AddInventoryItemModalProps) {
  const { t } = useTranslation();
  const [form, setForm] = useState(emptyForm);
  const createInventory = useCreateInventory();
  const updateInventory = useUpdateInventory();
  const overlayRef = useRef<HTMLDivElement>(null);
  const nameRef = useRef<HTMLInputElement>(null);
  const isEditing = !!item;
  const isSaving = createInventory.isPending || updateInventory.isPending;

  useEffect(() => {
    if (isOpen) {
      setForm(formFromItem(item));
      nameRef.current?.focus();
    }
  }, [isOpen, item]);

  if (!isOpen) return null;

  const set =
    (field: keyof typeof emptyForm) =>
    (e: ChangeEvent<HTMLInputElement>) =>
      setForm((prev) => ({ ...prev, [field]: e.target.value }));

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!form.item_name.trim()) {
      toast.error(t("admin_ops.item_name_required", "Item name is required"));
      return;
    }

    const payload: AdminInventoryCreatePayload = {
      item_name: form.item_name.trim(),
      status: form.status,
    };
    if (form.category.trim()) payload.category = form.category.trim();
    if (form.quantity !== "") payload.quantity = Number.parseInt(form.quantity, 10);
    if (form.minimum_quantity !== "") {
      payload.minimum_quantity = Number.parseInt(form.minimum_quantity, 10);
    }
    if (form.unit.trim()) payload.unit = form.unit.trim();
    if (form.location.trim()) payload.location = form.location.trim();

    if (isEditing && item) {
      updateInventory.mutate(
        {
          id: item.id,
          ...payload,
          category: form.category.trim(),
          unit: form.unit.trim(),
          location: form.location.trim(),
        },
        {
          onSuccess: () => {
            toast.success(t("admin_ops.item_updated", "Item updated successfully"));
            onClose();
          },
          onError: (err) => {
            toast.error(
              errorMessage(
                err,
                t("admin_ops.item_update_failed", "Failed to update item"),
              ),
            );
          },
        },
      );
      return;
    }

    createInventory.mutate(payload, {
      onSuccess: () => {
        toast.success(t("admin_ops.item_added", "Item added successfully"));
        onClose();
      },
      onError: (err) => {
        toast.error(
          errorMessage(err, t("admin_ops.item_add_failed", "Failed to add item")),
        );
      },
    });
  };

  const inputCls =
    "w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent focus:bg-white transition-all";
  const labelCls = "block text-xs font-semibold text-gray-600 mb-1.5";
  const title = isEditing
    ? t("admin_ops.edit_item", "Edit Inventory Item")
    : t("admin_ops.add_inventory_item", "Add Inventory Item");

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
              <Package className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-gray-900">{title}</h2>
              <p className="text-xs text-gray-500">
                {isEditing
                  ? t("admin_ops.update_asset_supply", "Update asset or supply details")
                  : t("admin_ops.register_asset_supply", "Register a new asset or supply")}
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
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className={labelCls}>
                  {t("admin_ops.item_name", "Item Name")} *
                </label>
                <input
                  ref={nameRef}
                  type="text"
                  value={form.item_name}
                  onChange={set("item_name")}
                  placeholder={t("admin_ops.item_name_placeholder", "e.g. Whiteboard Marker")}
                  className={inputCls}
                  required
                />
              </div>
              <div>
                <label className={labelCls}>{t("admin_ops.category", "Category")}</label>
                <input
                  type="text"
                  value={form.category}
                  onChange={set("category")}
                  placeholder={t("admin_ops.category_placeholder", "e.g. Office Supplies")}
                  className={inputCls}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className={labelCls}>{t("admin_ops.quantity", "Quantity")}</label>
                <input
                  type="number"
                  min="0"
                  value={form.quantity}
                  onChange={set("quantity")}
                  placeholder="100"
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>
                  {t("admin_ops.minimum_quantity", "Min. Quantity")}
                </label>
                <input
                  type="number"
                  min="0"
                  value={form.minimum_quantity}
                  onChange={set("minimum_quantity")}
                  placeholder="20"
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>{t("admin_ops.unit", "Unit")}</label>
                <input
                  type="text"
                  value={form.unit}
                  onChange={set("unit")}
                  placeholder={t("admin_ops.unit_placeholder", "e.g. pcs, boxes")}
                  className={inputCls}
                />
              </div>
            </div>

            <div>
              <label className={labelCls}>{t("admin_ops.location", "Location")}</label>
              <input
                type="text"
                value={form.location}
                onChange={set("location")}
                placeholder={t("admin_ops.location_placeholder", "e.g. Warehouse B, Shelf 3")}
                className={inputCls}
              />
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
                    {t(`admin_ops.inventory_status.${opt.value}`, opt.label)}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-gray-100 shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl text-sm font-medium text-gray-700 hover:bg-gray-100 transition-colors"
            >
              {t("common.cancel", "Cancel")}
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="px-5 py-2.5 rounded-xl text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 transition-colors flex items-center gap-2 disabled:opacity-50"
            >
              {isSaving && <Loader2 className="w-4 h-4 animate-spin" />}
              {isEditing
                ? t("common.save_changes", "Save Changes")
                : t("admin_ops.add_item", "Add Item")}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

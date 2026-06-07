import { isAxiosError } from "axios";
import { Bus, Loader2, X } from "lucide-react";
import type { ChangeEvent, FormEvent, MouseEvent } from "react";
import { useEffect, useRef, useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import {
  type CreateTransportationPayload,
  type Transportation as TransportationRoute,
  type TransportationStatus,
  type UpdateTransportationPayload,
  useCreateTransportation,
  useUpdateTransportation,
} from "../../../../hooks/admin-school/useAdminOps";

interface AddRouteModalProps {
  isOpen: boolean;
  onClose: () => void;
  route?: TransportationRoute | null;
  onSaved?: (route: TransportationRoute) => void;
}

interface RouteFormState {
  route_name: string;
  driver_name: string;
  driver_phone: string;
  vehicle_number: string;
  capacity: string;
  stops: string;
  status: TransportationStatus;
}

const STATUS_OPTIONS: Array<{
  value: TransportationStatus;
  labelKey: string;
  fallback: string;
  color: string;
}> = [
  {
    value: "active",
    labelKey: "common.status_active",
    fallback: "Active",
    color: "bg-emerald-50 text-emerald-700 border-emerald-200",
  },
  {
    value: "inactive",
    labelKey: "common.status_inactive",
    fallback: "Inactive",
    color: "bg-gray-100 text-gray-500 border-gray-200",
  },
  {
    value: "maintenance",
    labelKey: "common.status_maintenance",
    fallback: "Maintenance",
    color: "bg-amber-50 text-amber-700 border-amber-200",
  },
];

const initialForm: RouteFormState = {
  route_name: "",
  driver_name: "",
  driver_phone: "",
  vehicle_number: "",
  capacity: "",
  stops: "",
  status: "active",
};

const formId = "transport-route-form";

function formFromRoute(route: TransportationRoute | null | undefined): RouteFormState {
  if (!route) return { ...initialForm };
  return {
    route_name: route.route_name,
    driver_name: route.driver_name ?? "",
    driver_phone: route.driver_phone ?? "",
    vehicle_number: route.vehicle_number ?? "",
    capacity:
      typeof route.capacity === "number" && Number.isFinite(route.capacity)
        ? String(route.capacity)
        : "",
    stops: route.stops ?? "",
    status: route.status,
  };
}

function readErrorMessage(error: Error, fallback: string) {
  if (!isAxiosError<{ message?: string }>(error)) {
    return fallback;
  }
  return error.response?.data?.message || fallback;
}

export default function AddRouteModal({
  isOpen,
  onClose,
  route,
  onSaved,
}: AddRouteModalProps) {
  const { t } = useTranslation();
  const [form, setForm] = useState<RouteFormState>(() => formFromRoute(route));
  const createTransportation = useCreateTransportation();
  const updateTransportation = useUpdateTransportation();
  const overlayRef = useRef<HTMLDivElement>(null);
  const nameRef = useRef<HTMLInputElement>(null);
  const isEditing = Boolean(route);
  const isSubmitting =
    createTransportation.isPending || updateTransportation.isPending;

  useEffect(() => {
    if (isOpen) {
      setForm(formFromRoute(route));
      nameRef.current?.focus();
    }
  }, [isOpen, route]);

  if (!isOpen) return null;

  const handleOverlayClick = (event: MouseEvent<HTMLDivElement>) => {
    if (event.target === overlayRef.current) onClose();
  };

  const set =
    (field: keyof RouteFormState) =>
    (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      setForm((current) => ({ ...current, [field]: event.target.value }));

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!form.route_name.trim()) {
      toast.error(t("admin_ops.route_name_required", "Route name is required"));
      return;
    }

    const parsedCapacity = form.capacity.trim()
      ? Number.parseInt(form.capacity, 10)
      : undefined;
    if (
      parsedCapacity !== undefined &&
      (Number.isNaN(parsedCapacity) || parsedCapacity < 0)
    ) {
      toast.error(
        t(
          "admin_ops.capacity_positive_error",
          "Capacity must be zero or greater",
        ),
      );
      return;
    }

    const payload: CreateTransportationPayload = {
      route_name: form.route_name.trim(),
      driver_name: form.driver_name.trim(),
      driver_phone: form.driver_phone.trim(),
      vehicle_number: form.vehicle_number.trim(),
      capacity: parsedCapacity,
      stops: form.stops.trim(),
      status: form.status,
    };

    try {
      const savedRoute =
        route && isEditing
          ? await updateTransportation.mutateAsync({
              id: route.id,
              ...payload,
            } satisfies UpdateTransportationPayload)
          : await createTransportation.mutateAsync(payload);
      toast.success(
        isEditing
          ? t("admin_ops.route_updated_successfully", "Route updated successfully")
          : t("admin_ops.route_added_successfully", "Route added successfully"),
      );
      onSaved?.(savedRoute);
      onClose();
    } catch (error) {
      const fallback = isEditing
        ? t("admin_ops.update_route_failed", "Failed to update route")
        : t("admin_ops.add_route_failed", "Failed to add route");
      toast.error(
        error instanceof Error ? readErrorMessage(error, fallback) : fallback,
      );
    }
  };

  const inputCls =
    "w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent focus:bg-white transition-all";
  const labelCls = "block text-xs font-semibold text-gray-600 mb-1.5";

  return (
    <div
      ref={overlayRef}
      onClick={handleOverlayClick}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm"
    >
      <div className="flex max-h-[90vh] w-full max-w-lg animate-in flex-col overflow-hidden rounded-2xl bg-white shadow-2xl duration-200 fade-in zoom-in-95">
        <div className="flex shrink-0 items-center justify-between border-b border-gray-100 px-6 py-5">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
              <Bus className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-gray-900">
                {isEditing
                  ? t("admin_ops.edit_route", "Edit Route")
                  : t("admin_ops.add_route", "Add Route")}
              </h2>
              <p className="text-xs text-gray-500">
                {isEditing
                  ? t(
                      "admin_ops.update_transport_route",
                      "Update route, driver, vehicle, and stop details",
                    )
                  : t(
                      "admin_ops.register_transport_route",
                      "Register a new transport route",
                    )}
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

        <form
          id={formId}
          onSubmit={handleSubmit}
          className="flex-1 overflow-y-auto"
        >
          <div className="space-y-5 px-6 py-5">
            <div>
              <label className={labelCls}>
                {t("admin_ops.route_name", "Route Name")} *
              </label>
              <input
                ref={nameRef}
                type="text"
                value={form.route_name}
                onChange={set("route_name")}
                placeholder={t(
                  "admin_ops.route_name_placeholder",
                  "e.g. Route A - Downtown",
                )}
                className={inputCls}
                required
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className={labelCls}>
                  {t("admin_ops.driver_name", "Driver Name")}
                </label>
                <input
                  type="text"
                  value={form.driver_name}
                  onChange={set("driver_name")}
                  placeholder={t(
                    "admin_ops.driver_name_placeholder",
                    "e.g. John Smith",
                  )}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>
                  {t("admin_ops.driver_phone", "Driver Phone")}
                </label>
                <input
                  type="tel"
                  value={form.driver_phone}
                  onChange={set("driver_phone")}
                  placeholder={t(
                    "admin_ops.driver_phone_placeholder",
                    "e.g. +1 555 0100",
                  )}
                  className={inputCls}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className={labelCls}>
                  {t("admin_ops.vehicle_number", "Vehicle Number")}
                </label>
                <input
                  type="text"
                  value={form.vehicle_number}
                  onChange={set("vehicle_number")}
                  placeholder={t(
                    "admin_ops.vehicle_number_placeholder",
                    "e.g. BUS-042",
                  )}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>
                  {t("admin_ops.capacity", "Capacity")}
                </label>
                <input
                  type="number"
                  min="0"
                  value={form.capacity}
                  onChange={set("capacity")}
                  placeholder={t("admin_ops.capacity_placeholder", "e.g. 40")}
                  className={inputCls}
                />
              </div>
            </div>

            <div>
              <label className={labelCls}>
                {t("admin_ops.route_stops", "Route Stops")}
              </label>
              <textarea
                value={form.stops}
                onChange={set("stops")}
                placeholder={t(
                  "admin_ops.route_stops_placeholder",
                  "e.g. Oak Stop 07:15, Main Gate 07:30, Campus 15:25",
                )}
                className={`${inputCls} min-h-24 resize-y`}
              />
            </div>

            <div>
              <label className={labelCls}>{t("common.status", "Status")}</label>
              <div className="mt-0.5 flex flex-wrap gap-2">
                {STATUS_OPTIONS.map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() =>
                      setForm((current) => ({ ...current, status: option.value }))
                    }
                    className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-all ${
                      form.status === option.value
                        ? `${option.color} ring-2 ring-indigo-300 ring-offset-1`
                        : "border-gray-200 bg-gray-50 text-gray-400 hover:border-gray-300"
                    }`}
                  >
                    {t(option.labelKey, option.fallback)}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </form>

        <div className="flex shrink-0 items-center justify-end gap-3 border-t border-gray-100 px-6 py-4">
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="rounded-xl px-4 py-2.5 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-100 disabled:opacity-60"
          >
            {t("common.cancel", "Cancel")}
          </button>
          <button
            type="submit"
            form={formId}
            disabled={isSubmitting}
            className="flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-indigo-700 disabled:opacity-50"
          >
            {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
            {isEditing
              ? t("admin_ops.save_route", "Save Route")
              : t("admin_ops.add_route", "Add Route")}
          </button>
        </div>
      </div>
    </div>
  );
}

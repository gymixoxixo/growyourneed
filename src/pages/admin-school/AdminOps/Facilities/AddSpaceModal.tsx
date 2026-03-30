import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2, Map, X } from "lucide-react";
import { useEffect, useRef } from "react";
import { useForm } from "react-hook-form";
import toast from "react-hot-toast";
import { z } from "zod";
import { useCreateFacility } from "../../../../hooks/admin-school/useAdminOps";
import type { FacilityStatus } from "../../../../types";

const spaceFormSchema = z.object({
  name: z.string().min(1, "Space name is required"),
  type: z.string().default("classroom"),
  capacity: z.coerce.number().min(0).default(0),
  location: z.string().default(""),
  status: z
    .enum(["available", "occupied", "maintenance", "reserved"])
    .default("available"),
});
type SpaceFormData = z.infer<typeof spaceFormSchema>;

interface AddSpaceModalProps {
  isOpen: boolean;
  onClose: () => void;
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

export default function AddSpaceModal({ isOpen, onClose }: AddSpaceModalProps) {
  const {
    register,
    handleSubmit: rhfHandleSubmit,
    reset,
    watch,
    setValue,
    formState: { errors },
  } = useForm<SpaceFormData>({
    resolver: zodResolver(spaceFormSchema),
    defaultValues: {
      name: "",
      type: "classroom",
      capacity: 0,
      location: "",
      status: "available",
    },
  });
  const createFacility = useCreateFacility();
  const overlayRef = useRef<HTMLDivElement>(null);
  const nameRef = useRef<HTMLInputElement>(null);
  const currentStatus = watch("status");

  useEffect(() => {
    if (isOpen) {
      reset({
        name: "",
        type: "classroom",
        capacity: 0,
        location: "",
        status: "available",
      });
      setTimeout(() => nameRef.current?.focus(), 100);
    }
  }, [isOpen, reset]);

  if (!isOpen) return null;

  const onSubmit = async (data: SpaceFormData) => {
    try {
      await createFacility.mutateAsync({
        name: data.name.trim(),
        type: data.type,
        capacity: data.capacity,
        location: data.location.trim(),
        status: data.status as FacilityStatus,
      });
      toast.success("Space added successfully");
      onClose();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to add space");
    }
  };

  return (
    <div
      ref={overlayRef}
      onClick={(e) => e.target === overlayRef.current && onClose()}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4"
    >
      <form
        onSubmit={rhfHandleSubmit(onSubmit)}
        className="bg-white rounded-2xl shadow-2xl w-full max-w-lg flex flex-col max-h-[90vh] animate-in fade-in zoom-in-95 duration-200"
      >
        {/* Header */}
        <div className="flex items-start justify-between p-6 border-b border-gray-100 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
              <Map className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-gray-900">Add Space</h2>
              <p className="text-sm text-gray-500">
                Register a new room or facility space
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-xl transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-5 overflow-y-auto flex-1">
          {/* Name */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">
              Space Name <span className="text-rose-500">*</span>
            </label>
            <input
              {...register("name")}
              ref={(el) => {
                register("name").ref(el);
                (
                  nameRef as React.MutableRefObject<HTMLInputElement | null>
                ).current = el;
              }}
              type="text"
              placeholder="e.g. Room 101"
              className={`w-full px-3.5 py-2.5 bg-gray-50 border rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:bg-white transition-all ${errors.name ? "border-red-500" : "border-gray-200"}`}
            />
            {errors.name && (
              <p className="text-xs text-red-500 mt-1">{errors.name.message}</p>
            )}
          </div>

          {/* Type */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">
              Type
            </label>
            <select
              {...register("type")}
              className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:bg-white transition-all"
            >
              {SPACE_TYPES.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </select>
          </div>

          {/* Capacity + Location row */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">
                Capacity
              </label>
              <input
                {...register("capacity")}
                type="number"
                min="0"
                placeholder="0"
                className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:bg-white transition-all"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">
                Location
              </label>
              <input
                {...register("location")}
                type="text"
                placeholder="e.g. Building A, Floor 2"
                className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:bg-white transition-all"
              />
            </div>
          </div>

          {/* Status Pills */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Status
            </label>
            <div className="flex flex-wrap gap-2">
              {STATUS_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setValue("status", opt.value)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-medium border transition-all ${
                    currentStatus === opt.value
                      ? opt.color + " ring-2 ring-indigo-300"
                      : "bg-gray-50 text-gray-500 border-gray-200 hover:bg-gray-100"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-3 p-6 border-t border-gray-100 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2.5 text-sm font-medium text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-xl transition-colors"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={createFacility.isPending}
            className="px-5 py-2.5 text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl transition-colors flex items-center gap-2 disabled:opacity-50"
          >
            {createFacility.isPending && (
              <Loader2 className="w-4 h-4 animate-spin" />
            )}
            Add Space
          </button>
        </div>
      </form>
    </div>
  );
}

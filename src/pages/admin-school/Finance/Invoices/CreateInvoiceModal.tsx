import { zodResolver } from "@hookform/resolvers/zod";
import {
  Building,
  Calendar,
  DollarSign,
  FileText,
  Loader2,
  Receipt,
  User,
  X,
} from "lucide-react";
import { useEffect } from "react";
import { useForm } from "react-hook-form";
import toast from "react-hot-toast";
import { z } from "zod";
import { useCreateInvoice } from "../../../../hooks/admin-school/useInvoices";
import type { ApiError, InvoiceStatus } from "../../../../types";

const invoiceFormSchema = z.object({
  student_id: z.string().default(""),
  vendor_name: z.string().default(""),
  amount: z.coerce.number().min(0.01, "Amount must be greater than 0"),
  due_date: z.string().min(1, "Due date is required"),
  status: z.enum(["pending", "paid", "overdue"]).default("pending"),
  description: z.string().default(""),
});
type InvoiceFormData = z.infer<typeof invoiceFormSchema>;

interface CreateInvoiceModalProps {
  isOpen: boolean;
  onClose: () => void;
  type: "received" | "sent";
}

export default function CreateInvoiceModal({
  isOpen,
  onClose,
  type,
}: CreateInvoiceModalProps) {
  const {
    register,
    handleSubmit: rhfHandleSubmit,
    reset,
    watch,
    setValue,
    formState: { errors },
  } = useForm<InvoiceFormData>({
    resolver: zodResolver(invoiceFormSchema),
    defaultValues: {
      student_id: "",
      vendor_name: "",
      amount: 0,
      due_date: "",
      status: "pending",
      description: "",
    },
  });
  const currentStatus = watch("status");
  const createInvoice = useCreateInvoice();

  useEffect(() => {
    if (isOpen) {
      reset({
        student_id: "",
        vendor_name: "",
        amount: 0,
        due_date: "",
        status: "pending",
        description: "",
      });
    }
  }, [isOpen, reset]);

  if (!isOpen) return null;

  const onSubmit = (data: InvoiceFormData) => {
    if (type === "sent" && !data.student_id.trim()) {
      toast.error("Student ID is required");
      return;
    }
    if (type === "received" && !data.vendor_name.trim()) {
      toast.error("Vendor name is required");
      return;
    }

    createInvoice.mutate(
      {
        type,
        student_id:
          type === "sent" ? data.student_id.trim() || undefined : undefined,
        vendor_name:
          type === "received"
            ? data.vendor_name.trim() || undefined
            : undefined,
        amount: data.amount,
        status: data.status as InvoiceStatus,
        due_date: new Date(data.due_date).toISOString(),
        description: data.description.trim() || undefined,
      },
      {
        onSuccess: () => {
          toast.success(
            type === "sent"
              ? "Invoice created successfully"
              : "Invoice logged successfully",
          );
          onClose();
        },
        onError: (err: ApiError) => {
          toast.error(
            err.response?.data?.message || "Failed to create invoice",
          );
        },
      },
    );
  };

  const isSent = type === "sent";

  return (
    <div
      className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl shadow-xl w-full max-w-lg overflow-hidden animate-in fade-in zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center gap-3 p-6 border-b border-gray-100">
          <div
            className={`p-2.5 rounded-xl ${isSent ? "bg-indigo-50" : "bg-emerald-50"}`}
          >
            <Receipt
              className={`w-5 h-5 ${isSent ? "text-indigo-600" : "text-emerald-600"}`}
            />
          </div>
          <div className="flex-1">
            <h2 className="text-lg font-bold text-gray-900">
              {isSent ? "Create Invoice" : "Log Received Invoice"}
            </h2>
            <p className="text-xs text-gray-500 mt-0.5">
              {isSent
                ? "Send an invoice to a student or client"
                : "Record an invoice from a vendor or supplier"}
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-full transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={rhfHandleSubmit(onSubmit)} className="p-6 space-y-5">
          {/* Recipient / Vendor */}
          {isSent ? (
            <div>
              <label className="flex items-center gap-1.5 text-sm font-medium text-gray-700 mb-1.5">
                <User className="w-3.5 h-3.5 text-gray-400" />
                Student ID
              </label>
              <input
                {...register("student_id")}
                type="text"
                className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent focus:bg-white transition-all"
                placeholder="Enter student ID"
              />
            </div>
          ) : (
            <div>
              <label className="flex items-center gap-1.5 text-sm font-medium text-gray-700 mb-1.5">
                <Building className="w-3.5 h-3.5 text-gray-400" />
                Vendor / Supplier Name
              </label>
              <input
                {...register("vendor_name")}
                type="text"
                className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent focus:bg-white transition-all"
                placeholder="e.g. Office Supplies Inc."
              />
            </div>
          )}

          {/* Amount + Due Date row */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="flex items-center gap-1.5 text-sm font-medium text-gray-700 mb-1.5">
                <DollarSign className="w-3.5 h-3.5 text-gray-400" />
                Amount
              </label>
              <div className="relative">
                <span className="absolute inset-s-3.5 top-1/2 -translate-y-1/2 text-sm text-gray-400 font-medium">
                  $
                </span>
                <input
                  {...register("amount")}
                  type="number"
                  min="0.01"
                  step="0.01"
                  className={`w-full ps-8 pe-4 py-2.5 bg-gray-50 border rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent focus:bg-white transition-all ${errors.amount ? "border-red-500" : "border-gray-200"}`}
                  placeholder="0.00"
                />
                {errors.amount && (
                  <p className="text-xs text-red-500 mt-1">
                    {errors.amount.message}
                  </p>
                )}
              </div>
            </div>
            <div>
              <label className="flex items-center gap-1.5 text-sm font-medium text-gray-700 mb-1.5">
                <Calendar className="w-3.5 h-3.5 text-gray-400" />
                Due Date
              </label>
              <input
                {...register("due_date")}
                type="date"
                className={`w-full px-4 py-2.5 bg-gray-50 border rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent focus:bg-white transition-all ${errors.due_date ? "border-red-500" : "border-gray-200"}`}
              />
              {errors.due_date && (
                <p className="text-xs text-red-500 mt-1">
                  {errors.due_date.message}
                </p>
              )}
            </div>
          </div>

          {/* Status */}
          <div>
            <label className="text-sm font-medium text-gray-700 mb-1.5 block">
              Payment Status
            </label>
            <div className="flex gap-2">
              {(["pending", "paid", "overdue"] as const).map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setValue("status", s)}
                  className={`flex-1 py-2 rounded-xl text-xs font-semibold capitalize border transition-all ${
                    currentStatus === s
                      ? s === "paid"
                        ? "bg-emerald-50 text-emerald-700 border-emerald-200 ring-1 ring-emerald-300"
                        : s === "overdue"
                          ? "bg-rose-50 text-rose-700 border-rose-200 ring-1 ring-rose-300"
                          : "bg-amber-50 text-amber-700 border-amber-200 ring-1 ring-amber-300"
                      : "bg-gray-50 text-gray-500 border-gray-200 hover:bg-gray-100"
                  }`}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>

          {/* Description */}
          <div>
            <label className="flex items-center gap-1.5 text-sm font-medium text-gray-700 mb-1.5">
              <FileText className="w-3.5 h-3.5 text-gray-400" />
              Description
              <span className="text-gray-400 font-normal">(optional)</span>
            </label>
            <textarea
              {...register("description")}
              rows={2}
              maxLength={500}
              className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent focus:bg-white transition-all resize-none"
              placeholder={
                isSent
                  ? "e.g. Tuition fee for Spring 2026 semester"
                  : "e.g. Lab equipment purchase order #4521"
              }
            />
          </div>

          {/* Actions */}
          <div className="pt-2 flex gap-3">
            <button
              type="button"
              onClick={onClose}
              disabled={createInvoice.isPending}
              className="flex-1 px-4 py-2.5 bg-gray-50 text-gray-700 rounded-xl text-sm font-medium hover:bg-gray-100 transition-colors border border-gray-200"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={createInvoice.isPending}
              className={`flex-1 px-4 py-2.5 text-white rounded-xl text-sm font-semibold transition-all disabled:opacity-50 flex items-center justify-center gap-2 ${
                isSent
                  ? "bg-indigo-600 hover:bg-indigo-700"
                  : "bg-emerald-600 hover:bg-emerald-700"
              }`}
            >
              {createInvoice.isPending ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <>
                  <Receipt className="w-4 h-4" />
                  {isSent ? "Create Invoice" : "Log Invoice"}
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

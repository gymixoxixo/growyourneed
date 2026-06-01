import { Loader2, Trash2 } from "lucide-react";
import type {
  IndividualSupportCategory,
  IndividualSupportPriority,
  IndividualSupportTicket,
  SupportTicketStatus,
} from "../../types/individual";
import { EmptyState, formatDateTime, StatusPill } from "../../pages/individual/ui";
import { DataTable } from "./DataTable";

const statusToneMap: Record<SupportTicketStatus, "indigo" | "amber" | "emerald" | "slate"> = {
  open: "indigo",
  "in-progress": "amber",
  resolved: "emerald",
  closed: "slate",
};

export function TicketList({
  tickets,
  categoryLabels,
  priorityLabels,
  statusOptions,
  onStatusChange,
  onDelete,
  updatingTicketId,
  deletingTicketId,
}: {
  tickets: IndividualSupportTicket[];
  categoryLabels: Record<IndividualSupportCategory, string>;
  priorityLabels: Record<IndividualSupportPriority, string>;
  statusOptions: Array<{ value: SupportTicketStatus; label: string }>;
  onStatusChange: (ticketId: string, status: SupportTicketStatus) => void;
  onDelete: (ticketId: string) => void;
  updatingTicketId?: string | null;
  deletingTicketId?: string | null;
}) {
  return (
    <DataTable
      rows={tickets}
      getRowKey={(ticket) => ticket.id}
      emptyState={
        <EmptyState
          title="No tickets yet"
          description="Your submitted support requests will appear here once you open one."
        />
      }
      columns={[
        {
          key: "subject",
          header: "Ticket",
          cell: (ticket) => (
            <div>
              <p className="font-semibold text-slate-900">{ticket.subject}</p>
              <p className="mt-1 text-xs text-slate-500">{ticket.message}</p>
            </div>
          ),
        },
        {
          key: "category",
          header: "Category",
          cell: (ticket) => (
            <div>
              <p className="font-semibold text-slate-900">
                {categoryLabels[ticket.category as IndividualSupportCategory] || ticket.category}
              </p>
              <p className="text-xs text-slate-500">
                {priorityLabels[ticket.priority as IndividualSupportPriority] || ticket.priority}
              </p>
            </div>
          ),
        },
        {
          key: "status",
          header: "Status",
          cell: (ticket) => (
            <StatusPill
              label={
                ticket.status === "in-progress"
                  ? "In Progress"
                  : ticket.status.charAt(0).toUpperCase() + ticket.status.slice(1)
              }
              tone={statusToneMap[ticket.status]}
            />
          ),
        },
        {
          key: "created",
          header: "Created",
          cell: (ticket) => formatDateTime(ticket.created_at),
        },
        {
          key: "actions",
          header: "Actions",
          mobileLabel: "Manage",
          className: "w-52",
          cell: (ticket) => (
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <select
                value={ticket.status}
                onChange={(event) =>
                  onStatusChange(ticket.id, event.target.value as SupportTicketStatus)
                }
                disabled={updatingTicketId === ticket.id}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 outline-none transition focus:border-indigo-300 focus:ring-4 focus:ring-indigo-100 disabled:opacity-50"
              >
                {statusOptions.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={() => onDelete(ticket.id)}
                disabled={deletingTicketId === ticket.id}
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-600 transition hover:bg-rose-100 disabled:opacity-50"
              >
                {deletingTicketId === ticket.id ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Trash2 className="h-3.5 w-3.5" />
                )}
                Delete
              </button>
            </div>
          ),
        },
      ]}
    />
  );
}

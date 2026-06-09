import { Eye, Loader2, Pencil, Trash2 } from "lucide-react";
import type { ReactNode } from "react";
import { EmptyState, formatDateTime, StatusPill } from "../../pages/individual/ui";
import type {
  IndividualSupportPriority,
  IndividualSupportTicket,
  SupportTicketStatus,
} from "../../types/individual";
import { DataTable } from "./DataTable";

const statusToneMap: Record<SupportTicketStatus, "indigo" | "amber" | "emerald" | "slate"> = {
  open: "indigo",
  "in-progress": "amber",
  resolved: "emerald",
  closed: "slate",
};

interface TicketListProps {
  tickets: IndividualSupportTicket[];
  categoryLabels: Record<string, string>;
  priorityLabels: Record<IndividualSupportPriority, string>;
  statusOptions: Array<{ value: SupportTicketStatus; label: string }>;
  onEdit: (ticket: IndividualSupportTicket) => void;
  onOpen?: (ticket: IndividualSupportTicket) => void;
  onStatusChange: (ticketId: string, status: SupportTicketStatus) => void;
  onDelete: (ticketId: string) => void;
  updatingTicketId?: string | null;
  deletingTicketId?: string | null;
}

type TicketColumn = {
  key: string;
  header: string;
  cell: (ticket: IndividualSupportTicket) => ReactNode;
  mobileLabel?: string;
  className?: string;
};

export function TicketList({
  tickets,
  categoryLabels,
  priorityLabels,
  statusOptions,
  onEdit,
  onOpen,
  onStatusChange,
  onDelete,
  updatingTicketId,
  deletingTicketId,
}: TicketListProps) {
  const columns = buildTicketColumns({
    categoryLabels,
    priorityLabels,
    statusOptions,
    onEdit,
    onOpen,
    onStatusChange,
    onDelete,
    updatingTicketId,
    deletingTicketId,
  });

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
      columns={columns}
    />
  );
}

function buildTicketColumns({
  categoryLabels,
  priorityLabels,
  statusOptions,
  onEdit,
  onOpen,
  onStatusChange,
  onDelete,
  updatingTicketId,
  deletingTicketId,
}: Omit<TicketListProps, "tickets">): TicketColumn[] {
  return [
    {
      key: "subject",
      header: "Ticket",
      cell: (ticket) => <TicketSubject ticket={ticket} />,
    },
    {
      key: "category",
      header: "Category",
      cell: (ticket) => (
        <TicketCategory
          ticket={ticket}
          categoryLabels={categoryLabels}
          priorityLabels={priorityLabels}
        />
      ),
    },
    {
      key: "status",
      header: "Status",
      cell: (ticket) => <TicketStatus status={ticket.status} />,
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
      className: "w-64",
      cell: (ticket) => (
        <TicketActions
          ticket={ticket}
          statusOptions={statusOptions}
          updatingTicketId={updatingTicketId}
          deletingTicketId={deletingTicketId}
          onEdit={onEdit}
          onOpen={onOpen}
          onStatusChange={onStatusChange}
          onDelete={onDelete}
        />
      ),
    },
  ];
}

function TicketSubject({ ticket }: { ticket: IndividualSupportTicket }) {
  return (
    <div>
      <p className="font-semibold text-slate-900">{ticket.subject}</p>
      <p className="mt-1 text-xs text-slate-500">{ticket.message}</p>
    </div>
  );
}

function TicketCategory({
  ticket,
  categoryLabels,
  priorityLabels,
}: {
  ticket: IndividualSupportTicket;
  categoryLabels: Record<string, string>;
  priorityLabels: Record<IndividualSupportPriority, string>;
}) {
  return (
    <div>
      <p className="font-semibold text-slate-900">
        {categoryLabels[ticket.category] || ticket.category}
      </p>
      <p className="text-xs text-slate-500">{priorityLabels[ticket.priority]}</p>
    </div>
  );
}

function TicketStatus({ status }: { status: SupportTicketStatus }) {
  const label =
    status === "in-progress" ? "In Progress" : status.charAt(0).toUpperCase() + status.slice(1);

  return <StatusPill label={label} tone={statusToneMap[status]} />;
}

function TicketActions({
  ticket,
  statusOptions,
  updatingTicketId,
  deletingTicketId,
  onEdit,
  onOpen,
  onStatusChange,
  onDelete,
}: {
  ticket: IndividualSupportTicket;
  statusOptions: Array<{ value: SupportTicketStatus; label: string }>;
  updatingTicketId?: string | null;
  deletingTicketId?: string | null;
  onEdit: (ticket: IndividualSupportTicket) => void;
  onOpen?: (ticket: IndividualSupportTicket) => void;
  onStatusChange: (ticketId: string, status: SupportTicketStatus) => void;
  onDelete: (ticketId: string) => void;
}) {
  const isUpdating = updatingTicketId === ticket.id;
  const isDeleting = deletingTicketId === ticket.id;

  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
      {onOpen ? <OpenTicketButton ticket={ticket} onOpen={onOpen} /> : null}
      <TicketStatusSelect
        ticket={ticket}
        statusOptions={statusOptions}
        disabled={isUpdating}
        onStatusChange={onStatusChange}
      />
      <EditTicketButton ticket={ticket} disabled={isUpdating} onEdit={onEdit} />
      <DeleteTicketButton
        loading={isDeleting}
        disabled={isDeleting}
        onDelete={() => onDelete(ticket.id)}
      />
    </div>
  );
}

function OpenTicketButton({
  ticket,
  onOpen,
}: {
  ticket: IndividualSupportTicket;
  onOpen: (ticket: IndividualSupportTicket) => void;
}) {
  return (
    <button
      type="button"
      onClick={() => onOpen(ticket)}
      className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-600 transition hover:bg-slate-50"
    >
      <Eye className="h-3.5 w-3.5" aria-hidden="true" />
      Open
    </button>
  );
}

function TicketStatusSelect({
  ticket,
  statusOptions,
  disabled,
  onStatusChange,
}: {
  ticket: IndividualSupportTicket;
  statusOptions: Array<{ value: SupportTicketStatus; label: string }>;
  disabled: boolean;
  onStatusChange: (ticketId: string, status: SupportTicketStatus) => void;
}) {
  return (
    <select
      value={ticket.status}
      onChange={(event) => {
        const nextStatus = statusOptions.find(
          (option) => option.value === event.target.value,
        )?.value;

        if (nextStatus) {
          onStatusChange(ticket.id, nextStatus);
        }
      }}
      disabled={disabled}
      className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 outline-none transition focus:border-indigo-300 focus:ring-4 focus:ring-indigo-100 disabled:opacity-50"
    >
      {statusOptions.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </select>
  );
}

function EditTicketButton({
  ticket,
  disabled,
  onEdit,
}: {
  ticket: IndividualSupportTicket;
  disabled: boolean;
  onEdit: (ticket: IndividualSupportTicket) => void;
}) {
  return (
    <button
      type="button"
      onClick={() => onEdit(ticket)}
      disabled={disabled}
      className="inline-flex items-center justify-center gap-2 rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-2 text-xs font-bold text-indigo-600 transition hover:bg-indigo-100 disabled:opacity-50"
    >
      <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
      Edit
    </button>
  );
}

function DeleteTicketButton({
  loading,
  disabled,
  onDelete,
}: {
  loading: boolean;
  disabled: boolean;
  onDelete: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onDelete}
      disabled={disabled}
      className="inline-flex items-center justify-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-600 transition hover:bg-rose-100 disabled:opacity-50"
    >
      {loading ? (
        <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
      ) : (
        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
      )}
      Delete
    </button>
  );
}

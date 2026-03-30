import type { SupportTicket } from "../../hooks/useSupportTickets";
import { EmptyState, formatDateTime } from "../../pages/individual/ui";
import { DataTable } from "./DataTable";

export function TicketList({ tickets }: { tickets: SupportTicket[] }) {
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
              <p className="font-semibold capitalize text-slate-900">{ticket.category}</p>
              <p className="text-xs text-slate-500 capitalize">{ticket.priority}</p>
            </div>
          ),
        },
        {
          key: "status",
          header: "Status",
          cell: (ticket) => <span className="capitalize">{ticket.status}</span>,
        },
        {
          key: "created",
          header: "Created",
          cell: (ticket) => formatDateTime(ticket.created_at),
        },
      ]}
    />
  );
}

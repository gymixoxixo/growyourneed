import type { ReactNode } from "react";

interface DataTableColumn<T> {
  key: string;
  header: string;
  cell: (row: T) => ReactNode;
  mobileLabel?: string;
  className?: string;
}

export function DataTable<T>({
  columns,
  rows,
  getRowKey,
  emptyState,
}: {
  columns: DataTableColumn<T>[];
  rows: T[];
  getRowKey: (row: T) => string;
  emptyState?: ReactNode;
}) {
  if (rows.length === 0) {
    return <>{emptyState ?? null}</>;
  }

  return (
    <>
      <div className="hidden overflow-hidden rounded-2xl border border-slate-100 md:block">
        <table className="min-w-full divide-y divide-slate-100 bg-white">
          <thead className="bg-slate-50/80">
            <tr>
              {columns.map((column) => (
                <th
                  key={column.key}
                  className={`px-4 py-3 text-left text-xs font-black uppercase tracking-[0.16em] text-slate-500 ${column.className ?? ""}`}
                >
                  {column.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.map((row) => (
              <tr key={getRowKey(row)} className="bg-white">
                {columns.map((column) => (
                  <td
                    key={column.key}
                    className={`px-4 py-3 align-top text-sm text-slate-700 ${column.className ?? ""}`}
                  >
                    {column.cell(row)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="space-y-3 md:hidden">
        {rows.map((row) => (
          <div
            key={getRowKey(row)}
            className="rounded-2xl border border-slate-100 bg-white p-4 shadow-sm"
          >
            <div className="space-y-3">
              {columns.map((column) => (
                <div key={column.key}>
                  <p className="text-[11px] font-black uppercase tracking-[0.16em] text-slate-400">
                    {column.mobileLabel || column.header}
                  </p>
                  <div className="mt-1 text-sm text-slate-700">
                    {column.cell(row)}
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </>
  );
}

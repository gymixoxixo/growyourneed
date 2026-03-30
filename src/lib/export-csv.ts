import toast from "react-hot-toast";

export function exportToCSV<T extends object>(
  data: T[],
  filename: string,
  columns?: { key: string; label: string }[],
) {
  if (!data?.length) {
    toast.error("No data to export");
    return;
  }

  const keys = columns ? columns.map((c) => c.key) : Object.keys(data[0]);
  const headers = columns ? columns.map((c) => c.label) : keys;

  type CellValue = string | number | boolean | null | undefined;

  const escapeCell = (val: CellValue) => {
    const str = val == null ? "" : String(val);
    return str.includes(",") || str.includes('"') || str.includes("\n")
      ? `"${str.replace(/"/g, '""')}"`
      : str;
  };

  const rows = data.map((row) =>
    keys
      .map((k) => escapeCell((row as Record<string, CellValue>)[k]))
      .join(","),
  );
  const csv = [headers.join(","), ...rows].join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  toast.success(`Exported ${filename}`);
}

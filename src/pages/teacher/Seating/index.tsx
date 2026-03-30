import { Grid2X2, Loader2, Plus, Save, Trash2, X } from "lucide-react";
import { motion } from "motion/react";
import { useState } from "react";
import toast from "react-hot-toast";
import {
  useCreateSeatingChart,
  useDeleteSeatingChart,
  useSaveSeats,
  useSeatingChart,
  useSeatingCharts,
} from "../../../hooks/teacher/useSeating";

interface SeatAssignment {
  row_index: number;
  col_index: number;
  student_id: string;
  label: string;
}

function GridBuilder({
  chartId,
  onBack,
}: {
  chartId: string;
  onBack: () => void;
}) {
  const { data: chart, isLoading } = useSeatingChart(chartId);
  const saveSeats = useSaveSeats();
  const [assignments, setAssignments] = useState<SeatAssignment[]>([]);
  const [activeCell, setActiveCell] = useState<{
    row: number;
    col: number;
  } | null>(null);
  const [studentName, setStudentName] = useState("");
  const [studentId, setStudentId] = useState("");

  if (isLoading)
    return (
      <div className="flex justify-center py-16">
        <Loader2 className="w-8 h-8 text-indigo-400 animate-spin" />
      </div>
    );
  if (!chart) return null;

  const rows = chart.rows ?? 5;
  const cols = chart.columns ?? 6;
  const existingSeats: SeatAssignment[] = chart.seats
    ? chart.seats.map((s) => ({
        row_index: s.row_index,
        col_index: s.col_index,
        student_id: s.student_id ?? "",
        label: s.label ?? s.student_name ?? "",
      }))
    : [];

  const allAssignments = assignments.length > 0 ? assignments : existingSeats;
  const getSeat = (r: number, c: number) =>
    allAssignments.find((a) => a.row_index === r && a.col_index === c);

  const handleCellClick = (row: number, col: number) => {
    const existing = getSeat(row, col);
    if (existing) {
      setAssignments(
        allAssignments.filter(
          (a) => !(a.row_index === row && a.col_index === col),
        ),
      );
    } else {
      setActiveCell({ row, col });
      setStudentName("");
      setStudentId("");
    }
  };

  const handleAssign = () => {
    if (!activeCell || !studentName.trim()) return;
    const id = studentId.trim() || `manual-${activeCell.row}-${activeCell.col}`;
    setAssignments([
      ...allAssignments.filter(
        (a) =>
          !(a.row_index === activeCell.row && a.col_index === activeCell.col),
      ),
      {
        row_index: activeCell.row,
        col_index: activeCell.col,
        student_id: id,
        label: studentName,
      },
    ]);
    setActiveCell(null);
  };

  const handleSave = () => {
    saveSeats.mutate(
      {
        chartId,
        seats: allAssignments.map((a) => ({
          row_index: a.row_index,
          col_index: a.col_index,
          student_id: a.student_id,
          label: a.label,
        })),
      },
      {
        onSuccess: () => toast.success("Seating chart saved"),
        onError: () => toast.error("Failed to save"),
      },
    );
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <button
          onClick={onBack}
          className="flex items-center gap-2 text-sm text-indigo-600 hover:text-indigo-800 cursor-pointer font-medium"
        >
          ← Back to Charts
        </button>
        <button
          onClick={handleSave}
          disabled={saveSeats.isPending}
          className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white text-sm font-semibold rounded-xl hover:bg-indigo-700 cursor-pointer disabled:opacity-60"
        >
          {saveSeats.isPending ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Save className="w-4 h-4" />
          )}
          Save Layout
        </button>
      </div>
      <h2 className="font-bold text-gray-900">{chart.name}</h2>
      <p className="text-xs text-gray-500">
        Click a cell to assign a student. Click an assigned cell to remove.
      </p>

      {activeCell && (
        <div className="bg-indigo-50 border border-indigo-200 rounded-xl p-4 space-y-3">
          <div className="flex justify-between items-center">
            <p className="text-sm font-medium text-indigo-700">
              Assign to Row {activeCell.row + 1}, Col {activeCell.col + 1}
            </p>
            <button
              onClick={() => setActiveCell(null)}
              className="text-indigo-400 hover:text-indigo-700 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="flex gap-2">
            <input
              className="flex-1 px-3 py-2 rounded-xl border border-indigo-200 text-sm focus:outline-none focus:border-indigo-500 bg-white"
              placeholder="Student name"
              value={studentName}
              onChange={(e) => setStudentName(e.target.value)}
            />
            <button
              onClick={handleAssign}
              className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-sm font-semibold hover:bg-indigo-700 cursor-pointer"
            >
              Assign
            </button>
          </div>
        </div>
      )}

      <div
        className="overflow-auto"
        style={{
          display: "grid",
          gridTemplateColumns: `repeat(${cols}, minmax(80px, 1fr))`,
          gap: "8px",
        }}
      >
        {Array.from({ length: rows }, (_, r) =>
          Array.from({ length: cols }, (_, c) => {
            const seat = getSeat(r, c);
            return (
              <button
                key={`${r}-${c}`}
                onClick={() => handleCellClick(r, c)}
                className={`h-16 rounded-xl border text-xs font-medium flex flex-col items-center justify-center transition-all cursor-pointer
                  ${seat ? "bg-indigo-500 border-indigo-600 text-white shadow-sm" : "bg-white border-gray-200 text-gray-400 hover:border-indigo-300 hover:bg-indigo-50"}`}
              >
                {seat ? (
                  <span className="leading-tight text-center line-clamp-2 px-1">
                    {seat.label}
                  </span>
                ) : (
                  <span className="text-[10px]">
                    R{r + 1}C{c + 1}
                  </span>
                )}
              </button>
            );
          }),
        )}
      </div>
    </div>
  );
}

export default function Seating() {
  const [view, setView] = useState<"charts" | "builder">("charts");
  const [activeChartId, setActiveChartId] = useState<string | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [name, setName] = useState("");
  const [rows, setRows] = useState(5);
  const [cols, setCols] = useState(6);

  const { data: charts, isLoading } = useSeatingCharts();
  const createChart = useCreateSeatingChart();
  const deleteChart = useDeleteSeatingChart();

  const handleCreate = () => {
    if (!name.trim()) return toast.error("Chart name required");
    createChart.mutate(
      { name, rows, columns: cols },
      {
        onSuccess: (data: { id: string }) => {
          toast.success("Chart created");
          setShowCreate(false);
          setActiveChartId(data.id);
          setView("builder");
        },
        onError: () => toast.error("Failed to create chart"),
      },
    );
  };

  if (view === "builder" && activeChartId)
    return (
      <motion.div
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
        className="p-3 md:p-5 xl:p-6 h-full overflow-y-auto"
      >
        <div className="max-w-5xl mx-auto">
          <GridBuilder
            chartId={activeChartId}
            onBack={() => {
              setView("charts");
              setActiveChartId(null);
            }}
          />
        </div>
      </motion.div>
    );

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="p-3 md:p-5 xl:p-6 h-full overflow-y-auto"
    >
      <div className="max-w-4xl mx-auto space-y-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-500 flex items-center justify-center shadow-sm">
              <Grid2X2 className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="text-lg font-black text-gray-900">
                Seating Charts
              </h1>
              <p className="text-xs text-gray-400">
                Classroom layout management
              </p>
            </div>
          </div>
          <button
            onClick={() => setShowCreate(true)}
            className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white text-sm font-semibold rounded-xl hover:bg-indigo-700 cursor-pointer"
          >
            <Plus className="w-4 h-4" /> New Chart
          </button>
        </div>

        {showCreate && (
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 space-y-4">
            <div className="flex justify-between items-center">
              <h2 className="font-semibold text-gray-900">New Seating Chart</h2>
              <button
                onClick={() => setShowCreate(false)}
                className="text-gray-400 hover:text-gray-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-500 mb-1">
                Chart Name
              </label>
              <input
                className="w-full px-3 py-2 rounded-xl border border-gray-200 text-sm focus:outline-none focus:border-indigo-400"
                placeholder="e.g. Period 2 – Biology"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-gray-500 mb-1">
                  Rows
                </label>
                <input
                  type="number"
                  min={1}
                  max={12}
                  className="w-full px-3 py-2 rounded-xl border border-gray-200 text-sm focus:outline-none focus:border-indigo-400"
                  value={rows}
                  onChange={(e) => setRows(Number(e.target.value))}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-500 mb-1">
                  Columns
                </label>
                <input
                  type="number"
                  min={1}
                  max={12}
                  className="w-full px-3 py-2 rounded-xl border border-gray-200 text-sm focus:outline-none focus:border-indigo-400"
                  value={cols}
                  onChange={(e) => setCols(Number(e.target.value))}
                />
              </div>
            </div>
            <button
              onClick={handleCreate}
              disabled={createChart.isPending}
              className="px-5 py-2 rounded-xl bg-indigo-600 text-white text-sm font-semibold hover:bg-indigo-700 disabled:opacity-60 cursor-pointer flex items-center gap-2"
            >
              {createChart.isPending && (
                <Loader2 className="w-4 h-4 animate-spin" />
              )}
              Create Chart
            </button>
          </div>
        )}

        {isLoading ? (
          <div className="flex justify-center py-16">
            <Loader2 className="w-8 h-8 text-indigo-400 animate-spin" />
          </div>
        ) : !charts?.length ? (
          <div className="flex flex-col items-center justify-center py-20 gap-3 text-gray-400">
            <Grid2X2 className="w-12 h-12 text-gray-200" />
            <p className="text-sm">No seating charts created yet.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
            {charts.map((c) => (
              <div
                key={c.id}
                className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4"
              >
                <div className="flex justify-between items-start mb-3">
                  <div>
                    <p className="font-semibold text-gray-900 text-sm">
                      {c.name}
                    </p>
                    <p className="text-xs text-gray-400 mt-0.5">
                      {c.rows} rows × {c.columns} cols
                    </p>
                  </div>
                  <button
                    onClick={() =>
                      deleteChart.mutate(c.id, {
                        onSuccess: () => toast.success("Deleted"),
                      })
                    }
                    className="text-gray-300 hover:text-red-400 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
                <button
                  onClick={() => {
                    setActiveChartId(c.id);
                    setView("builder");
                  }}
                  className="w-full py-2 text-sm font-semibold text-indigo-600 bg-indigo-50 rounded-xl hover:bg-indigo-100 cursor-pointer transition-colors"
                >
                  Open Builder
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </motion.div>
  );
}

import { Grid2X2, Loader2, Plus, Save, Trash2, X } from "lucide-react";
import { motion } from "motion/react";
import { useState } from "react";
import toast from "react-hot-toast";
import {
  type SeatingChart,
  type SeatingChartWithSeats,
  useCreateSeatingChart,
  useDeleteSeatingChart,
  useSaveSeats,
  useSeatingChart,
  useSeatingCharts,
} from "../../../hooks/teacher/useSeating";
import {
  type ClassStudent,
  useTeacherClasses,
  useTeacherClassStudents,
} from "../../../hooks/teacher/useTeacherClasses";

interface SeatAssignment {
  row_index: number;
  col_index: number;
  student_id: string;
  label: string;
}

interface ActiveCell {
  row: number;
  col: number;
}

interface ChartFormState {
  classId: string;
  cols: number;
  isCreating: boolean;
  name: string;
  rows: number;
  handleCreate: () => void;
  setClassId: (classId: string) => void;
  setCols: (cols: number) => void;
  setName: (name: string) => void;
  setRows: (rows: number) => void;
}

type SaveSeatsMutation = ReturnType<typeof useSaveSeats>;

function chartSeatsToAssignments(chart: SeatingChartWithSeats): SeatAssignment[] {
  return chart.seats
    .filter((seat) => seat.student_id)
    .map((seat) => ({
      col_index: seat.col_index,
      label: seat.label ?? seat.student_name ?? "",
      row_index: seat.row_index,
      student_id: seat.student_id ?? "",
    }));
}

function findAssignmentAt(assignments: SeatAssignment[], cell: ActiveCell) {
  return assignments.find(
    (assignment) => assignment.row_index === cell.row && assignment.col_index === cell.col,
  );
}

function removeAssignmentAt(assignments: SeatAssignment[], cell: ActiveCell) {
  return assignments.filter(
    (assignment) => !(assignment.row_index === cell.row && assignment.col_index === cell.col),
  );
}

function getAvailableStudents(students: ClassStudent[], assignments: SeatAssignment[]) {
  const assignedStudentIds = new Set(assignments.map((assignment) => assignment.student_id));
  return students.filter((student) => !assignedStudentIds.has(student.id));
}

function seatCellKey(row: number, col: number) {
  return `seat-cell-${row + 1}-${col + 1}`;
}

function createAssignment(cell: ActiveCell, student: ClassStudent): SeatAssignment {
  return {
    col_index: cell.col,
    label: student.name,
    row_index: cell.row,
    student_id: student.id,
  };
}

function saveAssignments(
  saveSeats: SaveSeatsMutation,
  chartId: string,
  assignments: SeatAssignment[],
) {
  saveSeats.mutate(
    {
      chartId,
      seats: assignments.map((assignment) => ({
        col_index: assignment.col_index,
        row_index: assignment.row_index,
        student_id: assignment.student_id,
      })),
    },
    {
      onSuccess: () => toast.success("Seating chart saved"),
      onError: () => toast.error("Failed to save"),
    },
  );
}

function LoadingState() {
  return (
    <div className="flex justify-center py-16">
      <Loader2 className="w-8 h-8 text-indigo-400 animate-spin" />
    </div>
  );
}

function useSeatAssignmentEditor(chart: SeatingChartWithSeats | undefined, chartId: string) {
  const saveSeats = useSaveSeats();
  const { data: students = [], isLoading: isLoadingStudents } = useTeacherClassStudents(
    chart?.class_id ?? "",
  );
  const [assignments, setAssignments] = useState<SeatAssignment[] | null>(null);
  const [activeCell, setActiveCell] = useState<ActiveCell | null>(null);
  const [selectedStudentId, setSelectedStudentId] = useState("");
  const currentAssignments = chart ? (assignments ?? chartSeatsToAssignments(chart)) : [];
  const availableStudents = getAvailableStudents(students, currentAssignments);

  const handleCellClick = (row: number, col: number) => {
    const cell = { col, row };
    const existing = findAssignmentAt(currentAssignments, cell);
    if (existing) {
      setAssignments(removeAssignmentAt(currentAssignments, cell));
      return;
    }
    setActiveCell(cell);
    setSelectedStudentId("");
  };

  const handleAssign = () => {
    if (!(activeCell && selectedStudentId)) return;
    const student = students.find((item) => item.id === selectedStudentId);
    if (!student) return toast.error("Select an enrolled student");
    setAssignments([
      ...removeAssignmentAt(currentAssignments, activeCell),
      createAssignment(activeCell, student),
    ]);
    setActiveCell(null);
  };

  const handleSave = () => saveAssignments(saveSeats, chartId, currentAssignments);

  return {
    activeCell,
    availableStudents,
    currentAssignments,
    handleAssign,
    handleCellClick,
    handleSave,
    isLoadingStudents,
    isSaving: saveSeats.isPending,
    selectedStudentId,
    setActiveCell,
    setSelectedStudentId,
  };
}

function BuilderHeader({
  chart,
  isSaving,
  onBack,
  onSave,
}: {
  chart: SeatingChartWithSeats;
  isSaving: boolean;
  onBack: () => void;
  onSave: () => void;
}) {
  return (
    <div className="flex items-center justify-between">
      <button
        type="button"
        onClick={onBack}
        className="flex items-center gap-2 text-sm text-indigo-600 hover:text-indigo-800 cursor-pointer font-medium"
      >
        Back to Charts
      </button>
      <button
        type="button"
        onClick={onSave}
        disabled={isSaving}
        className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white text-sm font-semibold rounded-xl hover:bg-indigo-700 cursor-pointer disabled:opacity-60"
      >
        {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
        Save Layout
      </button>
      <span className="sr-only">{chart.id}</span>
    </div>
  );
}

function AssignmentPanel({
  activeCell,
  availableStudents,
  isLoadingStudents,
  selectedStudentId,
  onAssign,
  onClose,
  onStudentChange,
}: {
  activeCell: ActiveCell | null;
  availableStudents: ClassStudent[];
  isLoadingStudents: boolean;
  selectedStudentId: string;
  onAssign: () => void;
  onClose: () => void;
  onStudentChange: (studentId: string) => void;
}) {
  if (!activeCell) return null;
  return (
    <div className="bg-indigo-50 border border-indigo-200 rounded-xl p-4 space-y-3">
      <div className="flex justify-between items-center">
        <p className="text-sm font-medium text-indigo-700">
          Assign to Row {activeCell.row + 1}, Col {activeCell.col + 1}
        </p>
        <button
          type="button"
          onClick={onClose}
          className="text-indigo-400 hover:text-indigo-700 cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
      <div className="flex gap-2">
        <select
          className="flex-1 px-3 py-2 rounded-xl border border-indigo-200 text-sm focus:outline-none focus:border-indigo-500 bg-white"
          disabled={isLoadingStudents}
          value={selectedStudentId}
          onChange={(event) => onStudentChange(event.target.value)}
        >
          <option value="">
            {isLoadingStudents ? "Loading students..." : "Select an enrolled student"}
          </option>
          {availableStudents.map((student) => (
            <option key={student.id} value={student.id}>
              {student.name}
            </option>
          ))}
        </select>
        <button
          type="button"
          onClick={onAssign}
          disabled={!selectedStudentId}
          className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-sm font-semibold hover:bg-indigo-700 cursor-pointer disabled:opacity-60"
        >
          Assign
        </button>
      </div>
    </div>
  );
}

function SeatGrid({
  assignments,
  chart,
  onCellClick,
}: {
  assignments: SeatAssignment[];
  chart: SeatingChartWithSeats;
  onCellClick: (row: number, col: number) => void;
}) {
  const getSeat = (row: number, col: number) =>
    assignments.find((assignment) => assignment.row_index === row && assignment.col_index === col);
  return (
    <div
      className="overflow-auto"
      style={{
        display: "grid",
        gap: "8px",
        gridTemplateColumns: `repeat(${chart.columns}, minmax(80px, 1fr))`,
      }}
    >
      {Array.from({ length: chart.rows }, (_, row) =>
        Array.from({ length: chart.columns }, (_, col) => {
          const seat = getSeat(row, col);
          return (
            <button
              key={seatCellKey(row, col)}
              type="button"
              onClick={() => onCellClick(row, col)}
              className={`h-16 rounded-xl border text-xs font-medium flex flex-col items-center justify-center transition-all cursor-pointer ${
                seat
                  ? "bg-indigo-500 border-indigo-600 text-white shadow-sm"
                  : "bg-white border-gray-200 text-gray-400 hover:border-indigo-300 hover:bg-indigo-50"
              }`}
            >
              {seat ? (
                <span className="leading-tight text-center line-clamp-2 px-1">{seat.label}</span>
              ) : (
                <span className="text-[10px]">
                  R{row + 1}C{col + 1}
                </span>
              )}
            </button>
          );
        }),
      )}
    </div>
  );
}

function GridBuilder({ chartId, onBack }: { chartId: string; onBack: () => void }) {
  const { data: chart, isLoading } = useSeatingChart(chartId);
  const editor = useSeatAssignmentEditor(chart, chartId);
  if (isLoading) return <LoadingState />;
  if (!chart) return null;
  return (
    <div className="space-y-5">
      <BuilderHeader
        chart={chart}
        isSaving={editor.isSaving}
        onBack={onBack}
        onSave={editor.handleSave}
      />
      <div>
        <h2 className="font-bold text-gray-900">{chart.name}</h2>
        <p className="text-xs text-gray-500">
          {chart.class_name ? `${chart.class_name} - ` : ""}Click a cell to assign a student. Click
          an assigned cell to remove.
        </p>
      </div>
      <AssignmentPanel
        activeCell={editor.activeCell}
        availableStudents={editor.availableStudents}
        isLoadingStudents={editor.isLoadingStudents}
        selectedStudentId={editor.selectedStudentId}
        onAssign={editor.handleAssign}
        onClose={() => editor.setActiveCell(null)}
        onStudentChange={editor.setSelectedStudentId}
      />
      <SeatGrid
        assignments={editor.currentAssignments}
        chart={chart}
        onCellClick={editor.handleCellClick}
      />
    </div>
  );
}

function useChartForm(onCreated: (chartId: string) => void): ChartFormState {
  const [classId, setClassId] = useState("");
  const [name, setName] = useState("");
  const [rows, setRows] = useState(5);
  const [cols, setCols] = useState(6);
  const createChart = useCreateSeatingChart();
  const handleCreate = () => {
    if (!classId) return toast.error("Class is required");
    if (!name.trim()) return toast.error("Chart name required");
    createChart.mutate(
      { class_id: classId, columns: cols, name, rows },
      {
        onSuccess: (chart) => {
          toast.success("Chart created");
          setName("");
          onCreated(chart.id);
        },
        onError: () => toast.error("Failed to create chart"),
      },
    );
  };
  return {
    classId,
    cols,
    handleCreate,
    isCreating: createChart.isPending,
    name,
    rows,
    setClassId,
    setCols,
    setName,
    setRows,
  };
}

function CreateChartPanel({ form, onClose }: { form: ChartFormState; onClose: () => void }) {
  const { data: classes = [], isLoading } = useTeacherClasses();
  return (
    <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 space-y-4">
      <div className="flex justify-between items-center">
        <h2 className="font-semibold text-gray-900">New Seating Chart</h2>
        <button
          type="button"
          onClick={onClose}
          className="text-gray-400 hover:text-gray-600 cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
      <ClassSelect
        classId={form.classId}
        classes={classes}
        isLoading={isLoading}
        onChange={form.setClassId}
      />
      <ChartNameField name={form.name} onChange={form.setName} />
      <DimensionFields
        cols={form.cols}
        rows={form.rows}
        onColsChange={form.setCols}
        onRowsChange={form.setRows}
      />
      <button
        type="button"
        onClick={form.handleCreate}
        disabled={form.isCreating}
        className="px-5 py-2 rounded-xl bg-indigo-600 text-white text-sm font-semibold hover:bg-indigo-700 disabled:opacity-60 cursor-pointer flex items-center gap-2"
      >
        {form.isCreating && <Loader2 className="w-4 h-4 animate-spin" />}
        Create Chart
      </button>
    </div>
  );
}

function ClassSelect({
  classId,
  classes,
  isLoading,
  onChange,
}: {
  classId: string;
  classes: Array<{ course_code?: string | null; course_name?: string | null; id: string }>;
  isLoading: boolean;
  onChange: (classId: string) => void;
}) {
  return (
    <div>
      <label className="block text-xs font-medium text-gray-500 mb-1" htmlFor="chart-class">
        Class
      </label>
      <select
        id="chart-class"
        className="w-full px-3 py-2 rounded-xl border border-gray-200 text-sm focus:outline-none focus:border-indigo-400"
        disabled={isLoading}
        value={classId}
        onChange={(event) => onChange(event.target.value)}
      >
        <option value="">{isLoading ? "Loading classes..." : "Select a class"}</option>
        {classes.map((classItem) => (
          <option key={classItem.id} value={classItem.id}>
            {classItem.course_name ?? classItem.course_code ?? classItem.id}
          </option>
        ))}
      </select>
    </div>
  );
}

function ChartNameField({ name, onChange }: { name: string; onChange: (name: string) => void }) {
  return (
    <div>
      <label className="block text-xs font-medium text-gray-500 mb-1" htmlFor="chart-name">
        Chart Name
      </label>
      <input
        id="chart-name"
        className="w-full px-3 py-2 rounded-xl border border-gray-200 text-sm focus:outline-none focus:border-indigo-400"
        placeholder="e.g. Period 2 Biology"
        value={name}
        onChange={(event) => onChange(event.target.value)}
      />
    </div>
  );
}

function DimensionFields({
  cols,
  rows,
  onColsChange,
  onRowsChange,
}: {
  cols: number;
  rows: number;
  onColsChange: (cols: number) => void;
  onRowsChange: (rows: number) => void;
}) {
  return (
    <div className="grid grid-cols-2 gap-4">
      <NumberField id="chart-rows" label="Rows" value={rows} onChange={onRowsChange} />
      <NumberField id="chart-cols" label="Columns" value={cols} onChange={onColsChange} />
    </div>
  );
}

function NumberField({
  id,
  label,
  value,
  onChange,
}: {
  id: string;
  label: string;
  value: number;
  onChange: (value: number) => void;
}) {
  return (
    <div>
      <label className="block text-xs font-medium text-gray-500 mb-1" htmlFor={id}>
        {label}
      </label>
      <input
        id={id}
        type="number"
        min={1}
        max={12}
        className="w-full px-3 py-2 rounded-xl border border-gray-200 text-sm focus:outline-none focus:border-indigo-400"
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
      />
    </div>
  );
}

function ChartsHeader({ onCreate }: { onCreate: () => void }) {
  return (
    <div className="flex items-center justify-between">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-indigo-500 flex items-center justify-center shadow-sm">
          <Grid2X2 className="w-5 h-5 text-white" />
        </div>
        <div>
          <h1 className="text-lg font-black text-gray-900">Seating Charts</h1>
          <p className="text-xs text-gray-400">Classroom layout management</p>
        </div>
      </div>
      <button
        type="button"
        onClick={onCreate}
        className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white text-sm font-semibold rounded-xl hover:bg-indigo-700 cursor-pointer"
      >
        <Plus className="w-4 h-4" /> New Chart
      </button>
    </div>
  );
}

function ChartsGrid({
  charts,
  isLoading,
  onDelete,
  onOpen,
}: {
  charts: SeatingChart[];
  isLoading: boolean;
  onDelete: (chartId: string) => void;
  onOpen: (chartId: string) => void;
}) {
  if (isLoading) return <LoadingState />;
  if (!charts.length)
    return (
      <div className="flex flex-col items-center justify-center py-20 gap-3 text-gray-400">
        <Grid2X2 className="w-12 h-12 text-gray-200" />
        <p className="text-sm">No seating charts created yet.</p>
      </div>
    );
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
      {charts.map((chart) => (
        <ChartCard key={chart.id} chart={chart} onDelete={onDelete} onOpen={onOpen} />
      ))}
    </div>
  );
}

function ChartCard({
  chart,
  onDelete,
  onOpen,
}: {
  chart: SeatingChart;
  onDelete: (chartId: string) => void;
  onOpen: (chartId: string) => void;
}) {
  return (
    <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4">
      <div className="flex justify-between items-start mb-3">
        <div>
          <p className="font-semibold text-gray-900 text-sm">{chart.name}</p>
          <p className="text-xs text-gray-400 mt-0.5">
            {chart.class_name ? `${chart.class_name} - ` : ""}
            {chart.rows} rows x {chart.columns} cols
          </p>
        </div>
        <button
          type="button"
          aria-label="Delete seating chart"
          onClick={() => onDelete(chart.id)}
          className="text-gray-300 hover:text-red-400 cursor-pointer"
        >
          <Trash2 className="w-4 h-4" />
        </button>
      </div>
      <button
        type="button"
        onClick={() => onOpen(chart.id)}
        className="w-full py-2 text-sm font-semibold text-indigo-600 bg-indigo-50 rounded-xl hover:bg-indigo-100 cursor-pointer transition-colors"
      >
        Open Builder
      </button>
    </div>
  );
}

export default function Seating() {
  const [view, setView] = useState<"builder" | "charts">("charts");
  const [activeChartId, setActiveChartId] = useState<string | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const { data: charts = [], isLoading } = useSeatingCharts();
  const deleteChart = useDeleteSeatingChart();
  const form = useChartForm((chartId) => {
    setShowCreate(false);
    setActiveChartId(chartId);
    setView("builder");
  });
  const openChart = (chartId: string) => {
    setActiveChartId(chartId);
    setView("builder");
  };
  const deleteById = (chartId: string) => {
    deleteChart.mutate(chartId, { onSuccess: () => toast.success("Deleted") });
  };
  if (view === "builder" && activeChartId) {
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
  }
  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="p-3 md:p-5 xl:p-6 h-full overflow-y-auto"
    >
      <div className="max-w-4xl mx-auto space-y-5">
        <ChartsHeader onCreate={() => setShowCreate(true)} />
        {showCreate && <CreateChartPanel form={form} onClose={() => setShowCreate(false)} />}
        <ChartsGrid
          charts={charts}
          isLoading={isLoading}
          onDelete={deleteById}
          onOpen={openChart}
        />
      </div>
    </motion.div>
  );
}

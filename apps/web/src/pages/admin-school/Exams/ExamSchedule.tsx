import type { TFunction } from "i18next";
import { Calendar, Clock, Edit2, Loader2, MapPin, Plus, Search, Trash2, X } from "lucide-react";
import { motion } from "motion/react";
import { type FormEvent, useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import {
  type AdminExamStatus,
  type AdminExamType,
  adminExamStatuses,
  adminExamTypes,
} from "../../../../shared/admin-exams";
import ConfirmModal from "../../../components/ConfirmModal";
import ErrorState from "../../../components/ErrorState";
import { type Course, useCourses } from "../../../hooks/admin-school/useCourses";
import {
  type CreateExamPayload,
  type Exam,
  useCreateExam,
  useDeleteExam,
  useExams,
  useUpdateExam,
} from "../../../hooks/admin-school/useExams";

type ExamFilterType = "all" | AdminExamType;

type ExamFormState = {
  title: string;
  course_id: string;
  exam_type: AdminExamType;
  date: string;
  start_time: string;
  end_time: string;
  room: string;
  max_marks: string;
  passing_marks: string;
  status: AdminExamStatus;
  instructions: string;
};

type ExamScheduleController = ReturnType<typeof useExamScheduleController>;

interface ExamFormControllerArgs {
  t: TFunction;
  createExam: ReturnType<typeof useCreateExam>;
  updateExam: ReturnType<typeof useUpdateExam>;
}

interface ExamDeleteControllerArgs {
  t: TFunction;
  deleteExam: ReturnType<typeof useDeleteExam>;
}

const emptyExamForm: ExamFormState = {
  title: "",
  course_id: "",
  exam_type: "midterm",
  date: "",
  start_time: "",
  end_time: "",
  room: "",
  max_marks: "100",
  passing_marks: "40",
  status: "scheduled",
  instructions: "",
};

const EXAM_FORM_FIELD_IDS = {
  title: "exam-schedule-title",
  course: "exam-schedule-course",
  type: "exam-schedule-type",
  status: "exam-schedule-status",
  date: "exam-schedule-date",
  startTime: "exam-schedule-start-time",
  endTime: "exam-schedule-end-time",
  room: "exam-schedule-room",
  maxMarks: "exam-schedule-max-marks",
  passingMarks: "exam-schedule-passing-marks",
  instructions: "exam-schedule-instructions",
} as const;

const statusColors: Record<AdminExamStatus, string> = {
  scheduled: "bg-blue-50 text-blue-700 border-blue-100",
  ongoing: "bg-amber-50 text-amber-700 border-amber-100",
  completed: "bg-emerald-50 text-emerald-700 border-emerald-100",
  cancelled: "bg-red-50 text-red-700 border-red-100",
  postponed: "bg-purple-50 text-purple-700 border-purple-100",
};

function retryQuery(refetch: () => unknown) {
  return () => {
    refetch();
  };
}

function formFromExam(exam: Exam | null): ExamFormState {
  if (!exam) return { ...emptyExamForm };
  return {
    title: exam.title,
    course_id: exam.course_id ?? "",
    exam_type: exam.exam_type,
    date: exam.date,
    start_time: exam.start_time,
    end_time: exam.end_time,
    room: exam.room ?? "",
    max_marks: String(exam.max_marks),
    passing_marks: String(exam.passing_marks),
    status: exam.status,
    instructions: exam.instructions ?? "",
  };
}

function optionalText(value: string): string | undefined {
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

function parseOptionalNumber(value: string): number | undefined {
  if (!value.trim()) return;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : undefined;
}

function buildExamPayload(form: ExamFormState): CreateExamPayload {
  const room = optionalText(form.room);
  const instructions = optionalText(form.instructions);
  const maxMarks = parseOptionalNumber(form.max_marks);
  const passingMarks = parseOptionalNumber(form.passing_marks);

  return {
    title: form.title.trim(),
    ...(form.course_id ? { course_id: form.course_id } : {}),
    exam_type: form.exam_type,
    date: form.date,
    start_time: form.start_time,
    end_time: form.end_time,
    ...(room ? { room } : {}),
    ...(maxMarks !== undefined ? { max_marks: maxMarks } : {}),
    ...(passingMarks !== undefined ? { passing_marks: passingMarks } : {}),
    status: form.status,
    ...(instructions ? { instructions } : {}),
  };
}

function validateExamPayload(payload: CreateExamPayload, t: TFunction): boolean {
  if (!(payload.title && payload.date && payload.start_time && payload.end_time)) {
    toast.error(t("exams.required_fields", "Title, date, and time are required"));
    return false;
  }

  if (
    payload.max_marks !== undefined &&
    payload.passing_marks !== undefined &&
    payload.passing_marks > payload.max_marks
  ) {
    toast.error(t("exams.passing_marks_error", "Passing marks cannot exceed max marks"));
    return false;
  }

  return true;
}

function filterExams(exams: Exam[], search: string, filterType: ExamFilterType): Exam[] {
  const query = search.trim().toLowerCase();

  return exams.filter((exam) => {
    const matchSearch =
      !query ||
      exam.title.toLowerCase().includes(query) ||
      (exam.course_name ?? "").toLowerCase().includes(query);
    const matchType = filterType === "all" || exam.exam_type === filterType;
    return matchSearch && matchType;
  });
}

function getErrorMessage(error: unknown, fallback: string): string {
  return error instanceof Error ? error.message : fallback;
}

function useExamFormState(isSaving: boolean) {
  const [showModal, setShowModal] = useState(false);
  const [editingExam, setEditingExam] = useState<Exam | null>(null);
  const [form, setForm] = useState<ExamFormState>({ ...emptyExamForm });

  useEffect(() => {
    setForm(formFromExam(editingExam));
  }, [editingExam]);

  const closeModal = () => {
    if (isSaving) return;
    setShowModal(false);
    setEditingExam(null);
    setForm({ ...emptyExamForm });
  };

  return {
    showModal,
    editingExam,
    form,
    setFormField: <Field extends keyof ExamFormState>(field: Field, value: ExamFormState[Field]) =>
      setForm((current) => ({ ...current, [field]: value })),
    openCreate: () => {
      setEditingExam(null);
      setForm({ ...emptyExamForm });
      setShowModal(true);
    },
    openEdit: (exam: Exam) => {
      setEditingExam(exam);
      setForm(formFromExam(exam));
      setShowModal(true);
    },
    closeModal,
  };
}

function useExamFormController({ t, createExam, updateExam }: ExamFormControllerArgs) {
  const isSaving = createExam.isPending || updateExam.isPending;
  const formState = useExamFormState(isSaving);

  const submitExam = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const payload = buildExamPayload(formState.form);
    if (!validateExamPayload(payload, t)) return;

    try {
      if (formState.editingExam) {
        await updateExam.mutateAsync({ id: formState.editingExam.id, ...payload });
        toast.success(t("exams.exam_updated", "Exam updated"));
      } else {
        await createExam.mutateAsync(payload);
        toast.success(t("exams.exam_created", "Exam created"));
      }
      formState.closeModal();
    } catch (error) {
      toast.error(getErrorMessage(error, t("exams.exam_save_failed", "Failed to save exam")));
    }
  };

  return {
    ...formState,
    isSaving,
    submitExam,
  };
}

function useExamDeleteController({ t, deleteExam }: ExamDeleteControllerArgs) {
  const [deleteTarget, setDeleteTarget] = useState<Exam | null>(null);

  const closeDeleteModal = () => {
    if (deleteExam.isPending) return;
    setDeleteTarget(null);
  };

  const confirmDeleteExam = () => {
    if (!deleteTarget) return;
    deleteExam.mutate(deleteTarget.id, {
      onSuccess: () => {
        toast.success(t("exams.exam_deleted", "Exam deleted"));
        setDeleteTarget(null);
      },
      onError: (error) =>
        toast.error(getErrorMessage(error, t("exams.exam_delete_failed", "Failed to delete exam"))),
    });
  };

  return {
    deleteTarget,
    isDeleting: deleteExam.isPending,
    setDeleteTarget,
    closeDeleteModal,
    confirmDeleteExam,
  };
}

function useExamScheduleController() {
  const { t } = useTranslation();
  const { data: exams, isLoading, isError } = useExams();
  const coursesQuery = useCourses();
  const createExam = useCreateExam();
  const updateExam = useUpdateExam();
  const deleteExam = useDeleteExam();
  const [search, setSearch] = useState("");
  const [filterType, setFilterType] = useState<ExamFilterType>("all");

  const formController = useExamFormController({ t, createExam, updateExam });
  const deleteController = useExamDeleteController({ t, deleteExam });
  const courseNameById = useMemo(() => buildCourseNameMap(coursesQuery.data), [coursesQuery.data]);
  const filteredExams = useMemo(
    () => filterExams(exams ?? [], search, filterType),
    [exams, search, filterType],
  );

  return {
    t,
    isLoading,
    isError,
    courses: coursesQuery.data ?? [],
    coursesLoading: coursesQuery.isLoading,
    coursesError: coursesQuery.isError,
    retryCourses: retryQuery(coursesQuery.refetch),
    search,
    filterType,
    filteredExams,
    courseNameById,
    setSearch,
    setFilterType,
    ...formController,
    ...deleteController,
  };
}

function buildCourseNameMap(courses: Course[] = []): Map<string, string> {
  return new Map(courses.map((course) => [course.id, course.name]));
}

export default function ExamSchedule() {
  const controller = useExamScheduleController();

  if (controller.isLoading) return <PageLoader />;
  if (controller.isError) return <ErrorState />;

  return <ExamScheduleView controller={controller} />;
}

function PageLoader() {
  return (
    <div className="flex-1 flex items-center justify-center">
      <Loader2 className="w-8 h-8 text-indigo-500 animate-spin" />
    </div>
  );
}

function ExamScheduleView({ controller }: { controller: ExamScheduleController }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="flex-1 flex flex-col min-h-0 p-4 md:p-6"
    >
      <ExamScheduleHeader controller={controller} />
      <ExamScheduleFilters controller={controller} />
      <ExamGrid controller={controller} />
      {controller.showModal ? <ExamFormModal controller={controller} /> : null}
      <DeleteExamModal controller={controller} />
    </motion.div>
  );
}

function ExamScheduleHeader({ controller }: { controller: ExamScheduleController }) {
  return (
    <div className="flex items-center justify-between mb-6 shrink-0">
      <h2 className="text-xl font-bold text-gray-900">
        {controller.t("exams.schedule_title", "Exam Schedule")}
      </h2>
      <button
        type="button"
        onClick={controller.openCreate}
        className="bg-indigo-600 text-white px-4 py-2 rounded-xl text-sm font-medium hover:bg-indigo-700 transition-colors flex items-center gap-2 cursor-pointer"
      >
        <Plus className="w-4 h-4" /> {controller.t("exams.new_exam", "New Exam")}
      </button>
    </div>
  );
}

function ExamScheduleFilters({ controller }: { controller: ExamScheduleController }) {
  return (
    <div className="flex gap-3 mb-6 shrink-0">
      <div className="relative flex-1">
        <Search className="absolute inset-s-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
        <input
          type="text"
          placeholder={controller.t("exams.search_exams", "Search exams...")}
          value={controller.search}
          onChange={(event) => controller.setSearch(event.target.value)}
          className="w-full ps-10 pe-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
        />
      </div>
      <select
        value={controller.filterType}
        onChange={(event) => controller.setFilterType(event.target.value as ExamFilterType)}
        className="px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm cursor-pointer"
      >
        <option value="all">{controller.t("exams.all_types", "All Types")}</option>
        {adminExamTypes.map((type) => (
          <option key={type} value={type}>
            {controller.t(`exams.type.${type}`, type)}
          </option>
        ))}
      </select>
    </div>
  );
}

function ExamGrid({ controller }: { controller: ExamScheduleController }) {
  return (
    <div className="flex-1 min-h-0 overflow-auto">
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {controller.filteredExams.map((exam) => (
          <ExamCard key={exam.id} exam={exam} controller={controller} />
        ))}
        {controller.filteredExams.length === 0 ? <EmptyExamGrid t={controller.t} /> : null}
      </div>
    </div>
  );
}

function EmptyExamGrid({ t }: { t: TFunction }) {
  return (
    <div className="col-span-full text-center py-12 text-gray-400">
      {t("exams.no_exams_found", "No exams found")}
    </div>
  );
}

function ExamCard({ exam, controller }: { exam: Exam; controller: ExamScheduleController }) {
  const courseName = exam.course_id
    ? (exam.course_name ?? controller.courseNameById.get(exam.course_id) ?? exam.course_id)
    : null;

  return (
    <div className="bg-white border border-gray-100 rounded-2xl p-5 hover:shadow-md transition-shadow">
      <div className="flex items-start justify-between mb-3">
        <div>
          <h3 className="font-semibold text-gray-900 text-sm">{exam.title}</h3>
          {courseName ? <p className="text-xs text-gray-400 mt-1">{courseName}</p> : null}
        </div>
        <span
          className={`px-2 py-0.5 rounded-full text-xs font-medium border capitalize ${statusColors[exam.status]}`}
        >
          {exam.status}
        </span>
      </div>
      <span className="inline-block px-2 py-0.5 rounded-md text-xs font-medium bg-indigo-50 text-indigo-700 mb-3 capitalize">
        {exam.exam_type}
      </span>
      <ExamCardMeta exam={exam} />
      <ExamCardActions exam={exam} controller={controller} />
    </div>
  );
}

function ExamCardMeta({ exam }: { exam: Exam }) {
  return (
    <div className="space-y-1.5 text-xs text-gray-500 mb-4">
      <div className="flex items-center gap-1.5">
        <Calendar className="w-3.5 h-3.5" />
        {new Date(exam.date).toLocaleDateString()}
      </div>
      <div className="flex items-center gap-1.5">
        <Clock className="w-3.5 h-3.5" />
        {exam.start_time} - {exam.end_time}
      </div>
      {exam.room ? (
        <div className="flex items-center gap-1.5">
          <MapPin className="w-3.5 h-3.5" />
          {exam.room}
        </div>
      ) : null}
    </div>
  );
}

function ExamCardActions({ exam, controller }: { exam: Exam; controller: ExamScheduleController }) {
  return (
    <div className="flex items-center justify-between text-xs text-gray-400">
      <span>
        {controller.t("exams.max_marks_short", "Max")}: {exam.max_marks}{" "}
        {controller.t("exams.pass_marks_short", "Pass")}: {exam.passing_marks}
      </span>
      <div className="flex gap-1">
        <button
          type="button"
          onClick={() => controller.openEdit(exam)}
          className="p-1.5 hover:bg-gray-100 rounded-lg cursor-pointer"
          aria-label={controller.t("common.edit", "Edit")}
        >
          <Edit2 className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => controller.setDeleteTarget(exam)}
          disabled={controller.isDeleting}
          className="p-1.5 hover:bg-red-50 text-red-500 rounded-lg cursor-pointer disabled:opacity-50"
          aria-label={controller.t("common.delete", "Delete")}
        >
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}

function ExamFormModal({ controller }: { controller: ExamScheduleController }) {
  return (
    <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
      <form
        onSubmit={controller.submitExam}
        className="bg-white rounded-2xl shadow-xl w-full max-w-lg max-h-[90vh] overflow-auto"
      >
        <ExamFormHeader controller={controller} />
        <ExamFormFields controller={controller} />
        <ExamFormActions controller={controller} />
      </form>
    </div>
  );
}

function ExamFormHeader({ controller }: { controller: ExamScheduleController }) {
  return (
    <div className="flex items-center justify-between p-5 border-b">
      <h3 className="font-bold text-lg">
        {controller.editingExam
          ? controller.t("exams.edit_exam", "Edit Exam")
          : controller.t("exams.new_exam", "New Exam")}
      </h3>
      <button
        type="button"
        onClick={controller.closeModal}
        disabled={controller.isSaving}
        className="p-1 hover:bg-gray-100 rounded-lg cursor-pointer disabled:opacity-50"
        aria-label={controller.t("common.close", "Close")}
      >
        <X className="w-5 h-5" />
      </button>
    </div>
  );
}

function ExamFormFields({ controller }: { controller: ExamScheduleController }) {
  return (
    <div className="p-5 space-y-4">
      <TitleField controller={controller} />
      <CourseField controller={controller} />
      <TypeAndStatusFields controller={controller} />
      <DateField controller={controller} />
      <TimeFields controller={controller} />
      <RoomField controller={controller} />
      <MarksFields controller={controller} />
      <InstructionsField controller={controller} />
    </div>
  );
}

function TitleField({ controller }: { controller: ExamScheduleController }) {
  return (
    <div>
      <label
        htmlFor={EXAM_FORM_FIELD_IDS.title}
        className="block text-xs font-medium text-gray-600 mb-1"
      >
        {controller.t("common.title", "Title")} *
      </label>
      <input
        id={EXAM_FORM_FIELD_IDS.title}
        required
        value={controller.form.title}
        onChange={(event) => controller.setFormField("title", event.target.value)}
        className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
      />
    </div>
  );
}

function CourseField({ controller }: { controller: ExamScheduleController }) {
  return (
    <div>
      <label
        htmlFor={EXAM_FORM_FIELD_IDS.course}
        className="block text-xs font-medium text-gray-600 mb-1"
      >
        {controller.t("common.course", "Course")}
      </label>
      {controller.coursesError ? (
        <CoursesError controller={controller} />
      ) : (
        <CourseSelect controller={controller} />
      )}
    </div>
  );
}

function CoursesError({ controller }: { controller: ExamScheduleController }) {
  return (
    <div className="rounded-xl border border-red-100 bg-red-50 px-3 py-2 text-xs text-red-700">
      <div>{controller.t("exams.courses_load_error", "Failed to load courses.")}</div>
      <button
        type="button"
        onClick={controller.retryCourses}
        className="mt-2 font-medium underline underline-offset-2"
      >
        {controller.t("common.retry", "Retry")}
      </button>
    </div>
  );
}

function CourseSelect({ controller }: { controller: ExamScheduleController }) {
  return (
    <select
      id={EXAM_FORM_FIELD_IDS.course}
      value={controller.form.course_id}
      onChange={(event) => controller.setFormField("course_id", event.target.value)}
      disabled={controller.coursesLoading}
      className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm cursor-pointer disabled:cursor-not-allowed disabled:text-gray-400"
    >
      <option value="">
        {controller.coursesLoading
          ? controller.t("common.loading", "Loading...")
          : controller.t("exams.schoolwide_exam", "Schoolwide exam")}
      </option>
      {controller.courses.map((course) => (
        <option key={course.id} value={course.id}>
          {course.code ? `${course.name} (${course.code})` : course.name}
        </option>
      ))}
    </select>
  );
}

function TypeAndStatusFields({ controller }: { controller: ExamScheduleController }) {
  return (
    <div className="grid grid-cols-2 gap-4">
      <ExamTypeField controller={controller} />
      <ExamStatusField controller={controller} />
    </div>
  );
}

function ExamTypeField({ controller }: { controller: ExamScheduleController }) {
  return (
    <div>
      <label
        htmlFor={EXAM_FORM_FIELD_IDS.type}
        className="block text-xs font-medium text-gray-600 mb-1"
      >
        {controller.t("exams.type", "Type")}
      </label>
      <select
        id={EXAM_FORM_FIELD_IDS.type}
        value={controller.form.exam_type}
        onChange={(event) =>
          controller.setFormField("exam_type", event.target.value as AdminExamType)
        }
        className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm cursor-pointer"
      >
        {adminExamTypes.map((type) => (
          <option key={type} value={type}>
            {controller.t(`exams.type.${type}`, type)}
          </option>
        ))}
      </select>
    </div>
  );
}

function ExamStatusField({ controller }: { controller: ExamScheduleController }) {
  return (
    <div>
      <label
        htmlFor={EXAM_FORM_FIELD_IDS.status}
        className="block text-xs font-medium text-gray-600 mb-1"
      >
        {controller.t("common.status", "Status")}
      </label>
      <select
        id={EXAM_FORM_FIELD_IDS.status}
        value={controller.form.status}
        onChange={(event) =>
          controller.setFormField("status", event.target.value as AdminExamStatus)
        }
        className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm cursor-pointer"
      >
        {adminExamStatuses.map((status) => (
          <option key={status} value={status}>
            {controller.t(`exams.status.${status}`, status)}
          </option>
        ))}
      </select>
    </div>
  );
}

function DateField({ controller }: { controller: ExamScheduleController }) {
  return (
    <div>
      <label
        htmlFor={EXAM_FORM_FIELD_IDS.date}
        className="block text-xs font-medium text-gray-600 mb-1"
      >
        {controller.t("common.date", "Date")} *
      </label>
      <input
        id={EXAM_FORM_FIELD_IDS.date}
        type="date"
        required
        value={controller.form.date}
        onChange={(event) => controller.setFormField("date", event.target.value)}
        className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm"
      />
    </div>
  );
}

function TimeFields({ controller }: { controller: ExamScheduleController }) {
  return (
    <div className="grid grid-cols-2 gap-4">
      <TimeField
        id={EXAM_FORM_FIELD_IDS.startTime}
        label={controller.t("exams.start_time", "Start Time")}
        value={controller.form.start_time}
        onChange={(value) => controller.setFormField("start_time", value)}
      />
      <TimeField
        id={EXAM_FORM_FIELD_IDS.endTime}
        label={controller.t("exams.end_time", "End Time")}
        value={controller.form.end_time}
        onChange={(value) => controller.setFormField("end_time", value)}
      />
    </div>
  );
}

function TimeField({
  id,
  label,
  value,
  onChange,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div>
      <label htmlFor={id} className="block text-xs font-medium text-gray-600 mb-1">
        {label} *
      </label>
      <input
        id={id}
        type="time"
        required
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm"
      />
    </div>
  );
}

function RoomField({ controller }: { controller: ExamScheduleController }) {
  return (
    <div>
      <label
        htmlFor={EXAM_FORM_FIELD_IDS.room}
        className="block text-xs font-medium text-gray-600 mb-1"
      >
        {controller.t("exams.room", "Room")}
      </label>
      <input
        id={EXAM_FORM_FIELD_IDS.room}
        value={controller.form.room}
        onChange={(event) => controller.setFormField("room", event.target.value)}
        className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm"
      />
    </div>
  );
}

function MarksFields({ controller }: { controller: ExamScheduleController }) {
  return (
    <div className="grid grid-cols-2 gap-4">
      <NumberField
        id={EXAM_FORM_FIELD_IDS.maxMarks}
        label={controller.t("exams.max_marks", "Max Marks")}
        min={1}
        value={controller.form.max_marks}
        onChange={(value) => controller.setFormField("max_marks", value)}
      />
      <NumberField
        id={EXAM_FORM_FIELD_IDS.passingMarks}
        label={controller.t("exams.pass_marks", "Pass Marks")}
        min={0}
        value={controller.form.passing_marks}
        onChange={(value) => controller.setFormField("passing_marks", value)}
      />
    </div>
  );
}

function NumberField({
  id,
  label,
  min,
  value,
  onChange,
}: {
  id: string;
  label: string;
  min: number;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div>
      <label htmlFor={id} className="block text-xs font-medium text-gray-600 mb-1">
        {label}
      </label>
      <input
        id={id}
        type="number"
        min={min}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm"
      />
    </div>
  );
}

function InstructionsField({ controller }: { controller: ExamScheduleController }) {
  return (
    <div>
      <label
        htmlFor={EXAM_FORM_FIELD_IDS.instructions}
        className="block text-xs font-medium text-gray-600 mb-1"
      >
        {controller.t("exams.instructions", "Instructions")}
      </label>
      <textarea
        id={EXAM_FORM_FIELD_IDS.instructions}
        rows={2}
        value={controller.form.instructions}
        onChange={(event) => controller.setFormField("instructions", event.target.value)}
        className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm resize-none"
      />
    </div>
  );
}

function ExamFormActions({ controller }: { controller: ExamScheduleController }) {
  return (
    <div className="flex justify-end gap-3 p-5 border-t">
      <button
        type="button"
        onClick={controller.closeModal}
        disabled={controller.isSaving}
        className="px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-100 rounded-xl cursor-pointer disabled:opacity-50"
      >
        {controller.t("common.cancel", "Cancel")}
      </button>
      <button
        type="submit"
        disabled={controller.isSaving}
        className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl cursor-pointer disabled:opacity-50"
      >
        {controller.isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
        {controller.editingExam
          ? controller.t("common.update", "Update")
          : controller.t("common.create", "Create")}
      </button>
    </div>
  );
}

function DeleteExamModal({ controller }: { controller: ExamScheduleController }) {
  return (
    <ConfirmModal
      isOpen={Boolean(controller.deleteTarget)}
      title={controller.t("exams.delete_exam_title", "Delete exam")}
      message={controller.t(
        "exams.delete_exam_message",
        "Delete this exam? This removes it from the exam schedule.",
      )}
      confirmLabel={controller.t("exams.delete_exam_confirm", "Delete exam")}
      loading={controller.isDeleting}
      onConfirm={controller.confirmDeleteExam}
      onCancel={controller.closeDeleteModal}
    />
  );
}

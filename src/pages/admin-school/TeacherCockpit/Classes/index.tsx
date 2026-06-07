import {
  BookOpen,
  CalendarCheck,
  CheckCircle,
  Clock,
  Eye,
  Filter,
  Loader2,
  MapPin,
  MonitorPlay,
  Pencil,
  Search,
  Trash2,
  UserCheck,
  Users,
  X,
  XCircle,
} from "lucide-react";
import { motion } from "motion/react";
import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import ConfirmModal from "../../../../components/ConfirmModal";
import ErrorState from "../../../../components/ErrorState";
import {
  useAttendance,
  useRecordAttendanceBatch,
} from "../../../../hooks/admin-school/useAttendance";
import {
  useClasses,
  useDeleteClass,
} from "../../../../hooks/admin-school/useClasses";
import { useStudentOptions } from "../../../../hooks/admin-school/useStudents";
import type {
  AttendanceRecord,
  AttendanceStatus,
  ClassRecord,
  Student,
} from "../../../../types";
import CreateClassModal from "./CreateClassModal";

type AttendanceDraft = {
  status: AttendanceStatus;
  notes: string;
};

const defaultAttendanceDraft: AttendanceDraft = {
  status: "present",
  notes: "",
};

export default function Classes() {
  const { t } = useTranslation();
  const [activeTab, setActiveTab] = useState("Overview");
  const [showModal, setShowModal] = useState(false);
  const [editClass, setEditClass] = useState<ClassRecord | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ClassRecord | null>(null);
  const { data: classes, isLoading: isClassesLoading, isError } = useClasses();
  const deleteClass = useDeleteClass();
  const studentsQuery = useStudentOptions();
  const students = studentsQuery.data ?? [];
  const isStudentsLoading = studentsQuery.isLoading;
  const isStudentsError = studentsQuery.isError;
  const recordAttendanceBatch = useRecordAttendanceBatch();
  const { data: attendance } = useAttendance();
  const [attendanceDate, setAttendanceDate] = useState(
    new Date().toISOString().split("T")[0],
  );
  const [rosterFilter, setRosterFilter] = useState(false);
  const [detailStudent, setDetailStudent] = useState<Student | null>(null);
  const [detailClass, setDetailClass] = useState<ClassRecord | null>(null);
  const [attendanceDrafts, setAttendanceDrafts] = useState<
    Record<string, AttendanceDraft>
  >({});

  const retryLoadStudents = () => {
    void studentsQuery.refetch();
  };

  useEffect(() => {
    setAttendanceDrafts((current) => {
      const nextDrafts: Record<string, AttendanceDraft> = {};
      for (const student of students) {
        nextDrafts[student.id] = current[student.id] ?? defaultAttendanceDraft;
      }
      return nextDrafts;
    });
  }, [students]);

  const avgAttendance = (() => {
    if (!attendance?.length) return "N/A";
    const present = attendance.filter(
      (a: AttendanceRecord) => a.status === "present" || a.status === "late",
    ).length;
    return `${Math.round((present / attendance.length) * 100)}%`;
  })();

  const openCreate = () => {
    setEditClass(null);
    setShowModal(true);
  };

  const openEdit = (classRecord: ClassRecord) => {
    setEditClass(classRecord);
    setDetailClass(null);
    setShowModal(true);
  };

  const closeModal = () => {
    setShowModal(false);
    setEditClass(null);
  };

  const confirmDelete = () => {
    if (!deleteTarget) return;
    deleteClass.mutate(deleteTarget.id, {
      onSuccess: () => {
        toast.success(t("teacher.class_deleted", "Class deleted"));
        setDeleteTarget(null);
        if (detailClass?.id === deleteTarget.id) {
          setDetailClass(null);
        }
      },
      onError: () =>
        toast.error(t("teacher.class_delete_failed", "Failed to delete class")),
    });
  };

  const classCode = (classRecord: ClassRecord) =>
    classRecord.course_code || classRecord.course_id.slice(0, 8);

  const classTitle = (classRecord: ClassRecord) =>
    classRecord.course_name ||
    t("teacher.untitled_class", "Class section");

  const updateAttendanceDraft = (
    studentId: string,
    changes: Partial<AttendanceDraft>,
  ) => {
    setAttendanceDrafts((current) => ({
      ...current,
      [studentId]: {
        ...(current[studentId] ?? defaultAttendanceDraft),
        ...changes,
      },
    }));
  };

  const handleSaveAttendanceRecords = async () => {
    if (!attendanceDate) {
      toast.error(t("attendance.student_date_required"));
      return;
    }
    if (isStudentsError) {
      toast.error(
        t("student_portal.students_load_error", {
          defaultValue: "Failed to load student options.",
        }),
      );
      return;
    }
    if (students.length === 0) {
      toast.error(t("teacher.no_students"));
      return;
    }

    try {
      const saved = await recordAttendanceBatch.mutateAsync({
        records: students.map((student) => {
          const draft = attendanceDrafts[student.id] ?? defaultAttendanceDraft;
          return {
            student_id: student.id,
            date: attendanceDate,
            status: draft.status,
            notes: draft.notes.trim() || undefined,
          };
        }),
      });
      toast.success(
        t("teacher.attendance_saved_count", {
          count: saved.length,
          defaultValue: "Saved attendance for {{count}} students",
        }),
      );
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : t("teacher.attendance_save_failed", "Failed to save attendance");
      toast.error(message);
    }
  };

  const renderContent = () => {
    switch (activeTab) {
      case "Roster":
        return (
          <div className="flex-1 flex flex-col min-h-0">
            <div className="flex items-center justify-between mb-6 shrink-0">
              <h2 className="text-xl font-bold text-gray-900">
                {t("teacher.class_roster")}
              </h2>
              <div className="flex items-center gap-3">
                <div className="relative">
                  <Search className="w-4 h-4 text-gray-400 absolute inset-s-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    placeholder={t("common.search")}
                    className="ps-9 pe-4 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 w-64"
                  />
                </div>
                <button
                  onClick={() => setRosterFilter((prev) => !prev)}
                  className={`flex items-center gap-2 px-3 py-2 border rounded-xl text-sm font-medium transition-colors ${rosterFilter ? "border-indigo-300 bg-indigo-50 text-indigo-700" : "border-gray-200 text-gray-700 hover:bg-gray-50"}`}
                >
                  <Filter className="w-4 h-4" />
                  {rosterFilter
                    ? t("subnav.filter_selected", "Filter selected")
                    : t("subnav.filter")}
                </button>
              </div>
            </div>

            <div className="flex-1 min-h-0 overflow-auto border border-gray-100 rounded-2xl">
              {isStudentsLoading ? (
                <div className="flex items-center justify-center h-64">
                  <Loader2 className="w-8 h-8 text-indigo-500 animate-spin" />
                </div>
              ) : isStudentsError ? (
                <div className="flex h-64 flex-col items-center justify-center gap-3 text-gray-500">
                  <p className="text-sm">
                    {t("student_portal.students_load_error", {
                      defaultValue: "Failed to load student options.",
                    })}
                  </p>
                  <button
                    type="button"
                    onClick={retryLoadStudents}
                    className="px-3 py-1.5 rounded-lg border border-gray-200 text-sm font-medium text-gray-700 hover:bg-gray-50"
                  >
                    {t("common.retry", "Retry")}
                  </button>
                </div>
              ) : students.length === 0 ? (
                <div className="flex h-64 items-center justify-center text-sm text-gray-500 italic">
                  {t("teacher.no_students")}
                </div>
              ) : (
                <table className="w-full text-start border-collapse">
                  <thead className="bg-gray-50/50 sticky top-0 z-10 backdrop-blur-sm">
                    <tr>
                      <th className="py-4 px-6 text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-100">
                        {t("teacher.student_name")}
                      </th>
                      <th className="py-4 px-6 text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-100">
                        {t("teacher.id_number")}
                      </th>
                      <th className="py-4 px-6 text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-100">
                        {t("common.email", "Email")}
                      </th>
                      <th className="py-4 px-6 text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-100">
                        {t("credentials.status")}
                      </th>
                      <th className="py-4 px-6 text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-100 text-end">
                        {t("admissions.actions")}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {isStudentsError ? (
                      <tr>
                        <td colSpan={5} className="py-12 text-center">
                          <div className="flex flex-col items-center gap-3 text-gray-500">
                            <span className="text-sm">
                              {t("student_portal.students_load_error", {
                                defaultValue: "Failed to load student options.",
                              })}
                            </span>
                            <button
                              type="button"
                              onClick={retryLoadStudents}
                              className="px-3 py-1.5 rounded-lg border border-gray-200 text-sm font-medium text-gray-700 hover:bg-gray-50"
                            >
                              {t("common.retry", "Retry")}
                            </button>
                          </div>
                        </td>
                      </tr>
                    ) : students.length === 0 ? (
                      <tr>
                        <td
                          colSpan={5}
                          className="py-12 text-center text-gray-500 italic"
                        >
                          {t("teacher.no_students")}
                        </td>
                      </tr>
                    ) : (
                      students.map((student: Student) => (
                        <tr
                          key={student.id}
                          className="hover:bg-gray-50/50 transition-colors group"
                        >
                          <td className="py-4 px-6">
                            <div className="flex items-center gap-3">
                              <div className="w-8 h-8 rounded-full bg-indigo-100 text-indigo-700 flex items-center justify-center font-bold text-xs shrink-0">
                                {student.name
                                  .split(" ")
                                  .map((n: string) => n[0])
                                  .join("")}
                              </div>
                              <span className="font-medium text-gray-900">
                                {student.name}
                              </span>
                            </div>
                          </td>
                          <td className="py-4 px-6 text-sm text-gray-500">
                            {student.id.slice(0, 8)}
                          </td>
                          <td className="py-4 px-6 text-sm text-gray-500">
                            {student.email}
                          </td>
                          <td className="py-4 px-6">
                            <span
                              className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium border bg-emerald-50 text-emerald-700 border-emerald-100`}
                            >
                              {t("common.active", "Active")}
                            </span>
                          </td>
                          <td className="py-4 px-6 text-end">
                            <button
                              onClick={() => setDetailStudent(student)}
                              className="p-1.5 text-gray-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors"
                            >
                              <Eye className="w-4 h-4" />
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        );
      case "Attendance":
        return (
          <div className="flex-1 flex flex-col min-h-0">
            <div className="flex items-center justify-between mb-6 shrink-0">
              <h2 className="text-xl font-bold text-gray-900">
                {t("teacher.take_attendance")}
              </h2>
              <div className="flex items-center gap-3">
                <input
                  type="date"
                  className="px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  value={attendanceDate}
                  onChange={(e) => setAttendanceDate(e.target.value)}
                />
                <button
                  onClick={() => {
                    void handleSaveAttendanceRecords();
                  }}
                  disabled={
                    recordAttendanceBatch.isPending ||
                    isStudentsLoading ||
                    isStudentsError ||
                    students.length === 0
                  }
                  className="px-4 py-2 bg-indigo-600 text-white rounded-xl text-sm font-medium hover:bg-indigo-700 transition-colors flex items-center gap-2 disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  {recordAttendanceBatch.isPending && (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  )}
                  {t("teacher.save_records")}
                </button>
              </div>
            </div>

            <div className="flex-1 min-h-0 overflow-auto border border-gray-100 rounded-2xl">
              {isStudentsLoading ? (
                <div className="flex items-center justify-center h-64">
                  <Loader2 className="w-8 h-8 text-indigo-500 animate-spin" />
                </div>
              ) : (
                <table className="w-full text-start border-collapse">
                  <thead className="bg-gray-50/50 sticky top-0 z-10 backdrop-blur-sm">
                    <tr>
                      <th className="py-4 px-6 text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-100">
                        {t("teacher.student_name")}
                      </th>
                      <th className="py-4 px-6 text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-100 text-center">
                        <span className="inline-flex items-center gap-1 justify-center">
                          <CheckCircle className="w-3.5 h-3.5 text-emerald-500" />
                          {t("teacher.present")}
                        </span>
                      </th>
                      <th className="py-4 px-6 text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-100 text-center">
                        {t("teacher.late")}
                      </th>
                      <th className="py-4 px-6 text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-100 text-center">
                        <span className="inline-flex items-center gap-1 justify-center">
                          <XCircle className="w-3.5 h-3.5 text-rose-500" />
                          {t("teacher.absent")}
                        </span>
                      </th>
                      <th className="py-4 px-6 text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-100">
                        {t("teacher.notes")}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {students.map((student: Student) => {
                      const draft =
                        attendanceDrafts[student.id] ?? defaultAttendanceDraft;
                      return (
                        <tr
                          key={student.id}
                          className="hover:bg-gray-50/50 transition-colors group"
                        >
                          <td className="py-4 px-6 font-medium text-gray-900">
                            {student.name}
                          </td>
                          <td className="py-4 px-6 text-center">
                            <input
                              type="radio"
                              name={`attendance-${student.id}`}
                              checked={draft.status === "present"}
                              onChange={() =>
                                updateAttendanceDraft(student.id, {
                                  status: "present",
                                })
                              }
                              aria-label={t("teacher.present")}
                              className="w-4 h-4 text-emerald-600 focus:ring-emerald-500 border-gray-300"
                            />
                          </td>
                          <td className="py-4 px-6 text-center">
                            <input
                              type="radio"
                              name={`attendance-${student.id}`}
                              checked={draft.status === "late"}
                              onChange={() =>
                                updateAttendanceDraft(student.id, {
                                  status: "late",
                                })
                              }
                              aria-label={t("teacher.late")}
                              className="w-4 h-4 text-amber-600 focus:ring-amber-500 border-gray-300"
                            />
                          </td>
                          <td className="py-4 px-6 text-center">
                            <input
                              type="radio"
                              name={`attendance-${student.id}`}
                              checked={draft.status === "absent"}
                              onChange={() =>
                                updateAttendanceDraft(student.id, {
                                  status: "absent",
                                })
                              }
                              aria-label={t("teacher.absent")}
                              className="w-4 h-4 text-rose-600 focus:ring-rose-500 border-gray-300"
                            />
                          </td>
                          <td className="py-4 px-6">
                            <input
                              type="text"
                              value={draft.notes}
                              onChange={(event) =>
                                updateAttendanceDraft(student.id, {
                                  notes: event.target.value,
                                })
                              }
                              placeholder={`${t("teacher.notes")}...`}
                              className="w-full px-3 py-1.5 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                            />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        );
      case "Overview":
      default:
        return (
          <div className="flex-1 flex flex-col min-h-0 overflow-y-auto pe-2">
            <div className="flex items-center justify-between mb-6 shrink-0">
              <h2 className="text-xl font-bold text-gray-900">
                {t("teacher.classes_overview")}
              </h2>
              <button
                onClick={openCreate}
                className="px-4 py-2 bg-indigo-600 text-white rounded-xl text-sm font-medium hover:bg-indigo-700 transition-colors"
              >
                + {t("teacher.new_class")}
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8 shrink-0">
              <div className="bg-white border border-gray-200 rounded-2xl p-5 shadow-sm">
                <div className="flex items-center gap-3 mb-2">
                  <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
                    <BookOpen className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-sm font-medium text-gray-500">
                      {t("teacher.active_classes")}
                    </p>
                    <h3 className="text-2xl font-bold text-gray-900">
                      {classes?.length || 0}
                    </h3>
                  </div>
                </div>
              </div>
              <div className="bg-white border border-gray-200 rounded-2xl p-5 shadow-sm">
                <div className="flex items-center gap-3 mb-2">
                  <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                    <Users className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-sm font-medium text-gray-500">
                      {t("teacher.total_students")}
                    </p>
                    <h3 className="text-2xl font-bold text-gray-900">
                      {students.length}
                    </h3>
                  </div>
                </div>
              </div>
              <div className="bg-white border border-gray-200 rounded-2xl p-5 shadow-sm">
                <div className="flex items-center gap-3 mb-2">
                  <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
                    <UserCheck className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-sm font-medium text-gray-500">
                      {t("teacher.avg_attendance")}
                    </p>
                    <h3 className="text-2xl font-bold text-gray-900">
                      {avgAttendance}
                    </h3>
                  </div>
                </div>
              </div>
            </div>

            <h3 className="text-lg font-bold text-gray-900 mb-4 shrink-0">
              {t("teacher.active_classes")}
            </h3>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 shrink-0">
              {isClassesLoading ? (
                <div className="col-span-full flex justify-center py-10">
                  <Loader2 className="w-8 h-8 text-indigo-500 animate-spin" />
                </div>
              ) : classes?.length === 0 ? (
                <div className="col-span-full py-12 text-center text-gray-500 italic border border-dashed rounded-2xl">
                  {t("teacher.no_classes", "No classes scheduled")}
                </div>
              ) : (
                classes?.map((cls: ClassRecord, _i: number) => (
                  <div
                    key={cls.id}
                    className="bg-white border border-gray-200 rounded-2xl p-5 hover:border-indigo-300 hover:shadow-md transition-all group"
                  >
                    <div className="flex justify-between items-start mb-4">
                      <div>
                        <span className="inline-block px-2.5 py-1 bg-indigo-50 text-indigo-700 text-xs font-bold rounded-lg mb-2">
                          {classCode(cls)}
                        </span>
                        <h4 className="text-lg font-bold text-gray-900 group-hover:text-indigo-600 transition-colors">
                          {classTitle(cls)}
                        </h4>
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => setDetailClass(cls)}
                          className="p-2 text-gray-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-xl transition-colors"
                          aria-label={t("common.view", "View")}
                        >
                          <Eye className="w-5 h-5" />
                        </button>
                        <button
                          onClick={() => openEdit(cls)}
                          className="p-2 text-gray-400 hover:text-amber-600 hover:bg-amber-50 rounded-xl transition-colors"
                          aria-label={t("common.edit", "Edit")}
                        >
                          <Pencil className="w-5 h-5" />
                        </button>
                        <button
                          onClick={() => setDeleteTarget(cls)}
                          className="p-2 text-gray-400 hover:text-rose-600 hover:bg-rose-50 rounded-xl transition-colors"
                          aria-label={t("common.delete", "Delete")}
                        >
                          <Trash2 className="w-5 h-5" />
                        </button>
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-y-2 text-sm text-gray-600">
                      <div className="flex items-center gap-2">
                        <Users className="w-4 h-4 text-gray-400" />
                        {students.length} {t("common.students", "Students")}
                      </div>
                      <div className="flex items-center gap-2">
                        <Clock className="w-4 h-4 text-gray-400" />
                        {cls.schedule || t("teacher.no_schedule", "No schedule")}
                      </div>
                      <div className="flex items-center gap-2 col-span-2">
                        <MapPin className="w-4 h-4 text-gray-400" />
                        {cls.room || t("teacher.no_room", "No room")}
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        );
    }
  };

  if (isError) return <ErrorState />;

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="flex-1 flex flex-col min-h-0 gap-4 md:gap-6 px-1 sm:px-2 md:px-4"
    >
      {/* Pill Tabs */}
      <div className="flex items-center gap-2 shrink-0 overflow-x-auto">
        {(
          [
            { key: "Overview", icon: MonitorPlay, label: t("subnav.overview") },
            { key: "Roster", icon: Users, label: t("subnav.roster", "Roster") },
            {
              key: "Attendance",
              icon: CalendarCheck,
              label: t("subnav.attendance"),
            },
          ] as const
        ).map((tab) => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key)}
            className={`flex items-center gap-2 px-4 py-2 rounded-full text-sm font-medium transition-all whitespace-nowrap ${
              activeTab === tab.key
                ? "bg-indigo-600 text-white shadow-md shadow-indigo-500/25"
                : "bg-white text-gray-600 hover:bg-gray-100 border border-gray-200"
            }`}
          >
            <tab.icon className="w-4 h-4" />
            {tab.label}
          </button>
        ))}
      </div>

      {/* Content Card */}
      <div className="bg-white rounded-2xl p-6 md:p-8 shadow-sm border border-gray-100 flex flex-col min-h-0 overflow-hidden flex-1">
        {renderContent()}
      </div>
      <CreateClassModal
        isOpen={showModal}
        onClose={closeModal}
        classRecord={editClass}
      />
      <ConfirmModal
        isOpen={!!deleteTarget}
        title={t("teacher.delete_class", "Delete Class")}
        message={t(
          "teacher.delete_class_message",
          "This will permanently remove this class section.",
        )}
        confirmLabel={t("common.delete", "Delete")}
        loading={deleteClass.isPending}
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />

      {detailStudent && (
        <>
          <div
            className="fixed inset-0 bg-black/30 z-40"
            onClick={() => setDetailStudent(null)}
          />
          <div className="fixed inset-y-0 inset-e-0 w-full max-w-md bg-white shadow-2xl z-50 flex flex-col">
            <div className="flex items-center justify-between p-6 border-b border-gray-200">
              <h2 className="text-lg font-bold text-gray-900">
                {t("teacher.studentDetail")}
              </h2>
              <button
                onClick={() => setDetailStudent(null)}
                className="p-1.5 hover:bg-gray-100 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-6 space-y-5">
              <div className="flex items-center gap-4">
                <div className="w-14 h-14 rounded-2xl bg-indigo-100 flex items-center justify-center text-indigo-700 font-bold text-xl">
                  {detailStudent.name
                    .split(" ")
                    .map((n: string) => n[0])
                    .join("")}
                </div>
                <div>
                  <p className="font-semibold text-gray-900 text-lg">
                    {detailStudent.name}
                  </p>
                  <p className="text-sm text-gray-500">{detailStudent.email}</p>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="bg-gray-50 rounded-xl p-4">
                  <p className="text-xs text-gray-500 uppercase tracking-wide">
                    {t("teacher.id_number")}
                  </p>
                  <p className="font-semibold text-gray-900 mt-1">
                    {detailStudent.id.slice(0, 8)}
                  </p>
                </div>
                <div className="bg-gray-50 rounded-xl p-4">
                  <p className="text-xs text-gray-500 uppercase tracking-wide">
                    {t("credentials.status")}
                  </p>
                  <span className="inline-flex items-center mt-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-emerald-100 text-emerald-700">
                    {t("common.active", "Active")}
                  </span>
                </div>
                <div className="bg-gray-50 rounded-xl p-4">
                  <p className="text-xs text-gray-500 uppercase tracking-wide">
                    {t("common.grade")}
                  </p>
                  <p className="font-semibold text-gray-900 mt-1">
                    {detailStudent.grade || "N/A"}
                  </p>
                </div>
                {detailStudent.parent_phone && (
                  <div className="bg-gray-50 rounded-xl p-4">
                    <p className="text-xs text-gray-500 uppercase tracking-wide">
                      {t("common.phone")}
                    </p>
                    <p className="font-semibold text-gray-900 mt-1">
                      {detailStudent.parent_phone}
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </>
      )}

      {detailClass && (
        <>
          <div
            className="fixed inset-0 bg-black/30 z-40"
            onClick={() => setDetailClass(null)}
          />
          <div className="fixed inset-y-0 inset-e-0 w-full max-w-md bg-white shadow-2xl z-50 flex flex-col">
            <div className="flex items-center justify-between p-6 border-b border-gray-200">
              <h2 className="text-lg font-bold text-gray-900">
                {t("teacher.classDetail")}
              </h2>
              <div className="flex items-center gap-1">
                <button
                  onClick={() => openEdit(detailClass)}
                  className="p-1.5 hover:bg-amber-50 rounded-lg text-gray-500 hover:text-amber-600"
                  aria-label={t("common.edit", "Edit")}
                >
                  <Pencil className="w-5 h-5" />
                </button>
                <button
                  onClick={() => {
                    setDeleteTarget(detailClass);
                    setDetailClass(null);
                  }}
                  className="p-1.5 hover:bg-rose-50 rounded-lg text-gray-500 hover:text-rose-600"
                  aria-label={t("common.delete", "Delete")}
                >
                  <Trash2 className="w-5 h-5" />
                </button>
                <button
                  onClick={() => setDetailClass(null)}
                  className="p-1.5 hover:bg-gray-100 rounded-lg"
                  aria-label={t("common.close", "Close")}
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>
            <div className="flex-1 overflow-y-auto p-6 space-y-5">
              <div className="flex items-center gap-4">
                <div className="w-14 h-14 rounded-2xl bg-indigo-100 flex items-center justify-center text-indigo-700">
                  <BookOpen className="w-7 h-7" />
                </div>
                <div>
                  <p className="font-semibold text-gray-900 text-lg">
                    {classTitle(detailClass)}
                  </p>
                  <p className="text-sm text-gray-500">
                    {classCode(detailClass)}
                  </p>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="bg-gray-50 rounded-xl p-4">
                  <p className="text-xs text-gray-500 uppercase tracking-wide">
                    {t("teacher.room")}
                  </p>
                  <p className="font-semibold text-gray-900 mt-1">
                    {detailClass.room || t("teacher.no_room", "No room")}
                  </p>
                </div>
                <div className="bg-gray-50 rounded-xl p-4">
                  <p className="text-xs text-gray-500 uppercase tracking-wide">
                    {t("teacher.schedule")}
                  </p>
                  <p className="font-semibold text-gray-900 mt-1">
                    {detailClass.schedule ||
                      t("teacher.no_schedule", "No schedule")}
                  </p>
                </div>
                <div className="bg-gray-50 rounded-xl p-4">
                  <p className="text-xs text-gray-500 uppercase tracking-wide">
                    {t("teacher.total_students")}
                  </p>
                  <p className="font-semibold text-gray-900 mt-1">
                    {students.length}
                  </p>
                </div>
                <div className="bg-gray-50 rounded-xl p-4">
                  <p className="text-xs text-gray-500 uppercase tracking-wide">
                    {t("teacher.avg_attendance")}
                  </p>
                  <p className="font-semibold text-gray-900 mt-1">
                    {avgAttendance}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </>
      )}
    </motion.div>
  );
}

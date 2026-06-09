import { useId } from "react";
import { useTranslation } from "react-i18next";
import type { Student } from "../../../types";

type StudentSelectorProps = {
  id?: string;
  value: string;
  students: Student[];
  isLoading: boolean;
  isError: boolean;
  label: string;
  inputClassName: string;
  required?: boolean;
  onChange: (studentId: string) => void;
  onRetry: () => void;
};

function formatStudentOption(student: Student): string {
  return student.grade ? `${student.name} - ${student.grade}` : student.name;
}

export function StudentSelector({
  id,
  value,
  students,
  isLoading,
  isError,
  label,
  inputClassName,
  required = false,
  onChange,
  onRetry,
}: StudentSelectorProps) {
  const { t } = useTranslation();
  const generatedId = useId();
  const selectId = id ?? generatedId;

  return (
    <div>
      <label htmlFor={selectId} className="block text-xs font-semibold text-gray-600 mb-1.5">
        {label}
        {required ? " *" : ""}
      </label>
      {isError ? (
        <div className="rounded-xl border border-red-100 bg-red-50 px-3 py-2 text-xs text-red-700">
          <div>
            {t("student_portal.students_load_error", {
              defaultValue: "Failed to load student options.",
            })}
          </div>
          <button
            type="button"
            onClick={onRetry}
            className="mt-2 font-medium text-red-700 underline underline-offset-2"
          >
            {t("common.retry", "Retry")}
          </button>
        </div>
      ) : (
        <select
          id={selectId}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          required={required}
          disabled={isLoading || students.length === 0}
          className={`${inputClassName} disabled:cursor-not-allowed disabled:text-gray-400`}
        >
          <option value="">
            {isLoading
              ? t("student_portal.loading_students", {
                  defaultValue: "Loading students...",
                })
              : t("student_portal.select_student", {
                  defaultValue: "Select a student",
                })}
          </option>
          {students.map((student) => (
            <option key={student.id} value={student.id}>
              {formatStudentOption(student)}
            </option>
          ))}
        </select>
      )}
      {!(isLoading || isError) && students.length === 0 && (
        <p className="mt-1 text-xs text-amber-600">
          {t("student_portal.no_students_for_selector", {
            defaultValue: "No students are available for selection.",
          })}
        </p>
      )}
    </div>
  );
}

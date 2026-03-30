import { GraduationCap } from "lucide-react";
import { motion } from "motion/react";
import { useState } from "react";
import { useCourses } from "../../../../hooks/admin-school/useCourses";

interface CourseRecord {
  id: string;
  name: string;
  code?: string;
  description?: string;
  status?: string;
}

const UNITS = [
  "Unit 1: Foundations",
  "Unit 2: Core Concepts",
  "Unit 3: Application",
  "Unit 4: Advanced Topics",
];

export default function Curriculum() {
  const { data: courses } = useCourses();
  const [activeCourse, setActiveCourse] = useState<string>("");

  const courseList = (courses as CourseRecord[] | undefined) ?? [];
  const selectedId = activeCourse || courseList[0]?.id || "";
  const selected = courseList.find((c) => c.id === selectedId);

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="p-3 md:p-4 xl:p-6 h-full overflow-y-auto"
    >
      <div className="max-w-5xl mx-auto space-y-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-indigo-500 flex items-center justify-center shadow-sm">
            <GraduationCap className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="text-lg font-black text-gray-900">Curriculum Map</h1>
            <p className="text-xs text-gray-400">Course structure overview</p>
          </div>
        </div>

        {/* Course tabs */}
        <div className="flex gap-2 flex-wrap">
          {courseList.slice(0, 8).map((c) => (
            <button
              key={c.id}
              onClick={() => setActiveCourse(c.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                c.id === selectedId
                  ? "bg-indigo-600 text-white"
                  : "bg-white border border-gray-200 text-gray-600 hover:bg-indigo-50"
              }`}
            >
              {c.code ?? c.name}
            </button>
          ))}
        </div>

        {selected && (
          <div className="space-y-3">
            <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
              <h2 className="text-base font-bold text-gray-900 mb-1">
                {selected.name}
              </h2>
              <p className="text-sm text-gray-500">
                {selected.description ?? "No description available."}
              </p>
            </div>

            {/* Units */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {UNITS.map((unit, i) => (
                <div
                  key={i}
                  className="bg-white rounded-2xl border border-gray-100 border-l-4 border-l-indigo-400 shadow-sm p-4"
                >
                  <p className="text-sm font-semibold text-gray-900 mb-2">
                    {unit}
                  </p>
                  <div className="space-y-1">
                    {[...Array(3)].map((_, j) => (
                      <div key={j} className="flex items-center gap-2">
                        <div className="w-1.5 h-1.5 rounded-full bg-indigo-300" />
                        <span className="text-xs text-gray-500">
                          Lesson {j + 1}: Topic {i * 3 + j + 1}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </motion.div>
  );
}

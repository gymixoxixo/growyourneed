import { Award, BookOpen, Loader2 } from "lucide-react";
import { motion } from "motion/react";
import { useStandards } from "../../../../hooks/teacher/useStandardsGradebook";

export default function Standards() {
  const { data: standards, isLoading } = useStandards();

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="p-3 md:p-5 xl:p-6 h-full overflow-y-auto"
    >
      <div className="max-w-5xl mx-auto space-y-5">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-indigo-500 flex items-center justify-center shadow-sm">
            <Award className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="text-lg font-black text-gray-900">
              Standards Gradebook
            </h1>
            <p className="text-xs text-gray-400">Standards-based assessment</p>
          </div>
        </div>

        {isLoading ? (
          <div className="flex justify-center py-16">
            <Loader2 className="w-8 h-8 text-indigo-400 animate-spin" />
          </div>
        ) : !standards?.length ? (
          <div className="flex flex-col items-center justify-center py-16 gap-3 text-gray-500">
            <BookOpen className="w-12 h-12 text-gray-300" />
            <p className="text-base font-medium">No standards configured yet</p>
            <p className="text-sm text-gray-400">
              Standards are set up by your administrator
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3">
            {standards.map((std) => (
              <div
                key={std.id}
                className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-semibold text-gray-900 text-sm">
                      {std.code}
                    </p>
                    <p className="text-gray-600 text-xs mt-0.5">
                      {std.description}
                    </p>
                    <span className="inline-block mt-1.5 px-2 py-0.5 text-[10px] font-medium rounded-full bg-indigo-50 text-indigo-600">
                      {std.subject} · {std.grade_level}
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </motion.div>
  );
}

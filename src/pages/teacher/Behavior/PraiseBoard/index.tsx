import { Award, Heart, Star, ThumbsUp } from "lucide-react";
import { motion } from "motion/react";
import { useTeacherBehaviorLog } from "../../../../hooks/teacher/useTeacherBehavior";

interface DisciplineRecord {
  id: string;
  student_id: string;
  student_name?: string;
  category: string;
  description: string;
  created_at: string;
}

const praiseIcons = [Star, Award, Heart, ThumbsUp];
const praiseColors = [
  "bg-yellow-50 border-yellow-200",
  "bg-indigo-50 border-indigo-200",
  "bg-pink-50 border-pink-200",
  "bg-green-50 border-green-200",
];
const praiseBadgeColors = [
  "text-yellow-600 bg-yellow-100",
  "text-indigo-600 bg-indigo-100",
  "text-pink-600 bg-pink-100",
  "text-green-600 bg-green-100",
];

export default function PraiseBoard() {
  const { data: records } = useTeacherBehaviorLog();
  const list = (records as DisciplineRecord[] | undefined) ?? [];

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="p-3 md:p-4 xl:p-6 h-full overflow-y-auto"
    >
      <div className="max-w-5xl mx-auto space-y-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-yellow-500 flex items-center justify-center shadow-sm">
            <Star className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="text-lg font-black text-gray-900">Praise Board</h1>
            <p className="text-xs text-gray-400">
              Celebrating positive behavior
            </p>
          </div>
        </div>

        {/* Hero banner */}
        <div className="bg-linear-to-r from-indigo-500 via-purple-500 to-pink-500 rounded-2xl p-6 text-white">
          <div className="flex items-center gap-3">
            <Award className="w-8 h-8" />
            <div>
              <h2 className="text-lg font-bold">
                Positive Behavior Recognition Wall
              </h2>
              <p className="text-sm text-white/80">
                {list.length} positive notes recorded
              </p>
            </div>
          </div>
        </div>

        {list.length === 0 ? (
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-8 text-center text-gray-400">
            <Star className="w-8 h-8 mx-auto mb-2 text-yellow-300" />
            <p className="text-sm">
              No positive notes yet. Add some via the "Add Note" section
              (category: Positive).
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {list.map((record, i) => {
              const Icon = praiseIcons[i % praiseIcons.length];
              const cardColor = praiseColors[i % praiseColors.length];
              const badgeColor =
                praiseBadgeColors[i % praiseBadgeColors.length];
              return (
                <div
                  key={record.id}
                  className={`rounded-2xl border-2 p-5 ${cardColor}`}
                >
                  <div className="flex items-start gap-3">
                    <div className={`p-2 rounded-xl ${badgeColor}`}>
                      <Icon className="w-5 h-5" />
                    </div>
                    <div className="flex-1">
                      <p className="font-semibold text-gray-900">
                        {record.student_name ?? record.student_id}
                      </p>
                      <p className="text-sm text-gray-600 mt-1 leading-relaxed">
                        {record.description}
                      </p>
                      <p className="text-xs text-gray-400 mt-2">
                        {record.created_at.slice(0, 10)}
                      </p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </motion.div>
  );
}

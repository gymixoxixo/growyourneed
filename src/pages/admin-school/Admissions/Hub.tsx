import {
  ArrowRight,
  Building,
  Calendar,
  CheckSquare,
  FileText,
  GraduationCap,
  Inbox,
  Target,
  UserPlus,
  Users,
} from "lucide-react";
import { motion } from "motion/react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";

interface HubCard {
  icon: React.ElementType;
  label: string;
  key: string;
  color: string;
  bgColor: string;
  borderColor: string;
  description: string;
}

const groups: Record<string, HubCard[]> = {
  pipeline: [
    {
      icon: Inbox,
      label: "Inquiries",
      key: "inquiries",
      color: "text-indigo-600",
      bgColor: "bg-indigo-50",
      borderColor: "border-indigo-100",
      description: "Track & manage incoming inquiries",
    },
    {
      icon: UserPlus,
      label: "Applicants",
      key: "applicants",
      color: "text-emerald-600",
      bgColor: "bg-emerald-50",
      borderColor: "border-emerald-100",
      description: "Review applicant profiles & status",
    },
    {
      icon: Users,
      label: "Guardians",
      key: "guardians",
      color: "text-sky-600",
      bgColor: "bg-sky-50",
      borderColor: "border-sky-100",
      description: "Parent & guardian information",
    },
    {
      icon: Target,
      label: "Stages",
      key: "stages",
      color: "text-amber-600",
      bgColor: "bg-amber-50",
      borderColor: "border-amber-100",
      description: "Admission pipeline stages",
    },
  ],
  process: [
    {
      icon: Calendar,
      label: "Interviews",
      key: "interviews",
      color: "text-violet-600",
      bgColor: "bg-violet-50",
      borderColor: "border-violet-100",
      description: "Schedule & manage interviews",
    },
    {
      icon: FileText,
      label: "Documents",
      key: "documents",
      color: "text-blue-600",
      bgColor: "bg-blue-50",
      borderColor: "border-blue-100",
      description: "Required documents & uploads",
    },
    {
      icon: CheckSquare,
      label: "Decisions",
      key: "decisions",
      color: "text-rose-600",
      bgColor: "bg-rose-50",
      borderColor: "border-rose-100",
      description: "Accept, reject, or waitlist",
    },
  ],
  enroll: [
    {
      icon: GraduationCap,
      label: "Enrollment",
      key: "enrollment",
      color: "text-emerald-600",
      bgColor: "bg-emerald-50",
      borderColor: "border-emerald-100",
      description: "Finalize student enrollment",
    },
    {
      icon: Building,
      label: "Seat Availability",
      key: "seats",
      color: "text-indigo-600",
      bgColor: "bg-indigo-50",
      borderColor: "border-indigo-100",
      description: "Class capacity & open seats",
    },
  ],
};

const groupFallbackDescs: Record<string, string> = {
  pipeline: "Manage inquiries, applicants, guardians & admission stages.",
  process: "Handle interviews, documents & admission decisions.",
  enroll: "Finalize enrollment & monitor seat availability.",
};

interface HubProps {
  group: string;
}

export default function Hub({ group }: HubProps) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const cards = groups[group] ?? groups.pipeline;
  const fallbackDesc = groupFallbackDescs[group] ?? "";

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="flex-1 flex flex-col min-h-0 p-4 md:p-6"
    >
      <p className="text-sm text-gray-500 mb-4 md:mb-6">
        {t(`admissions.${group}_desc`, fallbackDesc)}
      </p>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4">
        {cards.map((card, idx) => (
          <motion.button
            key={card.key}
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: idx * 0.06 }}
            onClick={() => navigate(`/admissions/${card.key}`)}
            className="group text-start bg-white border border-gray-100 rounded-2xl p-4 md:p-5 shadow-[0_4px_24px_rgb(0,0,0,0.03)] hover:shadow-lg transition-all duration-300 cursor-pointer flex flex-col gap-3"
          >
            <div className="flex items-center justify-between">
              <div
                className={`p-2.5 ${card.bgColor} rounded-xl border ${card.borderColor} group-hover:scale-110 transition-transform duration-300`}
              >
                <card.icon className={`w-5 h-5 ${card.color}`} />
              </div>
              <ArrowRight className="w-4 h-4 text-gray-300 group-hover:text-gray-500 group-hover:translate-x-0.5 transition-all" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-gray-900 mb-0.5">
                {t(`subnav.${card.key}`, card.label)}
              </h3>
              <p className="text-xs text-gray-400 leading-relaxed">
                {card.description}
              </p>
            </div>
          </motion.button>
        ))}
      </div>
    </motion.div>
  );
}

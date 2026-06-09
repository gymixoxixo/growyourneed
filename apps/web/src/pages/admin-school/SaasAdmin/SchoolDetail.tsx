import {
  Activity,
  ArrowLeft,
  BookOpen,
  Building2,
  Calendar,
  CheckCircle,
  CircleDollarSign,
  ClipboardList,
  Clock,
  CreditCard,
  Edit2,
  FileText,
  Loader2,
  Package,
  PauseCircle,
  PlayCircle,
  Plus,
  RefreshCw,
  Users,
  XCircle,
} from "lucide-react";
import type { ReactNode } from "react";
import { useState } from "react";
import toast from "react-hot-toast";
import { useNavigate, useSearchParams } from "react-router-dom";
import ConfirmModal from "../../../components/ConfirmModal";
import ErrorState from "../../../components/ErrorState";
import {
  type School,
  type SchoolUsage,
  useActivateSchool,
  useSaasSchool,
  useSchoolBilling,
  useSchoolUsage,
  useSuspendSchool,
} from "../../../hooks/useSaasAdmin";
import {
  BillingEventsTable,
  BillingHistoryEmpty,
  ChangePlanModal,
  ExtendTrialModal,
  fmtDate,
  fmtMoney,
  PLAN_STYLES,
  RecordEventModal,
  STATUS_STYLES,
  UsageBar,
} from "./billing-components";

type UsageStat = {
  icon: ReactNode;
  label: string;
  value: number | string;
};

const USAGE_SKELETON_KEYS = [
  "students",
  "courses",
  "enrollments",
  "invoices",
  "revenue",
  "attendance",
  "assignments",
  "documents",
] as const;

function buildUsageStats(usage: SchoolUsage): UsageStat[] {
  return [
    {
      icon: <Users className="w-4 h-4 text-indigo-500" />,
      label: "Students",
      value: usage.student_count,
    },
    {
      icon: <BookOpen className="w-4 h-4 text-blue-500" />,
      label: "Courses",
      value: usage.course_count,
    },
    {
      icon: <ClipboardList className="w-4 h-4 text-amber-500" />,
      label: "Enrollments",
      value: usage.active_enrollment_count,
    },
    {
      icon: <FileText className="w-4 h-4 text-purple-500" />,
      label: "Invoices",
      value: usage.invoice_count,
    },
    {
      icon: <CircleDollarSign className="w-4 h-4 text-emerald-500" />,
      label: "Revenue Collected",
      value: fmtMoney(usage.revenue_total),
    },
    {
      icon: <Activity className="w-4 h-4 text-rose-500" />,
      label: "Attendance Records",
      value: usage.attendance_records.toLocaleString(),
    },
    {
      icon: <Package className="w-4 h-4 text-sky-500" />,
      label: "Assignments",
      value: usage.assignment_count,
    },
    {
      icon: <FileText className="w-4 h-4 text-gray-500" />,
      label: "Documents",
      value: usage.storage_doc_count,
    },
  ];
}

function statusIcon(status: School["status"]) {
  if (status === "trial") return <Clock className="w-3.5 h-3.5" />;
  if (status === "active") return <CheckCircle className="w-3.5 h-3.5" />;
  if (status === "suspended") return <PauseCircle className="w-3.5 h-3.5" />;
  return <XCircle className="w-3.5 h-3.5" />;
}

function BackButton({ onBack }: { onBack: () => void }) {
  return (
    <button
      aria-label="Back to schools"
      className="p-2 rounded-xl hover:bg-gray-100 text-gray-400 hover:text-gray-700 transition-colors"
      onClick={onBack}
      type="button"
    >
      <ArrowLeft className="w-5 h-5" />
    </button>
  );
}

function SchoolDetailHeader({
  onBack,
  onRefresh,
  school,
}: {
  onBack: () => void;
  onRefresh: () => void;
  school: School;
}) {
  const planStyle = PLAN_STYLES[school.plan];
  const statusStyle = STATUS_STYLES[school.status];

  return (
    <div className="flex items-center gap-4">
      <BackButton onBack={onBack} />
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-3 flex-wrap">
          <h1 className="text-xl font-bold text-gray-900 flex items-center gap-2">
            <Building2 className="w-5 h-5 text-indigo-600" />
            {school.name}
          </h1>
          <span
            className={`text-xs font-bold uppercase tracking-wider px-2.5 py-1 rounded-full border ${planStyle.bg} ${planStyle.text} ${planStyle.border}`}
          >
            {school.plan}
          </span>
          <span
            className={`text-xs font-semibold px-2.5 py-1 rounded-full flex items-center gap-1 ${statusStyle.bg} ${statusStyle.text}`}
          >
            {statusIcon(school.status)}
            {school.status}
          </span>
        </div>
        <p className="text-sm text-gray-500 mt-0.5">
          {school.admin_email} - {school.timezone} - Created {fmtDate(school.created_at)}
        </p>
      </div>
      <button
        aria-label="Refresh school details"
        className="p-2 text-gray-400 hover:text-gray-700"
        onClick={onRefresh}
        type="button"
      >
        <RefreshCw className="w-4 h-4" />
      </button>
    </div>
  );
}

function DetailActionButton({
  children,
  className,
  onClick,
}: {
  children: ReactNode;
  className: string;
  onClick: () => void;
}) {
  return (
    <button
      className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition-colors ${className}`}
      onClick={onClick}
      type="button"
    >
      {children}
    </button>
  );
}

function SchoolDetailActions({
  onActivate,
  onChangePlan,
  onExtendTrial,
  onSuspend,
  status,
}: {
  onActivate: () => void;
  onChangePlan: () => void;
  onExtendTrial: () => void;
  onSuspend: () => void;
  status: School["status"];
}) {
  return (
    <div className="flex flex-wrap gap-2">
      <DetailActionButton
        className="bg-indigo-600 text-white hover:bg-indigo-700"
        onClick={onChangePlan}
      >
        <Edit2 className="w-4 h-4" />
        Change Plan
      </DetailActionButton>
      <DetailActionButton
        className="bg-amber-50 text-amber-700 border border-amber-200 hover:bg-amber-100"
        onClick={onExtendTrial}
      >
        <Calendar className="w-4 h-4" />
        Extend Trial
      </DetailActionButton>
      {status !== "suspended" ? (
        <DetailActionButton
          className="bg-red-50 text-red-700 border border-red-200 hover:bg-red-100"
          onClick={onSuspend}
        >
          <PauseCircle className="w-4 h-4" />
          Suspend
        </DetailActionButton>
      ) : (
        <DetailActionButton
          className="bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100"
          onClick={onActivate}
        >
          <PlayCircle className="w-4 h-4" />
          Reactivate
        </DetailActionButton>
      )}
    </div>
  );
}

function TrialWarning({ school }: { school: School }) {
  if (school.status !== "trial" || !school.trial_ends_at) return null;

  const daysRemaining = Math.ceil(
    (new Date(school.trial_ends_at).getTime() - Date.now()) / 86400000,
  );
  return (
    <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4">
      <p className="text-sm text-amber-800 font-medium">
        <Clock className="w-4 h-4 inline mb-0.5 mr-1" />
        Trial ends on <strong>{fmtDate(school.trial_ends_at)}</strong> - {daysRemaining} days
        remaining
      </p>
    </div>
  );
}

function UsageSkeletonGrid() {
  return (
    <>
      {USAGE_SKELETON_KEYS.map((key) => (
        <div
          className="bg-white rounded-2xl border border-gray-100 p-4 animate-pulse h-20"
          key={key}
        />
      ))}
    </>
  );
}

function UsageStatsGrid({
  usage,
  usageLoading,
}: {
  usage: SchoolUsage | undefined;
  usageLoading: boolean;
}) {
  const stats = usage ? buildUsageStats(usage) : [];

  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
      {usageLoading ? (
        <UsageSkeletonGrid />
      ) : (
        stats.map((stat) => (
          <div
            className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4"
            key={stat.label}
          >
            <div className="flex items-center gap-2 mb-1">
              {stat.icon}
              <span className="text-xs text-gray-500 font-medium">{stat.label}</span>
            </div>
            <p className="text-lg font-bold text-gray-900">
              {typeof stat.value === "number" ? stat.value.toLocaleString() : stat.value}
            </p>
          </div>
        ))
      )}
    </div>
  );
}

function CapacityPanel({ usage }: { usage: SchoolUsage | undefined }) {
  if (!usage) return null;

  return (
    <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 space-y-4">
      <h3 className="text-sm font-bold text-gray-900">Capacity Utilization</h3>
      <UsageBar label="Students" max={usage.max_students} value={usage.student_count} />
      <UsageBar label="Teachers / Staff" max={usage.max_teachers} value={usage.teacher_count} />
    </div>
  );
}

function BillingHistory({ schoolId }: { schoolId: string }) {
  const [page, setPage] = useState(1);
  const [showRecordModal, setShowRecordModal] = useState(false);
  const { data, isLoading } = useSchoolBilling(schoolId, page);

  return (
    <div className="bg-white rounded-2xl border border-gray-100 shadow-sm">
      <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
        <h3 className="text-sm font-bold text-gray-900 flex items-center gap-2">
          <CreditCard className="w-4 h-4 text-indigo-500" />
          Billing History
        </h3>
        <button
          className="flex items-center gap-1.5 px-3 py-1.5 bg-indigo-50 text-indigo-700 rounded-lg text-xs font-semibold hover:bg-indigo-100 transition-colors"
          onClick={() => setShowRecordModal(true)}
          type="button"
        >
          <Plus className="w-3.5 h-3.5" />
          Record Event
        </button>
      </div>
      {isLoading ? (
        <div className="flex justify-center py-10">
          <Loader2 className="w-6 h-6 text-indigo-500 animate-spin" />
        </div>
      ) : !data || data.data.length === 0 ? (
        <BillingHistoryEmpty />
      ) : (
        <BillingEventsTable data={data} onPageChange={setPage} page={page} />
      )}
      {showRecordModal && (
        <RecordEventModal onClose={() => setShowRecordModal(false)} schoolId={schoolId} />
      )}
    </div>
  );
}

function SchoolDetailContent({
  onBack,
  onRefresh,
  school,
  schoolId,
  usage,
  usageLoading,
}: {
  onBack: () => void;
  onRefresh: () => void;
  school: School;
  schoolId: string;
  usage: SchoolUsage | undefined;
  usageLoading: boolean;
}) {
  const suspendMutation = useSuspendSchool();
  const activateMutation = useActivateSchool();
  const [showChangePlan, setShowChangePlan] = useState(false);
  const [showExtendTrial, setShowExtendTrial] = useState(false);
  const [confirmSuspend, setConfirmSuspend] = useState(false);
  const [confirmActivate, setConfirmActivate] = useState(false);

  return (
    <div className="space-y-6">
      <SchoolDetailHeader onBack={onBack} onRefresh={onRefresh} school={school} />
      <SchoolDetailActions
        onActivate={() => setConfirmActivate(true)}
        onChangePlan={() => setShowChangePlan(true)}
        onExtendTrial={() => setShowExtendTrial(true)}
        onSuspend={() => setConfirmSuspend(true)}
        status={school.status}
      />
      <TrialWarning school={school} />
      <UsageStatsGrid usage={usage} usageLoading={usageLoading} />
      <CapacityPanel usage={usage} />
      <BillingHistory schoolId={schoolId} />
      {showChangePlan && (
        <ChangePlanModal onClose={() => setShowChangePlan(false)} school={school} />
      )}
      {showExtendTrial && (
        <ExtendTrialModal onClose={() => setShowExtendTrial(false)} school={school} />
      )}
      <ConfirmModal
        confirmLabel="Suspend"
        isOpen={confirmSuspend}
        loading={suspendMutation.isPending}
        message={`Suspend "${school.name}"? Users will lose access immediately.`}
        onCancel={() => setConfirmSuspend(false)}
        onConfirm={async () => {
          await suspendMutation.mutateAsync(school.id);
          toast.success("School suspended");
          setConfirmSuspend(false);
        }}
        title="Suspend School"
        variant="danger"
      />
      <ConfirmModal
        confirmLabel="Reactivate"
        isOpen={confirmActivate}
        loading={activateMutation.isPending}
        message={`Reactivate "${school.name}"? This will restore user access.`}
        onCancel={() => setConfirmActivate(false)}
        onConfirm={async () => {
          await activateMutation.mutateAsync(school.id);
          toast.success("School reactivated");
          setConfirmActivate(false);
        }}
        title="Reactivate School"
        variant="info"
      />
    </div>
  );
}

export default function SchoolDetail() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const schoolId = searchParams.get("id") ?? "";
  const { data: school, isError, isLoading: schoolLoading, refetch } = useSaasSchool(schoolId);
  const { data: usage, isLoading: usageLoading } = useSchoolUsage(schoolId);

  if (schoolLoading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-8 h-8 text-indigo-600 animate-spin" />
      </div>
    );
  }

  if (isError || !school) return <ErrorState />;

  return (
    <SchoolDetailContent
      onBack={() => navigate("/saas/schools")}
      onRefresh={() => {
        refetch();
      }}
      school={school}
      schoolId={schoolId}
      usage={usage}
      usageLoading={usageLoading}
    />
  );
}

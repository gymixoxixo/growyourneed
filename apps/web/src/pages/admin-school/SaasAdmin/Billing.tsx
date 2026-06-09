import {
  Activity,
  AlertCircle,
  BarChart3,
  Calendar,
  CreditCard,
  Loader2,
  PauseCircle,
  PlayCircle,
  Plus,
  RefreshCw,
  Users,
  Wallet,
} from "lucide-react";
import type { ReactNode } from "react";
import { useState } from "react";
import toast from "react-hot-toast";
import { useNavigate } from "react-router-dom";
import ConfirmModal from "../../../components/ConfirmModal";
import ErrorState from "../../../components/ErrorState";
import {
  type School,
  type SchoolUsage,
  useActivateSchool,
  useSaasSchool,
  useSaasSchools,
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

type BillingMetric = {
  icon: ReactNode;
  label: string;
  value: string;
};

type SchoolSelectorProps = {
  isError: boolean;
  isLoading: boolean;
  onRetry: () => void;
  onSelectedIdChange: (value: string) => void;
  schools: School[] | undefined;
  selectedId: string;
};

type BillingActionBarProps = {
  onActivate: () => void;
  onChangePlan: () => void;
  onExtendTrial: () => void;
  onRecordEvent: () => void;
  onSuspend: () => void;
  status: School["status"];
};

function buildUsageMetrics(usage: SchoolUsage): BillingMetric[] {
  return [
    {
      label: "Revenue",
      value: fmtMoney(usage.revenue_total),
      icon: <Wallet className="w-4 h-4 text-emerald-500" />,
    },
    {
      label: "Students",
      value: usage.student_count.toLocaleString(),
      icon: <Users className="w-4 h-4 text-indigo-500" />,
    },
    {
      label: "Invoices",
      value: usage.invoice_count.toLocaleString(),
      icon: <CreditCard className="w-4 h-4 text-purple-500" />,
    },
    {
      label: "Attendance",
      value: usage.attendance_records.toLocaleString(),
      icon: <Activity className="w-4 h-4 text-rose-500" />,
    },
  ];
}

function PageHeader() {
  return (
    <div className="flex items-center justify-between">
      <div>
        <h1 className="text-xl font-bold text-gray-900 flex items-center gap-2">
          <CreditCard className="w-5 h-5 text-indigo-600" />
          Billing & Subscriptions
        </h1>
        <p className="text-sm text-gray-500 mt-0.5">
          Manage plans, trials, and payment records for each school
        </p>
      </div>
    </div>
  );
}

function SchoolSelector({
  isError,
  isLoading,
  onRetry,
  onSelectedIdChange,
  schools,
  selectedId,
}: SchoolSelectorProps) {
  const selectedSchool = schools?.find((school) => school.id === selectedId);

  return (
    <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
      <label
        className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2"
        htmlFor="saas-billing-school"
      >
        Select School
      </label>
      {isLoading ? (
        <div className="h-10 bg-gray-100 rounded-xl animate-pulse" />
      ) : isError ? (
        <div className="flex items-center gap-2 text-sm text-red-600">
          <AlertCircle className="w-4 h-4" />
          Failed to load schools.
          <button className="underline" onClick={onRetry} type="button">
            Retry
          </button>
        </div>
      ) : !schools || schools.length === 0 ? (
        <p className="text-sm text-gray-400">No schools registered yet.</p>
      ) : (
        <div className="flex items-center gap-3 flex-wrap">
          <select
            className="flex-1 min-w-[260px] border border-gray-200 rounded-xl px-4 py-2.5 text-sm focus:ring-2 focus:ring-indigo-400 focus:outline-none bg-white"
            id="saas-billing-school"
            onChange={(event) => onSelectedIdChange(event.target.value)}
            value={selectedId}
          >
            <option value="">- choose a school -</option>
            {schools.map((school) => (
              <option key={school.id} value={school.id}>
                {school.name} ({school.plan} - {school.status})
              </option>
            ))}
          </select>
          {selectedSchool && <SelectedSchoolBadges school={selectedSchool} />}
        </div>
      )}
    </div>
  );
}

function SelectedSchoolBadges({ school }: { school: School }) {
  const planStyle = PLAN_STYLES[school.plan];
  const statusStyle = STATUS_STYLES[school.status];

  return (
    <span className="flex items-center gap-2">
      <span
        className={`text-xs font-bold px-2.5 py-1 rounded-full border ${planStyle.bg} ${planStyle.text} ${planStyle.border}`}
      >
        {school.plan}
      </span>
      <span
        className={`text-xs font-semibold px-2.5 py-1 rounded-full ${statusStyle.bg} ${statusStyle.text}`}
      >
        {school.status}
      </span>
    </span>
  );
}

function SchoolBillingHeader({
  onFullDetails,
  onRefresh,
  school,
  usage,
  usageLoading,
}: {
  onFullDetails: () => void;
  onRefresh: () => void;
  school: School;
  usage: SchoolUsage | undefined;
  usageLoading: boolean;
}) {
  const planStyle = PLAN_STYLES[school.plan];
  const statusStyle = STATUS_STYLES[school.status];

  return (
    <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-3 flex-wrap">
            <h2 className="text-lg font-bold text-gray-900">{school.name}</h2>
            <span
              className={`text-xs font-bold uppercase tracking-wider px-2.5 py-1 rounded-full border ${planStyle.bg} ${planStyle.text} ${planStyle.border}`}
            >
              {school.plan}
            </span>
            <span
              className={`text-xs font-semibold px-2.5 py-1 rounded-full ${statusStyle.bg} ${statusStyle.text}`}
            >
              {school.status}
            </span>
          </div>
          <p className="text-sm text-gray-500">
            {school.admin_email} - {school.timezone}
            {school.trial_ends_at && (
              <span className="ml-2 text-amber-600 font-medium">
                - Trial ends {fmtDate(school.trial_ends_at)}
              </span>
            )}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            className="flex items-center gap-1.5 px-3 py-1.5 bg-gray-50 border border-gray-200 text-gray-600 rounded-lg text-xs font-semibold hover:bg-gray-100 transition-colors"
            onClick={onFullDetails}
            type="button"
          >
            <BarChart3 className="w-3.5 h-3.5" />
            Full Details
          </button>
          <button
            aria-label="Refresh school billing"
            className="p-1.5 text-gray-400 hover:text-gray-700"
            onClick={onRefresh}
            type="button"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>
      </div>
      <CapacityGauges usage={usage} usageLoading={usageLoading} />
    </div>
  );
}

function CapacityGauges({
  usage,
  usageLoading,
}: {
  usage: SchoolUsage | undefined;
  usageLoading: boolean;
}) {
  if (usageLoading) {
    return (
      <div className="mt-4 space-y-3 animate-pulse">
        <div className="h-5 bg-gray-100 rounded" />
        <div className="h-5 bg-gray-100 rounded" />
      </div>
    );
  }

  if (!usage) return null;

  return (
    <div className="mt-4 space-y-3">
      <UsageBar label="Students" max={usage.max_students} value={usage.student_count} />
      <UsageBar label="Teachers / Staff" max={usage.max_teachers} value={usage.teacher_count} />
    </div>
  );
}

function BillingActionBar({
  onActivate,
  onChangePlan,
  onExtendTrial,
  onRecordEvent,
  onSuspend,
  status,
}: BillingActionBarProps) {
  return (
    <div className="flex flex-wrap gap-2">
      <ActionButton className="bg-indigo-600 text-white hover:bg-indigo-700" onClick={onChangePlan}>
        <CreditCard className="w-4 h-4" />
        Change Plan
      </ActionButton>
      <ActionButton
        className="bg-amber-50 text-amber-700 border border-amber-200 hover:bg-amber-100"
        onClick={onExtendTrial}
      >
        <Calendar className="w-4 h-4" />
        Extend Trial
      </ActionButton>
      <ActionButton
        className="bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100"
        onClick={onRecordEvent}
      >
        <Plus className="w-4 h-4" />
        Record Payment / Note
      </ActionButton>
      {status !== "suspended" ? (
        <ActionButton
          className="bg-red-50 text-red-700 border border-red-200 hover:bg-red-100"
          onClick={onSuspend}
        >
          <PauseCircle className="w-4 h-4" />
          Suspend
        </ActionButton>
      ) : (
        <ActionButton
          className="bg-blue-50 text-blue-700 border border-blue-200 hover:bg-blue-100"
          onClick={onActivate}
        >
          <PlayCircle className="w-4 h-4" />
          Reactivate
        </ActionButton>
      )}
    </div>
  );
}

function ActionButton({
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

function BillingMetricTiles({ usage }: { usage: SchoolUsage }) {
  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
      {buildUsageMetrics(usage).map((metric) => (
        <div
          className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4"
          key={metric.label}
        >
          <div className="flex items-center gap-2 mb-1">
            {metric.icon}
            <span className="text-xs text-gray-500 font-medium">{metric.label}</span>
          </div>
          <p className="text-lg font-bold text-gray-900">{metric.value}</p>
        </div>
      ))}
    </div>
  );
}

function BillingHistoryCard({
  data,
  isLoading,
  onPageChange,
  page,
}: {
  data: ReturnType<typeof useSchoolBilling>["data"];
  isLoading: boolean;
  onPageChange: (page: number) => void;
  page: number;
}) {
  return (
    <div className="bg-white rounded-2xl border border-gray-100 shadow-sm">
      <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
        <h3 className="text-sm font-bold text-gray-900 flex items-center gap-2">
          <CreditCard className="w-4 h-4 text-indigo-500" />
          Billing History
        </h3>
      </div>
      {isLoading ? (
        <div className="flex justify-center py-10">
          <Loader2 className="w-6 h-6 text-indigo-500 animate-spin" />
        </div>
      ) : !data || data.data.length === 0 ? (
        <BillingHistoryEmpty />
      ) : (
        <BillingEventsTable data={data} onPageChange={onPageChange} page={page} />
      )}
    </div>
  );
}

function BillingPanelModals({
  school,
  showChangePlan,
  showExtendTrial,
  showRecordEvent,
  onCloseChangePlan,
  onCloseExtendTrial,
  onCloseRecordEvent,
}: {
  onCloseChangePlan: () => void;
  onCloseExtendTrial: () => void;
  onCloseRecordEvent: () => void;
  school: School;
  showChangePlan: boolean;
  showExtendTrial: boolean;
  showRecordEvent: boolean;
}) {
  return (
    <>
      {showChangePlan && <ChangePlanModal onClose={onCloseChangePlan} school={school} />}
      {showExtendTrial && <ExtendTrialModal onClose={onCloseExtendTrial} school={school} />}
      {showRecordEvent && <RecordEventModal onClose={onCloseRecordEvent} schoolId={school.id} />}
    </>
  );
}

function SchoolBillingConfirmations({
  confirmActivate,
  confirmSuspend,
  onCloseActivate,
  onCloseSuspend,
  school,
}: {
  confirmActivate: boolean;
  confirmSuspend: boolean;
  onCloseActivate: () => void;
  onCloseSuspend: () => void;
  school: School;
}) {
  const suspendMutation = useSuspendSchool();
  const activateMutation = useActivateSchool();

  return (
    <>
      <ConfirmModal
        confirmLabel="Suspend"
        isOpen={confirmSuspend}
        loading={suspendMutation.isPending}
        message={`Suspend "${school.name}"? Users will lose access immediately.`}
        onCancel={onCloseSuspend}
        onConfirm={async () => {
          await suspendMutation.mutateAsync(school.id);
          toast.success("School suspended");
          onCloseSuspend();
        }}
        title="Suspend School"
        variant="danger"
      />
      <ConfirmModal
        confirmLabel="Reactivate"
        isOpen={confirmActivate}
        loading={activateMutation.isPending}
        message={`Reactivate "${school.name}"? This will restore user access.`}
        onCancel={onCloseActivate}
        onConfirm={async () => {
          await activateMutation.mutateAsync(school.id);
          toast.success("School reactivated");
          onCloseActivate();
        }}
        title="Reactivate School"
        variant="info"
      />
    </>
  );
}

function SchoolBillingPanelBody({
  billing,
  billingLoading,
  billingPage,
  onBillingPageChange,
  onRefresh,
  school,
  usage,
  usageLoading,
}: {
  billing: ReturnType<typeof useSchoolBilling>["data"];
  billingLoading: boolean;
  billingPage: number;
  onBillingPageChange: (page: number) => void;
  onRefresh: () => void;
  school: School;
  usage: SchoolUsage | undefined;
  usageLoading: boolean;
}) {
  const navigate = useNavigate();
  const [showChangePlan, setShowChangePlan] = useState(false);
  const [showExtendTrial, setShowExtendTrial] = useState(false);
  const [showRecordEvent, setShowRecordEvent] = useState(false);
  const [confirmSuspend, setConfirmSuspend] = useState(false);
  const [confirmActivate, setConfirmActivate] = useState(false);

  return (
    <div className="space-y-6">
      <SchoolBillingHeader
        onFullDetails={() => navigate(`/saas/school-detail?id=${school.id}`)}
        onRefresh={onRefresh}
        school={school}
        usage={usage}
        usageLoading={usageLoading}
      />
      <BillingActionBar
        onActivate={() => setConfirmActivate(true)}
        onChangePlan={() => setShowChangePlan(true)}
        onExtendTrial={() => setShowExtendTrial(true)}
        onRecordEvent={() => setShowRecordEvent(true)}
        onSuspend={() => setConfirmSuspend(true)}
        status={school.status}
      />
      {usage && <BillingMetricTiles usage={usage} />}
      <BillingHistoryCard
        data={billing}
        isLoading={billingLoading}
        onPageChange={onBillingPageChange}
        page={billingPage}
      />
      <BillingPanelModals
        onCloseChangePlan={() => setShowChangePlan(false)}
        onCloseExtendTrial={() => setShowExtendTrial(false)}
        onCloseRecordEvent={() => setShowRecordEvent(false)}
        school={school}
        showChangePlan={showChangePlan}
        showExtendTrial={showExtendTrial}
        showRecordEvent={showRecordEvent}
      />
      <SchoolBillingConfirmations
        confirmActivate={confirmActivate}
        confirmSuspend={confirmSuspend}
        onCloseActivate={() => setConfirmActivate(false)}
        onCloseSuspend={() => setConfirmSuspend(false)}
        school={school}
      />
    </div>
  );
}

function SchoolBillingPanel({ schoolId }: { schoolId: string }) {
  const {
    data: school,
    isError: schoolError,
    isLoading: schoolLoading,
    refetch,
  } = useSaasSchool(schoolId);
  const { data: usage, isLoading: usageLoading } = useSchoolUsage(schoolId);
  const [billingPage, setBillingPage] = useState(1);
  const { data: billing, isLoading: billingLoading } = useSchoolBilling(schoolId, billingPage);

  if (schoolLoading) {
    return (
      <div className="flex justify-center py-20">
        <Loader2 className="w-8 h-8 text-indigo-600 animate-spin" />
      </div>
    );
  }

  if (schoolError || !school) return <ErrorState />;

  return (
    <SchoolBillingPanelBody
      billing={billing}
      billingLoading={billingLoading}
      billingPage={billingPage}
      onBillingPageChange={setBillingPage}
      onRefresh={() => {
        refetch();
      }}
      school={school}
      usage={usage}
      usageLoading={usageLoading}
    />
  );
}

function EmptyBillingSelection() {
  return (
    <div className="bg-white rounded-2xl border border-gray-100 shadow-sm flex flex-col items-center justify-center py-20 text-gray-400">
      <CreditCard className="w-10 h-10 mb-3 opacity-30" />
      <p className="text-sm font-medium">Select a school above to manage billing</p>
    </div>
  );
}

export default function Billing() {
  const { data: schools, isError, isLoading, refetch } = useSaasSchools();
  const [selectedId, setSelectedId] = useState("");

  return (
    <div className="p-4 md:p-6 space-y-6">
      <PageHeader />
      <SchoolSelector
        isError={isError}
        isLoading={isLoading}
        onRetry={() => {
          refetch();
        }}
        onSelectedIdChange={setSelectedId}
        schools={schools}
        selectedId={selectedId}
      />
      {selectedId ? (
        <SchoolBillingPanel key={selectedId} schoolId={selectedId} />
      ) : (
        <EmptyBillingSelection />
      )}
    </div>
  );
}

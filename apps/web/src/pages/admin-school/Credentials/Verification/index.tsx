import { CheckCircle, FileCheck, Loader2, type LucideIcon, Search, Shield } from "lucide-react";
import { motion } from "motion/react";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { SummaryChipStrip } from "../../../../components/SummaryChipStrip";
import { type Certificate, useCertificates } from "../../../../hooks/admin-school/useCertificates";
import {
  useVerifiedCertificates,
  useVerifyCertificate,
} from "../../../../hooks/admin-school/useVerification";

type VerificationTab = "verify" | "requests" | "logs";

interface VerificationStats {
  totalCerts: number;
  verified: number;
  active: number;
}

const TAB_OPTIONS: ReadonlyArray<{
  key: VerificationTab;
  icon: LucideIcon;
  label: string;
}> = [
  { key: "verify", icon: Search, label: "Verify" },
  { key: "requests", icon: Shield, label: "Active" },
  { key: "logs", icon: CheckCircle, label: "Logs" },
];

function isActiveCertificate(c: Certificate) {
  return c.status === "active";
}

function buildSummaryItems(stats: VerificationStats) {
  return [
    {
      key: "total",
      label: "Total Certificates",
      value: stats.totalCerts,
      icon: Shield,
      iconClassName: "text-indigo-600",
      iconContainerClassName: "bg-indigo-50",
      surfaceClassName: "ring-indigo-100",
    },
    {
      key: "verified",
      label: "Verified",
      value: stats.verified,
      icon: FileCheck,
      iconClassName: "text-emerald-600",
      iconContainerClassName: "bg-emerald-50",
      surfaceClassName: "ring-emerald-100",
    },
    {
      key: "pending",
      label: "Active",
      value: stats.active,
      icon: CheckCircle,
      iconClassName: "text-violet-600",
      iconContainerClassName: "bg-violet-50",
      surfaceClassName: "ring-violet-100",
    },
  ];
}

function useVerificationModel() {
  const { t } = useTranslation();
  const [certId, setCertId] = useState("");
  const [searchId, setSearchId] = useState("");
  const [activeTab, setActiveTab] = useState<VerificationTab>("verify");
  const { data: certificates = [] } = useCertificates();
  const { data: verifiedCerts = [] } = useVerifiedCertificates();
  const verifyQuery = useVerifyCertificate(searchId);
  const activeCertificates = useMemo(
    () => certificates.filter(isActiveCertificate),
    [certificates],
  );
  const summaryItems = useMemo(
    () =>
      buildSummaryItems({
        totalCerts: certificates.length,
        verified: verifiedCerts.length,
        active: activeCertificates.length,
      }),
    [activeCertificates.length, certificates.length, verifiedCerts.length],
  );
  const handleVerify = () => {
    const trimmedId = certId.trim();
    if (trimmedId) setSearchId(trimmedId);
  };

  return {
    activeCertificates,
    activeTab,
    certId,
    handleVerify,
    searchId,
    setActiveTab,
    setCertId,
    summaryItems,
    t,
    verifiedCerts,
    verifyQuery,
  };
}

type VerificationModel = ReturnType<typeof useVerificationModel>;

export default function Verification() {
  const model = useVerificationModel();
  return <VerificationLayout model={model} />;
}

function VerificationLayout({ model }: { model: VerificationModel }) {
  return (
    <motion.div
      animate={{ opacity: 1, y: 0 }}
      className="flex min-h-0 flex-1 flex-col gap-4 px-1 sm:px-2 md:gap-6 md:px-4"
      initial={{ opacity: 0, y: 24 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
    >
      <SummaryChipStrip items={model.summaryItems} />
      <VerificationTabs model={model} />
      <VerificationContent model={model} />
    </motion.div>
  );
}

function VerificationTabs({ model }: { model: VerificationModel }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      {TAB_OPTIONS.map((tab) => (
        <button
          type="button"
          className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 font-medium text-sm transition-all ${
            model.activeTab === tab.key
              ? "bg-indigo-600 text-white shadow-indigo-500/25 shadow-md"
              : "border border-gray-200 bg-white text-gray-600 hover:bg-gray-100"
          }`}
          key={tab.key}
          onClick={() => model.setActiveTab(tab.key)}
        >
          <tab.icon className="h-4 w-4" />
          {tab.label}
        </button>
      ))}
    </div>
  );
}

function VerificationContent({ model }: { model: VerificationModel }) {
  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-y-auto rounded-2xl border border-gray-100 bg-white p-6 shadow-sm md:p-8">
      <h1 className="mb-2 font-black text-2xl text-gray-900 md:text-3xl">
        {model.t("credentials.verification_portal")}
      </h1>
      <p className="mb-8 text-gray-500 text-sm md:text-base">
        {model.t("credentials.instant_verification")}
      </p>
      {model.activeTab === "verify" && <VerifyPanel model={model} />}
      {model.activeTab === "requests" && <ActiveCertificatesPanel model={model} />}
      {model.activeTab === "logs" && <VerificationLogsPanel model={model} />}
    </div>
  );
}

function VerifyPanel({ model }: { model: VerificationModel }) {
  return (
    <div className="max-w-xl">
      <div className="mb-8 flex gap-4">
        <label className="sr-only" htmlFor="certificate-verification-id">
          {model.t("credentials.enter_cert_id")}
        </label>
        <input
          className="flex-1 rounded-xl border border-gray-200 bg-gray-50 px-4 py-3 outline-none focus:ring-2 focus:ring-indigo-500"
          id="certificate-verification-id"
          onChange={(event) => model.setCertId(event.target.value)}
          placeholder={model.t("credentials.enter_cert_id")}
          type="text"
          value={model.certId}
        />
        <button
          type="button"
          className="flex items-center gap-2 rounded-xl bg-indigo-600 px-6 py-3 font-bold text-white transition-all hover:bg-indigo-700 disabled:opacity-50"
          disabled={!model.certId || model.verifyQuery.isLoading}
          onClick={model.handleVerify}
        >
          {model.verifyQuery.isLoading ? (
            <Loader2 className="h-5 w-5 animate-spin" />
          ) : (
            <Shield className="h-5 w-5" />
          )}
          {model.t("subnav.verification")}
        </button>
      </div>
      <VerificationError model={model} />
      {model.verifyQuery.data && <VerificationResult model={model} />}
    </div>
  );
}

function VerificationError({ model }: { model: VerificationModel }) {
  if (!(model.searchId && model.verifyQuery.isError)) return null;

  return (
    <div className="rounded-3xl border border-red-100 bg-red-50 p-6 text-center">
      <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-red-100 text-red-600">
        <Shield className="h-8 w-8" />
      </div>
      <h3 className="mb-1 font-bold text-lg text-red-900">{model.t("credentials.invalid_cert")}</h3>
      <p className="text-red-700 text-sm">{model.t("credentials.no_record_found")}</p>
    </div>
  );
}

function VerificationResult({ model }: { model: VerificationModel }) {
  const result = model.verifyQuery.data;
  if (!result) return null;

  return (
    <div
      className={`rounded-3xl border p-6 ${
        result.verified ? "border-emerald-100 bg-emerald-50" : "border-amber-100 bg-amber-50"
      }`}
    >
      <ResultHeader model={model} />
      <ResultDetails model={model} />
    </div>
  );
}

function ResultHeader({ model }: { model: VerificationModel }) {
  const result = model.verifyQuery.data;
  if (!result) return null;

  return (
    <div className="mb-6 flex items-center gap-4">
      <div
        className={`flex h-16 w-16 items-center justify-center rounded-full ${
          result.verified ? "bg-emerald-100 text-emerald-600" : "bg-amber-100 text-amber-600"
        }`}
      >
        <CheckCircle className="h-8 w-8" />
      </div>
      <div>
        <h3
          className={`font-bold text-xl uppercase ${
            result.verified ? "text-emerald-900" : "text-amber-900"
          }`}
        >
          {result.type} {result.verified ? model.t("credentials.verified") : "Expired / Revoked"}
        </h3>
        <p
          className={`font-medium text-sm ${
            result.verified ? "text-emerald-700" : "text-amber-700"
          }`}
        >
          {result.verification_status}
        </p>
      </div>
    </div>
  );
}

function ResultDetails({ model }: { model: VerificationModel }) {
  const result = model.verifyQuery.data;
  if (!result) return null;

  return (
    <div className="space-y-3 border-emerald-100 border-t pt-6">
      <DetailRow
        label={model.t("credentials.student_id")}
        value={result.student_name || result.certificate_id}
      />
      <DetailRow
        label={model.t("credentials.issue_date")}
        value={new Date(result.issue_date).toLocaleDateString()}
      />
      {result.expiry_date && (
        <DetailRow label="Expiry" value={new Date(result.expiry_date).toLocaleDateString()} />
      )}
      <DetailRow
        label="Digital Signature"
        value={result.certificate_id}
        valueClassName="font-mono text-xs"
      />
    </div>
  );
}

function DetailRow({
  label,
  value,
  valueClassName = "font-bold text-sm",
}: {
  label: string;
  value: string;
  valueClassName?: string;
}) {
  return (
    <div className="flex justify-between text-sm">
      <span className="text-gray-600">{label}</span>
      <span className={`${valueClassName} text-gray-900`}>{value}</span>
    </div>
  );
}

function ActiveCertificatesPanel({ model }: { model: VerificationModel }) {
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <h2 className="mb-6 font-bold text-gray-900 text-xl">Active Certificates</h2>
      {model.activeCertificates.length > 0 ? (
        <div className="space-y-3 overflow-y-auto pb-4">
          {model.activeCertificates.map((cert) => (
            <ActiveCertificateCard cert={cert} key={cert.id} />
          ))}
        </div>
      ) : (
        <div className="rounded-2xl border border-dashed py-12 text-center text-gray-400 italic">
          No active certificates at this time.
        </div>
      )}
    </div>
  );
}

function ActiveCertificateCard({ cert }: { cert: Certificate }) {
  return (
    <div className="flex items-center justify-between rounded-2xl border border-gray-100 p-4 transition-colors hover:border-indigo-200">
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500 text-white shadow-sm">
          <Shield className="h-5 w-5" />
        </div>
        <div>
          <h4 className="font-bold text-gray-900">{cert.type} Certificate</h4>
          <p className="text-gray-500 text-xs">
            Student: {cert.student_name || cert.student_id.slice(0, 8)} &bull;{" "}
            {new Date(cert.issue_date).toLocaleDateString()}
          </p>
        </div>
      </div>
      <span className="rounded-full border border-emerald-100 bg-emerald-50 px-2.5 py-1 font-medium text-emerald-700 text-xs">
        {cert.status}
      </span>
    </div>
  );
}

function VerificationLogsPanel({ model }: { model: VerificationModel }) {
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <h2 className="mb-6 font-bold text-gray-900 text-xl">Verification Logs</h2>
      {model.verifiedCerts.length > 0 ? (
        <div className="min-h-0 flex-1 overflow-auto rounded-2xl border border-gray-100">
          <table className="w-full border-collapse text-start">
            <LogTableHead />
            <tbody className="divide-y divide-gray-100">
              {model.verifiedCerts.map((cert) => (
                <LogTableRow cert={cert} key={cert.id} />
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="rounded-2xl border border-dashed py-12 text-center text-gray-400 italic">
          No verification logs recorded.
        </div>
      )}
    </div>
  );
}

function LogTableHead() {
  const columns = ["Certificate ID", "Type", "Student", "Issue Date", "Verified"];
  return (
    <thead className="sticky top-0 z-10 bg-gray-50/50 backdrop-blur-sm">
      <tr>
        {columns.map((column) => (
          <th
            className="border-gray-100 border-b px-6 py-4 text-gray-500 text-xs uppercase tracking-wider"
            key={column}
          >
            {column}
          </th>
        ))}
      </tr>
    </thead>
  );
}

function LogTableRow({
  cert,
}: {
  cert: ReturnType<typeof useVerificationModel>["verifiedCerts"][number];
}) {
  return (
    <tr className="transition-colors hover:bg-gray-50/50">
      <td className="px-6 py-4 font-mono text-gray-700 text-sm">{cert.id.slice(0, 12)}</td>
      <td className="px-6 py-4 text-gray-900 text-sm">{cert.type}</td>
      <td className="px-6 py-4 text-gray-700 text-sm">
        {cert.student_name || cert.student_id.slice(0, 8)}
      </td>
      <td className="px-6 py-4 text-gray-500 text-sm">
        {new Date(cert.issue_date).toLocaleDateString()}
      </td>
      <td className="px-6 py-4">
        <span
          className={`rounded-full border px-2.5 py-1 font-medium text-xs ${
            cert.verified
              ? "border-emerald-100 bg-emerald-50 text-emerald-700"
              : "border-rose-100 bg-rose-50 text-rose-700"
          }`}
        >
          {cert.verified ? "Valid" : "Expired/Revoked"}
        </span>
      </td>
    </tr>
  );
}

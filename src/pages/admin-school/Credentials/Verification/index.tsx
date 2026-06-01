import { CheckCircle, FileCheck, Loader2, Search, Shield } from "lucide-react";
import { motion } from "motion/react";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { SummaryChipStrip } from "../../../../components/SummaryChipStrip";
import { useCertificates } from "../../../../hooks/admin-school/useCertificates";
import {
  useVerifiedCertificates,
  useVerifyCertificate,
} from "../../../../hooks/admin-school/useVerification";
import type { Certificate } from "../../../../types";

export default function Verification() {
  const { t } = useTranslation();
  const [certId, setCertId] = useState("");
  const [searchId, setSearchId] = useState("");
  const { data: certificates } = useCertificates();
  const { data: verifiedCerts } = useVerifiedCertificates();
  const {
    data: verifyResult,
    isLoading: isVerifying,
    isError,
  } = useVerifyCertificate(searchId);
  const [activeTab, setActiveTab] = useState<"verify" | "requests" | "logs">(
    "verify",
  );

  const verifyStats = useMemo(() => {
    const totalCerts = certificates?.length ?? 0;
    const verified = verifiedCerts?.length ?? 0;
    const pending =
      certificates?.filter((c: Certificate) => c.status === "pending").length ??
      0;
    return { totalCerts, verified, pending };
  }, [certificates, verifiedCerts]);
  const summaryItems = [
    {
      key: "total",
      label: "Total Certificates",
      value: verifyStats.totalCerts,
      icon: Shield,
      iconClassName: "text-indigo-600",
      iconContainerClassName: "bg-indigo-50",
      surfaceClassName: "ring-indigo-100",
    },
    {
      key: "verified",
      label: "Verified",
      value: verifyStats.verified,
      icon: FileCheck,
      iconClassName: "text-emerald-600",
      iconContainerClassName: "bg-emerald-50",
      surfaceClassName: "ring-emerald-100",
    },
    {
      key: "pending",
      label: "Pending",
      value: verifyStats.pending,
      icon: CheckCircle,
      iconClassName: "text-violet-600",
      iconContainerClassName: "bg-violet-50",
      surfaceClassName: "ring-violet-100",
    },
  ] as const;

  const handleVerify = () => {
    if (certId.trim()) setSearchId(certId.trim());
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="flex-1 flex flex-col min-h-0 gap-4 md:gap-6 px-1 sm:px-2 md:px-4"
    >
      <SummaryChipStrip items={summaryItems.map((item) => ({ ...item }))} />

      {/* Inline Pill Tabs */}
      <div className="flex items-center gap-2 flex-wrap">
        {[
          { key: "verify" as const, icon: Search, label: "Verify" },
          { key: "requests" as const, icon: Shield, label: "Requests" },
          { key: "logs" as const, icon: CheckCircle, label: "Logs" },
        ].map((tab) => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key)}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-sm font-medium transition-all ${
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
      <div className="flex-1 bg-white rounded-2xl p-6 md:p-8 shadow-sm border border-gray-100 flex flex-col min-h-0 overflow-y-auto">
        <h1 className="text-2xl md:text-3xl font-black text-gray-900 mb-2">
          {t("credentials.verification_portal")}
        </h1>
        <p className="text-gray-500 mb-8 text-sm md:text-base">
          {t("credentials.instant_verification")}
        </p>

        {activeTab === "verify" && (
          <div className="max-w-xl">
            <div className="flex gap-4 mb-8">
              <input
                type="text"
                value={certId}
                onChange={(e) => setCertId(e.target.value)}
                placeholder={t("credentials.enter_cert_id")}
                className="flex-1 px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-indigo-500 outline-none"
              />
              <button
                onClick={handleVerify}
                disabled={!certId || isVerifying}
                className="px-6 py-3 bg-indigo-600 text-white font-bold rounded-xl hover:bg-indigo-700 transition-all disabled:opacity-50 flex items-center gap-2"
              >
                {isVerifying ? (
                  <Loader2 className="w-5 h-5 animate-spin" />
                ) : (
                  <Shield className="w-5 h-5" />
                )}
                {t("subnav.verification")}
              </button>
            </div>

            {searchId && isError && (
              <div className="p-6 bg-red-50 border border-red-100 rounded-3xl text-center">
                <div className="w-16 h-16 bg-red-100 text-red-600 rounded-full flex items-center justify-center mx-auto mb-4">
                  <Shield className="w-8 h-8" />
                </div>
                <h3 className="text-lg font-bold text-red-900 mb-1">
                  {t("credentials.invalid_cert")}
                </h3>
                <p className="text-red-700 text-sm">
                  {t("credentials.no_record_found")}
                </p>
              </div>
            )}

            {verifyResult && (
              <div
                className={`p-6 ${verifyResult.verified ? "bg-emerald-50 border-emerald-100" : "bg-amber-50 border-amber-100"} border rounded-3xl`}
              >
                <div className="flex items-center gap-4 mb-6">
                  <div
                    className={`w-16 h-16 rounded-full flex items-center justify-center ${verifyResult.verified ? "bg-emerald-100 text-emerald-600" : "bg-amber-100 text-amber-600"}`}
                  >
                    <CheckCircle className="w-8 h-8" />
                  </div>
                  <div>
                    <h3
                      className={`text-xl font-bold uppercase ${verifyResult.verified ? "text-emerald-900" : "text-amber-900"}`}
                    >
                      {verifyResult.type}{" "}
                      {verifyResult.verified
                        ? t("credentials.verified")
                        : "Expired / Revoked"}
                    </h3>
                    <p
                      className={`text-sm font-medium ${verifyResult.verified ? "text-emerald-700" : "text-amber-700"}`}
                    >
                      {verifyResult.verification_status}
                    </p>
                  </div>
                </div>
                <div className="space-y-3 pt-6 border-t border-emerald-100">
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-600">
                      {t("credentials.student_id")}
                    </span>
                    <span className="font-bold text-gray-900">
                      {verifyResult.student_name || verifyResult.certificate_id}
                    </span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-600">
                      {t("credentials.issue_date")}
                    </span>
                    <span className="font-bold text-gray-900">
                      {new Date(verifyResult.issue_date).toLocaleDateString()}
                    </span>
                  </div>
                  {verifyResult.expiry_date && (
                    <div className="flex justify-between text-sm">
                      <span className="text-gray-600">Expiry</span>
                      <span className="font-bold text-gray-900">
                        {new Date(
                          verifyResult.expiry_date,
                        ).toLocaleDateString()}
                      </span>
                    </div>
                  )}
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-600">Digital Signature</span>
                    <span className="font-mono text-xs text-gray-900">
                      {verifyResult.certificate_id}
                    </span>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {activeTab === "requests" && (
          <div className="flex-1 flex flex-col min-h-0">
            <h2 className="text-xl font-bold text-gray-900 mb-6">
              Verification Requests
            </h2>
            {certificates?.length ? (
              <div className="space-y-3 overflow-y-auto pb-4">
                {certificates
                  .filter(
                    (c: Certificate) =>
                      c.status === "pending" || c.status === "issued",
                  )
                  .map((cert: Certificate) => (
                    <div
                      key={cert.id}
                      className="p-4 border border-gray-100 rounded-2xl flex items-center justify-between hover:border-indigo-200 transition-colors"
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-amber-500 text-white flex items-center justify-center shadow-sm">
                          <Shield className="w-5 h-5" />
                        </div>
                        <div>
                          <h4 className="font-bold text-gray-900">
                            {cert.type} Certificate
                          </h4>
                          <p className="text-xs text-gray-500">
                            Student: {cert.student_id?.slice(0, 8)} &bull;{" "}
                            {new Date(cert.issue_date).toLocaleDateString()}
                          </p>
                        </div>
                      </div>
                      <span
                        className={`px-2.5 py-1 rounded-full text-xs font-medium border ${cert.status === "issued" ? "bg-emerald-50 text-emerald-700 border-emerald-100" : "bg-amber-50 text-amber-700 border-amber-100"}`}
                      >
                        {cert.status}
                      </span>
                    </div>
                  ))}
              </div>
            ) : (
              <div className="py-12 text-center text-gray-400 italic border border-dashed rounded-2xl">
                No verification requests at this time.
              </div>
            )}
          </div>
        )}

        {activeTab === "logs" && (
          <div className="flex-1 flex flex-col min-h-0">
            <h2 className="text-xl font-bold text-gray-900 mb-6">
              Verification Logs
            </h2>
            {verifiedCerts?.length ? (
              <div className="flex-1 min-h-0 overflow-auto border border-gray-100 rounded-2xl">
                <table className="w-full text-start border-collapse">
                  <thead className="bg-gray-50/50 sticky top-0 z-10 backdrop-blur-sm">
                    <tr>
                      <th className="py-4 px-6 text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-100">
                        Certificate ID
                      </th>
                      <th className="py-4 px-6 text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-100">
                        Type
                      </th>
                      <th className="py-4 px-6 text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-100">
                        Student
                      </th>
                      <th className="py-4 px-6 text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-100">
                        Issue Date
                      </th>
                      <th className="py-4 px-6 text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-100">
                        Verified
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {verifiedCerts.map((cert) => (
                      <tr
                        key={cert.id}
                        className="hover:bg-gray-50/50 transition-colors"
                      >
                        <td className="py-4 px-6 font-mono text-sm text-gray-700">
                          {cert.id.slice(0, 12)}
                        </td>
                        <td className="py-4 px-6 text-sm text-gray-900">
                          {cert.type}
                        </td>
                        <td className="py-4 px-6 text-sm text-gray-700">
                          {cert.student_name || cert.student_id?.slice(0, 8)}
                        </td>
                        <td className="py-4 px-6 text-sm text-gray-500">
                          {new Date(cert.issue_date).toLocaleDateString()}
                        </td>
                        <td className="py-4 px-6">
                          <span
                            className={`px-2.5 py-1 rounded-full text-xs font-medium border ${cert.verified ? "bg-emerald-50 text-emerald-700 border-emerald-100" : "bg-rose-50 text-rose-700 border-rose-100"}`}
                          >
                            {cert.verified ? "Valid" : "Expired/Revoked"}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="py-12 text-center text-gray-400 italic border border-dashed rounded-2xl">
                No verification logs recorded.
              </div>
            )}
          </div>
        )}
      </div>
    </motion.div>
  );
}

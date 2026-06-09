import { Navigate, Route, Routes } from "react-router-dom";
import ClientDetailPage from "./ClientDetailPage";
import ClientsPage from "./ClientsPage";
import ImportPage from "./ImportPage";
import InvoiceDetailPage from "./InvoiceDetailPage";
import InvoicesPage from "./InvoicesPage";
import ReportsPage from "./ReportsPage";
import TemplatesPage from "./TemplatesPage";

export default function IndividualFinance() {
  return (
    <Routes>
      <Route path="/" element={<Navigate to="/i/finance/clients" replace />} />
      <Route path="/clients" element={<ClientsPage />} />
      <Route path="/clients/:id" element={<ClientDetailPage />} />
      <Route path="/invoices" element={<InvoicesPage />} />
      <Route path="/invoices/:id" element={<InvoiceDetailPage />} />
      <Route path="/templates" element={<TemplatesPage />} />
      <Route path="/templates/:templateId" element={<TemplatesPage />} />
      <Route path="/import" element={<ImportPage />} />
      <Route path="/reports" element={<ReportsPage />} />
    </Routes>
  );
}

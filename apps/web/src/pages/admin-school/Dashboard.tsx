import { Navigate, Route, Routes } from "react-router-dom";
import Overview from "./Dashboard/Overview";

export default function Dashboard() {
  return (
    <div className="flex-1 flex flex-col min-h-0 bg-gray-50">
      <div className="flex-1 flex flex-row px-2 sm:px-3 md:px-4 lg:px-5 py-2 sm:py-3 md:py-3 lg:py-2 overflow-hidden min-h-0">
        <div className="flex-1 flex flex-col min-h-0 overflow-y-auto lg:overflow-hidden">
          <Routes>
            <Route path="/" element={<Navigate to="overview" replace />} />
            <Route path="overview" element={<Overview />} />
          </Routes>
        </div>
      </div>
    </div>
  );
}

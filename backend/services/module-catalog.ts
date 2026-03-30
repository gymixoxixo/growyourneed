export interface PlatformModuleCatalogItem {
  key: string;
  label: string;
  description: string;
  category: string;
}

export const PLATFORM_MODULE_CATALOG: PlatformModuleCatalogItem[] = [
  {
    key: "finance",
    label: "Finance",
    description: "Invoices, budget, payroll, fee structures",
    category: "Core",
  },
  {
    key: "hr",
    label: "HR & Staff",
    description: "Staff directory, leave, recruitment",
    category: "Core",
  },
  {
    key: "admissions",
    label: "Admissions",
    description: "Inquiries, applications, enrollment pipeline",
    category: "Core",
  },
  {
    key: "student_portal",
    label: "Student Portal",
    description: "Student academics, grades, schedule, wellness",
    category: "Core",
  },
  {
    key: "teacher",
    label: "Teacher Cockpit",
    description: "Classes, assignments, grading, timetable",
    category: "Core",
  },
  {
    key: "exams",
    label: "Exams",
    description: "Exam scheduling, results, report cards",
    category: "Academic",
  },
  {
    key: "library",
    label: "Library",
    description: "Book catalog, lending management",
    category: "Academic",
  },
  {
    key: "credentials",
    label: "Credentials",
    description: "Certificates, badges, verification, approvals",
    category: "Academic",
  },
  {
    key: "school_life",
    label: "School Life",
    description: "Events, discipline, visitors, substitutions",
    category: "Operations",
  },
  {
    key: "hostel",
    label: "Hostel",
    description: "Room management and student allocations",
    category: "Operations",
  },
  {
    key: "transport",
    label: "Transportation",
    description: "Bus routes and vehicle management",
    category: "Operations",
  },
  {
    key: "assets",
    label: "Assets",
    description: "Asset tracking and inventory",
    category: "Operations",
  },
  {
    key: "id_cards",
    label: "ID Cards",
    description: "Student and staff ID card generation",
    category: "Operations",
  },
  {
    key: "notifications",
    label: "Notifications",
    description: "Bulk push notifications and announcement center",
    category: "Communication",
  },
  {
    key: "concierge_ai",
    label: "Concierge AI",
    description: "AI chat assistant and document RAG",
    category: "AI",
  },
  {
    key: "strategic",
    label: "Strategic Goals",
    description: "Objectives, KPIs, milestones, progress tracking",
    category: "Management",
  },
  {
    key: "alumni",
    label: "Alumni",
    description: "Alumni directory and fundraising campaigns",
    category: "Management",
  },
  {
    key: "custom_forms",
    label: "Custom Forms",
    description: "Build and deploy custom data collection forms",
    category: "Management",
  },
  {
    key: "analytics",
    label: "Analytics & BI",
    description: "Advanced reporting, BI dashboard, custom reports",
    category: "Analytics",
  },
  {
    key: "webhooks",
    label: "Webhooks",
    description: "Outbound webhook integrations for external systems",
    category: "Platform",
  },
];

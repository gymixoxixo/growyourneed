export const moduleCategoryOrder = [
  "Core",
  "Academic",
  "Operations",
  "Communication",
  "AI",
  "Management",
  "Analytics",
  "Platform",
] as const;

export type ModuleCategory = (typeof moduleCategoryOrder)[number];

interface PlatformModuleCatalogItemBase {
  key: string;
  label: string;
  description: string;
  category: ModuleCategory;
}

export const platformModuleCatalog = [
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
] as const satisfies readonly PlatformModuleCatalogItemBase[];

export type PlatformModuleKey = (typeof platformModuleCatalog)[number]["key"];

export const platformModuleKeys = platformModuleCatalog.map(
  (module) => module.key,
) as [PlatformModuleKey, ...PlatformModuleKey[]];

const platformModuleKeySet: ReadonlySet<string> = new Set(platformModuleKeys);

export type ModuleConfigValue =
  | string
  | number
  | boolean
  | null
  | ModuleConfigValue[]
  | { [key: string]: ModuleConfigValue };

export type ModuleConfigJson = Record<string, ModuleConfigValue>;

export interface PlatformModuleCatalogItem {
  key: PlatformModuleKey;
  label: string;
  description: string;
  category: ModuleCategory;
}

export interface ModuleConfig extends PlatformModuleCatalogItem {
  is_enabled: boolean;
  config_json: ModuleConfigJson;
  updated_at: string | null;
}

export interface UpdateModuleConfigPayload {
  is_enabled: boolean;
  config_json?: ModuleConfigJson;
}

export interface ModuleConfigSuccessResponse<T> {
  status: "success";
  data: T;
}

export type ModuleConfigListResponse = ModuleConfigSuccessResponse<
  ModuleConfig[]
>;
export type ModuleConfigResponse = ModuleConfigSuccessResponse<ModuleConfig>;

export interface UpdateModuleConfigRequest {
  key: PlatformModuleKey;
  payload: UpdateModuleConfigPayload;
}

export function isPlatformModuleKey(value: string): value is PlatformModuleKey {
  return platformModuleKeySet.has(value);
}

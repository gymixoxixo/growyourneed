export type UserFacingDemoRole =
  | "admin"
  | "teacher"
  | "student"
  | "parent"
  | "provider"
  | "individual";

export interface DemoAuthFixture {
  role: UserFacingDemoRole;
  label: string;
  email: string;
  password: string;
  expectedRoute: string;
}

export const DEMO_AUTH_FIXTURES: Record<UserFacingDemoRole, DemoAuthFixture> = {
  admin: {
    role: "admin",
    label: "School admin",
    email: "admin@school.edu",
    password: "admin123",
    expectedRoute: "/dashboard/overview",
  },
  teacher: {
    role: "teacher",
    label: "Teacher",
    email: "teacher@school.edu",
    password: "teacher123",
    expectedRoute: "/t/today/command-center",
  },
  student: {
    role: "student",
    label: "Student",
    email: "student@school.edu",
    password: "student123",
    expectedRoute: "/s/today/command-center",
  },
  parent: {
    role: "parent",
    label: "Parent",
    email: "parent@school.edu",
    password: "parent123",
    expectedRoute: "/p/dashboard/overview",
  },
  provider: {
    role: "provider",
    label: "Provider",
    email: "super@eduflow.dev",
    password: "SuperAdmin@2024!",
    expectedRoute: "/pv/overview/dashboard",
  },
  individual: {
    role: "individual",
    label: "Individual",
    email: "individual.audit@eduflow.dev",
    password: "PersonalPass123!",
    expectedRoute: "/i/home/overview",
  },
};

export const USER_FACING_DEMO_ROLES: UserFacingDemoRole[] = [
  "admin",
  "teacher",
  "student",
  "parent",
  "provider",
  "individual",
];

export const USER_FACING_DEMO_ACCOUNTS = USER_FACING_DEMO_ROLES.map(
  (role) => DEMO_AUTH_FIXTURES[role],
);

export function getDemoAuthFixture(role: UserFacingDemoRole): DemoAuthFixture {
  return DEMO_AUTH_FIXTURES[role];
}

export function getDemoLoginCredentials(role: UserFacingDemoRole) {
  const fixture = getDemoAuthFixture(role);
  return {
    email: fixture.email,
    password: fixture.password,
  };
}

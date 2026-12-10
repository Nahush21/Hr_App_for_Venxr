import type { Role } from "./employees-csv";

export type { Role };

// Access matrix from the brief (section 3). The database enforces the same rules;
// this copy only decides what the UI shows.
const MATRIX = {
  configureCompany: ["super_admin"],
  manageEmployees: ["super_admin", "admin"],
  manageLeave: ["super_admin", "admin"],
  approveRequests: ["super_admin", "admin", "manager"],
  viewTeam: ["super_admin", "admin", "manager"],
  awardBadges: ["super_admin", "admin", "manager"],
  runAppraisalCycle: ["super_admin", "admin"],
  rateReports: ["manager"],
} as const satisfies Record<string, readonly Role[]>;

export type Capability = keyof typeof MATRIX;

export function can(role: Role, capability: Capability): boolean {
  return (MATRIX[capability] as readonly Role[]).includes(role);
}

export const ROLE_LABEL: Record<Role, string> = {
  super_admin: "Super-admin",
  admin: "Admin (HR)",
  manager: "Manager",
  employee: "Employee",
};

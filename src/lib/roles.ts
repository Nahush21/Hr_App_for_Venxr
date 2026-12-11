import type { Role } from "./employees-csv";

export type { Role };

// Access matrix from the brief (section 3). The database enforces the same rules;
// this copy only decides what the UI shows.
const MATRIX = {
  configureCompany: ["super_admin"],
  manageEmployees: ["super_admin", "admin", "hr_exec"],
  // Give or remove HR admin / HR exec rights and mark the founder (decision-log #44).
  manageRoles: ["super_admin", "admin"],
  manageLeave: ["super_admin", "admin", "hr_exec"],
  publishPolicies: ["super_admin", "admin", "hr_exec"],
  approveRequests: ["super_admin", "admin", "hr_exec", "manager"],
  viewTeam: ["super_admin", "admin", "hr_exec", "manager"],
  awardBadges: ["super_admin", "admin", "hr_exec", "manager"],
  runAppraisalCycle: ["super_admin", "admin", "hr_exec"],
  rateReports: ["manager"],
} as const satisfies Record<string, readonly Role[]>;

export type Capability = keyof typeof MATRIX;

export function can(role: Role, capability: Capability): boolean {
  return (MATRIX[capability] as readonly Role[]).includes(role);
}

export const ROLE_LABEL: Record<Role, string> = {
  super_admin: "Super-admin",
  admin: "Admin (HR)",
  hr_exec: "HR exec",
  manager: "Manager",
  employee: "Employee",
};

type Regulariser = { id: string; role: Role; is_founder?: boolean };

/**
 * Who may decide or correct someone's regularisation (mirrors public.can_regularise_for):
 * HR's → super-admin or founder; HR exec's → HR or super-admin; anyone else's → HR,
 * HR exec or super-admin. Nobody does their own; nobody does the super-admin's.
 */
export function canRegulariseFor(actor: Regulariser, target: Pick<Regulariser, "id" | "role">): boolean {
  if (actor.id === target.id) return false;
  switch (target.role) {
    case "admin":
      return actor.role === "super_admin" || Boolean(actor.is_founder);
    case "hr_exec":
      return actor.role === "admin" || actor.role === "super_admin";
    case "super_admin":
      return false;
    default:
      return actor.role === "admin" || actor.role === "hr_exec" || actor.role === "super_admin";
  }
}

/** Whether this person regularises anyone at all (HR, HR exec, super-admin, founder). */
export function regularisesOthers(actor: Pick<Regulariser, "role" | "is_founder">): boolean {
  return actor.role === "admin" || actor.role === "hr_exec" || actor.role === "super_admin" || Boolean(actor.is_founder);
}

/** What the Badges menu does for this role: HR and managers award, everyone else nominates. */
export function badgeAction(role: Role): "award" | "nominate" {
  return can(role, "awardBadges") ? "award" : "nominate";
}

export const BADGE_MENU_LABEL = { award: "Award badges", nominate: "Nominate for badge" } as const;

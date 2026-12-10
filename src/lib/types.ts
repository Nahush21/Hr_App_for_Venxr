import type { Role } from "./roles";

export type Employee = {
  id: string;
  auth_user_id: string | null;
  email: string;
  full_name: string;
  photo_url: string | null;
  designation: string | null;
  department: string | null;
  manager_id: string | null;
  role: Role;
  joining_date: string | null;
  date_of_birth: string | null;
  phone: string | null;
  active: boolean;
  location_consent_at: string | null;
  /** Marked by the super-admin; decides HR's regularisations. */
  is_founder: boolean;
};

export const EMPLOYEE_COLUMNS =
  "id,auth_user_id,email,full_name,photo_url,designation,department,manager_id,role,joining_date,date_of_birth,phone,active,location_consent_at,is_founder";

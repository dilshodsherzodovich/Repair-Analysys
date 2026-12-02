import { UserRole } from "@/api/types/user";
import { UserData } from "@/api/types/auth";

export type Permission =
  | "view_dashboard"
  | "view_reports"
  | "view_defects"
  | "view_defective_works"
  | "view_stations"
  | "view_orders"
  | "create_order"
  | "edit_order"
  | "delete_order"
  | "create_defective_work"
  | "edit_defective_work"
  | "delete_defective_work"
  | "view_autoconnecters"
  | "view_pantograf"
  | "create_pantograf"
  | "edit_pantograf"
  | "delete_pantograf"
  | "view_delays"
  | "create_delay"
  | "edit_delay"
  | "delete_delay"
  | "upload_delay_report"
  | "view_delays_reports"
  | "view_sriv_payment_report"
  | "export_sriv_delays"
  | "choose_organization"
  | "filter_delay_station"

  // sriv culprits (причастные к срыву)
  | "view_culprits"
  | "manage_culprits"

  // sriv recovery (согласование изъятия)
  | "view_recovery"
  | "confirm_payroll"
  | "confirm_recovery"

  // passport permissions
  | "view_depo"
  | "view_duty_uzel"
  | "create_duty_uzel_report"
  | "view_locomotive_passport"
  | "edit_locomotive_passport"
  | "edit_bandage"
  | "edit_crankshaft"
  | "view_locomotive_passport_inspections"
  | "create_locomotive_passport_inspection"
  | "edit_locomotive_passport_inspection"
  | "delete_locomotive_passport_inspection"
  | "view_locomotive_replacement_oil"
  | "create_locomotive_replacement_oil"
  | "edit_locomotive_replacement_oil"
  | "delete_locomotive_replacement_oil"

  // dpx permissions
  | "view_inspections"
  | "choose_inspection_organization"
  | "edit_inspection_location_section"

  // maneuver journal
  | "view_maneuver_journal"
  | "create_maneuver_journal"
  | "edit_maneuver_journal"
  | "delete_maneuver_journal"

  // state purchases (Davlat xaridlari)
  | "view_purchase"
  | "create_purchase"
  | "edit_purchase"
  | "delete_purchase"

  // tu-137 permissions
  | "view_tu137"

  // tu-152 permissions
  | "view_tu152"

  // tu152-journal (combined journal) permissions
  | "view_tu152_journal"
  | "create_tu152_journal"
  | "edit_tu152_journal"
  | "delete_tu152_journal";

export const ROLE_PERMISSIONS: Record<UserRole, Permission[]> = {
  ech_staff: [],
  ech_admin: [],
  // procurement officer: enters the contracts of their own depot
  taminotchi: [
    "view_purchase",
    "create_purchase",
    "edit_purchase",
    "delete_purchase",
  ],
  observer: [],
  admin: [
    "edit_bandage",
    "edit_crankshaft",
    "view_purchase",
    "view_dashboard",
    "view_reports",
    "view_defects",
    "view_defective_works",
    "view_stations",
    "view_orders",
    "view_delays",
    "view_delays_reports",
    "view_sriv_payment_report",
    "export_sriv_delays",
    "create_defective_work",
    "edit_defective_work",
    "delete_defective_work",
    "view_autoconnecters",
    "view_pantograf",
    "create_pantograf",
    "edit_pantograf",
    "delete_pantograf",
    "choose_organization",
    "filter_delay_station",
    "view_depo",
    "view_duty_uzel",
    "create_duty_uzel_report",
    "view_pantograf",
    "create_pantograf",
    "edit_pantograf",
    "delete_pantograf",
    "view_locomotive_passport",
    "edit_locomotive_passport",
    "view_locomotive_passport_inspections",
    "view_locomotive_replacement_oil",
    "view_inspections",
    "choose_inspection_organization",
    "view_maneuver_journal",
    "create_maneuver_journal",
    "edit_maneuver_journal",
    "delete_maneuver_journal",
    "view_tu152",
    "view_tu152_journal",
    "create_tu152_journal",
    "edit_tu152_journal",
    "delete_tu152_journal",
  ],
  moderator: [
    "view_dashboard",
    "view_reports",
    "view_defects",
    "view_defective_works",
    "view_stations",
    "view_orders",
    "view_delays",
    "view_delays_reports",
    "create_order",
    "edit_order",
    "delete_order",
    "create_defective_work",
    "edit_defective_work",
    "delete_defective_work",
    "view_autoconnecters",
    "view_pantograf",
    "create_pantograf",
    "edit_pantograf",
    "delete_pantograf",
    "filter_delay_station",
    "view_depo",
    "view_duty_uzel",
    "view_pantograf",
    "view_locomotive_passport",
    "view_locomotive_passport_inspections",
    "view_locomotive_replacement_oil",
    "view_inspections",
    "edit_inspection_location_section",
    "view_maneuver_journal",
    "create_maneuver_journal",
    "edit_maneuver_journal",
    "delete_maneuver_journal",
    "view_tu152",
    "view_tu152_journal",
  ],
  passport_staff: [
    "view_depo",
    "view_locomotive_passport",
    "edit_locomotive_passport",
    "edit_bandage",
    "edit_crankshaft",
    "view_duty_uzel",
  ],
  repair_staff: [
    "view_duty_uzel",
    "create_duty_uzel_report",
    "view_defective_works",
    "create_defective_work",
    "edit_defective_work",
    "delete_defective_work",
    "view_tu152_journal",
    "create_tu152_journal",
    "edit_tu152_journal",
    "delete_tu152_journal",
  ],
  repair_engineer: [
    "view_dashboard",
    "view_reports",
    "view_defects",
    "view_defective_works",
    "view_stations",
    "view_orders",
    "create_order",
    "edit_order",
    "delete_order",
    "create_defective_work",
    "edit_defective_work",
    "delete_defective_work",
    "view_autoconnecters",
    "view_pantograf",
    "create_pantograf",
    "edit_pantograf",
    "delete_pantograf",
    "view_depo",
    "view_locomotive_passport",
    "edit_bandage",
    "edit_crankshaft",
    "view_duty_uzel",
    "view_inspections",
    "view_locomotive_passport_inspections",
    "create_duty_uzel_report",
    "create_locomotive_passport_inspection",
    "edit_locomotive_passport_inspection",
    "view_locomotive_replacement_oil",
    "create_locomotive_replacement_oil",
    "edit_locomotive_replacement_oil",
    "edit_inspection_location_section",
    "view_maneuver_journal",
    "create_maneuver_journal",
    "edit_maneuver_journal",
    "delete_maneuver_journal",
  ],
  sriv_admin: [
    "view_dashboard",
    "view_delays",
    "view_delays_reports",
    "view_sriv_payment_report",
    "export_sriv_delays",
    "create_delay",
    "edit_delay",
    "delete_delay",
    "filter_delay_station",
    "view_culprits",
  ],
  sriv_moderator: [
    "view_orders",
    "create_order",
    "edit_order",
    "delete_order",
    "view_delays",
    "view_delays_reports",
    "create_delay",
    "edit_delay",
    "upload_delay_report",
    "view_tu137",
    "view_culprits",
    "manage_culprits",
    "view_sriv_payment_report",
    "export_sriv_delays",
  ],
  // dispatcher-side operator: only the MPR / brak / defekt journal here
  operator: ["view_orders", "create_order", "edit_order", "delete_order"],
  payroll: ["view_recovery", "confirm_payroll"],
  payroll_admin: ["view_recovery", "confirm_payroll"],
  accountant: ["view_recovery", "confirm_recovery"],
};

/**
 * ECH access is an account-level scope and takes precedence over role access.
 * An ECH user may have a broad role (including admin), but must only work with
 * the revision journal.
 */
const ECH_PERMISSIONS: Permission[] = [
  "view_defective_works",
  "create_defective_work",
  "edit_defective_work",
];

/** ech_admin: sees the ECH journal of all organizations, read-only. */
export function isEchAdmin(user: UserData | null): boolean {
  return user?.role?.toLowerCase() === "ech_admin";
}

export function isEchAccount(user: UserData | null): boolean {
  return (
    user?.is_ech_user === true ||
    user?.role?.toLowerCase() === "ech_staff" ||
    isEchAdmin(user)
  );
}

export function hasPermission(
  user: UserData | null,
  permission: Permission,
): boolean {
  if (!user) return false;
  if (isEchAdmin(user)) {
    return permission === "view_defective_works";
  }
  if (isEchAccount(user)) {
    return ECH_PERMISSIONS.includes(permission);
  }
  const role = user?.role as UserRole;
  const userPermissions = ROLE_PERMISSIONS[role] || [];
  return userPermissions.includes(permission);
}

export function hasAnyPermission(
  user: UserData | null,
  permissions: Permission[],
): boolean {
  if (!user) return false;
  return permissions.some((permission) => hasPermission(user, permission));
}

export function hasAllPermissions(
  user: UserData | null,
  permissions: Permission[],
): boolean {
  if (!user) return false;
  return permissions.every((permission) => hasPermission(user, permission));
}

/**
 * Whether the user may change data of the given organization: users who can
 * choose an organization work with all of them, everyone else only with the
 * organization of their own branch.
 */
export function canEditOrganization(
  user: UserData | null,
  organizationId: number | undefined,
): boolean {
  if (!user || !organizationId) return false;
  if (hasPermission(user, "choose_organization")) return true;
  return user.branch?.organization?.id === organizationId;
}

export function canAccessSection(
  user: UserData | null,
  section: string,
): boolean {
  switch (section) {
    case "dashboard":
      return hasPermission(user, "view_dashboard");
    case "reports": {
      return hasPermission(user, "view_reports");
    }
    case "defects": {
      return hasPermission(user, "view_defects");
    }
    case "defective-works": {
      return hasPermission(user, "view_defective_works");
    }
    case "stations": {
      return hasPermission(user, "view_stations");
    }
    case "orders": {
      return hasPermission(user, "view_orders");
    }
    case "autoconnecters": {
      return hasPermission(user, "view_autoconnecters");
    }
    case "pantograf": {
      return hasPermission(user, "view_pantograf");
    }
    case "delays": {
      return hasPermission(user, "view_delays");
    }
    case "delays-reports": {
      return hasPermission(user, "view_delays_reports");
    }
    case "sriv-payment-report": {
      return hasPermission(user, "view_sriv_payment_report");
    }
    case "culprits": {
      return hasPermission(user, "view_culprits");
    }
    case "recovery": {
      return hasPermission(user, "view_recovery");
    }
    case "depo": {
      return hasPermission(user, "view_depo");
    }
    case "duty_uzel": {
      return hasPermission(user, "view_duty_uzel");
    }
    case "locomotive_passport_inspections": {
      return hasPermission(user, "view_locomotive_passport_inspections");
    }
    case "replacement_schedule": {
      return hasPermission(user, "view_locomotive_replacement_oil");
    }
    case "inspections": {
      return hasPermission(user, "view_inspections");
    }
    case "razvarot": {
      return hasPermission(user, "view_maneuver_journal");
    }
    case "purchase": {
      return hasPermission(user, "view_purchase");
    }
    case "tu-137": {
      return hasPermission(user, "view_tu137");
    }
    case "tu-152": {
      return hasPermission(user, "view_tu152");
    }
    case "tu152-journal": {
      return hasPermission(user, "view_tu152_journal");
    }
    default:
      return false;
  }
}

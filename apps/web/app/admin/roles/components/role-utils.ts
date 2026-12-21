import { RoleName } from "@shared/types";

const SYSTEM_ROLE_NAMES = new Set(
  Object.values(RoleName).map((name) => name.toLowerCase()),
);

/**
 * Checks whether a role name matches one of the built-in system roles.
 */
export function isSystemRole(name: string): boolean {
  return SYSTEM_ROLE_NAMES.has(name.trim().toLowerCase());
}

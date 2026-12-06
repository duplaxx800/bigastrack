export const ROLES = {
  ADMIN: 'admin',
  INVENTORY: 'inventory',
  DISTRIBUTION: 'distribution',
}

export const ROLE_LABELS = {
  admin: 'Administrator',
  inventory: 'Inventory staff',
  distribution: 'Distribution staff',
}

const PERMISSIONS = {
  manageUsers: [ROLES.ADMIN],
  manageSettings: [ROLES.ADMIN],
  manageSupply: [ROLES.ADMIN, ROLES.INVENTORY],
  manageInventory: [ROLES.ADMIN, ROLES.INVENTORY],
  manageDistribution: [ROLES.ADMIN, ROLES.DISTRIBUTION],
}

export function can(role, permission) {
  return PERMISSIONS[permission]?.includes(role) ?? false
}

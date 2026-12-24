/** Permissions are "resource:action"; wildcards: "*" and "resource:*". */
export function hasPermission(granted = [], required) {
  const [res] = required.split(':');
  return granted.some((g) => g === '*' || g === required || g === `${res}:*`);
}
export const hasAll = (granted, list) => list.every((p) => hasPermission(granted, p));

export const PERMISSIONS = Object.freeze([
  'product:read', 'product:write', 'product:publish', 'category:write', 'brand:write', 'machine:write',
  'compat:write', 'compat:verify', 'inventory:read', 'inventory:write', 'order:read', 'order:write',
  'promotion:write', 'quote:read', 'quote:write', 'customer:read', 'content:write', 'content:publish',
  'seo:read', 'seo:write', 'redirect:write', 'user:read', 'user:write', 'role:write', 'audit:read', 'config:write', 'media:write', 'review:moderate', 'report:read',
]);
export const SYSTEM_ROLES = Object.freeze({
  admin: ['*'],
  staff: ['product:read', 'product:write', 'inventory:read', 'inventory:write', 'order:read', 'order:write',
    'quote:read', 'quote:write', 'customer:read', 'content:write', 'seo:read', 'compat:write', 'media:write', 'review:moderate', 'report:read'],
  customer: [],
});

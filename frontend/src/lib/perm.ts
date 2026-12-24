/** Mirror of backend domain/rbac.hasPermission — UI hint only; the API enforces permissions. */
export const hasPerm = (granted: string[], required: string) => { const [res] = required.split(':'); return granted.some((g) => g === '*' || g === required || g === `${res}:*`); };

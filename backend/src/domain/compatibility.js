import { DomainError } from '../shared/errors.js';

export const COMPAT_STATUS = Object.freeze({ UNVERIFIED: 'unverified', VERIFIED: 'verified', REJECTED: 'rejected' });
export const EVIDENCE_SOURCES = Object.freeze(['manufacturer_spec', 'supplier_datasheet', 'physical_test']);

/** Only VERIFIED links are shown/indexed publicly. The system never infers compatibility. */
export const isPubliclyVisible = (link) => link.status === COMPAT_STATUS.VERIFIED;

export function applyVerification(link, { status, evidence, actorId, now = new Date() }) {
  if (!Object.values(COMPAT_STATUS).includes(status)) throw new DomainError('INVALID_STATUS', 'Unknown compatibility status');
  if (status === COMPAT_STATUS.VERIFIED) {
    if (!EVIDENCE_SOURCES.includes(evidence?.source) || !String(evidence?.note ?? '').trim())
      throw new DomainError('EVIDENCE_REQUIRED', 'Verification requires evidence source and note');
  }
  if (!actorId) throw new DomainError('ACTOR_REQUIRED', 'Verifier is required');
  return { ...link, status, evidence: status === COMPAT_STATUS.UNVERIFIED ? undefined : evidence, verifiedBy: actorId, verifiedAt: now };
}

/** Group verified links of a model by product type (powers "Tìm theo máy": brand -> model -> type -> products). */
export function groupByProductType(links) {
  const out = new Map();
  for (const l of links.filter(isPubliclyVisible)) {
    const k = String(l.product.productType);
    if (!out.has(k)) out.set(k, []);
    out.get(k).push(l.product);
  }
  return out;
}

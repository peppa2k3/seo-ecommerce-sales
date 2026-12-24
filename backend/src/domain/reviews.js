/** Only APPROVED reviews count toward public aggregates (feeds schema.org aggregateRating). */
export function aggregateReviews(reviews) {
  const ok = reviews.filter((r) => r.status === 'approved' && Number.isInteger(r.rating));
  if (!ok.length) return { count: 0, average: null };
  const avg = ok.reduce((s, r) => s + r.rating, 0) / ok.length;
  return { count: ok.length, average: Math.round(avg * 10) / 10 };
}

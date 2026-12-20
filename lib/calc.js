export const daysSince = (d) => Math.floor((Date.now() - new Date(d + 'T00:00:00').getTime()) / 864e5);
export const rname = (db, id) => db.resellers.find((r) => r.id === id)?.name || 'Deleted reseller';
export const psize = (db, id) => db.products.find((p) => p.id === id)?.size || '?';
export const fmtLines = (db, lines, key) =>
  lines.filter((l) => l[key] > 0).map((l) => `${l[key]} × ${psize(db, l.productId)}`).join(', ') || '—';

// Bottles in your own stock: produced - delivered + returned
export function stock(db) {
  const s = {};
  db.products.forEach((p) => (s[p.id] = 0));
  db.productions.forEach((x) => (s[x.productId] = (s[x.productId] || 0) + x.qty));
  db.deliveries.forEach((d) => d.lines.forEach((l) => (s[l.productId] = (s[l.productId] || 0) - l.qty)));
  db.collections.forEach((c) => c.lines.forEach((l) => (s[l.productId] = (s[l.productId] || 0) + l.returned)));
  return s;
}

// Everything about one reseller: bottles they hold, what they owe, when you last visited
export function resellerStats(db, id) {
  const onHand = {};
  db.products.forEach((p) => (onHand[p.id] = 0));
  let sold = 0, paid = 0, last = null;
  const seen = (d) => { if (!last || d > last) last = d; };
  db.deliveries.filter((d) => d.resellerId === id).forEach((d) => {
    seen(d.date);
    d.lines.forEach((l) => (onHand[l.productId] = (onHand[l.productId] || 0) + l.qty));
  });
  db.collections.filter((c) => c.resellerId === id).forEach((c) => {
    seen(c.date);
    paid += c.paid;
    c.lines.forEach((l) => {
      onHand[l.productId] = (onHand[l.productId] || 0) - l.sold - l.returned;
      sold += l.sold * l.price;
    });
  });
  const units = Object.values(onHand).reduce((a, b) => a + b, 0);
  const days = last ? daysSince(last) : null;
  let status = 'Clear';
  if (units > 0) status = days >= 14 ? 'Overdue' : days >= 7 ? 'Due' : 'On shelf';
  return { onHand, units, sold, paid, balance: sold - paid, last, days, status };
}

// A store's own price if set, otherwise the default price
export const priceFor = (db, resellerId, productId) => {
  const own = db.resellers.find((r) => r.id === resellerId)?.prices?.[productId];
  if (own !== undefined && own !== null && own !== '') return Number(own);
  return db.products.find((p) => p.id === productId)?.price || 0;
};

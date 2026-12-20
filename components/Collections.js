'use client';
import { useEffect, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { resellerStats, rname, fmtLines, priceFor } from '../lib/calc';
import { uid, today, peso, fdate } from '../lib/db';

export default function Collections({ db, update, prefill, used }) {
  const fresh = { resellerId: '', date: today(), note: '', sold: {}, ret: {}, paid: '', price: {} };
  const [open, setOpen] = useState(!!prefill);
  const [f, setF] = useState({ ...fresh, resellerId: prefill || '' });
  useEffect(() => { if (prefill) used(); }, []);

  const s = f.resellerId ? resellerStats(db, f.resellerId) : null;
  const priceOf = (pid) => (f.price[pid] !== undefined && f.price[pid] !== '' ? Number(f.price[pid]) || 0 : priceFor(db, f.resellerId, pid));
  const lines = db.products.map((p) => ({
    productId: p.id, sold: Number(f.sold[p.id]) || 0, returned: Number(f.ret[p.id]) || 0, price: priceOf(p.id),
  }));
  const worth = lines.reduce((a, l) => a + l.sold * l.price, 0);
  const paid = f.paid === '' ? worth : Number(f.paid) || 0;
  const over = s && db.products.find((p) => lines.find((l) => l.productId === p.id).sold + lines.find((l) => l.productId === p.id).returned > s.onHand[p.id]);
  const empty = lines.every((l) => !l.sold && !l.returned) && !paid;

  const save = () => {
    update((d) => { d.collections.push({ id: uid(), resellerId: f.resellerId, date: f.date, note: f.note, lines, paid }); return d; });
    setF(fresh); setOpen(false);
  };
  const remove = (id) => {
    if (confirm('Delete this collection record?')) update((d) => { d.collections = d.collections.filter((x) => x.id !== id); return d; });
  };

  return (
    <>
      <div className="head"><h2>Collections</h2><button className="primary" onClick={() => setOpen(true)} disabled={db.resellers.length === 0}><Plus size={16} />Record collection</button></div>
      {db.resellers.length === 0 && <p className="empty">Add a reseller first.</p>}

      {open && (
        <section className="card form modal">
          <h3>Record collection</h3>
          <label>Reseller
            <select value={f.resellerId} onChange={(e) => setF({ ...fresh, resellerId: e.target.value })}>
              <option value="">Choose a store</option>
              {db.resellers.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
            </select>
          </label>
          <label>Date<input type="date" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} /></label>

          {s && (
            <>
              <p className="wide">They currently hold {db.products.map((p) => `${s.onHand[p.id]} × ${p.size}`).join(', ')}. Unpaid balance: <b>{peso(s.balance)}</b>.</p>
              {db.products.map((p) => (
                <div className="trio wide" key={p.id}>
                  <label>{p.size} price<input type="number" min="0" step="0.01" value={f.price[p.id] ?? ''} placeholder={String(priceFor(db, f.resellerId, p.id))} onChange={(e) => setF({ ...f, price: { ...f.price, [p.id]: e.target.value } })} /></label>
                  <label>{p.size} sold<input type="number" min="0" value={f.sold[p.id] || ''} onChange={(e) => setF({ ...f, sold: { ...f.sold, [p.id]: e.target.value } })} /></label>
                  <label>{p.size} returned<input type="number" min="0" value={f.ret[p.id] || ''} onChange={(e) => setF({ ...f, ret: { ...f.ret, [p.id]: e.target.value } })} /></label>
                </div>
              ))}
              <label>Amount received <small>(sales this visit: {peso(worth)})</small>
                <input type="number" min="0" step="0.01" value={f.paid} placeholder={String(worth)} onChange={(e) => setF({ ...f, paid: e.target.value })} />
              </label>
              <label>Note<input value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} /></label>
              {over && <p className="warn wide">Sold plus returned is more than the {s.onHand[over.id]} × {over.size} they hold.</p>}
              <p className="wide">Balance after this visit: <b>{peso(s.balance + worth - paid)}</b></p>
            </>
          )}
          <div className="actions">
            <button className="primary" disabled={!f.resellerId || empty || !!over} onClick={save}>Save collection</button>
            <button onClick={() => { setOpen(false); setF(fresh); }}>Cancel</button>
          </div>
        </section>
      )}

      {db.collections.length > 0 && (
        <section className="card tablewrap">
          <table>
            <thead><tr><th>Date</th><th>Reseller</th><th>Sold</th><th>Returned</th><th>Received</th><th></th></tr></thead>
            <tbody>
              {[...db.collections].sort((a, b) => (a.date < b.date ? 1 : -1)).map((c) => (
                <tr key={c.id}>
                  <td>{fdate(c.date)}</td>
                  <td>{rname(db, c.resellerId)}<br /><small>{c.note}</small></td>
                  <td>{fmtLines(db, c.lines, 'sold')}</td>
                  <td>{fmtLines(db, c.lines, 'returned')}</td>
                  <td>{peso(c.paid)}</td>
                  <td className="row-actions"><button className="ic" title="Delete" aria-label="Delete" onClick={() => remove(c.id)}><Trash2 size={15} /></button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
    </>
  );
}

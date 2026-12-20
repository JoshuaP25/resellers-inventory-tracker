'use client';
import { useEffect, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { stock, rname, fmtLines, priceFor } from '../lib/calc';
import { uid, today, peso, fdate } from '../lib/db';

export default function Deliveries({ db, update, prefill, used }) {
  const fresh = { resellerId: '', date: today(), note: '', q: {}, price: {} };
  const [open, setOpen] = useState(!!prefill);
  const [f, setF] = useState({ ...fresh, resellerId: prefill || '' });
  useEffect(() => { if (prefill) used(); }, []);
  const st = stock(db);

  const priceOf = (pid) => (f.price[pid] !== undefined && f.price[pid] !== '' ? Number(f.price[pid]) || 0 : priceFor(db, f.resellerId, pid));
  const lines = db.products.map((p) => ({ productId: p.id, qty: Number(f.q[p.id]) || 0, price: priceOf(p.id) })).filter((l) => l.qty > 0);
  const over = db.products.find((p) => (Number(f.q[p.id]) || 0) > st[p.id]);
  const total = lines.reduce((a, l) => a + l.qty * l.price, 0);

  const save = () => {
    update((d) => { d.deliveries.push({ id: uid(), resellerId: f.resellerId, date: f.date, note: f.note, lines }); return d; });
    setF(fresh); setOpen(false);
  };
  const remove = (id) => {
    if (confirm('Delete this delivery? Stock will be adjusted.')) update((d) => { d.deliveries = d.deliveries.filter((x) => x.id !== id); return d; });
  };

  return (
    <>
      <div className="head"><h2>Deliveries</h2><button className="primary" onClick={() => setOpen(true)} disabled={db.resellers.length === 0}><Plus size={16} />New delivery</button></div>
      {db.resellers.length === 0 && <p className="empty">Add a reseller first.</p>}

      {open && (
        <section className="card form modal">
          <h3>New delivery</h3>
          <label>Reseller
            <select value={f.resellerId} onChange={(e) => setF({ ...f, resellerId: e.target.value, price: {} })}>
              <option value="">Choose a store</option>
              {db.resellers.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
            </select>
          </label>
          <label>Date<input type="date" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} /></label>
          {db.products.map((p) => (
            <div className="pair wide" key={p.id}>
              <label>{p.size} bottles <small>({st[p.id]} in stock)</small>
                <input type="number" min="0" value={f.q[p.id] || ''} onChange={(e) => setF({ ...f, q: { ...f.q, [p.id]: e.target.value } })} />
              </label>
              <label>{p.size} price each <small>(store price)</small>
                <input type="number" min="0" step="0.01" value={f.price[p.id] ?? ''} placeholder={String(priceFor(db, f.resellerId, p.id))} onChange={(e) => setF({ ...f, price: { ...f.price, [p.id]: e.target.value } })} />
              </label>
            </div>
          ))}
          <label className="wide">Note<input value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} /></label>
          {over && <p className="warn wide">You only have {st[over.id]} × {over.size} in stock. Add stock in Inventory first.</p>}
          <p className="wide">Consignment value: <b>{peso(total)}</b></p>
          <div className="actions">
            <button className="primary" disabled={!f.resellerId || !lines.length || !!over} onClick={save}>Save delivery</button>
            <button onClick={() => { setOpen(false); setF(fresh); }}>Cancel</button>
          </div>
        </section>
      )}

      {db.deliveries.length > 0 && (
        <section className="card tablewrap">
          <table>
            <thead><tr><th>Date</th><th>Reseller</th><th>Bottles</th><th>Value</th><th></th></tr></thead>
            <tbody>
              {[...db.deliveries].sort((a, b) => (a.date < b.date ? 1 : -1)).map((d) => (
                <tr key={d.id}>
                  <td>{fdate(d.date)}</td>
                  <td>{rname(db, d.resellerId)}<br /><small>{d.note}</small></td>
                  <td>{fmtLines(db, d.lines, 'qty')}</td>
                  <td>{peso(d.lines.reduce((a, l) => a + l.qty * l.price, 0))}</td>
                  <td className="row-actions"><button className="ic" title="Delete" aria-label="Delete" onClick={() => remove(d.id)}><Trash2 size={15} /></button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
    </>
  );
}

'use client';
import { useState } from 'react';
import { resellerStats, fmtLines, priceFor } from '../lib/calc';
import { uid, peso, fdate } from '../lib/db';
import { Plus, Pencil, Trash2, History, ChevronUp, Search, Truck, HandCoins } from 'lucide-react';

const blank = { name: '', contact: '', phone: '', address: '', notes: '', prices: {} };

export default function Resellers({ db, update, go }) {
  const [form, setForm] = useState(null);
  const [open, setOpen] = useState(null);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const [q, setQ] = useState('');
  const shown = db.resellers.filter((r) => [r.name, r.contact, r.address].join(' ').toLowerCase().includes(q.toLowerCase()));

  const save = () => {
    const prices = Object.fromEntries(Object.entries(form.prices || {}).filter(([, v]) => v !== '' && v !== null && Number(v) >= 0).map(([k, v]) => [k, Number(v)]));
    const rec = { ...form, prices };
    update((d) => {
      if (form.id) d.resellers = d.resellers.map((r) => (r.id === form.id ? rec : r));
      else d.resellers.push({ ...rec, id: uid() });
      return d;
    });
    setForm(null);
  };
  const remove = (r) => {
    const used = db.deliveries.some((d) => d.resellerId === r.id) || db.collections.some((c) => c.resellerId === r.id);
    if (used) return alert('This reseller has deliveries or collections, so it cannot be deleted.');
    if (confirm(`Delete ${r.name}?`)) update((d) => { d.resellers = d.resellers.filter((x) => x.id !== r.id); return d; });
  };

  return (
    <>
      <div className="head"><h2>Resellers</h2><button className="primary" onClick={() => setForm({ ...blank })}><Plus size={16} />Add reseller</button></div>

      {form && (
        <section className="card form modal">
          <h3>{form.id ? 'Edit reseller' : 'New reseller'}</h3>
          <label>Store name<input value={form.name} onChange={set('name')} autoFocus /></label>
          <label>Contact person<input value={form.contact} onChange={set('contact')} /></label>
          <label>Phone<input value={form.phone} onChange={set('phone')} /></label>
          <label>Address<input value={form.address} onChange={set('address')} /></label>
          {db.products.map((p) => (
            <label key={p.id}>{p.size} price <small>(blank = default {peso(p.price)})</small>
              <input type="number" min="0" step="0.01" placeholder={String(p.price)} value={form.prices?.[p.id] ?? ''} onChange={(e) => setForm({ ...form, prices: { ...form.prices, [p.id]: e.target.value } })} />
            </label>
          ))}
          <label className="wide">Notes<input value={form.notes} onChange={set('notes')} /></label>
          <div className="actions">
            <button className="primary" disabled={!form.name.trim()} onClick={save}>Save reseller</button>
            <button onClick={() => setForm(null)}>Cancel</button>
          </div>
        </section>
      )}

      {db.resellers.length > 0 && <div className="search"><Search size={16} /><input placeholder="Search stores" value={q} onChange={(e) => setQ(e.target.value)} /></div>}
      {db.resellers.length === 0 ? <p className="empty">No resellers yet. Add the stores that carry your vinegar.</p> : (
        <section className="card tablewrap">
          <table>
            <thead><tr><th>Store</th><th>Holding</th><th>Owes</th><th>Last visit</th><th>Status</th><th></th></tr></thead>
            <tbody>
              {shown.map((r) => {
                const s = resellerStats(db, r.id);
                const hist = [
                  ...db.deliveries.filter((d) => d.resellerId === r.id).map((d) => ({ ...d, kind: 'Delivery' })),
                  ...db.collections.filter((c) => c.resellerId === r.id).map((c) => ({ ...c, kind: 'Collection' })),
                ].sort((a, b) => (a.date < b.date ? 1 : -1));
                return [
                  <tr key={r.id}>
                    <td><b>{r.name}</b><br /><small>{[r.contact, r.phone].filter(Boolean).join(', ')}</small></td>
                    <td>{db.products.map((p) => `${s.onHand[p.id]} × ${p.size}`).join(', ')}</td>
                    <td>{peso(s.balance)}</td>
                    <td>{s.last ? `${fdate(s.last)} (${s.days}d)` : 'Never'}</td>
                    <td><span className={'tag ' + s.status}>{s.status}</span></td>
                    <td className="row-actions">
                      <button onClick={() => go('Collections', r.id)}><HandCoins size={15} />Collect</button>
                      <button onClick={() => go('Deliveries', r.id)}><Truck size={15} />Deliver</button>
                      <button className="ic" title="History" aria-label="History" onClick={() => setOpen(open === r.id ? null : r.id)}>{open === r.id ? <ChevronUp size={15} /> : <History size={15} />}</button>
                      <button className="ic" title="Edit" aria-label="Edit" onClick={() => setForm(r)}><Pencil size={15} /></button>
                      <button className="ic" title="Delete" aria-label="Delete" onClick={() => remove(r)}><Trash2 size={15} /></button>
                    </td>
                  </tr>,
                  open === r.id && (
                    <tr key={r.id + 'h'} className="sub"><td colSpan={6}>
                      <p><small>Prices: {db.products.map((p) => `${p.size} ${peso(priceFor(db, r.id, p.id))}`).join(', ')}</small></p>
                      {r.address && <p><small>{r.address}{r.notes ? ` · ${r.notes}` : ''}</small></p>}
                      {hist.length === 0 ? <small>No deliveries or collections yet.</small> : hist.map((h) => (
                        <div key={h.id} className="hline"><small>{fdate(h.date)}</small>
                          {h.kind === 'Delivery' ? `Delivered ${fmtLines(db, h.lines, 'qty')}` : `Sold ${fmtLines(db, h.lines, 'sold')}, returned ${fmtLines(db, h.lines, 'returned')}, paid ${peso(h.paid)}`}
                        </div>
                      ))}
                    </td></tr>
                  ),
                ];
              })}
            </tbody>
          </table>
        </section>
      )}
    </>
  );
}

'use client';
import { useState } from 'react';
import { stock, psize } from '../lib/calc';
import { uid, today, peso, fdate } from '../lib/db';
import { Plus, Trash2 } from 'lucide-react';

export default function Stock({ db, update }) {
  const st = stock(db);
  const [f, setF] = useState({ date: today(), q: {}, note: '' });
  const qty = db.products.map((p) => ({ productId: p.id, qty: Number(f.q[p.id]) || 0 })).filter((x) => x.qty > 0);

  const add = () => {
    update((d) => { qty.forEach((x) => d.productions.push({ id: uid(), date: f.date, note: f.note, ...x })); return d; });
    setF({ date: today(), q: {}, note: '' });
  };
  const setPrice = (id, v) => {
    if ((Number(v) || 0) === db.products.find((p) => p.id === id).price) return;
    update((d) => { d.products.find((p) => p.id === id).price = Number(v) || 0; return d; });
  };
  const removeBatch = (id) => {
    if (confirm('Delete this batch?')) update((d) => { d.productions = d.productions.filter((x) => x.id !== id); return d; });
  };

  return (
    <>
      <h2>Inventory</h2>
      <div className="stats">
        {db.products.map((p) => (
          <div key={p.id} className={'stat ' + (st[p.id] < 0 ? 'alert' : '')}>
            <span>{p.size} in your stock</span><b>{st[p.id]}</b>
            <label className="price">Default price per bottle
              <input type="number" min="0" step="0.01" defaultValue={p.price} onBlur={(e) => setPrice(p.id, e.target.value)} />
            </label>
          </div>
        ))}
      </div>
      <p className="empty">The default is used for stores that have no price of their own. Set store prices in Resellers. Past records keep the price they had.</p>

      <section className="card form">
        <h3>Add a new batch</h3>
        <label>Date made<input type="date" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} /></label>
        {db.products.map((p) => (
          <label key={p.id}>{p.size} bottles<input type="number" min="0" value={f.q[p.id] || ''} onChange={(e) => setF({ ...f, q: { ...f.q, [p.id]: e.target.value } })} /></label>
        ))}
        <label className="wide">Note<input value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} placeholder="Batch number, flavor, etc." /></label>
        <div className="actions"><button className="primary" disabled={!qty.length} onClick={add}><Plus size={16} />Add to stock</button></div>
      </section>

      {db.productions.length > 0 && (
        <section className="card tablewrap">
          <h3>Batches added</h3>
          <table>
            <thead><tr><th>Date</th><th>Size</th><th>Bottles</th><th>Note</th><th></th></tr></thead>
            <tbody>
              {[...db.productions].sort((a, b) => (a.date < b.date ? 1 : -1)).map((x) => (
                <tr key={x.id}><td>{fdate(x.date)}</td><td>{psize(db, x.productId)}</td><td>{x.qty}</td><td>{x.note}</td>
                  <td className="row-actions"><button className="ic" title="Delete" aria-label="Delete" onClick={() => removeBatch(x.id)}><Trash2 size={15} /></button></td></tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
    </>
  );
}

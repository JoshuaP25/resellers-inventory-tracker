'use client';
import { useState } from 'react';
import { Boxes, Store, Receipt, Wallet, AlertCircle, HandCoins, CheckCircle2, Truck, Clock } from 'lucide-react';
import { stock, resellerStats, rname, fmtLines } from '../lib/calc';
import { peso, fdate, ymd } from '../lib/db';

export default function Dashboard({ db, go }) {
  const st = stock(db);
  const rs = db.resellers.map((r) => ({ r, s: resellerStats(db, r.id) }));
  const held = {};
  db.products.forEach((p) => (held[p.id] = rs.reduce((a, x) => a + (x.s.onHand[p.id] || 0), 0)));
  const sold = rs.reduce((a, x) => a + x.s.sold, 0);
  const paid = rs.reduce((a, x) => a + x.s.paid, 0);
  const owed = rs.reduce((a, x) => a + x.s.balance, 0);
  const due = rs.filter((x) => x.s.status === 'Due' || x.s.status === 'Overdue').sort((a, b) => b.s.days - a.s.days);

  // Cash chart: calendar-based buckets using local dates, so it always matches the collections list
  const [mode, setMode] = useState('weekly');
  const [sel, setSel] = useState(null);
  const short = (d) => d.toLocaleDateString('en-PH', { day: 'numeric', month: 'short' });
  const now = new Date(); now.setHours(0, 0, 0, 0);
  const bucket = (label, title, test) => {
    const cs = db.collections.filter((c) => test(c.date));
    return { label, title, n: cs.length, total: cs.reduce((a, c) => a + c.paid, 0) };
  };
  const monday = new Date(now); monday.setDate(now.getDate() - ((now.getDay() + 6) % 7));
  const buckets = mode === 'daily'
    ? Array.from({ length: 14 }, (_, i) => {
        const d = new Date(now); d.setDate(now.getDate() - (13 - i));
        return bucket(i === 13 ? 'Today' : short(d), short(d), (x) => x === ymd(d));
      })
    : Array.from({ length: 8 }, (_, i) => {
        const back = 7 - i;
        const s = new Date(monday); s.setDate(monday.getDate() - back * 7);
        const e = new Date(s); e.setDate(s.getDate() + 6);
        return bucket(back === 0 ? 'This week' : short(s), `${short(s)} – ${short(e)}`, (x) => x >= ymd(s) && (back === 0 || x <= ymd(e)));
      });
  const max = Math.max(1, ...buckets.map((b) => b.total));
  const shownIdx = sel !== null && sel < buckets.length ? sel : buckets.length - 1;
  const cur = buckets[shownIdx];

  const activity = [
    ...db.deliveries.map((d) => ({ kind: 'd', date: d.date, id: d.id, text: `Delivered ${fmtLines(db, d.lines, 'qty')} to ${rname(db, d.resellerId)}` })),
    ...db.collections.map((c) => ({ kind: 'c', date: c.date, id: c.id, text: `${rname(db, c.resellerId)}: sold ${fmtLines(db, c.lines, 'sold')}, paid ${peso(c.paid)}` })),
  ].sort((a, b) => (a.date < b.date ? 1 : -1)).slice(0, 8);

  const Stat = ({ icon: Icon, label, value, alert, onClick }) => (
    <button className={'stat' + (alert ? ' alert' : '')} onClick={onClick}>
      <em className="ico"><Icon size={18} /></em><span>{label}</span><b>{value}</b>
    </button>
  );

  return (
    <>
      <h2>Dashboard</h2>
      <div className="stats">
        <Stat icon={Boxes} label="In your stock" value={db.products.map((p) => `${st[p.id]} × ${p.size}`).join('  ·  ')} onClick={() => go('Inventory')} />
        <Stat icon={Store} label="On reseller shelves" value={db.products.map((p) => `${held[p.id]} × ${p.size}`).join('  ·  ')} onClick={() => go('Resellers')} />
        <Stat icon={Receipt} label="Total sold" value={peso(sold)} onClick={() => go('Collections')} />
        <Stat icon={Wallet} label="Collected" value={peso(paid)} onClick={() => go('Collections')} />
        <Stat icon={AlertCircle} label="Still owed to you" value={peso(owed)} alert={owed > 0} onClick={() => go('Resellers')} />
      </div>

      <div className="two">
        <section className="card">
          <h3><Clock size={18} />Ready for collection</h3>
          {due.length === 0 ? (
            <p className="empty"><CheckCircle2 size={16} /> Nothing is due. A reseller shows up here 7 days after your last visit while they still hold bottles.</p>
          ) : (
            <table><tbody>
              {due.map(({ r, s }) => (
                <tr key={r.id}>
                  <td><b>{r.name}</b><br /><small>{r.address}</small></td>
                  <td>{s.units} bottles<br /><small>{s.days} days since visit</small></td>
                  <td><span className={'tag ' + s.status}>{s.status}</span></td>
                  <td className="row-actions"><button className="primary" onClick={() => go('Collections', r.id)}><HandCoins size={15} />Collect</button></td>
                </tr>
              ))}
            </tbody></table>
          )}
        </section>

        <section className="card">
          <div className="cardhead">
            <h3><Wallet size={18} />Cash collected</h3>
            <div className="seg">
              <button className={mode === 'daily' ? 'on' : ''} onClick={() => { setMode('daily'); setSel(null); }}>Daily</button>
              <button className={mode === 'weekly' ? 'on' : ''} onClick={() => { setMode('weekly'); setSel(null); }}>Weekly</button>
            </div>
          </div>
          <div className="bars">
            {buckets.map((b, i) => (
              <button key={b.label + i} className={'bar' + (i === shownIdx ? ' sel' : '')} onClick={() => setSel(i)} aria-label={`${b.title}: ${peso(b.total)}`}>
                <small className="val">{b.total ? Math.round(b.total) : ''}</small>
                <i style={{ height: `${(b.total / max) * 100}%` }} />
                <small>{b.label}</small>
              </button>
            ))}
          </div>
          <p className="chart-sum">{cur.title}: <b>{peso(cur.total)}</b> from {cur.n} collection{cur.n === 1 ? '' : 's'}</p>
        </section>
      </div>

      <section className="card">
        <h3><Truck size={18} />Recent activity</h3>
        {activity.length === 0 ? (
          <p className="empty">No activity yet. Add a reseller, add stock in Inventory, then record your first delivery.</p>
        ) : (
          <ul className="feed">
            {activity.map((a) => (
              <li key={a.id}>{a.kind === 'd' ? <Truck size={16} /> : <HandCoins size={16} />}<span>{a.text}</span><small>{fdate(a.date)}</small></li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}

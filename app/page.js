'use client';
import { useEffect, useRef, useState } from 'react';
import { LayoutDashboard, Store, Truck, HandCoins, Package, Menu, X, Download, Upload, Droplets, Check, Cloud, CloudUpload, CloudOff, LogOut } from 'lucide-react';
import { useDB } from '../lib/db';
import { Login, Setup } from '../components/Login';
import Dashboard from '../components/Dashboard';
import Resellers from '../components/Resellers';
import Deliveries from '../components/Deliveries';
import Collections from '../components/Collections';
import Stock from '../components/Stock';

const TABS = [
  ['Dashboard', LayoutDashboard], ['Resellers', Store], ['Deliveries', Truck], ['Collections', HandCoins], ['Inventory', Package],
];
const count = (d) => d.resellers.length + d.deliveries.length + d.collections.length + d.productions.length;
const SYNC = { saved: ['Saved online', Cloud], saving: ['Saving…', CloudUpload], error: ['Not saved, retrying…', CloudOff] };

export default function Page() {
  const { db, auth, sync, notice, setNotice, legacy, dismissLegacy, importLegacy, signIn, signOut, update: rawUpdate, replace } = useDB();
  const [tab, setTab] = useState('Dashboard');
  const [menu, setMenu] = useState(false);
  const [prefill, setPrefill] = useState(null);
  const [toast, setToast] = useState(null);
  const fileRef = useRef(null);
  const timer = useRef(null);

  const notify = (msg) => {
    setToast({ msg, id: Date.now() });
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setToast(null), 2200);
  };
  const update = (fn) => rawUpdate((d) => {
    const before = count(d);
    const out = fn(d);
    const after = count(out);
    setTimeout(() => notify(after > before ? 'Saved' : after < before ? 'Deleted' : 'Updated'), 0);
    return out;
  });
  const go = (t, id) => { setPrefill(id || null); setTab(t); setMenu(false); window.scrollTo(0, 0); };

  useEffect(() => {
    const onKey = (e) => {
      if (e.key !== 'Escape') return;
      const cancel = document.querySelector('.modal .actions button:not(.primary)');
      if (cancel) cancel.click(); else setMenu(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  useEffect(() => { document.body.style.overflow = menu ? 'hidden' : ''; }, [menu]);
  useEffect(() => {
    document.querySelectorAll('table').forEach((t) => {
      const heads = [...t.querySelectorAll('thead th')].map((h) => h.textContent);
      t.querySelectorAll('tbody tr').forEach((tr) => [...tr.children].forEach((td, i) => { if (heads[i]) td.dataset.label = heads[i]; }));
    });
  });

  if (auth === 'nosetup') return <Setup />;
  if (auth === 'out') return <Login signIn={signIn} />;
  if (auth === 'loading' || !db) return <p className="loading">Loading…</p>;

  const exportData = () => {
    const blob = new Blob([JSON.stringify(db, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `vinegar-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    notify('Backup downloaded');
  };
  const importData = (e) => {
    const f = e.target.files[0];
    if (!f) return;
    const r = new FileReader();
    r.onload = () => {
      try {
        const data = JSON.parse(r.result);
        if (!data.resellers || !data.products) throw new Error();
        if (confirm('Replace all current data with this backup?')) { replace(data); notify('Backup restored'); }
      } catch { alert('That file is not a valid backup.'); }
    };
    r.readAsText(f);
    e.target.value = '';
  };

  const [syncLabel, SyncIcon] = SYNC[sync];
  const props = { db, update, go, prefill, used: () => setPrefill(null) };
  return (
    <div className="shell">
      <header className="topbar">
        <button className="icon" aria-label="Open menu" aria-expanded={menu} onClick={() => setMenu(true)}><Menu size={22} /></button>
        <span>{tab}</span>
        <small className={'sync top ' + sync}><SyncIcon size={15} /></small>
      </header>
      {menu && <div className="scrim" onClick={() => setMenu(false)} />}
      <nav className={'side' + (menu ? ' open' : '')} aria-label="Main menu">
        <div className="brand">
          <Droplets size={26} />
          <h1>Spiced Vinegar<small>Consignment tracker</small></h1>
          <button className="icon close" aria-label="Close menu" onClick={() => setMenu(false)}><X size={20} /></button>
        </div>
        {TABS.map(([t, Icon]) => (
          <button key={t} className={t === tab ? 'on' : ''} onClick={() => go(t)}><Icon size={18} />{t}</button>
        ))}
        <div className="backup">
          <div className={'sync ' + sync}><SyncIcon size={15} />{syncLabel}</div>
          <button onClick={exportData}><Download size={16} />Download backup</button>
          <button onClick={() => fileRef.current.click()}><Upload size={16} />Restore backup</button>
          <input ref={fileRef} type="file" accept=".json" hidden onChange={importData} />
          <button onClick={signOut}><LogOut size={16} />Sign out</button>
        </div>
      </nav>
      <main key={tab}>
        {notice && <p className="warn">{notice} <button onClick={() => setNotice('')}>Dismiss</button></p>}
        {legacy && (
          <section className="card">
            <h3><Upload size={18} />Import your old data?</h3>
            <p>This browser has data from the earlier version ({legacy.resellers?.length || 0} resellers, {legacy.deliveries?.length || 0} deliveries, {legacy.collections?.length || 0} collections). Your online account is empty.</p>
            <div className="actions"><button className="primary" onClick={() => { importLegacy(); notify('Data imported'); }}>Import to online account</button><button onClick={dismissLegacy}>Not now</button></div>
          </section>
        )}
        {tab === 'Dashboard' && <Dashboard {...props} />}
        {tab === 'Resellers' && <Resellers {...props} />}
        {tab === 'Deliveries' && <Deliveries {...props} />}
        {tab === 'Collections' && <Collections {...props} />}
        {tab === 'Inventory' && <Stock {...props} />}
      </main>
      {toast && <div className="toast" key={toast.id} role="status"><Check size={16} />{toast.msg}</div>}
    </div>
  );
}

'use client';
import { useState } from 'react';
import { Droplets, LogIn, AlertCircle } from 'lucide-react';

export function Login({ signIn }) {
  const [email, setEmail] = useState('');
  const [pw, setPw] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault(); setBusy(true); setErr('');
    const msg = await signIn(email.trim(), pw);
    if (msg) setErr(msg);
    setBusy(false);
  };
  return (
    <div className="auth">
      <form className="card" onSubmit={submit}>
        <div className="authbrand"><Droplets size={28} /><h1>Product Reseller<small>Inventory Tracker</small></h1></div>
        <label>Email<input type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></label>
        <label>Password<input type="password" autoComplete="current-password" required value={pw} onChange={(e) => setPw(e.target.value)} /></label>
        {err && <p className="warn">{err}</p>}
        <button className="primary" disabled={busy}><LogIn size={16} />{busy ? 'Signing in…' : 'Sign in'}</button>
      </form>
    </div>
  );
}

export function Setup() {
  return (
    <div className="auth">
      <div className="card">
        <h3><AlertCircle size={18} />Database not connected</h3>
        <p>Set <b>NEXT_PUBLIC_SUPABASE_URL</b> and <b>NEXT_PUBLIC_SUPABASE_ANON_KEY</b> in <code>.env.local</code> (or in Netlify environment variables), then restart or redeploy. Steps are in README.md.</p>
      </div>
    </div>
  );
}

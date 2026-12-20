'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase, configured } from './supabase';

const LEGACY_KEY = 'vinegar-tracker-db-v1'; // old localStorage version
export const seed = {
  products: [
    { id: 'p250', size: '250ml', price: 45 },
    { id: 'p1l', size: '1L', price: 150 },
  ],
  resellers: [],   // each can have its own prices: { prices: { p250: 40, p1l: 140 } }
  productions: [],
  deliveries: [],
  collections: [],
};

export const uid = () => Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4);
export const ymd = (d) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); // local date
export const today = () => ymd(new Date());
export const peso = (n) => '₱' + (Number(n) || 0).toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const fdate = (d) => new Date(d + 'T00:00:00').toLocaleDateString('en-PH', { day: 'numeric', month: 'short', year: 'numeric' });

const isEmpty = (d) => !(d.resellers?.length || d.deliveries?.length || d.collections?.length || d.productions?.length);

/**
 * Cloud-backed store. One row per user in Supabase holds the whole data document.
 * Saves are debounced, and a version number stops one device silently overwriting another.
 */
export function useDB() {
  const [db, setDb] = useState(null);
  const [auth, setAuth] = useState(configured ? 'loading' : 'nosetup'); // loading | out | in | nosetup
  const [sync, setSync] = useState('saved'); // saved | saving | error
  const [notice, setNotice] = useState('');
  const [legacy, setLegacy] = useState(null);
  const dbRef = useRef(null), ver = useRef(0), uidRef = useRef(null);
  const dirty = useRef(false), saving = useRef(false), timer = useRef(null), flushRef = useRef(null);

  const setData = (d) => { dbRef.current = d; setDb(d); };

  const load = useCallback(async () => {
    const { data, error } = await supabase.from('app_data').select('data,version').eq('user_id', uidRef.current).maybeSingle();
    if (error) { setSync('error'); return false; }
    if (!data) {
      const ins = await supabase.from('app_data').insert({ user_id: uidRef.current, data: seed, version: 1 });
      if (ins.error) { setSync('error'); return false; }
      ver.current = 1; setData(seed);
    } else {
      ver.current = data.version; setData({ ...seed, ...data.data });
    }
    if (isEmpty(dbRef.current)) {
      try {
        const raw = localStorage.getItem(LEGACY_KEY);
        if (raw) { const old = JSON.parse(raw); if (!isEmpty(old)) setLegacy(old); }
      } catch {}
    }
    setSync('saved');
    return true;
  }, []);

  const flush = async () => {
    if (saving.current || !dirty.current || !uidRef.current) return;
    saving.current = true; dirty.current = false; setSync('saving');
    const cur = ver.current;
    const { data, error } = await supabase.from('app_data')
      .update({ data: dbRef.current, version: cur + 1, updated_at: new Date().toISOString() })
      .eq('user_id', uidRef.current).eq('version', cur).select('version');
    saving.current = false;
    if (error) { dirty.current = true; setSync('error'); clearTimeout(timer.current); timer.current = setTimeout(() => flushRef.current(), 5000); return; }
    if (!data || data.length === 0) { // another device saved first
      dirty.current = false;
      await load();
      setNotice('Another device changed the data, so the latest version was loaded. Please repeat your last change.');
      return;
    }
    ver.current = data[0].version;
    if (dirty.current) flush(); else setSync('saved');
  };
  flushRef.current = flush;

  const commit = (next) => {
    setData(next); dirty.current = true; setSync('saving');
    clearTimeout(timer.current); timer.current = setTimeout(() => flushRef.current(), 500);
  };
  const update = useCallback((fn) => { if (dbRef.current) commit(fn(structuredClone(dbRef.current))); }, []);
  const replace = useCallback((data) => commit({ ...seed, ...data }), []);

  // Session handling
  useEffect(() => {
    if (!configured) return;
    let live = true;
    const start = async (session) => {
      if (!session) { uidRef.current = null; setData(null); setAuth('out'); return; }
      if (uidRef.current === session.user.id) return;
      uidRef.current = session.user.id; setAuth('in');
      await load();
    };
    supabase.auth.getSession().then(({ data }) => live && start(data.session));
    const { data: sub } = supabase.auth.onAuthStateChange((evt, session) => {
      if (['INITIAL_SESSION', 'TOKEN_REFRESHED', 'USER_UPDATED'].includes(evt)) return;
      setTimeout(() => live && start(session), 0);
    });
    return () => { live = false; sub.subscription.unsubscribe(); };
  }, [load]);

  // Pick up changes made on another device
  useEffect(() => {
    if (auth !== 'in') return;
    const check = async () => {
      if (document.hidden || dirty.current || saving.current) return;
      const { data } = await supabase.from('app_data').select('version').eq('user_id', uidRef.current).maybeSingle();
      if (data && data.version > ver.current && !dirty.current && !saving.current) await load();
    };
    const iv = setInterval(check, 30000);
    document.addEventListener('visibilitychange', check);
    window.addEventListener('focus', check);
    return () => { clearInterval(iv); document.removeEventListener('visibilitychange', check); window.removeEventListener('focus', check); };
  }, [auth, load]);

  // Warn if closing with unsaved changes
  useEffect(() => {
    const h = (e) => { if (dirty.current || saving.current) { e.preventDefault(); e.returnValue = ''; } };
    window.addEventListener('beforeunload', h);
    return () => window.removeEventListener('beforeunload', h);
  }, []);

  const signIn = async (email, password) => {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    return error ? error.message : null;
  };
  const signOut = async () => {
    if (dirty.current) { clearTimeout(timer.current); await flushRef.current(); }
    await supabase.auth.signOut();
  };
  const importLegacy = () => { replace(legacy); setLegacy(null); };

  return { db, auth, sync, notice, setNotice, legacy, dismissLegacy: () => setLegacy(null), importLegacy, signIn, signOut, update, replace };
}

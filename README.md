# Reseller Inventory Tracker

Next.js app. Data is stored online in Supabase (Postgres), behind a login, so it is the same on every device.

## 1. Supabase (free)
1. Create a project at supabase.com.
2. SQL Editor: paste and run `supabase/schema.sql`.
3. Authentication > Users > Add user: your email and a password, tick "Auto Confirm User".
4. Authentication > Sign In / Providers: turn off "Allow new users to sign up" so only you can log in.
5. Project Settings > API: copy the Project URL and the `anon` public key.

## 2. Run locally
```
cp .env.example .env.local   # paste the URL and anon key
npm install
npm run dev
```
Sign in. If this browser has data from the old localStorage version, the app offers to import it.

## 3. Deploy: GitHub + Netlify
1. Push this folder to a GitHub repo (`.env.local` is git-ignored).
2. Netlify > Add new site > Import from Git. Build settings come from `netlify.toml` (`npm run build`, publish `out`).
3. Site configuration > Environment variables: add `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`, then trigger a deploy.

The anon key is meant to be public. Row Level Security in the schema is what keeps your data private.

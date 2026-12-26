# FOOTGOAL Web Push — one-time setup

1. Supabase > SQL Editor: run the SQL from FOOTGOAL Admin > Push notifications
   (creates `push_subscriptions` + `push_events` with RLS).
2. FOOTGOAL Admin > Push notifications > **Generate VAPID keys**.
   Copy the private key shown once.
3. Supabase > Edge Functions > Secrets, add:
   - `VAPID_PUBLIC_KEY` (from Admin > Push)
   - `VAPID_PRIVATE_KEY` (the copied private key — never commit it)
   - `PUSH_CRON_SECRET` (any long random text you invent)
4. Deploy this function (Supabase CLI, from the repo root):
   `supabase functions deploy push-sender --no-verify-jwt`
   (or paste `index.ts` into Supabase > Edge Functions > New function,
   name it `push-sender`, and turn **Verify JWT off**.)
5. Database > Extensions: enable `pg_cron` and `pg_net`, then run the
   commented cron SQL at the bottom of the Admin > Push SQL, replacing
   `YOUR_CRON_SECRET` with your `PUSH_CRON_SECRET` value. It calls the
   sender every minute; the first run only seeds event history so
   nobody is flooded with old alerts.
6. Sign in on FOOTGOAL, tap **Enable Notifications**, pick favourite
   teams — alerts then arrive in the phone panel even when closed.
   iPhone: install FOOTGOAL to the home screen first (iOS 16.4+).

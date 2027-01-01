// FOOTGOAL push-sender — Supabase Edge Function (Deno).
// Polls ESPN, detects match events, sends encrypted Web Push (VAPID)
// to subscribers whose favourite/followed teams are playing.
// Secrets (Supabase > Edge Functions > Secrets):
//   VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, PUSH_CRON_SECRET
//   VAPID_SUBJECT (optional, default mailto:josephbluetag@gmail.com)
// SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY are provided automatically.
// Deploy: supabase functions deploy push-sender --no-verify-jwt
// Cron: every minute via pg_cron + pg_net (SQL in Admin > Push).
// Each run loops checks every ~5s for ~55s, so closed-phone alerts
// are not delayed up to a full minute by the cron cadence alone.

const SUPABASE_URL = Deno.env.get("SUPABASE_URL") ?? "";
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
const VAPID_PUBLIC = Deno.env.get("VAPID_PUBLIC_KEY") ?? "";
const VAPID_PRIVATE = Deno.env.get("VAPID_PRIVATE_KEY") ?? "";
const VAPID_SUBJECT = Deno.env.get("VAPID_SUBJECT") ?? "mailto:josephbluetag@gmail.com";
const CRON_SECRET = Deno.env.get("PUSH_CRON_SECRET") ?? "";
const SITE = Deno.env.get("FOOTGOAL_SITE") ?? "https://footgoal.pages.dev";

const LEAGUES: [string, string][] = [
  ["eng.1", "Premier League"], ["uefa.champions", "Champions League"],
  ["esp.1", "LaLiga"], ["ger.1", "Bundesliga"], ["ita.1", "Serie A"],
  ["uefa.europa", "Europa League"], ["uefa.europa.conf", "Conference League"],
  ["fra.1", "Ligue 1"], ["fifa.world", "FIFA World Cup"], ["nga.1", "NPFL"],
  ["eng.fa", "FA Cup"], ["eng.2", "Championship"], ["caf.nations", "AFCON"],
];

const b64urlToBytes = (s: string) => {
  const pad = "=".repeat((4 - (s.length % 4)) % 4);
  const raw = atob((s + pad).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from([...raw].map((c) => c.charCodeAt(0)));
};
const bytesToB64url = (b: Uint8Array) =>
  btoa(String.fromCharCode(...b)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const enc = new TextEncoder();
const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim();
const teamMatch = (teams: string[], name: string) => {
  const n = norm(name);
  return teams.some((t) => { const tn = norm(t); return tn === n || (tn.length > 3 && (n.startsWith(tn) || tn.startsWith(n))); });
};

async function hkdf(ikm: Uint8Array, salt: Uint8Array, info: Uint8Array, len: number) {
  const key = await crypto.subtle.importKey("raw", ikm as BufferSource, "HKDF", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits(
    { name: "HKDF", hash: "SHA-256", salt: salt as BufferSource, info: info as BufferSource }, key, len * 8,
  );
  return new Uint8Array(bits);
}

async function vapidJwt(endpoint: string) {
  const pub = b64urlToBytes(VAPID_PUBLIC);
  const header = bytesToB64url(enc.encode(JSON.stringify({ typ: "JWT", alg: "ES256" })));
  const payload = bytesToB64url(enc.encode(JSON.stringify({
    aud: new URL(endpoint).origin,
    exp: Math.floor(Date.now() / 1000) + 12 * 3600,
    sub: VAPID_SUBJECT,
  })));
  const key = await crypto.subtle.importKey("jwk", {
    kty: "EC", crv: "P-256",
    x: bytesToB64url(pub.slice(1, 33)), y: bytesToB64url(pub.slice(33, 65)),
    d: VAPID_PRIVATE,
  }, { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
  const sig = new Uint8Array(await crypto.subtle.sign(
    { name: "ECDSA", hash: "SHA-256" }, key, enc.encode(`${header}.${payload}`),
  ));
  return `${header}.${payload}.${bytesToB64url(sig)}`;
}

// RFC 8291 aes128gcm payload encryption.
async function encryptPayload(sub: { keys: { p256dh: string; auth: string } }, payload: string) {
  const uaPublic = b64urlToBytes(sub.keys.p256dh);
  const authSecret = b64urlToBytes(sub.keys.auth);
  const asPair = await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]);
  const asPublic = new Uint8Array(await crypto.subtle.exportKey("raw", asPair.publicKey));
  const uaKey = await crypto.subtle.importKey("raw", uaPublic as BufferSource, { name: "ECDH", namedCurve: "P-256" }, false, []);
  const shared = new Uint8Array(await crypto.subtle.deriveBits({ name: "ECDH", public: uaKey }, asPair.privateKey, 256));
  const info = new Uint8Array([...enc.encode("WebPush: info\0"), ...uaPublic, ...asPublic]);
  const ikm = await hkdf(shared, authSecret, info, 32);
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const cek = await hkdf(ikm, salt, enc.encode("Content-Encoding: aes128gcm\0"), 16);
  const nonce = await hkdf(ikm, salt, enc.encode("Content-Encoding: nonce\0"), 12);
  const aesKey = await crypto.subtle.importKey("raw", cek as BufferSource, "AES-GCM", false, ["encrypt"]);
  const plain = new Uint8Array([...enc.encode(payload), 2]); // 0x02 = last-record delimiter
  const cipher = new Uint8Array(await crypto.subtle.encrypt(
    { name: "AES-GCM", iv: nonce as BufferSource }, aesKey, plain as BufferSource,
  ));
  const rs = new Uint8Array([0, 0, 16, 0]); // record size 4096
  return new Uint8Array([...salt, ...rs, asPublic.length, ...asPublic, ...cipher]);
}

type Sub = { endpoint: string; data: { keys: { p256dh: string; auth: string }; prefs: { enabled: boolean; events: Record<string, boolean>; teams: string[]; leagues: string[] } } };
async function sendPush(sub: Sub, msg: { title: string; body: string; url: string; tag: string }) {
  const body = await encryptPayload(sub.data, JSON.stringify(msg));
  const jwt = await vapidJwt(sub.endpoint);
  const res = await fetch(sub.endpoint, {
    method: "POST",
    headers: {
      Authorization: `vapid t=${jwt}, k=${VAPID_PUBLIC}`,
      "Content-Encoding": "aes128gcm",
      "Content-Type": "application/octet-stream",
      TTL: "3600", Urgency: "high", Topic: msg.tag.replace(/[^A-Za-z0-9_-]/g, "").slice(0, 32),
    },
    body: body as BufferSource,
  });
  return res.status;
}

const sbHeaders = { apikey: SERVICE_KEY, Authorization: `Bearer ${SERVICE_KEY}`, "Content-Type": "application/json" };
async function sbGet(path: string) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, { headers: sbHeaders });
  return res.ok ? await res.json() : [];
}
// Returns true only the first time an event key is seen (dedupe).
async function claimEvent(key: string, data: unknown): Promise<boolean> {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/push_events`, {
    method: "POST",
    headers: { ...sbHeaders, Prefer: "return=minimal" },
    body: JSON.stringify({ event_key: key, data }),
  });
  return res.status === 201;
}

type Ev = { key: string; type: string; title: string; body: string; url: string; league: string; teams: string[]; news?: boolean };

async function runOnce(fast = false) {
  const subs: Sub[] = await sbGet("push_subscriptions?select=endpoint,data&limit=5000");
  const active = subs.filter((s) => s.data?.prefs?.enabled !== false && s.data?.keys?.p256dh);
  const existing: unknown[] = await sbGet("push_events?select=id&limit=1");
  const seeding = existing.length === 0; // first run: record, don't flood
  const now = Date.now();
  const events: Ev[] = [];
  const watchedSummaries: { league: string; leagueName: string; id: string; home: string; away: string; score: string; state: string; start: number }[] = [];

  await Promise.all(LEAGUES.map(async ([code, leagueName]) => {
    try {
      const res = await fetch(`https://site.api.espn.com/apis/site/v2/sports/soccer/${code}/scoreboard?_=${Date.now()}`, { cache: "no-store", signal: AbortSignal.timeout(5000) });
      if (!res.ok) return;
      const data = await res.json();
      for (const e of data.events ?? []) {
        const comp = e.competitions?.[0];
        const home = comp?.competitors?.find((c: any) => c.homeAway === "home");
        const away = comp?.competitors?.find((c: any) => c.homeAway === "away");
        if (!home || !away) continue;
        const hn = home.team.displayName, an = away.team.displayName;
        const score = `${hn} ${home.score ?? 0} - ${away.score ?? 0} ${an}`;
        const state = e.status?.type?.state ?? "pre";
        const detail = e.status?.type?.detail ?? "";
        const start = new Date(e.date).getTime();
        const url = `/#/match/${code}/${e.id}/facts`;
        const base = { league: code, teams: [hn, an], url };
        const mins = (now - start) / 60000;
        if (state === "in" && mins >= 0 && mins <= 25) {
          events.push({ ...base, key: `${e.id}|kickoff`, type: "kickoff", title: "🏁 Kick-off!", body: `${score}\n${leagueName} | Live Match` });
        }
        if (/half/i.test(detail) && mins >= 35 && mins <= 80) {
          events.push({ ...base, key: `${e.id}|halfTime`, type: "halfTime", title: "⏸️ Half-time", body: `${score}\n${leagueName} | Half-time` });
        }
        if (state === "post" && mins >= 80 && mins <= 170) {
          events.push({ ...base, key: `${e.id}|fullTime`, type: "fullTime", title: "🏆 Full-time", body: `${score}\n${leagueName} | Full-time result` });
        }
        if (state === "in" || /half/i.test(detail)) {
          for (const d of comp.details ?? []) {
            const clock = d.clock?.displayValue ?? "";
            const player = d.athletesInvolved?.[0]?.displayName ?? "";
            const team = d.team?.id === home.team.id ? hn : an;
            const id = `${e.id}|${d.type?.id ?? d.type?.text}|${clock}|${player}`;
            if (d.scoringPlay) {
              events.push({ ...base, key: id, type: "goal", title: `${team} scores! ⚽`, body: `${score}\n${player ? `${player} has scored! ${clock}` : clock}\n${leagueName} | Live Match` });
            } else if (d.redCard) {
              events.push({ ...base, key: id, type: "redCard", title: `🔴 Red card — ${team}`, body: `${score}\n${player} ${clock}\n${leagueName} | Live Match` });
            } else if (d.yellowCard) {
              events.push({ ...base, key: id, type: "yellowCard", title: `🟨 Yellow card — ${team}`, body: `${score}\n${player} ${clock}\n${leagueName} | Live Match` });
            }
          }
          watchedSummaries.push({ league: code, leagueName, id: e.id, home: hn, away: an, score, state, start });
        } else if (state === "pre" && mins >= -80 && mins <= 0) {
          watchedSummaries.push({ league: code, leagueName, id: e.id, home: hn, away: an, score, state, start });
        }
      }
    } catch { /* league feed hiccup — next minute retries */ }
  }));

  // Substitutions / penalties / lineups from summaries of watched matches.
  const watched = fast ? [] : watchedSummaries.filter((m) =>
    active.some((s) => teamMatch(s.data.prefs.teams ?? [], m.home) || teamMatch(s.data.prefs.teams ?? [], m.away)
      || (s.data.prefs.leagues ?? []).includes(m.league)),
  ).slice(0, 24);
  await Promise.all(watched.map(async (m) => {
    try {
      const res = await fetch(`https://site.api.espn.com/apis/site/v2/sports/soccer/${m.league}/summary?event=${m.id}`, { cache: "no-store", signal: AbortSignal.timeout(5000) });
      if (!res.ok) return;
      const data = await res.json();
      const base = { league: m.league, teams: [m.home, m.away], url: `/#/match/${m.league}/${m.id}/facts` };
      if (m.state === "pre") {
        const starters = (data.rosters ?? []).reduce((n: number, r: any) => n + (r.roster ?? []).filter((p: any) => p.starter).length, 0);
        if (starters >= 20) {
          events.push({ ...base, key: `${m.id}|lineup`, type: "lineup", title: "📋 Starting lineups are out", body: `${m.home} vs ${m.away}\n${m.leagueName} | Tap to see the teams` });
        }
        return;
      }
      for (const k of data.keyEvents ?? []) {
        const text: string = k.text ?? "";
        const clock = k.clock?.displayValue ?? "";
        const id = `${m.id}|ke|${k.id ?? `${clock}|${text.slice(0, 60)}`}`;
        if (/substitution/i.test(text)) {
          events.push({ ...base, key: id, type: "substitution", title: "🔄 Substitution", body: `${m.score}\n${text} ${clock}\n${m.leagueName} | Live Match` });
        } else if (/penalty.*(miss|saved|wide|post|bar)/i.test(text) || /missed penalty/i.test(text)) {
          events.push({ ...base, key: id, type: "missedPenalty", title: "❌ Missed penalty!", body: `${m.score}\n${text} ${clock}\n${m.leagueName} | Live Match` });
        } else if (/penalty/i.test(text) && !/goal/i.test(text)) {
          events.push({ ...base, key: id, type: "penalty", title: "⚽ Penalty!", body: `${m.score}\n${text} ${clock}\n${m.leagueName} | Live Match` });
        }
      }
    } catch { /* ignore */ }
  }));

  // Breaking news (recent, clearly major headlines only).
  if (!fast) try {
    const res = await fetch("https://site.api.espn.com/apis/site/v2/sports/soccer/eng.1/news?limit=20", { cache: "no-store", signal: AbortSignal.timeout(5000) });
    if (res.ok) {
      const data = await res.json();
      for (const a of data.articles ?? []) {
        const published = new Date(a.published ?? 0).getTime();
        if (now - published > 45 * 60000) continue;
        const headline: string = a.headline ?? "";
        if (!/breaking|official|confirmed|signs|agrees|deal done|ruled out|injury blow|sacked|appointed/i.test(headline)) continue;
        events.push({
          key: `news|${a.id ?? headline}`, type: "breakingNews", news: true,
          title: "🚨 Breaking football news", body: headline, url: "/#/news", league: "eng.1", teams: [],
        });
      }
    }
  } catch { /* ignore */ }

  let sent = 0, claimed = 0;
  await Promise.all(events.map(async (ev) => {
    if (!(await claimEvent(ev.key, { type: ev.type, title: ev.title }))) return;
    claimed++;
    if (seeding) return;
    const targets = active.filter((s) => {
      const prefs = s.data.prefs;
      if (prefs.events?.[ev.type] === false) return false;
      if (ev.news) return true;
      return ev.teams.some((t) => teamMatch(prefs.teams ?? [], t)) || (prefs.leagues ?? []).includes(ev.league);
    });
    await Promise.all(targets.map(async (s) => {
      try {
        const status = await sendPush(s, { title: ev.title, body: ev.body, url: ev.url, tag: ev.key });
        if (status >= 200 && status < 300) sent++;
        if (status === 404 || status === 410) {
          await fetch(`${SUPABASE_URL}/rest/v1/push_subscriptions?endpoint=eq.${encodeURIComponent(s.endpoint)}`,
            { method: "DELETE", headers: sbHeaders });
        }
      } catch { /* one bad subscription never blocks the rest */ }
    }));
  }));
  return { ok: true, seeding, subscribers: active.length, events: events.length, claimed, sent };
}

Deno.serve(async (req) => {
  const secret = req.headers.get("x-push-secret") ?? "";
  const bearer = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (!CRON_SECRET || (secret !== CRON_SECRET && bearer !== SERVICE_KEY)) {
    return new Response(JSON.stringify({ error: "unauthorized" }), { status: 401 });
  }
  if (!VAPID_PUBLIC || !VAPID_PRIVATE) {
    return new Response(JSON.stringify({ error: "VAPID secrets not set" }), { status: 500 });
  }
  // Loop inside the minute: check every ~5s. Event claiming
  // dedupes across checks, so no duplicate alerts. Stop before the
  // next cron minute to avoid overlapping runs.
  const deadline = Date.now() + 55_000;
  let checks = 0, sent = 0, claimed = 0, last: Awaited<ReturnType<typeof runOnce>> | null = null;
  for (;;) {
    const cycleStart = Date.now();
    last = await runOnce(checks % 3 !== 0); // goal-fast cycles skip summaries/news
    checks++; sent += last.sent; claimed += last.claimed;
    const wait = Math.max(250, 5_000 - (Date.now() - cycleStart));
    if (Date.now() + wait > deadline) break;
    await new Promise((r) => setTimeout(r, wait));
  }
  return new Response(JSON.stringify({ ...last, checks, claimed, sent }),
    { headers: { "Content-Type": "application/json" } });
});

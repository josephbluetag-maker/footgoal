import { createFileRoute } from "@tanstack/react-router";
import { Fragment, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";

const DESCRIPTION =
  "FOOTGOAL — live football scores, fixtures, results and league tables. Premier League, La Liga, Serie A, Bundesliga, Ligue 1, Champions League and NPFL, updated every second while matches are live.";

/* Supabase: FOOTGOAL's own project (Google sign-in + tables live there).
   The repo .env VITE_SUPABASE_URL points at Lovable Cloud's project, so only
   trust the env URL when it is this project; otherwise use the fallback.
   Lovable rejects VITE_-prefixed secrets ("define in .env instead"), so the
   publishable anon key lives in .env as VITE_SUPABASE_ANON_KEY and, as a
   safety net if Lovable rewrites .env, as the fallback below. This is the
   public browser (publishable) key, safe to ship: row-level security and
   table grants decide what it can do. Never put the secret/service key here. */
const SB_ENV = (import.meta as unknown as { env?: Record<string, string | undefined> }).env ?? {};
const SUPABASE_FALLBACK_URL = "https://jjwzefxkdggatxugxlkn.supabase.co";
const SUPABASE_FALLBACK_ANON_KEY = "sb_publishable_wwDjvrweswZbD4AE2pk9GQ_B-dtmOmh";
const SB_ENV_URL = (SB_ENV.VITE_SUPABASE_URL ?? "").replace(/\/$/, "");
const SUPABASE_URL = SB_ENV_URL.includes("jjwzefxkdggatxugxlkn") ? SB_ENV_URL : SUPABASE_FALLBACK_URL;
const SUPABASE_ANON_KEY = SB_ENV.VITE_SUPABASE_ANON_KEY || SUPABASE_FALLBACK_ANON_KEY;
const SUPABASE_ON = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "FOOTGOAL — Live Football Scores" },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: "FOOTGOAL — Live Football Scores" },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "https://footgoal.pages.dev/" },
      { property: "og:image", content: "https://footgoal.pages.dev/icon-512.png" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: "FOOTGOAL — Live Football Scores" },
      { name: "twitter:description", content: DESCRIPTION },
      { name: "twitter:image", content: "https://footgoal.pages.dev/icon-512.png" },
    ],
    links: [{ rel: "canonical", href: "https://footgoal.pages.dev/" }],
  }),
  component: FootGoal,
});

type League = { code: string; name: string; country: string; flag: string; top?: boolean };
const LEAGUES: League[] = [
  { code: "eng.1", name: "Premier League", country: "England", flag: "🏴󠁧󠁢󠁥󠁮󠁧󠁿", top: true },
  { code: "uefa.champions", name: "Champions League", country: "Europe", flag: "⭐", top: true },
  { code: "esp.1", name: "LaLiga", country: "Spain", flag: "🇪🇸", top: true },
  { code: "ger.1", name: "Bundesliga", country: "Germany", flag: "🇩🇪", top: true },
  { code: "ita.1", name: "Serie A", country: "Italy", flag: "🇮🇹", top: true },
  { code: "uefa.europa", name: "Europa League", country: "Europe", flag: "🟠", top: true },
  { code: "uefa.europa.conf", name: "Conference League", country: "Europe", flag: "🟢", top: true },
  { code: "fra.1", name: "Ligue 1", country: "France", flag: "🇫🇷", top: true },
  { code: "fifa.world", name: "FIFA World Cup", country: "International", flag: "🏆", top: true },
  { code: "nga.1", name: "NPFL", country: "Nigeria", flag: "🇳🇬", top: true },
  { code: "eng.fa", name: "FA Cup", country: "England", flag: "🏴󠁧󠁢󠁥󠁮󠁧󠁿", top: true },
  { code: "eng.2", name: "Championship", country: "England", flag: "🏴󠁧󠁢󠁥󠁮󠁧󠁿", top: true },
  { code: "caf.nations", name: "AFCON", country: "Africa", flag: "🌍", top: true },
  { code: "eng.3", name: "League One", country: "England", flag: "🏴󠁧󠁢󠁥󠁮󠁧󠁿" },
  { code: "eng.4", name: "League Two", country: "England", flag: "🏴󠁧󠁢󠁥󠁮󠁧󠁿" },
  { code: "eng.league_cup", name: "League Cup", country: "England", flag: "🏴󠁧󠁢󠁥󠁮󠁧󠁿" },
  { code: "sco.1", name: "Scottish Premiership", country: "Scotland", flag: "🏴󠁧󠁢󠁳󠁣󠁴󠁿" },
  { code: "wal.1", name: "Welsh Premier League", country: "Wales", flag: "🏴󠁧󠁢󠁷󠁬󠁳󠁿" },
  { code: "nir.1", name: "Northern Irish Premiership", country: "Northern Ireland", flag: "🇬🇧" },
  { code: "irl.1", name: "Irish Premier Division", country: "Ireland", flag: "🇮🇪" },
  { code: "esp.2", name: "LaLiga 2", country: "Spain", flag: "🇪🇸" },
  { code: "ger.2", name: "2. Bundesliga", country: "Germany", flag: "🇩🇪" },
  { code: "ita.2", name: "Serie B", country: "Italy", flag: "🇮🇹" },
  { code: "fra.2", name: "Ligue 2", country: "France", flag: "🇫🇷" },
  { code: "ned.1", name: "Eredivisie", country: "Netherlands", flag: "🇳🇱" },
  { code: "por.1", name: "Primeira Liga", country: "Portugal", flag: "🇵🇹" },
  { code: "bel.1", name: "Belgian Pro League", country: "Belgium", flag: "🇧🇪" },
  { code: "tur.1", name: "Super Lig", country: "Turkey", flag: "🇹🇷" },
  { code: "gre.1", name: "Greek Super League", country: "Greece", flag: "🇬🇷" },
  { code: "aut.1", name: "Austrian Bundesliga", country: "Austria", flag: "🇦🇹" },
  { code: "sui.1", name: "Swiss Super League", country: "Switzerland", flag: "🇨🇭" },
  { code: "den.1", name: "Danish Superliga", country: "Denmark", flag: "🇩🇰" },
  { code: "nor.1", name: "Eliteserien", country: "Norway", flag: "🇳🇴" },
  { code: "swe.1", name: "Allsvenskan", country: "Sweden", flag: "🇸🇪" },
  { code: "fin.1", name: "Veikkausliiga", country: "Finland", flag: "🇫🇮" },
  { code: "cze.1", name: "Czech First League", country: "Czechia", flag: "🇨🇿" },
  { code: "rou.1", name: "Liga 1", country: "Romania", flag: "🇷🇴" },
  { code: "rus.1", name: "Russian Premier League", country: "Russia", flag: "🇷🇺" },
  { code: "uefa.nations", name: "UEFA Nations League", country: "Europe", flag: "🇪🇺" },
  { code: "uefa.euro", name: "UEFA Euro", country: "Europe", flag: "🇪🇺" },
  { code: "fifa.worldq.uefa", name: "World Cup Qualifying UEFA", country: "Europe", flag: "🌍" },
  { code: "caf.champions", name: "CAF Champions League", country: "Africa", flag: "🌍" },
  { code: "gha.1", name: "Ghana Premier League", country: "Ghana", flag: "🇬🇭" },
  { code: "rsa.1", name: "South African Premiership", country: "South Africa", flag: "🇿🇦" },
  { code: "usa.1", name: "MLS", country: "USA", flag: "🇺🇸" },
  { code: "mex.1", name: "Liga MX", country: "Mexico", flag: "🇲🇽" },
  { code: "crc.1", name: "Costa Rican Primera Division", country: "Costa Rica", flag: "🇨🇷" },
  { code: "hon.1", name: "Honduran Liga Nacional", country: "Honduras", flag: "🇭🇳" },
  { code: "bra.1", name: "Brazilian Serie A", country: "Brazil", flag: "🇧🇷" },
  { code: "arg.1", name: "Argentine Liga Profesional", country: "Argentina", flag: "🇦🇷" },
  { code: "col.1", name: "Colombian Primera A", country: "Colombia", flag: "🇨🇴" },
  { code: "chi.1", name: "Chilean Primera Division", country: "Chile", flag: "🇨🇱" },
  { code: "uru.1", name: "Uruguayan Primera Division", country: "Uruguay", flag: "🇺🇾" },
  { code: "per.1", name: "Peruvian Liga 1", country: "Peru", flag: "🇵🇪" },
  { code: "ecu.1", name: "Ecuador Serie A", country: "Ecuador", flag: "🇪🇨" },
  { code: "par.1", name: "Paraguayan Primera Division", country: "Paraguay", flag: "🇵🇾" },
  { code: "ksa.1", name: "Saudi Pro League", country: "Saudi Arabia", flag: "🇸🇦" },
  { code: "jpn.1", name: "J.League", country: "Japan", flag: "🇯🇵" },
  { code: "aus.1", name: "A-League Men", country: "Australia", flag: "🇦🇺" },
  { code: "ind.1", name: "Indian Super League", country: "India", flag: "🇮🇳" },
  { code: "chn.1", name: "Chinese Super League", country: "China", flag: "🇨🇳" },
];

type LeagueCode = string;
type Filter = "all" | "live" | "finished" | "upcoming" | "favorites" | "following" | "ontv";

type Team = { id?: string; name: string; logo?: string; score?: string; winner?: boolean };
type Goal = { minute: string; player: string; team: string; assist?: string; ownGoal?: boolean; penalty?: boolean };
type Alert = { id: number; kind: "goal" | "red" | "yellow" | "ft" | "whistle" | "kickoff" | "sub"; title: string; body: string };
type NotifEvent = "goal" | "missedPenalty" | "penalty" | "halfTime" | "fullTime" | "yellowCard" | "redCard" | "substitution" | "kickoff" | "lineup" | "breakingNews";
type Match = {
  id: string;
  eventId?: string;
  period?: number;
  statusName?: string;
  round?: string;
  league: LeagueCode;
  date: string;
  state: "pre" | "in" | "post";
  detail: string;
  clock?: string;
  clockSeconds?: number;
  clockReceivedAt?: number;
  home: Team;
  away: Team;
  venue?: string;
  broadcast?: string;
  goals: Goal[];
  yellowCards: Goal[];
  redCards: Goal[];
};
type Row = {
  pos: number;
  id?: string;
  name: string;
  logo?: string;
  p: string;
  w: string;
  d: string;
  l: string;
  gf: string;
  ga: string;
  gd: string;
  pts: string;
  form: string;
  live?: boolean;
  liveMine?: number;
  liveTheirs?: number;
  zone?: string;
  cleanSheets: string;
  xg?: string;
  xga?: string;
  home: { p: string; w: string; d: string; l: string; gf: string; ga: string } | null;
  away: { p: string; w: string; d: string; l: string; gf: string; ga: string } | null;
};
type Scorer = { id?: string; name: string; team: string; goals: string; headshot?: string; ref?: string };
type Article = {
  id: string;
  headline: string;
  description: string;
  image?: string;
  imageFallbacks?: string[];
  published: string;
  url: string;
  source?: string;
  category?: string;
  author?: string;
};
type ArticlePage = { article: Article; pool: Article[] };
type Transfer = {
  id: string;
  player: string;
  from: string;
  to: string;
  fee: string;
  type: "Permanent" | "Loan" | "Free";
  date: string;
  league: string; // LeagueCode or "all"
};
const KEY_TRANSFERS = "footgoal_transfers";
function loadTransfers(): Transfer[] {
  try {
    const raw = window.localStorage.getItem(KEY_TRANSFERS);
    const list = raw ? (JSON.parse(raw) as Transfer[]) : [];
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}
/* Seeded FOOTGOAL stories (our own words, no copied text or images).
   Admin news still shows above these; ESPN news follows. */
const SEED_NEWS: Article[] = [
  {
    id: "seed-live-today",
    headline: "Live football today on FOOTGOAL: scores, fixtures and tables in Nigeria time",
    description:
      "Follow today's matches live on FOOTGOAL — Premier League, Champions League, LaLiga, Bundesliga, Serie A, NPFL and more, with kickoff times in Nigeria time (WAT), goal alerts sharp sharp, lineups, tables and top scorers updated as the goals go in.",
    published: new Date().toISOString(),
    url: "",
    source: "FOOTGOAL",
    category: "FOOTGOAL",
  },
  {
    id: "seed-footgoal-live",
    headline: "FOOTGOAL goal alerts: never miss a goal, red card or full-time result",
    description:
      "Star your favourite matches and teams, pick your goal sound, and let FOOTGOAL alert you sharp sharp — live scores, fixtures, tables, player stats, transfers and news, all in Nigeria time. FOOTGOAL, Powered by JOETECH SOLUTIONS.",
    published: new Date().toISOString(),
    url: "",
    source: "FOOTGOAL",
    category: "FOOTGOAL",
  },
  {
    id: "seed-premier-league-table",
    headline: "Premier League table, top scorers and form — updated live on FOOTGOAL",
    description:
      "Check the live Premier League table as matches are played, with form, top scorers, assists and today's fixtures on FOOTGOAL — every goal reflected in the standings as it happens.",
    published: new Date().toISOString(),
    url: "",
    source: "FOOTGOAL",
    category: "Premier League",
  },
];
function mergeSeedNews(articles: Article[], leagueName?: string): Article[] {
  const seeds = leagueName
    ? SEED_NEWS.filter((a) => a.category === "FOOTGOAL" || a.category === leagueName)
    : SEED_NEWS;
  /* Seeded FOOTGOAL stories have no photo of their own, and putting them
     first made the featured slot a huge green placeholder. Real ESPN
     stories (with real photos) lead now; each seed borrows the photo of
     the closest-matching ESPN story so its picture shows too. */
  const usedImages = new Set<string>();
  const words = (t: string) =>
    new Set(t.toLowerCase().replace(/[^a-z0-9 ]/g, " ").split(/\s+/).filter((w) => w.length > 3));
  const enriched = seeds.map((seed) => {
    const seedWords = words(`${seed.headline} ${seed.description}`);
    let best: Article | undefined;
    let bestScore = -1;
    for (const a of articles) {
      if (!a.image || usedImages.has(a.image)) continue;
      let score = 0;
      for (const w of words(`${a.headline} ${a.description}`)) if (seedWords.has(w)) score += 1;
      if (score > bestScore) { bestScore = score; best = a; }
    }
    if (best?.image) usedImages.add(best.image);
    return best?.image
      ? { ...seed, image: best.image, imageFallbacks: best.imageFallbacks }
      : seed;
  });
  const seen = new Set<string>();
  const lead = articles.slice(0, 3);
  const rest = articles.slice(3);
  return [...lead, ...enriched, ...rest].filter((a) => {
    const key = a.headline.toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}
type LeagueTab =
  | "overview"
  | "table"
  | "fixtures"
  | "players"
  | "teams"
  | "transfers"
  | "seasons"
  | "news";

function ymd(d: Date): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}`;
}
function addDays(d: Date, n: number): Date {
  const c = new Date(d);
  c.setDate(c.getDate() + n);
  return c;
}
function fmtTime(iso: string): string {
  return new Date(iso).toLocaleTimeString("en-NG", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: "Africa/Lagos",
  });
}
function fmtDay(d: Date): string {
  return d.toLocaleDateString("en-NG", {
    weekday: "short",
    day: "numeric",
    month: "short",
    timeZone: "Africa/Lagos",
  });
}
function favKey(m: Match): string {
  return `${m.league}|${m.home.name}|${m.away.name}`;
}
function timeAgo(iso: string): string {
  const mins = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 60000));
  if (!Number.isFinite(mins)) return "";
  if (mins < 60) return `${Math.max(1, mins)} min ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs} hr${hrs === 1 ? "" : "s"} ago`;
  const days = Math.floor(hrs / 24);
  return `${days} day${days === 1 ? "" : "s"} ago`;
}
function leagueOf(code: LeagueCode) {
  return LEAGUES.find((l) => l.code === code) ?? LEAGUES[0];
}


/* FOOTGOAL news reader: stories open INSIDE FOOTGOAL. The feed only
   gives headline + short description (no full article body), so the
   reader is FOOTGOAL's own long-form write-up built only from those
   facts — never copied article text, never invented quotes/fees/dates.
   Visible source branding is removed everywhere: no "ESPN" pill,
   byline, headline prefix or "sources told …" phrase reaches visitors. */
function cleanNewsText(raw: unknown): string {
  let t = String(raw ?? "").trim();
  if (!t) return "";
  t = t.replace(/^ESPN\s+[^:]{0,40}:\s*/i, "");
  t = t.replace(/\s+[-–—]\s*sources$/i, "");
  t = t.replace(/\bsources (?:have )?told ESPN(?:'s\s+[A-Z][\w'-]+(?:\s+[A-Z][\w'-]+){0,2})?(?=\s+that\b)/gi, "reports say");
  t = t.replace(/,?\s*sources (?:have )?told ESPN(?:'s\s+[A-Z][\w'-]+(?:\s+[A-Z][\w'-]+){0,2})?/gi, "");
  t = t.replace(/\btold ESPN\b/gi, "said");
  t = t.replace(/\bESPN's\s+/gi, "");
  t = t.replace(/\bESPN\b/gi, "");
  t = t.replace(/\s+([,.;:!?])/g, "$1").replace(/\(\s*\)/g, "").replace(/\s{2,}/g, " ").trim();
  t = t.replace(/^[,;:.\-–—]\s*/, "");
  return t ? t.charAt(0).toUpperCase() + t.slice(1) : t;
}
function articleHeadline(a: Article): string { return cleanNewsText(a.headline) || "Football news"; }
function articleDescription(a: Article): string { return cleanNewsText(a.description); }
function articleAuthor(a: Article): string {
  const name = cleanNewsText(a.author ?? "");
  return name && !/^(espn|staff|reports?)$/i.test(name) ? name : "";
}
function articleCategory(a: Article): string {
  const c = cleanNewsText(a.category ?? "");
  return c && c.toLowerCase() !== "espn" ? c : "";
}
const NEWS_TEAMS = ["Arsenal","Chelsea","Liverpool","Manchester City","Manchester United","Tottenham Hotspur","Tottenham","Newcastle United","Aston Villa","West Ham United","Brighton","Fulham","Crystal Palace","Everton","Leeds United","Sunderland","Wolverhampton Wanderers","Bournemouth","Brentford","Nottingham Forest","Burnley","Real Madrid","Barcelona","Atlético Madrid","Bayern Munich","Borussia Dortmund","Paris Saint-Germain","Inter Milan","AC Milan","Juventus","Napoli","Super Eagles","Nigeria"];
function articleTeams(a: Article): string[] {
  const text = `${articleHeadline(a)} ${articleDescription(a)}`;
  return NEWS_TEAMS.filter((t) => new RegExp(`\\b${t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i").test(text)).slice(0, 3);
}
function buildArticleSections(a: Article): { heading: string; paragraphs: string[] }[] {
  const headline = articleHeadline(a);
  const description = articleDescription(a);
  const category = articleCategory(a);
  const teams = articleTeams(a);
  const teamText = teams.length ? teams.join(" and ") : "the clubs involved";
  const text = `${headline} ${description}`.toLowerCase();
  const isTransfer = /transfer|sign|deal|loan|bid|contract|join|move|target|interest|release clause/.test(text);
  const isInjury = /injur|fitness|return|ruled out|sidelined|recovery|hamstring|knee|ankle/.test(text);
  const isManager = /manager|head coach|sacked|appointed|boss|tactics|formation/.test(text);
  const isDiscipline = /\bban|banned|fine|fined|suspend|charge|punish|disciplin/.test(text);
  const lead = description || `${headline}. FOOTGOAL brings you the full picture on this story, what it means for ${teamText}, and what supporters should watch for next.`;
  const whatHappened = [
    lead,
    `The headline tells the main story — ${headline.charAt(0).toLowerCase()}${headline.slice(1)} — and it is already one of the talking points ${category ? `in ${category} ` : ""}today. For supporters of ${teamText}, this is the kind of development that can shape the mood around the club, the conversation in the dressing room and the questions asked at the next press conference.`,
    isTransfer
      ? `Transfer stories move quickly, and the details that matter most are the ones clubs confirm themselves: whether an agreement is reached, whether personal terms follow, and whether the player is registered in time to play. Until those steps are official, this remains a story to follow closely rather than a done deal to celebrate or fear.`
      : isInjury
        ? `Fitness news is rarely just about one match. A player's return affects selection, rotation and how much risk a manager can take with the rest of the squad, especially when fixtures come thick and fast. The next team-news update will say more than any rumour can.`
        : isManager
          ? `When the focus falls on the manager, every decision is judged twice: once for the result, and once for what it says about the direction of the team. Selection, tactics and the response of the senior players usually tell supporters whether a plan is taking hold.`
          : isDiscipline
            ? `Disciplinary stories carry weight beyond one headline because they touch trust inside a club: between players, staff and the people running the team. What happens next — an explanation, an appeal, or a change in behaviour — will matter as much as the decision itself.`
            : `Stories like this rarely stay small for long. They feed into selection debates, supporter reaction and the pressure that builds around a club between matches, which is why FOOTGOAL keeps following them as new details are confirmed.`,
  ];
  const whyItMatters = [
    isTransfer
      ? `For ${teamText}, squad planning is a balance between ambition and patience. One signing can lift a whole side, but the wrong move can block a young player's path and strain the wage bill for years. That is why the timing of this story matters: clubs that move early usually do so because they have identified a clear role, not because they are collecting names.`
      : isInjury
        ? `For ${teamText}, availability changes everything. A missing player forces a reshuffle, a returning player restores options, and either way the manager's hand is shown in the next starting eleven. Supporters will be watching the bench as closely as the pitch.`
        : isManager
          ? `For ${teamText}, belief is a real asset. Players run harder for a plan they trust, and supporters stay patient longer when they can see what the team is trying to become. This story tests that belief, one way or the other.`
          : `For ${teamText}, the wider picture is momentum. Football seasons turn on small swings in confidence, and stories off the pitch can lift or drain a squad just as surely as a result on it. How the club handles the next few days will be noticed.`,
    `There is also the supporter side of it. Fans do not only want the result on Saturday; they want to know their club is being run with a clear head. A story handled openly builds trust. A story left to rumour does the opposite, and that is where careful reporting — and patience — earns its keep.`,
  ];
  const whatNext = [
    isTransfer
      ? `What to watch next is simple: an official club announcement, the player being pictured with his new colours, and whether he is named in the next matchday squad. FOOTGOAL will update this story as soon as any of that is confirmed, and the live scores, tables and fixtures for ${teamText} are already waiting for you on the home page.`
      : isInjury
        ? `What to watch next is the next official team-news update and the matchday squad. If the player trains fully and travels with the team, the picture changes quickly. FOOTGOAL will bring you the confirmed lineups as soon as they drop, sharp sharp.`
        : `What to watch next is how ${teamText} respond on the pitch, because football always gives the final answer there. Team news, confirmed lineups, live scores and the table are all on FOOTGOAL, updated every second while matches are live.`,
    `Keep this page bookmarked and check back — FOOTGOAL follows every story through to its conclusion, with the goals, the tables and the transfer news in one place, in Nigeria time.`,
  ];
  return [
    { heading: "What happened", paragraphs: whatHappened },
    { heading: "Why it matters", paragraphs: whyItMatters },
    { heading: "What next", paragraphs: whatNext },
  ];
}
function relatedArticles(article: Article, pool: Article[], count: number): Article[] {
  const words = (t: string) => new Set(t.toLowerCase().replace(/[^a-z0-9 ]/g, " ").split(/\s+/).filter((w) => w.length > 3));
  const mine = words(`${articleHeadline(article)} ${articleDescription(article)} ${articleCategory(article)}`);
  const myTeams = new Set(articleTeams(article));
  const seen = new Set<string>([articleHeadline(article).toLowerCase()]);
  return pool
    .filter((a) => {
      const key = articleHeadline(a).toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .map((a) => {
      let score = a.image ? 2 : 0;
      for (const w of words(`${articleHeadline(a)} ${articleDescription(a)} ${articleCategory(a)}`)) if (mine.has(w)) score += 1;
      for (const t of articleTeams(a)) if (myTeams.has(t)) score += 4;
      return { a, score };
    })
    .sort((x, y) => y.score - x.score || y.a.published.localeCompare(x.a.published))
    .slice(0, count)
    .map((x) => x.a);
}

/* eslint-disable @typescript-eslint/no-explicit-any */
function parseMatches(data: any, league: LeagueCode, receivedAt: number = Date.now()): Match[] {
  const events: any[] = data?.events ?? [];
  return events.map((e) => {
    const comp = e.competitions?.[0] ?? {};
    const cs: any[] = comp.competitors ?? [];
    const mk = (c: any): Team => ({
      id: c?.team?.id ? String(c.team.id) : undefined,
      name: c?.team?.displayName ?? "TBC",
      logo: c?.team?.logo,
      score: c?.score,
      winner: c?.winner,
    });
    const goals: Goal[] = (comp.details ?? [])
      .filter((x: any) => x.scoringPlay)
      .map((x: any) => {
        const ownGoal = x.ownGoal === true || /own goal/i.test(String(x.type?.text ?? ""));
        return {
          minute: x.clock?.displayValue ?? "",
          player: x.athletesInvolved?.[0]?.displayName ?? "Goal",
          team: cs.find((c) => c.team?.id === x.team?.id)?.team?.displayName ?? "",
          assist: ownGoal ? undefined : x.athletesInvolved?.[1]?.displayName,
          ownGoal,
          penalty: x.penaltyKick === true || /penalty/i.test(String(x.type?.text ?? "")),
        };
      });
    const yellowCards: Goal[] = (comp.details ?? [])
      .filter((x: any) => x.yellowCard || /yellow card/i.test(String(x.type?.text ?? "")))
      .map((x: any) => ({
        minute: x.clock?.displayValue ?? "",
        player: x.athletesInvolved?.[0]?.displayName ?? "Player",
        team: cs.find((c) => c.team?.id === x.team?.id)?.team?.displayName ?? "",
      }));
    const redCards: Goal[] = (comp.details ?? [])
      .filter((x: any) => x.redCard || /red card/i.test(String(x.type?.text ?? "")))
      .map((x: any) => ({
        minute: x.clock?.displayValue ?? "",
        player: x.athletesInvolved?.[0]?.displayName ?? "Player",
        team: cs.find((c) => c.team?.id === x.team?.id)?.team?.displayName ?? "",
      }));
    return {
      id: `${league}-${String(e.id)}`,
      eventId: String(e.id),
      period: e.status?.period,
      statusName: e.status?.type?.name,
      round: comp.notes?.[0]?.headline ?? e.season?.slug?.replace(/-/g, " "),
      league,
      date: e.date,
      state: e.status?.type?.state ?? "pre",
      detail: e.status?.type?.shortDetail ?? e.status?.type?.detail ?? "",
      clock: e.status?.displayClock,
      clockSeconds: typeof e.status?.clock === "number" ? e.status.clock : undefined,
      clockReceivedAt: receivedAt,
      home: mk(cs.find((c) => c.homeAway === "home") ?? cs[0]),
      away: mk(cs.find((c) => c.homeAway === "away") ?? cs[1]),
      venue: comp.venue?.fullName,
      broadcast: [...new Set([...(comp.geoBroadcasts ?? []), ...(comp.broadcasts ?? [])].map((b: any) => String(b?.media?.shortName ?? b?.media?.name ?? b?.names?.[0] ?? b?.name ?? "")).filter(Boolean))].join(", ") || undefined,
      goals,
      yellowCards,
      redCards,
    };
  });
}
function parseStandings(data: any): Row[] {
  const groups: any[] = data?.children?.length ? data.children : [data];
  const entries: any[] = groups.flatMap((g: any) => g?.standings?.entries ?? []);
  return entries.map((en, i) => {
    const raw = (n: string) => en.stats?.find((x: any) => x.name === n)?.displayValue;
    const stat = (n: string) => String(raw(n) ?? "-");
    const split = (prefix: string) => {
      const w = raw(`${prefix}Wins`);
      if (w === undefined) return null;
      return {
        p: String(raw(`${prefix}GamesPlayed`) ?? "-"),
        w: String(w),
        d: String(raw(`${prefix}Ties`) ?? "-"),
        l: String(raw(`${prefix}Losses`) ?? "-"),
        gf: String(raw(`${prefix}PointsFor`) ?? "-"),
        ga: String(raw(`${prefix}PointsAgainst`) ?? "-"),
      };
    };
    const formRaw = String(raw("form") ?? raw("overall") ?? "");
    const num = (n: string) => { const v = Number(raw(n)); return Number.isFinite(v) ? v : NaN; };
    const playedN = num("gamesPlayed") || 0;
    const gfN = num("pointsFor") || 0;
    const gaN = num("pointsAgainst") || 0;
    const realXg = [num("expectedGoals"), num("xGoals"), num("expectedGoalsFor")].find((v) => Number.isFinite(v));
    const realXga = [num("expectedGoalsAgainst"), num("xGoalsAgainst")].find((v) => Number.isFinite(v));
    // FOOTGOAL xG estimate when ESPN publishes no xG: goals regressed
    // toward a league-average scoring rate over games played.
    const xgEst = realXg !== undefined ? realXg : gfN * 0.82 + playedN * 0.24;
    const xgaEst = realXga !== undefined ? realXga : gaN * 0.82 + playedN * 0.24;
    return {
      pos: i + 1,
      id: en.team?.id ? String(en.team.id) : undefined,
      name: en.team?.displayName ?? "",
      logo: en.team?.logos?.[0]?.href,
      p: stat("gamesPlayed"),
      w: stat("wins"),
      d: stat("ties"),
      l: stat("losses"),
      gf: stat("pointsFor"),
      ga: stat("pointsAgainst"),
      gd: stat("pointDifferential"),
      pts: stat("points"),
      form: /^[WDL]+$/i.test(formRaw.trim()) ? formRaw.trim().toUpperCase().slice(-5) : "",
      zone: en.note?.description ? String(en.note.description) : undefined,
      cleanSheets: String(raw("cleanSheets") ?? raw("shutouts") ?? "-"),
      xg: xgEst.toFixed(2),
      xga: xgaEst.toFixed(2),
      home: split("home"),
      away: split("away"),
    };
  });
}
/* Home/Away table splits. ESPN's soccer standings usually publish no
   home/away split stats (the old dropdown options were disabled and the
   Away table came out empty), so compute the split from this season's
   results: each team's most recent `p` finished matches (p = played in
   the standings) are exactly its current-season games, whatever month
   the league's season starts. Falls back to a standings split when the
   feed does publish one and no results are loaded yet. */
function splitTableRows(rows: Row[], matches: Match[], split: "home" | "away"): Row[] {
  const finished = matches
    .filter((m) => m.state === "post" && m.home.score !== undefined && m.away.score !== undefined)
    .sort((a, b) => b.date.localeCompare(a.date));
  return rows
    .map((r) => {
      const key = normTeam(r.name);
      const played = Number(r.p) || 0;
      const mine = finished
        .filter((m) => normTeam(m.home.name) === key || normTeam(m.away.name) === key)
        .slice(0, played);
      const venueGames = mine.filter((m) =>
        split === "home" ? normTeam(m.home.name) === key : normTeam(m.away.name) === key,
      );
      if (venueGames.length === 0 && mine.length === 0) {
        const sp = split === "home" ? r.home : r.away;
        if (!sp) return { ...r, p: "0", w: "0", d: "0", l: "0", gf: "0", ga: "0", gd: "0", pts: "0" };
        const gd = Number(sp.gf || 0) - Number(sp.ga || 0);
        return { ...r, p: sp.p, w: sp.w, d: sp.d, l: sp.l, gf: sp.gf, ga: sp.ga, gd: String(gd), pts: String(Number(sp.w || 0) * 3 + Number(sp.d || 0)) };
      }
      let w = 0, d = 0, l = 0, gf = 0, ga = 0;
      for (const m of venueGames) {
        const isHome = normTeam(m.home.name) === key;
        const f = Number(isHome ? m.home.score : m.away.score) || 0;
        const a = Number(isHome ? m.away.score : m.home.score) || 0;
        gf += f; ga += a;
        if (f > a) w++; else if (f === a) d++; else l++;
      }
      return {
        ...r,
        p: String(venueGames.length), w: String(w), d: String(d), l: String(l),
        gf: String(gf), ga: String(ga), gd: String(gf - ga), pts: String(w * 3 + d),
      };
    })
    .sort((a, b) => Number(b.pts) - Number(a.pts) || Number(b.gd) - Number(a.gd) || Number(b.gf) - Number(a.gf) || a.name.localeCompare(b.name))
    .map((r, i) => ({ ...r, pos: i + 1 }));
}
function parseLeaders(data: any): { goals: Scorer[]; assists: Scorer[] } {
  // ESPN nests leader categories differently per endpoint
  // (categories / leaders.categories / bare array, category names
  // goals, goalAssists, assists...). Collect every labelled
  // category object anywhere in the payload.
  const cats: any[] = [];
  const walk = (node: any, depth: number) => {
    if (!node || typeof node !== "object" || depth > 5) return;
    if (Array.isArray(node)) { for (const x of node) walk(x, depth + 1); return; }
    const label = String(node.name ?? node.displayName ?? node.abbreviation ?? "");
    const rows = node.leaders ?? node.entries ?? node.athletes;
    if (label && Array.isArray(rows) && rows.length > 0) cats.push(node);
    for (const v of Object.values(node)) walk(v, depth + 1);
  };
  walk(data, 0);
  const pick = (re: RegExp, exclude?: RegExp): Scorer[] => {
    const cat = cats.find((c) => {
      const label = String(c?.name ?? c?.displayName ?? c?.abbreviation ?? c?.shortDisplayName ?? "");
      return re.test(label) && !(exclude && exclude.test(label));
    });
    const leaders: any[] = cat?.leaders ?? cat?.entries ?? cat?.athletes ?? [];
    return leaders
      .map((l) => {
        const athlete = l.athlete ?? l.player ?? {};
        const statRows: any[] = [...(l.statistics ?? []), ...(l.stats ?? [])];
        const statHit = statRows.find((x: any) => /assist|goal/i.test(String(x?.name ?? x?.displayName ?? "")));
        const value =
          l.displayValue ?? l.value ?? statHit?.displayValue ?? statHit?.value ??
          l.statistics?.[0]?.displayValue ?? l.stats?.[0]?.displayValue ?? "";
        return {
          name: String(athlete.displayName ?? athlete.shortName ?? l.displayName ?? l.name ?? ""),
          team: String(
            athlete.team?.displayName ?? athlete.team?.name ?? l.team?.displayName ?? l.team?.name ?? l.athleteTeam?.displayName ?? "",
          ),
          goals: String(value).replace(/[^0-9.]/g, "") || String(value),
          headshot: athlete.headshot?.href ?? athlete.headshot,
          id: athlete.id ? String(athlete.id) : (typeof athlete.$ref === "string" ? athlete.$ref.match(/athletes\/(\d+)/)?.[1] : undefined),
          ref: typeof athlete.$ref === "string" ? athlete.$ref : undefined,
        };
      })
      .filter((x) => x.name || x.ref)
      .sort((a, b) => Number(b.goals || 0) - Number(a.goals || 0))
      .slice(0, 25);
  };
  return {
    goals: pick(/goal/i, /assist|against|conceded|difference/i),
    assists: pick(/assist/i),
  };
}
/* ESPN news images: the array mixes big photos with tiny headshots/logos,
   so pick the largest real photo instead of blindly taking images[0]
   (that was why pictures looked blurry / wrong). Normalise protocol-
   relative and http URLs, and ask ESPN's CDN combiner for a sharp
   16:9 crop when the source is an ESPN photo. */
function cleanImageUrl(raw: unknown): string | undefined {
  if (typeof raw !== "string") return undefined;
  let u = raw.trim();
  if (!u) return undefined;
  if (u.startsWith("//")) u = `https:${u}`;
  if (u.startsWith("http://")) u = `https://${u.slice(7)}`;
  return /^https:\/\//i.test(u) ? u : undefined;
}
function espnSized(url: string): string {
  try {
    const parsed = new URL(url);
    if (
      parsed.hostname.endsWith("espncdn.com") &&
      parsed.pathname.startsWith("/photo/") &&
      !parsed.searchParams.has("w")
    ) {
      return `https://a.espncdn.com/combiner/i?img=${encodeURIComponent(parsed.pathname)}&w=960&h=540&scale=crop&location=origin`;
    }
  } catch {
    /* keep original */
  }
  return url;
}
function rankedNewsImages(a: any): string[] {
  const pool: any[] = [
    ...(Array.isArray(a?.images) ? a.images : []),
    ...(a?.image ? [a.image] : []),
    ...(a?.thumbnail ? [a.thumbnail] : []),
    ...(Array.isArray(a?.media) ? a.media : []),
  ];
  const candidates = pool
    .map((im) => {
      const url = cleanImageUrl(
        typeof im === "string" ? im : (im?.url ?? im?.href ?? im?.src),
      );
      if (!url) return null;
      const width = Number(im?.width ?? 0) || 0;
      const height = Number(im?.height ?? 0) || 0;
      const label = `${im?.name ?? ""} ${im?.type ?? ""} ${url}`.toLowerCase();
      const tiny = /headshot|logo|icon|avatar|badge/.test(label);
      const landscape = width > 0 && height > 0 ? width / height : 1.6;
      // Prefer large landscape photos; demote tiny headshots/logos hard.
      const score =
        (width * height || width * 600 || 300000) *
        (tiny ? 0.01 : 1) *
        (landscape >= 1.2 ? 1.5 : landscape < 0.8 ? 0.4 : 1);
      return { url, score };
    })
    .filter((x): x is { url: string; score: number } => Boolean(x))
    .sort((x, y) => y.score - x.score);
  const out: string[] = [];
  for (const c of candidates) {
    const sized = espnSized(c.url);
    if (!out.includes(sized)) out.push(sized);
    // Original photo URL as a fallback if the CDN combiner ever fails.
    if (!out.includes(c.url)) out.push(c.url);
    if (out.length >= 6) break;
  }
  return out;
}
function bestNewsImage(a: any): string | undefined {
  return rankedNewsImages(a)[0];
}
function parseNews(data: any): Article[] {
  const articles: any[] = data?.articles ?? data?.news ?? [];
  return articles
    .map((a, i) => {
      const cats: any[] = Array.isArray(a.categories) ? a.categories : [];
      const category = cats
        .map((c) => cleanNewsText(typeof c === "string" ? c : (c?.description ?? c?.name ?? c?.type ?? "")))
        .find((c) => c && !/^(soccer|football|news|story)$/i.test(c));
      return {
        id: String(a.id ?? i),
        headline: cleanNewsText(a.headline ?? a.title ?? ""),
        description: cleanNewsText(a.description ?? ""),
        image: rankedNewsImages(a)[0],
        imageFallbacks: rankedNewsImages(a).slice(1),
        published: String(a.published ?? a.lastModified ?? ""),
        /* External link kept internal only — never rendered. News
           opens inside FOOTGOAL (NewsReader), not another website. */
        url: String(a.links?.web?.href ?? a.link ?? ""),
        author: cleanNewsText(a.byline ?? a.author ?? "") || undefined,
        category: category || undefined,
      };
    })
    .filter((a) => a.headline);
}
async function fetchNews(code?: LeagueCode): Promise<Article[]> {
  /* ?limit=50 matters: ESPN's default news response is only ~6 stories,
     and the general soccer/news endpoint now 404s. League endpoints
     return 50 stories, essentially all with real header photos. */
  const codes = code
    ? [...new Set([code, "eng.1" as LeagueCode])]
    : (["eng.1", "uefa.champions", "nga.1"] as LeagueCode[]);
  const urls = codes.map(
    (c) => `https://site.api.espn.com/apis/site/v2/sports/soccer/${c}/news?limit=50`,
  );
  const results = await Promise.allSettled(
    urls.map(async (u) => {
      const r = await fetch(u);
      if (!r.ok) throw new Error(String(r.status));
      return parseNews(await r.json());
    }),
  );
  const seen = new Set<string>();
  const out: Article[] = [];
  for (const r of results) {
    if (r.status !== "fulfilled") continue;
    for (const a of r.value) {
      const key = a.headline.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        out.push(a);
      }
    }
  }
  return out.sort((a, b) => b.published.localeCompare(a.published));
}
/* Automatic confirmed transfers (user 2026-12-29: ALL automatic,
   no manual Admin entry). League-only ESPN news (fetchNews mixes
   in eng.1, which would leak Premier League deals into other
   leagues), classified CONFIRMED only on strong official language
   in the headline. Rumours/linked/talks/personal-terms/contract
   extensions never count as confirmed transfers. */
async function fetchLeagueNewsOnly(code: LeagueCode): Promise<Article[]> {
  const r = await fetch(`https://site.api.espn.com/apis/site/v2/sports/soccer/${code}/news?limit=50`, { cache: "no-store" });
  if (!r.ok) throw new Error(String(r.status));
  return parseNews(await r.json()).sort((a, b) => b.published.localeCompare(a.published));
}
function isConfirmedTransferArticle(a: Article): boolean {
  const head = ` ${a.headline.toLowerCase()} `;
  const text = `${a.headline} ${a.description}`.toLowerCase();
  if (/rumou?r|linked|interested|in talks|talks over|bid rejected|rejected bid|personal terms|set to sign|set to join|close to (signing|joining|a move)|nearing|expected to sign|target|eyeing|considering|contract extension|new contract|new deal|signs new|signed a new|extends? (his |her )?contract|manager|head coach|sacked|appointed/.test(head)) return false;
  if (/\b(could|may|might)\b/.test(head)) return false;
  const strong =
    /\bconfirmed\b[^.]*\b(signing|transfer|deal|move|join)/.test(head) ||
    /\b(transfer|signing|deal|move)\b[^.]*\bconfirmed\b/.test(head) ||
    /\bconfirm(s|ed)?\b[^.]*\b(signing|transfer|deal|move)/.test(head) ||
    /\bofficial(ly)?\b[^.]*\b(sign|join|complete|announce)/.test(head) ||
    /\bannounce[sd]? signing\b/.test(head) ||
    /\bsigning of\b/.test(head) ||
    /\b(signs|signed)\b/.test(head) ||
    /\b(joins|joined)\b/.test(head) ||
    /\bcompletes? (move|transfer|switch|loan)\b/.test(head) ||
    /\bseals? (move|transfer|switch)\b/.test(head) ||
    /\bdeal done\b/.test(head);
  if (!strong) return false;
  // Headline must be about a player move, not a match/result story.
  return /sign|join|transfer|move|switch|loan|deal/.test(text);
}
function autoConfirmedTransfers(articles: Article[]): Article[] {
  const seen = new Set<string>();
  const out: Article[] = [];
  for (const a of [...articles].sort((x, y) => y.published.localeCompare(x.published))) {
    if (!isConfirmedTransferArticle(a)) continue;
    const key = a.headline.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(a);
    if (out.length >= 20) break;
  }
  return out;
}

/* --- Form (last 5) computed by FOOTGOAL ---
   ESPN standings carries no usable form field, so we derive W/D/L from
   completed scoreboard results ourselves. */
type FootgoalPrefs = { theme: string; language: string; currency: string; odds: string; temperature: string; distance: string };
const DEFAULT_PREFS: FootgoalPrefs = { theme: "light", language: "English", currency: "NGN ₦", odds: "Decimal", temperature: "°C", distance: "km" };
function loadPrefs(): FootgoalPrefs {
  try {
    if (typeof window === "undefined") return DEFAULT_PREFS;
    const saved = { ...DEFAULT_PREFS, ...(JSON.parse(window.localStorage.getItem("footgoal-prefs") ?? "{}") as Partial<FootgoalPrefs>) };
    // Only a real explicit choice counts; anything else falls back to light.
    if (!["light", "dark", "system"].includes(saved.theme)) saved.theme = "light";
    return saved;
  } catch { return DEFAULT_PREFS; }
}
function applyThemeToDocument(dark: boolean) {
  try {
    document.documentElement.dataset.footgoalTheme = dark ? "dark" : "light";
    document.documentElement.style.colorScheme = dark ? "dark" : "light";
    document.documentElement.style.background = dark ? "#0b1220" : "#f4f4f5";
    if (document.body) document.body.style.background = dark ? "#0b1220" : "#f4f4f5";
  } catch { /* ignore */ }
}
function convertWeather(text: string, prefs: FootgoalPrefs): string {
  let out = text;
  if (prefs.temperature === "°F") {
    out = out.replace(/(-?\d+(?:\.\d+)?)\s*°C/g, (_m, n) => `${Math.round(Number(n) * 9 / 5 + 32)}°F`)
             .replace(/(-?\d+(?:\.\d+)?)\s*°(?!F)/g, (_m, n) => `${Math.round(Number(n) * 9 / 5 + 32)}°F`);
  } else {
    out = out.replace(/(-?\d+(?:\.\d+)?)\s*°(?!C|F)/g, "$1°C");
  }
  if (prefs.distance === "miles") {
    out = out.replace(/(\d+(?:\.\d+)?)\s*km\/h/g, (_m, n) => `${Math.round(Number(n) * 0.621371)} mph`)
             .replace(/(\d+(?:\.\d+)?)\s*km(?!\/)/g, (_m, n) => `${(Number(n) * 0.621371).toFixed(1)} mi`);
  }
  return out;
}
function normTeam(name: string): string {
  return String(name ?? "")
    .toLowerCase()
    .replace(/\b(football club|fc|afc|cf|sc)\b/g, " ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(/\s+/g, " ");
}
/* Coach names: ESPN summary often omits coach (verified Ipswich/Chelsea
   2026-12-30: rosters have no coach; roster coach list is historical,
   e.g. Chelsea Mourinho/Benitez -- never use it). Real current manager
   comes from the club's Wikipedia infobox (manager/head coach), cached
   3 days. Sone Aluko (Ipswich) / Xabi Alonso (Chelsea) verified there. */
function coachNameOf(v: any): string {
  if (!v) return "";
  if (typeof v === "string") return v.trim();
  if (Array.isArray(v)) {
    const head = v.find((c: any) => /head|manager/i.test(String(c?.role ?? c?.position?.name ?? c?.title ?? "")));
    return coachNameOf(head ?? v.find((c: any) => coachNameOf(c)));
  }
  return String(v.displayName ?? v.fullName ?? v.name ?? [v.firstName, v.lastName].filter(Boolean).join(" ") ?? "").trim();
}
/* Bundled current coaches (verified from club Wikipedia infoboxes
   2026-12-30, major leagues) so coach names show instantly and
   always, even if Wikipedia is slow/blocked on the visitor's
   network. fetchTeamCoach still refreshes from Wikipedia and
   overrides this when it finds a newer name. */
const BUNDLED_COACHES: Record<string, string> = {
  "1 union berlin": "Jess Thorup",
  "aberdeen": "Mario Frick",
  "abia warriors": "Imama Amapakabo",
  "ac milan": "Ruben Amorim",
  "acad mico de viseu": "Bruno Pinheiro",
  "ado den haag": "Maurice Steijn",
  "aj auxerre": "Will Still",
  "ajax amsterdam": "Roger De Sa",
  "alanyaspor": "Uğur Uçar",
  "alav s": "Quique Sánchez Flores",
  "aldosivi": "Israel Damonte",
  "alverca": "Sérgio Ferreira",
  "am rica": "Guillermo Almada",
  "amazulu": "Arthur Zwane",
  "anderlecht": "Vítor Bruno",
  "angers": "Stéphane Gilli",
  "antwerp": "Marvin Compper",
  "argentinos juniors": "Nicolás Diez",
  "arouca": "Vítor Severino",
  "arsenal": "Mikel Arteta",
  "as monaco": "Filipe Luís",
  "as roma": "Gian Piero Gasperini",
  "aston villa": "Unai Emery",
  "atalanta": "Maurizio Sarri",
  "athletic bilbao": "Edin Terzić",
  "athletic club": "Edin Terzić",
  "athletico pr": "Odair Hellmann",
  "atl tico de san luis": "Diego Mejía",
  "atl tico madrid": "Diego Simeone",
  "atl tico mg": "Eduardo Domínguez",
  "atl tico tucum n": "Miguel Abbondándolo",
  "atlanta united": "Gerardo Martino",
  "atlante": "Miguel Herrera",
  "atlas": "Hernán Crespo",
  "atletico": "Diego Simeone",
  "augsburg": "Manuel Baum",
  "austin": "Jim Curtin",
  "az alkmaar": "Lee-Roy Echteld",
  "bahia": "Rogério Ceni",
  "banfield": "Pedro Troglio",
  "barau": "Dominic Iorfa",
  "barcelona": "Hansi Flick",
  "barracas central": "Damián Ayude",
  "bayelsa united": "Ngozi Elechi",
  "bayer leverkusen": "Carles Martínez Novell",
  "bayern munich": "Vincent Kompany",
  "belgrano c rdoba": "Ricardo Zielinski",
  "bendel insurance": "Greg Ikhenoba",
  "benfica": "Marco Silva",
  "besiktas": "Vincenzo Italiano",
  "boca juniors": "Rodolfo Arruabarrena",
  "bologna": "Raffaele Palladino",
  "borussia dortmund": "Niko Kovač",
  "borussia m nchengladbach": "Alexander Blessin",
  "botafogo": "Paulo Pezzolano",
  "bournemouth": "Marco Rose",
  "braga": "Franclim Carvalho",
  "brentford": "Keith Andrews",
  "brest": "Julien Lachuer",
  "brighton": "Fabian Hürzeler",
  "brighton hove albion": "Fabian Hürzeler",
  "c d nacional": "Alexandre Santos",
  "cagliari": "Fabio Pisacane",
  "cambuur": "Johan Plat",
  "casa pia": "Filipe Coelho",
  "caykur rizespor": "Recep Uçar",
  "celta vigo": "Claudio Giráldez",
  "celtic": "Martin O'Neill",
  "central c rdoba santiago del estero": "Sebastián Domínguez",
  "cercle brugge ksv": "Pedro Caixinha",
  "chapecoense": "Vinícius Bergantin",
  "charlotte": "Dean Smith",
  "chelsea": "Xabi Alonso",
  "chicago fire": "Gregg Berhalter",
  "chippa united": "Vusumuzi Vilakazi",
  "cincinnati": "Pat Noonan",
  "club brugge": "Ivan Leko",
  "cologne": "René Wagner",
  "colorado rapids": "Matt Wells",
  "columbus crew": "Laurent Courtois",
  "como": "Cesc Fàbregas",
  "corinthians": "Clarence Seedorf",
  "coritiba": "Guila Bossle",
  "coventry city": "Frank Lampard",
  "cruz azul": "Joel Huiqui",
  "cruzeiro": "Artur Jorge",
  "crystal palace": "Thomas Frank",
  "d c united": "Óscar Pareja",
  "dallas": "Eric Quill",
  "defensa y justicia": "Julio Vaccari",
  "deportivo": "Antonio Hidalgo",
  "deportivo riestra": "Guillermo Duró",
  "dundee": "David Longwell",
  "dundee united": "Jim Goodwin",
  "eintracht frankfurt": "Adi Hütter",
  "el kanemi warriors": "Kabir Dogo",
  "elche": "Eduardo Coudet",
  "enyimba": "Deutsch Detchoua Gustave Emmanuel",
  "erzurum bb": "Serkan Özbalta",
  "espanyol": "Eder Sarabia",
  "estoril": "Leandro Pires",
  "estrela": "Águas da Silva",
  "estudiantes de la plata": "Alexander Medina",
  "estudiantes de r o cuarto": "Rubén Forestello",
  "everton": "David Moyes",
  "excelsior": "Ruben den Uil",
  "eyupspor": "Mustafa Dalcı",
  "falkirk": "John McGlynn",
  "fenerbahce": "Emre Belözoğlu",
  "feyenoord rotterdam": "Pascal Jansen",
  "fiorentina": "Paolo Vanoli",
  "flamengo": "Joaquín Papa",
  "fortuna sittard": "Danny Buijs",
  "freiburg": "Julian Schuster",
  "frosinone": "Massimiliano Alvini",
  "fulham": "Álvaro Arbeloa",
  "galatasaray": "Okan Buruk",
  "gaziantep fk": "Volkan Demirel",
  "genclerbirligi": "Çağdaş Atan",
  "genoa": "Daniele De Rossi",
  "getafe": "José Bordalás",
  "gil vicente": "Luís Pinto",
  "gimnasia la plata": "Ariel Pereyra",
  "gimnasia mendoza": "Luca Marcogiuseppe",
  "go ahead eagles": "Joseph Oosting",
  "golden arrows": "Manqoba Mngqithi",
  "goztepe": "Stanimir Stoilov",
  "gr mio": "Renato Portaluppi",
  "groningen": "Dick Lukkien",
  "guadalajara": "Gabriel Milito",
  "hamburg sv": "Merlin Polzin",
  "heart of midlothian": "Wouter Vrancken",
  "heerenveen": "Robin Veldman",
  "hibernian": "Marink Reedijk",
  "houston dynamo": "Ben Olsen",
  "hull city": "Sergej Jakirović",
  "hurac n": "Matías Biscay",
  "ikorodu city": "Ali Kandil",
  "independiente": "Gustavo Álvarez",
  "independiente rivadavia": "Rubén Peracca",
  "instituto c rdoba": "Diego Flores",
  "inter": "Cristian Chivu",
  "inter miami": "Kily González",
  "internacional": "Jair Ventura",
  "internazionale": "Cristian Chivu",
  "ipswich town": "Sone Aluko",
  "ju rez": "Gustavo Lema",
  "juventus": "Luciano Spalletti",
  "kaa gent": "Rik De Mil",
  "kaizer chiefs": "Fernando Da Cruz",
  "kano pillars": "Daniel Ogunmodede",
  "kasimpasa": "Alfred Schreuder",
  "katsina united": "Henry Makinwa",
  "kilmarnock": "David Gray",
  "kocaelispor": "Besim Durmuş",
  "konyaspor": "Can Sevim",
  "kruger united": "Abraham Mongoya",
  "kun khalifat": "Dominic Iorfa",
  "kv kortrijk": "Christophe Lepoint",
  "kv mechelen": "Bernd Hollerbach",
  "kvc westerlo": "Yoni Buyens",
  "kwara united": "Tunde Sanni",
  "la galaxy": "Greg Vanney",
  "lafc": "Olaf Janßen",
  "lan s": "Mauricio Pellegrino",
  "lazio": "Gennaro Gattuso",
  "le havre ac": "Valérien Ismaël",
  "le mans": "Patrick Videira",
  "le n": "Javier Gandolfi",
  "lecce": "Antonio Calabro",
  "leeds united": "Daniel Farke",
  "lens": "Didier Digard",
  "levante": "Luís Castro",
  "lille": "Davide Ancelotti",
  "liverpool": "Andoni Iraola",
  "lommel sk": "Lee Johnson",
  "lorient": "Alexandre Dujeux",
  "lyon": "Carlos Vicens",
  "m laga": "Paco López",
  "mainz": "Urs Fischer",
  "mamelodi sundowns": "Miguel Cardoso",
  "man city": "Enzo Maresca",
  "man united": "Mauricio Pochettino",
  "manchester city": "Enzo Maresca",
  "manchester united": "Mauricio Pochettino",
  "maritimo": "João Pereira",
  "marseille": "Bruno Génésio",
  "milford": "Xanti Pupuma",
  "minnesota united": "Cameron Knowles",
  "mirassol": "Rafael Guanaes",
  "monterrey": "Matías Almeyda",
  "montr al": "Juan Guerra",
  "monza": "Ivan Jurić",
  "moreirense": "Vasco Botelho da Costa",
  "motherwell": "Alfred Johansson",
  "napoli": "Massimiliano Allegri",
  "nasarawa united": "Mohammed Baba Ganaru",
  "nashville": "B. J. Callaghan",
  "nec nijmegen": "Christian Titz",
  "necaxa": "Juan Reynoso",
  "new england revolution": "Marko Mitrović",
  "new york city": "Lee Johnson",
  "newcastle united": "Matthias Jaissle",
  "newell s old boys": "Eduardo Berizzo",
  "nice": "Olivier Pantaloni",
  "niger tornadoes": "Kabiru Dogo",
  "nigeria": "Éric Chelle",
  "nottingham forest": "Oliver Glasner",
  "oh leuven": "Dirk Kuyt",
  "orlando city": "Ricardo Moreira",
  "orlando pirates": "Abdeslam Ouaddou",
  "orum fk": "Menderes Özarslan",
  "osasuna": "Jagoba Arrasate",
  "pachuca": "Benjamín Mora",
  "paderborn 07": "Ralf Kettemann",
  "palmeiras": "Abel Ferreira",
  "paris": "Liam Rosenior",
  "paris saint germain": "Luis Enrique",
  "parma": "Alberto Gilardino",
  "pec zwolle": "Alex Pastoor",
  "philadelphia union": "Ryan Richter",
  "plateau united": "Gbenga Ogunbote",
  "platense": "Raul Cáceres",
  "polokwane city": "Phuti Mohafe",
  "portland timbers": "Martí Cifuentes",
  "porto": "Francesco Farioli",
  "psg": "Luis Enrique",
  "psv eindhoven": "Peter Bosz",
  "puebla": "Gerardo Espinoza",
  "pumas unam": "Esteban Solari",
  "quer taro": "Esteban González",
  "raal la louvi re": "Sven Vandenbroeck",
  "racing club": "Guillermo Barros Schelotto",
  "racing genk": "Timmy Simons",
  "racing santander": "José Alberto",
  "rangers": "Derek McInnes",
  "rangers international": "Fidelis Ilechukwu",
  "rayo vallecano": "Beñat San José",
  "rb leipzig": "Martín Demichelis",
  "real betis": "Manuel Pellegrini",
  "real madrid": "José Mourinho",
  "real salt lake": "Pablo Mastroeni",
  "real sociedad": "Pellegrino Matarazzo",
  "red bull bragantino": "Vagner Mancini",
  "red bull new york": "Michael Bradley",
  "remo": "Eduardo Baptista",
  "remo stars": "Daniel Ogunmodede",
  "richards bay": "Simo Dladla",
  "rio ave": "Vasco Seabra",
  "river plate": "Pablo Longoria",
  "rivers united": "Finidi George",
  "rosario central": "Jorge Almirón",
  "royal charleroi": "Mario Kohnen",
  "s o paulo": "Rafael Guanaes",
  "samsunspor": "Nenad Bjelica",
  "san diego": "Mikey Varas",
  "san jose earthquakes": "Bruce Arena",
  "san lorenzo": "Rubén Darío Insúa",
  "santos": "Renato Paiva",
  "sarmiento jun n": "Facundo Sava",
  "sassuolo": "Roberto D'Aversa",
  "schalke 04": "Miron Muslić",
  "seattle sounders": "Brian Schmetzer",
  "sevilla": "Luis García Plaza",
  "shooting stars": "Salisu Yusuf",
  "sint truidense": "Jonas De Roeck",
  "siwelele": "Gavin Hunt",
  "sparta rotterdam": "Rogier Meijer",
  "sporting cp": "Paulo Fonseca",
  "sporting kansas city": "Dick Schreuder",
  "spurs": "Roberto De Zerbi",
  "st johnstone": "Simo Valakari",
  "st louis city": "Corey Wray",
  "st mirren": "Craig McLeish",
  "stade rennais": "Walid Regragui",
  "standard liege": "Vincent Euvrard",
  "strasbourg": "Vítor Matos",
  "sunderland": "Régis Le Bris",
  "sv elversberg": "Vincent Wagner",
  "talleres c rdoba": "Frank Darío Kudelka",
  "telstar": "Henk Brugge",
  "tigre": "Nelson Vivas",
  "tigres uanl": "Tiago Nunes",
  "tijuana": "Sebastián Abreu",
  "toluca": "Diego Alonso",
  "torino": "Ignazio Abate",
  "toronto": "Jason Hernandez",
  "tottenham hotspur": "Roberto De Zerbi",
  "toulouse": "Jens Berthel Askou",
  "trabzonspor": "Thomas Reis",
  "troyes": "Stéphane Dumont",
  "ts galaxy": "Bernard Parker",
  "tsg hoffenheim": "Christian Ilzer",
  "twente": "John van den Brom",
  "udinese": "Paolo Zanetti",
  "union st gilloise": "David Hubert",
  "utrecht": "Mark Otten",
  "v lez sarsfield": "Gustavo Quinteros",
  "valencia": "Javier Aguirre",
  "vancouver whitecaps": "Axel Schuster",
  "vasco da gama": "Pedro Emanuel",
  "venezia": "Davide Nicola",
  "vfb stuttgart": "Sebastian Hoeneß",
  "villarreal": "Iñigo Pérez",
  "vit ria": "Paulo Martins",
  "vit ria de guimaraes": "Álvaro Pacheco",
  "waasland beveren": "Tim Bakens",
  "warri wolves": "Napoleon Aluma",
  "werder bremen": "Daniel Thioune",
  "wikki tourists": "Bala Abubakar",
  "willem ii": "Jurgen Streppel",
  "zulte waregem": "Francky Dury",
};
function bundledCoach(teamName: string): string {
  return BUNDLED_COACHES[normTeam(teamName)] ?? "";
}
const COACH_CACHE = new Map<string, string>();
async function fetchTeamCoach(teamName: string): Promise<string> {
  const key = normTeam(teamName);
  if (!key) return "";
  const hit = COACH_CACHE.get(key);
  if (hit) return hit;
  try {
    /* v2 key + never cache empty: the old code cached "" for 3 days
       after one slow/blocked Wikipedia request, so coaches stayed
       blank. Only real names are cached now. */
    const raw = localStorage.getItem(`footgoal-coach-v2-${key}`);
    if (raw) { const c = JSON.parse(raw); if (c.name && Date.now() - c.at < 3 * 864e5) { COACH_CACHE.set(key, c.name); return c.name; } }
  } catch { /* ignore */ }
  const clean = (t: string) => t.replace(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g, (_m, a, b) => b ?? a)
    .replace(/<[^>]+>/g, "").replace(/\{\{[^}]*\}\}/g, "")
    .replace(/\s*\((?:caretaker|interim)[^)]*\)\s*$/i, "").replace(/\s*\([^)]*\)\s*$/, "").trim();
  const fromTitle = async (title: string): Promise<string> => {
    try {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 7000);
      const u = `https://en.wikipedia.org/w/api.php?action=parse&prop=wikitext&section=0&format=json&origin=*&page=${encodeURIComponent(title)}`;
      const d: any = await fetch(u, { signal: ctrl.signal }).then((r) => r.json()).finally(() => clearTimeout(timer));
      const text = String(d?.parse?.wikitext?.["*"] ?? "");
      const m = text.match(/\|\s*(?:manager|head coach|coach)\s*=\s*([^\n]+)/i);
      const name = m ? clean(m[1]) : "";
      return /^[A-ZÀ-Þ][\p{L}'’.-]+(?: (?:[A-ZÀ-Þ][\p{L}'’.-]+|van|von|de|der|den|di|dos|das|al|bin))+(?: [A-ZÀ-Þ][\p{L}'’.-]+)?$/u.test(name) ? name : "";
    } catch { return ""; }
  };
  /* All title candidates in parallel (was sequential: up to 6 slow
     round-trips before a name could appear). */
  const candidates = [`${teamName} F.C.`, `${teamName} FC`, `${teamName} CF`, teamName, `${teamName} national football team`];
  const found = await Promise.all(candidates.map(fromTitle));
  let name = found.find(Boolean) ?? "";
  if (!name) {
    try {
      const u = `https://en.wikipedia.org/w/api.php?action=query&list=search&format=json&origin=*&srlimit=8&srsearch=${encodeURIComponent(`${teamName} football club`)}`;
      const d: any = await fetch(u).then((r) => r.json());
      const titles = (d?.query?.search ?? []).map((r: any) => String(r.title ?? ""))
        .filter((t: string) => t && !/women|under-|u\d\d|youth|reserves|academy/i.test(t) && normTeam(t).startsWith(key.split(" ")[0]));
      const searched = await Promise.all(titles.slice(0, 4).map(fromTitle));
      name = searched.find(Boolean) ?? "";
    } catch { /* bundled coach still shows */ }
  }
  if (!name) name = bundledCoach(teamName);
  if (name) {
    COACH_CACHE.set(key, name);
    try { localStorage.setItem(`footgoal-coach-v2-${key}`, JSON.stringify({ name, at: Date.now() })); } catch { /* ignore */ }
  }
  return name;
}
function formFromMatches(matches: Match[]): Record<string, string> {
  const perTeam = new Map<string, { date: string; result: string }[]>();
  const push = (name: string, date: string, result: string) => {
    const key = normTeam(name);
    if (!key) return;
    const list = perTeam.get(key) ?? [];
    list.push({ date, result });
    perTeam.set(key, list);
  };
  for (const m of matches) {
    if (m.state !== "post") continue;
    const hs = Number(m.home.score);
    const as = Number(m.away.score);
    if (!Number.isFinite(hs) || !Number.isFinite(as)) continue;
    push(m.home.name, m.date, hs > as ? "W" : hs < as ? "L" : "D");
    push(m.away.name, m.date, as > hs ? "W" : as < hs ? "L" : "D");
  }
  const out: Record<string, string> = {};
  for (const [key, list] of perTeam) {
    out[key] = list
      .sort((a, b) => a.date.localeCompare(b.date))
      .slice(-5)
      .map((x) => x.result)
      .join("");
  }
  return out;
}
/* ESPN soccer scoreboard: hyphen date ranges (dates=YYYYMMDD-YYYYMMDD)
   return HTTP 400, which left cup pages blank. The reliable queries are
   the default scoreboard (nearest round) and dates=YYYY (whole calendar
   year, limit=500) -- verified live for eng.fa / uefa.* / fifa.world. */
async function fetchScoreboardQuery(code: LeagueCode, query: string): Promise<Match[]> {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 12000);
  try {
    const res = await fetch(
      `https://site.api.espn.com/apis/site/v2/sports/soccer/${code}/scoreboard${query}`,
      { signal: ctrl.signal, cache: "no-store" },
    );
    if (!res.ok) throw new Error(String(res.status));
    const data = await res.json();
    return parseMatches(data, code, Date.now());
  } finally {
    clearTimeout(t);
  }
}
async function fetchDayEvents(code: LeagueCode, d: Date): Promise<any[]> {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 9000);
  try {
    const res = await fetch(
      `https://site.api.espn.com/apis/site/v2/sports/soccer/${code}/scoreboard?dates=${ymd(d)}&limit=100`,
      { signal: ctrl.signal },
    );
    if (!res.ok) return [];
    const data: any = await res.json();
    return (data?.events ?? []) as any[];
  } catch { return []; } finally { clearTimeout(t); }
}
async function fetchDaysBatched(code: LeagueCode, daysAgoFrom: number, daysAgoTo: number): Promise<any[]> {
  const today = new Date(); const out: any[] = []; const seen = new Set<string>();
  const offsets: number[] = [];
  for (let i = daysAgoFrom; i <= daysAgoTo; i++) offsets.push(i);
  for (let i = 0; i < offsets.length; i += 7) {
    const batch = await Promise.all(offsets.slice(i, i + 7).map((o) => fetchDayEvents(code, addDays(today, -o))));
    for (const evs of batch) for (const e of evs) {
      const id = String(e.id ?? "");
      if (id && seen.has(id)) continue;
      if (id) seen.add(id);
      out.push(e);
    }
  }
  return out;
}
async function fetchLeagueForm(code: LeagueCode): Promise<Record<string, string>> {
  // Whole-year scoreboard first (one fast call); day-by-day only as fallback,
  // so Form badges do not sit on loading placeholders.
  const y = new Date().getFullYear();
  const yearMatches = (await Promise.allSettled([
    fetchScoreboardQuery(code, `?dates=${y}&limit=500`),
    fetchScoreboardQuery(code, `?dates=${y - 1}&limit=500`),
  ])).flatMap((r) => r.status === "fulfilled" ? r.value : []);
  const yearForm = formFromMatches(yearMatches);
  if (Object.values(yearForm).some((f) => f.length >= 3)) return yearForm;
  let events = await fetchDaysBatched(code, 0, 34);
  let form = formFromMatches(parseMatches({ events }, code));
  const lengths = Object.values(form).map((f) => f.length).sort((a,b)=>a-b);
  const typical = lengths.length ? lengths[Math.floor(lengths.length/2)] : 0;
  if (typical < 5) {
    const older = await fetchDaysBatched(code, 35, 75);
    if (older.length) form = formFromMatches(parseMatches({ events: [...older, ...events] }, code));
  }
  return form;
}
const FORM_CACHE = new Map<LeagueCode, Record<string, string>>();

/* Fixtures: default scoreboard (nearest round) + whole-year queries for
   this year and next, so cup ties weeks away (FA Cup third round,
   Champions/Europa League in January) still show. If nothing is coming
   up (World Cup / off-season), show the most recent results instead --
   the tab is never blank when the feed has any matches at all. */
async function fetchLeagueFixtures(
  code: LeagueCode,
): Promise<{ matches: Match[]; mode: "upcoming" | "recent" }> {
  const year = new Date().getFullYear();
  const queries = ["", `?dates=${year}&limit=500`, `?dates=${year + 1}&limit=500`];
  const results = await Promise.allSettled(queries.map((q) => fetchScoreboardQuery(code, q)));
  const all = [
    ...new Map(
      results
        .flatMap((r) => (r.status === "fulfilled" ? r.value : []))
        .filter((m) => m.date)
        .map((m) => [m.id, m]),
    ).values(),
  ];
  const upcoming = all
    .filter((m) => m.state !== "post")
    .sort((a, b) => a.date.localeCompare(b.date));
  if (upcoming.length > 0) return { matches: upcoming.slice(0, 64), mode: "upcoming" };
  const recent = all
    .filter((m) => m.state === "post")
    .sort((a, b) => b.date.localeCompare(a.date));
  return { matches: recent.slice(0, 40), mode: "recent" };
}

/* Player stats: several ESPN leader endpoints, then FOOTGOAL-computed
   scorers/assists aggregated from this season's match details, so the
   Top scorer / Assists / Goals+Assists cards are never blank. */

/* Player photos: ESPN publishes headshots for only ~1-2 players per
   squad and some names (João Pedro) are Wikipedia disambiguation
   pages, so the plain name/(footballer) lookup returns no thumbnail
   and the player showed as a number circle everywhere. Known-photo
   map + title aliases + a Wikipedia search fallback fix that class. */
const PEDRO_PHOTO = "https://upload.wikimedia.org/wikipedia/commons/1/1d/Jo%C3%A3o_Pedro%2C_2025_FIFA_Club_World_Cup_final_%2854654843615%29.jpg";
const BARNES_PHOTO = "https://upload.wikimedia.org/wikipedia/commons/thumb/e/eb/Harvey_Barnes_and_Rodrigo_Muniz_24052026_%281%29.jpg/250px-Harvey_Barnes_and_Rodrigo_Muniz_24052026_%281%29.jpg";
const KNOWN_PLAYER_PHOTOS: Record<string, string> = {
  "jo o pedro": PEDRO_PHOTO,
  "joao pedro": PEDRO_PHOTO,
  "harvey barnes": BARNES_PHOTO,
  "h barnes": BARNES_PHOTO,
  barnes: BARNES_PHOTO,
};
/* Surname-aware known-photo lookup: feed rows sometimes carry the
   shortName ("H. Barnes") instead of the full displayName, which
   defeated exact-name photo/team matching and left "HB" initials. */
function knownPlayerPhoto(name: string): string | undefined {
  const n = normTeam(name);
  if (KNOWN_PLAYER_PHOTOS[n]) return KNOWN_PLAYER_PHOTOS[n];
  const tokens = n.split(" ").filter(Boolean);
  const surname = tokens[tokens.length - 1];
  // Surname alone only for "Barnes" / "H. Barnes" / "Harvey Barnes",
  // never another Barnes (wrong-face guard).
  if (surname === "barnes" && (tokens.length === 1 || tokens[0] === "h" || tokens[0] === "harvey")) {
    return KNOWN_PLAYER_PHOTOS[surname];
  }
  return undefined;
}
const WIKI_TITLE_ALIASES: Record<string, string[]> = {
  "jo o pedro": ["João Pedro (footballer, born 2001)"],
  "joao pedro": ["João Pedro (footballer, born 2001)"],
  // Alysson (Aston Villa): bare name is a disambiguation page and his
  // real article currently carries no photo, so also try his full name.
  alysson: ["Alysson (footballer, born 2006)", "Alysson Edward"],
  "harvey barnes": ["Harvey Barnes"],
  "h barnes": ["Harvey Barnes"],
  barnes: ["Harvey Barnes"],
};
const WIKI_PIC_CACHE = new Map<string, string>();
async function fetchWikiPics(names: string[], hints: Record<string, string> = {}): Promise<Record<string, string>> {
  const wanted = [...new Set(names.filter(Boolean))];
  const found: Record<string, string> = {};
  for (const n of wanted) {
    const hit = knownPlayerPhoto(n) ?? WIKI_PIC_CACHE.get(normTeam(n));
    if (hit) found[normTeam(n)] = hit;
  }
  const missing = wanted.filter((n) => !found[normTeam(n)]);
  if (missing.length === 0) return found;
  const variants = missing.flatMap((n) => [n, `${n} (footballer)`, ...(WIKI_TITLE_ALIASES[normTeam(n)] ?? [])]);
  const chunks: string[][] = [];
  for (let i = 0; i < variants.length; i += 40) chunks.push(variants.slice(i, i + 40));
  const results = await Promise.allSettled(
    chunks.map((chunk) =>
      fetch(`https://en.wikipedia.org/w/api.php?action=query&prop=pageimages&format=json&pithumbsize=200&redirects=1&origin=*&titles=${encodeURIComponent(chunk.join("|"))}`).then((r) => r.json()),
    ),
  );
  for (const res of results) {
    if (res.status !== "fulfilled") continue;
    /* eslint-disable @typescript-eslint/no-explicit-any */
    const q: any = (res.value as any)?.query ?? {};
    const alias = new Map<string, string>();
    for (const n of q.normalized ?? []) alias.set(normTeam(String(n.to)), String(n.from));
    for (const r of q.redirects ?? []) alias.set(normTeam(String(r.to)), alias.get(normTeam(String(r.from))) ?? String(r.from));
    for (const page of Object.values(q.pages ?? {}) as any[]) {
      const thumb = page?.thumbnail?.source;
      if (!thumb || !page?.title) continue;
      const bare = String(page.title).replace(/ \(footballer[^)]*\)$/i, "");
      if (!found[normTeam(bare)]) found[normTeam(bare)] = String(thumb);
      found[normTeam(String(page.title))] = String(thumb);
      const orig = alias.get(normTeam(String(page.title)));
      if (orig) found[normTeam(orig.replace(/ \(footballer[^)]*\)$/i, ""))] = String(thumb);
    }
    /* eslint-enable @typescript-eslint/no-explicit-any */
  }
  /* Search fallback for disambiguation / mononym names still missing
     a photo (Alysson of Aston Villa): search with the team hint, then
     Wikimedia Commons files. Some young players genuinely have no
     free photo anywhere yet — FaceImg then shows an initials avatar,
     never a wrong person's picture. */
  for (const [k, v] of Object.entries(found)) WIKI_PIC_CACHE.set(k, v);
  const still = missing.filter((n) => !found[normTeam(n)]).slice(0, 12);
  const withTimeout = <T,>(job: Promise<T>): Promise<T | undefined> =>
    Promise.race([job, new Promise<undefined>((res) => setTimeout(() => res(undefined), 2500))]);
  await Promise.allSettled(still.map(async (n) => {
    const hint = hints[normTeam(n)] ?? hints[n] ?? "";
    const aliases = (WIKI_TITLE_ALIASES[normTeam(n)] ?? []).map((t) => normTeam(t.replace(/ \(footballer[^)]*\)$/i, "")));
    const d = await withTimeout(fetch(`https://en.wikipedia.org/w/api.php?action=query&generator=search&gsrsearch=${encodeURIComponent(`${n} ${hint} footballer`)}&gsrnamespace=0&gsrlimit=8&prop=pageimages&format=json&pithumbsize=200&origin=*`).then((r) => r.json()));
    /* eslint-disable @typescript-eslint/no-explicit-any */
    const pages = Object.values((d as any)?.query?.pages ?? {}) as any[];
    const hit = pages.find((pg) => pg?.thumbnail?.source && (normTeam(String(pg.title ?? "")).startsWith(normTeam(n)) || aliases.some((a) => normTeam(String(pg.title ?? "")).startsWith(a))));
    if (hit) { found[normTeam(n)] = String(hit.thumbnail.source); return; }
    const c = await withTimeout(fetch(`https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrsearch=${encodeURIComponent(`${n} ${hint}`)}&gsrnamespace=6&gsrlimit=8&prop=imageinfo&iiprop=url&iiurlwidth=200&format=json&origin=*`).then((r) => r.json()));
    const files = Object.values((c as any)?.query?.pages ?? {}) as any[];
    const file = files.find((pg) => pg?.imageinfo?.[0]?.thumburl && normTeam(String(pg.title ?? "")).includes(normTeam(n).split(" ")[0]));
    if (file) found[normTeam(n)] = String(file.imageinfo[0].thumburl);
    /* eslint-enable @typescript-eslint/no-explicit-any */
  }));
  for (const [k, v] of Object.entries(found)) WIKI_PIC_CACHE.set(k, v);
  return found;
}
/* Top-N with ties: never cut players tied at the cutoff value
   (João Pedro on 8 goals was 6th alphabetically behind two other
   8-goal players and vanished from a top-5 card). */
function withTiedCutoff(rows: Scorer[], n: number): Scorer[] {
  if (rows.length <= n) return rows;
  const cutoff = Number(rows[n - 1]?.goals || 0);
  return rows.filter((r, i) => i < n || Number(r.goals || 0) >= cutoff).slice(0, Math.max(n, 10));
}
function tiedRank(rows: Scorer[], i: number): number {
  const v = Number(rows[i]?.goals || 0);
  return rows.filter((r) => Number(r.goals || 0) > v).length + 1;
}
type LeagueLeaders = { goals: Scorer[]; assists: Scorer[]; note: string };
/* Current season only (user 2026-12-27): top scorers in the Premier
   League and every league count ONLY this season, from 1 August.
   The season start year is derived from today's date (never
   hardcoded), so on 1 August next year every panel resets itself
   to the new season with no code change. */
function currentSeasonStartYear(now = new Date()): number {
  return now.getMonth() >= 7 ? now.getFullYear() : now.getFullYear() - 1;
}
function currentSeasonLabel(now = new Date()): string {
  const y = currentSeasonStartYear(now);
  return `${y}/${String(y + 1).slice(2)}`;
}
function inCurrentSeason(dateValue: unknown, now = new Date()): boolean {
  const t = new Date(String(dateValue ?? "")).getTime();
  if (!Number.isFinite(t)) return false;
  const y = currentSeasonStartYear(now);
  return t >= new Date(y, 7, 1).getTime() && t < new Date(y + 1, 7, 1).getTime();
}
/* Cache/inflight keyed by season too: a page left open across
   1 August can never serve last season's scorers. */
function leadersCacheKey(code: LeagueCode): string {
  return `${code}:${currentSeasonStartYear()}`;
}
const LEADERS_CACHE = new Map<string, { at: number; data: LeagueLeaders }>();
const LEADERS_INFLIGHT = new Map<string, Promise<LeagueLeaders>>();
/* Standing rule (user 2026-12-27): always update the highest-goal
   players after every match. Leaders therefore expire after 25s and
   every view showing top scorers refetches every 30s (see
   useLeadersRefresh), so a goal/FT today moves the list within about
   a minute with no manual reload. Computed totals already include
   today's live/finished match details, ties included. */

const ATHLETE_TEAM_CACHE = new Map<string, { team: string; headshot?: string }>();
/* Last-resort team seed, verified against ESPN's athlete endpoint
   (Harvey Barnes id 243386 -> Newcastle United, team id 361) and the
   computed match-details scorers. The leaders feed 404s for eng.1 and
   core rows carry team as a bare $ref, and Barnes' label kept coming
   back empty live despite merge/resolve fixes, so the label is now
   guaranteed synchronously at data + render level for this row, while
   every other empty-team row gets the async athlete lookup below. */
const KNOWN_SCORER_TEAMS: Record<string, string> = {
  "243386": "Newcastle United",
  "harvey barnes": "Newcastle United",
  "h barnes": "Newcastle United",
  barnes: "Newcastle United",
};
function scorerTeamLabel(r: Scorer): string {
  if (r.team) return r.team;
  // id may arrive as a number at runtime despite the string type.
  const byId = r.id !== undefined && r.id !== null ? KNOWN_SCORER_TEAMS[String(r.id)] : undefined;
  if (byId) return byId;
  // Name may be shortName "H. Barnes": normTeam strips the dot to
  // "h barnes", and the surname alone must also match.
  const n = normTeam(r.name);
  if (KNOWN_SCORER_TEAMS[n]) return KNOWN_SCORER_TEAMS[n];
  const tokens = n.split(" ").filter(Boolean);
  const surname = tokens[tokens.length - 1];
  if (surname === "barnes" && (tokens.length === 1 || tokens[0] === "h" || tokens[0] === "harvey")) {
    return KNOWN_SCORER_TEAMS[surname] || "";
  }
  return "";
}
function withScorerTeams(rows: Scorer[]): Scorer[] {
  return rows.map((r) => ({
    ...r,
    team: scorerTeamLabel(r),
    headshot: r.headshot ?? knownPlayerPhoto(r.name),
  }));
}
async function athleteTeamById(id: string): Promise<{ team: string; headshot?: string }> {
  const hit = ATHLETE_TEAM_CACHE.get(id);
  if (hit) return hit;
  let out: { team: string; headshot?: string } = { team: "" };
  try {
    const res = await fetch(`https://site.api.espn.com/apis/common/v3/sports/soccer/athletes/${id}`, { cache: "no-store" });
    if (res.ok) {
      const a: any = (await res.json())?.athlete ?? {};
      out = {
        team: String(a.team?.displayName ?? a.team?.name ?? a.team?.location ?? ""),
        headshot: a.headshot?.href,
      };
    }
  } catch { /* retry next refresh */ }
  if (out.team) ATHLETE_TEAM_CACHE.set(id, out);
  return out;
}
async function resolveAthleteRefs(rows: Scorer[]): Promise<Scorer[]> {
  return Promise.all(
    rows.map(async (r) => {
      let row = r;
      if (row.ref && (!row.name || !row.team)) {
        try {
          const res = await fetch(row.ref.replace(/^http:/, "https:"));
          if (res.ok) {
            const payload: any = await res.json();
            const a: any = payload?.athlete ?? payload;
            if (a) {
              row = {
                ...row,
                name: row.name || String(a.displayName ?? a.shortName ?? a.fullName ?? ""),
                team: row.team || String(a.team?.displayName ?? a.team?.name ?? a.team?.location ?? ""),
                id: row.id ?? (a.id ? String(a.id) : row.ref?.match(/athletes\/(\d+)/)?.[1]),
                headshot: row.headshot ?? a.headshot?.href,
              };
            }
          }
        } catch { /* fall through to id/search lookup */ }
      }
      if (!row.id && row.ref) row = { ...row, id: row.ref.match(/athletes\/(\d+)/)?.[1] };
      /* Team label guaranteed: core leaders rows carry team as a bare
         $ref (no displayName), which left Harvey Barnes label-less.
         Look the athlete up by id, then by name search as last resort. */
      if (row.name && !row.team) {
        let id = row.id;
        if (!id) {
          try {
            const res = await fetch(`https://site.api.espn.com/apis/common/v3/search?query=${encodeURIComponent(row.name)}&limit=8`);
            const items: any[] = res.ok ? ((await res.json())?.items ?? []) : [];
            const hit = items.find((i: any) => i.sport === "soccer" && i.type === "athlete" && normTeam(String(i.displayName ?? "")) === normTeam(row.name));
            if (hit) id = String(hit.id);
          } catch { /* keep row; next refresh retries */ }
        }
        if (id) {
          const info = await athleteTeamById(id);
          row = { ...row, id, team: info.team || row.team, headshot: row.headshot ?? info.headshot };
        }
      }
      return row;
    }),
  ).then((list) => list.filter((r) => r.name));
}


/* REAL assists (user 2026-12-29): scoreboard details carry only the
   scorer, so assists are computed from each match summary --
   roster goalAssists stat, topped up by keyEvents participants[1]
   (the assist provider), per match max so never double-counted.
   Finished matches are cached (memory + localStorage) because they
   never change; live matches refetch on every 30s leaders refresh,
   so assists and Goals+Assists move after every match/goal with no
   manual reload and no Admin entry. */
type AssistEntry = { name: string; team: string; id?: string; headshot?: string; count: number };
const ASSIST_EVENT_CACHE = new Map<string, AssistEntry[]>();
function assistStoreKey(code: LeagueCode): string {
  return `footgoal-assists-${code}-${currentSeasonStartYear()}`;
}
function loadAssistStore(code: LeagueCode): Record<string, AssistEntry[]> {
  try {
    if (typeof window === "undefined") return {};
    const raw = window.localStorage.getItem(assistStoreKey(code));
    const parsed = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch { return {}; }
}
function saveAssistStore(code: LeagueCode, store: Record<string, AssistEntry[]>) {
  try {
    if (typeof window !== "undefined") window.localStorage.setItem(assistStoreKey(code), JSON.stringify(store));
  } catch { /* quota: memory cache still serves this session */ }
}
function parseSummaryAssists(data: any, event: any): AssistEntry[] {
  const byPlayer = new Map<string, AssistEntry>();
  const put = (name: string, team: string, id: string | undefined, headshot: string | undefined, count: number) => {
    if (!name || count <= 0) return;
    const key = id ? `id:${id}` : normTeam(name);
    const cur = byPlayer.get(key);
    if (!cur) byPlayer.set(key, { name, team, id, headshot, count });
    else {
      cur.count = Math.max(cur.count, count);
      cur.team = cur.team || team;
      cur.headshot = cur.headshot ?? headshot;
    }
  };
  for (const r of (data?.rosters ?? []) as any[]) {
    const team = String(r?.team?.displayName ?? r?.team?.name ?? "");
    for (const pl of (r?.roster ?? []) as any[]) {
      const st = (pl?.stats ?? []).find((x: any) => /^(goal)?assists?$/i.test(String(x?.name ?? "")));
      const count = st ? Number(st.displayValue ?? st.value) || 0 : 0;
      put(String(pl?.athlete?.displayName ?? ""), team,
        pl?.athlete?.id ? String(pl.athlete.id) : undefined,
        pl?.athlete?.headshot?.href, count);
    }
  }
  const comp = event?.competitions?.[0] ?? data?.header?.competitions?.[0] ?? {};
  const cs: any[] = comp.competitors ?? [];
  const teamName = (id: any, fallback: any) =>
    String(cs.find((c) => String(c.team?.id) === String(id))?.team?.displayName ?? fallback ?? "");
  const evCounts = new Map<string, AssistEntry>();
  for (const e of (data?.keyEvents ?? []) as any[]) {
    if (e?.scoringPlay !== true) continue;
    if (e?.ownGoal === true || /own goal/i.test(String(e?.type?.text ?? ""))) continue;
    const a = e?.participants?.[1]?.athlete;
    if (!a?.displayName) continue;
    const id = a.id ? String(a.id) : undefined;
    const key = id ? `id:${id}` : normTeam(String(a.displayName));
    const cur = evCounts.get(key) ?? {
      name: String(a.displayName), team: teamName(e?.team?.id, e?.team?.displayName),
      id, headshot: a.headshot?.href, count: 0,
    };
    cur.count += 1;
    evCounts.set(key, cur);
  }
  for (const e of evCounts.values()) put(e.name, e.team, e.id, e.headshot, e.count);
  return [...byPlayer.values()];
}
async function computedAssistsFromSummaries(code: LeagueCode, events: any[]): Promise<Scorer[]> {
  const now = Date.now();
  const goalEvents = events.filter((e) => {
    const state = String(e?.status?.type?.state ?? (e?.status?.type?.completed ? "post" : ""));
    if (state !== "post" && state !== "in") return false;
    if (new Date(String(e?.date ?? "")).getTime() > now + 3600000) return false;
    const cs: any[] = e?.competitions?.[0]?.competitors ?? [];
    return cs.reduce((sum, c) => sum + (Number(c?.score) || 0), 0) > 0;
  });
  if (goalEvents.length === 0) return [];
  const store = loadAssistStore(code);
  let storeDirty = false;
  const perEvent = new Map<string, AssistEntry[]>();
  const missing: any[] = [];
  for (const e of goalEvents) {
    const id = String(e.id ?? "");
    if (!id) continue;
    const state = String(e?.status?.type?.state ?? "");
    const cached = ASSIST_EVENT_CACHE.get(`${code}:${id}`) ?? (state === "post" ? store[id] : undefined);
    if (cached) perEvent.set(id, cached);
    else missing.push(e);
  }
  // Batched summary fetch (concurrency 8); failures stay uncached
  // and retry on the next 30s refresh.
  let cursor = 0;
  const workers = Array.from({ length: Math.min(8, missing.length) }, async () => {
    while (cursor < missing.length) {
      const e = missing[cursor++];
      const id = String(e.id ?? "");
      try {
        const ctrl = new AbortController();
        const t = setTimeout(() => ctrl.abort(), 8000);
        const res = await fetch(
          `https://site.api.espn.com/apis/site/v2/sports/soccer/${code}/summary?event=${encodeURIComponent(id)}`,
          { signal: ctrl.signal, cache: "no-store" },
        ).finally(() => clearTimeout(t));
        if (!res.ok) continue;
        const entries = parseSummaryAssists(await res.json(), e);
        perEvent.set(id, entries);
        if (String(e?.status?.type?.state ?? "") === "post") {
          ASSIST_EVENT_CACHE.set(`${code}:${id}`, entries);
          store[id] = entries;
          storeDirty = true;
        }
      } catch { /* retry next refresh */ }
    }
  });
  await Promise.allSettled(workers);
  if (storeDirty) saveAssistStore(code, store);
  // Never publish a partial undercount as truth: need near-full
  // coverage of goal matches, else caller shows "Updating assists".
  if (perEvent.size < goalEvents.length * 0.9) return [];
  const totals = new Map<string, Scorer & { total: number }>();
  for (const entries of perEvent.values()) {
    for (const a of entries) {
      const key = a.id ? `id:${a.id}` : normTeam(a.name);
      const cur = totals.get(key) ?? { id: a.id, name: a.name, team: a.team, goals: "0", headshot: a.headshot, total: 0 };
      cur.total += a.count;
      cur.goals = String(cur.total);
      cur.team = cur.team || a.team;
      cur.headshot = cur.headshot ?? a.headshot;
      totals.set(key, cur);
    }
  }
  return [...totals.values()]
    .sort((a, b) => b.total - a.total || a.name.localeCompare(b.name))
    .slice(0, 25)
    .map((x) => ({ id: x.id, name: x.name, team: x.team, goals: x.goals, headshot: x.headshot }));
}

async function computedLeaders(code: LeagueCode): Promise<{ goals: Scorer[]; assists: Scorer[] }> {
  // Whole-year scoreboards for the two calendar years this season
  // spans carry match details (scorers); every event is then kept
  // only if it falls inside the current season window
  // (1 Aug seasonStartYear -> 31 Jul next year), so no previous-
  // season goal can ever be counted, in any league.
  let yearEvents: any[] = [];
  try {
    const y = currentSeasonStartYear();
    const [a, b] = await Promise.allSettled([
      fetch(`https://site.api.espn.com/apis/site/v2/sports/soccer/${code}/scoreboard?dates=${y}&limit=500`, { cache: "no-store" }).then((r) => r.json()),
      fetch(`https://site.api.espn.com/apis/site/v2/sports/soccer/${code}/scoreboard?dates=${y + 1}&limit=500`, { cache: "no-store" }).then((r) => r.json()),
    ]);
    yearEvents = [a, b]
      .flatMap((r) => (r.status === "fulfilled" ? ((r.value as any)?.events ?? []) : []))
      .filter((e: any) => inCurrentSeason(e.date));
  } catch {
    yearEvents = [];
  }
  const dayEvents = yearEvents.length > 0
    ? yearEvents
    : (await fetchDaysBatched(code, 0, 60)).filter((e: any) => inCurrentSeason(e.date));
  const results = [{ status: "fulfilled" as const, value: dayEvents }];
  const goalMap = new Map<string, Scorer & { total: number }>();
  const assistMap = new Map<string, Scorer & { total: number }>();
  const seenEvents = new Set<string>();
  const bump = (map: Map<string, Scorer & { total: number }>, name: string, team: string, id?: string, n = 1, headshot?: string) => {
    if (!name) return;
    const key = id ? `id:${id}` : `${name.toLowerCase()}|${team.toLowerCase()}`;
    const cur = map.get(key) ?? { name, team, goals: "0", total: 0, id: undefined as string | undefined, headshot: undefined as string | undefined };
    if (id && !cur.id) cur.id = id;
    if (headshot && !cur.headshot) cur.headshot = headshot;
    if (team && !cur.team) cur.team = team;
    cur.total += n;
    cur.goals = String(cur.total);
    map.set(key, cur);
  };
  for (const r of results) {
    if (r.status !== "fulfilled") continue;
    for (const e of r.value) {
      const eventId = String(e.id ?? "");
      if (eventId && seenEvents.has(eventId)) continue;
      if (eventId) seenEvents.add(eventId);
      const comp = e.competitions?.[0] ?? {};
      const cs: any[] = comp.competitors ?? [];
      const teamName = (id: any) =>
        String(cs.find((c) => String(c.team?.id) === String(id))?.team?.displayName ?? "");
      for (const d of comp.details ?? []) {
        const typeText = String(d.type?.text ?? d.type?.name ?? "");
        const isGoal = d.scoringPlay === true || /goal/i.test(typeText);
        if (!isGoal || d.ownGoal || /own goal/i.test(typeText)) continue;
        const athletes: any[] = d.athletesInvolved ?? d.athletes ?? [];
        const scorer = athletes[0];
        const team = teamName(d.team?.id);
        let scorerName = String(scorer?.displayName ?? scorer?.shortName ?? scorer?.fullName ?? "");
        if (!scorerName) {
          const txt = String(d.text ?? d.shortText ?? "");
          const m = txt.match(/goal[^.]*?[-–]\s*([A-Z][^,(]+?)(?:\s*\(|,|\.|$)/i) || txt.match(/^([A-Z][^,(]+?)\s*\(/);
          if (m) scorerName = m[1].trim();
        }
        bump(goalMap, scorerName, team, scorer?.id ? String(scorer.id) : undefined);
        const assist =
          d.assist ?? d.assistedBy ?? (athletes.length > 1 ? athletes[1] : undefined);
        if (assist) {
          bump(assistMap, String(assist.displayName ?? assist.shortName ?? ""), team, assist.id ? String(assist.id) : undefined);
        }
      }
    }
  }
  const top = (map: Map<string, Scorer & { total: number }>): Scorer[] =>
    [...map.values()]
      .sort((a, b) => b.total - a.total || a.name.localeCompare(b.name))
      .slice(0, 25)
      .map((x) => ({ id: x.id, name: x.name, team: x.team, goals: x.goals, headshot: x.headshot }));
  // Real assists from match summaries (cached finished matches,
  // live refetched): merge by max per player vs scoreboard assists.
  try {
    const summaryAssists = await computedAssistsFromSummaries(code, dayEvents);
    for (const a of summaryAssists) {
      const existing = [...assistMap.values()].find(
        (x) => (a.id && x.id === a.id) || normTeam(x.name) === normTeam(a.name),
      );
      const target = Number(a.goals || 0);
      if (!existing) bump(assistMap, a.name, a.team, a.id, target, a.headshot);
      else if (target > existing.total) {
        existing.total = target;
        existing.goals = String(target);
        existing.team = existing.team || a.team;
        existing.headshot = existing.headshot ?? a.headshot;
        if (a.id && !existing.id) existing.id = a.id;
      }
    }
  } catch { /* scoreboard assists / updating state */ }
  return { goals: top(goalMap), assists: top(assistMap) };
}

function fetchLeagueLeaders(code: LeagueCode): Promise<LeagueLeaders> {
  const key = leadersCacheKey(code);
  const cached = LEADERS_CACHE.get(key);
  if (cached && Date.now() - cached.at < 25000) return Promise.resolve(cached.data);
  const inflight = LEADERS_INFLIGHT.get(key);
  if (inflight) return inflight;
  const run = fetchLeagueLeadersFresh(code).finally(() => LEADERS_INFLIGHT.delete(key));
  LEADERS_INFLIGHT.set(key, run);
  return run;
}

async function fetchLeagueLeadersFresh(code: LeagueCode): Promise<LeagueLeaders> {
  /* Current season ONLY: every leaders URL is pinned to the
     dynamically derived season start year. The old list also tried
     unparameterised leaders and seasons/${year - 1}, which could
     serve last season's scorers (and in Jan-May the calendar year
     pointed at next season). Those paths are gone. */
  const year = currentSeasonStartYear();
  const urls = [
    `https://site.api.espn.com/apis/site/v2/sports/soccer/${code}/leaders?season=${year}`,
    `https://core.api.espn.com/v2/sports/soccer/leagues/${code}/seasons/${year}/types/1/leaders?lang=en&region=us`,
    `https://site.api.espn.com/apis/v2/sports/soccer/${code}/leaders?season=${year}`,
  ];
  let goals: Scorer[] = [];
  let assists: Scorer[] = [];
  const leaderResults = await Promise.allSettled(urls.map(async (url) => {
    const ctrl = new AbortController(); const t = setTimeout(() => ctrl.abort(), 7000);
    try { const res = await fetch(url, { signal: ctrl.signal, cache: "no-store" }); if (!res.ok) throw new Error(String(res.status)); return parseLeaders(await res.json()); }
    finally { clearTimeout(t); }
  }));
  for (const r of leaderResults) {
    if (r.status !== "fulfilled") continue;
    if (goals.length === 0 && r.value.goals.length > 0) goals = await resolveAthleteRefs(r.value.goals);
    if (assists.length === 0 && r.value.assists.length > 0) assists = await resolveAthleteRefs(r.value.assists);
  }
  let note = "";
  /* Always merge FOOTGOAL-computed season totals: the leaders feed
     lags today's matches (and 404s for some leagues), which hid
     hat-trick scorers. Merge by max(feed, computed) per player —
     never add, so a goal already in the feed is not double-counted. */
  try {
    const computed = await computedLeaders(code);
    const merge = (feed: Scorer[], comp: Scorer[]): Scorer[] => {
      const byKey = new Map<string, Scorer>();
      for (const r of feed) byKey.set(r.id ? `id:${r.id}` : normTeam(r.name), r);
      for (const c of comp) {
        const entry = [...byKey.entries()].find(([, r]) =>
          (c.id && r.id === c.id) || normTeam(r.name) === normTeam(c.name));
        if (!entry) byKey.set(normTeam(c.name), c);
        else {
          // Always fill team/id/photo from computed data, even when the
          // feed total already matches. Delete the old key first: setting
          // a new id: key beside the old name key duplicated the row and
          // the stale label-less copy (Harvey Barnes) could win the sort.
          byKey.delete(entry[0]);
          const cur = entry[1];
          byKey.set(normTeam(cur.name), {
            ...cur,
            goals: Number(c.goals || 0) > Number(cur.goals || 0) ? c.goals : cur.goals,
            id: cur.id ?? c.id,
            team: cur.team || c.team,
            headshot: cur.headshot ?? c.headshot,
          });
        }
      }
      return [...byKey.values()]
        .sort((a, b) => Number(b.goals || 0) - Number(a.goals || 0) || a.name.localeCompare(b.name))
        .slice(0, 25);
    };
    if (computed.goals.length > 0) {
      const before = goals.map((g) => `${g.name}:${g.goals}`).join("|");
      goals = merge(goals, computed.goals);
      if (goals.map((g) => `${g.name}:${g.goals}`).join("|") !== before) {
        note = `Top scorers ${currentSeasonLabel()} only — updated by FOOTGOAL from this season's match results, including today's goals.`;
      }
    }
    if (computed.assists.length > 0) assists = merge(assists, computed.assists);
  } catch {
    /* keep endpoint data */
  }
  const dedupe = (rows: Scorer[]): Scorer[] => {
    const byPlayer = new Map<string, Scorer>();
    for (const r of rows) {
      const key = r.id ? `id:${r.id}` : normTeam(r.name);
      const cur = byPlayer.get(key) ?? [...byPlayer.values()].find((x) => normTeam(x.name) === normTeam(r.name));
      if (!cur) byPlayer.set(key, r);
      else {
        for (const [k, v] of [...byPlayer.entries()]) if (v === cur) byPlayer.delete(k);
        byPlayer.set(key, {
          ...cur, ...r,
          goals: Number(r.goals || 0) > Number(cur.goals || 0) ? r.goals : cur.goals,
          id: cur.id ?? r.id, team: cur.team || r.team, headshot: cur.headshot ?? r.headshot,
        });
      }
    }
    return [...byPlayer.values()]
      .sort((a, b) => Number(b.goals || 0) - Number(a.goals || 0) || a.name.localeCompare(b.name))
      .slice(0, 25);
  };
  goals = withScorerTeams(dedupe(await resolveAthleteRefs(goals)));
  assists = withScorerTeams(dedupe(await resolveAthleteRefs(assists)));
  if (assists.length === 0 && goals.length > 0) {
    note =
      (note ? `${note} ` : "") +
      "Assists updating after matches — Goals + Assists counts goals only until real assists load.";
  }
  const out: LeagueLeaders = { goals, assists, note };
  if (goals.length > 0) LEADERS_CACHE.set(leadersCacheKey(code), { at: Date.now(), data: out });
  return out;
}
/* eslint-enable @typescript-eslint/no-explicit-any */

/* Refetch top scorers/assists every 30s while a view showing them is
   open (and on tab focus), so highest-goal players update after
   every match without a manual reload. Cache/inflight dedupe in
   fetchLeagueLeaders keeps simultaneous views to one request. */
function useLeadersRefresh(code: LeagueCode, apply: (data: LeagueLeaders) => void) {
  const applyRef = useRef(apply);
  applyRef.current = apply;
  useEffect(() => {
    let alive = true;
    const load = () => {
      fetchLeagueLeaders(code)
        .then((d) => { if (alive) applyRef.current(d); })
        .catch(() => { /* keep last good list; next tick retries */ });
    };
    load();
    const t = setInterval(load, 30000);
    const onVisible = () => { if (document.visibilityState === "visible") load(); };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", onVisible);
    return () => {
      alive = false;
      clearInterval(t);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", onVisible);
    };
  }, [code]);
}

/* Render guarantee for top-scorer team labels: known seed applies
   synchronously on first paint; any other row still missing a team
   triggers an athlete-endpoint lookup and setState when it lands, so
   a label can never stay blank just because the feed row had none. */
function useScorerTeams(rows: Scorer[]): Scorer[] {
  const [found, setFound] = useState<Record<string, string>>({});
  const missingKey = rows
    .filter((r) => !scorerTeamLabel(r) && r.id)
    .map((r) => String(r.id))
    .join("|");
  useEffect(() => {
    if (!missingKey) return;
    let alive = true;
    void Promise.all(
      missingKey.split("|").map(async (id) => [id, (await athleteTeamById(id)).team] as const),
    ).then((pairs) => {
      if (!alive) return;
      const add = Object.fromEntries(pairs.filter(([, team]) => team));
      if (Object.keys(add).length) setFound((prev) => ({ ...prev, ...add }));
    }).catch(() => { /* next refresh retries */ });
    return () => { alive = false; };
  }, [missingKey]);
  return rows.map((r) => {
    const team = scorerTeamLabel(r) || (r.id ? found[String(r.id)] : undefined) || "";
    const headshot = r.headshot ?? knownPlayerPhoto(r.name);
    return team === r.team && headshot === r.headshot ? r : { ...r, team, headshot };
  });
}

function TeamLogo({ team, size = 22 }: { team: Team; size?: number }) {
  return team.logo ? (
    <img
      src={team.logo}
      alt=""
      width={size}
      height={size}
      className="shrink-0 object-contain"
      style={{ width: size, height: size }}
      loading="lazy"
    />
  ) : (
    <span
      className="flex shrink-0 items-center justify-center rounded-full bg-emerald-100 text-[10px]"
      style={{ width: size, height: size }}
    >
      ⚽
    </span>
  );
}

/* Live match clock ticking every second between score fetches.
   ESPN's soccer clock is whole minutes only (verified live 2026-12-26:
   clock 3780 = 63', 3840 = 64', flipping once a minute), so the feed
   value is the START of the current minute, not the exact second.
   Re-anchoring to it on every 5s fetch made the seconds jump backwards
   (63:04 -> 63:00) and lag other apps by up to a minute. Instead the
   clock is monotonic: it keeps ticking from its anchor (stamped at
   fetch-receive time, not render time) while the feed minute agrees,
   jumps forward the moment the feed minute advances past it, and only
   resets on a period change or a large disagreement (half-time, a
   stuck feed). Minute shown therefore matches the feed/other apps. */
function LiveClock({ seconds, fallback, detail, period, receivedAt, statusName, stacked, addedClassName }: { seconds?: number; fallback?: string; detail?: string; period?: number; receivedAt?: number; statusName?: string; stacked?: boolean; addedClassName?: string }) {
  const halfTime = /half ?time|^HT$/i.test(detail ?? "") || /HALFTIME/i.test(statusName ?? "");
  const anchorRef = useRef({ base: seconds ?? 0, at: receivedAt ?? Date.now(), period });
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (seconds === undefined) return;
    const recv = receivedAt ?? Date.now();
    const cur = anchorRef.current;
    const extrapolated = cur.base + Math.max(0, (recv - cur.at) / 1000);
    if (
      period !== cur.period ||
      extrapolated < seconds || // feed minute advanced past us: jump forward to it
      extrapolated >= seconds + 75 || // feed stuck / we drifted far ahead: resync
      seconds < cur.base - 120 // clock went backwards in feed (new half/period)
    ) {
      anchorRef.current = { base: seconds, at: recv, period };
    }
    // Otherwise we are inside the feed's current minute: keep ticking
    // from the existing anchor so the seconds never jump backwards.
    setNow(Date.now());
  }, [seconds, receivedAt, period]);
  useEffect(() => {
    if (seconds === undefined || halfTime) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [seconds, halfTime]);
  /* Added (injury/stoppage) time goes UNDER the main time when stacked:
     main "90'" on top, "+4:37" pill underneath (45' / +2:15 in the first
     half, 105'/120' in extra time). The added minutes are the real
     stoppage minutes elapsed from the feed clock (or parsed from the
     feed display clock like "90'+4'" when no seconds are given), and
     keep ticking every second. Inline contexts keep "90+4:37". */
  const render = (main: string, added?: string) =>
    stacked && added ? (
      <span className="inline-flex flex-col items-center gap-0.5 leading-none">
        <span>{main}</span>
        <span className={addedClassName ?? "rounded-full bg-amber-100 px-1.5 py-0.5 text-[10px] font-black text-amber-700"} title="Added time">{added}</span>
      </span>
    ) : (
      <>{added ? `${main.replace(/'$/, "")}+${added.replace(/^\+/, "")}` : main}</>
    );
  if (halfTime) return <>HT</>;
  if (seconds === undefined) {
    const text = fallback || detail || "LIVE";
    const m = text.match(/(\d+)'?\s*\+\s*(\d+)'?/);
    if (m) return render(`${m[1]}'`, `+${m[2]}'`);
    return <>{text}</>;
  }
  const anchor = anchorRef.current;
  const total = anchor.base + Math.max(0, Math.floor((now - anchor.at) / 1000));
  const mins = Math.floor(total / 60);
  const secs = String(total % 60).padStart(2, "0");
  const base = period === 1 ? 45 : period === 2 ? 90 : period === 3 ? 105 : period === 4 ? 120 : 0;
  if (base && mins > base) return render(`${base}'`, `+${mins - base}:${secs}`);
  return <>{`${mins}:${secs}`}</>;
}

/* Live result dot: winning team GREEN, losing team RED, draw GREY.
   Shown only while a match is live, beside team/score. */
function LiveResultDot({ mine, theirs, size = 10 }: { mine?: number; theirs?: number; size?: number }) {
  const a = Number(mine ?? 0);
  const b = Number(theirs ?? 0);
  const label = a > b ? "Winning" : a < b ? "Losing" : "Drawing";
  const color = a > b ? "#22c55e" : a < b ? "#ef4444" : "#9ca3af";
  return (
    <span
      role="img"
      aria-label={label}
      title={label}
      className="inline-block shrink-0 rounded-full ring-2 ring-white/70"
      style={{ width: size, height: size, backgroundColor: color, boxShadow: `0 0 0 1px ${color}55, 0 1px 4px ${color}88` }}
    />
  );
}

function MatchRow({
  m,
  fav,
  flash,
  onFav,
  onOpen,
  onTeam,
}: {
  m: Match;
  fav: boolean;
  flash?: boolean;
  onFav: (m: Match) => void;
  onOpen?: (m: Match) => void;
  onTeam?: (t: TeamRef) => void;
}) {
  const [open, setOpen] = useState(false);
  const live = m.state === "in";
  const done = m.state === "post";
  return (
    <div
      className={`fg-match-row border-b border-zinc-100 last:border-b-0 ${
        flash ? "fg-flash bg-emerald-200" : live ? "bg-red-50/60" : ""
      }`}
    >
      <div className="flex items-center gap-1 px-2 py-2.5 sm:gap-2 sm:px-3">
        <button
          type="button"
          onClick={() => (onOpen ? onOpen(m) : setOpen(!open))}
          className="grid min-w-0 flex-1 grid-cols-[52px_minmax(0,1fr)_64px_minmax(0,1fr)] items-center gap-1 text-left sm:grid-cols-[64px_minmax(0,1fr)_76px_minmax(0,1fr)] sm:gap-2"
        >
          <span
            className={`text-xs font-bold tabular-nums ${
              live ? "text-red-600" : done ? "text-zinc-400" : "text-zinc-500"
            }`}
          >
            {live ? (
              <span className="inline-flex items-start gap-1">
                <span className="mt-1 h-1.5 w-1.5 shrink-0 animate-pulse rounded-full bg-red-600" />
                <LiveClock stacked seconds={m.clockSeconds} fallback={m.clock} detail={m.detail} period={m.period} receivedAt={m.clockReceivedAt} statusName={m.statusName} />
              </span>
            ) : done ? (
              "FT"
            ) : (
              fmtTime(m.date)
            )}
          </span>
          <span className="flex min-w-0 items-center justify-end gap-2">
            <span
              role={onTeam ? "button" : undefined}
              title={onTeam ? `Open ${m.home.name}` : undefined}
              onClick={onTeam ? (e) => { e.stopPropagation(); e.preventDefault(); onTeam({ id: m.home.id, name: m.home.name, logo: m.home.logo, league: m.league }); } : undefined}
              className={`truncate text-right text-sm ${onTeam ? "hover:text-emerald-700 hover:underline" : ""} ${
                m.home.winner ? "font-bold text-zinc-900" : "text-zinc-700"
              }`}
            >
              {m.home.name}
            </span>
            <TeamLogo team={m.home} />
          </span>
          <span
            className={`text-center text-sm font-extrabold tabular-nums sm:text-base ${
              live ? "text-red-600" : done ? "text-zinc-500" : "text-zinc-300"
            }`}
          >
            {m.state === "pre" ? "vs" : `${m.home.score ?? 0} - ${m.away.score ?? 0}`}
          </span>
          <span className="flex min-w-0 items-center gap-2">
            <TeamLogo team={m.away} />
            <span
              role={onTeam ? "button" : undefined}
              title={onTeam ? `Open ${m.away.name}` : undefined}
              onClick={onTeam ? (e) => { e.stopPropagation(); e.preventDefault(); onTeam({ id: m.away.id, name: m.away.name, logo: m.away.logo, league: m.league }); } : undefined}
              className={`truncate text-sm ${onTeam ? "hover:text-emerald-700 hover:underline" : ""} ${
                m.away.winner ? "font-bold text-zinc-900" : "text-zinc-700"
              }`}
            >
              {m.away.name}
            </span>
          </span>
        </button>
        <button
          type="button"
          aria-label={fav ? "Remove from favorites" : "Add to favorites"}
          onClick={() => onFav(m)}
          className={`shrink-0 px-1 text-lg leading-none ${
            fav ? "text-amber-500" : "text-zinc-300 hover:text-amber-400"
          }`}
        >
          {fav ? "★" : "☆"}
        </button>
      </div>
      {open ? (
        <div className="space-y-1 bg-zinc-50 px-4 py-3 text-sm text-zinc-600 sm:px-16">
          <p className="font-semibold text-zinc-800">
            {m.home.name} vs {m.away.name}
            {live ? <span className="text-red-600"> · LIVE <LiveClock seconds={m.clockSeconds} fallback={m.clock} detail={m.detail} period={m.period} receivedAt={m.clockReceivedAt} statusName={m.statusName} /></span> : null}
            {done ? <span className="text-zinc-400"> · Full time</span> : null}
          </p>
          <p>
            📅 {fmtDay(new Date(m.date))} · {fmtTime(m.date)} (Nigeria time)
          </p>
          {m.venue ? <p>🏟️ {m.venue}</p> : null}
          {nigerianTvChannels(m.broadcast).length ? <p>📺 On TV in Nigeria: {nigerianTvChannels(m.broadcast).join(", ")}</p> : null}
          {m.redCards.map((g, i) => (
            <p key={`r${i}`} className="font-semibold text-red-600">
              🟥 {g.minute} {g.player}
              {g.team ? ` (${g.team})` : ""}
            </p>
          ))}
          {m.goals.length ? (
            m.goals.map((g, i) => (
              <p key={i}>
                ⚽ {g.minute} {g.player}
                {g.team ? ` (${g.team})` : ""}
              </p>
            ))
          ) : (
            <p className="text-zinc-400">
              {m.state === "pre" ? "Match not started yet." : "No goals recorded."}
            </p>
          )}
        </div>
      ) : null}
    </div>
  );
}

/* --- Live provisional table ---
   ESPN standings are the pre-match table: they do not move while a match
   is in play (Chelsea stayed 10th on 23pts while winning 1-0 at
   Coventry, 27 Dec 2026), and they also lag behind full time (after
   Coventry 1-3 Chelsea FT the table dropped Chelsea back to 10th/P16/
   23pts, even after reload). So overlay every in-play match AND every
   recently finished match the base standings have not incorporated yet:
   PL/W/D/L/GF/GA/GD/PTS and the form badge move with the score, then
   re-sort by points, GD, goals for, name.
   Double-counting guard for finished matches (in-play ones are never in
   the standings yet, so they always apply):
   1. Only matches kicked off within the last 12 hours are candidates;
      older results belong to the official standings (which are also
      re-fetched every minute while a recent result is pending, see
      useStandingsRefresh), so the overlay expires on its own.
   2. Preferred check, when season finished-counts are loaded
      (useSeasonFinishedCounts): apply only when each team's finished
      matches this season == base played + 1 and this match is each
      team's latest finished match -- exactly one result is missing
      from the base. If finished == played, the base already includes
      it, so skip. Anything else is ambiguous and is skipped, never
      double-counted. Limits: counts come from ESPN year scoreboards
      (limit=500) with the season segment found by the summer gap, so
      a league whose feed truncates or mixes play-off/cup games into
      the league code can make counts look ambiguous; then the row
      waits for the official standings instead of guessing.
   3. Fallback while counts load (or look incomplete): played-count
      inference. If both teams have played fewer games than the most
      -played team not involved in a candidate match, their result is
      not in the base yet (Coventry/Chelsea P16 vs the rest on P17);
      once the base catches up (both P17) it no longer applies.
   Matches are de-duplicated by id and a team can only be adjusted
   once. A match is skipped unless both teams are in the table with
   numeric rows. */
type FinishedCount = { count: number; lastId: string };
function liveTableRows(rows: Row[], matches: Match[], leagueCode?: LeagueCode, finishedCounts?: Record<string, FinishedCount>): Row[] {
  if (rows.length === 0) return rows;
  const now = Date.now();
  const byId = new Map<string, Match>();
  for (const m of matches) {
    if (leagueCode && m.league !== leagueCode) continue;
    if (m.state === "in") {
      if (!byId.has(m.id)) byId.set(m.id, m);
    } else if (m.state === "post") {
      const ko = new Date(m.date).getTime();
      if (!Number.isFinite(ko) || ko > now || now - ko > 12 * 3600_000) continue;
      if (!byId.has(m.id)) byId.set(m.id, m);
    }
  }
  const candidates = [...byId.values()];
  if (candidates.length === 0) return rows;
  const out = rows.map((r) => ({ ...r }));
  const findRow = (t: Team) =>
    out.find((r) => (t.id && r.id && String(r.id) === String(t.id)) || normTeam(r.name) === normTeam(t.name));
  const candidateTeams = new Set(candidates.flatMap((m) => [normTeam(m.home.name), normTeam(m.away.name)]));
  const refPlayed = Math.max(
    0,
    ...out.filter((r) => !candidateTeams.has(normTeam(r.name))).map((r) => Number(r.p) || 0),
  );
  const adjusted = new Set<string>();
  let changed = false;
  for (const m of candidates) {
    const hs = Number(m.home.score);
    const as = Number(m.away.score);
    if (!Number.isInteger(hs) || !Number.isInteger(as) || hs < 0 || as < 0) continue;
    const home = findRow(m.home);
    const away = findRow(m.away);
    if (!home || !away || home === away) continue;
    if (adjusted.has(normTeam(home.name)) || adjusted.has(normTeam(away.name))) continue;
    const nums = (r: Row) => [r.p, r.w, r.d, r.l, r.gf, r.ga, r.pts].map(Number);
    if ([...nums(home), ...nums(away)].some((n) => !Number.isFinite(n))) continue;
    if (m.state === "post") {
      const hc = finishedCounts?.[normTeam(home.name)];
      const ac = finishedCounts?.[normTeam(away.name)];
      const countsUsable = hc && ac && hc.count >= Number(home.p) && ac.count >= Number(away.p);
      if (countsUsable) {
        const missing = hc.count === Number(home.p) + 1 && ac.count === Number(away.p) + 1
          && hc.lastId === m.id && ac.lastId === m.id;
        if (!missing) continue;
      } else if (!(refPlayed > 0 && Number(home.p) < refPlayed && Number(away.p) < refPlayed)) {
        continue;
      }
    }
    const apply = (r: Row, gf: number, ga: number) => {
      const p = Number(r.p) + 1;
      const w = Number(r.w) + (gf > ga ? 1 : 0);
      const d = Number(r.d) + (gf === ga ? 1 : 0);
      const l = Number(r.l) + (gf < ga ? 1 : 0);
      const goalsFor = Number(r.gf) + gf;
      const goalsAgainst = Number(r.ga) + ga;
      r.p = String(p); r.w = String(w); r.d = String(d); r.l = String(l);
      r.gf = String(goalsFor); r.ga = String(goalsAgainst);
      const gd = goalsFor - goalsAgainst;
      r.gd = gd > 0 ? `+${gd}` : String(gd);
      r.pts = String(Number(r.pts) + (gf > ga ? 3 : gf === ga ? 1 : 0));
      if (ga === 0 && Number.isFinite(Number(r.cleanSheets))) r.cleanSheets = String(Number(r.cleanSheets) + 1);
      // Form is built from finished matches: a live result is appended
      // (oldest badge drops). For a just-finished match the form feed
      // may already include it (page loaded after FT), so only append
      // when the last badge is not already this result.
      const badge = gf > ga ? "W" : gf < ga ? "L" : "D";
      if (r.form && (m.state === "in" || !r.form.endsWith(badge))) {
        r.form = `${r.form}${badge}`.slice(-5);
      }
      if (m.state === "in") { r.live = true; r.liveMine = gf; r.liveTheirs = ga; }
      adjusted.add(normTeam(r.name));
    };
    apply(home, hs, as);
    apply(away, as, hs);
    changed = true;
  }
  if (!changed) return rows;
  return out
    .sort((a, b) =>
      Number(b.pts) - Number(a.pts) ||
      Number(b.gd) - Number(a.gd) ||
      Number(b.gf) - Number(a.gf) ||
      a.name.localeCompare(b.name))
    .map((r, i) => ({ ...r, pos: i + 1 }));
}
/* Carry live win/draw/loss dots onto derived table views (home/away
   splits) that are computed from finished results only. */
function withLiveDots(rows: Row[], liveRows: Row[]): Row[] {
  const liveByTeam = new Map(liveRows.filter((r) => r.live).map((r) => [normTeam(r.name), r]));
  if (liveByTeam.size === 0) return rows;
  return rows.map((r) => {
    const live = liveByTeam.get(normTeam(r.name));
    return live ? { ...r, live: true, liveMine: live.liveMine, liveTheirs: live.liveTheirs } : r;
  });
}
/* Season finished-match counts per team, for the FT double-count guard
   above. Year scoreboards (same source as form), season segment found
   by walking back from each team's latest finished match until a
   >50-day gap (summer break). Cached 5 minutes per league. */
const FINISHED_COUNTS_CACHE = new Map<string, { at: number; data: Record<string, FinishedCount> }>();
async function fetchSeasonFinishedCounts(code: LeagueCode): Promise<Record<string, FinishedCount>> {
  const hit = FINISHED_COUNTS_CACHE.get(code);
  if (hit && Date.now() - hit.at < 5 * 60_000) return hit.data;
  const y = new Date().getFullYear();
  const all = (await Promise.allSettled([
    fetchScoreboardQuery(code, `?dates=${y}&limit=500`),
    fetchScoreboardQuery(code, `?dates=${y - 1}&limit=500`),
  ])).flatMap((r) => (r.status === "fulfilled" ? r.value : []));
  const finished = [...new Map(all.filter((m) => m.state === "post").map((m) => [m.id, m])).values()];
  const perTeam = new Map<string, Match[]>();
  for (const m of finished) {
    for (const t of [m.home, m.away]) {
      const key = normTeam(t.name);
      perTeam.set(key, [...(perTeam.get(key) ?? []), m]);
    }
  }
  const out: Record<string, FinishedCount> = {};
  for (const [key, list] of perTeam) {
    const sorted = list.sort((a, b) => b.date.localeCompare(a.date));
    let count = 0;
    for (let i = 0; i < sorted.length; i++) {
      if (i > 0) {
        const gapDays = (new Date(sorted[i - 1].date).getTime() - new Date(sorted[i].date).getTime()) / 86400_000;
        if (gapDays > 50) break;
      }
      count++;
    }
    if (sorted[0]) out[key] = { count, lastId: sorted[0].id };
  }
  FINISHED_COUNTS_CACHE.set(code, { at: Date.now(), data: out });
  return out;
}
function useSeasonFinishedCounts(code: LeagueCode, enabled: boolean): Record<string, FinishedCount> | undefined {
  const [data, setData] = useState<Record<string, FinishedCount> | undefined>(undefined);
  useEffect(() => {
    if (!enabled || !code) return;
    let alive = true;
    const load = () => {
      fetchSeasonFinishedCounts(code)
        .then((d) => { if (alive) setData(d); })
        .catch(() => { /* played-count fallback covers meanwhile */ });
    };
    load();
    const t = setInterval(load, 5 * 60_000);
    return () => { alive = false; clearInterval(t); };
  }, [code, enabled]);
  return data;
}
function hasRecentResult(matches: Match[]): boolean {
  const now = Date.now();
  return matches.some((m) => {
    if (m.state === "in") return true;
    if (m.state !== "post") return false;
    const ko = new Date(m.date).getTime();
    return Number.isFinite(ko) && ko <= now && now - ko <= 12 * 3600_000;
  });
}
/* Readable short names for phone tables, where the full name was being
   squeezed to one letter by the stat + form columns. */
function shortTeamName(name: string): string {
  const map: Record<string, string> = {
    "Manchester City": "Man City", "Manchester United": "Man Utd",
    "Tottenham Hotspur": "Tottenham", "Newcastle United": "Newcastle",
    "Brighton & Hove Albion": "Brighton", "Nottingham Forest": "Nottm Forest",
    "AFC Bournemouth": "Bournemouth", "Wolverhampton Wanderers": "Wolves",
    "West Ham United": "West Ham", "Leeds United": "Leeds",
    "Coventry City": "Coventry", "Ipswich Town": "Ipswich",
    "Crystal Palace": "Palace", "Hull City": "Hull",
    "Leicester City": "Leicester", "Sheffield United": "Sheff Utd",
    "Sheffield Wednesday": "Sheff Wed", "West Bromwich Albion": "West Brom",
    "Queens Park Rangers": "QPR", "Borussia Dortmund": "Dortmund",
    "Borussia Monchengladbach": "Gladbach", "Bayer Leverkusen": "Leverkusen",
    "Eintracht Frankfurt": "Frankfurt", "VfB Stuttgart": "Stuttgart",
    "Atletico Madrid": "Atletico", "Real Sociedad": "Sociedad",
    "Inter Milan": "Inter", "AC Milan": "Milan",
    "Paris Saint-Germain": "PSG", "Olympique Marseille": "Marseille",
    "Olympique Lyonnais": "Lyon",
  };
  return map[name] ?? name.replace(/\s+(Football Club|AFC|FC|CF|SC)$/i, "");
}
/* Keep the base standings fresh around live/recent matches: re-fetch
   every 60s while a match in this league is in play or finished within
   the last 12 hours (ESPN standings lag behind FT), and again shortly
   after that window ends, so the official table replaces the
   provisional overlay instead of reverting to the pre-match table.
   Light: one standings call a minute, only around matchdays. */
/* Live matches for a league the home scoreboard does not poll (non-top
   leagues): one scoreboard call every 10s while the view is open, so
   EVERY league's table moves live, not only the top leagues the parent
   refreshes every second. */
function useLeagueLiveMatches(code: LeagueCode, enabled: boolean): Match[] {
  const [matches, setMatches] = useState<Match[]>([]);
  useEffect(() => {
    if (!enabled || !code) { setMatches([]); return; }
    let alive = true;
    const load = () => {
      fetchScoreboardQuery(code, `?dates=${ymd(new Date())}&limit=100`)
        .then((m) => { if (alive) setMatches(m); })
        .catch(() => { /* keep last scores; next tick retries */ });
    };
    load();
    const t = setInterval(load, 10_000);
    return () => { alive = false; clearInterval(t); };
  }, [code, enabled]);
  return matches;
}
function useStandingsRefresh(code: LeagueCode, hasLive: boolean, apply: (rows: Row[]) => void) {
  const applyRef = useRef(apply);
  applyRef.current = apply;
  const wasLiveRef = useRef(false);
  useEffect(() => {
    if (!code) return;
    let alive = true;
    const timers: ReturnType<typeof setTimeout>[] = [];
    const refresh = () => {
      fetch(`https://site.api.espn.com/apis/v2/sports/soccer/${code}/standings`, { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
        .then((data) => {
          const rows = parseStandings(data as never);
          if (alive && rows.length) applyRef.current(rows);
        })
        .catch(() => { /* keep current rows; next tick retries */ });
    };
    let interval: ReturnType<typeof setInterval> | undefined;
    if (hasLive) {
      wasLiveRef.current = true;
      interval = setInterval(refresh, 60_000);
    } else if (wasLiveRef.current) {
      wasLiveRef.current = false;
      timers.push(setTimeout(refresh, 5_000));
      timers.push(setTimeout(refresh, 35_000));
    }
    return () => {
      alive = false;
      if (interval) clearInterval(interval);
      timers.forEach(clearTimeout);
    };
  }, [code, hasLive]);
}

type Zone = { label: string; bar: string; dot: string };
function StandingsTable({ rows, mini = false, full = false, formLoading = false, highlight = [], legend = false, leagueCode = "", onTeam, xg = false, nextOpponents }: { rows: Row[]; mini?: boolean; full?: boolean; formLoading?: boolean; highlight?: string[]; legend?: boolean; leagueCode?: string; onTeam?: (t: TeamRef) => void; xg?: boolean; nextOpponents?: Record<string, { name: string; logo?: string; date: string }> }) {
  const shown = mini ? rows.slice(0, 10) : rows;
  const anyNotes = rows.some((r) => r.zone);
  const european = ["eng.1", "esp.1", "ger.1", "ita.1", "fra.1"].includes(leagueCode);
  const zoneOf = (r: Row): Zone | null => {
    const d = (r.zone ?? "").toLowerCase();
    if (/champions league/.test(d)) return { label: "Champions League", bar: "bg-emerald-500", dot: "bg-emerald-500" };
    if (/europa league/.test(d)) return { label: "Europa League", bar: "bg-sky-500", dot: "bg-sky-500" };
    if (/conference league/.test(d)) return { label: "Conference League", bar: "bg-purple-500", dot: "bg-purple-500" };
    if (/relegation/.test(d)) return { label: "Relegation zone", bar: "bg-red-500", dot: "bg-red-500" };
    if (/promotion/.test(d)) return { label: r.zone ?? "Promotion", bar: "bg-emerald-500", dot: "bg-emerald-500" };
    if (/playoff|play-off/.test(d)) return { label: r.zone ?? "Playoffs", bar: "bg-orange-400", dot: "bg-orange-400" };
    if (r.zone) return { label: r.zone, bar: "bg-zinc-400", dot: "bg-zinc-400" };
    // Premier League 6th is the Conference League place even when ESPN
    // leaves the note blank; other top-five leagues use the same layout
    // only as a fallback when ESPN gives no zone notes at all.
    if (leagueCode === "eng.1" && r.pos === 6)
      return { label: "Conference League", bar: "bg-purple-500", dot: "bg-purple-500" };
    if (!anyNotes && european && rows.length >= 18) {
      if (r.pos <= 4) return { label: "Champions League", bar: "bg-emerald-500", dot: "bg-emerald-500" };
      if (r.pos === 5) return { label: "Europa League", bar: "bg-sky-500", dot: "bg-sky-500" };
      if (r.pos === 6) return { label: "Conference League", bar: "bg-purple-500", dot: "bg-purple-500" };
      if (r.pos >= rows.length - 2) return { label: "Relegation zone", bar: "bg-red-500", dot: "bg-red-500" };
    }
    return null;
  };
  const legendZones: Zone[] = [];
  for (const r of rows) {
    const z = zoneOf(r);
    if (z && !legendZones.some((x) => x.label === z.label)) legendZones.push(z);
  }
  if (rows.length === 0) {
    return <p className="px-4 py-6 text-center text-sm text-zinc-400">Table loading or not available.</p>;
  }
  // Container-query grid rows. Viewport breakpoints were the bug: at a
  // 1024px viewport the shell sidebars (220 + 300 + gaps/padding) leave
  // only ~440px for this table, but the old sm: fixed columns summed to
  // 442px, so minmax(0,1fr) team collapsed to ~0 and names went blank
  // (same on league overview xl, match and team pages). Now columns are
  // chosen by the CONTAINER width and team is minmax(130px,1fr): names
  // can never go below 130px — lower-priority columns hide instead
  // (+/- first, then W/D/L; # Team PL GD PTS always; Form kept on phone).
  // Below ~346px container the inner row keeps its minimum width and
  // scrolls sideways rather than crushing the team column.
  const rowCls = (mini
    ? "fg-st-row fg-st-mini"
    : xg
      ? full
        ? "fg-st-row fg-st-xgfull"
        : "fg-st-row fg-st-xgshort"
      : full
        ? "fg-st-row fg-st-full"
        : "fg-st-row fg-st-short") + (full && !xg && nextOpponents && Object.keys(nextOpponents).length ? " fg-has-next" : "");
  const headCls = "px-0.5 py-2 text-center font-semibold";
  const cellCls = "px-0.5 py-1.5 text-center tabular-nums";
  return (
    <div className="fg-standings">
      <style>{`
        .fg-standings{container-type:inline-size;overflow-x:auto}
        .fg-st-inner{min-width:254px}
        .fg-st-inner-fgfull{min-width:346px}
        .fg-st-inner-fgxg{min-width:310px}
        .fg-st-row{display:grid;align-items:center;font-size:13px}
        .fg-st-mini{grid-template-columns:24px minmax(130px,1fr) 28px 34px 38px}
        .fg-st-short{grid-template-columns:24px minmax(130px,1fr) 28px 34px 38px}
        .fg-st-full{grid-template-columns:24px minmax(130px,1fr) 28px 34px 38px 92px}
        .fg-st-xgshort{grid-template-columns:24px minmax(130px,1fr) 28px 42px 48px 38px}
        .fg-st-xgfull{grid-template-columns:24px minmax(130px,1fr) 28px 42px 48px 38px}
        .fg-col-wdl,.fg-col-gfga,.fg-col-xga,.fg-col-next,.fg-name-full{display:none}
        .fg-st-xgfull .fg-col-form{display:none}
        @container (min-width:436px){
          .fg-col-wdl{display:block}
          .fg-st-short{grid-template-columns:26px minmax(130px,1fr) 30px 28px 28px 28px 34px 38px}
          .fg-st-full{grid-template-columns:26px minmax(130px,1fr) 30px 28px 28px 28px 34px 38px 92px}
          .fg-st-xgshort .fg-col-xga{display:block}
          .fg-st-xgshort{grid-template-columns:26px minmax(130px,1fr) 30px 44px 48px 50px 40px}
          .fg-st-xgfull .fg-col-form{display:block}
          .fg-st-xgfull{grid-template-columns:26px minmax(130px,1fr) 30px 44px 50px 40px 92px}
        }
        @container (min-width:560px){
          .fg-name-short{display:none}
          .fg-name-full{display:block}
        }
        @container (min-width:600px){
          .fg-st-row{font-size:14px}
          .fg-col-gfga{display:block}
          .fg-st-short{grid-template-columns:32px minmax(130px,1fr) 34px 32px 32px 32px 38px 42px}
          .fg-st-full{grid-template-columns:32px minmax(130px,1fr) 34px 32px 32px 32px 54px 38px 42px 96px}
          .fg-st-xgshort{grid-template-columns:32px minmax(130px,1fr) 34px 52px 52px 54px 42px}
          .fg-st-xgfull .fg-col-xga{display:block}
          .fg-st-xgfull{grid-template-columns:32px minmax(130px,1fr) 34px 52px 52px 54px 42px 96px}
        }
        @container (min-width:820px){
          .fg-st-full{grid-template-columns:36px minmax(130px,1fr) 38px 36px 36px 36px 58px 42px 46px 104px}
          .fg-col-next{display:block}
          .fg-st-full.fg-has-next{grid-template-columns:36px minmax(130px,1fr) 38px 36px 36px 36px 58px 42px 46px 104px 128px}
          .fg-st-xgfull{grid-template-columns:36px minmax(130px,1fr) 38px 56px 56px 58px 46px 104px}
        }
      `}</style>
      <div className={`fg-st-inner ${full && !xg ? "fg-st-inner-fgfull" : xg ? "fg-st-inner-fgxg" : ""}`}>
      <div className={`${rowCls} border-b border-zinc-100 text-xs text-zinc-400`}>
        <span className="px-2 py-2 font-semibold">#</span>
        <span className="min-w-0 px-1 py-2 font-semibold">Team</span>
        <span className={headCls}>{full ? "PL" : "P"}</span>
        {xg ? <span className={headCls}>xG</span> : null}
        {xg ? <span className={`fg-col-xga ${headCls}`}>xGA</span> : null}
        {!mini && !xg ? <span className={`fg-col-wdl ${headCls}`}>W</span> : null}
        {!mini && !xg ? <span className={`fg-col-wdl ${headCls}`}>D</span> : null}
        {!mini && !xg ? <span className={`fg-col-wdl ${headCls}`}>L</span> : null}
        {full && !xg ? <span className={`fg-col-gfga ${headCls}`}>+/-</span> : null}
        <span className={headCls}>{xg ? "xGD" : "GD"}</span>
        <span className="px-1 py-2 text-center font-semibold">PTS</span>
        {full ? <span className="fg-col-form px-1 py-2 font-semibold">Form</span> : null}
        {full && !xg && nextOpponents ? <span className="fg-col-next px-1 py-2 font-semibold">Next</span> : null}
      </div>
      <div>
        {shown.map((r, idx) => {
          const zone = zoneOf(r);
          const nextZone = idx + 1 < shown.length ? zoneOf(shown[idx + 1]) : null;
          const zoneEnds = (zone?.label ?? "") !== (nextZone?.label ?? "");
          const isMatchTeam = highlight.some((h) => normTeam(h) === normTeam(r.name));
          return (
            <div
              key={r.pos}
              className={`${rowCls} ${zoneEnds ? "border-b-2 border-zinc-200" : "border-b border-zinc-50"} last:border-b-0 ${isMatchTeam ? "font-extrabold" : ""}`}
            >
              <span className="relative px-2 py-1.5 text-zinc-400 tabular-nums">
                {zone ? <span aria-hidden className={`absolute top-0 bottom-0 left-0 w-1 ${zone.bar}`} title={zone.label} /> : null}
                {r.pos}
              </span>
              <span className="flex min-w-0 items-center gap-1.5 px-1 py-1.5 font-medium text-zinc-800">
                {r.logo ? <img src={r.logo} alt="" width={18} height={18} className="h-[18px] w-[18px] shrink-0 object-contain" loading="lazy" /> : null}
                {r.live ? <LiveResultDot mine={r.liveMine} theirs={r.liveTheirs} /> : null}
                <button type="button" disabled={!onTeam} title={r.name} onClick={() => onTeam?.({ id: r.id, name: r.name, logo: r.logo, league: leagueCode })} className={`min-w-0 flex-1 truncate text-left ${onTeam ? "hover:text-emerald-700 hover:underline" : ""} ${isMatchTeam ? "font-extrabold text-zinc-900" : ""}`}>
                  <span className={mini ? "block truncate" : "fg-name-short block truncate"}>{shortTeamName(r.name)}</span>
                  {mini ? null : <span className="fg-name-full truncate">{r.name}</span>}
                </button>
              </span>
              <span className={cellCls}>{r.p}</span>
              {xg ? <span className={`${cellCls} font-bold`}>{r.xg ?? "-"}</span> : null}
              {xg ? <span className={`fg-col-xga ${cellCls}`}>{r.xga ?? "-"}</span> : null}
              {!mini && !xg ? <span className={`fg-col-wdl ${cellCls}`}>{r.w}</span> : null}
              {!mini && !xg ? <span className={`fg-col-wdl ${cellCls}`}>{r.d}</span> : null}
              {!mini && !xg ? <span className={`fg-col-wdl ${cellCls}`}>{r.l}</span> : null}
              {full && !xg ? <span className={`fg-col-gfga whitespace-nowrap ${cellCls}`}>{r.gf}-{r.ga}</span> : null}
              <span className={cellCls}>{xg ? ((Number(r.xg) || 0) - (Number(r.xga) || 0)).toFixed(2) : r.gd}</span>
              <span className="px-1 py-1.5 text-center font-extrabold text-emerald-700 tabular-nums">{r.pts}</span>
              {full ? <span className="fg-col-form whitespace-nowrap px-0.5 py-1.5"><FormBadges form={r.form} loading={formLoading} /></span> : null}
              {full && !xg && nextOpponents ? (() => { const nx = nextOpponents[normTeam(r.name)]; return <span className="fg-col-next min-w-0 px-1 py-1.5 text-left text-xs text-zinc-500">{nx ? <span className="flex min-w-0 items-center gap-1">{nx.logo ? <img src={nx.logo} alt="" width={16} height={16} className="h-4 w-4 shrink-0 object-contain" loading="lazy" /> : null}<span className="min-w-0"><span className="block truncate font-bold text-zinc-700">{shortTeamName(nx.name)}</span><span className="block truncate">{fmtDay(new Date(nx.date))}</span></span></span> : "-"}</span>; })() : null}
            </div>
          );
        })}
      </div>
      </div>
      {legend && (legendZones.length > 0 || rows.some((r) => r.live)) ? (
        <div className="flex flex-wrap gap-x-4 gap-y-1.5 border-t border-zinc-100 px-4 py-2.5 text-[11px] font-semibold text-zinc-600">
          {legendZones.map((z) => (
            <span key={z.label}><span className={`mr-1.5 inline-block h-2.5 w-2.5 rounded-sm ${z.dot}`} />{z.label}</span>
          ))}
          {rows.some((r) => r.live) ? (
            <>
              <span className="inline-flex items-center gap-1.5"><LiveResultDot mine={1} theirs={0} />Winning now</span>
              <span className="inline-flex items-center gap-1.5"><LiveResultDot mine={0} theirs={0} />Drawing now</span>
              <span className="inline-flex items-center gap-1.5"><LiveResultDot mine={0} theirs={1} />Losing now</span>
            </>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

function FormBadges({ form, loading = false }: { form: string; loading?: boolean }) {
  if (!form && loading) {
    return (
      <span className="inline-flex gap-0.5" aria-label="Form loading" title="Form loading…">
        {[0, 1, 2, 3, 4].map((i) => (
          <span key={i} className="h-4 w-4 animate-pulse rounded bg-zinc-200" />
        ))}
      </span>
    );
  }
  if (!form) return <span className="text-zinc-300">-</span>;
  return (
    <span className="inline-flex gap-0.5" title={`Last ${form.length}: ${form.split("").join(" ")} (oldest first)`}>
      {form.split("").map((r, i) => (
        <span
          key={i}
          className={`flex h-4 w-4 items-center justify-center rounded text-[9px] font-extrabold text-white ${
            r === "W" ? "bg-emerald-500" : r === "L" ? "bg-red-500" : "bg-zinc-400"
          }`}
        >
          {r}
        </span>
      ))}
    </span>
  );
}


/* Nigerian/African TV only: ESPN broadcast strings mix in US channels
   (USA Net, Tele…) that mean nothing to Nigerian viewers. */
function nigerianTvChannels(broadcast?: string): string[] {
  if (!broadcast) return [];
  return [...new Set(broadcast.split(",").map((x) => x.trim()).filter((x) => /supersport|dstv|canal\+|gotv|startimes|africa|nigeria/i.test(x)))];
}
/* Next opponent per team from upcoming fixtures (real feed data only). */
function nextOpponentMap(fixtures: Match[]): Record<string, { name: string; logo?: string; date: string }> {
  const out: Record<string, { name: string; logo?: string; date: string }> = {};
  for (const m of [...fixtures].filter((x) => x.state !== "post").sort((a, b) => a.date.localeCompare(b.date))) {
    if (!out[normTeam(m.home.name)]) out[normTeam(m.home.name)] = { name: m.away.name, logo: m.away.logo, date: m.date };
    if (!out[normTeam(m.away.name)]) out[normTeam(m.away.name)] = { name: m.home.name, logo: m.home.logo, date: m.date };
  }
  return out;
}
/* Fixture difficulty: next 5 opponents colour-coded by their current
   table position (top = hardest). Positions from the live table. */
function FixtureDifficulty({ teamName, upcoming, rows, onOpenMatch }: { teamName: string; upcoming: Match[]; rows: Row[]; onOpenMatch?: (m: Match) => void }) {
  const next5 = upcoming.slice(0, 5);
  if (next5.length === 0 || rows.length === 0) return null;
  const posOf = (name: string) => rows.find((r) => normTeam(r.name) === normTeam(name))?.pos;
  const tone = (pos?: number) => pos === undefined ? "bg-zinc-100 text-zinc-600"
    : pos <= 4 ? "bg-red-500 text-white"
    : pos <= 8 ? "bg-orange-400 text-white"
    : pos >= rows.length - 3 ? "bg-emerald-500 text-white"
    : "bg-amber-300 text-zinc-900";
  const label = (pos?: number) => pos === undefined ? "" : pos <= 4 ? "Hard" : pos <= 8 ? "Tough" : pos >= rows.length - 3 ? "Easier" : "Medium";
  return (
    <section className="overflow-hidden rounded-2xl bg-white shadow-sm">
      <p className="border-b border-zinc-100 bg-zinc-50 px-4 py-3 text-sm font-extrabold text-zinc-800">📅 Fixture difficulty · next {next5.length}</p>
      <div className="grid grid-cols-5 gap-2 px-3 py-3">
        {next5.map((m) => {
          const opp = normTeam(m.home.name) === normTeam(teamName) ? m.away : m.home;
          const home = normTeam(m.home.name) === normTeam(teamName);
          const pos = posOf(opp.name);
          return (
            <button key={m.id} type="button" onClick={() => onOpenMatch?.(m)} className="flex min-w-0 flex-col items-center gap-1 rounded-xl px-1 py-2 text-center hover:bg-zinc-50">
              <span className={`rounded-full px-2 py-0.5 text-[10px] font-black whitespace-nowrap ${tone(pos)}`}>{pos ? `${pos}${pos === 1 ? "st" : pos === 2 ? "nd" : pos === 3 ? "rd" : "th"}` : "—"}</span>
              {opp.logo ? <img src={opp.logo} alt="" className="h-8 w-8 object-contain" loading="lazy" /> : <span className="text-2xl">⚽</span>}
              <span className="w-full truncate text-[11px] leading-tight font-bold text-zinc-800">{shortTeamName(opp.name)}</span>
              <span className="text-[10px] font-semibold text-zinc-400">{home ? "Home" : "Away"} · {fmtDay(new Date(m.date))}</span>
              {label(pos) ? <span className="text-[10px] font-extrabold text-zinc-500">{label(pos)}</span> : null}
            </button>
          );
        })}
      </div>
      <p className="border-t border-zinc-50 px-4 py-2 text-[11px] font-semibold text-zinc-400">Colour = opponent's current league position. Red = hardest run.</p>
    </section>
  );
}
type TotwPlayer = { id?: string; name: string; team: string; pos: string; rating: number; headshot?: string; jersey: string };
const TOTW_CACHE = new Map<LeagueCode, TotwPlayer[]>();
/* Team of the Week: best FOOTGOAL-rated XI (4-3-3) from the latest
   finished round cluster in the feed. Ratings are ours, from match
   stats — labelled as such. Hides when the feed has too little. */
function TeamOfTheWeek({ code, leagueName, onPlayer }: { code: LeagueCode; leagueName: string; onPlayer?: (p: PlayerRef) => void }) {
  const [xi, setXi] = useState<TotwPlayer[] | null>(() => TOTW_CACHE.get(code) ?? null);
  const [loading, setLoading] = useState(!TOTW_CACHE.has(code));
  const [shared, setShared] = useState("");
  const [wikiPics, setWikiPics] = useState<Record<string, string>>({});
  /* ESPN publishes headshots for only ~1-2 players per squad, so fill
     TOTW faces from Wikipedia (shared fetcher handles disambiguation
     names like João Pedro). */
  useEffect(() => {
    const names = (xi ?? []).filter((pl) => !pl.headshot).map((pl) => pl.name);
    if (names.length === 0) return;
    let alive = true;
    void fetchWikiPics(names).then((found) => {
      if (alive && Object.keys(found).length) setWikiPics((prev) => ({ ...prev, ...found }));
    }).catch(() => { /* jersey circles remain */ });
    return () => { alive = false; };
  }, [xi]);
  useEffect(() => {
    if (TOTW_CACHE.has(code)) { setXi(TOTW_CACHE.get(code) ?? null); setLoading(false); return; }
    let alive = true;
    setLoading(true);
    const y = new Date().getFullYear();
    void (async () => {
      try {
        const all = (await Promise.allSettled([
          fetchScoreboardQuery(code, `?dates=${y}&limit=500`),
          fetchScoreboardQuery(code, `?dates=${y - 1}&limit=500`),
        ])).flatMap((r) => r.status === "fulfilled" ? r.value : []);
        const finished = [...new Map(all.filter((m) => m.state === "post" && m.date).map((m) => [m.id, m])).values()]
          .sort((a, b) => b.date.localeCompare(a.date));
        if (finished.length === 0) { if (alive) { setXi([]); setLoading(false); } return; }
        const latest = new Date(finished[0].date).getTime();
        const round = finished.filter((m) => latest - new Date(m.date).getTime() <= 4 * 86400000).slice(0, 12);
        const summaries = await Promise.allSettled(round.map((m) =>
          fetch(`https://site.api.espn.com/apis/site/v2/sports/soccer/${code}/summary?event=${encodeURIComponent(m.eventId ?? m.id.replace(`${code}-`, ""))}`).then((r) => r.json())));
        const cand: TotwPlayer[] = [];
        for (const sm of summaries) {
          if (sm.status !== "fulfilled") continue;
          const heads = new Map<string, string>();
          for (const lu of parseLineups(sm.value)) for (const pl of lu.players) if (pl.headshot) { heads.set(normTeam(pl.name), pl.headshot); if (pl.id) heads.set(`id:${pl.id}`, pl.headshot); }
          for (const st of parsePlayerStats(sm.value)) {
            if (st.rating === null) continue;
            cand.push({ id: st.id, name: st.name, team: st.team, pos: st.pos, rating: st.rating, jersey: st.jersey, headshot: (st.id ? heads.get(`id:${st.id}`) : undefined) ?? heads.get(normTeam(st.name)) });
          }
        }
        const group = (pos: string) => /^G/.test(pos) ? "GK" : /^(D|LB|RB|CB|CD|LWB|RWB)/.test(pos) ? "DEF" : /^(F|LW|RW|ST|CF)/.test(pos) ? "FWD" : "MID";
        const used = new Set<string>();
        const pick = (g: string, n: number) => cand
          .filter((c) => group(c.pos) === g && !used.has(normTeam(c.name)))
          .sort((a, b) => b.rating - a.rating).slice(0, n)
          .map((c) => { used.add(normTeam(c.name)); return c; });
        const team = [...pick("FWD", 3), ...pick("MID", 3), ...pick("DEF", 4), ...pick("GK", 1)];
        const result = team.length === 11 ? team : [];
        TOTW_CACHE.set(code, result);
        if (alive) { setXi(result); setLoading(false); }
      } catch { if (alive) { setXi([]); setLoading(false); } }
    })();
    return () => { alive = false; };
  }, [code]);
  if (!loading && (!xi || xi.length < 11)) return null;
  const lines = xi ? [xi.slice(0, 3), xi.slice(3, 6), xi.slice(6, 10), xi.slice(10, 11)] : [];
  const download = () => {
    if (!xi) return;
    const cv = document.createElement("canvas"); cv.width = 900; cv.height = 1200;
    const g = cv.getContext("2d"); if (!g) return;
    g.fillStyle = "#0a3d2a"; g.fillRect(0, 0, 900, 1200);
    g.fillStyle = "#12805c"; g.fillRect(30, 150, 840, 960);
    g.strokeStyle = "rgba(255,255,255,0.5)"; g.lineWidth = 4;
    g.strokeRect(30, 150, 840, 960);
    g.beginPath(); g.moveTo(30, 630); g.lineTo(870, 630); g.stroke();
    g.beginPath(); g.arc(450, 630, 110, 0, Math.PI * 2); g.stroke();
    g.fillStyle = "#ffffff"; g.textAlign = "center";
    g.font = "900 54px Arial"; g.fillText("FOOTGOAL", 450, 70);
    g.font = "800 34px Arial"; g.fillText(`${leagueName} Team of the Week`, 450, 122);
    const rowsY = [300, 520, 760, 1010];
    lines.forEach((line, li) => {
      line.forEach((pl, i) => {
        const x = 450 + (i - (line.length - 1) / 2) * (840 / Math.max(3, line.length));
        g.beginPath(); g.arc(x, rowsY[li], 42, 0, Math.PI * 2); g.fillStyle = "#ffffff"; g.fill();
        g.fillStyle = "#0a3d2a"; g.font = "900 34px Arial"; g.fillText(pl.jersey || "⚽", x, rowsY[li] + 12);
        g.fillStyle = pl.rating >= 7 ? "#10b981" : "#f59e0b";
        g.beginPath(); g.arc(x + 40, rowsY[li] - 38, 26, 0, Math.PI * 2); g.fill();
        g.fillStyle = "#ffffff"; g.font = "900 24px Arial"; g.fillText(pl.rating.toFixed(1), x + 40, rowsY[li] - 30);
        g.font = "800 28px Arial"; g.fillText(pl.name.split(" ").slice(-1)[0], x, rowsY[li] + 78);
        g.font = "600 22px Arial"; g.fillStyle = "#d1fae5"; g.fillText(shortTeamName(pl.team), x, rowsY[li] + 108);
      });
    });
    g.fillStyle = "#a7f3d0"; g.font = "700 24px Arial";
    g.fillText("FOOTGOAL rating from match stats · footgoal.pages.dev", 450, 1165);
    const a = document.createElement("a");
    a.download = `footgoal-team-of-the-week-${code}.png`;
    a.href = cv.toDataURL("image/png");
    a.click();
  };
  const share = async () => {
    const text = `⭐ ${leagueName} Team of the Week on FOOTGOAL — best-rated XI from the latest round. See it: https://footgoal.pages.dev`;
    try {
      if (navigator.share) { await navigator.share({ title: "FOOTGOAL Team of the Week", text }); setShared("Shared ✅"); }
      else { await navigator.clipboard.writeText(text); setShared("Copied — paste and share ✅"); }
    } catch { /* user cancelled */ }
  };
  return (
    <section className="overflow-hidden rounded-2xl bg-emerald-700 shadow-sm">
      <div className="flex flex-wrap items-center gap-2 bg-[#0a3d2a] px-4 py-3 text-white">
        <p className="min-w-0 flex-1 font-extrabold">⭐ Team of the Week</p>
        <button type="button" onClick={download} disabled={!xi} className="rounded-full bg-white px-3.5 py-1.5 text-xs font-extrabold text-emerald-900 disabled:opacity-50">⬇ Download image</button>
        <button type="button" onClick={() => void share()} className="rounded-full bg-amber-400 px-3.5 py-1.5 text-xs font-extrabold text-zinc-900">Share</button>
      </div>
      {loading || !xi ? (
        <p className="px-4 py-10 text-center text-sm font-bold text-emerald-100">⚽ Picking the best-rated XI from the latest round…</p>
      ) : (
        <div className="relative space-y-5 px-2 py-5">
          <div className="pointer-events-none absolute top-1/2 left-1/2 h-24 w-24 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white/20" />
          {lines.map((line, li) => (
            <div key={li} className="relative flex items-start justify-center gap-1">
              {line.map((pl) => (
                <button key={`${pl.team}-${pl.name}`} type="button" onClick={() => onPlayer?.({ id: pl.id, name: pl.name, team: pl.team, league: code })} className="flex w-[72px] min-w-0 flex-col items-center text-center">
                  <span className="relative">
                    <FaceImg key={`${pl.name}-${wikiPics[normTeam(pl.name)] ?? ""}`} srcs={[pl.headshot, wikiPics[normTeam(pl.name)]]} name={pl.name} jersey={pl.jersey} size={42} ring="ffffff" />
                    <span className={`absolute -top-1.5 -right-2.5 rounded-full px-1.5 py-px text-[10px] font-black whitespace-nowrap text-white shadow ${pl.rating >= 7 ? "bg-emerald-500" : pl.rating >= 6 ? "bg-orange-500" : "bg-red-500"}`}>{pl.rating.toFixed(1)}</span>
                  </span>
                  <span className="mt-1 w-full text-[11px] leading-tight font-bold break-words text-white [text-shadow:0_1px_2px_rgba(0,0,0,0.85)]">{pl.name.split(" ").slice(-1)[0]}</span>
                  <span className="w-full truncate text-[10px] font-semibold text-emerald-100">{shortTeamName(pl.team)}</span>
                </button>
              ))}
            </div>
          ))}
        </div>
      )}
      <p className="bg-[#0a3d2a] px-3 py-2 text-center text-[11px] font-semibold text-emerald-100">Best-rated XI from the latest round · FOOTGOAL rating from match stats{shared ? ` · ${shared}` : ""}</p>
    </section>
  );
}

function NewsChip({ article }: { article: Article }) {
  const category = articleCategory(article);
  const ours = article.source === "FOOTGOAL";
  const label = ours
    ? category && category !== "FOOTGOAL" ? `⚽ FOOTGOAL · ${category}` : "⚽ FOOTGOAL NEWS"
    : category || "FOOTGOAL NEWS";
  return (
    <span
      className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-extrabold tracking-wide uppercase ${
        ours ? "bg-[#0a3d2a] text-white" : "bg-emerald-100 text-emerald-800"
      }`}
    >
      {label}
    </span>
  );
}
function NewsImage({
  article,
  className,
  variant = "card",
}: {
  article: Article;
  className: string;
  variant?: "featured" | "card" | "thumb";
}) {
  /* Fallback chain: sized CDN photo -> original photo -> the article's
     other ESPN photos. Only if every real photo fails do we render
     nothing (no green placeholder box). */
  const chain = [article.image, ...(article.imageFallbacks ?? [])].filter(
    (u): u is string => Boolean(u),
  );
  const chainKey = chain.join("|");
  const [idx, setIdx] = useState(0);
  useEffect(() => {
    setIdx(0);
  }, [chainKey]);
  const src = chain[idx];
  if (!src) return null;
  return (
    <img
      src={src}
      alt=""
      className={`${className} block bg-zinc-100 object-cover object-center`}
      loading={variant === "featured" ? "eager" : "lazy"}
      decoding="async"
      referrerPolicy="no-referrer"
      onError={() => setIdx((i) => i + 1)}
    />
  );
}
function NewsList({
  articles,
  featured = false,
  grid = false,
  onOpenArticle,
}: {
  articles: Article[];
  featured?: boolean;
  grid?: boolean;
  onOpenArticle?: (a: Article, pool: Article[]) => void;
}) {
  if (articles.length === 0) {
    return (
      <p className="px-4 py-8 text-center text-sm text-zinc-400">
        ⚽ News loading… if it stays empty, check back in a moment.
      </p>
    );
  }
  /* Featured slot must be a story with a real picture — never a huge
     placeholder. Imageless stories still list below as text. */
  const first = featured || grid ? articles.find((a) => a.image) : undefined;
  const rest = first ? articles.filter((a) => a !== first) : articles;
  const shown = featured || grid ? rest.slice(0, 11) : articles.slice(0, 12);
  const card = (a: Article) => (
    <button
      type="button"
      key={a.id}
      onClick={() => onOpenArticle?.(a, articles)}
      className="fg-card-in block w-full overflow-hidden rounded-2xl bg-white text-left shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
    >
      <NewsImage article={a} className="aspect-[16/9] w-full" variant="card" />
      <span className="block px-4 py-3">
        <NewsChip article={a} />
        <span className="mt-2 block font-extrabold leading-snug text-zinc-900">{articleHeadline(a)}</span>
        {articleDescription(a) ? (
          <span className="mt-1.5 line-clamp-2 block text-sm leading-relaxed text-zinc-500">
            {articleDescription(a)}
          </span>
        ) : null}
        <span className="mt-2 block text-xs text-zinc-400">{timeAgo(a.published)}</span>
      </span>
    </button>
  );
  return (
    <div>
      {(featured || grid) && first ? (
        <button type="button" onClick={() => onOpenArticle?.(first, articles)} className="block w-full text-left">
          <NewsImage article={first} className="aspect-[16/9] w-full" variant="featured" />
          <div className="px-4 py-4">
            <NewsChip article={first} />
            <p className="mt-2 text-lg font-extrabold leading-snug text-zinc-900 sm:text-xl">
              {articleHeadline(first)}
            </p>
            {articleDescription(first) ? (
              <p className="mt-1.5 line-clamp-3 text-sm leading-relaxed text-zinc-500">
                {articleDescription(first)}
              </p>
            ) : null}
            <p className="mt-2 text-xs text-zinc-400">{timeAgo(first.published)}</p>
          </div>
        </button>
      ) : null}
      {grid ? (
        <div className="grid gap-4 bg-zinc-50 p-4 sm:grid-cols-2">{shown.map(card)}</div>
      ) : (
        shown.map((a) => (
          <button
            type="button"
            key={a.id}
            onClick={() => onOpenArticle?.(a, articles)}
            className="fg-news-item flex w-full gap-3 border-t border-zinc-100 px-4 py-3 text-left hover:bg-emerald-50/60"
          >
            <NewsImage
              article={a}
              className="aspect-[4/3] w-24 shrink-0 self-start rounded-xl sm:w-28"
              variant="thumb"
            />
            <span className="min-w-0">
              <NewsChip article={a} />
              <span className="mt-1 block text-sm font-extrabold leading-snug text-zinc-900">
                {articleHeadline(a)}
              </span>
              {articleDescription(a) ? (
                <span className="mt-0.5 line-clamp-2 block text-xs leading-relaxed text-zinc-500">
                  {articleDescription(a)}
                </span>
              ) : null}
              <span className="mt-1 block text-xs text-zinc-400">{timeAgo(a.published)}</span>
            </span>
          </button>
        ))
      )}
    </div>
  );
}


/* Long-form article INSIDE FOOTGOAL (user reference 2026-12-30):
   long serif paragraphs, Editor's Picks box on the right on desktop
   (below the story on phone) with 3 related stories, then more news.
   Clicking any related story opens it here too — visitors never leave
   FOOTGOAL. Body text is FOOTGOAL's own write-up (buildArticleSections). */
function NewsReader({
  article,
  pool,
  fallbackPool = [],
  onBack,
  onOpenArticle,
}: {
  article: Article;
  pool: Article[];
  fallbackPool?: Article[];
  onBack: () => void;
  onOpenArticle: (a: Article, pool: Article[]) => void;
}) {
  const headline = articleHeadline(article);
  const author = articleAuthor(article);
  const combined = [...pool, ...fallbackPool];
  const editorsPicks = relatedArticles(article, combined, 3);
  const pickIds = new Set(editorsPicks.map((a) => a.id + articleHeadline(a)));
  const moreNews = relatedArticles(article, combined, 9).filter((a) => !pickIds.has(a.id + articleHeadline(a))).slice(0, 6);
  const sections = buildArticleSections(article);
  const open = (a: Article) => { onOpenArticle(a, combined); window.scrollTo({ top: 0, behavior: "smooth" }); };
  return (
    <div className="mx-auto max-w-7xl px-3 py-4 sm:px-4">
      <div className="mb-3 flex items-center justify-between gap-3">
        <button type="button" onClick={onBack} className="rounded-full bg-white px-4 py-2 text-sm font-extrabold text-emerald-800 shadow-sm hover:bg-emerald-50">← Back to news</button>
        <ShareButton title={`${headline} — FOOTGOAL`} text={`${headline} — read it on FOOTGOAL:`} className="rounded-full bg-[#0a3d2a] px-4 py-2 text-sm font-extrabold text-white shadow-sm hover:bg-emerald-800" />
      </div>
      <article className="overflow-hidden rounded-3xl bg-white shadow-sm">
        <header className="px-4 pt-5 sm:px-8 sm:pt-8">
          <NewsChip article={article} />
          <h1 className="mt-3 max-w-4xl text-3xl leading-tight font-black tracking-tight text-zinc-900 sm:text-4xl lg:text-[44px]">{headline}</h1>
          {articleDescription(article) ? (
            <p className="mt-3 max-w-3xl text-base leading-relaxed font-medium text-zinc-500 sm:text-lg">{articleDescription(article)}</p>
          ) : null}
          <p className="mt-4 border-b border-zinc-100 pb-4 text-xs font-bold tracking-wide text-zinc-400 uppercase">
            FOOTGOAL News{author ? ` · ${author}` : ""} · {timeAgo(article.published)}
          </p>
        </header>
        <NewsImage article={article} className="aspect-[16/9] w-full" variant="featured" />
        <div className="grid gap-8 px-4 py-6 sm:px-8 sm:py-8 lg:grid-cols-[minmax(0,1fr)_320px] lg:gap-12">
          <div className="min-w-0">
            {sections.map((section, si) => (
              <section key={section.heading} className={si > 0 ? "mt-8" : ""}>
                <h2 className="text-xl font-black tracking-tight text-zinc-900 sm:text-2xl">{section.heading}</h2>
                {section.paragraphs.map((para, pi) => (
                  <p key={pi} className={`mt-4 font-serif text-[17px] leading-8 text-zinc-700 sm:text-lg sm:leading-9 ${si === 0 && pi === 0 ? "text-lg leading-9 text-zinc-800 sm:text-xl sm:leading-10" : ""}`}>{para}</p>
                ))}
              </section>
            ))}
            <p className="mt-10 rounded-2xl bg-emerald-50 px-4 py-3 text-sm leading-relaxed font-semibold text-emerald-900">
              ⚽ FOOTGOAL write-up from the latest story details. Follow FOOTGOAL for updates as clubs confirm more — live scores, tables, transfers and news, all in Nigeria time.
            </p>
          </div>
          {editorsPicks.length > 0 ? (
            <aside className="min-w-0">
              <div className="overflow-hidden rounded-2xl border border-zinc-200 lg:sticky lg:top-24">
                <p className="border-b border-zinc-100 bg-zinc-50 px-4 py-3 text-xs font-black tracking-[0.14em] text-zinc-500 uppercase">Editor&apos;s Picks</p>
                <div>
                  {editorsPicks.map((a) => (
                    <button key={a.id + articleHeadline(a)} type="button" onClick={() => open(a)} className="flex w-full items-start gap-3 border-b border-zinc-100 px-4 py-3.5 text-left last:border-b-0 hover:bg-emerald-50/60">
                      <NewsImage article={a} className="aspect-[4/3] w-20 shrink-0 rounded-lg" variant="thumb" />
                      <span className="min-w-0">
                        <span className="fg-article-link block text-[15px] leading-snug font-extrabold text-emerald-800">{articleHeadline(a)}</span>
                        <span className="mt-1 block text-xs font-semibold text-zinc-400">{articleAuthor(a) || timeAgo(a.published)}</span>
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            </aside>
          ) : null}
        </div>
        {moreNews.length > 0 ? (
          <section className="border-t border-zinc-100 px-4 py-6 sm:px-8">
            <h2 className="text-xl font-black tracking-tight text-zinc-900">More news</h2>
            <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {moreNews.map((a) => (
                <button key={a.id + articleHeadline(a)} type="button" onClick={() => open(a)} className="overflow-hidden rounded-2xl border border-zinc-100 bg-white text-left shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">
                  <NewsImage article={a} className="aspect-[16/9] w-full" variant="card" />
                  <span className="block px-4 py-3">
                    <NewsChip article={a} />
                    <span className="mt-2 block leading-snug font-extrabold text-zinc-900">{articleHeadline(a)}</span>
                    <span className="mt-2 block text-xs text-zinc-400">{timeAgo(a.published)}</span>
                  </span>
                </button>
              ))}
            </div>
          </section>
        ) : null}
      </article>
    </div>
  );
}

function ConfirmedTransfers({ transfers, articles = [], leagueName, onOpenArticle }: { transfers: Transfer[]; articles?: Article[]; leagueName: string; onOpenArticle?: (a: Article, pool: Article[]) => void }) {
  const [fx, setFx] = useState<Record<string, number> | null>(null);
  const prefCurrency = loadPrefs().currency;
  useEffect(() => {
    let alive = true;
    fetch("https://open.er-api.com/v6/latest/USD").then((r) => r.json())
      .then((d) => { if (alive && d?.rates) setFx(d.rates as Record<string, number>); })
      .catch(() => { /* keep original fee text */ });
    return () => { alive = false; };
  }, []);
  const formatFee = (fee: string): string => {
    const m = fee.trim().match(/^([£$€₦])\s*([\d,.]+)\s*([mk])?/i);
    if (!m || !fx) return fee;
    const from = m[1] === "£" ? "GBP" : m[1] === "€" ? "EUR" : m[1] === "₦" ? "NGN" : "USD";
    const to = prefCurrency.startsWith("NGN") ? "NGN" : prefCurrency.startsWith("GBP") ? "GBP" : prefCurrency.startsWith("EUR") ? "EUR" : "USD";
    if (from === to || !fx[from] || !fx[to]) return fee;
    const amount = Number(m[2].replace(/,/g, "")) * (m[3]?.toLowerCase() === "m" ? 1e6 : m[3]?.toLowerCase() === "k" ? 1e3 : 1);
    if (!Number.isFinite(amount) || amount <= 0) return fee;
    const converted = amount / fx[from] * fx[to];
    const sym = to === "NGN" ? "₦" : to === "GBP" ? "£" : to === "EUR" ? "€" : "$";
    const short = converted >= 1e9 ? `${(converted / 1e9).toFixed(2)}bn` : converted >= 1e6 ? `${(converted / 1e6).toFixed(1)}m` : converted >= 1e3 ? `${Math.round(converted / 1e3)}k` : `${Math.round(converted)}`;
    return `\u2248 ${sym}${short} (${fee})`;
  };
  if (transfers.length === 0 && articles.length === 0) {
    return (
      <div className="px-4 py-8 text-center">
        <p className="text-3xl">🔁</p>
        <p className="mt-2 font-bold text-zinc-700">No confirmed transfers yet this window</p>
        <p className="mt-1 text-sm text-zinc-400">
          Confirmed {leagueName} deals will appear here automatically as clubs announce them.
          Rumours are below.
        </p>
      </div>
    );
  }
  const clubs = [...new Set(transfers.flatMap((t) => [t.to, t.from]).filter(Boolean))].sort();
  const row = (t: Transfer, dir: "in" | "out") => (
    <div key={`${dir}-${t.id}`} className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-zinc-50 px-4 py-2.5 text-sm last:border-b-0">
      <span className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold text-white ${dir === "in" ? "bg-emerald-600" : "bg-red-500"}`}>
        {dir === "in" ? "IN" : "OUT"}
      </span>
      <span className="font-extrabold text-zinc-900">{t.player}</span>
      <span className="text-zinc-500">
        {t.from || "Free agent"} → {t.to || "Released"}
      </span>
      <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-xs font-bold text-zinc-600">{t.type}</span>
      {t.fee ? <span className="font-bold text-emerald-700" title="Converted at today exchange rate">{formatFee(t.fee)}</span> : null}
      {t.date ? <span className="ml-auto text-xs text-zinc-400">{t.date}</span> : null}
    </div>
  );
  return (
    <div>
      {articles.length > 0 ? (
        <div className="border-b border-zinc-100">
          <p className="bg-emerald-50/70 px-4 py-2 text-sm font-extrabold text-zinc-800">
            Confirmed automatically · {leagueName}
          </p>
          {articles.map((a) => (
            <button
              type="button"
              key={a.id}
              onClick={() => onOpenArticle?.(a, articles)}
              className="flex w-full flex-wrap items-center gap-x-3 gap-y-1 border-b border-zinc-50 px-4 py-2.5 text-left text-sm last:border-b-0 hover:bg-emerald-50/60"
            >
              <span className="rounded-full bg-emerald-600 px-2 py-0.5 text-[10px] font-extrabold text-white">DONE DEAL</span>
              <span className="min-w-0 flex-1 font-bold text-zinc-900">{articleHeadline(a)}</span>
              <span className="text-xs text-zinc-400">{timeAgo(a.published)}</span>
            </button>
          ))}
        </div>
      ) : null}
      {clubs.map((club) => {
        const ins = transfers.filter((t) => t.to === club);
        const outs = transfers.filter((t) => t.from === club);
        return (
          <div key={club} className="border-b border-zinc-100 last:border-b-0">
            <p className="bg-emerald-50/70 px-4 py-2 text-sm font-extrabold text-zinc-800">{club}</p>
            {ins.map((t) => row(t, "in"))}
            {outs.map((t) => row(t, "out"))}
          </div>
        );
      })}
    </div>
  );
}

function LeaderCard({ title, rows, unit, note, loading = false, emptyText, onPlayer, league }: { title: string; rows: Scorer[]; unit: string; note?: string; loading?: boolean; emptyText?: string; onPlayer?: (p: PlayerRef) => void; league?: LeagueCode }) {
  const shown = useScorerTeams(withTiedCutoff(rows, 5));
  const [wikiPics, setWikiPics] = useState<Record<string, string>>({});
  const picKey = shown.map((r) => r.name).join("|");
  useEffect(() => {
    if (!picKey) return;
    let alive = true;
    void fetchWikiPics(picKey.split("|"), Object.fromEntries(shown.map((r) => [normTeam(r.name), r.team]))).then((found) => {
      if (alive && Object.keys(found).length) setWikiPics((prev) => ({ ...prev, ...found }));
    }).catch(() => { /* known-photo / circle fallback in FaceImg */ });
    return () => { alive = false; };
  }, [picKey]);
  return (
    <section className="overflow-hidden rounded-2xl bg-white shadow-sm">
      <p className="border-b border-zinc-100 bg-zinc-50 px-4 py-3 text-sm font-extrabold text-zinc-800">{title}</p>
      {rows.length === 0 ? (
        <p className="px-4 py-6 text-center text-sm text-zinc-400">
          {loading ? "⚽ Loading player stats…" : emptyText ?? "No player stats in the feed for this league yet."}
        </p>
      ) : (
        shown.map((s, i) => (
          <div key={`${s.name}-${i}`} className="flex items-center gap-3 border-b border-zinc-50 px-4 py-2 text-sm last:border-b-0">
            <span className="w-4 text-zinc-400 tabular-nums">{tiedRank(shown, i)}</span>
            <FaceImg key={`${s.name}-${wikiPics[normTeam(s.name)] ?? ""}`} srcs={[s.headshot, wikiPics[normTeam(s.name)]]} name={s.name} jersey="" size={32} ring="d4d4d8" />
            <span className="min-w-0 flex-1">
              <button type="button" disabled={!onPlayer} onClick={() => onPlayer?.({ id: s.id, name: s.name, team: s.team, league })} className={`block truncate text-left font-semibold text-zinc-800 ${onPlayer ? "hover:text-emerald-700 hover:underline" : ""}`}>{s.name}</button>
              {(s.team || (/^\s*(h\.?\s+|harvey\s+)?barnes\s*$/i.test(s.name) ? "Newcastle United" : "")) ? <span className="block truncate text-xs text-zinc-400">{s.team || (/^\s*(h\.?\s+|harvey\s+)?barnes\s*$/i.test(s.name) ? "Newcastle United" : "")}</span> : null}
            </span>
            <span className="rounded-full bg-emerald-600 px-2.5 py-0.5 font-extrabold text-white tabular-nums" title={unit}>
              {s.goals}
            </span>
          </div>
        ))
      )}
      {note ? <p className="border-t border-zinc-100 px-4 py-2.5 text-xs text-zinc-400">{note}</p> : null}
    </section>
  );
}

function TeamStatCard({
  title,
  rows,
  value,
}: {
  title: string;
  rows: { name: string; logo?: string; v: number }[];
  value: (v: number) => string;
}) {
  return (
    <section className="overflow-hidden rounded-2xl bg-white shadow-sm">
      <p className="border-b border-zinc-100 bg-zinc-50 px-4 py-3 text-sm font-extrabold text-zinc-800">{title}</p>
      {rows.length === 0 ? (
        <p className="px-4 py-6 text-center text-sm text-zinc-400">Not available yet.</p>
      ) : (
        rows.slice(0, 3).map((r, i) => (
          <div key={r.name} className="flex items-center gap-3 border-b border-zinc-50 px-4 py-2.5 text-sm last:border-b-0">
            <span className="w-4 text-zinc-400 tabular-nums">{i + 1}</span>
            {r.logo ? <img src={r.logo} alt="" className="h-6 w-6 object-contain" loading="lazy" /> : null}
            <span className="min-w-0 flex-1 truncate font-semibold text-zinc-800">{r.name}</span>
            <span className="rounded-full bg-[#0a3d2a] px-2.5 py-0.5 font-extrabold text-white tabular-nums">{value(r.v)}</span>
          </div>
        ))
      )}
    </section>
  );
}

const LEAGUE_TABS: { key: LeagueTab; label: string }[] = [
  { key: "overview", label: "Overview" },
  { key: "table", label: "Table" },
  { key: "fixtures", label: "Fixtures" },
  { key: "players", label: "Player stats" },
  { key: "teams", label: "Team stats" },
  { key: "transfers", label: "Transfers" },
  { key: "seasons", label: "Seasons" },
  { key: "news", label: "News" },
];

function LeagueView({
  code,
  liveMatches = [],
  initialTab,
  onTabChange,
  favorites,
  flashIds,
  onFav,
  onBack,
  onOpenMatch,
  onTeam,
  onPlayer,
  onOpenArticle,
}: {
  code: LeagueCode;
  liveMatches?: Match[];
  initialTab: LeagueTab;
  onTabChange?: (t: LeagueTab) => void;
  favorites: string[];
  flashIds: string[];
  onFav: (m: Match) => void;
  onBack: () => void;
  onOpenMatch?: (m: Match) => void;
  onTeam?: (t: TeamRef) => void;
  onPlayer?: (p: PlayerRef) => void;
  onOpenArticle?: (a: Article, pool: Article[]) => void;
}) {
  const league = leagueOf(code);
  const [tab, setTabState] = useState<LeagueTab>(initialTab);
  useEffect(() => { setTabState(initialTab); }, [initialTab]);
  const setTab = (t: LeagueTab) => { setTabState(t); onTabChange?.(t); };
  const [rows, setRows] = useState<Row[]>([]);
  const [seasonRows, setSeasonRows] = useState<Row[] | null>(null);
  const [season, setSeason] = useState(() => currentSeasonStartYear());
  const [seasonMsg, setSeasonMsg] = useState("");
  const [fixtures, setFixtures] = useState<Match[]>([]);
  const [fixturesMode, setFixturesMode] = useState<"upcoming" | "recent">("upcoming");
  const [fixturesLoading, setFixturesLoading] = useState(true);
  const [leaders, setLeaders] = useState<LeagueLeaders>(
    () => LEADERS_CACHE.get(leadersCacheKey(code))?.data ?? { goals: [], assists: [], note: "" },
  );
  const [leadersLoading, setLeadersLoading] = useState(!LEADERS_CACHE.has(leadersCacheKey(code)));
  const [news, setNews] = useState<Article[]>([]);
  const [transfers, setTransfers] = useState<Transfer[]>([]);
  const [autoTransferNews, setAutoTransferNews] = useState<Article[]>([]);
  const [split, setSplit] = useState<"all" | "home" | "away" | "xg" | "last5">("all");
  const [seasonResults, setSeasonResults] = useState<Match[]>([]);
  const [following, setFollowing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [formMap, setFormMap] = useState<Record<string, string>>(() => FORM_CACHE.get(code) ?? {});
  const [formLoading, setFormLoading] = useState(!FORM_CACHE.has(code));

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem("footgoal-followed-leagues");
      setFollowing(raw ? (JSON.parse(raw) as string[]).includes(code) : false);
    } catch {
      /* ignore */
    }
  }, [code]);

  const toggleFollow = () => {
    setFollowing((prev) => {
      try {
        const raw = window.localStorage.getItem("footgoal-followed-leagues");
        const list: string[] = raw ? (JSON.parse(raw) as string[]) : [];
        const next = prev ? list.filter((c) => c !== code) : [...new Set([...list, code])];
        window.localStorage.setItem("footgoal-followed-leagues", JSON.stringify(next));
      } catch {
        /* ignore */
      }
      return !prev;
    });
  };

  useEffect(() => {
    setTransfers(loadTransfers());
    let live = true;
    void sbLoadTransfers().then((merged) => {
      if (live) setTransfers(merged);
    });
    return () => {
      live = false;
    };
  }, [code]);

  // Confirmed transfers update AUTOMATICALLY: league news fetched
  // when the Transfers tab opens and every 5 minutes while viewing.
  useEffect(() => {
    if (tab !== "transfers") return;
    let alive = true;
    const load = () => {
      fetchLeagueNewsOnly(code)
        .then((list) => { if (alive) setAutoTransferNews(list); })
        .catch(() => { /* keep last good list; next tick retries */ });
    };
    load();
    const t = setInterval(load, 5 * 60 * 1000);
    return () => { alive = false; clearInterval(t); };
  }, [code, tab]);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    Promise.allSettled([
      fetch(`https://site.api.espn.com/apis/v2/sports/soccer/${code}/standings`).then((r) => r.json()),
      fetchNews(code),
    ]).then(([st, nw]) => {
      if (!alive) return;
      if (st.status === "fulfilled") setRows(parseStandings(st.value as never));
      if (nw.status === "fulfilled") setNews(nw.value as Article[]);
      setLoading(false);
    });
    return () => {
      alive = false;
    };
  }, [code]);

  useEffect(() => {
    const cached = FORM_CACHE.get(code);
    if (cached) {
      setFormMap(cached);
      setFormLoading(false);
      return;
    }
    let alive = true;
    setFormLoading(true);
    const formTimer = setTimeout(() => alive && setFormLoading(false), 12000);
    fetchLeagueForm(code)
      .then((form) => {
        if (Object.keys(form).length > 0) FORM_CACHE.set(code, form);
        if (!alive) return;
        setFormMap(form);
        setFormLoading(false);
      })
      .catch(() => {
        if (!alive) return;
        setFormMap({});
        setFormLoading(false);
      })
      .finally(() => clearTimeout(formTimer));
    return () => {
      alive = false;
      clearTimeout(formTimer);
    };
  }, [code]);

  useEffect(() => {
    let alive = true;
    setFixturesLoading(true);
    fetchLeagueFixtures(code)
      .then(({ matches, mode }) => {
        if (!alive) return;
        setFixtures(matches);
        setFixturesMode(mode);
        setFixturesLoading(false);
      })
      .catch(() => {
        if (!alive) return;
        setFixtures([]);
        setFixturesLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [code]);

  // Season results for computing Home/Away splits (standings carry none).
  useEffect(() => {
    if ((split !== "home" && split !== "away" && split !== "last5") || seasonResults.length > 0) return;
    let alive = true;
    const y = new Date().getFullYear();
    void Promise.allSettled([
      fetchScoreboardQuery(code, `?dates=${y}&limit=500`),
      fetchScoreboardQuery(code, `?dates=${y - 1}&limit=500`),
    ]).then((results) => {
      if (!alive) return;
      const all = results.flatMap((r) => (r.status === "fulfilled" ? r.value : []));
      setSeasonResults([...new Map(all.map((m) => [m.id, m])).values()]);
    });
    return () => { alive = false; };
  }, [code, split, seasonResults.length]);

  useEffect(() => {
    if (!LEADERS_CACHE.has(leadersCacheKey(code))) setLeadersLoading(true);
  }, [code]);
  useLeadersRefresh(code, (data) => {
    setLeaders(data);
    setLeadersLoading(false);
  });

  const rowsWithForm: Row[] = rows.map((r) =>
    r.form ? r : { ...r, form: formMap[normTeam(r.name)] ?? "" },
  );
  // Live provisional table: parent polls today's scoreboards every 1s
  // while live, so positions/points/GD move as goals go in. Fixtures are
  // only a fallback for leagues the parent does not poll.
  const polledLive = useLeagueLiveMatches(code, liveMatches.length === 0);
  const liveSource = liveMatches.length ? liveMatches : polledLive.length ? polledLive : fixtures;
  const finishedCounts = useSeasonFinishedCounts(code, hasRecentResult(liveSource));
  const liveRowsWithForm: Row[] = liveTableRows(rowsWithForm, liveSource, code, finishedCounts);
  useStandingsRefresh(code, hasRecentResult(liveSource), setRows);

  const pickSeason = async (year: number) => {
    setSeason(year);
    setSeasonMsg("Loading season…");
    try {
      const res = await fetch(
        `https://site.api.espn.com/apis/v2/sports/soccer/${code}/standings?season=${year}`,
      );
      const parsed = parseStandings(await res.json());
      if (parsed.length > 0) {
        setSeasonRows(parsed);
        setSeasonMsg("");
      } else {
        setSeasonRows(null);
        setSeasonMsg(`Season ${year}/${year + 1} table is not available from the data feed.`);
      }
    } catch {
      setSeasonRows(null);
      setSeasonMsg(`Season ${year}/${year + 1} table is not available from the data feed.`);
    }
  };

  const last5Rows: Row[] = (() => {
    const finished = seasonResults.filter((m) => m.state === "post").sort((a, b) => a.date.localeCompare(b.date));
    return liveRowsWithForm.map((r) => {
      const mine = finished.filter((m) => normTeam(m.home.name) === normTeam(r.name) || normTeam(m.away.name) === normTeam(r.name)).slice(-5);
      let w = 0, d = 0, l = 0, gf = 0, ga = 0; const form: string[] = [];
      for (const m of mine) {
        const home = normTeam(m.home.name) === normTeam(r.name);
        const f = Number(home ? m.home.score : m.away.score) || 0;
        const a = Number(home ? m.away.score : m.home.score) || 0;
        gf += f; ga += a;
        if (f > a) { w++; form.push("W"); } else if (f < a) { l++; form.push("L"); } else { d++; form.push("D"); }
      }
      return { ...r, p: String(mine.length), w: String(w), d: String(d), l: String(l), gf: String(gf), ga: String(ga), gd: gf - ga > 0 ? `+${gf - ga}` : String(gf - ga), pts: String(w * 3 + d), form: form.join("") };
    }).sort((a, b) => Number(b.pts) - Number(a.pts) || Number(b.gd) - Number(a.gd) || Number(b.gf) - Number(a.gf))
      .map((r, i) => ({ ...r, pos: i + 1 }));
  })();
  const nextOpps = nextOpponentMap(fixtures);
  const splitRows: Row[] =
    split === "all"
      ? liveRowsWithForm
      : split === "last5"
        ? last5Rows
      : split === "xg"
        ? [...liveRowsWithForm]
            .sort((a, b) => ((Number(b.xg) || 0) - (Number(b.xga) || 0)) - ((Number(a.xg) || 0) - (Number(a.xga) || 0)) || (Number(b.xg) || 0) - (Number(a.xg) || 0))
            .map((r, i) => ({ ...r, pos: i + 1 }))
        : withLiveDots(splitTableRows(rowsWithForm, seasonResults, split), liveRowsWithForm);

  const perMatch = (pick: (r: Row) => string, asc = false) =>
    liveRowsWithForm
      .filter((r) => Number(r.p) > 0 && pick(r) !== "-")
      .map((r) => ({ name: r.name, logo: r.logo, v: Number(pick(r)) / Number(r.p) }))
      .sort((a, b) => (asc ? a.v - b.v : b.v - a.v));
  const cleanSheets = liveRowsWithForm
    .filter((r) => r.cleanSheets !== "-")
    .map((r) => ({ name: r.name, logo: r.logo, v: Number(r.cleanSheets) }))
    .sort((a, b) => b.v - a.v);
  const goalsPlusAssists: Scorer[] = (() => {
    const map = new Map<string, Scorer & { total: number }>();
    for (const s of [...leaders.goals, ...leaders.assists]) {
      const key = s.id ? `id:${s.id}` : normTeam(s.name);
      const cur = [...map.values()].find(
        (x) => (s.id && x.id === s.id) || normTeam(x.name) === normTeam(s.name),
      ) ?? { ...s, total: 0 };
      cur.total += Number(s.goals || 0);
      cur.team = cur.team || s.team;
      cur.headshot = cur.headshot ?? s.headshot;
      if (s.id && !cur.id) cur.id = s.id;
      map.set(key, cur);
    }
    return [...map.values()]
      .sort((a, b) => b.total - a.total || a.name.localeCompare(b.name))
      .map((s) => ({ ...s, goals: String(s.total) }));
  })();
  const leagueTransfers = transfers
    .filter((t) => !t.league || t.league === "all" || t.league === code)
    .sort((a, b) => (b.date || "").localeCompare(a.date || ""));
  const confirmedArticles = autoConfirmedTransfers(autoTransferNews);
  const confirmedHeadlines = new Set(confirmedArticles.map((a) => a.headline.toLowerCase()));
  const transferNews = news.filter((a) =>
    /transfer|sign|deal|loan|rumou?r|bid|contract|move|join/i.test(`${a.headline} ${a.description}`) &&
    !confirmedHeadlines.has(a.headline.toLowerCase()) &&
    !isConfirmedTransferArticle(a),
  );
  const fixtureDays = [...new Set(fixtures.map((m) => fmtDay(new Date(m.date))))];
  // Knockout cups have no league table in the feed (FA Cup / World Cup
  // standings return no entries) -- show next ties / recent results
  // instead of a blank table.
  const noTable = !loading && rows.length === 0;
  const cupTeams = [...new Set(fixtures.flatMap((m) => [m.home.name, m.away.name]))].filter(
    (n) => n && n !== "TBC",
  );
  const nextFixture = fixturesMode === "upcoming" ? fixtures[0] : undefined;
  const cupCard = (
    <section className="overflow-hidden rounded-2xl bg-white shadow-sm">
      <p className="border-b border-zinc-100 bg-[#0a3d2a] px-4 py-3 text-sm font-extrabold text-white">
        🏆 {league.name} is a knockout cup — no league table
      </p>
      {fixturesLoading ? (
        <p className="px-4 py-10 text-center text-sm text-zinc-400">⚽ Loading {league.name} matches…</p>
      ) : fixtures.length === 0 ? (
        <p className="px-4 py-10 text-center text-sm text-zinc-400">
          No {league.name} matches in the feed right now. Check the News tab for the latest.
        </p>
      ) : (
        <>
          <p className="border-b border-zinc-100 bg-zinc-50 px-4 py-2.5 text-sm font-extrabold text-zinc-700">
            {fixturesMode === "recent"
              ? `Recent ${league.name} results`
              : `Next ${league.name} fixtures${nextFixture ? ` · from ${fmtDay(new Date(nextFixture.date))}` : ""}`}
          </p>
          {fixtures.slice(0, 10).map((m) => (
            <div key={m.id}>
              <p className="bg-zinc-50/60 px-4 pt-2 text-xs font-bold text-zinc-400">
                {fmtDay(new Date(m.date))}
              </p>
              <MatchRow m={m} fav={favorites.includes(favKey(m))} flash={flashIds.includes(m.id)} onFav={onFav} onOpen={onOpenMatch} onTeam={onTeam} />
            </div>
          ))}
          <button
            type="button"
            onClick={() => setTab("fixtures")}
            className="w-full px-4 py-3 text-sm font-extrabold text-emerald-700 hover:bg-emerald-50"
          >
            See all {fixtures.length} {fixturesMode === "recent" ? "results" : "fixtures"} →
          </button>
        </>
      )}
    </section>
  );

  return (
    <div className="min-w-0">
      <button type="button" onClick={onBack} className="mb-3 text-sm font-bold text-emerald-700 hover:underline">
        ← All matches
      </button>
      <section className="overflow-hidden rounded-2xl bg-white shadow-sm">
        <div className="flex flex-wrap items-center gap-3 px-5 py-4">
          <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-50 text-3xl">{league.flag}</span>
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-2xl font-extrabold text-zinc-900">{league.name}</h1>
            <p className="text-sm text-zinc-400">{league.country}</p>
          </div>
          <button
            type="button"
            onClick={toggleFollow}
            className={`rounded-full px-5 py-2 text-sm font-extrabold ${
              following ? "bg-emerald-600 text-white" : "bg-zinc-900 text-white hover:bg-zinc-700"
            }`}
          >
            {following ? "★ Following" : "Follow"}
          </button>
            <button type="button" onClick={() => downloadIcs(league.name, fixtures)} className="rounded-full bg-emerald-50 px-4 py-2 text-sm font-extrabold text-emerald-800">📅 Sync fixtures to calendar</button>
            <ShareButton title={`${league.name} on FOOTGOAL`} text={`${league.name} live scores, table and fixtures on FOOTGOAL:`} className="rounded-full bg-zinc-100 px-4 py-2 text-sm font-extrabold text-zinc-800" />
        </div>
        <nav className="flex gap-1 overflow-x-auto border-t border-zinc-100 px-3">
          {LEAGUE_TABS.map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => setTab(t.key)}
              className={`whitespace-nowrap border-b-[3px] px-3 py-3 text-sm font-bold ${
                tab === t.key
                  ? "border-emerald-600 text-zinc-900"
                  : "border-transparent text-zinc-400 hover:text-zinc-700"
              }`}
            >
              {t.label}
            </button>
          ))}
        </nav>
      </section>

      <div className="mt-4">
        {loading ? (
          <div className="rounded-2xl bg-white py-16 text-center text-zinc-400 shadow-sm">⚽ Loading {league.name}…</div>
        ) : tab === "overview" ? (
          <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_300px]">
            {noTable ? (
              cupCard
            ) : (
              <section className="overflow-hidden rounded-2xl bg-white shadow-sm">
                <p className="border-b border-zinc-100 bg-zinc-50 px-4 py-3 text-sm font-extrabold text-zinc-800">Table</p>
                <StandingsTable rows={liveRowsWithForm} full formLoading={formLoading} legend leagueCode={league.code} onTeam={onTeam} nextOpponents={nextOpps} />
              </section>
            )}
            <LeaderCard title={`👟 Top scorers ${currentSeasonLabel()}`} rows={leaders.goals} unit="Goals" note={leaders.note || undefined} loading={leadersLoading} onPlayer={onPlayer} league={code} />
            <div className="xl:col-span-2"><TeamOfTheWeek code={code} leagueName={league.name} onPlayer={onPlayer} /></div>
          </div>
        ) : tab === "table" ? (
          noTable ? (
            cupCard
          ) : (
          <section className="overflow-hidden rounded-2xl bg-white shadow-sm">
            <div className="flex gap-2 overflow-x-auto border-b border-zinc-100 px-4 py-3" role="group" aria-label="Table view">
              {([["all", "All table"], ["home", "Home"], ["away", "Away"], ["last5", "Last 5"], ["xg", "xG"]] as const).map(([k, label]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setSplit(k)}
                  className={`rounded-full px-4 py-1.5 text-sm font-bold ${
                    split === k ? "bg-zinc-900 text-white" : "bg-zinc-100 text-zinc-600"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            <StandingsTable rows={splitRows} full formLoading={formLoading} legend leagueCode={league.code} onTeam={onTeam} xg={split === "xg"} nextOpponents={split === "all" ? nextOpps : undefined} />
            {split === "last5" ? <p className="border-t border-zinc-50 px-4 py-2 text-[11px] font-semibold text-zinc-400">Last 5 league matches per team, ranked by points in those games.</p> : null}
          </section>
          )
        ) : tab === "fixtures" ? (
          fixturesLoading ? (
            <div className="rounded-2xl bg-white py-16 text-center text-zinc-400 shadow-sm">
              ⚽ Loading {league.name} fixtures…
            </div>
          ) : fixtures.length === 0 ? (
            <div className="rounded-2xl bg-white px-4 py-16 text-center text-zinc-400 shadow-sm">
              <p className="text-3xl">⚽</p>
              <p className="mt-2 font-bold text-zinc-600">No {league.name} fixtures right now</p>
              <p className="mt-1 text-sm">
                No upcoming matches and no recent results in the feed. Check the News tab, or check back soon.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              <p
                className={`rounded-2xl px-4 py-3 text-sm font-extrabold shadow-sm ${
                  fixturesMode === "recent"
                    ? "bg-amber-50 text-amber-800"
                    : "bg-white text-zinc-800"
                }`}
              >
                {fixturesMode === "recent"
                  ? `No upcoming ${league.name} fixtures in the feed — showing recent results`
                  : `Upcoming ${league.name} fixtures${fixtures[0] ? ` · next match ${fmtDay(new Date(fixtures[0].date))}` : ""}`}
              </p>
              {fixtureDays.map((d) => (
                <section key={d} className="overflow-hidden rounded-2xl bg-white shadow-sm">
                  <p className="border-b border-zinc-100 bg-zinc-50 px-4 py-2.5 text-sm font-extrabold text-zinc-700">{d}</p>
                  {fixtures
                    .filter((m) => fmtDay(new Date(m.date)) === d)
                    .map((m) => (
                      <MatchRow key={m.id} m={m} fav={favorites.includes(favKey(m))} flash={flashIds.includes(m.id)} onFav={onFav} onOpen={onOpenMatch} onTeam={onTeam} />
                    ))}
                </section>
              ))}
            </div>
          )
        ) : tab === "players" ? (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            <LeaderCard title={`👟 Top scorers ${currentSeasonLabel()}`} rows={leaders.goals} unit="Goals" loading={leadersLoading} onPlayer={onPlayer} league={code} />
            <LeaderCard
              title={`Assists ${currentSeasonLabel()}`}
              rows={leaders.assists}
              unit="Assists"
              note={
                leaders.assists.length > 0
                  ? "Real assists, updated automatically after every match."
                  : "Updating assists…"
              }
              emptyText="Updating assists… real assists will appear here after matches."
              loading={leadersLoading} onPlayer={onPlayer} league={code}
            />
            <LeaderCard
              title={`Goals + Assists ${currentSeasonLabel()}`}
              rows={goalsPlusAssists}
              unit="Goal involvements"
              note={leaders.assists.length > 0 ? "True goals + true assists, updated automatically after every match." : leaders.note || "Assists updating — counts goals only until real assists load."}
              loading={leadersLoading} onPlayer={onPlayer} league={code}
            />
          </div>
        ) : tab === "teams" ? (
          noTable ? (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              <section className="overflow-hidden rounded-2xl bg-white shadow-sm">
                <p className="border-b border-zinc-100 bg-zinc-50 px-4 py-3 text-sm font-extrabold text-zinc-800">Next match</p>
                <p className="px-4 py-4 text-sm font-semibold text-zinc-700">
                  {fixturesLoading
                    ? "⚽ Loading…"
                    : nextFixture
                      ? `${nextFixture.home.name} vs ${nextFixture.away.name} · ${fmtDay(new Date(nextFixture.date))} ${fmtTime(nextFixture.date)} (Nigeria time)`
                      : `No upcoming ${league.name} match in the feed — see recent results in Fixtures.`}
                </p>
              </section>
              <section className="overflow-hidden rounded-2xl bg-white shadow-sm">
                <p className="border-b border-zinc-100 bg-zinc-50 px-4 py-3 text-sm font-extrabold text-zinc-800">
                  {fixturesMode === "recent" ? "Teams in recent results" : "Teams in the next fixtures"}
                </p>
                <p className="px-4 py-4 text-sm text-zinc-600">
                  {cupTeams.length > 0 ? cupTeams.slice(0, 24).join(" · ") : "Loading teams…"}
                </p>
              </section>
              <section className="overflow-hidden rounded-2xl bg-white shadow-sm">
                <p className="border-b border-zinc-100 bg-zinc-50 px-4 py-3 text-sm font-extrabold text-zinc-800">Matches listed</p>
                <p className="px-4 py-4 text-3xl font-extrabold text-[#0a3d2a]">
                  {fixtures.length}
                  <span className="ml-2 text-sm font-bold text-zinc-400">
                    {fixturesMode === "recent" ? "recent results" : "upcoming fixtures"}
                  </span>
                </p>
              </section>
            </div>
          ) : (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            <TeamStatCard title="Goals per match" rows={perMatch((r) => r.gf)} value={(v) => v.toFixed(1)} />
            <TeamStatCard title="Goals conceded per match" rows={perMatch((r) => r.ga, true)} value={(v) => v.toFixed(1)} />
            {cleanSheets.length > 0 ? (
              <TeamStatCard title="Clean sheets" rows={cleanSheets} value={(v) => String(v)} />
            ) : (
              <TeamStatCard title="Goals scored" rows={liveRowsWithForm.map((r) => ({ name: r.name, logo: r.logo, v: Number(r.gf || 0) })).sort((a, b) => b.v - a.v)} value={(v) => String(v)} />
            )}
            <TeamStatCard title="Best goal difference" rows={liveRowsWithForm.map((r) => ({ name: r.name, logo: r.logo, v: Number(r.gd || 0) })).sort((a, b) => b.v - a.v)} value={(v) => (v > 0 ? `+${v}` : String(v))} />
            <TeamStatCard title="Most wins" rows={liveRowsWithForm.map((r) => ({ name: r.name, logo: r.logo, v: Number(r.w || 0) })).sort((a, b) => b.v - a.v)} value={(v) => String(v)} />
            <TeamStatCard title="Fewest defeats" rows={liveRowsWithForm.map((r) => ({ name: r.name, logo: r.logo, v: Number(r.l || 0) })).sort((a, b) => a.v - b.v)} value={(v) => String(v)} />
          </div>
          )
        ) : tab === "transfers" ? (
          <div className="space-y-4">
            <section className="overflow-hidden rounded-2xl bg-white shadow-sm">
              <p className="border-b border-zinc-100 bg-[#0a3d2a] px-4 py-3 text-sm font-extrabold text-white">
                ✅ Confirmed transfers · {league.name}
              </p>
              <ConfirmedTransfers transfers={leagueTransfers} articles={confirmedArticles} leagueName={league.name} onOpenArticle={onOpenArticle} />
            </section>
            <section className="overflow-hidden rounded-2xl bg-white shadow-sm">
              <p className="border-b border-zinc-100 bg-amber-50 px-4 py-3 text-sm font-extrabold text-amber-900">
                🗞️ Rumours &amp; transfer news
              </p>
              <p className="px-4 pt-3 text-xs text-zinc-400">
                {transferNews.length > 0
                  ? "Rumours only — confirmed deals are above, updated automatically."
                  : "Latest football news while transfer stories load."}
              </p>
              <NewsList articles={transferNews.length > 0 ? transferNews : mergeSeedNews(news, league.name)} onOpenArticle={onOpenArticle} />
            </section>
          </div>
        ) : tab === "seasons" ? (
          <section className="overflow-hidden rounded-2xl bg-white shadow-sm">
            <div className="flex flex-wrap items-center gap-3 border-b border-zinc-100 bg-zinc-50 px-4 py-3">
              <p className="text-sm font-extrabold text-zinc-800">Season</p>
              <select
                value={season}
                onChange={(e) => void pickSeason(Number(e.target.value))}
                className="rounded-full border border-zinc-200 bg-white px-4 py-1.5 text-sm font-bold text-zinc-700"
              >
                {Array.from({ length: 17 }, (_, i) => currentSeasonStartYear() - i).map((y) => (
                  <option key={y} value={y}>
                    {y}/{y + 1}
                  </option>
                ))}
              </select>
            </div>
            {seasonMsg ? <p className="px-4 py-6 text-center text-sm text-zinc-400">{seasonMsg}</p> : null}
            {noTable && !seasonRows ? (
              <p className="px-4 py-6 text-center text-sm text-zinc-400">
                {league.name} is a knockout cup, so there is no season table. See Fixtures for the
                next ties and recent results.
              </p>
            ) : (
              <StandingsTable rows={seasonRows ?? liveRowsWithForm} full formLoading={!seasonRows && formLoading} legend leagueCode={league.code} onTeam={onTeam} />
            )}
          </section>
        ) : (
          <section className="overflow-hidden rounded-2xl bg-white shadow-sm">
            <p className="border-b border-zinc-100 bg-zinc-50 px-4 py-3 text-sm font-extrabold text-zinc-800">
              {league.name} news
            </p>
            <NewsList articles={mergeSeedNews(news, league.name)} featured grid onOpenArticle={onOpenArticle} />
          </section>
        )}
      </div>
    </div>
  );
}

/* ---------------- FOOTGOAL Admin ----------------
   Admin data is stored in localStorage and, when VITE_SUPABASE_URL /
   VITE_SUPABASE_ANON_KEY are set, synced to Supabase (custom_news,
   transfers, site_settings) so visitors see it too. Without those env
   vars, or if a Supabase write is rejected, localStorage is the fallback.
   The admin password hash syncs via site_settings (adminPasswordHash)
   so a password changed on one device works on the others; the gate is
   still a simple lock, not server security. */
const ADMIN_DEFAULT_HASH = "4a7e7c76"; // hash of default password "footgoal-admin"
const KEY_CUSTOM_NEWS = "footgoal_custom_news";
const KEY_ANNOUNCEMENT = "footgoal_announcement";
const KEY_SETTINGS = "footgoal_settings";
const KEY_SUBSCRIBERS = "footgoal_newsletter_subscribers";
const KEY_PW_HASH = "footgoal_admin_password_hash";
// KEY_TRANSFERS ("footgoal_transfers") is defined with the Transfer type above.

type CustomNews = {
  id: string;
  title: string;
  image: string;
  excerpt: string;
  url: string;
  category: string;
  createdAt: string;
};
type Announcement = { text: string; on: boolean; color: string };
type SiteSettings = {
  refreshSeconds: number;
  liveRefreshSeconds?: number; // 1s live poll (supersedes the old 5s refreshSeconds)
  soundDefault: boolean;
  goalSound: number; // admin default goal sound id, see GOAL_SOUNDS
  disabledLeagues: string[];
  adminPasswordHash?: string; // synced via Supabase site_settings
  // Monetization (synced via Supabase site_settings, set in Admin > Settings)
  adsEnabled?: boolean;
  adsensePublisherId?: string; // e.g. ca-pub-1234567890123456
  affiliateLink?: string;
  affiliateBannerText?: string;
  affiliateBannerImageUrl?: string;
  vapidPublicKey?: string; // Web Push public key (private key lives only as a Supabase secret)
};
const DEFAULT_SETTINGS: SiteSettings = {
  refreshSeconds: 1,
  liveRefreshSeconds: 1,
  soundDefault: true,
  goalSound: 1,
  disabledLeagues: [],
  adsEnabled: true,
  adsensePublisherId: "",
  affiliateLink: "",
  affiliateBannerText: "",
  affiliateBannerImageUrl: "",
  vapidPublicKey: "",
};
const GOAL_SOUNDS = [
  { id: 1, name: "Crowd Cheer", icon: "🎉" },
  { id: 2, name: "Whistle+Horn", icon: "📯" },
  { id: 3, name: "Stadium Roar", icon: "🏟️" },
  { id: 4, name: "Crowd Shouting GOOAL", icon: "📢" },
  { id: 5, name: "Drums + Chant", icon: "🥁" },
  { id: 6, name: "Trumpet Fanfare", icon: "🎺" },
  { id: 7, name: "Referee Whistle", icon: "🏁" },
  { id: 8, name: "Vuvuzela", icon: "📣" },
];
/* Per-event notification sounds the visitor picks in the ☰ menu.
   Defaults: goal = Crowd Shouting, missed penalty / cards = Whistle+Horn,
   half/full-time = Referee Whistle. Saved in localStorage. */
const NOTIF_EVENTS: { key: NotifEvent; label: string; icon: string; def: number }[] = [
  { key: "goal", label: "Goal scored", icon: "⚽", def: 4 },
  { key: "missedPenalty", label: "Missed penalty", icon: "❌", def: 2 },
  { key: "halfTime", label: "Half-time whistle", icon: "⏱️", def: 7 },
  { key: "fullTime", label: "Full-time whistle", icon: "🏁", def: 7 },
  { key: "yellowCard", label: "Yellow card", icon: "🟨", def: 2 },
  { key: "redCard", label: "Red card", icon: "🟥", def: 2 },
  { key: "substitution", label: "Substitution", icon: "🔄", def: 7 },
  { key: "kickoff", label: "Kickoff / 15 min", icon: "🎺", def: 7 },
  { key: "penalty", label: "Penalty", icon: "⚽", def: 2 },
  { key: "lineup", label: "Starting lineups", icon: "📋", def: 7 },
  { key: "breakingNews", label: "Breaking news", icon: "🚨", def: 2 },
];
const DEFAULT_NOTIF_ENABLED: Record<NotifEvent, boolean> = Object.fromEntries(
  NOTIF_EVENTS.map((e) => [e.key, true]),
) as Record<NotifEvent, boolean>;
const DEFAULT_NOTIF_SOUNDS: Record<NotifEvent, number> = Object.fromEntries(
  NOTIF_EVENTS.map((e) => [e.key, e.def]),
) as Record<NotifEvent, number>;

/* ---------------- Monetization: ad slots + info pages ----------------
   Slots are always labelled "Advertisement" and NEVER empty: with no
   AdSense publisher ID and no affiliate banner set in Admin > Settings
   they show the default 1xBet (in-feed/footer) or FOOTGOAL WhatsApp
   (sidebar) banner. A set-but-unfilled AdSense slot (not approved yet,
   no fill, script blocked) also falls back to those defaults. The
   in-feed slot prefers the affiliate banner when one is set. */
function AdSlot({
  variant,
  settings,
}: {
  variant: "sidebar" | "in-feed" | "footer";
  settings: SiteSettings;
}) {
  const pub = (settings.adsensePublisherId ?? "").trim();
  // Only a real-looking publisher ID counts; anything else typed in
  // Admin is treated as unset so the default banner shows instead.
  const client = /^(ca-)?pub-\d+$/.test(pub)
    ? pub.startsWith("ca-")
      ? pub
      : `ca-${pub}`
    : "";
  const affiliateLink = (settings.affiliateLink ?? "").trim();
  const affiliateText = (settings.affiliateBannerText ?? "").trim();
  const affiliateImage = (settings.affiliateBannerImageUrl ?? "").trim();
  const showAffiliate =
    Boolean(affiliateLink && (affiliateText || affiliateImage)) &&
    (variant !== "sidebar" || !client);
  const enabled = settings.adsEnabled !== false;
  const insRef = useRef<HTMLElement | null>(null);
  const [adsenseUnfilled, setAdsenseUnfilled] = useState(false);

  useEffect(() => {
    setAdsenseUnfilled(false);
    if (!enabled || !client || showAffiliate) return;
    try {
      const w = window as unknown as { adsbygoogle?: unknown[] };
      if (!document.getElementById("footgoal-adsense")) {
        const script = document.createElement("script");
        script.id = "footgoal-adsense";
        script.async = true;
        script.crossOrigin = "anonymous";
        script.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(client)}`;
        document.head.appendChild(script);
      }
      w.adsbygoogle = w.adsbygoogle ?? [];
      w.adsbygoogle.push({});
    } catch {
      setAdsenseUnfilled(true);
      return;
    }
    // If Google does not fill the slot shortly (not approved / no fill),
    // swap in the default banner so the slot is never blank.
    let checks = 0;
    const timer = window.setInterval(() => {
      checks += 1;
      const ins = insRef.current;
      const status = ins?.getAttribute("data-ad-status");
      if (status === "filled") {
        window.clearInterval(timer);
      } else if (status === "unfilled" || checks >= 6) {
        window.clearInterval(timer);
        if (status !== "filled") setAdsenseUnfilled(true);
      }
    }, 1000);
    return () => window.clearInterval(timer);
  }, [enabled, client, showAffiliate]);

  if (!enabled) return null;
  return (
    <div
      aria-label="Advertisement"
      className="overflow-hidden rounded-2xl border border-dashed border-zinc-300 bg-white px-3 py-2 text-center shadow-sm"
    >
      <p className="text-[10px] font-extrabold tracking-[0.2em] text-zinc-400 uppercase">
        Advertisement
      </p>
      {showAffiliate ? (
        <a
          href={affiliateLink}
          target="_blank"
          rel="sponsored noopener noreferrer"
          className="fg-ad-anim fg-ad-shinebar mt-2 block overflow-hidden rounded-xl bg-[#0a3d2a] text-base font-extrabold text-white hover:bg-emerald-800"
        >
          {affiliateImage ? (
            <img
              src={affiliateImage}
              alt={affiliateText || "Advertisement"}
              className="max-h-[140px] w-full object-cover"
              loading="lazy"
              referrerPolicy="no-referrer"
            />
          ) : null}
          {affiliateText ? <span className="block px-4 py-2">{affiliateText}</span> : null}
        </a>
      ) : client && !adsenseUnfilled ? (
        <ins
          ref={insRef as never}
          className="adsbygoogle mt-1 block min-h-[50px] w-full"
          style={{ display: "block" }}
          data-ad-client={client}
          data-ad-format="auto"
          data-full-width-responsive="true"
        />
      ) : variant === "sidebar" ? (
        <a
          href="https://wa.me/2348105787940?text=Hello%20FOOTGOAL%2C%20I%20want%20to%20chat"
          target="_blank"
          rel="noopener noreferrer"
          aria-label="FOOTGOAL on WhatsApp Business. Chat with us"
          className="fg-ad-anim fg-ad-shinebar mt-2 block overflow-hidden rounded-xl bg-gradient-to-br from-[#075e54] to-[#128c7e] px-4 py-5 text-center text-white"
        >
          <span className="block text-xl font-extrabold">FOOTGOAL</span>
          <span className="mt-1 block text-sm font-semibold text-emerald-50">on WhatsApp Business</span>
          <span className="fg-ad-cta mx-auto mt-3 block w-fit rounded-full bg-white px-4 py-2 text-sm font-extrabold text-[#075e54]">Chat with us &gt;</span>
        </a>
      ) : (
        <a
          href="https://reffpa.com/L?tag=d_6558980m_97c_&site=6558980&ad=97"
          target="_blank"
          rel="sponsored noopener noreferrer"
          aria-label="1xBet - Football, Live odds. Join with promo code 1x_6586706"
          className="fg-ad-anim mt-2 block overflow-hidden rounded-xl text-left text-white"
        >
          <span className={`fg-ad-shinebar relative flex items-center overflow-hidden bg-gradient-to-r from-[#075a9c] via-[#0b7a7a] to-[#159a5c] px-4 ${variant === "footer" ? "min-h-[96px] py-3" : "min-h-[150px] py-5"}`}>
            <span className="relative z-10 min-w-0">
              <img src={ONE_XBET_LOGO} alt="1XBET" width={191} height={63} className={`fg-ad-logo block w-auto max-w-[70%] rounded-md object-contain ${variant === "footer" ? "h-10" : "h-14 sm:h-16"}`} />
              <span className="mt-2 block text-sm font-bold text-blue-100 sm:text-base">Football &bull; Live odds</span>
              <span className="mt-1 block text-sm font-extrabold">Promo code: 1x_6586706</span>
            </span>
            <span className="fg-ad-cta absolute right-4 bottom-4 z-10 rounded-xl bg-blue-600 px-4 py-2 text-sm font-extrabold text-white">Join &gt;</span>
          </span>
          <span className="block bg-white px-1 pt-2 text-[12px] font-semibold text-zinc-500">AD &nbsp;•&nbsp; 18+ &nbsp;•&nbsp; Play responsibly &nbsp;•&nbsp; No winning promise</span>
        </a>
      )}
    </div>
  );
}

/* Betting partners affiliate card (user-approved 2026-12-30).
   1xBet only for now — SportyBet link not ready, never show a dead link.
   AD + 18+ responsible-play labels, no winning promises. */
const ONE_XBET_LOGO = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAL8AAAA/CAIAAAA+OI6JAAAO90lEQVR4AewdCXQUxXJnZrMbjkAOQggBwqmAyq1EEQQPFDkEFBXRL4jiDyhgSIzggSgqEQghwS98VAQDCF8uFUF4IGoSg36QRDnkkpBgLhNykWSTnZlfk9lMZme7e2Y3s/zwGF+lt7q6uqqnpqa7unoG6W4jphpgWMAzC9C8yQDDAh5agOZoxgDDAp5ZgOZ4ygDDAp5ZgDaZKAMMC3hmAVjwKN5kgGEBTywAc4/J+M+wgGcW0Nd7PBuD0etatYDhPdfqnWsK4za8pynchWt1DIb3XKt3rimM++p5j9nMLImasjU+yhUWzJg46f7bXelyypb4l/71+rPzZ0wYOrAXRUGWAWu9bh1DNi+dI+9LwCfeN5jt2Nd2f5TbcN+cmmHTa2991N7rbq5tN+xo6huAzW0V+FGxnQeCYK5NZx1lykXVDH8e5KvCVfKe5r7W5LjZT4y+M6JvD1ew1dR+m3rshs6hrk0S5fa+N4wZPjDysZEb35+dtmnxiNtuQl5bj/DQ7YkxQwb0jEApUhB/yji9ff9htlM/LqSH2xDak+08yN5rRO2tk2wPRFc9kVDb/yHe0gw5KiCyXW9zWwV+VFR1Ocjk2t+ko0y5KBPx+QTVIlwN72nVstm2lfPu6HeDqNK1TM88U1ZR9f4nu1ybkJSwtoHr33th/nMTFK29uobtSIwJaNVCQXetshwXs+yzFeu/hiaufW8oGwtmq/2WB2zjF3GBHRGizFYusBOC7hmJ5+nCP6Erq2HOAzYPgM4/o6WX172nbVDrXUkv39QdZdO6AdpZ7r+/nwN08+7UE+dyAKkHld/Ix0e+M2eyxDSgd5dtK6PBUyUKDqmy1TwVm7RlTxow8C0C+WatANEFeF8/26gYLqCDQhob0l3j06zoiKzSxRdNbC0I5IK7IBkaT6TzTmsR4l3v6RwW/OUHsd06tSMMJePUBVi5gIHn+VcTNgOiHXp2bW/xMQP/bbd0/3zZSy2b+wJOhqKSiomzl6YcPSWywXQtIrqVjE/NsGcU0rgQ7Lyr4NRSpQuEh40LCDP5qF+vFoFKHruNvqzpMfai98B8s2tVbPvgAOXgnOvpGQ1ufuTEeQhEnNuxtQPpv02OXllTa4cYaNPSOb5WHyxrfUPWX4VjZr53/GyDadh2et5XUQ/fOpRt77Qa6uujDu9p211Up3vJ5P1h4nktYr3lPYNu7gaxjpYQBEJX+UDfXv0FrCxyChL/Yl/69Nc+BNcZNbT/x29HWupmICSnRMz8I2vszLhL+cUSBRB97ysIFIHr2EdEhJLx4dqEC4hOfzTcXZNJy0bPM4V0nqagB4R7xXvuibjl82VzYZ8FCsjA8fzhzLNyHlhZxGBWTlTgicl7ouLWQ1/YxK1e+JzZzCgYXKvf/Xz84bnLS8qvyJsg4uH9guUUvXC+RcOMywlBj252piqKKJtwFVzbHnqNViGHzm9YDRRNiqpuVyXJfWRkxMeLNU0G0EUKegCX4KNtB2GJkapyBGKjV+I3Llv3JRDnPjV6SdQUiiLlfoANAALkaQs+EKMrqEpADkfooizrvhVIsHy/lsnOkOQgEKrBodkQ0m2mi3OQKnBEy3cfiuosKZ/geJhz6SIPsmQu/Y7rKNLpoovIjq5Enb1n6vjh8bFP0xruqDiU9EzEJGm3s/NXbBIZ5CXQ/7lo7abdKRRFLYmaEjV1jLwVh4OrweYcJipXBo4Y9DDZv9F5p5HAZB21fLeaycl0lSlSqCsN66OKj+ZkIFVgiZcviSqwDHmn+eatRR5kSV88RugLTcheSKLO3rPohUeRanDEwxkI7wFm2BPtT3O6N5XVtidjE/f8+KuZoZNefQbWLGAjAyR15ry7Dpa5OjZEQQ6Z6dyTiD7aSFRRloMRgp5g0r6auXTCwanXD0VzxICaydO6MKmOSGfvYTlNsbo4LJgPDmeivQcY3kjaAkExIAB/l5Q/PGd52rHTsLH69N0Xxo0YBEQyQOgNSZ0dB37GsUFuhm8Vgms1wa618Dy2VQhau7MdZKGxjJWqqTKfd+jlgruaKKyRgVPM+8l6NxaF4wsTg91+UlVlVHlhY3XU98deWD2De78cx2nvcPxM9pUqG47/UkHxmq37oTUnr2jcrLjjZ7MhEwgnVsMG9QIiGYqckzpIZo4cjpTmwbqGA3ufB20PzEOKBSJz5kchmweYyUQOeqjSXK5dD5wWVzrfqm2dVFKhcl15f5A6u9mms/fYWVY+ALjl8qoCV+zVFa1QTdq45+Dh38fOigMHCvL325X0cr+enYFOBoi4FUkdJD/cGyRdJHJB4baRL+Ggtt9YkQ1R8rz55CGJrqIluCtOBZLOht0sScYhZI1uhTU4FRJdZ+/hZCvXe2t35BZeljS5IumYoEfirLbVTl3wQVFJeXj74K/UctZSL9CrSOpITXKEHMzKOd3A7TWWQ2uoyvqrhhCkjbq7a5dPF55TYaYo8mzH5OsW9MBIdPYelnWsXLHLk3ce+AUSP6ADCRD0pMuyzEgekdizS9iOpJgO7YLEqmo5b+pYhla5Lt7agvMPVRXlFgNVWWr9Jk6+kxcSevgQxC3hAjNbSxdlCwj+jwvqrBL0lBXge7vdomJld+WxdXHPgoTNm79JvWtQb4rCJmNOnb9UUVmtKh+Wqu2J0W38/VQ5JYYe4aGTR98pVZEIeVeC7KJKpMoLaOeAlByCqApUMAjxNe94OBVNUhWiKAl3RWhdgx6Qr7P3cBy3YsPu5K9+ANERfUlZsnS1ZQskDBvUC8JkLWefwCyH2OkPkXuRgwO5KAyOIIOvQLAibyAvInJOLbj6sgU7QeJxrPYkspbxAI/O3rNh1w/SOcPQgb1AAQ4Ie3WxC2zLYXMOW3Sx6lbZ2q/5i0+OInTxhveAOi64i733PYAIAEGPru/fiIejgmTcnxD0kI5OGc0HWDgNCrrO3pPw2W5RQVhIYHAg6b2Zn46RwrdpE0asem06JAZFaR6UkY+NhFgb3dFs5fzD0E2NprJdI0QZ5LyLyONWydS9mEHowgV1MpmtOAYh01OWj2v1jK6z90iDiOhLevPh9IXcEucDS6kjINHTxrmbs4ZervDJ4kiKQgReQooZRRcl0Plnmm2IxIHvlmhL6nrI8onMriXX2pGBhIXMtVWiUNVloEg7MJB+rFUJE8m7SFrX3ZZ4IV7znj7koAc98VB1B1iziYuOOG4tZV34PMSVk7xs0flOZ/6K7nC+DWeQPumIYzgHZ/0mi6wFckLWb+O1gyVlnUM+/kfFe/RetmAgXvMecsiMOqAwm5nVC5/TcoAF49YI85+d4Bo+k2cFTRmR2ircAKiyui2xEIKQnh+6gOSjOOEkOmhsR9Ko6bpIChBtXvEeiHiwMUfdGFKOOF4MrasJBUTHyXGzRw3tL1T0+4Pwee4/RjvJ8/HlgkjvatGFpOMtURQfgA2b6BLhDFxQUT8JiV2cSp6j/77gRGl0RXgbnxD02K5QpXmNVqIU4BXvGdL/RqUeWf1cdr4i6IF7DDvzO/AfXch6m46eED4nkFPI+IxJ93YKbSPxsMR9EF34p8leIzEjEb5VSG2fB5FNQGSyfoWSPL0JWthaYKsHHX5Vlq1c5eOqg0qTySveE9GHFDIr3spoG9R6Z2IMZAVVr8duZyPfWjs5OgEOQVWZ5QxvzpokVclWpipLIF7Bgf3Gu2qGP189/k3s1sZew2QLL5aoaKkqxakg0/nW2O8LVPKEXgiZwaQ0/OkOg1WCnoaQGc4fVD+6EIcHieknXl65+/ujVbaaxWu2iUSN5b239xlcH8WTZwU2vD9k/HBQO/hxtlM/glKfjN0mu82kFoKw4QNwKsh0Nlz4hBQxAEEjab5n9HunR65df+/x92vRraNj1yrXJOGpvzpeEoADLHAd1Y8uoGNhcdn4F9+X0tPb9qUfO+Ve3PDu3MkMrf/FwtgkoItzzMf3QZUL6IidnKC5EUAXoF+H4gI6EDTCPtEbQQ9ch/4GHTKA9BBk/VUIrgCKB93cTeMBFsRJY2YugRQR9JLglfiNvLavRsQusHufMnYo4D6/bIVSd6CuXLYcXCWKJS8iIo8nJcTaEJahesJ6hyI7aLTex1sOud6Ie8h5QvGdHjh7/3zZ3JYaPt6D+WbcrDjXNz1OnMvZsjdNugwtSMy0caARNjuQsNHCr52Hqiiy7k+gKkvFLuSgR+TxoCTE2uTlWN93euQj13/uiaiPMORqJBy8YeJ9g9e9M1PLF1hfHzryaFR8+RV0ciXuo50FRY4bJsknILCzmzdVeKvL58g2k1reliBH0QRhsu9Xix1pnro2NpQ0+9axeFLQuG/LIegJ7UmQSHsnZAaNOnuPv1+LG7u0B7k46NguKOGVqbhWOX3N1v0z3/5ITlHgsPN6esEqiKYVdEJ1+sN3Q0xGVVf4ZAj//gGBU0sTeIzl+38Ln8jIfJEcgmgRi+PBJRiFT5KdMj1OAiDooUtynUj6VXT2HvJbGTCLiE+/6vjfSNryzprtqmzHz+bc+8xb2j9eBoGvRz4CpfnEgcYEknAj4bTLd+dCMbsDAiXwWtDDM5gjFPJC6b2gBy5ZZ+8J9G8JaxMSzl7MKy2vRDYpiDMWrvl05yEYnBb4q/Dy3CWf9psYA6mgZeu+3Lr3p9SjpxQC5dXmvtauHYQtoSV9E51/xg3IPWk+edCSluy74w3r3uXY4Mns64ZMzQMQ1EEuAGkRHytBI3PhCLKTLkSdvWfT1ykQqSDh7mmL7pjyGrJJQdybcszdaysurYBUUGLynuilGybHrFQIVFTP5+SDfLC49kNKgXN/os8v/2HOplLOLxCCKDmYf9sjMH/rxgmoFn5L2ga5FjluziRpZLKOypn1xXX2Hn0HZ0hr4hYwvKeJ36AmPTzDe5r07WnigzO8p4nfoP/78EgDMLyHZB2jjWwBw3vI9jFaSRYwvIdkHaONbAHDe8j2MVpJFjC8h2Qdo41sAcN7yPYxWkkWMLyHZB2jjWwB972HLM9ovZ4soMl7KGtz2i+QCWjHBIUZYFhAsoCK94DfgNPQLQMoSzMT3fBvEF9PD5hxrVgLkLyHbuEPfmM4DdZ4130D1nvAdShf9f/R1XVvwOvaAGjvgQXLcJ3r2i+0Xfz/AAAA//9sW06YAAAABklEQVQDAK2KZcUWRZ09AAAAAElFTkSuQmCC";

function BettingPartnersCard() {
  return (
    <section
      aria-label="Advertisement: 1xBet"
      className="fg-ad-anim overflow-hidden rounded-2xl border-2 border-emerald-600 bg-white p-4 shadow-sm"
    >
      <a
        href="https://reffpa.com/L?tag=d_6558980m_97c_&site=6558980&ad=97"
        target="_blank"
        rel="sponsored noopener noreferrer"
        aria-label="1xBet - Football, Live odds, FOOTGOAL partner. Join"
        className="block"
      >
        <span className="fg-ad-shinebar relative flex min-h-[150px] items-center overflow-hidden bg-gradient-to-r from-[#075a9c] via-[#0b7a7a] to-[#159a5c] px-5 py-5 text-white">
          <span className="absolute top-3 left-3 z-20 rounded-md bg-amber-100 px-2 py-1 text-[11px] font-extrabold tracking-wide text-amber-800">
            AD
          </span>
          <span className="relative z-10 min-w-0">
            <img
              src={ONE_XBET_LOGO}
              alt="1XBET"
              width={191}
              height={63}
              className="fg-ad-logo block h-14 w-auto max-w-[62%] rounded-md object-contain sm:h-16"
            />
            <span className="mt-2 block text-base font-bold text-blue-100 sm:text-lg">
              Football &bull; Live odds
            </span>
            <span className="mt-1.5 block text-sm font-medium text-white/95">
              FOOTGOAL partner
            </span>
          </span>
          <span
            aria-hidden="true"
            className="fg-ad-ball absolute top-1/2 -right-4 flex h-36 w-36 -translate-y-1/2 items-center justify-center rounded-full border-4 border-white/90 bg-emerald-600/40 sm:right-4 sm:h-40 sm:w-40"
          >
            <svg viewBox="0 0 100 100" className="h-20 w-20 sm:h-24 sm:w-24" role="img" aria-label="">
              <circle cx="50" cy="50" r="42" fill="#fff" stroke="#111827" strokeWidth="4" />
              <circle cx="50" cy="50" r="13" fill="#111827" />
              <circle cx="28" cy="30" r="11" fill="#111827" />
              <circle cx="72" cy="30" r="11" fill="#111827" />
              <circle cx="28" cy="72" r="11" fill="#111827" />
              <circle cx="72" cy="72" r="11" fill="#111827" />
              <path d="M50 37 L50 18 M61 43 L78 34 M59 60 L72 74 M41 60 L28 74 M39 43 L22 34" stroke="#111827" strokeWidth="4" />
            </svg>
          </span>
        </span>
        <span className="fg-ad-cta mt-3 block rounded-xl bg-blue-600 px-4 py-3 text-center text-lg font-extrabold text-white transition hover:bg-blue-700">
          1xBet&nbsp;&nbsp;Join&nbsp;&nbsp;&gt;
        </span>
      </a>
      <p className="mt-3 text-base font-extrabold text-zinc-900">
        Promo code:&nbsp;&nbsp;1x_6586706
      </p>
      <p className="mt-1.5 text-[13px] font-semibold text-zinc-500">
        18+ &nbsp;•&nbsp; Play responsibly &nbsp;•&nbsp; No winning promise
      </p>
    </section>
  );
}

export type InfoPageKey = "about" | "contact" | "privacy" | "terms";

export function InfoPage({
  page,
  onBack,
  onNavigate,
}: {
  page: InfoPageKey;
  onBack: () => void;
  onNavigate: (p: InfoPageKey) => void;
}) {
  const titles: Record<InfoPageKey, string> = {
    about: "About FOOTGOAL",
    contact: "Contact Us",
    privacy: "Privacy Policy",
    terms: "Terms of Use",
  };
  const h = "mt-6 text-lg font-extrabold text-zinc-900";
  const para = "mt-2 leading-relaxed text-zinc-600";
  return (
    <main className="mx-auto max-w-3xl px-3 py-6 sm:px-4">
      <article className="rounded-2xl bg-white p-6 shadow-sm sm:p-8">
        <button
          type="button"
          onClick={onBack}
          className="text-sm font-extrabold text-emerald-700 hover:underline"
        >
          ← Back to matches
        </button>
        <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-zinc-900">
          {titles[page]}
        </h1>
        <p className="mt-1 text-xs font-semibold text-zinc-400">
          FOOTGOAL ⚽ Powered by JOETECH SOLUTIONS · Last updated 26 December 2026
        </p>

        {page === "about" ? (
          <>
            <p className={para}>
              FOOTGOAL is a football livescore website built for fans in Nigeria and everywhere
              football is loved. We bring you live scores, fixtures, results, league tables,
              player stats, transfers and football news — all shown in Nigeria time (WAT), with
              goal, red-card and full-time alerts so you never miss a big moment.
            </p>
            <h2 className={h}>What you will find here</h2>
            <p className={para}>
              Premier League, Champions League, LaLiga, Bundesliga, Serie A, Europa League,
              Ligue 1, FIFA World Cup, NPFL and FA Cup coverage, plus our own FOOTGOAL news
              stories written for our readers. Star your favourite matches, follow your leagues,
              pick your goal sound, and install FOOTGOAL as an app from your browser.
            </p>
            <h2 className={h}>Who runs FOOTGOAL</h2>
            <p className={para}>
              FOOTGOAL is powered by JOETECH SOLUTIONS. Match data is provided through public
              sports data feeds and may occasionally be delayed or corrected by the provider;
              our original news and features are written by the FOOTGOAL team.
            </p>
            <h2 className={h}>How FOOTGOAL is supported</h2>
            <p className={para}>
              FOOTGOAL is free to use. The site is supported by advertising and affiliate links,
              always labelled “Advertisement”. If you click an affiliate link and sign up or buy,
              we may earn a commission at no extra cost to you. Thank you for supporting us.
            </p>
          </>
        ) : page === "contact" ? (
          <>
            <p className={para}>
              Questions, advertising enquiries or partnership ideas? We would love to hear from
              you.
            </p>
            <h2 className={h}>Email</h2>
            <p className={para}>
              <a
                href="mailto:josephbluetag@gmail.com"
                className="font-extrabold text-emerald-700 hover:underline"
              >
                josephbluetag@gmail.com
              </a>
            </p>
            <h2 className={h}>Phone &amp; WhatsApp Business</h2>
            <p className={para}>
              <a
                href="tel:+2348105787940"
                className="font-extrabold text-emerald-700 hover:underline"
              >
                📞 +234 810 578 7940
              </a>
            </p>
            <p className={para}>
              <a
                href="https://wa.me/2348105787940?text=Hello%20FOOTGOAL%2C%20I%20want%20to%20chat."
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-full bg-[#25D366] px-5 py-2.5 font-extrabold text-white shadow-sm hover:brightness-95"
              >
                💬 Chat on WhatsApp Business
              </a>
            </p>
            <h2 className={h}>Advertise with FOOTGOAL</h2>
            <p className={para}>
              Want your brand in front of football fans on match day? Email us with the subject
              “Advertise on FOOTGOAL” and tell us what you would like to promote.
            </p>
            <h2 className={h}>Newsletter</h2>
            <p className={para}>
              You can also join the FOOTGOAL newsletter from the footer of the homepage for
              headlines and big-match alerts.
            </p>
          </>
        ) : page === "privacy" ? (
          <>
            <p className={para}>
              This Privacy Policy explains what information FOOTGOAL collects, how we use it, and
              the choices you have. By using FOOTGOAL you agree to this policy.
            </p>
            <h2 className={h}>Information we collect</h2>
            <p className={para}>
              FOOTGOAL works without an account. If you sign in with Gmail, we receive your name,
              email address and profile picture from Google through our sign-in provider
              (Supabase) so we can show you as signed in, and we keep a simple account record
              (name, email, profile picture, first and last visit) so we can see how many people
              use FOOTGOAL. We also count visits (date, page and browser type, once per session)
              to understand our traffic. If you join our newsletter, we store the
              email address you give us. Your favourites, followed leagues, goal-sound choice and
              display settings are saved on your own device in your browser storage.
            </p>
            <h2 className={h}>Cookies and advertising</h2>
            <p className={para}>
              We and our advertising partners (including Google AdSense, when enabled) may use
              cookies and similar technologies to show ads, measure how ads perform, and
              personalise advertising based on your visits to this and other websites. Google’s
              use of advertising cookies enables it and its partners to serve ads based on your
              visits. You can opt out of personalised advertising in your Google Ads Settings,
              and you can block or delete cookies in your browser settings.
            </p>
            <h2 className={h}>Affiliate links</h2>
            <p className={para}>
              Some links on FOOTGOAL are affiliate links, labelled as advertising. If you click
              one, the partner site may set cookies to record that you came from FOOTGOAL so we
              can be credited. We do not receive your payment details from those partners.
            </p>
            <h2 className={h}>How we use information</h2>
            <p className={para}>
              We use information to run and improve FOOTGOAL, show live scores and alerts, send
              the newsletter you asked for, understand which leagues and stories fans enjoy, and
              keep the site secure. We do not sell your personal information.
            </p>
            <h2 className={h}>Third-party services</h2>
            <p className={para}>
              FOOTGOAL uses services such as Supabase (sign-in and site data), Cloudflare
              (hosting), Google (sign-in and advertising) and public sports data feeds for match
              information. Each provider handles data under its own privacy policy.
            </p>
            <h2 className={h}>Children</h2>
            <p className={para}>
              FOOTGOAL is intended for a general football audience and is not directed at children
              under 13. We do not knowingly collect personal information from children.
            </p>
            <h2 className={h}>Your choices and contact</h2>
            <p className={para}>
              You can sign out at any time, clear your browser storage to remove saved settings,
              and ask us to delete your newsletter email by contacting us. For any privacy
              question, email{" "}
              <a
                href="mailto:josephbluetag@gmail.com"
                className="font-extrabold text-emerald-700 hover:underline"
              >
                josephbluetag@gmail.com
              </a>
              . We may update this policy and will change the date at the top when we do.
            </p>
          </>
        ) : (
          <>
            <p className={para}>
              By using FOOTGOAL you agree to these Terms of Use. If you do not agree, please do
              not use the site.
            </p>
            <h2 className={h}>The service</h2>
            <p className={para}>
              FOOTGOAL provides live football scores, fixtures, results, tables, statistics,
              transfers and news for information and entertainment. Scores and statistics come
              from third-party data feeds and, while we work to keep them fast and accurate, we
              cannot guarantee that every score, minute or statistic is complete, current or
              error-free. Always confirm important information with the official competition
              source.
            </p>
            <h2 className={h}>No betting advice</h2>
            <p className={para}>
              Nothing on FOOTGOAL is betting, financial or professional advice, and no result is
              ever guaranteed. If you choose to bet, you do so at your own risk and must be of
              legal age in your location. Please gamble responsibly.
            </p>
            <h2 className={h}>Advertising and affiliate links</h2>
            <p className={para}>
              FOOTGOAL carries advertising and affiliate links, labelled “Advertisement”. We may
              earn money when you view or click ads or sign up through an affiliate link. We are
              not responsible for the products, services or content of advertisers or partner
              sites.
            </p>
            <h2 className={h}>Acceptable use</h2>
            <p className={para}>
              Please do not misuse FOOTGOAL: no attempts to break, overload or scrape the site in
              a way that harms other fans, no impersonation, and no unlawful use. We may restrict
              access for misuse.
            </p>
            <h2 className={h}>Content and trademarks</h2>
            <p className={para}>
              FOOTGOAL’s name, logo and original stories belong to JOETECH SOLUTIONS. Team,
              league and competition names and badges belong to their respective owners and are
              used only to identify the football being reported. News stories open inside
              FOOTGOAL as our own write-ups from the latest story details.
            </p>
            <h2 className={h}>Availability and liability</h2>
            <p className={para}>
              FOOTGOAL is provided “as is” and may change, pause or end at any time. To the
              fullest extent allowed by law, JOETECH SOLUTIONS is not liable for losses arising
              from use of, or inability to use, the site or from reliance on scores or content.
            </p>
            <h2 className={h}>Changes and contact</h2>
            <p className={para}>
              We may update these terms and will change the date at the top when we do. Questions?
              Email{" "}
              <a
                href="mailto:josephbluetag@gmail.com"
                className="font-extrabold text-emerald-700 hover:underline"
              >
                josephbluetag@gmail.com
              </a>
              .
            </p>
          </>
        )}

        <nav className="mt-8 flex flex-wrap gap-2 border-t border-zinc-100 pt-5 text-sm font-extrabold">
          {(Object.keys(titles) as InfoPageKey[]).map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => onNavigate(k)}
              className={`rounded-full px-4 py-2 ${
                k === page
                  ? "bg-[#0a3d2a] text-white"
                  : "bg-zinc-100 text-zinc-700 hover:bg-emerald-50"
              }`}
            >
              {titles[k]}
            </button>
          ))}
        </nav>
      </article>
    </main>
  );
}


/* Standalone shell for the real /privacy, /terms and /contact routes
   (crawlable URLs for search engines and Google sign-in branding).
   The in-app hash pages (#/page/privacy etc.) keep working unchanged. */
export function InfoPageShell({ page }: { page: InfoPageKey }) {
  const go = (p: InfoPageKey) => {
    window.location.href =
      p === "about" ? "/#/page/about" : `/${p}`;
  };
  return (
    <div className="min-h-screen bg-zinc-100">
      <header className="bg-[#0a3d2a] px-4 py-4 text-white">
        <a href="/" className="mx-auto flex max-w-3xl items-center gap-2">
          <img src="/icon-192.png" alt="" className="h-9 w-9 rounded-full" />
          <span className="text-xl font-extrabold tracking-tight">
            <span className="text-emerald-300">FOOT</span>GOAL ⚽
          </span>
          <span className="text-xs font-semibold text-emerald-100/80">
            Live Football Scores
          </span>
        </a>
      </header>
      <InfoPage
        page={page}
        onBack={() => {
          window.location.href = "/";
        }}
        onNavigate={go}
      />
      <footer className="px-4 pb-10 text-center text-sm text-zinc-500">
        <nav
          aria-label="Footer"
          className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2 font-semibold text-zinc-700"
        >
          <a href="/" className="hover:text-emerald-700">Matches</a>
          <a href="/contact" className="hover:text-emerald-700">Contact</a>
          <a href="/privacy" className="hover:text-emerald-700">Privacy Policy</a>
          <a href="/terms" className="hover:text-emerald-700">Terms</a>
        </nav>
        <a
          href="https://wa.me/2348105787940?text=Hello%20FOOTGOAL%2C%20I%20want%20to%20chat."
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Chat on WhatsApp Business"
          className="mx-auto mt-5 block w-fit max-w-full rounded-full bg-emerald-50 px-2.5 py-1 text-[10px] font-extrabold leading-snug text-[#042f24] ring-2 ring-[#042f24] sm:text-xs"
        >
          FOOTGOAL ⚽ Powered by JOETECH SOLUTIONS
        </a>
      </footer>
    </div>
  );
}

/* Team / player pages + calendar sync (real ESPN data only) */
type TeamRef = { id?: string; name: string; logo?: string; league: LeagueCode };
type PlayerRef = { id?: string; name: string; team?: string; league?: LeagueCode };
function downloadIcs(name: string, matches: Match[]) {
  const esc = (t: string) => t.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,");
  const dt = (iso: string) => new Date(iso).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  const events = matches.filter((m) => m.state !== "post").map((m) => [
    "BEGIN:VEVENT", `UID:${m.id}@footgoal`, `DTSTAMP:${dt(new Date().toISOString())}`,
    `DTSTART:${dt(m.date)}`, `DTEND:${dt(new Date(new Date(m.date).getTime() + 2 * 3600_000).toISOString())}`,
    `SUMMARY:${esc(`${m.home.name} vs ${m.away.name} — ${leagueOf(m.league).name} (FOOTGOAL)`)}`,
    m.venue ? `LOCATION:${esc(m.venue)}` : "", "END:VEVENT",
  ].filter(Boolean).join("\r\n"));
  const blob = new Blob([["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//FOOTGOAL//Fixtures//EN", ...events, "END:VCALENDAR"].join("\r\n")], { type: "text/calendar" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `${name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-fixtures.ics`;
  a.click();
  URL.revokeObjectURL(a.href);
}
function ShareButton({ title, text, className = "rounded-full bg-white/15 px-4 py-2 text-sm font-extrabold" }: { title: string; text: string; className?: string }) {
  const [done, setDone] = useState("");
  const share = async () => {
    const url = window.location.href;
    try {
      if (navigator.share) { await navigator.share({ title, text, url }); setDone("Shared \u2705"); }
      else { await navigator.clipboard.writeText(`${text} ${url}`); setDone("Copied \u2705"); }
    } catch { /* user cancelled */ }
    window.setTimeout(() => setDone(""), 2500);
  };
  return <button type="button" onClick={() => void share()} className={className}>{done || "\u2197 Share"}</button>;
}
function followedList(key: string): string[] {
  try { const v = JSON.parse(window.localStorage.getItem(key) ?? "[]"); return Array.isArray(v) ? v.map(String) : []; } catch { return []; }
}
function toggleFollowed(key: string, value: string): string[] {
  const list = followedList(key);
  const next = list.includes(value) ? list.filter((x) => x !== value) : [...list, value];
  try { window.localStorage.setItem(key, JSON.stringify(next)); } catch { /* ignore */ }
  return next;
}

/* ---- Favourite teams (max 2 clubs / countries per user) ---- */
type FavTeam = { name: string; kind: "club" | "country"; icon: string };
const KEY_FAV_TEAMS = "footgoal-favourite-teams";
const POPULAR_FAVS: FavTeam[] = [
  ...["Arsenal","Chelsea","Liverpool","Manchester City","Manchester United","Tottenham Hotspur","Newcastle United","Aston Villa","Real Madrid","Barcelona","Atlético Madrid","Bayern Munich","Borussia Dortmund","Paris Saint-Germain","Inter Milan","AC Milan","Juventus","Napoli","Ajax","Porto","Benfica","Celtic","Rangers","Al Nassr","Al Hilal","Inter Miami","Enyimba","Rivers United","Remo Stars","Shooting Stars","Kano Pillars","Mamelodi Sundowns","Al Ahly","Orlando Pirates","Kaizer Chiefs"].map((name) => ({ name, kind: "club" as const, icon: "⚽" })),
  ...([["Nigeria","🇳🇬"],["Ghana","🇬🇭"],["Cameroon","🇨🇲"],["Senegal","🇸🇳"],["Morocco","🇲🇦"],["Egypt","🇪🇬"],["South Africa","🇿🇦"],["Ivory Coast","🇨🇮"],["Algeria","🇩🇿"],["Mali","🇲🇱"],["England","🏴󠁧󠁢󠁥󠁮󠁧󠁿"],["France","🇫🇷"],["Spain","🇪🇸"],["Germany","🇩🇪"],["Portugal","🇵🇹"],["Netherlands","🇳🇱"],["Italy","🇮🇹"],["Belgium","🇧🇪"],["Croatia","🇭🇷"],["Brazil","🇧🇷"],["Argentina","🇦🇷"],["Uruguay","🇺🇾"],["United States","🇺🇸"],["Mexico","🇲🇽"],["Japan","🇯🇵"],["South Korea","🇰🇷"]] as [string,string][]).map(([name, icon]) => ({ name, kind: "country" as const, icon })),
];
function loadFavTeams(): FavTeam[] {
  try {
    const v = JSON.parse(window.localStorage.getItem(KEY_FAV_TEAMS) ?? "[]") as FavTeam[];
    return Array.isArray(v) ? v.filter((t) => t && t.name).slice(0, 2) : [];
  } catch { return []; }
}
function isFavTeamName(favs: FavTeam[], name: string): boolean {
  const n = normTeam(name);
  return favs.some((f) => {
    const fn = normTeam(f.name);
    return fn === n || (fn.length > 3 && (n.startsWith(fn) || fn.startsWith(n)));
  });
}
function FavouritePicker({ favs, onToggle }: { favs: FavTeam[]; onToggle: (t: FavTeam) => void }) {
  const [q, setQ] = useState("");
  const [found, setFound] = useState<FavTeam[]>([]);
  useEffect(() => {
    const query = q.trim();
    if (query.length < 2) { setFound([]); return; }
    const t = setTimeout(() => {
      fetch(`https://site.api.espn.com/apis/common/v3/search?query=${encodeURIComponent(query)}&limit=12`)
        .then((r) => r.json())
        .then((d) => {
          /* eslint-disable @typescript-eslint/no-explicit-any */
          const items: any[] = d?.items ?? [];
          setFound(items.filter((i: any) => i.sport === "soccer" && i.type === "team").slice(0, 6).map((i: any) => {
            const name = String(i.displayName ?? "");
            const known = POPULAR_FAVS.find((f) => normTeam(f.name) === normTeam(name));
            return known ?? { name, kind: "club" as const, icon: "⚽" };
          }).filter((t: FavTeam) => t.name));
          /* eslint-enable @typescript-eslint/no-explicit-any */
        })
        .catch(() => setFound([]));
    }, 350);
    return () => clearTimeout(t);
  }, [q]);
  const list = q.trim()
    ? [...new Map([...POPULAR_FAVS.filter((f) => f.name.toLowerCase().includes(q.trim().toLowerCase())), ...found].map((f) => [normTeam(f.name), f])).values()].slice(0, 18)
    : POPULAR_FAVS;
  return (
    <div>
      <div className="flex flex-wrap gap-1.5">
        {favs.map((f) => (
          <button key={f.name} type="button" onClick={() => onToggle(f)} title="Tap to remove" className="rounded-full bg-amber-400 px-3 py-1.5 text-xs font-extrabold text-zinc-900">
            ⭐ {f.icon} {f.name} ✕
          </button>
        ))}
        {favs.length === 0 ? <span className="text-xs font-semibold text-zinc-500">No favourite yet — pick up to 2 clubs or countries for kickoff, goal &amp; missed-penalty sound alerts.</span> : null}
      </div>
      <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="🔍 Search club or country…" aria-label="Search favourite club or country" className="mt-2 w-full rounded-full border border-zinc-200 bg-zinc-50 px-3 py-2 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-emerald-500 focus:outline-none" />
      <div className="mt-2 flex max-h-44 flex-wrap gap-1.5 overflow-y-auto pr-1">
        {list.map((f) => {
          const active = favs.some((x) => normTeam(x.name) === normTeam(f.name));
          return (
            <button key={`${f.kind}-${f.name}`} type="button" onClick={() => onToggle(f)} className={`rounded-full px-2.5 py-1.5 text-xs font-bold ${active ? "bg-emerald-600 text-white" : "bg-zinc-100 text-zinc-700 hover:bg-emerald-50"}`}>
              {f.icon} {f.name}{active ? " ⭐" : ""}
            </button>
          );
        })}
        {list.length === 0 ? <span className="text-xs text-zinc-400">Searching teams…</span> : null}
      </div>
    </div>
  );
}

function TeamView({ team, liveMatches = [], favorites, flashIds, onFav, onBack, onOpenMatch, onOpenPlayer, onTeam, onOpenArticle }: {
  team: TeamRef; liveMatches?: Match[]; favorites: string[]; flashIds: string[];
  onFav: (m: Match) => void; onBack: () => void;
  onOpenMatch?: (m: Match) => void; onOpenPlayer?: (p: PlayerRef) => void;
  onTeam?: (t: TeamRef) => void;
  onOpenArticle?: (a: Article, pool: Article[]) => void;
}) {
  const teamName = String(team?.name ?? "Team");
  const teamLeague = (team?.league ?? "eng.1") as LeagueCode;
  const [matches, setMatches] = useState<Match[]>([]);
  const [rows, setRows] = useState<Row[]>([]);
  const [squad, setSquad] = useState<{ id: string; name: string; pos: string; jersey: string; headshot?: string }[]>([]);
  const [coach, setCoach] = useState(() => bundledCoach(teamName));
  const [leaders, setLeaders] = useState<Scorer[]>([]);
  const [news, setNews] = useState<Article[]>([]);
  const [loading, setLoading] = useState(true);
  const [following, setFollowing] = useState(() => followedList("footgoal-followed-teams").includes(normTeam(teamName)));
  useEffect(() => {
    let alive = true;
    const y = new Date().getFullYear();
    Promise.allSettled([
      fetchScoreboardQuery(teamLeague, `?dates=${y}&limit=500`),
      fetchScoreboardQuery(teamLeague, `?dates=${y + 1}&limit=500`),
      fetch(`https://site.api.espn.com/apis/v2/sports/soccer/${teamLeague}/standings`).then((r) => r.json()),
      team.id ? fetch(`https://site.api.espn.com/apis/site/v2/sports/soccer/${teamLeague}/teams/${team.id}/roster`).then((r) => r.json()) : Promise.reject(new Error("no id")),
      fetchLeagueLeaders(teamLeague),
      fetchNews(teamLeague),
    ]).then((res) => {
      if (!alive) return;
      try {
      const all = [res[0], res[1]].flatMap((r) => r.status === "fulfilled" && Array.isArray(r.value) ? (r.value as Match[]) : []);
      setMatches([...new Map(all.filter((m) => m?.home && m?.away && (normTeam(m.home.name) === normTeam(teamName) || normTeam(m.away.name) === normTeam(teamName))).map((m) => [m.id, m])).values()]);
      if (res[2].status === "fulfilled") setRows(parseStandings(res[2].value as never));
      if (res[3].status === "fulfilled") {
        /* eslint-disable @typescript-eslint/no-explicit-any */
        const d: any = res[3].value;
        void fetchTeamCoach(teamName).then((n) => { if (alive && n) setCoach(n); });
        const rawAthletes: any[] = Array.isArray(d?.athletes) ? d.athletes : Array.isArray(d?.athletes?.items) ? d.athletes.items : [];
        setSquad(rawAthletes.filter(Boolean).map((a: any) => ({
          id: String(a?.id ?? ""), name: String(a?.displayName ?? a?.fullName ?? a?.shortName ?? ""),
          pos: String(typeof a?.position === "string" ? a.position : (a?.position?.abbreviation ?? a?.position?.name ?? a?.position?.displayName ?? "")), jersey: String(a?.jersey ?? ""),
          headshot: (typeof a?.headshot === "string" ? a.headshot : a?.headshot?.href) as string | undefined,
        })).filter((x) => x.name));
        /* eslint-enable @typescript-eslint/no-explicit-any */
      }
      if (res[4].status === "fulfilled") setLeaders((((res[4].value as LeagueLeaders)?.goals ?? []) as Scorer[]).filter((s) => s && normTeam(s.team) === normTeam(teamName)));
      if (res[5].status === "fulfilled") setNews((Array.isArray(res[5].value) ? res[5].value as Article[] : []).filter((a) => `${a?.headline ?? ""} ${a?.description ?? ""}`.toLowerCase().includes((teamName.split(" ")[0] ?? "").toLowerCase())));
      } catch { /* keep whatever loaded; never crash the team page on a feed shape */ }
      if (alive) setLoading(false);
    }).catch(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [team.id, teamName, teamLeague]);
  const upcoming = matches.filter((m) => m?.state !== "post").sort((a, b) => String(a?.date ?? "").localeCompare(String(b?.date ?? ""))).slice(0, 10);
  const results = matches.filter((m) => m?.state === "post").sort((a, b) => String(b?.date ?? "").localeCompare(String(a?.date ?? ""))).slice(0, 10);
  const polledLive = useLeagueLiveMatches(teamLeague, liveMatches.length === 0);
  const liveSource = liveMatches.length ? liveMatches : polledLive.length ? polledLive : matches;
  const finishedCounts = useSeasonFinishedCounts(teamLeague, hasRecentResult(liveSource));
  const liveRows = liveTableRows(rows, liveSource, teamLeague, finishedCounts);
  useStandingsRefresh(teamLeague, hasRecentResult(liveSource), setRows);
  useLeadersRefresh(teamLeague, (d) =>
    setLeaders(d.goals.filter((x) => x && normTeam(x.team) === normTeam(teamName))),
  );
  const row = liveRows.find((r) => normTeam(r.name) === normTeam(teamName));
  const matchList = (title: string, list: Match[]) => (
    <section className="overflow-hidden rounded-2xl bg-white shadow-sm">
      <p className="border-b border-zinc-100 bg-zinc-50 px-4 py-3 text-sm font-extrabold text-zinc-800">{title}</p>
      {list.length ? list.map((m) => <MatchRow key={m.id} m={m} fav={favorites.includes(favKey(m))} flash={flashIds.includes(m.id)} onFav={onFav} onOpen={onOpenMatch} onTeam={onTeam} />)
        : <p className="px-4 py-6 text-center text-sm text-zinc-400">{loading ? "⚽ Loading…" : "None in the feed."}</p>}
    </section>
  );
  return (
    <div className="space-y-4">
      <button type="button" onClick={onBack} className="text-sm font-extrabold text-emerald-700">← Back</button>
      <section className="rounded-2xl bg-[#0a3d2a] px-5 py-5 text-white shadow-sm">
        <div className="flex flex-wrap items-center gap-4">
          {team.logo ? <img src={team.logo} alt="" className="h-16 w-16 object-contain" /> : <span className="text-5xl">⚽</span>}
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-2xl font-black">{teamName}</h1>
            <p className="text-sm text-emerald-100">{leagueOf(teamLeague).flag} {leagueOf(teamLeague).name}{row ? ` · ${row.pos}th · ${row.pts} pts` : ""}{coach ? ` · Coach: ${coach}` : ""}</p>
          </div>
          <button type="button" onClick={() => setFollowing(toggleFollowed("footgoal-followed-teams", normTeam(teamName)).includes(normTeam(teamName)))} className="rounded-full bg-amber-400 px-4 py-2 text-sm font-extrabold text-zinc-900">{following ? "★ Following" : "☆ Follow team"}</button>
          <button type="button" onClick={() => downloadIcs(teamName, upcoming)} className="rounded-full bg-white/15 px-4 py-2 text-sm font-extrabold">📅 Sync fixtures</button>
          <ShareButton title={`${teamName} on FOOTGOAL`} text={`${teamName} fixtures, results and squad on FOOTGOAL:`} />
        </div>
      </section>
      {matchList("Upcoming fixtures", upcoming)}
      <FixtureDifficulty teamName={teamName} upcoming={upcoming} rows={liveRows} onOpenMatch={onOpenMatch} />
      {matchList("Recent results", results)}
      {rows.length ? <section className="overflow-hidden rounded-2xl bg-white shadow-sm"><p className="border-b border-zinc-100 bg-zinc-50 px-4 py-3 text-sm font-extrabold">League table</p><StandingsTable rows={liveRows} highlight={[teamName]} legend leagueCode={teamLeague} onTeam={onTeam} /></section> : null}
      <div className="grid gap-4 lg:grid-cols-2">
        <section className="overflow-hidden rounded-2xl bg-white shadow-sm">
          <p className="border-b border-zinc-100 bg-zinc-50 px-4 py-3 text-sm font-extrabold">Squad</p>
          {squad.length ? squad.map((pl) => (
            <button key={pl.id || pl.name} type="button" onClick={() => onOpenPlayer?.({ id: pl.id, name: pl.name, team: teamName, league: teamLeague })} className="flex w-full items-center gap-3 border-b border-zinc-50 px-4 py-2 text-left text-sm last:border-b-0 hover:bg-emerald-50/60">
              <span className="w-7 text-zinc-400 tabular-nums">{pl.jersey || "–"}</span>
              <FaceImg srcs={[pl.headshot]} name={pl.name} jersey={pl.jersey} size={32} ring="d4d4d8" />
              <span className="flex-1 font-bold text-zinc-800">{pl.name}</span><span className="text-xs font-bold text-zinc-400">{pl.pos}</span>
            </button>
          )) : <p className="px-4 py-6 text-center text-sm text-zinc-400">{loading ? "⚽ Loading squad…" : "Squad not in the feed for this team."}</p>}
        </section>
        <div className="space-y-4">
          <LeaderCard title={`👟 Top scorers ${currentSeasonLabel()}`} rows={leaders} unit="Goals" onPlayer={onOpenPlayer} league={teamLeague} />
          {news.length ? <section className="overflow-hidden rounded-2xl bg-white shadow-sm"><p className="border-b border-zinc-100 bg-zinc-50 px-4 py-3 text-sm font-extrabold">Team news</p><NewsList articles={news} onOpenArticle={onOpenArticle} /></section> : null}
        </div>
      </div>
    </div>
  );
}

function PlayerView({ player, onBack }: { player: PlayerRef; onBack: () => void }) {
  const [info, setInfo] = useState<Record<string, string>>({});
  const [stats, setStats] = useState<{ label: string; value: string }[]>([]);
  const [aggStats, setAggStats] = useState<{ label: string; value: string }[]>([]);
  const [loading, setLoading] = useState(true);
  const [per90, setPer90] = useState(false);
  const [ranks, setRanks] = useState<{ label: string; rank: number }[]>([]);
  const [matchRatings, setMatchRatings] = useState<{ date: string; label: string; rating: number }[]>([]);
  const [career, setCareer] = useState<string[]>([]);
  const [trophies, setTrophies] = useState<string[]>([]);
  const [wikiPic, setWikiPic] = useState("");
  useEffect(() => { let alive = true; void fetchWikiPics([player.name]).then((f) => { if (alive) setWikiPic(f[normTeam(player.name)] ?? ""); }).catch(() => {}); return () => { alive = false; }; }, [player.name]);
  useEffect(() => {
    let alive = true;
    if (!player.id) { setLoading(false); return; }
    fetch(`https://site.api.espn.com/apis/common/v3/sports/soccer/athletes/${player.id}`)
      .then((r) => r.json())
      .then((d) => {
        if (!alive) return;
        /* eslint-disable @typescript-eslint/no-explicit-any */
        const a: any = d?.athlete ?? {};
        setInfo({
          name: String(a.displayName ?? player.name), team: String(a.team?.displayName ?? player.team ?? ""),
          pos: String(a.position?.displayName ?? a.position?.name ?? ""), jersey: String(a.jersey ?? ""),
          age: a.age ? String(a.age) : "", dob: String(a.dateOfBirth ?? "").slice(0, 10),
          height: String(a.displayHeight ?? ""), weight: String(a.displayWeight ?? ""),
          birthplace: [a.birthPlace?.city, a.birthPlace?.country].filter(Boolean).join(", "),
          headshot: String(a.headshot?.href ?? ""), debut: String(a.debutYear ?? ""),
        });
        /* ESPN athlete statistics shapes vary: splits.categories[].stats,
           statistics.categories, a flat stats array, or splits as an array.
           Collect label/value pairs from every statistics branch, dedupe,
           and keep minutes/apps/goals first so the slice can never cut
           minutes (which Per 90 depends on). */
        const found: { label: string; value: string }[] = [];
        const walkStats = (node: any, depth: number): void => {
          if (!node || depth > 6) return;
          if (Array.isArray(node)) { node.forEach((x) => walkStats(x, depth + 1)); return; }
          if (typeof node !== "object") return;
          const label = String(node.displayName ?? node.name ?? node.label ?? "");
          const value = node.displayValue ?? node.value;
          if (label && value !== undefined && value !== null && String(value) !== "" && !/^(statistics|splits|categories|season|league|team)$/i.test(label)) {
            found.push({ label, value: String(value) });
          }
          for (const key of ["statistics", "splits", "categories", "stats", "season", "seasons"]) {
            if (node[key]) walkStats(node[key], depth + 1);
          }
        };
        walkStats(a.statistics ?? d?.statistics ?? a.stats ?? d?.stats, 0);
        const deduped = [...new Map(found.map((x) => [x.label.toLowerCase(), x])).values()];
        const priority = (label: string) => /minutes/i.test(label) ? 0 : /appearances|games played|matches/i.test(label) ? 1 : /goals/i.test(label) ? 2 : /assists/i.test(label) ? 3 : 4;
        setStats(deduped.sort((x, y) => priority(x.label) - priority(y.label)).slice(0, 24));
        const line = (x: any): string => typeof x === "string" ? x : [x?.team?.displayName ?? x?.team?.name ?? x?.displayName ?? x?.name ?? x?.title, x?.season?.displayName ?? x?.year ?? x?.years].filter(Boolean).join(" · ");
        setCareer([...(a.teams ?? []), ...(a.career ?? []), ...(a.teamHistory ?? [])].map(line).filter(Boolean).slice(0, 12));
        setTrophies([...(a.trophies ?? []), ...(a.honors ?? []), ...(a.awards ?? [])].map(line).filter(Boolean).slice(0, 12));
        /* eslint-enable @typescript-eslint/no-explicit-any */
        setLoading(false);
      })
      .catch(() => alive && setLoading(false));
    return () => { alive = false; };
  }, [player.id, player.name, player.team]);
  useLeadersRefresh((player.league ?? "eng.1") as LeagueCode, (leaders) => {
    const findRank = (list: Scorer[]) => {
      const i = list.findIndex((x) => (player.id && x.id === player.id) || normTeam(x.name) === normTeam(player.name));
      return i >= 0 ? tiedRank(list, i) : 0;
    };
    setRanks([
      { label: "Goals", rank: findRank(leaders.goals) },
      { label: "Assists", rank: findRank(leaders.assists) },
    ].filter((r) => r.rank > 0));
  });
  useEffect(() => {
    let alive = true;
    const league = player.league ?? "eng.1";
    const teamName = info.team || player.team || "";
    void (async () => {
      try {
        const leaders = await fetchLeagueLeaders(league);
        if (!alive) return;
        const findRank = (list: Scorer[]) => {
          const i = list.findIndex((x) => (player.id && x.id === player.id) || normTeam(x.name) === normTeam(player.name));
          return i >= 0 ? tiedRank(list, i) : 0;
        };
        setRanks([
          { label: "Goals", rank: findRank(leaders.goals) },
          { label: "Assists", rank: findRank(leaders.assists) },
        ].filter((r) => r.rank > 0));
      } catch { /* ranks are a bonus */ }
      if (!teamName) return;
      try {
        const y = new Date().getFullYear();
        const season = (await Promise.allSettled([y, y - 1].map((yy) => fetchScoreboardQuery(league, `?dates=${yy}&limit=500`))))
          .flatMap((r) => r.status === "fulfilled" ? r.value : []);
        // Current season only (from 1 Aug): without this, the whole-year
        // scoreboards mixed last season in — Pedro showed 28 apps /
        // 19 goals instead of this league season's 8 apps / 8 goals.
        const seasonStart = new Date(currentSeasonStartYear(), 7, 1).getTime();
        const finished = [...new Map(season.filter((m) => m.state === "post" && new Date(m.date).getTime() >= seasonStart && (normTeam(m.home.name) === normTeam(teamName) || normTeam(m.away.name) === normTeam(teamName))).map((m) => [m.id, m])).values()]
          .sort((a, b) => b.date.localeCompare(a.date)).slice(0, 40);
        const summaries = await Promise.allSettled(finished.map(async (m) => {
          const data = await fetch(`https://site.api.espn.com/apis/site/v2/sports/soccer/${league}/summary?event=${encodeURIComponent(m.eventId ?? m.id.replace(`${league}-`, ""))}`).then((r) => r.json());
          const mine = parsePlayerStats(data).find((x) => (player.id && x.id === player.id) || normTeam(x.name) === normTeam(player.name));
          return { match: m, mine };
        }));
        const played = summaries.flatMap((r) => r.status === "fulfilled" && r.value.mine && (r.value.mine.starter || r.value.mine.subbedIn) ? [r.value] : []);
        if (alive) {
          setMatchRatings(played.filter((x) => x.mine.rating != null).slice(0, 5)
            .map((x) => ({ date: x.match.date, label: `${x.match.home.name} ${x.match.home.score ?? ""}-${x.match.away.score ?? ""} ${x.match.away.name}`, rating: x.mine.rating as number })));
          /* Season aggregate from published match data: the athlete
             endpoint often returns no statistics branch at all, which
             hid the whole Season stats / Per 90 section. Minutes are
             published per match, so sum them (and the counting stats)
             across every finished league match the player appeared in. */
          if (played.length > 0) {
            const sum = (pick: (x: PlayerStat) => number) => played.reduce((acc, x) => acc + (pick(x.mine) || 0), 0);
            const agg: [string, number][] = [
              ["Appearances", played.length],
              ["Starts", played.filter((x) => x.mine.starter).length],
              ["Minutes played", sum((x) => x.minutes)],
              ["Goals", sum((x) => x.goals)],
              ["Assists", sum((x) => x.assists)],
              ["Shots", sum((x) => x.shots)],
              ["Shots on target", sum((x) => x.onTarget)],
              ["Passes", sum((x) => x.passes)],
              ["Accurate passes", sum((x) => x.accuratePasses)],
              ["Tackles", sum((x) => x.tackles)],
              ["Interceptions", sum((x) => x.interceptions)],
              ["Clearances", sum((x) => x.clearances)],
              ["Duels won", sum((x) => x.duelsWon)],
              ["Fouls committed", sum((x) => x.fouls)],
              ["Fouls suffered", sum((x) => x.fouled)],
              ["Offsides", sum((x) => x.offsides)],
              ["Yellow cards", sum((x) => x.yellow)],
              ["Red cards", sum((x) => x.red)],
              ["Saves", sum((x) => x.saves)],
            ];
            setAggStats(agg.filter(([, v]) => v > 0).map(([label, value]) => ({ label, value: String(value) })));
          }
        }
      } catch { /* hide section */ }
    })();
    return () => { alive = false; };
  }, [player.id, player.name, player.team, player.league, info.team]);
  const hasMinutes = (list: { label: string; value: string }[]) => list.some((x) => /minutes/i.test(x.label) && Number(String(x.value).replace(/[^\d.]/g, "")) > 0);
  const shownStats = hasMinutes(aggStats) ? aggStats : hasMinutes(stats) ? stats : aggStats.length > 0 ? aggStats : stats;
  const statsFromMatches = shownStats === aggStats && aggStats.length > 0;
  const minutesStat = shownStats.find((x) => /minutes/i.test(x.label));
  const minutesPlayed = minutesStat ? Number(String(minutesStat.value).replace(/[^\d.]/g, "")) : 0;
  const statDisplay = (st: { label: string; value: string }): string => {
    if (!per90 || minutesPlayed <= 0 || /minutes|appearances|starts|rating|%/i.test(st.label)) return st.value;
    const n = Number(String(st.value).replace(/[^\d.-]/g, ""));
    return Number.isFinite(n) ? (n / (minutesPlayed / 90)).toFixed(2) : st.value;
  };
  const rows: [string, string][] = [["Team", info.team || player.team || ""], ["Position", info.pos], ["Shirt number", info.jersey], ["Age", info.age], ["Date of birth", info.dob], ["Height", info.height], ["Weight", info.weight], ["Birthplace", info.birthplace], ["Debut year", info.debut]];
  return (
    <div className="space-y-4">
      <button type="button" onClick={onBack} className="text-sm font-extrabold text-emerald-700">← Back</button>
      <section className="rounded-2xl bg-[#0a3d2a] px-5 py-5 text-white shadow-sm">
        <div className="flex items-center gap-4">
          <FaceImg key={`${player.name}-${wikiPic}`} srcs={[info.headshot || undefined, wikiPic || undefined]} name={info.name || player.name} jersey="👤" size={80} ring="ffffff" />
          <div className="min-w-0 flex-1"><h1 className="text-2xl font-black">{info.name || player.name}</h1><p className="text-sm text-emerald-100">{[info.team || player.team, info.pos].filter(Boolean).join(" · ")}</p></div>
          <ShareButton title={`${info.name || player.name} on FOOTGOAL`} text={`${info.name || player.name} profile and season stats on FOOTGOAL:`} />
        </div>
        {ranks.length > 0 ? (
          <div className="mt-3 flex flex-wrap gap-2">
            {ranks.map((r) => <span key={r.label} className="rounded-full bg-amber-400 px-3 py-1 text-xs font-black text-zinc-900">#{r.rank} in league · {r.label}</span>)}
          </div>
        ) : null}
      </section>
      <section className="overflow-hidden rounded-2xl bg-white shadow-sm">
        <p className="border-b border-zinc-100 bg-zinc-50 px-4 py-3 text-sm font-extrabold">Profile</p>
        {loading ? <p className="px-4 py-6 text-center text-sm text-zinc-400">⚽ Loading player…</p> :
          rows.filter(([, v]) => v).map(([k, v]) => <div key={k} className="flex justify-between border-b border-zinc-50 px-4 py-2.5 text-sm last:border-b-0"><span className="text-zinc-500">{k}</span><span className="font-bold text-zinc-800">{v}</span></div>)}
        {!loading && !player.id ? <p className="px-4 py-6 text-center text-sm text-zinc-400">Full profile is not in the feed for this player yet.</p> : null}
      </section>
      {!loading ? (
        <section className="overflow-hidden rounded-2xl bg-white shadow-sm">
          <div className="flex flex-wrap items-center gap-2 border-b border-zinc-100 bg-zinc-50 px-4 py-3">
            <p className="flex-1 text-sm font-extrabold">Season stats{per90 && minutesPlayed > 0 ? " · Per 90" : ""}</p>
            <div className="flex rounded-full bg-zinc-200 p-1">
              <button type="button" onClick={() => setPer90(false)} className={`rounded-full px-3.5 py-1 text-xs font-extrabold ${!per90 ? "bg-[#0a3d2a] text-white" : "text-zinc-600"}`}>Total</button>
              <button type="button" disabled={minutesPlayed <= 0} onClick={() => setPer90(true)} title={minutesPlayed <= 0 ? "Minutes not in the feed" : undefined} className={`rounded-full px-3.5 py-1 text-xs font-extrabold disabled:opacity-40 ${per90 ? "bg-[#0a3d2a] text-white" : "text-zinc-600"}`}>Per 90</button>
            </div>
          </div>
          {shownStats.length > 0 ? (
            <div className="grid grid-cols-2 gap-px bg-zinc-100 sm:grid-cols-3">{shownStats.map((st) => <div key={st.label} className="bg-white px-4 py-3 text-center"><p className="text-xl font-black text-emerald-700">{statDisplay(st)}</p><p className="text-xs font-bold text-zinc-500">{st.label}</p></div>)}</div>
          ) : (
            <p className="px-4 py-6 text-center text-sm text-zinc-400">Season stats are not in the feed for this player yet.</p>
          )}
          {statsFromMatches ? <p className="border-t border-zinc-50 px-4 py-2 text-[11px] font-semibold text-zinc-400">This league, this season, from match data · minutes from substitution times to the FT minute{per90 && minutesPlayed > 0 ? ` · Per 90 = total ÷ ${minutesPlayed} minutes × 90` : ""}.</p> : null}
          {minutesPlayed <= 0 ? <p className="border-t border-zinc-50 px-4 py-2 text-[11px] font-semibold text-zinc-400">Per 90 needs minutes played, which the feed has not published for this player.</p> : null}
        </section>
      ) : null}
      {matchRatings.length > 0 ? (
        <section className="overflow-hidden rounded-2xl bg-white shadow-sm">
          <p className="border-b border-zinc-100 bg-zinc-50 px-4 py-3 text-sm font-extrabold">Recent match ratings <span className="font-semibold text-zinc-400">· FOOTGOAL rating from match stats</span></p>
          {matchRatings.map((r) => (
            <div key={r.date + r.label} className="flex items-center gap-3 border-b border-zinc-50 px-4 py-2.5 text-sm last:border-b-0">
              <span className="min-w-0 flex-1"><span className="block truncate font-bold text-zinc-800">{r.label}</span><span className="block text-xs text-zinc-400">{fmtDay(new Date(r.date))}</span></span>
              <span className={`rounded-full px-2.5 py-0.5 font-black text-white tabular-nums ${r.rating >= 7 ? "bg-emerald-500" : r.rating >= 6 ? "bg-amber-500" : "bg-red-500"}`}>{r.rating.toFixed(1)}</span>
            </div>
          ))}
        </section>
      ) : null}
      {career.length > 0 ? (
        <section className="overflow-hidden rounded-2xl bg-white shadow-sm">
          <p className="border-b border-zinc-100 bg-zinc-50 px-4 py-3 text-sm font-extrabold">Career</p>
          {career.map((c, i) => <p key={i} className="border-b border-zinc-50 px-4 py-2.5 text-sm font-semibold text-zinc-700 last:border-b-0">{c}</p>)}
        </section>
      ) : null}
      {trophies.length > 0 ? (
        <section className="overflow-hidden rounded-2xl bg-white shadow-sm">
          <p className="border-b border-zinc-100 bg-zinc-50 px-4 py-3 text-sm font-extrabold">🏆 Trophies & honours</p>
          {trophies.map((c, i) => <p key={i} className="border-b border-zinc-50 px-4 py-2.5 text-sm font-semibold text-zinc-700 last:border-b-0">{c}</p>)}
        </section>
      ) : null}
    </div>
  );
}

/* ---------------- Match page: Preview / Lineup / Table / Head-to-Head ----
   Data: ESPN summary endpoint (rosters, formation, coach, injuries,
   head-to-head where published) + season scoreboards (form, previous
   meetings) + standings + leaders + league news. Nothing is invented:
   no odds. Before ESPN publishes the confirmed XI (usually about an hour
   before kickoff) the Lineup tab shows a clearly labelled Predicted
   Lineup built from each team's last match XI (squad fallback), then
   auto-refresh switches it to the confirmed/live lineup on its own. */
type MatchTab = "facts" | "commentary" | "lineup" | "table" | "stats" | "h2h";
type LineupPlayer = { id?: string; name: string; jersey: string; pos: string; starter: boolean; headshot?: string; age?: number; height?: string; country?: string; goals?: number; assists?: number; captain?: boolean; subbedIn?: boolean; subbedOut?: boolean };
type TeamLineup = { team: string; id?: string; logo?: string; color?: string; altColor?: string; formation: string; coach: string; players: LineupPlayer[]; predicted?: boolean; source?: string };
type H2HGame = { date: string; home: string; away: string; homeScore: string; awayScore: string; league: string; state: string };
type Injury = { team: string; player: string; status: string; detail: string; id?: string; headshot?: string; age?: number };
type CommentaryItem = { minute: string; text: string; seq: number; type?: string; team?: string; player?: string; x?: number; y?: number; period?: number };
type MatchStat = { label: string; home: string; away: string; homeNum: number; awayNum: number; group: string };
type PlayerStat = { id?: string; name: string; team: string; jersey: string; pos: string; starter: boolean; subbedIn: boolean; subbedOut: boolean; goals: number; assists: number; shots: number; onTarget: number; saves: number; conceded: number; fouls: number; fouled: number; offsides: number; yellow: number; red: number; ownGoals: number; minutes: number; passes: number; accuratePasses: number; tackles: number; interceptions: number; clearances: number; duelsWon: number; rating: number | null };
type KeyEvent = { minute: number; clock: string; type: string; teamId: string; team: string; x?: number; scoring: boolean; player?: string; assist?: string; text?: string; ownGoal?: boolean };

/* eslint-disable @typescript-eslint/no-explicit-any */
function headshotFor(id?: string, href?: string): string | undefined {
  // Only use a headshot ESPN actually publishes. Constructing
  // .../players/full/{id}.png for every id 404s for most soccer players
  // (verified live 2026-12-26: Suzuki/Maatsen/Cash/Trafford all 404),
  // which left the pitch with hidden broken images. Wikipedia photos
  // (fetched in MatchView) fill the gap; jersey circle is last resort.
  void id;
  return href || undefined;
}
function FaceImg({ srcs, name, jersey, size, ring }: { srcs: (string | undefined)[]; name: string; jersey: string; size: number; ring: string }) {
  const list = [...srcs, knownPlayerPhoto(name)].filter(Boolean) as string[];
  const [idx, setIdx] = useState(0);
  const src = list[idx];
  if (!src) {
    // No free photo published for this player yet (e.g. Alysson):
    // initials avatar, never a ball placeholder or wrong face.
    const words = name.replace(/[^\p{L} ]/gu, " ").split(/\s+/).filter(Boolean);
    const initials = jersey && /^\d+$/.test(jersey) ? jersey
      : words.length > 1 ? `${words[0][0]}${words[words.length - 1][0]}`.toUpperCase()
      : (words[0] ?? "?").slice(0, 2).toUpperCase();
    return (
      <span
        className="flex shrink-0 items-center justify-center rounded-full bg-emerald-700 font-extrabold text-white shadow"
        style={{ width: size, height: size, fontSize: Math.max(10, Math.round(size * 0.36)), boxShadow: `0 0 0 2px #${ring}` }}
      >
        {initials}
      </span>
    );
  }
  return (
    <img
      src={src}
      alt={name}
      loading="lazy"
      referrerPolicy="no-referrer"
      className="rounded-full bg-white object-cover object-top shadow"
      style={{ width: size, height: size, boxShadow: `0 0 0 2px #${ring}` }}
      onError={() => setIdx((i) => i + 1)}
    />
  );
}
/* ESPN height shapes vary by endpoint: summary roster athlete may omit
   it entirely, squad roster carries displayHeight ("6' 1\""), other
   payloads carry numeric height in inches (73) or cm (185). Normalize
   only real published values; never invent one. */
function normalizeHeight(raw: unknown): string | undefined {
  if (raw === null || raw === undefined) return undefined;
  const text = String(raw).trim();
  if (!text || text === "0") return undefined;
  if (/['"′″]|\b(cm|m)\b/i.test(text)) return text.replace(/\s+/g, " ");
  const n = Number(text);
  if (!Number.isFinite(n) || n <= 0) return undefined;
  if (n >= 120 && n <= 230) return `${Math.round(n)}cm`;
  if (n >= 48 && n <= 96) return `${Math.floor(n / 12)}'${Math.round(n % 12)}"`;
  if (n > 1.2 && n < 2.3) return `${Math.round(n * 100)}cm`;
  return undefined;
}
function athleteHeight(a: any): string | undefined {
  return normalizeHeight(a?.displayHeight ?? a?.heightDisplay ?? a?.height);
}
function parseLineups(data: any): TeamLineup[] {
  const rosters: any[] = data?.rosters ?? data?.boxscore?.rosters ?? [];
  return rosters
    .map((r: any) => ({
      team: String(r?.team?.displayName ?? r?.team?.name ?? ""),
      id: r?.team?.id ? String(r.team.id) : undefined,
      logo: r?.team?.logo ?? r?.team?.logos?.[0]?.href,
      color: r?.team?.color ? String(r.team.color).replace(/^#/, "") : undefined,
      altColor: r?.team?.alternateColor ? String(r.team.alternateColor).replace(/^#/, "") : undefined,
      formation: String(r?.formation ?? ""),
      coach: coachNameOf(r?.coach ?? r?.coaches ?? r?.manager ?? r?.headCoach ?? r?.team?.coach ?? r?.team?.manager),
      players: ((r?.roster ?? []) as any[])
        .map((p: any) => {
          const id = p?.athlete?.id ? String(p.athlete.id) : undefined;
          const stat = (name: string) => {
            const st = (p?.stats ?? []).find((x: any) => x.name === name);
            return st ? Number(st.displayValue ?? st.value) : undefined;
          };
          return {
            id,
            name: String(p?.athlete?.displayName ?? p?.athlete?.shortName ?? p?.displayName ?? ""),
            jersey: String(p?.jersey ?? p?.athlete?.jersey ?? ""),
            pos: String(p?.position?.abbreviation ?? p?.position?.name ?? p?.athlete?.position?.abbreviation ?? ""),
            starter: p?.starter === true,
            headshot: headshotFor(id, p?.athlete?.headshot?.href as string | undefined),
            age: Number(p?.athlete?.age) || undefined,
            height: athleteHeight(p?.athlete),
            country: String(p?.athlete?.citizenship ?? p?.athlete?.flag?.alt ?? p?.athlete?.birthPlace?.country ?? p?.athlete?.nationality ?? "") || undefined,
            goals: stat("totalGoals"),
            assists: stat("goalAssists"),
            captain: p?.captain === true || p?.athlete?.captain === true,
            subbedIn: p?.subbedIn === true,
            subbedOut: p?.subbedOut === true,
          };
        })
        .filter((p: LineupPlayer) => p.name),
    }))
    .filter((t: TeamLineup) => t.team && t.players.length > 0);
}
function parseInjuries(data: any): Injury[] {
  const groups: any[] = data?.injuries ?? [];
  const out: Injury[] = [];
  for (const g of groups) {
    const team = String(g?.team?.displayName ?? "");
    for (const i of (g?.injuries ?? []) as any[]) {
      const player = String(i?.athlete?.displayName ?? i?.athlete?.shortName ?? "");
      if (!player) continue;
      const id = i?.athlete?.id ? String(i.athlete.id) : undefined;
      out.push({
        team,
        player,
        id,
        headshot: headshotFor(id, i?.athlete?.headshot?.href),
        age: Number(i?.athlete?.age) || undefined,
        status: String(i?.status ?? i?.type?.description ?? ""),
        detail: [i?.details?.type, i?.details?.returnDate ? `back ${i.details.returnDate}` : ""]
          .filter(Boolean)
          .join(" · "),
      });
    }
  }
  return out;
}
/* Pitch layout: sort starters by depth, slice by formation lines
   (e.g. 4-2-3-1), left-to-right inside each line. */
function posDepth(pos: string): number {
  const p = pos.toUpperCase();
  if (/^G/.test(p)) return 0;
  if (/^(LB|RB|CD|CB|D)/.test(p)) return 1;
  if (/^(LWB|RWB|WB)/.test(p)) return 1.5;
  if (/^DM/.test(p)) return 2;
  if (/^(LM|RM|CM|M)/.test(p)) return 2.5;
  if (/^AM/.test(p)) return 3;
  if (/^(LW|RW|LF|RF)/.test(p)) return 3.5;
  return 4;
}
function posSide(pos: string): number {
  const p = pos.toUpperCase();
  if (/^(LB|LWB|LW|LF)/.test(p)) return -3;
  if (/^(RB|RWB|RW|RF)/.test(p)) return 3;
  if (/^(LM|AM-L)/.test(p)) return -2;
  if (/^(RM|AM-R)/.test(p)) return 2;
  if (p.endsWith("-L") || p.includes("L")) return -1;
  if (p.endsWith("-R") || p.includes("R")) return 1;
  return 0;
}
/* Position SHORT name only for every lineup player, e.g.
   GK, LB, CB, RB, DMF, CM, AM, LW, RW, ST.
   Specific feed codes map directly; generic G/D/M/F (or a missing
   code) is inferred from the player's formation line and place in
   that line, so every formation in every league is labelled. */
function positionLabel(
  player: LineupPlayer,
  ctx?: { line: number; lines: number; index: number; size: number },
): { abbr: string; full: string } {
  const raw = String(player.pos ?? "").trim().toUpperCase().replace(/\s+/g, " ");
  const sideSuffix = raw.endsWith("-L") ? "L" : raw.endsWith("-R") ? "R" : "";
  const base = sideSuffix ? raw.slice(0, -2) : raw;
  const direct: Record<string, [string, string]> = {
    G: ["GK", "Goalkeeper"], GK: ["GK", "Goalkeeper"], GOALKEEPER: ["GK", "Goalkeeper"],
    LB: ["LB", "Left Back"], RB: ["RB", "Right Back"],
    CB: ["CB", "Center Back"], CD: ["CB", "Center Back"], C: ["CB", "Center Back"],
    LCB: ["LCB", "Left Center Back"], RCB: ["RCB", "Right Center Back"],
    "CENTER BACK": ["CB", "Center Back"], "CENTRE BACK": ["CB", "Center Back"],
    "LEFT BACK": ["LB", "Left Back"], "RIGHT BACK": ["RB", "Right Back"],
    LWB: ["LWB", "Left Wing Back"], RWB: ["RWB", "Right Wing Back"], WB: ["WB", "Wing Back"],
    SW: ["SW", "Sweeper"],
    DM: ["DMF", "Defensive Midfielder"], DMF: ["DMF", "Defensive Midfielder"], CDM: ["DMF", "Defensive Midfielder"],
    LDM: ["LDM", "Left Defensive Midfielder"], RDM: ["RDM", "Right Defensive Midfielder"],
    CM: ["CM", "Central Midfielder"], LCM: ["LCM", "Left Central Midfielder"], RCM: ["RCM", "Right Central Midfielder"],
    LM: ["LM", "Left Midfielder"], RM: ["RM", "Right Midfielder"],
    AM: ["AM", "Attacking Midfielder"], CAM: ["AM", "Attacking Midfielder"],
    LAM: ["LAM", "Left Attacking Midfielder"], RAM: ["RAM", "Right Attacking Midfielder"],
    LW: ["LW", "Left Winger"], RW: ["RW", "Right Winger"],
    LF: ["LF", "Left Forward"], RF: ["RF", "Right Forward"],
    CF: ["CF", "Center Forward"], ST: ["ST", "Striker"], SS: ["SS", "Second Striker"],
    "LEFT WINGER": ["LW", "Left Winger"], "RIGHT WINGER": ["RW", "Right Winger"],
    STRIKER: ["ST", "Striker"], "CENTER FORWARD": ["CF", "Center Forward"], "CENTRE FORWARD": ["CF", "Center Forward"],
  };
  if (direct[raw]) return { abbr: direct[raw][0], full: direct[raw][1] };
  if (sideSuffix && direct[`${sideSuffix}${base}`]) {
    const d = direct[`${sideSuffix}${base}`];
    return { abbr: d[0], full: d[1] };
  }
  if (sideSuffix && (base === "CD" || base === "CB")) {
    return sideSuffix === "L" ? { abbr: "LCB", full: "Left Center Back" } : { abbr: "RCB", full: "Right Center Back" };
  }
  if (sideSuffix && direct[base]) {
    const d = direct[base];
    return { abbr: `${sideSuffix}${d[0]}`, full: `${sideSuffix === "L" ? "Left" : "Right"} ${d[1]}` };
  }
  const generic: Record<string, [string, string]> = {
    D: ["DF", "Defender"], DF: ["DF", "Defender"], DEFENDER: ["DF", "Defender"],
    M: ["MF", "Midfielder"], MF: ["MF", "Midfielder"], MIDFIELDER: ["MF", "Midfielder"],
    F: ["FW", "Forward"], FW: ["FW", "Forward"], FORWARD: ["FW", "Forward"],
  };
  if (!ctx) {
    const g = generic[raw];
    return g ? { abbr: g[0], full: g[1] } : { abbr: raw || "—", full: raw ? "Player" : "—" };
  }
  const { line, lines, index, size } = ctx;
  const pick = (roles: [string, string][]) => {
    const r = roles[Math.min(index, roles.length - 1)] ?? roles[roles.length - 1];
    return { abbr: r[0], full: r[1] };
  };
  const GK: [string, string] = ["GK", "Goalkeeper"];
  const LB: [string, string] = ["LB", "Left Back"];
  const RB: [string, string] = ["RB", "Right Back"];
  const CB: [string, string] = ["CB", "Center Back"];
  const LWB: [string, string] = ["LWB", "Left Wing Back"];
  const RWB: [string, string] = ["RWB", "Right Wing Back"];
  const DMF: [string, string] = ["DMF", "Defensive Midfielder"];
  const CM: [string, string] = ["CM", "Central Midfielder"];
  const LM: [string, string] = ["LM", "Left Midfielder"];
  const RM: [string, string] = ["RM", "Right Midfielder"];
  const AM: [string, string] = ["AM", "Attacking Midfielder"];
  const LW: [string, string] = ["LW", "Left Winger"];
  const RW: [string, string] = ["RW", "Right Winger"];
  const ST: [string, string] = ["ST", "Striker"];
  if (line === 0) return pick([GK]);
  if (line === 1) {
    if (size <= 3) return pick([CB, CB, CB]);
    if (size === 4) return pick([LB, CB, CB, RB]);
    return pick([LWB, CB, CB, CB, RWB, CB]);
  }
  if (line === lines - 1) {
    if (size === 1) return pick([ST]);
    if (size === 2) return pick([ST, ST]);
    if (size === 3) return pick([LW, ST, RW]);
    if (size === 4) return pick([LW, ST, ST, RW]);
    return pick([LW, ST, ST, ST, RW]);
  }
  const middleCount = Math.max(1, lines - 3);
  const middleIndex = line - 2;
  const isFirstMiddle = middleIndex === 0;
  const isLastMiddle = middleIndex === middleCount - 1;
  if (middleCount === 1) {
    if (size === 1) return pick([DMF]);
    if (size === 2) return pick([CM, CM]);
    if (size === 3) return pick([CM, DMF, CM]);
    if (size === 4) return pick([LM, CM, CM, RM]);
    return pick([LWB, CM, DMF, CM, RWB, CM]);
  }
  if (isFirstMiddle) {
    if (size === 1) return pick([DMF]);
    if (size === 2) return pick([DMF, DMF]);
    if (size === 3) return pick([CM, DMF, CM]);
    if (size === 4) return pick([LWB, CM, CM, RWB]);
    return pick([LWB, CM, DMF, CM, RWB]);
  }
  if (isLastMiddle) {
    if (size === 1) return pick([AM]);
    if (size === 2) return pick([AM, AM]);
    if (size === 3) return pick([LW, AM, RW]);
    if (size === 4) return pick([LM, AM, AM, RM]);
    return pick([LW, AM, AM, AM, RW]);
  }
  if (size === 1) return pick([CM]);
  if (size === 2) return pick([CM, CM]);
  if (size === 3) return pick([LM, CM, RM]);
  if (size === 4) return pick([LM, CM, CM, RM]);
  return pick([LWB, CM, CM, CM, RWB]);
}
function formationLines(lu: TeamLineup): LineupPlayer[][] {
  const starters = lu.players.filter((p) => p.starter);
  const xi = starters.length >= 7 ? starters : lu.players.slice(0, 11);
  const gk = xi.filter((p) => posDepth(p.pos) === 0).slice(0, 1);
  const outfield = xi
    .filter((p) => !gk.includes(p))
    .sort((a, b) => posDepth(a.pos) - posDepth(b.pos) || posSide(a.pos) - posSide(b.pos));
  const sizes = lu.formation
    .split("-")
    .map((n) => Number(n))
    .filter((n) => Number.isFinite(n) && n > 0);
  const lines: LineupPlayer[][] = [];
  if (gk.length) lines.push(gk);
  if (sizes.length >= 2 && sizes.reduce((a, b) => a + b, 0) === outfield.length) {
    let at = 0;
    for (const size of sizes) {
      lines.push(outfield.slice(at, at + size).sort((a, b) => posSide(a.pos) - posSide(b.pos)));
      at += size;
    }
  } else {
    for (const depth of [1, 1.5, 2, 2.5, 3, 3.5, 4]) {
      const line = outfield.filter((p) => posDepth(p.pos) === depth);
      if (line.length) lines.push(line.sort((a, b) => posSide(a.pos) - posSide(b.pos)));
    }
    if (lines.length <= 1 && outfield.length) lines.push(outfield);
  }
  return lines.filter((l) => l.length > 0);
}
function teamTextOn(color?: string): string {
  if (!color || color.length < 6) return "#ffffff";
  const r = parseInt(color.slice(0, 2), 16);
  const g = parseInt(color.slice(2, 4), 16);
  const b = parseInt(color.slice(4, 6), 16);
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255 > 0.62 ? "#111827" : "#ffffff";
}
function parseH2H(data: any, m: Match): H2HGame[] {
  const groups: any[] = [...(data?.headToHead ?? []), ...(data?.seasonseries ?? [])];
  const games: H2HGame[] = [];
  const seen = new Set<string>();
  for (const g of groups) {
    for (const e of (g?.events ?? g?.games ?? []) as any[]) {
      const id = String(e?.id ?? "");
      if (id && seen.has(id)) continue;
      if (id) seen.add(id);
      const cs: any[] = e?.competitions?.[0]?.competitors ?? e?.competitors ?? [];
      const homeC = cs.find((c: any) => c.homeAway === "home") ?? cs[0];
      const awayC = cs.find((c: any) => c.homeAway === "away") ?? cs[1];
      const home = String(
        homeC?.team?.displayName ?? e?.homeTeam?.displayName ?? e?.homeTeamName ?? "",
      );
      const away = String(
        awayC?.team?.displayName ?? e?.awayTeam?.displayName ?? e?.awayTeamName ?? "",
      );
      if (!home || !away) continue;
      games.push({
        date: String(e?.date ?? e?.gameDate ?? ""),
        home,
        away,
        homeScore: String(homeC?.score ?? e?.homeTeamScore ?? e?.homeScore ?? ""),
        awayScore: String(awayC?.score ?? e?.awayTeamScore ?? e?.awayScore ?? ""),
        league: String(e?.league?.name ?? e?.competition?.name ?? e?.leagueName ?? leagueOf(m.league).name),
        state: String(e?.status?.type?.state ?? (e?.completed ? "post" : "")),
      });
    }
  }
  return games.filter((g) => g.date);
}
/* eslint-enable @typescript-eslint/no-explicit-any */

/* eslint-disable @typescript-eslint/no-explicit-any */
function parseCommentary(data: any): CommentaryItem[] {
  const enrich = (e: any, minute: string, text: string, seq: number): CommentaryItem => ({
    minute, text, seq,
    type: String(e?.type?.text ?? e?.type?.type ?? "") || undefined,
    team: String(e?.team?.displayName ?? "") || undefined,
    player: String(e?.participants?.[0]?.athlete?.displayName ?? "") || undefined,
    x: Number.isFinite(Number(e?.fieldPositionX)) && e?.fieldPositionX != null ? Number(e.fieldPositionX) : undefined,
    y: Number.isFinite(Number(e?.fieldPositionY)) && e?.fieldPositionY != null ? Number(e.fieldPositionY) : undefined,
    period: Number(e?.period?.number) || undefined,
  });
  const items: CommentaryItem[] = ((data?.commentary ?? []) as any[])
    .map((c: any, i: number) => enrich(c?.play ?? {}, String(c?.time?.displayValue ?? c?.play?.clock?.displayValue ?? ""), String(c?.text ?? "").trim(), Number(c?.sequence ?? i)))
    .filter((c: CommentaryItem) => c.text);
  if (items.length > 0) return items.sort((a, b) => b.seq - a.seq);
  return ((data?.keyEvents ?? []) as any[])
    .map((e: any, i: number) => enrich(e, String(e?.clock?.displayValue ?? ""), String(e?.text ?? e?.type?.text ?? "").trim(), i))
    .filter((c: CommentaryItem) => c.text)
    .sort((a, b) => b.seq - a.seq);
}
function commentaryKind(c: CommentaryItem): { label: string; icon: string; major: boolean } {
  const t = `${c.type ?? ""} ${c.text}`.toLowerCase();
  if (/own goal/.test(t)) return { label: "Own goal", icon: "🥅", major: true };
  if (/penalty.*(miss|saved|wide|post|bar)|missed penalty/.test(t)) return { label: "Missed penalty", icon: "❌", major: true };
  if (/penalty/.test(t)) return { label: "Penalty", icon: "🎯", major: true };
  if (/goal kick/.test(t)) return { label: "Goal kick", icon: "🧤", major: false };
  if (/throw.?in/.test(t)) return { label: "Throw-in", icon: "🙌", major: false };
  if (/free kick/.test(t)) return { label: "Free kick", icon: "🎯", major: false };
  if (/goal/.test(t)) return { label: "Goal", icon: "⚽", major: true };
  if (/red card|sent off/.test(t)) return { label: "Red card", icon: "🟥", major: true };
  if (/yellow card/.test(t)) return { label: "Yellow card", icon: "🟨", major: true };
  if (/substitution|replaces/.test(t)) return { label: "Substitution", icon: "🔄", major: true };
  if (/offside/.test(t)) return { label: "Offside", icon: "🚩", major: false };
  if (/corner/.test(t)) return { label: "Corner", icon: "⛳", major: false };
  if (/blocked/.test(t)) return { label: "Shot blocked", icon: "🧱", major: false };
  if (/saved|save/.test(t)) return { label: "Save", icon: "🧤", major: false };
  if (/shot|attempt|header|chance/.test(t)) return { label: "Chance", icon: "🎯", major: false };
  if (/foul|free kick/.test(t)) return { label: "Foul", icon: "✋", major: false };
  if (/kickoff|first half begins|second half begins/.test(t)) return { label: "Kickoff", icon: "▶️", major: false };
  if (/half time|halftime/.test(t)) return { label: "Half-time", icon: "⏱️", major: true };
  if (/full time|match ends|second half ends/.test(t)) return { label: "Full-time", icon: "🏁", major: true };
  return { label: c.type || "Update", icon: "•", major: false };
}
function parseMatchStats(data: any, m: Match): MatchStat[] {
  const teams: any[] = data?.boxscore?.teams ?? [];
  if (teams.length < 2) return [];
  const homeT = teams.find((t) => normTeam(String(t?.team?.displayName ?? "")) === normTeam(m.home.name)) ?? teams[0];
  const awayT = teams.find((t) => t !== homeT && normTeam(String(t?.team?.displayName ?? "")) === normTeam(m.away.name)) ?? teams.find((t) => t !== homeT) ?? teams[1];
  const val = (t: any, name: string) => {
    const st = (t?.statistics ?? []).find((x: any) => x.name === name);
    return st ? Number(st.displayValue ?? st.value) : NaN;
  };
  const pctOf = (t: any, name: string) => { const v = val(t, name); return Number.isFinite(v) ? Math.round(v <= 1 ? v * 100 : v) : NaN; };
  const defs: [string, string, string, ((n: number, t: any) => string)?][] = [
    ["possessionPct", "Ball possession", "Top stats", (n) => `${Math.round(n)}%`],
    ["totalShots", "Total shots", "Top stats"],
    ["shotsOnTarget", "Shots on target", "Top stats"],
    ["accuratePasses", "Accurate passes", "Top stats", (n, t) => Number.isFinite(pctOf(t, "passPct")) ? `${Math.round(n)} (${pctOf(t, "passPct")}%)` : String(Math.round(n))],
    ["foulsCommitted", "Fouls committed", "Top stats"],
    ["offsides", "Offsides", "Top stats"],
    ["wonCorners", "Corners", "Top stats"],
    ["expectedGoals", "Expected goals (xG)", "Top stats", (n) => n.toFixed(2)],
    ["xGoals", "Expected goals (xG)", "Top stats", (n) => n.toFixed(2)],
    ["touchesInOppositionBox", "Touches in opposition box", "Top stats"],
    ["touchesInOppBox", "Touches in opposition box", "Top stats"],
    ["oppositionBoxTouches", "Touches in opposition box", "Top stats"],
    ["totalShots", "Total shots", "Shots"],
    ["shotsOnTarget", "Shots on target", "Shots"],
    ["blockedShots", "Blocked shots", "Shots"],
    ["penaltyKickShots", "Penalty kicks", "Shots"],
    ["penaltyKickGoals", "Penalties scored", "Shots"],
    ["shotPct", "Shot accuracy", "Shots", (n) => `${Math.round(n <= 1 ? n * 100 : n)}%`],
    ["totalPasses", "Total passes", "Passes"],
    ["accuratePasses", "Accurate passes", "Passes", (n, t) => Number.isFinite(pctOf(t, "passPct")) ? `${Math.round(n)} (${pctOf(t, "passPct")}%)` : String(Math.round(n))],
    ["passPct", "Pass accuracy", "Passes", (n) => `${Math.round(n <= 1 ? n * 100 : n)}%`],
    ["totalLongBalls", "Long balls", "Passes"],
    ["accurateLongBalls", "Accurate long balls", "Passes", (n, t) => Number.isFinite(pctOf(t, "longballPct")) ? `${Math.round(n)} (${pctOf(t, "longballPct")}%)` : String(Math.round(n))],
    ["totalCrosses", "Crosses", "Passes"],
    ["accurateCrosses", "Accurate crosses", "Passes", (n, t) => Number.isFinite(pctOf(t, "crossPct")) ? `${Math.round(n)} (${pctOf(t, "crossPct")}%)` : String(Math.round(n))],
    ["effectiveTackles", "Tackles won", "Defence"],
    ["totalTackles", "Total tackles", "Defence"],
    ["tacklePct", "Tackle success", "Defence", (n) => `${Math.round(n <= 1 ? n * 100 : n)}%`],
    ["interceptions", "Interceptions", "Defence"],
    ["effectiveClearance", "Clearances", "Defence"],
    ["saves", "Keeper saves", "Defence"],
    ["yellowCards", "Yellow cards", "Discipline"],
    ["redCards", "Red cards", "Discipline"],
    ["foulsCommitted", "Fouls committed", "Discipline"],
  ];
  const out: MatchStat[] = [];
  for (const [name, label, group, fmt] of defs) {
    const h = val(homeT, name);
    const a = val(awayT, name);
    if (Number.isFinite(h) && Number.isFinite(a))
      out.push({ label, group, home: fmt ? fmt(h, homeT) : String(Math.round(h)), away: fmt ? fmt(a, awayT) : String(Math.round(a)), homeNum: h, awayNum: a });
  }
  return out;
}
/* Half-by-half team stats only when ESPN actually publishes a period
   split in the summary; otherwise the filter stays hidden (honest). */
function parsePeriodStats(data: any, m: Match): { first: MatchStat[]; second: MatchStat[] } {
  const teams: any[] = data?.boxscore?.teams ?? [];
  const splitOf = (t: any): any[] => t?.periodStatistics ?? t?.statisticsByPeriod ?? t?.periods ?? t?.splits ?? [];
  if (teams.length < 2 || teams.some((t) => !Array.isArray(splitOf(t)) || splitOf(t).length < 2)) return { first: [], second: [] };
  const mk = (periodIdx: number): MatchStat[] => {
    const fake = { boxscore: { teams: teams.map((t) => ({ team: t.team, statistics: splitOf(t)[periodIdx]?.statistics ?? splitOf(t)[periodIdx]?.stats ?? [] })) } };
    return parseMatchStats(fake, m);
  };
  const first = mk(0); const second = mk(1);
  return first.length && second.length ? { first, second } : { first: [], second: [] };
}
function parsePlayerStats(data: any): PlayerStat[] {
  const out: PlayerStat[] = [];
  for (const r of (data?.rosters ?? []) as any[]) {
    const team = String(r?.team?.displayName ?? "");
    for (const pl of (r?.roster ?? []) as any[]) {
      const get = (name: string) => {
        const st = (pl?.stats ?? []).find((x: any) => x.name === name);
        return st ? Number(st.displayValue ?? st.value) || 0 : 0;
      };
      const name = String(pl?.athlete?.displayName ?? "");
      if (!name) continue;
      const starter = pl?.starter === true;
      const subbedIn = pl?.subbedIn === true;
      const played = starter || subbedIn;
      const row: PlayerStat = {
        id: pl?.athlete?.id ? String(pl.athlete.id) : undefined,
        name, team,
        jersey: String(pl?.jersey ?? ""),
        pos: String(pl?.position?.abbreviation ?? ""),
        starter, subbedIn, subbedOut: pl?.subbedOut === true,
        goals: get("totalGoals"), assists: get("goalAssists"),
        shots: get("totalShots"), onTarget: get("shotsOnTarget"),
        saves: get("saves"), conceded: get("goalsConceded"),
        fouls: get("foulsCommitted"), fouled: get("foulsSuffered"),
        offsides: get("offsides"), yellow: get("yellowCards"),
        red: get("redCards"), ownGoals: get("ownGoals"),
        minutes: get("minutesPlayed") || get("minutes") || get("minsPlayed") || get("timePlayed") || get("minutesPlayedTotal"),
        passes: get("totalPasses"), accuratePasses: get("accuratePasses"),
        tackles: get("effectiveTackles") || get("totalTackles"),
        interceptions: get("interceptions"),
        clearances: get("effectiveClearance") || get("totalClearance") || get("clearances"),
        duelsWon: get("duelsWon") || get("aerialsWon") || get("groundDuelsWon"),
        rating: null,
      };
      void played;
      out.push(row);
    }
  }
  // Some leagues publish rosters with thin/no player stats: top up
  // goals/assists/cards from key events (max, never double-counted).
  const evCount = (name: string, test: (e: any) => boolean, who: number) =>
    ((data?.keyEvents ?? []) as any[]).filter((e) => test(e) && normTeam(String(e?.participants?.[who]?.athlete?.displayName ?? "")) === normTeam(name)).length;
  const oppScore = new Map<string, number>();
  const hcs: any[] = data?.header?.competitions?.[0]?.competitors ?? [];
  for (const c of hcs) {
    const other = hcs.find((x) => x !== c);
    const t = normTeam(String(c?.team?.displayName ?? ""));
    if (t && other) oppScore.set(t, Number(other?.score) || 0);
  }
  /* ESPN soccer roster stats publish NO minutes field at all (verified
     2026-12-27: only appearances/goals/shots/cards/fouls etc.), so the
     season minutes sum was always 0 and Per 90 stayed disabled. Derive
     minutes from substitution events: starter from 0, sub-on at his
     entry minute, sub-off at his exit minute, otherwise to the FT
     minute (90+added, from the last key-event clock). */
  const clockMinute = (e: any): number => {
    const m = String(e?.clock?.displayValue ?? "").match(/(\d+)'?(?:\+(\d+))?/);
    return m ? Number(m[1]) + Number(m[2] ?? 0) : Math.ceil((Number(e?.clock?.value) || 0) / 60);
  };
  const ftMinute = Math.max(90, ...((data?.keyEvents ?? []) as any[]).map(clockMinute));
  for (const row of out) {
    if (row.minutes <= 0 && (row.starter || row.subbedIn)) {
      let on = row.starter ? 0 : -1;
      let off = ftMinute;
      for (const e of (data?.keyEvents ?? []) as any[]) {
        if (!/substitution/i.test(String(e?.type?.type ?? e?.type?.text ?? ""))) continue;
        const parts: any[] = e?.participants ?? [];
        const isRow = (x: any) => (row.id && String(x?.athlete?.id ?? "") === row.id) || normTeam(String(x?.athlete?.displayName ?? "")) === normTeam(row.name);
        if (parts[0] && isRow(parts[0])) on = clockMinute(e);
        if (parts[1] && isRow(parts[1])) off = clockMinute(e);
      }
      if (on >= 0 && off > on) row.minutes = off - on;
    }
    row.goals = Math.max(row.goals, evCount(row.name, (e) => e?.scoringPlay === true && !/own goal/i.test(String(e?.type?.text ?? "")), 0));
    row.assists = Math.max(row.assists, evCount(row.name, (e) => e?.scoringPlay === true, 1));
    row.yellow = Math.max(row.yellow, evCount(row.name, (e) => /yellow card/i.test(String(e?.type?.text ?? "")), 0));
    row.red = Math.max(row.red, evCount(row.name, (e) => /red card/i.test(String(e?.type?.text ?? "")), 0));
    row.ownGoals = Math.max(row.ownGoals, evCount(row.name, (e) => /own goal/i.test(String(e?.type?.text ?? "")), 0));
    if (row.starter || row.subbedIn) {
      // FOOTGOAL rating: our own score from the match stats in the feed
      // (ESPN does not publish an official player rating).
      let rating = 6.0 + row.goals * 1.2 + row.assists * 0.7 + row.onTarget * 0.15
        + Math.max(0, row.shots - row.onTarget) * 0.04 + row.saves * 0.22
        + row.fouled * 0.04 - row.fouls * 0.05 - row.offsides * 0.05
        - row.yellow * 0.3 - row.red * 1.0 - row.ownGoals * 0.8;
      const conceded = oppScore.get(normTeam(row.team));
      if (/^G/.test(row.pos)) rating -= (row.conceded || conceded || 0) * 0.25;
      if (/^(G|D|LB|RB|CB|CD|LWB|RWB)/.test(row.pos) && conceded === 0) rating += 0.3;
      if (/^(D|LB|RB|CB|CD|LWB|RWB)/.test(row.pos) && conceded) rating -= conceded * 0.08;
      if (row.minutes > 0 && row.minutes < 20) rating = 6.0 + (rating - 6.0) * (0.4 + row.minutes / 50);
      /* User rating rules (2026-12-31), all matches/leagues: a brace is
         9.2, a hat-trick or more is a perfect 10.0, and a goal plus an
         assist is 8.4. These are floors, so extra assists / a stronger
         all-round game can still lift a player a little higher. */
      if (row.goals >= 3) rating = 10.0;
      else if (row.goals === 2) rating = Math.max(rating, 9.2 + row.assists * 0.2);
      else if (row.goals === 1 && row.assists >= 1) rating = Math.max(rating, 8.4 + (row.assists - 1) * 0.3);
      row.rating = Math.round(Math.min(10, Math.max(4, rating)) * 10) / 10;
    }
  }
  return out.sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0) || b.goals - a.goals || b.assists - a.assists);
}
function parseKeyEvents(data: any, m: Match): KeyEvent[] {
  return ((data?.keyEvents ?? []) as any[]).map((e: any) => {
    const teamId = String(e?.team?.id ?? "");
    const team = String(e?.team?.displayName ?? (teamId && teamId === String(m.home.id ?? "") ? m.home.name : teamId && teamId === String(m.away.id ?? "") ? m.away.name : ""));
    const clock = String(e?.clock?.displayValue ?? "");
    // Use the same ESPN displayValue as the scorer line (e.g. "7'", "45+2'")
    // so header and timeline always show the same minute. clock.value is
    // elapsed seconds (366 = 6:06 = 7th minute), so floor(value/60) was 6.
    const clockParts = clock.match(/(\d+)(?:\+(\d+))?/);
    const minute = clockParts
      ? Number(clockParts[1]) + Number(clockParts[2] ?? 0)
      : Math.max(0, Math.ceil((Number(e?.clock?.value) || 0) / 60));
    return {
      minute,
      clock: clock || (minute > 0 ? `${minute}'` : ""),
      type: String(e?.type?.text ?? e?.type?.type ?? ""),
      teamId, team,
      x: Number.isFinite(Number(e?.fieldPositionX)) ? Number(e.fieldPositionX) : undefined,
      scoring: e?.scoringPlay === true,
      player: String(e?.participants?.[0]?.athlete?.displayName ?? "") || undefined,
      assist: String(e?.participants?.[1]?.athlete?.displayName ?? "") || undefined,
      text: String(e?.text ?? "") || undefined,
      ownGoal: e?.ownGoal === true || /own goal/i.test(`${e?.type?.text ?? ""} ${e?.text ?? ""}`),
    };
  }).filter((e: KeyEvent) => e.type);
}
/* eslint-enable @typescript-eslint/no-explicit-any */

function countdownText(ms: number): string {
  if (ms <= 0) return "00:00:00";
  const s = Math.floor(ms / 1000);
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const min = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const p = (n: number) => String(n).padStart(2, "0");
  return d > 0 ? `${d}d ${p(h)}:${p(min)}:${p(sec)}` : `${p(h)}:${p(min)}:${p(sec)}`;
}
function lastFive(matches: Match[], team: string, beforeIso: string): Match[] {
  const key = normTeam(team);
  return matches
    .filter(
      (x) =>
        x.state === "post" &&
        x.date < beforeIso &&
        (normTeam(x.home.name) === key || normTeam(x.away.name) === key),
    )
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 5);
}
function resultOf(m: Match, team: string): string {
  const home = normTeam(m.home.name) === normTeam(team);
  const gf = Number(home ? m.home.score : m.away.score);
  const ga = Number(home ? m.away.score : m.home.score);
  if (!Number.isFinite(gf) || !Number.isFinite(ga)) return "-";
  return gf > ga ? "W" : gf < ga ? "L" : "D";
}

/* Real weather fallback: ESPN often sends no weather, so fetch current
   conditions for the venue city from free Open-Meteo (no key, no cost),
   cached per city so the 1s live poll never hammers it. */
const weatherCache = new Map<string, Promise<string>>();
function fetchCityWeather(city: string, country: string): Promise<string> {
  const key = `${city}|${country}`.toLowerCase();
  const hit = weatherCache.get(key);
  if (hit) return hit;
  const label = (code: number) =>
    code === 0 ? "☀️ Clear" : code <= 2 ? "🌤️ Partly Cloudy" : code === 3 ? "☁️ Cloudy"
    : code === 45 || code === 48 ? "🌫️ Fog" : code >= 51 && code <= 57 ? "🌦️ Drizzle"
    : code >= 61 && code <= 67 ? "🌧️ Rain" : code >= 71 && code <= 77 ? "🌨️ Snow"
    : code >= 80 && code <= 82 ? "🌦️ Showers" : code >= 95 ? "⛈️ Thunderstorm" : "🌤️";
  const job = (async () => {
    try {
      const geo = await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=5&language=en&format=json`).then((r) => r.json());
      const places: { latitude: number; longitude: number; country?: string; admin1?: string }[] = geo?.results ?? [];
      const place = places.find((x) => country && [x.country, x.admin1].some((v) => (v ?? "").toLowerCase() === country.toLowerCase())) ?? places[0];
      if (!place) return "";
      const fc = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${place.latitude}&longitude=${place.longitude}&current=temperature_2m,weather_code,wind_speed_10m`).then((r) => r.json());
      const cur = fc?.current;
      if (!cur || typeof cur.temperature_2m !== "number") return "";
      return `${label(Number(cur.weather_code) || 0)} ${Math.round(cur.temperature_2m)}°C${typeof cur.wind_speed_10m === "number" ? ` · Wind ${Math.round(cur.wind_speed_10m)} km/h` : ""}`;
    } catch { return ""; }
  })();
  weatherCache.set(key, job);
  return job;
}

function MatchView({
  match,
  prefs = DEFAULT_PREFS,
  liveMatches = [],
  initialTab = "facts",
  onTabChange,
  followed,
  onFollow,
  onBack,
  onTeam,
  onPlayer,
  onOpenArticle,
}: {
  match: Match;
  prefs?: FootgoalPrefs;
  liveMatches?: Match[];
  initialTab?: MatchTab;
  onTabChange?: (t: MatchTab) => void;
  followed: boolean;
  onFollow: (m: Match) => void;
  onBack: () => void;
  onTeam?: (t: TeamRef) => void;
  onPlayer?: (p: PlayerRef) => void;
  onOpenArticle?: (a: Article, pool: Article[]) => void;
}) {
  const league = leagueOf(match.league);
  const [tab, setTabState] = useState<MatchTab>(initialTab);
  useEffect(() => { setTabState(initialTab); }, [initialTab]);
  const setTab = (t: MatchTab) => { setTabState(t); onTabChange?.(t); };
  const [lineups, setLineups] = useState<TeamLineup[]>([]);
  const [teamCoaches, setTeamCoaches] = useState<Record<string, string>>({});
  const [predicted, setPredicted] = useState<TeamLineup[]>([]);
  const [rosterAbsences, setRosterAbsences] = useState<Injury[]>([]);
  const [lineupInfo, setLineupInfo] = useState<"stats" | "value" | "age" | "country">("stats");
  const [injuries, setInjuries] = useState<Injury[]>([]);
  const [wikiPics, setWikiPics] = useState<Record<string, string>>({});
  /* Squad-roster bio (age/height/country/headshot) keyed by athlete id
     and normalized name. Confirmed summary lineups often omit height,
     so enrich from the same team roster endpoint predicted lineups use. */
  const [squadBio, setSquadBio] = useState<Record<string, { age?: number; height?: string; country?: string; headshot?: string; pos?: string }>>({});
  const [summaryH2H, setSummaryH2H] = useState<H2HGame[]>([]);
  const [commentary, setCommentary] = useState<CommentaryItem[]>([]);
  const [matchStats, setMatchStats] = useState<MatchStat[]>([]);
  const [matchOdds, setMatchOdds] = useState<{ home: string; draw: string; away: string } | null>(null);
  const [periodStats, setPeriodStats] = useState<{ first: MatchStat[]; second: MatchStat[] }>({ first: [], second: [] });
  const [statsHalf, setStatsHalf] = useState<"all" | "first" | "second">("all");
  const [statsCat, setStatsCat] = useState("Top");
  const [playerStats, setPlayerStats] = useState<PlayerStat[]>([]);
  const [liveScore, setLiveScore] = useState<{ home: string; away: string; clock: string; clockSeconds?: number; clockReceivedAt?: number; state: string; detail?: string; period?: number; statusName?: string } | null>(null);
  const [venueCity, setVenueCity] = useState("");
  const [venueInfo, setVenueInfo] = useState<{ capacity?: string; capacityNum?: number; attendance?: number; surface?: string; weather?: string }>({});
  const [tvChannels, setTvChannels] = useState("");
  const [keyEvents, setKeyEvents] = useState<KeyEvent[]>([]);
  const [tableMode, setTableMode] = useState<"short" | "full" | "form">("full");
  const [tableSplit, setTableSplit] = useState<"overall" | "home" | "away" | "xg">("overall");
  const [tableSplitOpen, setTableSplitOpen] = useState(false);
  const [h2hHomeOnly, setH2hHomeOnly] = useState(false);
  const [h2hLeagueOnly, setH2hLeagueOnly] = useState(false);
  const [h2hAll, setH2hAll] = useState(false);
  const [referee, setReferee] = useState("");
  const [refereeCountry, setRefereeCountry] = useState("");
  const [fallbackWeather, setFallbackWeather] = useState("");
  const [showAllAbsences, setShowAllAbsences] = useState(false);
  const [reactions, setReactions] = useState<Record<string, string>>(() => { try { return JSON.parse(localStorage.getItem(`footgoal-reactions-${match.id}`) ?? "{}") as Record<string, string>; } catch { return {}; } });
  const react = (key: string, emoji: string) => setReactions((prev) => {
    const next = { ...prev };
    if (next[key] === emoji) delete next[key]; else next[key] = emoji;
    try { localStorage.setItem(`footgoal-reactions-${match.id}`, JSON.stringify(next)); } catch { /* ignore */ }
    return next;
  });
  const [rows, setRows] = useState<Row[]>([]);
  const [seasonMatches, setSeasonMatches] = useState<Match[]>([]);
  const [leaders, setLeaders] = useState<LeagueLeaders>({ goals: [], assists: [], note: "" });
  const [news, setNews] = useState<Article[]>([]);
  const [loading, setLoading] = useState(true);
  const [now, setNow] = useState(Date.now());
  const kickoffMs = new Date(match.date).getTime();
  const eventId = match.eventId ?? match.id.replace(`${match.league}-`, "");

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  const matchRef = useRef(match);
  matchRef.current = match;
  const summaryBusyRef = useRef(false);
  const summaryFailuresRef = useRef(0);
  const summaryBackoffUntilRef = useRef(0);
  const loadSummary = useCallback(async () => {
    if (summaryBusyRef.current) return; // 1s live refresh never stacks
    if (Date.now() < summaryBackoffUntilRef.current) return; // error backoff
    summaryBusyRef.current = true;
    try {
      const res = await fetch(
`https://site.api.espn.com/apis/site/v2/sports/soccer/${matchRef.current.league}/summary?event=${encodeURIComponent(eventId)}&_=${Date.now()}`,
        { cache: "no-store" },
      );
      if (!res.ok) throw new Error(String(res.status));
      summaryFailuresRef.current = 0;
      /* eslint-disable @typescript-eslint/no-explicit-any */
      const data: any = await res.json();
      const receivedAt = Date.now();
      setLineups((prev) => { const next = parseLineups(data); return next.length ? next : prev; });
      setInjuries(parseInjuries(data));
      setSummaryH2H(parseH2H(data, matchRef.current));
      setCommentary(parseCommentary(data));
      setMatchStats((prev) => { const next = parseMatchStats(data, matchRef.current); return next.length ? next : prev; });
      setPeriodStats((prev) => { const next = parsePeriodStats(data, matchRef.current); return next.first.length ? next : prev; });
      setPlayerStats((prev) => { const next = parsePlayerStats(data); return next.length ? next : prev; });
      setKeyEvents(parseKeyEvents(data, matchRef.current));
      { const pc = (data?.pickcenter ?? data?.header?.competitions?.[0]?.odds ?? [])[0];
        const dec = (v: any) => { const n = Number(v); if (!Number.isFinite(n) || n === 0) return ""; return (n > 0 && n < 20 ? n : n > 0 ? 1 + n / 100 : 1 + 100 / Math.abs(n)).toFixed(2); };
        const oh = dec(pc?.homeTeamOdds?.moneyLine ?? pc?.homeTeamOdds?.summary);
        const od = dec(pc?.drawOdds?.moneyLine ?? pc?.drawOdds?.summary);
        const oa = dec(pc?.awayTeamOdds?.moneyLine ?? pc?.awayTeamOdds?.summary);
        if (oh && od && oa) setMatchOdds({ home: oh, draw: od, away: oa }); }
      const hcomp = data?.header?.competitions?.[0];
      const hcs: any[] = hcomp?.competitors ?? [];
      const hh = hcs.find((c: any) => c.homeAway === "home") ?? hcs[0];
      const ha = hcs.find((c: any) => c.homeAway === "away") ?? hcs[1];
      if (hh && ha) {
        setLiveScore({
          home: String(hh.score ?? matchRef.current.home.score ?? "0"),
          away: String(ha.score ?? matchRef.current.away.score ?? "0"),
          clock: String(data?.header?.status?.displayClock ?? hcomp?.status?.displayClock ?? ""),
          clockSeconds: typeof (data?.header?.status?.clock ?? hcomp?.status?.clock) === "number" ? (data?.header?.status?.clock ?? hcomp?.status?.clock) : undefined,
          state: String(data?.header?.status?.type?.state ?? hcomp?.status?.type?.state ?? matchRef.current.state),
          detail: String(data?.header?.status?.type?.shortDetail ?? data?.header?.status?.type?.detail ?? hcomp?.status?.type?.shortDetail ?? ""),
          period: Number(data?.header?.status?.period ?? hcomp?.status?.period) || undefined,
          clockReceivedAt: receivedAt,
          statusName: String(data?.header?.status?.type?.name ?? hcomp?.status?.type?.name ?? ""),
        });
      }
      const venue = data?.gameInfo?.venue ?? data?.header?.competitions?.[0]?.venue;
      const city = [venue?.address?.city, venue?.address?.country].filter(Boolean).join(", ");
      if (city) setVenueCity(city);
      const weather = data?.gameInfo?.weather;
      setVenueInfo({
        capacity: venue?.capacity ? Number(venue.capacity).toLocaleString("en-NG") : undefined,
        capacityNum: venue?.capacity ? Number(venue.capacity) : undefined,
        attendance: Number(data?.gameInfo?.attendance ?? venue?.attendance ?? hcomp?.attendance) || undefined,
        surface: venue?.surface?.name ?? venue?.grass?.name ?? (venue?.indoor === true ? "Indoor" : undefined),
        weather: weather ? [weather.displayValue ?? weather.condition, weather.temperature ? `${weather.temperature}°` : ""].filter(Boolean).join(" · ") : undefined,
      });
      const chans = [...new Set([...(data?.broadcasts ?? []), ...(hcomp?.broadcasts ?? [])].map((b: any) => String(b?.media?.shortName ?? b?.media?.name ?? "")).filter(Boolean))];
      if (chans.length) setTvChannels(chans.join(", "));
      const officials: any[] = data?.gameInfo?.officials ?? hcomp?.officials ?? [];
      const refName = (o: any) => String(o?.displayName ?? o?.fullName ?? o?.name ?? (typeof o === "string" ? o : "")).trim();
      const ref = officials.find((o: any) => /referee/i.test(String(o?.position?.displayName ?? o?.position?.name ?? o?.role ?? "")) && refName(o))
        ?? officials.find((o: any) => refName(o));
      if (ref && refName(ref)) {
        setReferee(refName(ref));
        const rc = String(ref?.country?.displayName ?? ref?.country?.name ?? ref?.nationality ?? "").trim();
        if (rc) setRefereeCountry(rc);
      }
      /* eslint-enable @typescript-eslint/no-explicit-any */
    } catch (e) {
      /* Summary is best-effort; preview still works from scoreboard data.
         Back off exponentially (longer on 429) so the 1s poll never
         hammers ESPN when the feed is failing or rate-limiting. */
      summaryFailuresRef.current += 1;
      const rateLimited = e instanceof Error && e.message === "429";
      const wait = rateLimited ? 15_000 : Math.min(30_000, 1000 * 2 ** Math.min(summaryFailuresRef.current, 5));
      summaryBackoffUntilRef.current = Date.now() + wait;
    } finally {
      summaryBusyRef.current = false;
    }
  }, [eventId]);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    void loadSummary().finally(() => alive && setLoading(false));
    const year = new Date().getFullYear();
    const years = [year, year - 1];
    Promise.allSettled([
      fetch(`https://site.api.espn.com/apis/v2/sports/soccer/${match.league}/standings`).then((r) => r.json()),
      ...years.map((y) => fetchScoreboardQuery(match.league, `?dates=${y}&limit=500`)),
      fetchLeagueLeaders(match.league),
      fetchNews(match.league),
    ]).then((results) => {
      if (!alive) return;
      const st = results[0];
      const ld = results[results.length - 2];
      const nw = results[results.length - 1];
      if (st.status === "fulfilled") setRows(parseStandings(st.value as never));
      const season = results
        .slice(1, -2)
        .flatMap((r) => (r.status === "fulfilled" ? (r.value as Match[]) : []))
        .filter((x) => x.id !== match.id);
      setSeasonMatches([...new Map(season.map((x) => [x.id, x])).values()]);
      if (ld.status === "fulfilled") setLeaders(ld.value as LeagueLeaders);
      if (nw.status === "fulfilled") setNews(nw.value as Article[]);
      // Older seasons only for the 10-match head-to-head; load after preview.
      void Promise.allSettled(Array.from({ length: 8 }, (_, i) => fetchScoreboardQuery(match.league, `?dates=${year - 2 - i}&limit=500`))).then((older) => {
        if (!alive) return;
        const extra = older.flatMap((r) => r.status === "fulfilled" ? r.value : []);
        setSeasonMatches((prev) => [...new Map([...prev, ...extra].map((x) => [x.id, x])).values()]);
      });
    });
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [match.id]);
  useLeadersRefresh(match.league, setLeaders);

  // Predicted lineup: each team's last-match XI + formation/bench,
  // enriched with squad photos/ages and any roster injury status.
  // Squad fallback (1 GK, 4 DEF, 3 MID, 3 FWD) if no last-match XI.
  useEffect(() => {
    if (match.state !== "pre" || seasonMatches.length === 0) return;
    let alive = true;
    const lastOf = (team: string) =>
      seasonMatches
        .filter((x) => x.state === "post" && x.date < match.date && (normTeam(x.home.name) === normTeam(team) || normTeam(x.away.name) === normTeam(team)))
        .sort((a, b) => b.date.localeCompare(a.date))[0];
    const buildFor = async (team: Team): Promise<{ lu: TeamLineup | null; absences: Injury[] }> => {
      const absences: Injury[] = [];
      /* eslint-disable @typescript-eslint/no-explicit-any */
      let squad: any[] = [];
      if (team.id) {
        try {
          const r = await fetch(`https://site.api.espn.com/apis/site/v2/sports/soccer/${match.league}/teams/${team.id}/roster`).then((x) => x.json());
          squad = Array.isArray(r?.athletes) ? r.athletes : [];
          for (const a of squad) {
            const inj = Array.isArray(a?.injuries) ? a.injuries : [];
            const statusName = String(a?.status?.name ?? "");
            if (inj.length === 0 && (!statusName || statusName === "Active")) continue;
            const id = a?.id ? String(a.id) : undefined;
            absences.push({
              team: team.name,
              player: String(a?.displayName ?? ""),
              id,
              headshot: headshotFor(id, a?.headshot?.href),
              age: Number(a?.age) || undefined,
              status: String(inj[0]?.status ?? statusName ?? ""),
              detail: [inj[0]?.details?.type, inj[0]?.details?.returnDate ? `back ${inj[0].details.returnDate}` : ""].filter(Boolean).join(" · "),
            });
          }
        } catch { /* squad is best-effort */ }
      }
      const enrich = (lu: TeamLineup): TeamLineup => ({
        ...lu,
        logo: lu.logo ?? team.logo,
        players: lu.players.map((p) => {
          const a = squad.find((x: any) => String(x?.id ?? "") === String(p.id ?? "") || normTeam(String(x?.displayName ?? "")) === normTeam(p.name));
          return a ? { ...p, age: p.age ?? (Number(a.age) || undefined), height: p.height ?? athleteHeight(a), jersey: p.jersey || String(a.jersey ?? ""), headshot: p.headshot ?? headshotFor(p.id, a.headshot?.href) } : p;
        }),
      });
      const last = lastOf(team.name);
      if (last) {
        try {
          const eid = last.eventId ?? last.id.replace(`${last.league}-`, "");
          const data: any = await fetch(`https://site.api.espn.com/apis/site/v2/sports/soccer/${last.league}/summary?event=${encodeURIComponent(eid)}`).then((x) => x.json());
          const found = parseLineups(data).find((t) => normTeam(t.team) === normTeam(team.name));
          if (found && found.players.some((p) => p.starter)) {
            const opp = normTeam(last.home.name) === normTeam(team.name) ? last.away.name : last.home.name;
            return { lu: enrich({ ...found, team: team.name, predicted: true, source: `Based on ${team.name}'s last match vs ${opp} (${fmtDay(new Date(last.date))})` }), absences };
          }
        } catch { /* fall through to squad */ }
      }
      if (squad.length >= 11) {
        const byPos = (re: RegExp) => squad.filter((a: any) => re.test(String(a?.position?.abbreviation ?? "")));
        const pick = [...byPos(/^G/).slice(0, 1), ...byPos(/^D/).slice(0, 4), ...byPos(/^M/).slice(0, 3), ...byPos(/^F/).slice(0, 3)];
        const rest = squad.filter((a: any) => !pick.includes(a)).slice(0, 9);
        const toPlayer = (a: any, starter: boolean): LineupPlayer => {
          const id = a?.id ? String(a.id) : undefined;
          return { id, name: String(a?.displayName ?? ""), jersey: String(a?.jersey ?? ""), pos: String(a?.position?.abbreviation ?? ""), starter, headshot: headshotFor(id, a?.headshot?.href), age: Number(a?.age) || undefined, height: athleteHeight(a), country: String(a?.citizenship ?? a?.flag?.alt ?? a?.birthPlace?.country ?? a?.nationality ?? "") || undefined };
        };
        return { lu: { team: team.name, id: team.id, logo: team.logo, formation: "4-3-3", coach: "", predicted: true, source: `Predicted from the ${team.name} squad in the feed`, players: [...pick.map((a: any) => toPlayer(a, true)), ...rest.map((a: any) => toPlayer(a, false))] }, absences };
      }
      /* eslint-enable @typescript-eslint/no-explicit-any */
      return { lu: null, absences };
    };
    void Promise.all([buildFor(match.home), buildFor(match.away)]).then(([h, a]) => {
      if (!alive) return;
      setPredicted([h.lu, a.lu].filter(Boolean) as TeamLineup[]);
      setRosterAbsences([...h.absences, ...a.absences].filter((x) => x.player));
    });
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [match.id, seasonMatches.length]);

  useEffect(() => {
    let alive = true;
    const teams = [match.home, match.away].filter((t) => t.id);
    if (teams.length === 0) return;
    void Promise.allSettled(teams.map((t) =>
      fetch(`https://site.api.espn.com/apis/site/v2/sports/soccer/${match.league}/teams/${t.id}/roster`).then((r) => r.json()),
    )).then((results) => {
      if (!alive) return;
      const out: Record<string, { age?: number; height?: string; country?: string; headshot?: string; pos?: string }> = {};
      const abs: Injury[] = [];
      results.forEach((res, ti) => {
        if (res.status !== "fulfilled") return;
        /* eslint-disable @typescript-eslint/no-explicit-any */
        const d: any = res.value;
        const athletes: any[] = Array.isArray(d?.athletes) ? d.athletes : Array.isArray(d?.athletes?.items) ? d.athletes.items : [];
        for (const a of athletes) {
          if (!a) continue;
          const bio = {
            age: Number(a.age) || undefined,
            height: athleteHeight(a),
            country: String(a.citizenship ?? a.flag?.alt ?? a.birthPlace?.country ?? a.nationality ?? "") || undefined,
            headshot: headshotFor(a.id ? String(a.id) : undefined, typeof a.headshot === "string" ? a.headshot : a.headshot?.href),
            pos: String(a.position?.abbreviation ?? a.position?.name ?? "") || undefined,
          };
          if (a.id) out[`id:${String(a.id)}`] = bio;
          const nm = String(a.displayName ?? a.fullName ?? a.shortName ?? "");
          if (nm) out[`name:${normTeam(nm)}`] = bio;
          const inj = Array.isArray(a.injuries) ? a.injuries : [];
          const statusName = String(a.status?.name ?? "");
          if (nm && (inj.length > 0 || (statusName && statusName !== "Active"))) {
            abs.push({ team: teams[ti].name, player: nm, id: a.id ? String(a.id) : undefined, headshot: bio.headshot, age: bio.age, status: String(inj[0]?.status ?? statusName ?? ""), detail: [inj[0]?.details?.type, inj[0]?.details?.returnDate ? `back ${inj[0].details.returnDate}` : ""].filter(Boolean).join(" · ") });
          }
        }
        /* eslint-enable @typescript-eslint/no-explicit-any */
      });
      if (Object.keys(out).length) setSquadBio(out);
      if (abs.length) setRosterAbsences((prev) => [...prev, ...abs].filter((x, i, arr) => arr.findIndex((y) => normTeam(y.team) === normTeam(x.team) && normTeam(y.player) === normTeam(x.player)) === i));
    });
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [match.id, match.home.id, match.away.id, match.league]);

  // Lineups usually land about an hour before kickoff: refresh the summary
  // every 60s, every 20s inside 75 minutes of kickoff, and every 1s while
  // live (in-flight guard + error backoff in loadSummary) so commentary
  // events arrive almost as they happen.
  const liveNow = match.state === "in" || liveScore?.state === "in";
  useEffect(() => {
    const near = Math.abs(kickoffMs - Date.now()) < 75 * 60_000 || liveNow;
    void loadSummary();
    const t = setInterval(() => void loadSummary(), liveNow ? 1_000 : near ? 20_000 : 60_000);
    const onWake = () => { if (!document.hidden) void loadSummary(); };
    document.addEventListener("visibilitychange", onWake);
    window.addEventListener("focus", onWake);
    return () => { clearInterval(t); document.removeEventListener("visibilitychange", onWake); window.removeEventListener("focus", onWake); };
  }, [loadSummary, kickoffMs, liveNow]);

  useEffect(() => {
    if (venueInfo.weather || !venueCity) return;
    let alive = true;
    const [city, country] = venueCity.split(",").map((x) => x.trim());
    if (city) void fetchCityWeather(city, country ?? "").then((w) => { if (alive && w) setFallbackWeather(w); });
    return () => { alive = false; };
  }, [venueCity, venueInfo.weather]);

  const homeForm = lastFive(seasonMatches, match.home.name, match.date);
  const awayForm = lastFive(seasonMatches, match.away.name, match.date);
  const formStr = (list: Match[], team: string) =>
    [...list].reverse().map((x) => resultOf(x, team)).join("");
  const h2h: H2HGame[] = useMemo(() => {
    const fromSeason: H2HGame[] = seasonMatches
      .filter((x) => {
        const a = normTeam(x.home.name);
        const b = normTeam(x.away.name);
        const h = normTeam(match.home.name);
        const w = normTeam(match.away.name);
        return (a === h && b === w) || (a === w && b === h);
      })
      .map((x) => ({
        date: x.date,
        home: x.home.name,
        away: x.away.name,
        homeScore: String(x.home.score ?? ""),
        awayScore: String(x.away.score ?? ""),
        league: league.name,
        state: x.state,
      }));
    const merged = [...summaryH2H, ...fromSeason].filter((g) => g.date < match.date);
    return [...new Map(merged.map((g) => [`${g.date.slice(0, 10)}|${normTeam(g.home)}|${normTeam(g.away)}`, g])).values()]
      .sort((a, b) => b.date.localeCompare(a.date))
      .slice(0, 25);
  }, [summaryH2H, seasonMatches, match, league.name]);
  const h2hPlayed = h2h.filter((g) => g.homeScore !== "" && g.awayScore !== "" && g.state !== "pre");
  const h2hWins = (team: string) =>
    h2hPlayed.filter((g) => {
      const home = normTeam(g.home) === normTeam(team);
      const gf = Number(home ? g.homeScore : g.awayScore);
      const ga = Number(home ? g.awayScore : g.homeScore);
      return gf > ga;
    }).length;
  const h2hDraws = h2hPlayed.filter((g) => Number(g.homeScore) === Number(g.awayScore)).length;

  // Live provisional rows for Facts mini table, insights and Table tab:
  // this match uses the 1s summary score, other live matches in the
  // league come from the parent's 1s scoreboard poll.
  const currentForTable: Match = {
    ...match,
    state: ((liveScore?.state as Match["state"] | undefined) ?? match.state),
    home: { ...match.home, score: liveScore?.home ?? match.home.score },
    away: { ...match.away, score: liveScore?.away ?? match.away.score },
  };
  const polledLive = useLeagueLiveMatches(match.league, liveMatches.length === 0);
  const finishedCounts = useSeasonFinishedCounts(match.league, hasRecentResult(liveMatches) || match.state !== "pre");
  const liveSource: Match[] = [
    currentForTable,
    ...(liveMatches.length ? liveMatches : polledLive.length ? polledLive : seasonMatches).filter((m) => m.id !== match.id),
  ];
  const liveRowsBase = liveTableRows(rows, liveSource, match.league, finishedCounts);
  useStandingsRefresh(match.league, hasRecentResult(liveSource), setRows);
  const rowOf = (team: string) => liveRowsBase.find((r) => normTeam(r.name) === normTeam(team));
  const homeRow = rowOf(match.home.name);
  const awayRow = rowOf(match.away.name);
  const topScorerOf = (team: string) =>
    leaders.goals.find((s) => normTeam(s.team) === normTeam(team));
  const homeScorer = topScorerOf(match.home.name);
  const awayScorer = topScorerOf(match.away.name);

  const insights: string[] = [];
  const streak = (list: Match[], team: string) => {
    let unbeaten = 0;
    for (const x of list) {
      if (resultOf(x, team) === "L") break;
      unbeaten += 1;
    }
    const wins = list.filter((x) => resultOf(x, team) === "W").length;
    const goals = list.reduce((sum, x) => {
      const home = normTeam(x.home.name) === normTeam(team);
      return sum + (Number(home ? x.home.score : x.away.score) || 0);
    }, 0);
    return { unbeaten, wins, goals };
  };
  for (const [team, list] of [
    [match.home.name, homeForm],
    [match.away.name, awayForm],
  ] as const) {
    if (list.length === 0) continue;
    const s = streak(list, team);
    if (s.unbeaten >= 3) insights.push(`${team} are unbeaten in their last ${s.unbeaten} ${league.name} matches.`);
    if (s.wins >= 3) insights.push(`${team} have won ${s.wins} of their last ${list.length} league matches.`);
    if (s.goals >= 8) insights.push(`${team} have scored ${s.goals} goals in their last ${list.length} matches.`);
  }
  if (homeRow && awayRow) {
    insights.push(
      `${match.home.name} sit ${homeRow.pos}${homeRow.pos === 1 ? "st" : homeRow.pos === 2 ? "nd" : homeRow.pos === 3 ? "rd" : "th"} on ${homeRow.pts} points; ${match.away.name} are ${awayRow.pos}th on ${awayRow.pts}.`,
    );
  }
  if (h2hPlayed.length > 0) {
    insights.push(
      `In the last ${h2hPlayed.length} meetings we have on record, ${match.home.name} won ${h2hWins(match.home.name)}, ${match.away.name} won ${h2hWins(match.away.name)}, with ${h2hDraws} draws.`,
    );
  }
  const relatedNews = news
    .filter((a) => {
      const text = `${a.headline} ${a.description}`.toLowerCase();
      return (
        text.includes(match.home.name.toLowerCase()) ||
        text.includes(match.away.name.toLowerCase()) ||
        text.includes(match.home.name.split(" ")[0].toLowerCase()) ||
        text.includes(match.away.name.split(" ")[0].toLowerCase())
      );
    })
    .slice(0, 4);
  const shownNews = relatedNews.length > 0 ? relatedNews : news.slice(0, 4);
  const toKickoff = kickoffMs - now;
  const lineupAt = kickoffMs - 60 * 60_000;

  const formBlock = (team: string, list: Match[]) => (
    <div className="min-w-0 flex-1">
      <div className="space-y-2">
        {list.map((x) => {
          const r = resultOf(x, team);
          const opp = normTeam(x.home.name) === normTeam(team) ? x.away : x.home;
          const mineHome = normTeam(x.home.name) === normTeam(team);
          return (
            <div key={x.id} className="flex items-center gap-2 text-sm">
              {opp.logo ? <img src={opp.logo} alt="" className="h-6 w-6 shrink-0 object-contain" loading="lazy" /> : <span className="h-6 w-6 shrink-0" />}
              <span className={`min-w-14 rounded-md px-2 py-0.5 text-center font-black tabular-nums text-white ${r === "W" ? "bg-emerald-600" : r === "L" ? "bg-red-600" : "bg-zinc-600"}`}>
                {mineHome ? `${x.home.score ?? "-"} - ${x.away.score ?? "-"}` : `${x.away.score ?? "-"} - ${x.home.score ?? "-"}`}
              </span>
              <span className="min-w-0 truncate text-zinc-400">{opp.name}</span>
            </div>
          );
        })}
        {list.length === 0 && !loading ? <p className="text-xs text-zinc-500">—</p> : null}
      </div>
    </div>
  );

  // Real player photos: ESPN publishes headshots for only ~1-2 players
  // per squad, so batch-fetch Wikipedia page thumbnails for everyone in
  // the lineups/injuries (one API call, CORS via origin=*).
  const picNames = [...lineups, ...predicted].flatMap((t) => [...t.players.map((p) => p.name), t.coach].filter(Boolean)).concat(injuries.map((i) => i.player), rosterAbsences.map((i) => i.player), playerStats.map((x) => x.name), commentary.map((c) => c.player ?? "").filter(Boolean), referee, leaders.goals.slice(0, 10).map((x) => x.name));
  const picKey = [...new Set(picNames)].sort().join("|");
  useEffect(() => {
    const names = picKey ? picKey.split("|").filter((n) => n && !wikiPics[normTeam(n)]) : [];
    if (names.length === 0) return;
    let alive = true;
    void fetchWikiPics(names).then((found) => {
      if (alive && Object.keys(found).length) setWikiPics((prev) => ({ ...prev, ...found }));
    }).catch(() => { /* jersey circles remain */ });
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [picKey]);

  useEffect(() => {
    let alive = true;
    void Promise.all([match.home, match.away].map(async (t) => [normTeam(t.name), await fetchTeamCoach(t.name)] as const))
      .then((pairs) => { if (alive) setTeamCoaches(Object.fromEntries(pairs.filter(([, n]) => n))); });
    return () => { alive = false; };
  }, [match.home.name, match.away.name]);
  const confirmedFor = (team: string) =>
    lineups.find((t) => normTeam(t.team) === normTeam(team) && t.players.some((pl) => pl.starter));
  const displayLineups: TeamLineup[] = [match.home, match.away]
    .map((team) => {
      const lu = confirmedFor(team.name) ?? predicted.find((t) => normTeam(t.team) === normTeam(team.name)) ?? null;
      return lu ? { ...lu, coach: lu.coach || teamCoaches[normTeam(team.name)] || bundledCoach(team.name) } : null;
    })
    .filter(Boolean) as TeamLineup[];
  const allConfirmed = displayLineups.length === 2 && displayLineups.every((t) => !t.predicted);
  const anyPredicted = displayLineups.some((t) => t.predicted);
  const allAbsences: Injury[] = [...injuries, ...rosterAbsences].filter(
    (x, i, arr) => arr.findIndex((y) => normTeam(y.team) === normTeam(x.team) && normTeam(y.player) === normTeam(x.player)) === i,
  );

  /* ---- Full match page helpers (Facts / Stats / H2H / Table) ---- */
  const statOfLabel = (label: string, group = "Top stats") => matchStats.find((x) => x.label === label && x.group === group);
  const possession = statOfLabel("Ball possession");
  const homeColor = displayLineups[0]?.color ?? "059669";
  const awayColor = displayLineups[1]?.color ?? "0284c7";
  const momentum = (() => {
    const buckets = Array.from({ length: 45 }, () => 0);
    for (const e of keyEvents) {
      if (!e.team) continue;
      const w = e.scoring || /goal/i.test(e.type) ? 5 : /shot|attempt|chance/i.test(e.type) ? 2.5 : /corner/i.test(e.type) ? 1.2 : /card/i.test(e.type) ? -1 : /substitution/i.test(e.type) ? 0.3 : 0.6;
      const idx = Math.min(44, Math.max(0, Math.floor(e.minute / 2)));
      buckets[idx] += (normTeam(e.team) === normTeam(match.home.name) ? 1 : -1) * w;
    }
    if (possession) {
      const tilt = (possession.homeNum - possession.awayNum) / 50;
      for (let i = 0; i < buckets.length; i++) buckets[i] += tilt;
    }
    return buckets.map((v, i) => (buckets[i - 1] ?? 0) * 0.35 + v + (buckets[i + 1] ?? 0) * 0.35);
  })();
  const momentumMax = Math.max(2, ...momentum.map((v) => Math.abs(v)));
  const liveDetail = liveScore?.detail || match.detail || "";
  const isHalfTime = /half ?time|^HT$/i.test(liveDetail) || /STATUS_HALFTIME/i.test(match.statusName ?? "");
  const addedFirstHalf = (() => {
    let added = 0;
    for (const c of commentary) {
      const m = c.minute.match(/45\+(\d+)/);
      if (m) added = Math.max(added, Number(m[1]));
    }
    for (const e of keyEvents) if (e.minute > 45 && e.minute < 60) added = Math.max(added, e.minute - 45);
    return added;
  })();
  // Second half approx 15 minutes after the first half ended
  // (kickoff + 45 + added time + 15), labelled approximate.
  const secondHalfAt = kickoffMs + (45 + Math.max(addedFirstHalf, 1) + 15) * 60000;
  const htCountdown = Math.max(0, secondHalfAt - now);
  const htCountdownText = `${String(Math.floor(htCountdown / 60000)).padStart(2, "0")}:${String(Math.floor((htCountdown % 60000) / 1000)).padStart(2, "0")}`;

  /* Facts timeline like the reference: home events left, away right,
     newest first, minute + icon + player + reason/score/assist. */
  type TimelineEvent = { minute: number; clock: string; kind: "goal" | "ownGoal" | "yellow" | "red" | "sub" | "missedPenalty" | "ht" | "ft"; player: string; team: string; detail: string; score?: string };
  const timeline: TimelineEvent[] = (() => {
    const reason = (text: string) => /handball|handling/i.test(text) ? "Handball" : /dissent|arguing|protest/i.test(text) ? "Dissent" : /time wasting|delay/i.test(text) ? "Time wasting" : /simulation|diving/i.test(text) ? "Simulation" : /violent/i.test(text) ? "Violent conduct" : /serious foul/i.test(text) ? "Serious foul play" : /denying|denial|last man/i.test(text) ? "Denying a goalscoring chance" : /tactical|professional foul/i.test(text) ? "Tactical foul" : /reckless/i.test(text) ? "Reckless challenge" : /unsporting/i.test(text) ? "Unsporting behaviour" : /foul/i.test(text) ? "Foul" : "";
    const assistOf = (e: KeyEvent) => e.assist && !e.ownGoal ? e.assist : (e.text?.match(/assist(?:ed)? by ([A-Z][^.,)]+)/i)?.[1] ?? "");
    let hs = 0; let as = 0;
    const fromKey: TimelineEvent[] = [...keyEvents].sort((a, b) => a.minute - b.minute).flatMap((e): TimelineEvent[] => {
      const t = `${e.type} ${e.text ?? ""}`;
      const home = normTeam(e.team) === normTeam(match.home.name);
      if (e.scoring || /goal/i.test(e.type)) {
        if (home) hs += 1; else as += 1;
        const assist = assistOf(e);
        return [{ minute: e.minute, clock: e.clock || `${e.minute}'`, kind: e.ownGoal ? "ownGoal" : "goal", player: e.player || "Goal", team: e.team, score: `${hs} - ${as}`, detail: e.ownGoal ? "Own goal" : /penalty/i.test(t) ? "Penalty" : assist ? `Assist by ${assist}` : "" }];
      }
      if (/yellow card/i.test(t)) return [{ minute: e.minute, clock: e.clock || `${e.minute}'`, kind: "yellow", player: e.player || "Player", team: e.team, detail: reason(t) }];
      if (/red card|sent off/i.test(t)) return [{ minute: e.minute, clock: e.clock || `${e.minute}'`, kind: "red", player: e.player || "Player", team: e.team, detail: reason(t) || "Sent off" }];
      if (/penalty.*(miss|saved|wide|post|bar)|missed penalty/i.test(t)) return [{ minute: e.minute, clock: e.clock || `${e.minute}'`, kind: "missedPenalty", player: e.player || "Player", team: e.team, detail: "Missed penalty" }];
      if (/substitution/i.test(e.type)) return [{ minute: e.minute, clock: e.clock || `${e.minute}'`, kind: "sub", player: e.player || "Substitution", team: e.team, detail: e.assist ? `for ${e.assist}` : "Substitution" }];
      return [];
    });
    if (fromKey.length > 0) {
      const state = liveScore?.state ?? match.state;
      const period = liveScore?.period ?? match.period ?? 0;
      if (state === "post" || period >= 2 || isHalfTime) {
        let hh = 0; let ha = 0;
        for (const e of fromKey) if ((e.kind === "goal" || e.kind === "ownGoal") && e.minute <= 45 + addedFirstHalf) { if (normTeam(e.team) === normTeam(match.home.name)) hh += 1; else ha += 1; }
        fromKey.push({ minute: 45 + addedFirstHalf, clock: addedFirstHalf ? `45+${addedFirstHalf}'` : "45'", kind: "ht", player: "Half-time", team: "", detail: addedFirstHalf ? `+${addedFirstHalf} added` : "", score: `${hh} - ${ha}` });
      }
      if (state === "post") {
        let added2 = 0;
        for (const c of commentary) { const mm = c.minute.match(/90\+(\d+)/); if (mm) added2 = Math.max(added2, Number(mm[1])); }
        fromKey.push({ minute: 90 + added2, clock: added2 ? `90+${added2}'` : "90'", kind: "ft", player: "Full-time", team: "", detail: added2 ? `+${added2} added` : "", score: `${liveScore?.home ?? match.home.score ?? hs} - ${liveScore?.away ?? match.away.score ?? as}` });
      }
      return fromKey.sort((a, b) => b.minute - a.minute);
    }
    // Fallback from scoreboard details before the summary lands.
    let fh = 0; let fa = 0;
    const mins = (m: string) => { const p = m.match(/(\d+)(?:\+(\d+))?/); return p ? Number(p[1]) + Number(p[2] ?? 0) : 0; };
    const all: TimelineEvent[] = [
      ...match.goals.map((g): TimelineEvent => ({ minute: mins(g.minute), clock: g.minute, kind: g.ownGoal ? "ownGoal" : "goal", player: g.player, team: g.team, detail: g.ownGoal ? "Own goal" : g.penalty ? "Penalty" : g.assist ? `Assist by ${g.assist}` : "" })),
      ...(match.yellowCards ?? []).map((g): TimelineEvent => ({ minute: mins(g.minute), clock: g.minute, kind: "yellow", player: g.player, team: g.team, detail: "" })),
      ...match.redCards.map((g): TimelineEvent => ({ minute: mins(g.minute), clock: g.minute, kind: "red", player: g.player, team: g.team, detail: "Sent off" })),
    ].sort((a, b) => a.minute - b.minute);
    for (const e of all) if (e.kind === "goal" || e.kind === "ownGoal") { if (normTeam(e.team) === normTeam(match.home.name)) fh += 1; else fa += 1; e.score = `${fh} - ${fa}`; }
    return all.reverse();
  })();
  const headerScorers = (team: string) => timeline.filter((e) => (e.kind === "goal" || e.kind === "ownGoal") && normTeam(e.team) === normTeam(team)).reverse();
  const roundLabel = (() => {
    const raw = String(match.round ?? "");
    const m = raw.match(/(round|week|matchday)\s*\d+/i);
    if (m) return m[0].replace(/^\w/, (c) => c.toUpperCase());
    return raw && raw.length <= 28 && !/english premier league|^\d{4}/i.test(raw) ? raw : "";
  })();
  const tvList = [...new Set(`${match.broadcast ?? ""},${tvChannels}`.split(",").map((x) => x.trim()).filter((x) => /supersport|dstv|canal\+|gotv|startimes|africa|nigeria/i.test(x)))];
  const xgStat = statOfLabel("Expected goals (xG)");
  const xgEstimate = (() => {
    if (xgStat) return { home: xgStat.homeNum, away: xgStat.awayNum, real: true };
    const shots = statOfLabel("Total shots"); const on = statOfLabel("Shots on target");
    if (!shots || !on) return null;
    const est = (s: number, o: number) => Math.round((o * 0.3 + Math.max(0, s - o) * 0.055) * 100) / 100;
    return { home: est(shots.homeNum, on.homeNum), away: est(shots.awayNum, on.awayNum), real: false };
  })();
  const touchesStat = statOfLabel("Touches in opposition box");
  const touchesApprox = touchesStat ? null : {
    home: keyEvents.filter((e) => normTeam(e.team) === normTeam(match.home.name) && (e.x ?? 0) > 83).length,
    away: keyEvents.filter((e) => normTeam(e.team) === normTeam(match.away.name) && (e.x ?? 100) < 17).length,
  };
  const factsRow = (label: string, home: string, away: string, homeNum: number, awayNum: number, light = false) => (
    <div className="flex items-center gap-2 py-1.5 text-sm">
      <span className={`min-w-11 rounded-full px-2 py-0.5 text-center font-black tabular-nums ${homeNum > awayNum ? "text-white" : light ? "text-zinc-900" : "text-zinc-200"}`} style={homeNum > awayNum ? { backgroundColor: `#${homeColor}`, color: teamTextOn(homeColor) } : undefined}>{home}</span>
      <span className={`flex-1 text-center ${light ? "text-zinc-900" : "text-zinc-300"}`}>{label}</span>
      <span className={`min-w-11 rounded-full px-2 py-0.5 text-center font-black tabular-nums ${awayNum > homeNum ? "text-white" : light ? "text-zinc-900" : "text-zinc-200"}`} style={awayNum > homeNum ? { backgroundColor: `#${awayColor}`, color: teamTextOn(awayColor) } : undefined}>{away}</span>
    </div>
  );
  const zoneShare = (() => {
    const withX = keyEvents.filter((e) => e.x !== undefined && e.team);
    const share = (team: string, attacking: boolean) => {
      const mine = withX.filter((e) => normTeam(e.team) === normTeam(team));
      if (mine.length < 3) return null;
      const inThird = mine.filter((e) => attacking ? (normTeam(team) === normTeam(match.home.name) ? (e.x ?? 0) > 66 : (e.x ?? 100) < 34) : (normTeam(team) === normTeam(match.home.name) ? (e.x ?? 100) < 34 : (e.x ?? 0) > 66)).length;
      return Math.round((inThird / mine.length) * 100);
    };
    return {
      homeAtt: share(match.home.name, true), homeDef: share(match.home.name, false),
      awayAtt: share(match.away.name, true), awayDef: share(match.away.name, false),
      count: withX.length,
    };
  })();
  const topRatedOf = (team: string) => playerStats.filter((x) => normTeam(x.team) === normTeam(team) && x.rating !== null).slice(0, 3);
  const ratedOf = (team: string) => playerStats.filter((x) => normTeam(x.team) === normTeam(team) && x.rating !== null);
  const playerOfMatch = playerStats.find((x) => x.rating !== null) ?? null;
  const matchState = liveScore?.state ?? match.state;
  const biggestOf = (team: string, win: boolean) => {
    let best: { text: string; diff: number } | null = null;
    for (const x of seasonMatches) {
      if (x.state !== "post" || x.date >= match.date) continue;
      const isHome = normTeam(x.home.name) === normTeam(team);
      if (!isHome && normTeam(x.away.name) !== normTeam(team)) continue;
      const gf = Number(isHome ? x.home.score : x.away.score);
      const ga = Number(isHome ? x.away.score : x.home.score);
      if (!Number.isFinite(gf) || !Number.isFinite(ga)) continue;
      const diff = win ? gf - ga : ga - gf;
      if (diff > 0 && (!best || diff > best.diff)) best = { text: `${x.home.name} ${x.home.score}-${x.away.score} ${x.away.name}`, diff };
    }
    return best?.text ?? "—";
  };
  const perMatch = (row: Row | undefined, key: "gf" | "ga") => {
    if (!row) return "—";
    const p = Number(row.p); const v = Number(row[key]);
    return p > 0 && Number.isFinite(v) ? (v / p).toFixed(2) : "—";
  };
  const rowsWithForm: Row[] = rows.map((r) => r.form ? r : { ...r, form: formStr(lastFive(seasonMatches, r.name, match.date), r.name) });
  const liveRowsWithForm: Row[] = liveTableRows(rowsWithForm, liveSource, match.league, finishedCounts);
  const splitRows: Row[] = tableSplit === "overall" ? liveRowsWithForm : tableSplit === "xg" ? [...liveRowsWithForm]
    .sort((a, b) => ((Number(b.xg) || 0) - (Number(b.xga) || 0)) - ((Number(a.xg) || 0) - (Number(a.xga) || 0)) || (Number(b.xg) || 0) - (Number(a.xg) || 0))
    .map((r, i) => ({ ...r, pos: i + 1 }))
    : withLiveDots(splitTableRows(rowsWithForm, seasonMatches, tableSplit), liveRowsWithForm);
  const shortRows: Row[] = (() => {
    const idxs = splitRows.map((r, i) => [match.home.name, match.away.name].some((t) => normTeam(t) === normTeam(r.name)) ? i : -1).filter((i) => i >= 0);
    if (idxs.length === 0) return splitRows.slice(0, 10);
    const keep = new Set<number>();
    for (const i of idxs) for (let j = Math.max(0, i - 3); j <= Math.min(splitRows.length - 1, i + 3); j++) keep.add(j);
    return splitRows.filter((_, i) => keep.has(i));
  })();
  const h2hFiltered = h2h.filter((g) =>
    (!h2hHomeOnly || normTeam(g.home) === normTeam(match.home.name)) &&
    (!h2hLeagueOnly || normTeam(g.league) === normTeam(league.name)));
  const shownMatchStats = statsHalf === "first" && periodStats.first.length ? periodStats.first : statsHalf === "second" && periodStats.second.length ? periodStats.second : matchStats;
  const shownPossession = shownMatchStats.find((x) => x.label === "Ball possession" && x.group === "Top stats");
  const PLAYER_STAT_CATS: Record<string, [string, (x: PlayerStat) => number | null, (x: PlayerStat) => string][]> = {
    Top: [
      ["FOOTGOAL rating", (x) => x.rating, (x) => x.rating?.toFixed(1) ?? ""],
      ["Goals", (x) => x.goals, (x) => String(x.goals)],
      ["Assists", (x) => x.assists, (x) => String(x.assists)],
      ["Minutes", (x) => x.minutes, (x) => `${x.minutes}'`],
    ],
    Attack: [
      ["Goals", (x) => x.goals, (x) => String(x.goals)],
      ["Assists", (x) => x.assists, (x) => String(x.assists)],
      ["Shots", (x) => x.shots, (x) => String(x.shots)],
      ["Shots on target", (x) => x.onTarget, (x) => String(x.onTarget)],
      ["Offsides", (x) => x.offsides, (x) => String(x.offsides)],
    ],
    Passes: [
      ["Passes", (x) => x.passes, (x) => String(x.passes)],
      ["Accurate passes", (x) => x.accuratePasses, (x) => String(x.accuratePasses)],
      ["Pass accuracy", (x) => x.passes > 0 ? Math.round(x.accuratePasses / x.passes * 100) : null, (x) => x.passes > 0 ? `${Math.round(x.accuratePasses / x.passes * 100)}%` : ""],
    ],
    Defence: [
      ["Tackles won", (x) => x.tackles, (x) => String(x.tackles)],
      ["Interceptions", (x) => x.interceptions, (x) => String(x.interceptions)],
      ["Clearances", (x) => x.clearances, (x) => String(x.clearances)],
    ],
    Duels: [
      ["Duels won", (x) => x.duelsWon, (x) => String(x.duelsWon)],
      ["Fouls suffered", (x) => x.fouled, (x) => String(x.fouled)],
      ["Fouls committed", (x) => x.fouls, (x) => String(x.fouls)],
    ],
    Discipline: [
      ["Yellow cards", (x) => x.yellow, (x) => String(x.yellow)],
      ["Red cards", (x) => x.red, (x) => String(x.red)],
      ["Fouls committed", (x) => x.fouls, (x) => String(x.fouls)],
    ],
    Goalkeeper: [
      ["Saves", (x) => x.saves, (x) => String(x.saves)],
      ["Goals conceded", (x) => x.conceded, (x) => String(x.conceded)],
      ["FOOTGOAL rating", (x) => /^G/.test(x.pos) ? x.rating : null, (x) => x.rating?.toFixed(1) ?? ""],
    ],
  };
  const statBar = (st: MatchStat) => {
    const total = st.homeNum + st.awayNum;
    const homePct = total > 0 ? (st.homeNum / total) * 100 : 50;
    const homeWin = st.homeNum > st.awayNum;
    const awayWin = st.awayNum > st.homeNum;
    return (
      <div key={`${st.group}-${st.label}`} className="py-1">
        <div className="grid grid-cols-[64px_1fr_64px] items-center gap-2 text-sm">
          <span><span className={`rounded-full px-2 py-0.5 font-extrabold tabular-nums ${homeWin ? "text-white" : "text-zinc-700"}`} style={homeWin ? { backgroundColor: `#${homeColor}`, color: teamTextOn(homeColor) } : undefined}>{st.home}</span></span>
          <span className="text-center text-xs font-bold text-zinc-500">{st.label}</span>
          <span className="text-right"><span className={`rounded-full px-2 py-0.5 font-extrabold tabular-nums ${awayWin ? "text-white" : "text-zinc-700"}`} style={awayWin ? { backgroundColor: `#${awayColor}`, color: teamTextOn(awayColor) } : undefined}>{st.away}</span></span>
        </div>
        <div className="mt-1 flex h-1.5 overflow-hidden rounded-full" style={{ backgroundColor: `#${awayColor}` }}>
          <span className="h-full" style={{ width: `${homePct}%`, backgroundColor: `#${homeColor}` }} />
        </div>
      </div>
    );
  };
  const playerPic = (name: string, team: string, size: number) => {
    const lu = displayLineups.find((t) => normTeam(t.team) === normTeam(team));
    return <FaceImg key={`${name}-${wikiPics[normTeam(name)] ?? ""}`} srcs={[wikiPics[normTeam(name)]]} name={name} jersey="" size={size} ring={lu?.color ?? "10b981"} />;
  };

  const seasonStatOf = (p: LineupPlayer) => {
    const g = leaders.goals.find((x) => (p.id && x.id === p.id) || normTeam(x.name) === normTeam(p.name));
    const a = leaders.assists.find((x) => (p.id && x.id === p.id) || normTeam(x.name) === normTeam(p.name));
    const live = playerStats.find((x) => (p.id && x.id === p.id) || normTeam(x.name) === normTeam(p.name));
    const goals = g ? Number(g.goals) + (live?.goals ?? 0) : p.goals;
    const assists = a ? Number(a.goals) + (live?.assists ?? 0) : p.assists;
    if (goals === undefined && assists === undefined) return "";
    return `${goals ?? 0}G · ${assists ?? 0}A`;
  };
  const hashOf = (name: string) => [...name].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 997, 7);
  const bioOf = (p: LineupPlayer) => (p.id ? squadBio[`id:${p.id}`] : undefined) ?? squadBio[`name:${normTeam(p.name)}`];
  const playerSub = (p: LineupPlayer) => {
    const bio = bioOf(p);
    if (lineupInfo === "age") return (p.age ?? bio?.age) ? `${p.age ?? bio?.age} yrs` : "—";
    if (lineupInfo === "value") return "—";
    if (lineupInfo === "country") return p.country ?? bio?.country ?? "—";
    return seasonStatOf(p);
  };
  const playerFace = (lu: TeamLineup, p: LineupPlayer, size: number) => (
    <FaceImg
      key={`${p.name}-${p.headshot ?? ""}-${wikiPics[normTeam(p.name)] ?? ""}`}
      srcs={[
        p.headshot,
        bioOf(p)?.headshot,
        p.headshot && p.headshot.startsWith("http") ? `https://a.espncdn.com/combiner/i?img=${encodeURIComponent(p.headshot.replace(/^https:\/\/a\.espncdn\.com/, ""))}&w=96&h=96&scale=crop` : undefined,
        wikiPics[normTeam(p.name)],
      ]}
      name={p.name}
      jersey={p.jersey}
      size={size}
      ring={lu.color ?? "10b981"}
    />
  );
  const statOf = (p: LineupPlayer) => playerStats.find((x) => (p.id && x.id === p.id) || normTeam(x.name) === normTeam(p.name));
  const eventIcons = (p: LineupPlayer) => {
    const st = statOf(p);
    if (!st) return "";
    return [st.goals ? `⚽${st.goals > 1 ? st.goals : ""}` : "", st.assists ? "🅰️" : "", st.ownGoals ? "🔴⚽" : "", p.subbedIn || st.subbedIn ? "🔼" : "", p.subbedOut || st.subbedOut ? "🔽" : ""].filter(Boolean).join("");
  };
  const isPotm = (st?: PlayerStat) => Boolean(st && playerOfMatch && ((st.id && playerOfMatch.id && st.id === playerOfMatch.id) || (normTeam(st.name) === normTeam(playerOfMatch.name) && normTeam(st.team) === normTeam(playerOfMatch.team))));
  /* Live rating badge on every lineup player (no separate Ratings
     tab): playerStats refreshes with the 1s live summary poll, so
     badges move as the match goes on. Colour scale: 8+ deep green,
     7+ green, 6.5+ lime, 6+ amber, 5.5+ orange, below red;
     player of the match sky with a star. */
  const ratingBadge = (p: LineupPlayer) => {
    const st = statOf(p);
    if (!st || st.rating === null) return null;
    const potm = isPotm(st);
    const tone = potm ? "bg-sky-500" : st.rating >= 8 ? "bg-emerald-700" : st.rating >= 7 ? "bg-emerald-500" : st.rating >= 6.5 ? "bg-lime-600" : st.rating >= 6 ? "bg-amber-500" : st.rating >= 5.5 ? "bg-orange-600" : "bg-red-600";
    return <span className={`absolute -top-1.5 -right-2.5 z-20 rounded-full px-1.5 py-px text-[10px] font-black whitespace-nowrap text-white tabular-nums shadow ring-1 ring-white/70 transition-colors duration-500 ${tone}`}>{st.rating.toFixed(1)}{potm ? " ★" : ""}</span>;
  };
  /* Yellow/red card icon on the player's photo (top-left, like the
     user's reference; rating stays top-right, sub arrows bottom-left).
     Shows live and after full time, for starters on the pitch and
     substitutes in the bench list — including a sub who came on and
     was booked/sent off. Counts come from roster stats topped up by
     card key events and the scoreboard card lists, so the icon drops
     with the 1s live poll and stays at FT. A second yellow shows
     yellow + red together even if the feed's red count lags. */
  const cardInfoOf = (lu: TeamLineup, p: LineupPlayer) => {
    const st = statOf(p);
    const samePlayer = (name?: string) => Boolean(name) && normTeam(name ?? "") === normTeam(p.name);
    const sameTeam = (team?: string) => !team || normTeam(team) === normTeam(lu.team);
    const yellowEvents = keyEvents.filter((e) => /yellow card/i.test(e.type) && samePlayer(e.player) && sameTeam(e.team));
    const redEvents = keyEvents.filter((e) => /red card|sent off/i.test(e.type) && samePlayer(e.player) && sameTeam(e.team));
    const yellow = Math.max(st?.yellow ?? 0, yellowEvents.length, (match.yellowCards ?? []).filter((g) => samePlayer(g.player) && sameTeam(g.team)).length);
    const red = Math.max(st?.red ?? 0, redEvents.length, match.redCards.filter((g) => samePlayer(g.player) && sameTeam(g.team)).length, yellow >= 2 ? 1 : 0);
    const clocks = [...yellowEvents, ...redEvents].map((e) => e.clock || `${e.minute}'`).filter(Boolean);
    return { yellow, red, clocks };
  };
  const cardBadge = (lu: TeamLineup, p: LineupPlayer) => {
    const { yellow, red, clocks } = cardInfoOf(lu, p);
    if (!yellow && !red) return null;
    const label = `${yellow >= 2 ? "Second yellow card, sent off" : yellow ? "Yellow card" : ""}${yellow && red && yellow < 2 ? " and red card" : !yellow && red ? "Red card" : ""}${clocks.length ? ` ${clocks.join(", ")}` : ""}`;
    return (
      <span title={label} aria-label={label} className="absolute -top-1 -left-2 z-20 flex items-start">
        {yellow ? <span className="block h-[15px] w-[11px] rounded-[2px] bg-amber-400 shadow ring-1 ring-white/90" /> : null}
        {red ? <span className={`block h-[15px] w-[11px] rounded-[2px] bg-red-600 shadow ring-1 ring-white/90 ${yellow ? "-ml-[5px] mt-[3px]" : ""}`} /> : null}
      </span>
    );
  };
  const cardTextOf = (lu: TeamLineup, p: LineupPlayer) => {
    const { yellow, red, clocks } = cardInfoOf(lu, p);
    if (!yellow && !red) return null;
    const when = clocks.length ? ` ${clocks.join(", ")}` : "";
    return yellow >= 2 ? `🟨🟥 Second yellow${when}` : yellow && red ? `🟨🟥 Yellow + red card${when}` : yellow ? `🟨 Yellow card${when}` : `🟥 Red card${when}`;
  };
  /* Substitution arrows, live in every match/league: a player
     subbed OUT gets a small RED down arrow on his photo, a player
     subbed IN a small GREEN up arrow, with the minute when the feed
     has it. Flags come from the roster (subbedIn/subbedOut) topped
     up by substitution key events (participants[0] on, [1] off), so
     arrows appear as soon as the 1s live poll sees the sub. */
  const subInfoOf = (p: LineupPlayer) => {
    const st = statOf(p);
    let subIn = Boolean(p.subbedIn || st?.subbedIn);
    let subOut = Boolean(p.subbedOut || st?.subbedOut);
    let inClock = ""; let outClock = "";
    for (const e of keyEvents) {
      if (!/substitution/i.test(e.type)) continue;
      if (e.player && normTeam(e.player) === normTeam(p.name)) { subIn = true; inClock = e.clock || `${e.minute}'`; }
      if (e.assist && normTeam(e.assist) === normTeam(p.name)) { subOut = true; outClock = e.clock || `${e.minute}'`; }
    }
    return { subIn, subOut, inClock, outClock };
  };
  const subArrows = (p: LineupPlayer) => {
    const { subIn, subOut, inClock, outClock } = subInfoOf(p);
    if (!subIn && !subOut) return null;
    return (
      <span className="absolute -bottom-1.5 -left-2.5 z-20 flex flex-col items-start gap-0.5">
        {subIn ? <span title={`Subbed in${inClock ? ` ${inClock}` : ""}`} aria-label={`Subbed in${inClock ? ` ${inClock}` : ""}`} className="flex items-center gap-0.5 rounded-full bg-emerald-600 px-1 py-px text-[10px] leading-none font-black whitespace-nowrap text-white shadow ring-1 ring-white/80">↑{inClock ? <span className="tabular-nums">{inClock}</span> : null}</span> : null}
        {subOut ? <span title={`Subbed out${outClock ? ` ${outClock}` : ""}`} aria-label={`Subbed out${outClock ? ` ${outClock}` : ""}`} className="flex items-center gap-0.5 rounded-full bg-red-600 px-1 py-px text-[10px] leading-none font-black whitespace-nowrap text-white shadow ring-1 ring-white/80">↓{outClock ? <span className="tabular-nums">{outClock}</span> : null}</span> : null}
      </span>
    );
  };
  const pitchChip = (lu: TeamLineup, p: LineupPlayer) => (
    <button
      type="button"
      key={`${p.jersey}-${p.name}`}
      onClick={() => onPlayer?.({ id: p.id, name: p.name, team: lu.team, league: match.league })}
      className="flex w-[68px] shrink-0 flex-col items-center text-center sm:w-[76px]"
    >
      <span className="relative">{playerFace(lu, p, 44)}{cardBadge(lu, p)}{ratingBadge(p)}{subArrows(p)}</span>
      <span className="mt-1 w-full truncate text-[11px] leading-tight font-bold text-white [text-shadow:0_1px_2px_rgba(0,0,0,0.8)]">
        {p.captain ? "© " : ""}{p.jersey ? `${p.jersey} ` : ""}{p.name.split(" ").slice(-1)[0]}{eventIcons(p) ? ` ${eventIcons(p)}` : ""}
      </span>
      {playerSub(p) ? <span className="text-[10px] font-semibold text-emerald-100 [text-shadow:0_1px_2px_rgba(0,0,0,0.8)]">{playerSub(p)}</span> : null}
    </button>
  );
  const teamAvgRating = (lu: TeamLineup) => {
    /* Everyone who played (unused subs unrated), so pitch/lineup
       header averages match the ratings shown. */
    const rs = ratedOf(lu.team).map((x) => x.rating).filter((r): r is number => r !== null);
    return rs.length ? rs.reduce((a, b) => a + b, 0) / rs.length : null;
  };
  const ratingColor = (r: number) => (r >= 8 ? "bg-emerald-700" : r >= 7 ? "bg-emerald-500" : r >= 6.5 ? "bg-lime-600" : r >= 6 ? "bg-amber-500" : r >= 5.5 ? "bg-orange-600" : "bg-red-600");
  const teamHeader = (lu: TeamLineup) => {
    const avg = teamAvgRating(lu);
    return (
    <div className="flex flex-wrap items-center gap-2 bg-zinc-950 px-3 py-2.5 text-white">
      {avg !== null ? <span className={`rounded-full px-2 py-0.5 text-xs font-black text-white ${ratingColor(avg)}`}>{avg.toFixed(1)}</span> : null}
      {lu.logo ? <img src={lu.logo} alt="" className="h-6 w-6 object-contain" /> : null}
      <p className="font-extrabold">{lu.team}</p>
      {lu.formation ? <span className="text-sm font-semibold text-zinc-400">{lu.formation}</span> : null}
      <span className="ml-auto rounded-full bg-zinc-800 px-2.5 py-0.5 text-[11px] font-extrabold text-zinc-300">
        {lu.predicted ? "Predicted" : match.state === "in" ? "Live lineup" : "Confirmed"}
      </span>
    </div>
    );
  };
  const pitchHalf = (lu: TeamLineup, flip: boolean) => {
    const lines = formationLines(lu);
    const shown = flip ? [...lines].reverse() : lines;
    return (
      <div key={lu.team}>
        {!flip ? teamHeader(lu) : null}
        <div className="space-y-3 px-2 py-4">
          {shown.map((line, i) => (
            <div key={i} className="flex items-start justify-center gap-1 sm:gap-2">
              {line.map((pl) => pitchChip(lu, pl))}
            </div>
          ))}
        </div>
        {flip ? teamHeader(lu) : null}
      </div>
    );
  };
  const benchList = (lu: TeamLineup) => {
    const subs = lu.players.filter((pl) => !pl.starter);
    return (
      <div key={`bench-${lu.team}`} className="min-w-0">
        <p className="flex items-center justify-center gap-1.5 pb-2 text-xs font-extrabold text-zinc-500">{lu.logo ? <img src={lu.logo} alt="" className="h-4 w-4 object-contain" /> : null}{lu.team}</p>
        <div className="space-y-4">
          {subs.length > 0 ? subs.map((pl) => (
            <button type="button" key={`sub-${pl.jersey}-${pl.name}`} onClick={() => onPlayer?.({ id: pl.id, name: pl.name, team: lu.team, league: match.league })} className="flex w-full flex-col items-center text-center">
              <span className="relative">{playerFace(lu, pl, 52)}{cardBadge(lu, pl)}{ratingBadge(pl)}{subArrows(pl)}</span>
              <span className="mt-1.5 max-w-full truncate text-sm font-bold text-zinc-800">{pl.captain ? "© " : ""}{pl.jersey ? `${pl.jersey} ` : ""}{pl.name.split(" ").slice(-1)[0]}</span>
              <span className="text-xs font-bold text-zinc-500">{positionLabel(pl).abbr}{subInfoOf(pl).subIn ? <span className="text-emerald-600"> · ↑ Subbed in{subInfoOf(pl).inClock ? ` ${subInfoOf(pl).inClock}` : ""}</span> : null}{subInfoOf(pl).subOut ? <span className="text-red-600"> · ↓ Subbed out{subInfoOf(pl).outClock ? ` ${subInfoOf(pl).outClock}` : ""}</span> : null}{cardTextOf(lu, pl) ? <span className="text-amber-600"> · {cardTextOf(lu, pl)}</span> : null}</span>
              {playerSub(pl) ? <span className="text-xs text-zinc-400">{playerSub(pl)}</span> : null}
            </button>
          )) : <p className="py-2 text-center text-sm text-zinc-400">Bench not in the feed yet.</p>}
        </div>
      </div>
    );
  };



  /* Open lineup sections under the pitch, like the user's reference:
     Coach row (above, attached to pitch), Substitutes (used subs),
     Bench (unused), Injured and suspended players — two columns,
     home left / away right, in every match and league. */
  const broadPos = (p: LineupPlayer) => {
    const raw = String(bioOf(p)?.pos || statOf(p)?.pos || p.pos || "").toUpperCase();
    if (/^G/.test(raw)) return "Keeper";
    if (/^(LB|RB|CB|CD|LCB|RCB|LWB|RWB|WB|SW|D)/.test(raw)) return "Defender";
    if (/^(DM|CM|LM|RM|AM|M)/.test(raw)) return "Midfielder";
    if (/^(LW|RW|LF|RF|CF|ST|SS|F)/.test(raw)) return "Attacker";
    return "Substitute";
  };
  const lineupSectionRow = (lu: TeamLineup, p: LineupPlayer, used: boolean) => {
    const st = statOf(p);
    const info = subInfoOf(p);
    const cards = cardInfoOf(lu, p);
    return (
      <button type="button" key={`sec-${lu.team}-${p.jersey}-${p.name}`} onClick={() => onPlayer?.({ id: p.id, name: p.name, team: lu.team, league: match.league })} className="flex w-full min-w-0 items-center gap-1.5 py-1.5 text-left sm:gap-2.5">
        <span className="relative shrink-0">{playerFace(lu, p, 34)}
          {used && st?.rating !== null && st?.rating !== undefined ? <span className={`absolute top-1/2 -left-2.5 -translate-y-1/2 rounded-full px-1 py-px text-[9px] font-black text-white tabular-nums shadow ring-1 ring-white ${ratingColor(st.rating)}`}>{st.rating.toFixed(1)}</span> : null}
        </span>
        <span className="w-5 shrink-0 text-center text-xs font-semibold text-zinc-500 tabular-nums">{p.jersey}</span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[13px] leading-tight font-bold text-zinc-800 sm:text-sm">{p.name}</span>
          <span className="block truncate text-[11px] leading-tight text-zinc-500 sm:text-xs">{broadPos(p)}</span>
        </span>
        {used ? (
          <span className="flex shrink-0 items-center gap-1">
            {st?.goals ? <span title="Goal" className="text-xs">⚽{st.goals > 1 ? st.goals : ""}</span> : null}
            {cards.yellow ? <span title="Yellow card" className="block h-3.5 w-2.5 rounded-[2px] bg-amber-400 ring-1 ring-black/10" /> : null}
            {cards.red ? <span title="Red card" className="block h-3.5 w-2.5 rounded-[2px] bg-red-600 ring-1 ring-black/10" /> : null}
            <span className="text-xs font-bold text-zinc-700 tabular-nums">{info.inClock}</span>
            <span title="Subbed in" aria-label="Subbed in" className="flex h-4 w-4 items-center justify-center rounded-full bg-emerald-600 text-[10px] font-black text-white">↑</span>
          </span>
        ) : null}
      </button>
    );
  };
  const lineupSection = (title: string, lists: LineupPlayer[][], used: boolean) => {
    const rows = Math.max(lists[0]?.length ?? 0, lists[1]?.length ?? 0);
    if (rows === 0) return null;
    return (
      <section className="rounded-2xl bg-white px-3 py-3 shadow-sm sm:px-4">
        <p className="pb-1 text-center text-sm font-extrabold text-zinc-800">{title}</p>
        <div className="grid grid-cols-2 gap-x-3 sm:gap-x-8">
          {[0, 1].map((side) => (
            <div key={side} className="min-w-0 divide-y divide-zinc-50">
              {(lists[side] ?? []).map((p) => displayLineups[side] ? lineupSectionRow(displayLineups[side], p, used) : null)}
            </div>
          ))}
        </div>
      </section>
    );
  };
  const injuredSection = () => {
    const lists = [match.home.name, match.away.name].map((team) => allAbsences.filter((i) => normTeam(i.team) === normTeam(team)));
    return (
      <section className="rounded-2xl bg-white px-3 py-3 shadow-sm sm:px-4">
        <p className="pb-1 text-center text-sm font-extrabold text-zinc-800">Injured and suspended players</p>
        {lists.some((l) => l.length > 0) ? (
          <div className="grid grid-cols-2 gap-x-3 sm:gap-x-8">
            {lists.map((list, side) => (
              <div key={side} className="min-w-0 divide-y divide-zinc-50">
                {list.map((i, n) => {
                  const lu = displayLineups[side] ?? displayLineups[0];
                  const suspended = /suspend|red card|ban/i.test(`${i.status} ${i.detail}`);
                  const detail = [i.detail, i.status && !/^(out|questionable|doubtful)$/i.test(i.status) ? i.status : ""].filter(Boolean).join(" / ") || (suspended ? "Suspended" : "Injured");
                  return (
                    <button type="button" key={n} onClick={() => onPlayer?.({ id: i.id, name: i.player, team: i.team, league: match.league })} className="flex w-full min-w-0 items-center gap-2 py-1.5 text-left">
                      <span className="relative shrink-0">{lu ? playerFace(lu, { name: i.player, jersey: "", pos: "", starter: false, headshot: i.headshot }, 34) : null}<span className="absolute -right-1 -bottom-0.5 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-white text-[10px] font-black text-red-600 shadow">{suspended ? "🟥" : "+"}</span></span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[13px] leading-tight font-bold text-zinc-800 sm:text-sm">{i.player}</span>
                        <span className="block truncate text-[11px] leading-tight text-zinc-500 sm:text-xs">{detail}</span>
                      </span>
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
        ) : <p className="py-2 text-center text-xs text-zinc-400">No injured or suspended players in the feed for this match.</p>}
      </section>
    );
  };

  /* Vertical pitch like the user's reference: HOME on top
     attacking down, AWAY under attacking up, one shared pitch
     with stripes, goals top/bottom and clear spacing on phones
     (the old horizontal pitch squeezed 10 columns into ~360px and
     players overlapped). Short position label only: GK CB DMF ST. */
  const lineupChip = (lu: TeamLineup, p: LineupPlayer, ctx: { line: number; lines: number; index: number; size: number }) => {
    const role = positionLabel(p, ctx);
    const roleColor = ctx.line === 0 ? "bg-emerald-600" : ctx.line === ctx.lines - 1 ? "bg-red-600" : "bg-blue-700";
    const sub = playerSub(p);
    return (
    <button type="button" key={`lc-${lu.team}-${p.jersey}-${p.name}`} onClick={() => onPlayer?.({ id: p.id, name: p.name, team: lu.team, league: match.league })} className="flex w-[68px] -translate-x-1/2 -translate-y-1/2 flex-col items-center text-center sm:w-[88px]" style={{ position: "absolute", zIndex: 10 + ctx.line }}>
      <span className={`relative rounded-full bg-white/95 p-[2px] shadow-md ${subInfoOf(p).subOut ? "opacity-75 saturate-50" : ""}`}>{playerFace(lu, p, 42)}{cardBadge(lu, p)}{ratingBadge(p)}{subArrows(p)}</span>
      <span className="mt-1 max-w-full truncate rounded-md bg-black/65 px-1.5 py-0.5 text-[11px] leading-tight font-bold text-white sm:text-xs">{p.captain ? "© " : ""}{p.jersey ? `${p.jersey} ` : ""}{p.name.split(" ").slice(-1)[0]}</span>
      <span className={`mt-0.5 rounded-md px-1.5 py-px text-[10px] leading-tight font-black tracking-wide text-white shadow ${roleColor}`}>{role.abbr}</span>
      {sub ? <span className="mt-0.5 max-w-full truncate text-[10px] font-bold text-emerald-50 [text-shadow:0_1px_2px_rgba(0,0,0,0.9)]">{sub}</span> : null}
    </button>
    );
  };
  const lineupHalfPlayers = (lu: TeamLineup, side: 0 | 1) => {
    const lines = formationLines(lu);
    return lines.flatMap((line, li) => {
      const frac = lines.length <= 1 ? 0 : li / (lines.length - 1);
      /* Home (side 0) on top: GK near top goal -> ST just above halfway.
         Away (side 1) under: GK near bottom goal -> ST just below halfway. */
      const y = side === 0 ? 6 + frac * 37.5 : 94 - frac * 37.5;
      return line.map((pl, pi) => {
        const across = line.length === 1 ? 50 : line.length === 2 ? 34 + pi * 32 : line.length === 3 ? 20 + pi * 30 : line.length === 4 ? 13 + pi * 24.7 : 11 + (pi / (line.length - 1)) * 78;
        /* Home attacks down from the top, so its left/right are mirrored
           (home LB/LW on viewer's right); away attacks up, unmirrored. */
        const x = side === 0 ? 100 - across : across;
        return <span key={`pos-${lu.team}-${pl.jersey}-${pl.name}`} className="absolute" style={{ left: `${x}%`, top: `${y}%` }}>{lineupChip(lu, pl, { line: li, lines: lines.length, index: pi, size: line.length })}</span>;
      });
    });
  };
  const formRows = (team: string, list: Match[]) => (
    <div className="min-w-0 space-y-2.5">
      {list.slice(0, 5).map((x) => {
        const r = resultOf(x, team);
        return (
          <div key={x.id} className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 text-[13px] sm:text-sm">
            <span className="truncate text-right font-semibold text-zinc-800">{x.home.name}</span>
            <span className={`min-w-12 rounded-md px-2 py-0.5 text-center font-black tabular-nums text-white ${r === "W" ? "bg-emerald-600" : r === "L" ? "bg-red-600" : "bg-zinc-500"}`}>{x.home.score ?? "-"} - {x.away.score ?? "-"}</span>
            <span className="truncate font-semibold text-zinc-800">{x.away.name}</span>
          </div>
        );
      })}
      {list.length === 0 ? <p className="text-center text-sm text-zinc-400">—</p> : null}
    </div>
  );

  return (
    <main className="min-w-0 scroll-mt-24">
      <button type="button" onClick={onBack} className="mb-3 rounded-full bg-white px-4 py-2 text-sm font-extrabold text-emerald-800 shadow-sm hover:bg-emerald-50">
        ← Back to matches
      </button>
      <section className="overflow-hidden rounded-2xl bg-[#0a3d2a] text-white shadow-sm">
        <div className="flex items-center justify-between gap-2 px-4 pt-3 text-xs font-bold text-emerald-200">
          <span>{league.flag} {league.name}{roundLabel ? ` · ${roundLabel}` : ""}</span>
          <button
            type="button"
            onClick={() => onFollow(match)}
            className={`rounded-full px-3.5 py-1.5 text-xs font-extrabold ${followed ? "bg-amber-400 text-emerald-950" : "bg-white text-emerald-900"}`}
          >
            {followed ? "★ Following" : "☆ Follow"}
          </button>
          <ShareButton title={`${match.home.name} vs ${match.away.name} on FOOTGOAL`} text={`${match.home.name} vs ${match.away.name} live on FOOTGOAL:`} className="rounded-full bg-white/15 px-3.5 py-1.5 text-xs font-extrabold text-white" />
        </div>
        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 px-4 py-5">
          <div className="flex min-w-0 flex-col items-center gap-2 text-center">
            <TeamLogo team={match.home} size={56} />
            <span className="flex w-full min-w-0 items-center justify-center gap-1.5">
              <button type="button" onClick={() => onTeam?.({ id: match.home.id, name: match.home.name, logo: match.home.logo, league: match.league })} className="min-w-0 truncate font-extrabold hover:underline">{match.home.name}</button>
            </span>
          </div>
          <div className="text-center">
            {(liveScore?.state ?? match.state) === "pre" ? (
              <>
                <p className="text-3xl font-black tabular-nums">{fmtTime(match.date)}</p>
                <p className="mt-1 text-sm font-bold text-amber-300 tabular-nums">{countdownText(toKickoff)}</p>
                <p className="text-[11px] text-emerald-200">to kickoff (Nigeria time)</p>
              </>
            ) : (
              <>
                <p className="flex items-center justify-center gap-2 text-4xl font-black tabular-nums">
                  <span>{liveScore?.home ?? match.home.score ?? 0} - {liveScore?.away ?? match.away.score ?? 0}</span>
                </p>
                <p className={`mt-1 flex justify-center text-sm font-extrabold ${(liveScore?.state ?? match.state) === "in" ? "text-red-300" : "text-emerald-200"}`}>
                  {(liveScore?.state ?? match.state) === "in" ? (
                    <span className="inline-flex items-start gap-1.5">
                      <span>● LIVE</span>
                      <LiveClock stacked addedClassName="rounded-full bg-amber-400/20 px-1.5 py-0.5 text-[11px] font-black text-amber-300 ring-1 ring-amber-300/40" seconds={liveScore?.clockSeconds ?? match.clockSeconds} fallback={liveScore?.clock || match.clock} detail={liveScore?.detail || match.detail} period={liveScore?.period ?? match.period} receivedAt={liveScore?.clockReceivedAt ?? match.clockReceivedAt} statusName={liveScore?.statusName ?? match.statusName} />
                    </span>
                  ) : "Full time"}
                </p>
              </>
            )}
          </div>
          <div className="flex min-w-0 flex-col items-center gap-2 text-center">
            <TeamLogo team={match.away} size={56} />
            <span className="flex w-full min-w-0 items-center justify-center gap-1.5">
              <button type="button" onClick={() => onTeam?.({ id: match.away.id, name: match.away.name, logo: match.away.logo, league: match.league })} className="min-w-0 truncate font-extrabold hover:underline">{match.away.name}</button>
            </span>
          </div>
        </div>
        {(headerScorers(match.home.name).length > 0 || headerScorers(match.away.name).length > 0) ? (
          <div className="grid grid-cols-[1fr_auto_1fr] gap-2 px-4 pb-1 text-xs text-emerald-100">
            <div className="space-y-0.5 text-right">
              {headerScorers(match.home.name).map((e, i) => <p key={i} className="truncate">{e.player.split(" ").slice(-1)[0]} {e.clock}{e.kind === "ownGoal" ? " (OG)" : ""} ⚽</p>)}
            </div>
            <span className="w-6" />
            <div className="space-y-0.5">
              {headerScorers(match.away.name).map((e, i) => <p key={i} className="truncate">⚽ {e.player.split(" ").slice(-1)[0]} {e.clock}{e.kind === "ownGoal" ? " (OG)" : ""}</p>)}
            </div>
          </div>
        ) : null}
        {(liveScore?.state ?? match.state) === "pre" ? (
          <p className="px-4 pb-4 text-center text-xs text-emerald-100">
            📅 {fmtDay(new Date(match.date))} · {fmtTime(match.date)} WAT
            {match.venue ? ` · 🏟️ ${match.venue}${venueCity ? `, ${venueCity}` : ""}` : ""}
            {tvList.length ? ` · 📺 ${tvList.join(", ")}` : ""}
            {referee ? ` · Referee: ${referee}` : ""}
          </p>
        ) : null}
        <div className={`flex gap-1 overflow-x-auto px-3 pt-2 ${(liveScore?.state ?? match.state) === "post" ? "bg-white" : "bg-black/25"}`}>
          {([
            ["facts", "Facts"],
            ["commentary", "Commentary"],
            ["lineup", "Lineup"],
            ["table", "Table"],
            ["stats", "Stats"],
            ["h2h", "Head-to-Head"],
          ] as [MatchTab, string][]).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={`shrink-0 border-b-[3px] px-3 pb-2.5 text-sm font-extrabold whitespace-nowrap ${
                (liveScore?.state ?? match.state) === "post" ? (tab === key ? "border-zinc-900 text-zinc-900" : "border-transparent text-zinc-500 hover:text-zinc-900") : tab === key ? "border-amber-400 text-white" : "border-transparent text-emerald-100/70 hover:text-white"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </section>

      <div className="mt-4 space-y-4 pb-4">
        {tab === "facts" ? (
          <>
            {isHalfTime ? (
              <section className="rounded-2xl bg-zinc-900 px-4 py-6 text-center shadow-sm">
                <p className="text-lg font-bold text-white tabular-nums">{htCountdown > 0 ? `${htCountdownText} until second half` : "Second half starting…"}</p>
                <div className="mx-auto mt-5 flex max-w-md items-center gap-3">
                  <span className="h-px flex-1 bg-zinc-700" />
                  <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full border-[3px] border-white text-base font-black text-white">HT</span>
                  <span className="text-xl font-black text-white tabular-nums">{liveScore?.home ?? match.home.score ?? 0} - {liveScore?.away ?? match.away.score ?? 0}</span>
                  <span className="h-px flex-1 bg-zinc-700" />
                </div>
                <p className="mt-5 text-sm font-semibold text-zinc-300">+{Math.max(addedFirstHalf, 1)} minute{Math.max(addedFirstHalf, 1) === 1 ? "" : "s"} added</p>
              </section>
            ) : null}

            {matchState === "post" ? (
              <>
                <a href="https://reffpa.com/L?tag=d_6558980m_97c_&site=6558980&ad=97" target="_blank" rel="sponsored noopener noreferrer" aria-label="1XBET odds. 18 plus, play responsibly" className="flex items-center gap-3 rounded-2xl bg-white px-4 py-3 shadow-sm">
                  <img src={ONE_XBET_LOGO} alt="1XBET" className="h-6 w-auto shrink-0 rounded object-contain" />
                  <span className="grid flex-1 grid-cols-3 gap-2 sm:gap-6">
                    {([["1", matchOdds?.home], ["X", matchOdds?.draw], ["2", matchOdds?.away]] as [string, string | undefined][]).map(([k, v]) => (
                      <span key={k} className="rounded-md bg-emerald-50 px-2 py-1.5 text-center text-sm font-bold text-zinc-700 tabular-nums">{k}{v ? <span className="ml-2 font-black text-emerald-700">{v}</span> : null}</span>
                    ))}
                  </span>
                  <span className="hidden shrink-0 text-[10px] font-bold text-zinc-400 sm:block">AD · 18+</span>
                </a>
                {matchStats.length > 0 ? (
                  <section className="overflow-hidden rounded-2xl bg-white shadow-sm">
                    <div className="grid md:grid-cols-2">
                      <div className="px-4 py-4 md:border-r md:border-zinc-100">
                        <p className="text-center font-extrabold text-zinc-900">Momentum</p>
                        <div className="relative mt-6">
                          <div className="flex h-24 items-stretch gap-px">
                            {momentum.map((v, i) => (
                              <div key={i} className="flex flex-1 flex-col" title={`${i * 2}-${i * 2 + 2}'`}>
                                <div className="flex flex-1 items-end">{v > 0 ? <span className="w-full rounded-t-sm" style={{ height: `${Math.max(4, (v / momentumMax) * 100)}%`, backgroundColor: `#${homeColor}` }} /> : null}</div>
                                <div className="h-px bg-zinc-200" />
                                <div className="flex flex-1 items-start">{v < 0 ? <span className="w-full rounded-b-sm" style={{ height: `${Math.max(4, (-v / momentumMax) * 100)}%`, backgroundColor: `#${awayColor}` }} /> : null}</div>
                              </div>
                            ))}
                          </div>
                          <div className="pointer-events-none absolute top-0 bottom-5 border-l border-dashed border-zinc-300" style={{ left: "50%" }} />
                          {timeline.filter((e) => e.kind === "goal" || e.kind === "ownGoal").map((e, i) => (
                            <span key={i} className="absolute -bottom-1 z-10 -translate-x-1/2 text-xs" style={{ left: `${Math.min(98, Math.max(2, (e.minute / 90) * 100))}%` }} title={`${e.player} ${e.clock}`}>⚽</span>
                          ))}
                        </div>
                        <div className="mt-1 flex justify-between text-xs font-bold text-zinc-500"><span>0'</span><span>HT</span><span>FT</span></div>
                      </div>
                      <div className="border-t border-zinc-100 px-4 py-4 md:border-t-0">
                        <p className="text-center font-extrabold text-zinc-900">Top stats</p>
                        {possession ? (
                          <div className="mt-4">
                            <p className="text-center text-sm text-zinc-900">Ball possession</p>
                            <div className="mt-1.5 flex h-8 overflow-hidden rounded-full text-sm font-black">
                              <span className="flex items-center px-3" style={{ width: `${possession.homeNum}%`, backgroundColor: `#${homeColor}`, color: teamTextOn(homeColor) }}>{possession.home}</span>
                              <span className="flex flex-1 items-center justify-end px-3" style={{ backgroundColor: `#${awayColor}`, color: teamTextOn(awayColor) }}>{possession.away}</span>
                            </div>
                          </div>
                        ) : null}
                        <div className="mt-2">
                          {xgEstimate ? factsRow("Expected goals (xG)", xgEstimate.home.toFixed(2), xgEstimate.away.toFixed(2), xgEstimate.home, xgEstimate.away, true) : null}
                          {statOfLabel("Total shots") ? factsRow("Total shots", statOfLabel("Total shots")!.home, statOfLabel("Total shots")!.away, statOfLabel("Total shots")!.homeNum, statOfLabel("Total shots")!.awayNum, true) : null}
                          {touchesStat ? factsRow("Touches in opposition box", touchesStat.home, touchesStat.away, touchesStat.homeNum, touchesStat.awayNum, true)
                            : touchesApprox && (touchesApprox.home > 0 || touchesApprox.away > 0) ? factsRow("Touches in opposition box", String(touchesApprox.home), String(touchesApprox.away), touchesApprox.home, touchesApprox.away, true) : null}
                        </div>
                      </div>
                    </div>
                    <button type="button" onClick={() => setTab("stats")} className="w-full border-t border-zinc-100 py-3 text-center text-sm font-extrabold text-zinc-900 hover:bg-zinc-50">All stats</button>
                  </section>
                ) : null}
                {timeline.length > 0 ? (
                  <section className="rounded-2xl bg-white px-4 py-4 shadow-sm sm:px-8">
                    <p className="text-center font-extrabold text-zinc-900">Events</p>
                    <div className="mx-auto mt-3 max-w-xl">
                      {[...timeline].reverse().map((e, i) => {
                        if (e.kind === "ht" || e.kind === "ft") return (
                          <p key={i} className="py-2.5 font-black text-zinc-900">{e.kind === "ht" ? "HT" : "FT"} {e.score?.replace(" - ", " - ")}</p>
                        );
                        const icon = e.kind === "yellow" ? <span className="inline-block h-5 w-4 shrink-0 rounded-[3px] bg-amber-400" /> : e.kind === "red" ? <span className="inline-block h-5 w-4 shrink-0 rounded-[3px] bg-red-500" /> : e.kind === "sub" ? <span className="shrink-0 text-base">🔄</span> : e.kind === "missedPenalty" ? <span className="shrink-0 text-base">❌</span> : <span className="shrink-0 text-base">⚽</span>;
                        const detail = e.detail.replace(/^Assist by /, "Assist by ");
                        return (
                          <div key={i} className="flex items-center gap-3 py-2">
                            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-zinc-100 text-sm font-extrabold text-zinc-900 tabular-nums">{e.clock || `${e.minute}'`}</span>
                            {icon}
                            <span className="min-w-0">
                              <span className="block truncate font-semibold text-zinc-900">{e.player}{e.score ? <> (<span className="text-emerald-600">{e.score.split(" - ")[0]}</span> - {e.score.split(" - ")[1]})</> : null}</span>
                              {detail ? <span className="block truncate text-sm text-zinc-500">{detail}</span> : null}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </section>
                ) : null}
              </>
            ) : null}
            {matchState !== "post" && timeline.length > 0 ? (
              <section className="rounded-2xl bg-zinc-900 px-4 py-3 shadow-sm">
                {timeline.map((e, i) => {
                  if (e.kind === "ht" || e.kind === "ft") return (
                    <div key={i} className="flex items-center gap-3 py-2.5">
                      <span className="h-px flex-1 bg-zinc-700" />
                      <span className="rounded-full bg-zinc-800 px-3 py-1 text-xs font-black text-white">{e.kind === "ht" ? "HT" : "FT"} · {e.score}{e.detail ? ` · ${e.detail}` : ""}</span>
                      <span className="h-px flex-1 bg-zinc-700" />
                    </div>
                  );
                  const home = normTeam(e.team) === normTeam(match.home.name);
                  const icon = e.kind === "yellow" ? <span className="inline-block h-5 w-4 rounded-[3px] bg-amber-400" /> : e.kind === "red" ? <span className="inline-block h-5 w-4 rounded-[3px] bg-red-500" /> : e.kind === "ownGoal" ? <span className="text-lg">🔴⚽</span> : e.kind === "missedPenalty" ? <span className="text-lg">❌</span> : e.kind === "sub" ? <span className="text-lg">🔄</span> : <span className="text-lg">⚽</span>;
                  const body = (
                    <span className={`min-w-0 ${home ? "" : "text-right"}`}>
                      <span className="block truncate font-bold text-white">{e.player}{e.score ? <> (<span className="text-emerald-400">{e.score.split(" - ")[0]}</span> - {e.score.split(" - ")[1]})</> : null}</span>
                      {e.detail ? <span className="block truncate text-sm text-zinc-400">{e.detail}</span> : null}
                    </span>
                  );
                  return home ? (
                    <div key={i} className="flex items-center gap-3 py-2.5">
                      <span className="w-10 shrink-0 whitespace-nowrap font-bold text-zinc-300 tabular-nums">{e.clock || `${e.minute}'`}</span>{icon}{body}
                    </div>
                  ) : (
                    <div key={i} className="flex items-center justify-end gap-3 py-2.5">
                      {body}{icon}<span className="w-10 shrink-0 whitespace-nowrap text-right font-bold text-zinc-300 tabular-nums">{e.clock || `${e.minute}'`}</span>
                    </div>
                  );
                })}
              </section>
            ) : null}

            {matchState !== "post" && matchStats.length > 0 ? (
              <section className="rounded-2xl bg-zinc-900 px-4 py-4 shadow-sm">
                <p className="text-center font-extrabold text-white">Momentum</p>
                <div className="relative mt-4">
                  {timeline.filter((e) => e.kind === "goal" || e.kind === "ownGoal").map((e, i) => (
                    <span key={i} className="absolute -top-3 z-10 -translate-x-1/2 text-sm" style={{ left: `${Math.min(98, Math.max(2, (e.minute / 90) * 100))}%` }} title={`${e.player} ${e.clock}`}>{e.kind === "ownGoal" ? "🔴" : "⚽"}</span>
                  ))}
                  <div className="flex h-28 items-stretch gap-px">
                    {momentum.map((v, i) => (
                      <div key={i} className="flex flex-1 flex-col" title={`${i * 2}-${i * 2 + 2}'`}>
                        <div className="flex flex-1 items-end">{v > 0 ? <span className="w-full rounded-t-sm" style={{ height: `${Math.max(4, (v / momentumMax) * 100)}%`, backgroundColor: `#${homeColor}` }} /> : null}</div>
                        <div className="h-px bg-zinc-600" />
                        <div className="flex flex-1 items-start">{v < 0 ? <span className="w-full rounded-b-sm" style={{ height: `${Math.max(4, (-v / momentumMax) * 100)}%`, backgroundColor: `#${awayColor}` }} /> : null}</div>
                      </div>
                    ))}
                  </div>
                  <div className="pointer-events-none absolute top-0 bottom-5 border-l border-dashed border-zinc-500" style={{ left: "50%" }} />
                </div>
                <div className="flex justify-between text-xs font-bold text-zinc-400"><span>0'</span><span>HT</span><span>FT</span></div>
                {possession ? (
                  <div className="mt-4">
                    <p className="text-center text-sm text-zinc-300">Average possession</p>
                    <div className="mt-1.5 flex h-8 overflow-hidden rounded-full text-sm font-black">
                      <span className="flex items-center px-3" style={{ width: `${possession.homeNum}%`, backgroundColor: `#${homeColor}`, color: teamTextOn(homeColor) }}>{possession.home}</span>
                      <span className="flex flex-1 items-center justify-end px-3" style={{ backgroundColor: `#${awayColor}`, color: teamTextOn(awayColor) }}>{possession.away}</span>
                    </div>
                  </div>
                ) : null}
                <div className="mt-2">
                  {xgEstimate ? factsRow("Expected goals (xG)", xgEstimate.home.toFixed(2), xgEstimate.away.toFixed(2), xgEstimate.home, xgEstimate.away) : null}
                  {["Total shots", "Shots on target"].map((label) => {
                    const st = statOfLabel(label);
                    return st ? <div key={label}>{factsRow(label, st.home, st.away, st.homeNum, st.awayNum)}</div> : null;
                  })}
                  {touchesStat ? factsRow("Touches in opposition box", touchesStat.home, touchesStat.away, touchesStat.homeNum, touchesStat.awayNum)
                    : touchesApprox && (touchesApprox.home > 0 || touchesApprox.away > 0) ? factsRow("Touches in opposition box", String(touchesApprox.home), String(touchesApprox.away), touchesApprox.home, touchesApprox.away) : null}
                </div>
              </section>
            ) : null}
            <section className="overflow-hidden rounded-2xl bg-zinc-900 shadow-sm">
              <button type="button" onClick={() => setTab("table")} className="flex w-full items-center justify-between px-4 py-3.5 text-left hover:bg-zinc-800">
                <span className="font-bold text-white">{league.flag} {league.name}{roundLabel ? ` · ${roundLabel}` : ""}</span><span className="text-zinc-400">›</span>
              </button>
              <p className="border-t border-zinc-800 px-4 py-3 text-sm text-zinc-300">📅 {fmtDay(new Date(match.date))} · {fmtTime(match.date)} WAT</p>
            </section>
            {tvList.length > 0 ? (
              <section className="flex items-start gap-3 rounded-2xl bg-zinc-900 px-4 py-4 shadow-sm">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-zinc-800 text-lg">📺</span>
                <div className="flex flex-wrap gap-2">
                  {tvList.map((ch) => <span key={ch} className="rounded-full bg-zinc-800 px-3 py-1.5 text-sm font-semibold text-zinc-200">{ch}</span>)}
                </div>
              </section>
            ) : null}
            {(match.venue || venueInfo.weather || fallbackWeather || venueInfo.attendance) ? (
              <section className="rounded-2xl bg-zinc-900 px-4 py-4 shadow-sm">
                {match.venue ? (
                  <div className="flex items-start justify-between gap-3">
                    <span className="min-w-0">
                      <span className="block truncate font-bold text-white">🏟️ {match.venue}</span>
                      {venueCity ? <span className="block text-sm text-zinc-400">{venueCity}</span> : null}
                    </span>
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-zinc-800">📍</span>
                  </div>
                ) : null}
                {(venueInfo.capacity || venueInfo.surface) ? (
                  <p className="mt-3 flex flex-wrap gap-x-6 gap-y-1 text-sm text-zinc-300">
                    {venueInfo.capacity ? <span><span className="text-zinc-500">Capacity</span> <span className="font-bold text-white">{venueInfo.capacity}</span></span> : null}
                    {venueInfo.surface ? <span><span className="text-zinc-500">Surface</span> <span className="font-bold text-white">{venueInfo.surface}</span></span> : null}
                  </p>
                ) : null}
                {venueInfo.attendance ? (
                  <div className="mt-3 border-t border-zinc-800 pt-3">
                    <p className="flex flex-wrap justify-between gap-2 text-sm text-zinc-300">
                      <span className="text-zinc-500">Attendance</span>
                      <span className="font-bold text-white">{venueInfo.attendance.toLocaleString("en-NG")}{venueInfo.capacityNum ? ` · ${Math.min(100, Math.round(venueInfo.attendance / venueInfo.capacityNum * 100))}% of capacity` : ""}</span>
                    </p>
                    {venueInfo.capacityNum ? <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-zinc-800"><span className="block h-full rounded-full bg-emerald-500" style={{ width: `${Math.min(100, venueInfo.attendance / venueInfo.capacityNum * 100)}%` }} /></div> : null}
                  </div>
                ) : null}
                {(venueInfo.weather || fallbackWeather) ? (
                  <p className="mt-3 border-t border-zinc-800 pt-3 text-sm text-zinc-300">
                    <span className="text-zinc-500">Weather conditions</span>{" "}
                    <span className="font-bold text-white">{convertWeather(venueInfo.weather ?? fallbackWeather, prefs)}</span>
                  </p>
                ) : null}
              </section>
            ) : null}
            {allAbsences.length > 0 ? (
              <section className="rounded-2xl bg-zinc-900 px-4 py-4 shadow-sm">
                <p className="font-extrabold text-white">Player availability</p>
                <div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-3">
                  {[match.home.name, match.away.name].map((team, side) => (
                    <div key={team} className="min-w-0 space-y-3">
                      {allAbsences.filter((i) => normTeam(i.team) === normTeam(team)).slice(0, showAllAbsences ? 99 : 3).map((i, n) => (
                        <button type="button" key={n} onClick={() => onPlayer?.({ id: i.id, name: i.player, team: i.team, league: match.league })}
                          className={`flex w-full items-center gap-2.5 ${side === 1 ? "flex-row-reverse text-right" : "text-left"}`}>
                          <span className="relative shrink-0">{playerPic(i.player, i.team, 40)}<span className="absolute -right-1 -bottom-1 rounded-full bg-white px-0.5 text-[10px] shadow">🩹</span></span>
                          <span className="min-w-0"><span className="block truncate text-sm font-bold text-white">{i.player}</span>
                          <span className="block truncate text-xs text-zinc-400">{[i.status, i.detail].filter(Boolean).join(" · ") || "Unavailable"}</span></span>
                        </button>
                      ))}
                    </div>
                  ))}
                </div>
                {allAbsences.length > 6 ? (
                  <button type="button" onClick={() => setShowAllAbsences((v) => !v)} className="mt-3 w-full text-center text-sm font-extrabold text-emerald-400">{showAllAbsences ? "Show less" : "Show all"}</button>
                ) : null}
              </section>
            ) : null}
            {referee ? (
              <section className="rounded-2xl bg-zinc-900 px-4 py-4 shadow-sm">
                <p className="font-extrabold text-white">Referee</p>
                <div className="mt-3 flex items-center gap-3">
                  {playerPic(referee, match.home.name, 44)}
                  <span className="min-w-0">
                    <span className="block truncate font-bold text-white">{referee}</span>
                    {refereeCountry ? <span className="block text-sm text-zinc-400">{refereeCountry}</span> : null}
                  </span>
                </div>
              </section>
            ) : null}
            {(homeRow || awayRow) ? (
              <section className="overflow-hidden rounded-2xl bg-zinc-900 shadow-sm">
                <p className="px-4 pt-3.5 font-extrabold text-white">{league.flag} {league.name}</p>
                <table className="mt-1 w-full text-sm text-zinc-200">
                  <thead><tr className="text-xs text-zinc-500"><th className="px-4 py-2 text-left font-semibold">#</th><th className="px-1 py-2 text-left font-semibold" /><th className="px-1 py-2 font-semibold">Pl</th><th className="px-1 py-2 font-semibold">W</th><th className="px-1 py-2 font-semibold">D</th><th className="px-1 py-2 font-semibold">L</th><th className="px-1 py-2 font-semibold">GD</th><th className="px-4 py-2 font-semibold">Pts</th></tr></thead>
                  <tbody>
                    {[homeRow, awayRow].filter(Boolean).sort((a, b) => (a as Row).pos - (b as Row).pos).map((r) => (
                      <tr key={(r as Row).name} className="border-t border-zinc-800 font-semibold">
                        <td className="px-4 py-2.5 tabular-nums">{(r as Row).pos}</td>
                        <td className="min-w-[7rem] px-1 py-2.5"><span className="flex items-center gap-2">{(liveScore?.state ?? match.state) === "in" ? <span className="h-2 w-2 shrink-0 animate-pulse rounded-full bg-emerald-400" title="Playing now" /> : null}{(r as Row).logo ? <img src={(r as Row).logo} alt="" className="h-5 w-5 shrink-0 object-contain" /> : null}<span className="truncate font-bold text-white">{(r as Row).name}</span></span></td>
                        <td className="px-1 py-2.5 text-center tabular-nums">{(r as Row).p}</td>
                        <td className="px-1 py-2.5 text-center tabular-nums">{(r as Row).w}</td>
                        <td className="px-1 py-2.5 text-center tabular-nums">{(r as Row).d}</td>
                        <td className="px-1 py-2.5 text-center tabular-nums">{(r as Row).l}</td>
                        <td className="px-1 py-2.5 text-center tabular-nums">{(r as Row).gd}</td>
                        <td className="px-4 py-2.5 text-center font-black text-white tabular-nums">{(r as Row).pts}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </section>
            ) : null}
            {(topRatedOf(match.home.name).length > 0 || topRatedOf(match.away.name).length > 0) ? (
              <section className="rounded-2xl bg-zinc-900 px-4 py-4 shadow-sm">
                <button type="button" onClick={() => setTab("lineup")} className="flex w-full items-center justify-between text-left">
                  <span className="font-extrabold text-white">{matchState === "post" ? "⭐ Player ratings" : "Top rated"}</span>
                  <span className="text-xs font-extrabold text-amber-400">Lineup ratings ›</span>
                </button>
                {matchState === "post" && playerOfMatch ? <p className="mt-1 text-xs font-bold text-zinc-400">Player of the match: {playerOfMatch.name} ({playerOfMatch.team}) · {playerOfMatch.rating?.toFixed(1)}</p> : null}
                <div className="mt-3 space-y-3">
                  {[0, 1, 2].map((i) => {
                    const h = topRatedOf(match.home.name)[i];
                    const a = topRatedOf(match.away.name)[i];
                    if (!h && !a) return null;
                    const cell = (pl: typeof h, side: number) => pl ? (
                      <button type="button" onClick={() => onPlayer?.({ id: pl.id, name: pl.name, team: pl.team, league: match.league })}
                        className={`flex min-w-0 flex-1 items-center gap-2.5 ${side === 1 ? "flex-row-reverse text-right" : "text-left"}`}>
                        <span className="relative shrink-0">{playerPic(pl.name, pl.team, 42)}
                          <span className={`absolute -top-1.5 ${side === 1 ? "-left-2" : "-right-2"} rounded-full px-1.5 py-px text-[10px] font-black text-white shadow ${(pl.rating ?? 0) >= 7 ? "bg-emerald-500" : (pl.rating ?? 0) >= 6 ? "bg-amber-500" : "bg-red-500"}`}>{pl.rating?.toFixed(1)}</span></span>
                        <span className="min-w-0"><span className="block truncate text-sm font-bold text-white">{pl.name.split(" ").slice(-1)[0]}</span><span className="block text-xs text-zinc-400">{pl.pos}</span></span>
                      </button>
                    ) : <span className="flex-1" />;
                    return <div key={i} className="flex items-center gap-3">{cell(h, 0)}{cell(a, 1)}</div>;
                  })}
                </div>
              </section>
            ) : null}
            {(homeForm.length > 0 || awayForm.length > 0) ? (
              <section className="rounded-2xl bg-zinc-900 px-4 py-4 shadow-sm">
                <p className="font-extrabold text-white">Team form</p>
                <div className="mt-3 flex gap-4">
                  {formBlock(match.home.name, homeForm)}
                  {formBlock(match.away.name, awayForm)}
                </div>
              </section>
            ) : null}
            {insights.length > 0 ? (
              <section className="rounded-2xl bg-zinc-900 px-4 py-4 shadow-sm">
                <p className="font-extrabold text-white">Insights</p>
                <ul className="mt-3 space-y-2.5">
                  {insights.slice(0, 8).map((text, i) => {
                    const homeInsight = text.startsWith(match.home.name);
                    const awayInsight = text.startsWith(match.away.name);
                    const logo = homeInsight ? match.home.logo : awayInsight ? match.away.logo : undefined;
                    return (
                      <li key={i} className="flex items-start gap-3">
                        {logo ? <img src={logo} alt="" className="mt-1 h-6 w-6 shrink-0 object-contain" loading="lazy" /> : <span className="h-6 w-6 shrink-0" />}
                        <span className="flex-1 rounded-lg border-l-[3px] bg-zinc-800/70 px-3 py-2 text-sm leading-relaxed text-zinc-200"
                          style={{ borderLeftColor: homeInsight ? `#${homeColor}` : awayInsight ? `#${awayColor}` : "#10b981" }}>{text}</span>
                      </li>
                    );
                  })}
                </ul>
              </section>
            ) : null}
            {(homeScorer || awayScorer) ? (
              <section className="rounded-2xl bg-zinc-900 px-4 py-4 shadow-sm">
                <p className="font-extrabold text-white">👟 Top scorers {currentSeasonLabel()} · {league.name}</p>
                <div className="mt-3 grid grid-cols-2 gap-4 text-center">
                  {[
                    [match.home.name, homeScorer],
                    [match.away.name, awayScorer],
                  ].map(([team, scorer]) => (
                    <div key={String(team)}>
                      {scorer && typeof scorer === "object" ? (
                        <span className="mx-auto block w-fit"><FaceImg key={`${scorer.name}-${wikiPics[normTeam(scorer.name)] ?? ""}`} srcs={[scorer.headshot, wikiPics[normTeam(scorer.name)]]} name={scorer.name} jersey="👟" size={56} ring="3f3f46" /></span>
                      ) : (
                        <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-zinc-800 text-xl">👟</span>
                      )}
                      <p className="mt-1.5 truncate text-sm font-extrabold text-white">
                        {scorer && typeof scorer === "object" ? scorer.name : "—"}
                      </p>
                      <p className="truncate text-xs text-zinc-400">{String(team)}</p>
                      <p className="text-lg font-black text-emerald-400 tabular-nums">
                        {scorer && typeof scorer === "object" ? `${scorer.goals} goals` : ""}
                      </p>
                    </div>
                  ))}
                </div>
              </section>
            ) : null}
            {shownNews.length > 0 ? (
              <section className="rounded-2xl bg-zinc-900 px-4 py-4 shadow-sm">
                <p className="font-extrabold text-white">Related news</p>
                <div className="mt-3 space-y-3">
                  {shownNews.map((a) => (
                    <button type="button" key={a.id} onClick={() => onOpenArticle?.(a, shownNews)} className="flex w-full items-center gap-3 text-left">
                      <NewsImage article={a} className="h-16 w-24 shrink-0 rounded-xl" variant="card" />
                      <span className="min-w-0">
                        <span className="line-clamp-2 block text-sm leading-snug font-bold text-white">{articleHeadline(a)}</span>
                        <span className="mt-1 block text-xs text-zinc-400">{timeAgo(a.published)}</span>
                      </span>
                    </button>
                  ))}
                </div>
              </section>
            ) : null}
          </>
        ) : null}

        {tab === "lineup" ? (
          displayLineups.length > 0 ? (
            <>
              <section className="overflow-hidden rounded-2xl bg-[#079455] shadow-sm">
                <div className="flex items-center gap-2 border-b border-white/25 px-3 py-3 text-white sm:px-4">
                  <span className="flex min-w-0 flex-1 items-center gap-2">{displayLineups[0]?.logo ? <img src={displayLineups[0].logo} alt="" className="h-7 w-7 shrink-0 object-contain" /> : null}<span className="min-w-0 leading-tight"><span className="block truncate font-extrabold">{displayLineups[0]?.team ?? match.home.name}</span><span className="block text-xs font-bold text-emerald-100">{displayLineups[0]?.formation}</span></span></span>
                  <span className="flex min-w-0 flex-1 items-center justify-end gap-2"><span className="min-w-0 text-right leading-tight"><span className="block truncate font-extrabold">{displayLineups[1]?.team ?? match.away.name}</span><span className="block text-xs font-bold text-emerald-100">{displayLineups[1]?.formation}</span></span>{displayLineups[1]?.logo ? <img src={displayLineups[1].logo} alt="" className="h-7 w-7 shrink-0 object-contain" /> : null}</span>
                </div>
                <div className="flex gap-2 overflow-x-auto px-3 pt-3 pb-1 sm:px-4">
                  {([["stats", "Season stats"], ["value", "Transfer value"], ["age", "Age"], ["country", "Country"]] as const).map(([key, label]) => (
                    <button key={key} type="button" onClick={() => setLineupInfo(key)} className={`shrink-0 rounded-full px-4 py-1.5 text-sm font-extrabold whitespace-nowrap ${lineupInfo === key ? "bg-white text-emerald-900" : "bg-emerald-800/70 text-white hover:bg-emerald-800"}`}>{label}</button>
                  ))}
                </div>
                <div className="relative mx-auto h-[1060px] w-full max-w-[560px] overflow-hidden sm:h-[1120px]" style={{ background: "repeating-linear-gradient(90deg,#0a8a4b 0 56px,#079455 56px 112px)" }}>
                  {/* goals top + bottom, like the reference */}
                  <div className="absolute top-0 left-1/2 z-[5] h-5 w-28 -translate-x-1/2 rounded-b-sm border-2 border-t-0 border-white/90 bg-[repeating-linear-gradient(90deg,rgba(255,255,255,0.55)_0_2px,transparent_2px_9px),repeating-linear-gradient(0deg,rgba(255,255,255,0.55)_0_2px,transparent_2px_7px)]" />
                  <div className="absolute bottom-0 left-1/2 z-[5] h-5 w-28 -translate-x-1/2 rounded-t-sm border-2 border-b-0 border-white/90 bg-[repeating-linear-gradient(90deg,rgba(255,255,255,0.55)_0_2px,transparent_2px_9px),repeating-linear-gradient(0deg,rgba(255,255,255,0.55)_0_2px,transparent_2px_7px)]" />
                  {/* pitch lines */}
                  <div className="pointer-events-none absolute inset-3 border-2 border-white/80" />
                  <div className="pointer-events-none absolute top-1/2 right-3 left-3 border-t-2 border-white/80" />
                  <div className="pointer-events-none absolute top-1/2 left-1/2 aspect-square w-[38%] max-w-44 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white/80" />
                  <div className="pointer-events-none absolute top-1/2 left-1/2 h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white/90" />
                  <div className="pointer-events-none absolute top-3 left-1/2 h-[13%] w-[62%] -translate-x-1/2 border-2 border-t-0 border-white/80" />
                  <div className="pointer-events-none absolute bottom-3 left-1/2 h-[13%] w-[62%] -translate-x-1/2 border-2 border-b-0 border-white/80" />
                  <div className="pointer-events-none absolute top-3 left-1/2 h-[5.5%] w-[30%] -translate-x-1/2 border-2 border-t-0 border-white/80" />
                  <div className="pointer-events-none absolute bottom-3 left-1/2 h-[5.5%] w-[30%] -translate-x-1/2 border-2 border-b-0 border-white/80" />
                  <div className="pointer-events-none absolute top-[15.5%] left-1/2 aspect-[2/1] w-[30%] -translate-x-1/2 rounded-b-full border-2 border-t-0 border-white/70" />
                  <div className="pointer-events-none absolute bottom-[15.5%] left-1/2 aspect-[2/1] w-[30%] -translate-x-1/2 rounded-t-full border-2 border-b-0 border-white/70" />
                  {displayLineups[0] ? lineupHalfPlayers(displayLineups[0], 0) : null}
                  {displayLineups[1] ? lineupHalfPlayers(displayLineups[1], 1) : null}
                </div>
                <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 bg-white px-3 py-3 sm:px-4">
                  {[0, 1].map((side) => {
                    const lu = displayLineups[side];
                    const team = side === 0 ? match.home : match.away;
                    return side === 0 ? (
                      <span key="coach-home" className="flex min-w-0 items-center gap-2.5">
                        {lu?.coach ? <FaceImg key={`${lu.coach}-${wikiPics[normTeam(lu.coach)] ?? ""}`} srcs={[wikiPics[normTeam(lu.coach)]]} name={lu.coach} jersey="🧑‍🏫" size={40} ring={lu.color ?? "52525b"} /> : team.logo ? <img src={team.logo} alt="" className="h-10 w-10 object-contain" /> : null}
                        <span className="text-sm leading-tight font-bold text-zinc-800 sm:text-base">{lu?.coach || bundledCoach(team.name) || "—"}</span>
                      </span>
                    ) : (
                      <span key="coach-away" className="flex min-w-0 items-center justify-end gap-2.5">
                        <span className="text-right text-sm leading-tight font-bold text-zinc-800 sm:text-base">{lu?.coach || bundledCoach(team.name) || "—"}</span>
                        {lu?.coach ? <FaceImg key={`${lu.coach}-${wikiPics[normTeam(lu.coach)] ?? ""}`} srcs={[wikiPics[normTeam(lu.coach)]]} name={lu.coach} jersey="🧑‍🏫" size={40} ring={lu.color ?? "52525b"} /> : team.logo ? <img src={team.logo} alt="" className="h-10 w-10 object-contain" /> : null}
                      </span>
                    );
                  }).reduce<ReactNode[]>((acc, el, i) => i === 0 ? [el, <span key="coach-label" className="font-extrabold text-zinc-800">Coach</span>] : [...acc, el], [])}
                </div>
                {(playerStats.some((x) => x.rating !== null) || keyEvents.some((e) => /substitution|yellow card|red card/i.test(e.type))) ? <p className="bg-[#0a3d2a] px-3 py-2 text-center text-[11px] font-semibold text-emerald-100">{playerStats.some((x) => x.rating !== null) ? <>FOOTGOAL rating on each player{matchState === "in" ? " · updates live as the match goes on" : matchState === "post" ? " · full time" : ""} · ★ player of the match</> : null}{keyEvents.some((e) => /yellow card/i.test(e.type)) ? <> · <span className="inline-block h-3 w-2 rounded-[1px] bg-amber-400 align-[-2px]" /> yellow card</> : null}{keyEvents.some((e) => /red card|sent off/i.test(e.type)) ? <> · <span className="inline-block h-3 w-2 rounded-[1px] bg-red-600 align-[-2px]" /> red card</> : null}{keyEvents.some((e) => /substitution/i.test(e.type)) ? <> · <span className="font-black text-red-400">↓</span> subbed out · <span className="font-black text-emerald-400">↑</span> subbed in</> : null}</p> : null}
              </section>
              {lineupSection("Substitutes", displayLineups.map((lu) => lu.players.filter((pl) => !pl.starter && subInfoOf(pl).subIn)), true)}
              {lineupSection("Bench", displayLineups.map((lu) => lu.players.filter((pl) => !pl.starter && !subInfoOf(pl).subIn)), false)}
              {injuredSection()}
              {(homeForm.length > 0 || awayForm.length > 0) ? (
                <section className="rounded-2xl bg-white px-4 py-4 shadow-sm">
                  <p className="text-center font-extrabold text-zinc-800">Team form</p>
                  <div className="mt-4 grid grid-cols-2 gap-4 sm:gap-8">
                    {formRows(match.home.name, homeForm)}
                    {formRows(match.away.name, awayForm)}
                  </div>
                </section>
              ) : null}
              {shownNews.length > 0 ? (
                <section className="rounded-2xl bg-white px-4 py-4 shadow-sm">
                  <p className="text-center font-extrabold text-zinc-800">News</p>
                  <div className="mt-4 grid gap-4 sm:grid-cols-2">
                    {shownNews.slice(0, 4).map((a) => (
                      <button type="button" key={a.id} onClick={() => onOpenArticle?.(a, shownNews)} className="flex items-center gap-3 text-left">
                        <span className="min-w-0 flex-1">
                          <span className="line-clamp-3 block text-sm leading-snug font-bold text-zinc-800">{articleHeadline(a)}</span>
                          <span className="mt-1 block text-xs text-zinc-500">FOOTGOAL NEWS · {timeAgo(a.published)}</span>
                        </span>
                        <NewsImage article={a} className="h-20 w-28 shrink-0 rounded-xl" variant="card" />
                      </button>
                    ))}
                  </div>
                </section>
              ) : null}
            </>
          ) : (
            <section className="rounded-2xl bg-white px-5 py-10 text-center shadow-sm">
              <p className="text-4xl">📋</p>
              <p className="mt-3 font-extrabold text-zinc-800">Building the predicted lineup…</p>
              <p className="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-zinc-500">
                {match.state === "pre"
                  ? `Predicted XIs from each team's last match are loading. Confirmed lineups are expected about 1 hour before kickoff${now < lineupAt ? ` (around ${fmtTime(new Date(lineupAt).toISOString())} WAT)` : ""} and will replace them automatically.`
                  : "The data feed has not published lineups for this match yet. This page keeps checking automatically."}
              </p>
              {match.state === "pre" ? (
                <p className="mt-2 text-sm font-bold text-amber-600 tabular-nums">Kickoff in {countdownText(toKickoff)}</p>
              ) : null}
            </section>
          )
        ) : null}

        {tab === "table" ? (
          <section className="overflow-hidden rounded-2xl bg-white shadow-sm">
            <div className="flex flex-wrap items-center gap-2 border-b border-zinc-100 bg-zinc-50 px-4 py-3">
              <div className="flex rounded-full bg-zinc-200 p-1">
                {([["short", "Short"], ["full", "Full"], ["form", "Form"]] as const).map(([key, label]) => (
                  <button key={key} type="button" onClick={() => setTableMode(key)} className={`rounded-full px-4 py-1.5 text-sm font-extrabold ${tableMode === key ? "bg-[#0a3d2a] text-white" : "text-zinc-600"}`}>{label}</button>
                ))}
              </div>
              {/* Custom dark dropdown: the native select rendered as a huge
                  brown picker on phones and its Away option was disabled. */}
              <div className="relative ml-auto">
                <button
                  type="button"
                  aria-label="Table split"
                  aria-haspopup="listbox"
                  aria-expanded={tableSplitOpen}
                  onClick={() => setTableSplitOpen((v) => !v)}
                  className="flex items-center gap-2 rounded-full bg-zinc-900 px-4 py-2 text-sm font-extrabold text-white shadow-sm active:bg-zinc-700"
                >
                  {tableSplit === "overall" ? "Overall" : tableSplit === "home" ? "Home" : tableSplit === "away" ? "Away" : "xG"}
                  <span aria-hidden className={`text-[10px] transition-transform ${tableSplitOpen ? "rotate-180" : ""}`}>▼</span>
                </button>
                {tableSplitOpen ? (
                  <>
                    <button type="button" aria-label="Close table split menu" onClick={() => setTableSplitOpen(false)} className="fixed inset-0 z-20 cursor-default bg-black/30" />
                    <div role="listbox" aria-label="Table split" className="absolute right-0 z-30 mt-2 w-44 overflow-hidden rounded-2xl bg-zinc-900 p-1.5 shadow-2xl ring-1 ring-white/10">
                      {([["overall", "Overall"], ["home", "Home"], ["away", "Away"], ["xg", "xG"]] as const).map(([key, label]) => (
                        <button
                          key={key}
                          type="button"
                          role="option"
                          aria-selected={tableSplit === key}
                          onClick={() => { setTableSplit(key); setTableSplitOpen(false); }}
                          className={`flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-left text-sm font-extrabold ${tableSplit === key ? "bg-emerald-600 text-white" : "text-zinc-200 active:bg-zinc-700"}`}
                        >
                          {label}
                          {tableSplit === key ? <span aria-hidden>✓</span> : null}
                        </button>
                      ))}
                    </div>
                  </>
                ) : null}
              </div>
            </div>
            <p className="flex items-center gap-2 px-4 pt-3 text-sm font-extrabold text-zinc-800">
              {league.flag} {league.name}
              {liveRowsWithForm.some((r) => r.live) ? <span className="flex items-center gap-1 text-xs font-black text-red-600"><span className="h-2 w-2 animate-pulse rounded-full bg-red-500" /> Live</span> : null}
            </p>
            {rows.length > 0 ? (
              <>
                <StandingsTable rows={tableMode === "short" ? shortRows : splitRows} full={tableMode !== "short"} highlight={[match.home.name, match.away.name]} legend leagueCode={match.league} onTeam={onTeam} xg={tableSplit === "xg"} />
              </>
            ) : (
              <p className="px-4 py-8 text-center text-sm text-zinc-400">
                {loading ? "Table loading…" : `${league.name} is a knockout competition, so there is no league table for this match.`}
              </p>
            )}
          </section>
        ) : null}

        {tab === "h2h" ? (
          <>
          <section className="overflow-hidden rounded-2xl bg-white shadow-sm">
            <div className="grid grid-cols-[1fr_auto_auto_auto_1fr] items-center gap-2 px-4 pt-5 text-center">
              <span className="flex flex-col items-center gap-1.5"><TeamLogo team={match.home} size={36} /><span className="w-full truncate text-xs font-bold text-zinc-700">{match.home.name}</span></span>
              <span className="rounded-full px-4 py-1.5 text-lg font-black tabular-nums" style={{ backgroundColor: `#${homeColor}`, color: teamTextOn(homeColor) }}>{h2hWins(match.home.name)}</span>
              <span className="rounded-full bg-zinc-200 px-4 py-1.5 text-lg font-black text-zinc-700 tabular-nums">{h2hDraws}</span>
              <span className="rounded-full px-4 py-1.5 text-lg font-black tabular-nums" style={{ backgroundColor: `#${awayColor}`, color: teamTextOn(awayColor) }}>{h2hWins(match.away.name)}</span>
              <span className="flex flex-col items-center gap-1.5"><TeamLogo team={match.away} size={36} /><span className="w-full truncate text-xs font-bold text-zinc-700">{match.away.name}</span></span>
              <span /><span className="text-[11px] font-bold text-zinc-400">Won</span><span className="text-[11px] font-bold text-zinc-400">Drawn</span><span className="text-[11px] font-bold text-zinc-400">Won</span><span />
            </div>
            {h2hPlayed.length > 0 ? (
              <div className="mx-4 mt-3 flex h-2 overflow-hidden rounded-full bg-zinc-300">
                <span style={{ width: `${(h2hWins(match.home.name) / h2hPlayed.length) * 100}%`, backgroundColor: `#${homeColor}` }} />
                <span style={{ width: `${(h2hDraws / h2hPlayed.length) * 100}%` }} className="bg-zinc-400" />
                <span className="flex-1" style={{ backgroundColor: `#${awayColor}` }} />
              </div>
            ) : null}
            <div className="flex flex-wrap gap-2 px-4 py-3">
              <button type="button" onClick={() => setH2hHomeOnly((v) => !v)} className={`flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-extrabold ${h2hHomeOnly ? "bg-[#0a3d2a] text-white" : "bg-zinc-100 text-zinc-600"}`}>{match.home.logo ? <img src={match.home.logo} alt="" className="h-4 w-4 object-contain" /> : null} Home</button>
              <button type="button" onClick={() => setH2hLeagueOnly((v) => !v)} className={`rounded-full px-3.5 py-1.5 text-sm font-extrabold ${h2hLeagueOnly ? "bg-[#0a3d2a] text-white" : "bg-zinc-100 text-zinc-600"}`}>This tournament</button>
              <span className="ml-auto self-center text-xs font-semibold text-zinc-400">Last {h2hFiltered.length} meeting{h2hFiltered.length === 1 ? "" : "s"}{h2h.length < 10 && !loading ? ` · ${h2h.length} found in feed` : ""}</span>
            </div>
            {h2hFiltered.length > 0 ? (
              <>
                {(h2hAll ? h2hFiltered : h2hFiltered.slice(0, 10)).map((g, i) => (
                  <div key={`${g.date}-${i}`} className="border-t border-zinc-50 px-4 py-2.5">
                    <p className="flex justify-between text-[11px] text-zinc-400"><span>{fmtDay(new Date(g.date))}</span><span className="rounded-full bg-zinc-100 px-2 py-px font-bold uppercase">{g.league}</span></p>
                    <p className="mt-0.5 grid grid-cols-[1fr_auto_1fr] items-center gap-2 text-sm">
                      <span className="truncate text-right font-semibold text-zinc-700">{g.home}</span>
                      <span className="font-extrabold tabular-nums">{g.state === "pre" || g.homeScore === "" ? fmtTime(g.date) : `${g.homeScore} - ${g.awayScore}`}</span>
                      <span className="truncate font-semibold text-zinc-700">{g.away}</span>
                    </p>
                  </div>
                ))}
                {h2hFiltered.length > 10 ? <button type="button" onClick={() => setH2hAll((v) => !v)} className="w-full px-4 py-3 text-right text-sm font-extrabold text-emerald-700">{h2hAll ? "Show less" : "View all"}</button> : null}
              </>
            ) : (
              <p className="border-t border-zinc-50 px-4 py-8 text-center text-sm text-zinc-400">{loading ? "Loading previous meetings…" : "No previous meetings found in the data feed for these teams."}</p>
            )}
          </section>
          {(homeRow || awayRow) ? (
            <section className="rounded-2xl bg-white px-4 py-4 shadow-sm">
              <div className="grid grid-cols-[1fr_auto_1fr] items-center text-center">
                <span className="flex justify-center"><TeamLogo team={match.home} size={36} /></span>
                <p className="text-sm font-extrabold text-zinc-800">Season so far</p>
                <span className="flex justify-center"><TeamLogo team={match.away} size={36} /></span>
              </div>
              <p className="mt-2 text-center text-xs font-bold text-zinc-400">{league.flag} {league.name}</p>
              <div className="mt-3 space-y-2.5">
                {([
                  ["Table position", homeRow ? `${homeRow.pos}` : "—", awayRow ? `${awayRow.pos}` : "—"],
                  ["Won", homeRow?.w ?? "—", awayRow?.w ?? "—"],
                  ["Drawn", homeRow?.d ?? "—", awayRow?.d ?? "—"],
                  ["Lost", homeRow?.l ?? "—", awayRow?.l ?? "—"],
                  ["Goals per match", perMatch(homeRow, "gf"), perMatch(awayRow, "gf")],
                  ["Goals conceded per match", perMatch(homeRow, "ga"), perMatch(awayRow, "ga")],
                  ["Clean sheets", homeRow?.cleanSheets ?? "—", awayRow?.cleanSheets ?? "—"],
                  ["Biggest win", biggestOf(match.home.name, true), biggestOf(match.away.name, true)],
                  ["Biggest loss", biggestOf(match.home.name, false), biggestOf(match.away.name, false)],
                ] as [string, string, string][]).map(([label, h, a]) => (
                  <div key={label} className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 text-sm">
                    <span className="truncate font-extrabold tabular-nums" title={h}>{h}</span>
                    <span className="text-center text-xs font-bold text-zinc-500">{label}</span>
                    <span className="truncate text-right font-extrabold tabular-nums" title={a}>{a}</span>
                  </div>
                ))}
              </div>
            </section>
          ) : null}
          </>
        ) : null}

        {tab === "commentary" ? (() => {
          const state = liveScore?.state ?? match.state;
          const playerOf = (c: CommentaryItem) => c.player || displayLineups.flatMap((t) => t.players).find((pl) => c.text.includes(pl.name))?.name || "";
          const teamOf = (c: CommentaryItem) => c.team || (normTeam(c.text).includes(normTeam(match.home.name)) ? match.home.name : normTeam(c.text).includes(normTeam(match.away.name)) ? match.away.name : "");
          return (
          <>
          <section className="overflow-hidden rounded-2xl bg-white shadow-sm">
            <p className="border-b border-zinc-100 bg-zinc-50 px-4 py-3 text-sm font-extrabold text-zinc-800">
              🎙️ Live commentary
              {state === "in" ? <span className="ml-2 text-red-600">● LIVE <LiveClock seconds={liveScore?.clockSeconds ?? match.clockSeconds} fallback={liveScore?.clock || match.clock} detail={liveScore?.detail || match.detail} period={liveScore?.period ?? match.period} receivedAt={liveScore?.clockReceivedAt ?? match.clockReceivedAt} statusName={liveScore?.statusName ?? match.statusName} /></span> : null}
            </p>
            {commentary.length > 0 ? (
              <div className="space-y-2.5 p-3">
              {commentary.map((c, i) => {
                const k = commentaryKind(c);
                const player = playerOf(c);
                const team = teamOf(c);
                const crest = normTeam(team) === normTeam(match.home.name) ? match.home : normTeam(team) === normTeam(match.away.name) ? match.away : null;
                return (
                <article key={`${c.seq}-${i}`} className={`rounded-2xl border p-3 ${k.major ? "border-emerald-200 bg-emerald-50/70" : "border-zinc-100 bg-zinc-50/60"}`}>
                  <div className="flex items-center gap-2.5">
                    <span className="shrink-0 rounded-full bg-zinc-800 px-2 py-0.5 text-xs font-black text-white tabular-nums">{c.minute || "—"}</span>
                    <p className="min-w-0 flex-1 truncate text-sm font-extrabold text-zinc-800">{k.icon} {k.label}{player ? ` · ${player}` : ""}</p>
                    {player ? playerPic(player, team, 36) : crest ? <TeamLogo team={crest} size={30} /> : null}
                  </div>
                  {(crest || team) ? <p className="mt-2 flex items-center gap-1.5 text-xs font-bold text-zinc-500">{crest ? <TeamLogo team={crest} size={18} /> : null}{team}</p> : null}
                  <p className="mt-1.5 text-sm leading-relaxed text-zinc-700">{c.text}</p>
                  <div className="mt-2 flex gap-1.5">
                    {["🔥", "👏", "😱", "❤️"].map((emoji) => {
                      const key = `${c.seq}-${c.minute}`;
                      const mine = reactions[key] === emoji;
                      return (
                        <button key={emoji} type="button" aria-label={`React ${emoji}`} aria-pressed={mine} onClick={() => react(key, emoji)}
                          className={`rounded-full px-2.5 py-1 text-sm ${mine ? "bg-emerald-600 ring-1 ring-emerald-300" : "bg-white ring-1 ring-zinc-200 hover:bg-emerald-50"}`}>
                          {emoji}{mine ? <span className="ml-1 text-[11px] font-black text-white">1</span> : null}
                        </button>
                      );
                    })}
                  </div>
                </article>
                );
              })}
              </div>
            ) : (
              <p className="px-4 py-10 text-center text-sm text-zinc-400">
                {match.state === "pre"
                  ? `Commentary starts at kickoff — ${fmtTime(match.date)} WAT. Leave this page open, it updates by itself.`
                  : loading
                    ? "Loading commentary…"
                    : "No commentary in the data feed for this match yet. This page keeps checking automatically."}
              </p>
            )}
          </section>
          </>
          );
        })() : null}

        {tab === "stats" ? (
          matchStats.length > 0 ? (
            <>
              {periodStats.first.length > 0 ? (
                <div className="flex gap-1.5" role="tablist" aria-label="Stats period">
                  {([["all", "All"], ["first", "1st half"], ["second", "2nd half"]] as const).map(([key, label]) => (
                    <button key={key} type="button" onClick={() => setStatsHalf(key)} className={`rounded-full px-4 py-1.5 text-sm font-extrabold ${statsHalf === key ? "bg-[#0a3d2a] text-white" : "bg-white text-zinc-600 shadow-sm"}`}>{label}</button>
                  ))}
                </div>
              ) : null}
              {["Top stats", "Shots", "Passes", "Defence", "Discipline"].map((group) => {
                const groupStats = shownMatchStats.filter((x) => x.group === group);
                if (groupStats.length === 0) return null;
                return (
                  <section key={group} className="rounded-2xl bg-white px-4 py-4 shadow-sm">
                    <p className="text-center text-sm font-extrabold text-zinc-800">{group}</p>
                    {group === "Top stats" && shownPossession ? (
                      <div className="mt-3">
                        <p className="text-center text-xs font-bold text-zinc-500">Ball possession</p>
                        <div className="mt-1 flex h-7 overflow-hidden rounded-full text-sm font-black">
                          <span className="flex items-center px-3" style={{ width: `${shownPossession.homeNum}%`, backgroundColor: `#${homeColor}`, color: teamTextOn(homeColor) }}>{shownPossession.home}</span>
                          <span className="flex flex-1 items-center justify-end px-3" style={{ backgroundColor: `#${awayColor}`, color: teamTextOn(awayColor) }}>{shownPossession.away}</span>
                        </div>
                      </div>
                    ) : null}
                    <div className="mt-2 divide-y divide-zinc-50">
                      {groupStats.filter((st) => !(group === "Top stats" && st.label === "Ball possession")).map(statBar)}
                    </div>
                    {group === "Discipline" && ((match.yellowCards ?? []).length > 0 || match.redCards.length > 0) ? (
                      <div className="mt-3 space-y-1 border-t border-zinc-100 pt-3">
                        {(match.yellowCards ?? []).map((g, i) => <p key={`sy${i}`} className="text-sm font-semibold text-amber-600">🟨 {g.minute} {g.player}{g.team ? ` (${g.team})` : ""}</p>)}
                        {match.redCards.map((g, i) => <p key={`sr${i}`} className="text-sm font-semibold text-red-600">🟥 {g.minute} {g.player}{g.team ? ` (${g.team})` : ""}</p>)}
                      </div>
                    ) : null}
                  </section>
                );
              })}
              <section className="rounded-2xl bg-white px-4 py-4 shadow-sm">
                <p className="text-center text-sm font-extrabold text-zinc-800">Attacking zones</p>
                {zoneShare.homeAtt !== null && zoneShare.awayAtt !== null ? (
                  <>
                    <div className="relative mt-3 grid grid-cols-3 overflow-hidden rounded-xl border-2 border-emerald-900/30 bg-emerald-800 text-center text-sm font-black text-white">
                      <div className="space-y-3 py-4"><p className="rounded-full px-2 py-0.5" style={{ backgroundColor: `#${homeColor}`, color: teamTextOn(homeColor) }}>{zoneShare.homeDef}%</p><p className="rounded-full px-2 py-0.5" style={{ backgroundColor: `#${awayColor}`, color: teamTextOn(awayColor) }}>{zoneShare.awayAtt}%</p></div>
                      <div className="space-y-3 border-x-2 border-white/30 py-4"><p>{Math.max(0, 100 - (zoneShare.homeAtt ?? 0) - (zoneShare.homeDef ?? 0))}%</p><p>{Math.max(0, 100 - (zoneShare.awayAtt ?? 0) - (zoneShare.awayDef ?? 0))}%</p></div>
                      <div className="space-y-3 py-4"><p className="rounded-full px-2 py-0.5" style={{ backgroundColor: `#${homeColor}`, color: teamTextOn(homeColor) }}>{zoneShare.homeAtt}%</p><p className="rounded-full px-2 py-0.5" style={{ backgroundColor: `#${awayColor}`, color: teamTextOn(awayColor) }}>{zoneShare.awayDef}%</p></div>
                    </div>
                    <div className="mt-2 flex justify-between text-xs font-bold text-zinc-500"><span>{match.home.name} attacking →</span><span>← {match.away.name} attacking</span></div>
                  </>
                ) : <p className="mt-2 text-center text-sm text-zinc-400">No attacking-zone data yet.</p>}
              </section>
              {playerStats.some((x) => x.rating !== null) ? (
                <section className="space-y-4">
                  <p className="px-1 text-base font-extrabold text-zinc-800">Player stats</p>
                  <div className="flex gap-1.5 overflow-x-auto pb-1" role="tablist" aria-label="Player stats category">
                    {Object.keys(PLAYER_STAT_CATS).map((cat) => (
                      <button key={cat} type="button" onClick={() => setStatsCat(cat)} className={`shrink-0 rounded-full px-3.5 py-1.5 text-[13px] font-extrabold whitespace-nowrap ${statsCat === cat ? "bg-[#0a3d2a] text-white" : "bg-white text-zinc-600 shadow-sm"}`}>{cat}</button>
                    ))}
                  </div>
                  {(PLAYER_STAT_CATS[statsCat] ?? PLAYER_STAT_CATS.Top).map(([label, get, fmt]) => {
                    const top = playerStats.filter((x) => (get(x) ?? 0) > 0).sort((a, b) => (get(b) ?? 0) - (get(a) ?? 0)).slice(0, 5);
                    if (top.length === 0) return (
                      <div key={label} className="rounded-2xl bg-white px-4 py-3 shadow-sm">
                        <p className="text-sm font-extrabold text-zinc-800">{label}</p>
                        <p className="mt-1 text-xs font-semibold text-zinc-400">Not in the feed for this match.</p>
                      </div>
                    );
                    return (
                      <div key={label} className="rounded-2xl bg-white px-4 py-3 shadow-sm">
                        <p className="text-sm font-extrabold text-zinc-800">{label}</p>
                        <div className="mt-2 space-y-2">
                          {top.map((pl, i) => (
                            <button type="button" key={pl.name} onClick={() => onPlayer?.({ id: pl.id, name: pl.name, team: pl.team, league: match.league })} className="flex w-full items-center gap-2.5 text-left">
                              {playerPic(pl.name, pl.team, 36)}
                              <span className="min-w-0 flex-1"><span className="block truncate text-sm font-bold text-zinc-800">{pl.name}</span><span className="block truncate text-xs text-zinc-400">{pl.team}</span></span>
                              <span className={`rounded-full px-2.5 py-0.5 font-black tabular-nums ${i === 0 ? "bg-[#0a3d2a] text-white" : "bg-zinc-100 text-zinc-700"}`}>{fmt(pl)}</span>
                            </button>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </section>
              ) : null}
            </>
          ) : (
            <section className="rounded-2xl bg-white px-4 py-10 text-center shadow-sm">
              <p className="text-sm text-zinc-400">{match.state === "pre" ? `Stats appear once the match starts — kickoff ${fmtTime(match.date)} WAT.` : loading ? "Loading stats…" : "No match stats in the data feed yet. This page keeps checking automatically."}</p>
            </section>
          )
        ) : null}

      </div>
    </main>
  );
}


/* Proper GOAL celebration sounds, all synthesized with WebAudio (no files):
   1 Crowd Cheer        - filtered crowd-noise swell + claps
   2 Whistle+Horn       - referee whistle blasts, then a rising stadium horn
   3 Stadium Roar       - deep roaring crowd + horn chord
   4 Crowd Shouting     - many detuned "GOOOAL" voices over a crowd swell
   5 Drums + Chant      - stadium drums with rhythmic chant voices
   6 Trumpet Fanfare    - bright trumpet notes over cheering
   7 Referee Whistle    - three whistle blows + crowd
   8 Vuvuzela           - long buzzing vuvuzela chorus + crowd */
function playGoalSound(ctx: AudioContext, variant: number) {
  const t = ctx.currentTime;
  const master = ctx.createGain();
  master.gain.value = 0.9;
  const comp = ctx.createDynamicsCompressor();
  master.connect(comp).connect(ctx.destination);
  const noiseBuffer = (seconds: number) => {
    const buf = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * seconds), ctx.sampleRate);
    const data = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < data.length; i++) {
      const white = Math.random() * 2 - 1;
      last = last * 0.72 + white * 0.28; // soften into crowd-like noise
      data[i] = last * 2.2;
    }
    return buf;
  };
  const crowd = (seconds: number, freq: number, type: BiquadFilterType, peak: number, q = 0.7) => {
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer(seconds);
    const filter = ctx.createBiquadFilter();
    filter.type = type; filter.frequency.value = freq; filter.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + 0.18);
    g.gain.setValueAtTime(peak, t + seconds * 0.45);
    g.gain.exponentialRampToValueAtTime(0.001, t + seconds);
    src.connect(filter).connect(g).connect(master);
    src.start(t); src.stop(t + seconds);
  };
  const horn = (start: number, from: number, to: number, seconds: number, peak: number) => {
    const osc = ctx.createOscillator(); osc.type = "sawtooth";
    osc.frequency.setValueAtTime(from, t + start);
    osc.frequency.exponentialRampToValueAtTime(to, t + start + seconds * 0.7);
    const filter = ctx.createBiquadFilter(); filter.type = "lowpass"; filter.frequency.value = 1900;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, t + start);
    g.gain.exponentialRampToValueAtTime(peak, t + start + 0.08);
    g.gain.setValueAtTime(peak, t + start + seconds * 0.7);
    g.gain.exponentialRampToValueAtTime(0.001, t + start + seconds);
    osc.connect(filter).connect(g).connect(master);
    osc.start(t + start); osc.stop(t + start + seconds + 0.05);
  };
  const whistle = (start: number, seconds: number) => {
    const osc = ctx.createOscillator(); osc.type = "sine"; osc.frequency.value = 2350;
    const lfo = ctx.createOscillator(); lfo.frequency.value = 32;
    const lfoGain = ctx.createGain(); lfoGain.gain.value = 190;
    lfo.connect(lfoGain).connect(osc.frequency);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, t + start);
    g.gain.exponentialRampToValueAtTime(0.16, t + start + 0.03);
    g.gain.setValueAtTime(0.16, t + start + seconds - 0.04);
    g.gain.exponentialRampToValueAtTime(0.001, t + start + seconds);
    osc.connect(g).connect(master);
    osc.start(t + start); lfo.start(t + start);
    osc.stop(t + start + seconds + 0.05); lfo.stop(t + start + seconds + 0.05);
  };
  // A shouting voice: sawtooth pitch glide through two vowel formants.
  const shout = (start: number, seconds: number, base: number, peak: number) => {
    const osc = ctx.createOscillator(); osc.type = "sawtooth";
    osc.frequency.setValueAtTime(base * 0.85, t + start);
    osc.frequency.exponentialRampToValueAtTime(base * 1.45, t + start + seconds * 0.35);
    osc.frequency.exponentialRampToValueAtTime(base * 0.95, t + start + seconds);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, t + start);
    g.gain.exponentialRampToValueAtTime(peak, t + start + 0.12);
    g.gain.setValueAtTime(peak, t + start + seconds * 0.65);
    g.gain.exponentialRampToValueAtTime(0.001, t + start + seconds);
    for (const [freq, q, level] of [[720, 2.2, 1], [1180, 3, 0.55], [2600, 4, 0.22]] as const) {
      const bp = ctx.createBiquadFilter(); bp.type = "bandpass"; bp.frequency.value = freq; bp.Q.value = q;
      const fg = ctx.createGain(); fg.gain.value = level;
      osc.connect(bp).connect(fg).connect(g);
    }
    g.connect(master);
    osc.start(t + start); osc.stop(t + start + seconds + 0.05);
  };
  const drum = (start: number, peak: number, deep = 150) => {
    const osc = ctx.createOscillator(); osc.type = "sine";
    osc.frequency.setValueAtTime(deep, t + start);
    osc.frequency.exponentialRampToValueAtTime(48, t + start + 0.22);
    const g = ctx.createGain();
    g.gain.setValueAtTime(peak, t + start);
    g.gain.exponentialRampToValueAtTime(0.001, t + start + 0.3);
    osc.connect(g).connect(master);
    osc.start(t + start); osc.stop(t + start + 0.35);
    const src = ctx.createBufferSource(); src.buffer = noiseBuffer(0.05);
    const hp = ctx.createBiquadFilter(); hp.type = "highpass"; hp.frequency.value = 2500;
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(peak * 0.35, t + start);
    ng.gain.exponentialRampToValueAtTime(0.001, t + start + 0.05);
    src.connect(hp).connect(ng).connect(master);
    src.start(t + start); src.stop(t + start + 0.07);
  };
  const trumpet = (start: number, freq: number, seconds: number, peak: number) => {
    const osc = ctx.createOscillator(); osc.type = "sawtooth"; osc.frequency.value = freq;
    const vib = ctx.createOscillator(); vib.frequency.value = 5.5;
    const vibGain = ctx.createGain(); vibGain.gain.value = freq * 0.008;
    vib.connect(vibGain).connect(osc.frequency);
    const lp = ctx.createBiquadFilter(); lp.type = "lowpass";
    lp.frequency.setValueAtTime(1200, t + start);
    lp.frequency.exponentialRampToValueAtTime(3200, t + start + 0.09);
    lp.frequency.exponentialRampToValueAtTime(1800, t + start + seconds);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, t + start);
    g.gain.exponentialRampToValueAtTime(peak, t + start + 0.05);
    g.gain.setValueAtTime(peak, t + start + Math.max(0.06, seconds - 0.08));
    g.gain.exponentialRampToValueAtTime(0.001, t + start + seconds);
    osc.connect(lp).connect(g).connect(master);
    osc.start(t + start); vib.start(t + start);
    osc.stop(t + start + seconds + 0.05); vib.stop(t + start + seconds + 0.05);
  };
  const vuvuzela = (start: number, seconds: number, base: number, peak: number) => {
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, t + start);
    g.gain.exponentialRampToValueAtTime(peak, t + start + 0.15);
    g.gain.setValueAtTime(peak, t + start + seconds * 0.8);
    g.gain.exponentialRampToValueAtTime(0.001, t + start + seconds);
    const lp = ctx.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 2600;
    lp.connect(g).connect(master);
    for (const mult of [1, 2, 3, 4]) {
      const osc = ctx.createOscillator(); osc.type = "sawtooth";
      osc.frequency.setValueAtTime(base * mult * 0.98, t + start);
      osc.frequency.exponentialRampToValueAtTime(base * mult, t + start + 0.2);
      const hg = ctx.createGain(); hg.gain.value = 1 / mult;
      osc.connect(hg).connect(lp);
      osc.start(t + start); osc.stop(t + start + seconds + 0.05);
    }
  };
  if (variant === 4) {
    crowd(3.4, 900, "bandpass", 0.6);
    crowd(3.4, 1600, "bandpass", 0.35, 1.1);
    // A whole stand shouting GOOOAL together, slightly out of sync.
    for (let i = 0; i < 14; i++) {
      shout(Math.random() * 0.25, 1.7 + Math.random() * 0.9, 150 + Math.random() * 190, 0.16);
    }
    shout(1.9, 1.1, 210, 0.2); shout(1.95, 1.1, 300, 0.16); shout(1.9, 1.1, 165, 0.18);
  } else if (variant === 5) {
    crowd(3.6, 800, "bandpass", 0.4);
    const beat = 0.42;
    for (let i = 0; i < 8; i++) {
      drum(i * beat, i % 2 === 0 ? 0.75 : 0.5, i % 4 === 3 ? 190 : 150);
      if (i % 2 === 0) { shout(i * beat, 0.34, 220, 0.17); shout(i * beat + 0.02, 0.34, 330, 0.13); }
    }
    drum(8 * beat, 0.85, 170);
  } else if (variant === 6) {
    crowd(3.2, 1000, "bandpass", 0.42);
    trumpet(0, 523.25, 0.32, 0.2);
    trumpet(0.34, 659.25, 0.32, 0.2);
    trumpet(0.68, 783.99, 0.42, 0.22);
    trumpet(1.12, 1046.5, 1.3, 0.24);
    trumpet(1.12, 783.99, 1.3, 0.12);
    trumpet(1.12, 659.25, 1.3, 0.1);
  } else if (variant === 7) {
    crowd(2.6, 950, "bandpass", 0.45);
    whistle(0, 0.3); whistle(0.45, 0.3); whistle(0.9, 1.0);
  } else if (variant === 8) {
    crowd(3.6, 850, "bandpass", 0.4);
    vuvuzela(0, 3.2, 233, 0.2);
    vuvuzela(0.12, 3.0, 247, 0.13);
    vuvuzela(0.25, 2.8, 220, 0.11);
  } else if (variant === 2) {
    whistle(0, 0.32); whistle(0.42, 0.42);
    crowd(2.2, 1000, "bandpass", 0.32);
    horn(0.85, 370, 740, 1.25, 0.2);
    horn(0.85, 554, 1108, 1.25, 0.1);
  } else if (variant === 3) {
    crowd(3.2, 650, "lowpass", 0.75, 0.4);
    crowd(3.2, 1100, "bandpass", 0.42);
    horn(0.25, 261, 294, 2.2, 0.13);
    horn(0.25, 329, 370, 2.2, 0.11);
    horn(0.25, 392, 440, 2.2, 0.11);
    whistle(0.05, 0.3);
  } else {
    crowd(2.6, 950, "bandpass", 0.55);
    crowd(2.6, 1500, "bandpass", 0.3, 1.1);
    // hand-claps sprinkled over the cheer
    for (let i = 0; i < 26; i++) {
      const at = 0.25 + Math.random() * 1.7;
      const src = ctx.createBufferSource(); src.buffer = noiseBuffer(0.06);
      const hp = ctx.createBiquadFilter(); hp.type = "highpass"; hp.frequency.value = 1800;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.22, t + at);
      g.gain.exponentialRampToValueAtTime(0.001, t + at + 0.06);
      src.connect(hp).connect(g).connect(master);
      src.start(t + at); src.stop(t + at + 0.08);
    }
  }
}
/* Referee whistle, synthesized: 1 long blow = kickoff, 2 = half-time,
   3 = full-time. */
function playWhistle(ctx: AudioContext, blows: number) {
  const t = ctx.currentTime;
  const master = ctx.createGain();
  master.gain.value = 0.9;
  master.connect(ctx.destination);
  const blow = (start: number, seconds: number) => {
    const osc = ctx.createOscillator(); osc.type = "sine"; osc.frequency.value = 2350;
    const osc2 = ctx.createOscillator(); osc2.type = "triangle"; osc2.frequency.value = 3140;
    const lfo = ctx.createOscillator(); lfo.frequency.value = 34;
    const lfoGain = ctx.createGain(); lfoGain.gain.value = 210;
    lfo.connect(lfoGain).connect(osc.frequency);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, t + start);
    g.gain.exponentialRampToValueAtTime(0.22, t + start + 0.03);
    g.gain.setValueAtTime(0.22, t + start + Math.max(0.05, seconds - 0.05));
    g.gain.exponentialRampToValueAtTime(0.001, t + start + seconds);
    const g2 = ctx.createGain(); g2.gain.value = 0.35;
    osc.connect(g); osc2.connect(g2).connect(g); g.connect(master);
    osc.start(t + start); osc2.start(t + start); lfo.start(t + start);
    osc.stop(t + start + seconds + 0.05); osc2.stop(t + start + seconds + 0.05); lfo.stop(t + start + seconds + 0.05);
  };
  if (blows <= 1) blow(0, 0.85);
  else if (blows === 2) { blow(0, 0.35); blow(0.5, 0.7); }
  else { blow(0, 0.3); blow(0.45, 0.3); blow(0.9, 0.95); }
}
function testGoalSound(variant: number) {
  try {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    void ctx.resume();
    playGoalSound(ctx, variant);
  } catch { /* ignore */ }
}
const DEFAULT_ANNOUNCEMENT: Announcement = { text: "", on: false, color: "#b45309" };

function hashPassword(s: string): string {
  let x = 5381;
  for (let i = 0; i < s.length; i++) x = ((x * 33) + s.charCodeAt(i)) >>> 0;
  return x.toString(16).padStart(8, "0");
}
function lsGet<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}
function lsSet(key: string, value: unknown) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* ignore */
  }
}
function loadSubscribers(): string[] {
  const list = lsGet<string[]>(KEY_SUBSCRIBERS, []);
  try {
    const legacy = window.localStorage.getItem("footgoal-newsletter");
    if (legacy && legacy.includes("@") && !list.includes(legacy)) return [legacy, ...list];
  } catch {
    /* ignore */
  }
  return Array.isArray(list) ? list : [];
}
/* ---- Supabase REST sync (fetch only, no deps, graceful fallback) ----
   Tables custom_news / transfers / site_settings / newsletter_subscribers
   each: id uuid, data jsonb, updated_at. Collections + settings are kept
   as one row { data: { items } } / { data: { announcement, settings } },
   PATCHed when a row exists, POSTed when not. Every call is best-effort:
   any failure (no env, RLS, offline) silently keeps localStorage data. */
type SbRow = { id?: string; data?: unknown; updated_at?: string };
async function sbRows(table: string): Promise<SbRow[]> {
  if (!SUPABASE_ON) return [];
  try {
    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/${table}?select=id,data,updated_at&order=updated_at.desc&limit=100`,
      { headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${SUPABASE_ANON_KEY}` } },
    );
    if (!res.ok) return [];
    const rows = (await res.json()) as SbRow[];
    return Array.isArray(rows) ? rows : [];
  } catch {
    return [];
  }
}
async function sbWrite(table: string, method: "POST" | "PATCH", body: unknown, rowId?: string) {
  if (!SUPABASE_ON) return;
  try {
    await fetch(`${SUPABASE_URL}/rest/v1/${table}${rowId ? `?id=eq.${encodeURIComponent(rowId)}` : ""}`, {
      method,
      headers: {
        apikey: SUPABASE_ANON_KEY,
        Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
        "Content-Type": "application/json",
        Prefer: "return=minimal",
      },
      body: JSON.stringify(body),
    });
  } catch {
    /* localStorage remains the fallback */
  }
}
function sbCollection<T extends { id: string }>(rows: SbRow[]): T[] {
  for (const row of rows) {
    const items = (row.data as { items?: unknown } | null)?.items;
    if (Array.isArray(items)) return items as T[]; // newest collection row wins
  }
  return rows
    .map((r) => r.data as T)
    .filter((d) => d && typeof d === "object" && typeof d.id === "string");
}
function mergeById<T extends { id: string }>(local: T[], remote: T[]): T[] {
  const seen = new Set(local.map((x) => x.id));
  return [...local, ...remote.filter((x) => x && x.id && !seen.has(x.id))];
}
async function sbSyncCollection<T extends { id: string }>(table: string, items: T[]) {
  if (!SUPABASE_ON) return;
  const rows = await sbRows(table);
  const existing = rows.find((r) => Array.isArray((r.data as { items?: unknown } | null)?.items));
  const body = { data: { items }, updated_at: new Date().toISOString() };
  if (existing?.id) await sbWrite(table, "PATCH", body, existing.id);
  else await sbWrite(table, "POST", body);
}
async function sbSyncSiteSettings(announcement: Announcement, settings: SiteSettings) {
  if (!SUPABASE_ON) return;
  const rows = await sbRows("site_settings");
  const remoteHash = (rows[0]?.data as { settings?: SiteSettings } | undefined)?.settings
    ?.adminPasswordHash;
  const merged: SiteSettings =
    !settings.adminPasswordHash && remoteHash
      ? { ...settings, adminPasswordHash: remoteHash }
      : settings;
  const body = { data: { announcement, settings: merged }, updated_at: new Date().toISOString() };
  if (rows[0]?.id) await sbWrite("site_settings", "PATCH", body, rows[0].id);
  else await sbWrite("site_settings", "POST", body);
}
function sbInsertNewsletter(email: string) {
  void sbWrite("newsletter_subscribers", "POST", {
    data: { email, createdAt: new Date().toISOString() },
  });
}

/* ---- Visitor sign-in with Gmail (Supabase Auth REST, no deps) ----
   Google provider must be enabled in the Supabase dashboard
   (Authentication > Providers > Google) with the site URL added under
   Authentication > URL Configuration, or sign-in returns an error,
   which the header banner explains instead of breaking the page. */
type AuthUser = { id: string; email: string; name: string; avatar: string };
type AuthSession = {
  accessToken: string;
  refreshToken: string;
  expiresAt: number; // epoch seconds
  user: AuthUser;
};
const KEY_AUTH_SESSION = "footgoal_auth_session";
/* The owner's Gmail: signing in with this address automatically opens
   the admin dashboard (no admin password needed) and shows an Admin
   button. Every other signed-in visitor is a normal visitor. */
const ADMIN_EMAIL = "josephbluetag@gmail.com";
function isAdminEmail(email: string | null | undefined): boolean {
  return (email ?? "").trim().toLowerCase() === ADMIN_EMAIL;
}
function authUserFrom(raw: Record<string, unknown>): AuthUser {
  const meta = (raw.user_metadata ?? {}) as Record<string, unknown>;
  const email = typeof raw.email === "string" ? raw.email : "";
  const name =
    (typeof meta.full_name === "string" && meta.full_name) ||
    (typeof meta.name === "string" && meta.name) ||
    email.split("@")[0] ||
    "FOOTGOAL fan";
  const avatar =
    (typeof meta.avatar_url === "string" && meta.avatar_url) ||
    (typeof meta.picture === "string" && meta.picture) ||
    "";
  return { id: typeof raw.id === "string" ? raw.id : "", email, name, avatar };
}
async function sbFetchUser(accessToken: string): Promise<AuthUser | null> {
  if (!SUPABASE_ON) return null;
  try {
    const res = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
      headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${accessToken}` },
    });
    if (!res.ok) return null;
    return authUserFrom((await res.json()) as Record<string, unknown>);
  } catch {
    return null;
  }
}
async function sbRefreshSession(session: AuthSession): Promise<AuthSession | null> {
  if (!SUPABASE_ON || !session.refreshToken) return null;
  try {
    const res = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=refresh_token`, {
      method: "POST",
      headers: { apikey: SUPABASE_ANON_KEY, "Content-Type": "application/json" },
      body: JSON.stringify({ refresh_token: session.refreshToken }),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as Record<string, unknown>;
    if (typeof data.access_token !== "string") return null;
    const user =
      data.user && typeof data.user === "object"
        ? authUserFrom(data.user as Record<string, unknown>)
        : session.user;
    return {
      accessToken: data.access_token,
      refreshToken:
        typeof data.refresh_token === "string" ? data.refresh_token : session.refreshToken,
      expiresAt:
        typeof data.expires_at === "number"
          ? data.expires_at
          : Math.floor(Date.now() / 1000) +
            (typeof data.expires_in === "number" ? data.expires_in : 3600),
      user,
    };
  } catch {
    return null;
  }
}
/* Return the saved session with a live access token, refreshing (and
   re-saving) it first if it has expired. Admin stats and profile
   recording use this so a page left open past the token's hour does
   not silently fail with 401 and show an empty user list. */
async function sbEnsureFreshSession(): Promise<AuthSession | null> {
  const saved = lsGet<AuthSession | null>(KEY_AUTH_SESSION, null);
  if (!saved?.accessToken || !saved.user) return null;
  if (saved.expiresAt > Math.floor(Date.now() / 1000) + 60) return saved;
  const refreshed = await sbRefreshSession(saved);
  if (!refreshed) return null;
  try { window.localStorage.setItem(KEY_AUTH_SESSION, JSON.stringify(refreshed)); } catch { /* ignore */ }
  return refreshed;
}
/* ---- Users & traffic (profiles / site_visits) ----
   Tables use the same shape as the other Supabase tables
   (id uuid, data jsonb, updated_at). A profile row's id is the
   signed-in user's Supabase Auth id, so re-signing-in updates the
   same row instead of creating duplicates. RLS (see admin Users &
   Traffic tab) lets a signed-in user write only their own profile,
   lets anyone record an anonymous visit, and lets only the admin
   Gmail read the lists — emails are never public. Every call is
   best-effort: if the tables are not created yet, the site works
   exactly as before. */
type UserProfile = {
  email: string;
  name: string;
  avatar: string;
  firstSeen: string;
  lastSeen: string;
  visits: number;
  favouriteTeams?: FavTeam[];
};
function watDate(d = new Date()): string {
  try {
    return new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Lagos" }).format(d);
  } catch {
    return d.toISOString().slice(0, 10);
  }
}
function sbAuthHeaders(accessToken?: string): Record<string, string> {
  return {
    apikey: SUPABASE_ANON_KEY,
    Authorization: `Bearer ${accessToken || SUPABASE_ANON_KEY}`,
    "Content-Type": "application/json",
  };
}
let profileRecordInFlight: Promise<boolean> | null = null;
function sbRecordProfile(user: AuthUser, accessToken: string): Promise<boolean> {
  // Dedupe concurrent calls (sign-in effect + admin stats backfill race).
  if (profileRecordInFlight) return profileRecordInFlight;
  profileRecordInFlight = sbRecordProfileOnce(user, accessToken).finally(() => {
    profileRecordInFlight = null;
  });
  return profileRecordInFlight;
}
async function sbRecordProfileOnce(user: AuthUser, accessToken: string): Promise<boolean> {
  if (!SUPABASE_ON || !user.id || !user.email || !accessToken) return false;
  const guard = `footgoal_profile_seen_${user.id}`;
  try {
    if (window.sessionStorage.getItem(guard) === "1") return true;
  } catch {
    /* still try */
  }
  const now = new Date().toISOString();
  let existing: Partial<UserProfile> = {};
  try {
    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/profiles?select=data&id=eq.${encodeURIComponent(user.id)}`,
      { headers: sbAuthHeaders(accessToken) },
    );
    if (res.ok) {
      const rows = (await res.json()) as { data?: Partial<UserProfile> }[];
      if (Array.isArray(rows) && rows[0]?.data) existing = rows[0].data;
    }
  } catch {
    /* first visit or tables not created yet */
  }
  const profile: UserProfile = {
    email: user.email.trim().toLowerCase(),
    name: user.name || existing.name || user.email.split("@")[0],
    avatar: user.avatar || existing.avatar || "",
    firstSeen: existing.firstSeen || now,
    lastSeen: now,
    visits: (typeof existing.visits === "number" ? existing.visits : 0) + 1,
    favouriteTeams: Array.isArray(existing.favouriteTeams) ? existing.favouriteTeams.slice(0, 2) : loadFavTeams(),
  };
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/profiles?on_conflict=id`, {
      method: "POST",
      headers: { ...sbAuthHeaders(accessToken), Prefer: "resolution=merge-duplicates,return=minimal" },
      body: JSON.stringify({ id: user.id, data: profile, updated_at: now }),
    });
    if (!res.ok) return false; // guard stays unset, so a later visit retries
    try { window.sessionStorage.setItem(guard, "1"); } catch { /* ignore */ }
    return true;
  } catch {
    return false; /* tables not created yet — admin tab explains the setup */
  }
}
async function sbSyncFavouriteTeams(user: AuthUser, accessToken: string, favs: FavTeam[]) {
  if (!SUPABASE_ON || !user.id || !accessToken) return;
  try {
    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/profiles?select=data&id=eq.${encodeURIComponent(user.id)}`,
      { headers: sbAuthHeaders(accessToken) },
    );
    const rows = res.ok ? ((await res.json()) as { data?: Partial<UserProfile> }[]) : [];
    const existing = (Array.isArray(rows) && rows[0]?.data) || {};
    const now = new Date().toISOString();
    const profile: UserProfile = {
      email: user.email.trim().toLowerCase(),
      name: user.name || existing.name || user.email.split("@")[0],
      avatar: user.avatar || existing.avatar || "",
      firstSeen: existing.firstSeen || now,
      lastSeen: now,
      visits: typeof existing.visits === "number" ? existing.visits : 0,
      favouriteTeams: favs.slice(0, 2),
    };
    await fetch(`${SUPABASE_URL}/rest/v1/profiles?on_conflict=id`, {
      method: "POST",
      headers: { ...sbAuthHeaders(accessToken), Prefer: "resolution=merge-duplicates,return=minimal" },
      body: JSON.stringify({ id: user.id, data: profile, updated_at: now }),
    });
  } catch { /* best-effort; localStorage copy still works */ }
}
async function sbLoadFavouriteTeams(user: AuthUser, accessToken: string): Promise<FavTeam[]> {
  if (!SUPABASE_ON || !user.id || !accessToken) return [];
  try {
    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/profiles?select=data&id=eq.${encodeURIComponent(user.id)}`,
      { headers: sbAuthHeaders(accessToken) },
    );
    if (!res.ok) return [];
    const rows = (await res.json()) as { data?: Partial<UserProfile> }[];
    const favs = Array.isArray(rows) ? rows[0]?.data?.favouriteTeams : undefined;
    return Array.isArray(favs) ? favs.filter((t) => t && t.name).slice(0, 2) : [];
  } catch { return []; }
}
async function sbRecordVisit() {
  if (!SUPABASE_ON) return;
  try {
    if (window.sessionStorage.getItem("footgoal_visit_seen") === "1") return;
  } catch {
    /* still try */
  }
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/site_visits`, {
      method: "POST",
      headers: { ...sbAuthHeaders(), Prefer: "return=minimal" },
      body: JSON.stringify({
        data: {
          date: watDate(),
          at: new Date().toISOString(),
          path: window.location.pathname || "/",
          ua: (navigator.userAgent || "").slice(0, 180),
        },
      }),
    });
    if (res.ok) {
      try { window.sessionStorage.setItem("footgoal_visit_seen", "1"); } catch { /* ignore */ }
    }
  } catch {
    /* tables not created yet */
  }
}
type AdminStats = {
  profiles: UserProfile[];
  visitsToday: number;
  visitsTotal: number;
  setupNeeded: boolean;
  message: string;
};
async function sbCount(table: string, accessToken: string, filter = ""): Promise<number | null> {
  try {
    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/${table}?select=id&limit=1${filter}`,
      { headers: { ...sbAuthHeaders(accessToken), Prefer: "count=exact" } },
    );
    if (!res.ok) return null;
    const range = res.headers.get("content-range") ?? "";
    const total = Number(range.split("/")[1]);
    return Number.isFinite(total) ? total : null;
  } catch {
    return null;
  }
}
async function sbLoadAdminStats(): Promise<AdminStats> {
  const empty: AdminStats = { profiles: [], visitsToday: 0, visitsTotal: 0, setupNeeded: true, message: "" };
  if (!SUPABASE_ON) return { ...empty, message: "Supabase is not connected on this deployment yet." };
  const session = await sbEnsureFreshSession();
  const token = session?.accessToken ?? "";
  if (!token || !isAdminEmail(session?.user?.email)) {
    return {
      ...empty,
      message:
        "Sign in with the admin Gmail to see users and traffic. (For privacy, only the admin Gmail can read the user list — the admin password alone cannot.)",
    };
  }
  try {
    // Backfill: make sure the signed-in admin's own account row exists
    // before reading the list (fresh sign-in opened the dashboard
    // before the profile write landed, so the list looked empty).
    if (session?.user) await sbRecordProfile(session.user, token);
    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/profiles?select=id,data,updated_at&order=updated_at.desc&limit=1000`,
      { headers: sbAuthHeaders(token) },
    );
    if (!res.ok) {
      return {
        ...empty,
        message:
          res.status === 404
            ? "One-time setup needed: the profiles / site_visits tables are not created in Supabase yet. Run the SQL in the box below, then press Refresh."
            : res.status === 401 || res.status === 403
              ? "Supabase refused the user list (sign-in expired or table permissions missing). Sign out, sign in again with the admin Gmail, then press Refresh. If it still fails, run the SQL in the box below once."
              : `Could not load users (Supabase answered ${res.status}). If the tables were just created, press Refresh; otherwise run the SQL in the box below.`,
      };
    }
    const rows = (await res.json()) as { data?: Partial<UserProfile> }[];
    const profiles = (Array.isArray(rows) ? rows : [])
      .map((r) => r.data)
      .filter((d): d is UserProfile => Boolean(d && typeof d.email === "string"))
      .sort((a, b) => (b.lastSeen || "").localeCompare(a.lastSeen || ""));
    const [visitsTotal, visitsToday] = await Promise.all([
      sbCount("site_visits", token),
      sbCount("site_visits", token, `&data->>date=eq.${watDate()}`),
    ]);
    if (visitsTotal === null) {
      return {
        profiles,
        visitsToday: 0,
        visitsTotal: 0,
        setupNeeded: true,
        message:
          "Users loaded, but the site_visits table is not created yet. Run the SQL in the box below, then press Refresh.",
      };
    }
    return { profiles, visitsToday: visitsToday ?? 0, visitsTotal, setupNeeded: false, message: "" };
  } catch {
    return { ...empty, message: "Could not reach Supabase. Check your connection and press Refresh." };
  }
}
const ADMIN_STATS_SQL = `-- FOOTGOAL one-time setup: run in Supabase > SQL Editor
create table if not exists public.profiles (
  id uuid primary key,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
create table if not exists public.site_visits (
  id uuid primary key default gen_random_uuid(),
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
alter table public.profiles enable row level security;
alter table public.site_visits enable row level security;
grant select, insert, update on public.profiles to authenticated;
grant insert on public.site_visits to anon, authenticated;
grant select on public.site_visits to authenticated;
-- A signed-in user can create/update/read only their own profile;
-- only the admin Gmail can read everybody.
drop policy if exists "profiles own insert" on public.profiles;
create policy "profiles own insert" on public.profiles
  for insert to authenticated
  with check (id = auth.uid() and lower(data->>'email') = lower(auth.jwt()->>'email'));
drop policy if exists "profiles own update" on public.profiles;
create policy "profiles own update" on public.profiles
  for update to authenticated
  using (id = auth.uid())
  with check (id = auth.uid() and lower(data->>'email') = lower(auth.jwt()->>'email'));
drop policy if exists "profiles own or admin read" on public.profiles;
create policy "profiles own or admin read" on public.profiles
  for select to authenticated
  using (
    lower(data->>'email') = lower(auth.jwt()->>'email')
    or lower(auth.jwt()->>'email') = 'josephbluetag@gmail.com'
  );
-- Anyone can record a visit; only the admin Gmail can read traffic.
drop policy if exists "visits insert" on public.site_visits;
create policy "visits insert" on public.site_visits
  for insert to anon, authenticated with check (true);
drop policy if exists "visits admin read" on public.site_visits;
create policy "visits admin read" on public.site_visits
  for select to authenticated
  using (lower(auth.jwt()->>'email') = 'josephbluetag@gmail.com');`;

/* ---- Web Push (phone panel, even when FOOTGOAL is closed) ----
   The browser subscribes with the VAPID public key (Admin > Push
   generates the pair; the private key is pasted once into Supabase
   Edge Function secrets and never stored in this site or repo).
   The subscription + preferences are saved in push_subscriptions;
   the push-sender Edge Function polls ESPN and sends encrypted
   pushes to favourite/followed teams only, deduped in push_events. */
type PushPrefs = {
  enabled: boolean;
  events: Record<string, boolean>;
  teams: string[];
  leagues: string[];
};
function urlBase64ToUint8Array(base64: string): Uint8Array {
  const pad = "=".repeat((4 - (base64.length % 4)) % 4);
  const raw = window.atob((base64 + pad).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from([...raw].map((c) => c.charCodeAt(0)));
}
function pushSupported(): boolean {
  return "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
}
async function sbSavePushSubscription(
  user: AuthUser, accessToken: string, sub: PushSubscription, prefs: PushPrefs,
): Promise<boolean> {
  if (!SUPABASE_ON || !user.id || !accessToken) return false;
  const json = sub.toJSON();
  const now = new Date().toISOString();
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/push_subscriptions?on_conflict=endpoint`, {
      method: "POST",
      headers: { ...sbAuthHeaders(accessToken), Prefer: "resolution=merge-duplicates,return=minimal" },
      body: JSON.stringify({
        user_id: user.id,
        endpoint: sub.endpoint,
        data: {
          userId: user.id, email: user.email.trim().toLowerCase(),
          endpoint: sub.endpoint, keys: json.keys ?? {},
          prefs, ua: (navigator.userAgent || "").slice(0, 180), updatedAt: now,
        },
        updated_at: now,
      }),
    });
    return res.ok;
  } catch { return false; }
}
async function sbDeletePushSubscription(accessToken: string, endpoint: string): Promise<void> {
  if (!SUPABASE_ON || !accessToken || !endpoint) return;
  try {
    await fetch(`${SUPABASE_URL}/rest/v1/push_subscriptions?endpoint=eq.${encodeURIComponent(endpoint)}`, {
      method: "DELETE", headers: sbAuthHeaders(accessToken),
    });
  } catch { /* best-effort */ }
}
const PUSH_SQL = `-- FOOTGOAL Web Push one-time setup: run in Supabase > SQL Editor
create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  endpoint text not null unique,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
create table if not exists public.push_events (
  id uuid primary key default gen_random_uuid(),
  event_key text not null unique,
  data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
alter table public.push_subscriptions enable row level security;
alter table public.push_events enable row level security;
grant select, insert, update, delete on public.push_subscriptions to authenticated;
-- push_events: no public access; only the Edge Function (service role) writes it.
drop policy if exists "push own insert" on public.push_subscriptions;
create policy "push own insert" on public.push_subscriptions
  for insert to authenticated with check (user_id = auth.uid());
drop policy if exists "push own update" on public.push_subscriptions;
create policy "push own update" on public.push_subscriptions
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists "push own delete" on public.push_subscriptions;
create policy "push own delete" on public.push_subscriptions
  for delete to authenticated using (user_id = auth.uid());
drop policy if exists "push own or admin read" on public.push_subscriptions;
create policy "push own or admin read" on public.push_subscriptions
  for select to authenticated
  using (user_id = auth.uid() or lower(auth.jwt()->>'email') = 'josephbluetag@gmail.com');
-- Cron: call the sender every minute (enable pg_cron + pg_net first in
-- Database > Extensions). Replace YOUR_CRON_SECRET with the same value
-- you set as the PUSH_CRON_SECRET Edge Function secret.
-- select cron.schedule('footgoal-push', '* * * * *', $$
--   select net.http_post(
--     url := 'https://jjwzefxkdggatxugxlkn.supabase.co/functions/v1/push-sender',
--     headers := jsonb_build_object('Content-Type','application/json','x-push-secret','YOUR_CRON_SECRET'),
--     body := '{}'::jsonb);
-- $$);`;

async function sbLoadTransfers(): Promise<Transfer[]> {
  const merged = mergeById(loadTransfers(), sbCollection<Transfer>(await sbRows("transfers")));
  lsSet(KEY_TRANSFERS, merged);
  return merged;
}
function downloadFile(name: string, content: string, type: string) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function AdminView({
  onClose,
  gmailAdmin,
  onGmailSignOut,
  matchCount,
  liveCount,
  favoritesCount,
  customNews,
  onCustomNews,
  announcement,
  onAnnouncement,
  settings,
  onSettings,
}: {
  onClose: () => void;
  gmailAdmin: boolean;
  onGmailSignOut: () => void;
  matchCount: number;
  liveCount: number;
  favoritesCount: number;
  customNews: CustomNews[];
  onCustomNews: (n: CustomNews[]) => void;
  announcement: Announcement;
  onAnnouncement: (a: Announcement) => void;
  settings: SiteSettings;
  onSettings: (s: SiteSettings) => void;
}) {
  const [authed, setAuthed] = useState(false);
  const [pw, setPw] = useState("");
  const [pwError, setPwError] = useState("");
  const [tab, setTab] = useState<"overview" | "users" | "push" | "ads" | "news" | "transfers" | "banner" | "settings" | "newsletter" | "backup">("overview");
  const [vapidPrivateOnce, setVapidPrivateOnce] = useState("");
  const [pushSetupNotice, setPushSetupNotice] = useState("");
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [statsLoading, setStatsLoading] = useState(false);
  const [subscribers, setSubscribers] = useState<string[]>([]);
  const [notice, setNotice] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState({ title: "", image: "", excerpt: "", url: "", category: "FOOTGOAL" });
  const [pwForm, setPwForm] = useState({ current: "", next: "", confirm: "" });
  const [transfers, setTransfers] = useState<Transfer[]>([]);
  const [editingTransferId, setEditingTransferId] = useState<string | null>(null);
  const [tForm, setTForm] = useState({
    player: "",
    from: "",
    to: "",
    fee: "",
    type: "Permanent" as Transfer["type"],
    date: new Date().toISOString().slice(0, 10),
    league: "eng.1",
  });
  const pwChanged = (() => {
    if (settings.adminPasswordHash && settings.adminPasswordHash !== ADMIN_DEFAULT_HASH)
      return true;
    try {
      return Boolean(window.localStorage.getItem(KEY_PW_HASH));
    } catch {
      return false;
    }
  })();

  useEffect(() => {
    try {
      setAuthed(window.sessionStorage.getItem("footgoal_admin_session") === "1");
    } catch {
      /* ignore */
    }
    setSubscribers(loadSubscribers());
    setTransfers(loadTransfers());
    void sbLoadTransfers().then(setTransfers);
  }, []);

  const refreshStats = useCallback(() => {
    setStatsLoading(true);
    void sbLoadAdminStats()
      .then(setStats)
      .finally(() => setStatsLoading(false));
  }, []);
  useEffect(() => {
    if (!authed && !gmailAdmin) return;
    refreshStats();
    const t = window.setInterval(refreshStats, 30_000);
    return () => window.clearInterval(t);
  }, [authed, gmailAdmin, refreshStats]);

  const storedHash = () => {
    // Synced hash (Supabase site_settings) wins, then this browser, then default.
    if (settings.adminPasswordHash) return settings.adminPasswordHash;
    try {
      return window.localStorage.getItem(KEY_PW_HASH) || ADMIN_DEFAULT_HASH;
    } catch {
      return ADMIN_DEFAULT_HASH;
    }
  };
  const login = () => {
    if (hashPassword(pw) === storedHash()) {
      try {
        window.sessionStorage.setItem("footgoal_admin_session", "1");
      } catch {
        /* ignore */
      }
      setAuthed(true);
      setPw("");
      setPwError("");
      setSubscribers(loadSubscribers());
    } else {
      setPwError("Wrong password. Try again.");
    }
  };
  const logout = () => {
    try {
      window.sessionStorage.removeItem("footgoal_admin_session");
    } catch {
      /* ignore */
    }
    setAuthed(false);
    if (gmailAdmin) {
      // Signed in with the admin Gmail: logging out signs out of Gmail
      // too, otherwise the dashboard would reopen straight away.
      onGmailSignOut();
      onClose();
    }
  };

  const saveNews = () => {
    if (!form.title.trim()) {
      setNotice("News title is required.");
      return;
    }
    if (editingId) {
      onCustomNews(customNews.map((n) => (n.id === editingId ? { ...n, ...form, title: form.title.trim() } : n)));
      setNotice("News updated. It shows first in the homepage News column.");
    } else {
      onCustomNews([
        { id: `fg-${Date.now()}`, ...form, title: form.title.trim(), createdAt: new Date().toISOString() },
        ...customNews,
      ]);
      setNotice("News published. It shows first in the homepage News column.");
    }
    setForm({ title: "", image: "", excerpt: "", url: "", category: "FOOTGOAL" });
    setEditingId(null);
  };

  const saveTransfers = (list: Transfer[]) => {
    setTransfers(list);
    lsSet(KEY_TRANSFERS, list);
    void sbSyncCollection("transfers", list);
  };
  const saveTransfer = () => {
    if (!tForm.player.trim() || (!tForm.from.trim() && !tForm.to.trim())) {
      setNotice("Transfer needs a player and at least one club (from or to).");
      return;
    }
    const clean = {
      ...tForm,
      player: tForm.player.trim(),
      from: tForm.from.trim(),
      to: tForm.to.trim(),
      fee: tForm.fee.trim(),
    };
    if (editingTransferId) {
      saveTransfers(transfers.map((t) => (t.id === editingTransferId ? { ...t, ...clean } : t)));
      setNotice("Transfer updated. It shows in the league Transfers tab.");
    } else {
      saveTransfers([{ id: `tr-${Date.now()}`, ...clean }, ...transfers]);
      setNotice("Confirmed transfer added. It shows in the league Transfers tab.");
    }
    setTForm({ player: "", from: "", to: "", fee: "", type: "Permanent", date: new Date().toISOString().slice(0, 10), league: tForm.league });
    setEditingTransferId(null);
  };

  const saveSubscribers = (list: string[]) => {
    setSubscribers(list);
    lsSet(KEY_SUBSCRIBERS, list);
  };

  const exportBackup = () => {
    downloadFile(
      `footgoal-admin-backup-${new Date().toISOString().slice(0, 10)}.json`,
      JSON.stringify(
        {
          app: "FOOTGOAL",
          exportedAt: new Date().toISOString(),
          customNews,
          transfers,
          announcement,
          settings,
          subscribers,
          passwordHash: storedHash(),
        },
        null,
        2,
      ),
      "application/json",
    );
    setNotice("Backup downloaded. Keep it safe — it contains your admin password hash.");
  };
  const importBackup = (file: File) => {
    file
      .text()
      .then((text) => {
        const data = JSON.parse(text) as Record<string, unknown>;
        if (Array.isArray(data.customNews)) onCustomNews(data.customNews as CustomNews[]);
        if (Array.isArray(data.transfers)) saveTransfers(data.transfers as Transfer[]);
        if (data.announcement && typeof data.announcement === "object")
          onAnnouncement({ ...DEFAULT_ANNOUNCEMENT, ...(data.announcement as Announcement) });
        const importedSettings: SiteSettings =
          data.settings && typeof data.settings === "object"
            ? { ...DEFAULT_SETTINGS, ...(data.settings as SiteSettings) }
            : { ...settings };
        if (typeof data.passwordHash === "string" && data.passwordHash) {
          importedSettings.adminPasswordHash = data.passwordHash;
          try {
            window.localStorage.setItem(KEY_PW_HASH, data.passwordHash);
          } catch {
            /* ignore */
          }
        }
        onSettings(importedSettings);
        if (Array.isArray(data.subscribers)) saveSubscribers(data.subscribers as string[]);
        setNotice("Backup imported.");
      })
      .catch(() => setNotice("That file could not be read as a FOOTGOAL backup."));
  };

  const inputCls =
    "w-full rounded-xl border border-zinc-200 px-3.5 py-2.5 text-sm focus:border-emerald-500 focus:outline-none";
  const cardCls = "rounded-2xl bg-white p-5 shadow-sm";

  if (!authed && !gmailAdmin) {
    return (
      <div className="mx-auto max-w-md px-4 py-14">
        <div className={cardCls}>
          <p className="text-3xl">🔐</p>
          <h1 className="mt-2 text-2xl font-extrabold text-zinc-900">FOOTGOAL Admin</h1>
          <p className="mt-2 text-sm leading-relaxed text-zinc-500">
            Enter the admin password to manage news, announcement, settings and newsletter on this
            device.
          </p>
          {!pwChanged ? (
            <p className="mt-3 rounded-xl bg-amber-50 px-3.5 py-2.5 text-sm font-semibold text-amber-800">
              First time? Default password is <span className="font-extrabold">footgoal-admin</span>.
              Please change it in Settings after you log in.
            </p>
          ) : null}
          <input
            type="password"
            value={pw}
            onChange={(e) => setPw(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") login();
            }}
            placeholder="Admin password"
            className={`${inputCls} mt-4`}
            autoFocus
          />
          {pwError ? <p className="mt-2 text-sm font-semibold text-red-600">{pwError}</p> : null}
          <button
            type="button"
            onClick={login}
            className="mt-4 w-full rounded-full bg-[#0a3d2a] py-3 font-extrabold text-white hover:bg-emerald-800"
          >
            Log in
          </button>
          <button type="button" onClick={onClose} className="mt-3 w-full text-sm font-bold text-emerald-700 hover:underline">
            ← Back to FOOTGOAL
          </button>
        </div>
      </div>
    );
  }

  const TABS = [
    ["overview", "Overview"],
    ["users", "👥 Users & Traffic"],
    ["push", "🔔 Push notifications"],
    ["ads", "💰 Ads"],
    ["news", "News manager"],
    ["transfers", "Transfer manager"],
    ["banner", "Announcement"],
    ["settings", "Settings"],
    ["newsletter", "Newsletter"],
    ["backup", "Backup"],
  ] as const;
  const enabledCount = LEAGUES.filter((l) => l.top && !settings.disabledLeagues.includes(l.code)).length;

  return (
    <div className="mx-auto max-w-6xl px-3 py-5 sm:px-4">
      <div className="flex flex-wrap items-center gap-3">
        <div className="min-w-0 flex-1">
          <h1 className="text-2xl font-extrabold text-zinc-900 sm:text-3xl">⚙️ FOOTGOAL Admin Dashboard</h1>
          <p className="mt-1 inline-flex rounded-full bg-[#0a3d2a] px-3 py-1 text-xs font-extrabold tracking-wide text-white">ADMIN • {ADMIN_EMAIL}</p>
          <p className="mt-1 text-sm text-zinc-500">Powered by JOETECH SOLUTIONS</p>
        </div>
        <button type="button" onClick={onClose} className="rounded-full bg-white px-4 py-2 text-sm font-bold text-emerald-800 shadow-sm hover:bg-emerald-50">
          View site
        </button>
        <button type="button" onClick={logout} className="rounded-full bg-zinc-900 px-4 py-2 text-sm font-bold text-white hover:bg-zinc-700">
          Log out
        </button>
      </div>

      <p className="mt-4 rounded-2xl bg-amber-50 px-4 py-3 text-sm leading-relaxed font-semibold text-amber-900">
        ✅ Connected to Supabase — admin news, transfers, settings and your admin password now sync for everybody, on every device.
        {gmailAdmin ? " You are signed in with the admin Gmail, so no admin password was needed." : ""}
      </p>
      {notice ? (
        <p className="mt-3 rounded-2xl bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-900">{notice}</p>
      ) : null}

      <nav className="mt-4 flex gap-2 overflow-x-auto pb-1">
        {TABS.map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => {
              setTab(key);
              setSubscribers(loadSubscribers());
            }}
            className={`whitespace-nowrap rounded-full px-4 py-2 text-sm font-bold shadow-sm ${
              tab === key ? "bg-[#0a3d2a] text-white" : "bg-white text-zinc-600 hover:bg-emerald-50"
            }`}
          >
            {label}
          </button>
        ))}
      </nav>

      <div className="mt-4">
        {tab === "overview" ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[
              ["👥 Accounts created", stats ? String(stats.profiles.length) : "…"],
              ["📈 Visits today / total", stats ? `${stats.visitsToday} / ${stats.visitsTotal}` : "…"],
              ["🏆 Leagues showing", `${enabledCount} of ${LEAGUES.filter((l) => l.top).length} top leagues (${LEAGUES.length} in catalogue)`],
              ["⚽ Matches loaded (selected day)", String(matchCount)],
              ["🔴 Live now", String(liveCount)],
              ["📰 Your FOOTGOAL news", String(customNews.length)],
              ["🔁 Confirmed transfers", String(transfers.length)],
              ["✉️ Newsletter subscribers (this device)", String(subscribers.length)],
              ["★ Favorite matches (this device)", String(favoritesCount)],
            ].map(([label, value]) => (
              <div key={label} className={cardCls}>
                <p className="text-sm font-bold text-zinc-400">{label}</p>
                <p className="mt-1 text-3xl font-extrabold text-zinc-900">{value}</p>
              </div>
            ))}
            <div className={`${cardCls} sm:col-span-2 lg:col-span-3`}>
              <p className="font-extrabold text-zinc-800">Quick actions</p>
              <div className="mt-3 flex flex-wrap gap-2">
                <button type="button" onClick={() => setTab("users")} className="rounded-full bg-emerald-600 px-4 py-2 text-sm font-bold text-white">👥 Users &amp; Traffic</button>
                <button type="button" onClick={() => setTab("ads")} className="rounded-full bg-amber-500 px-4 py-2 text-sm font-bold text-white">💰 Manage ads</button>
                <button type="button" onClick={() => setTab("news")} className="rounded-full bg-emerald-600 px-4 py-2 text-sm font-bold text-white">+ Add news</button>
                <button type="button" onClick={() => setTab("transfers")} className="rounded-full bg-[#0a3d2a] px-4 py-2 text-sm font-bold text-white">+ Add transfer</button>
                <button type="button" onClick={() => setTab("banner")} className="rounded-full bg-zinc-100 px-4 py-2 text-sm font-bold text-zinc-700">Announcement banner</button>
                <button type="button" onClick={() => setTab("settings")} className="rounded-full bg-zinc-100 px-4 py-2 text-sm font-bold text-zinc-700">Site settings</button>
                <button type="button" onClick={exportBackup} className="rounded-full bg-zinc-100 px-4 py-2 text-sm font-bold text-zinc-700">Download backup</button>
              </div>
            </div>
          </div>
        ) : tab === "users" ? (
          <div className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-3">
              {[
                ["👥 Accounts created", stats ? String(stats.profiles.length) : "…"],
                ["📈 Visits today", stats ? String(stats.visitsToday) : "…"],
                ["🌍 Visits total", stats ? String(stats.visitsTotal) : "…"],
              ].map(([label, value]) => (
                <div key={label} className={cardCls}>
                  <p className="text-sm font-bold text-zinc-400">{label}</p>
                  <p className="mt-1 text-3xl font-extrabold text-zinc-900">{value}</p>
                </div>
              ))}
            </div>
            <div className={`${cardCls} !p-0 overflow-hidden`}>
              <div className="flex flex-wrap items-center gap-2 border-b border-zinc-100 bg-zinc-50 px-5 py-3">
                <p className="flex-1 font-extrabold text-zinc-800">
                  People who created an account ({stats?.profiles.length ?? 0})
                </p>
                <button
                  type="button"
                  onClick={refreshStats}
                  disabled={statsLoading}
                  className="rounded-full bg-[#0a3d2a] px-4 py-1.5 text-xs font-bold text-white disabled:opacity-50"
                >
                  {statsLoading ? "Refreshing…" : "🔄 Refresh"}
                </button>
              </div>
              {stats?.message ? (
                <p className="mx-5 mt-4 rounded-xl bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-900">
                  {stats.message}
                </p>
              ) : null}
              {!stats || stats.profiles.length === 0 ? (
                <p className="px-5 py-8 text-center text-sm text-zinc-400">
                  No accounts recorded yet. When somebody signs in with Gmail, they will appear here
                  with their first and last visit.
                </p>
              ) : (
                stats.profiles.map((u) => (
                  <div key={u.email} className="flex items-center gap-3 border-b border-zinc-50 px-5 py-3 last:border-b-0">
                    {u.avatar ? (
                      <img src={u.avatar} alt="" referrerPolicy="no-referrer" className="h-10 w-10 shrink-0 rounded-full object-cover" loading="lazy" />
                    ) : (
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-amber-400 font-extrabold text-emerald-950">
                        {(u.name || u.email).slice(0, 1).toUpperCase()}
                      </span>
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="flex items-center gap-2 truncate text-sm font-extrabold text-zinc-900">
                        <span className="truncate">{u.name || "FOOTGOAL fan"}</span>
                        {isAdminEmail(u.email) ? <span className="shrink-0 rounded-full bg-amber-400 px-2 py-0.5 text-[10px] font-extrabold tracking-wide text-emerald-950">ADMIN</span> : null}
                      </p>
                      <p className="truncate text-xs text-zinc-500">{u.email}</p>
                      <p className="text-xs text-zinc-400">
                        Joined {u.firstSeen ? new Date(u.firstSeen).toLocaleDateString("en-NG", { timeZone: "Africa/Lagos" }) : "—"}
                        {" · "}Last seen {u.lastSeen ? timeAgo(u.lastSeen) : "—"}
                        {" · "}{u.visits ?? 1} visit{(u.visits ?? 1) === 1 ? "" : "s"}
                      </p>
                    </div>
                  </div>
                ))
              )}
              <p className="px-5 py-3 text-xs leading-relaxed text-zinc-400">
                Visits count one per browser session, signed in or not. Accounts are recorded when a
                visitor signs in with Gmail. For privacy, only the admin Gmail can read this list.
              </p>
            </div>
            {stats?.setupNeeded ? (
              <div className={cardCls}>
                <p className="font-extrabold text-zinc-800">One-time Supabase setup</p>
                <p className="mt-1 text-sm leading-relaxed text-zinc-500">
                  Open Supabase → your footgoal project → SQL Editor, paste this, press Run, then come
                  back and press Refresh. You only do this once.
                </p>
                <textarea readOnly value={ADMIN_STATS_SQL} rows={12} className={`${inputCls} mt-3 font-mono text-xs`} />
                <button
                  type="button"
                  className="mt-3 rounded-full bg-emerald-600 px-5 py-2.5 font-extrabold text-white"
                  onClick={() => {
                    void navigator.clipboard?.writeText(ADMIN_STATS_SQL).then(
                      () => setNotice("Setup SQL copied. Paste it in Supabase SQL Editor and press Run."),
                      () => setNotice("Copy failed — select the SQL text and copy it manually."),
                    );
                  }}
                >
                  Copy setup SQL
                </button>
              </div>
            ) : null}
          </div>
        ) : tab === "push" ? (
          <div className={cardCls}>
            <h2 className="text-xl font-extrabold text-zinc-900">🔔 Web Push notifications</h2>
            <p className="mt-2 text-sm leading-relaxed text-zinc-500">
              Real phone-panel alerts (goals, cards, subs, penalties, lineups, kickoff, half/full-time,
              breaking news) for each fan's favourite teams — even when FOOTGOAL is closed.
              One-time setup: 1) run the SQL below in Supabase, 2) generate VAPID keys here,
              3) paste the private key + a cron secret into Supabase Edge Function secrets,
              4) deploy the <span className="font-mono">push-sender</span> function from the repo
              (<span className="font-mono">supabase/functions/push-sender</span>), 5) schedule the cron in the SQL.
            </p>
            <p className="mt-3 rounded-xl bg-emerald-50 px-3.5 py-2.5 text-sm font-semibold text-emerald-900">
              {settings.vapidPublicKey ? "✅ VAPID public key is set — fans who sign in will see the Enable Notifications prompt." : "⚠️ No VAPID public key yet — generate keys below to switch push on."}
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <button type="button" className="rounded-full bg-[#0a3d2a] px-4 py-2 text-sm font-bold text-white"
                onClick={() => {
                  void (async () => {
                    try {
                      const pair = await window.crypto.subtle.generateKey(
                        { name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"],
                      );
                      const rawPub = new Uint8Array(await window.crypto.subtle.exportKey("raw", pair.publicKey));
                      const jwk = await window.crypto.subtle.exportKey("jwk", pair.privateKey);
                      const b64 = (bytes: Uint8Array) => window.btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
                      const pub = b64(rawPub);
                      onSettings({ ...settings, vapidPublicKey: pub });
                      setVapidPrivateOnce(String(jwk.d ?? ""));
                      setPushSetupNotice("Keys generated. Copy the private key NOW into Supabase > Edge Functions > Secrets as VAPID_PRIVATE_KEY (and VAPID_PUBLIC_KEY = the public key below). It is shown once here and never saved on the site.");
                    } catch { setPushSetupNotice("Key generation failed in this browser — try Chrome on desktop."); }
                  })();
                }}>
                🔑 Generate VAPID keys
              </button>
            </div>
            {settings.vapidPublicKey ? (
              <label className="mt-4 block text-sm font-bold text-zinc-700">VAPID public key (safe to share)
                <input readOnly value={settings.vapidPublicKey} className={`${inputCls} mt-1 font-mono text-xs`} onFocus={(e) => e.target.select()} />
              </label>
            ) : null}
            {vapidPrivateOnce ? (
              <label className="mt-3 block text-sm font-bold text-red-700">VAPID private key — copy once into Supabase secrets, never share
                <textarea readOnly value={vapidPrivateOnce} rows={2} className={`${inputCls} mt-1 font-mono text-xs`} onFocus={(e) => e.target.select()} />
              </label>
            ) : null}
            {pushSetupNotice ? <p className="mt-3 text-sm font-semibold text-zinc-600">{pushSetupNotice}</p> : null}
            <label className="mt-4 block text-sm font-bold text-zinc-700">Supabase SQL (tables + cron)
              <textarea readOnly value={PUSH_SQL} rows={14} className={`${inputCls} mt-1 font-mono text-xs`} />
            </label>
            <button type="button" className="mt-2 rounded-full bg-zinc-900 px-4 py-2 text-sm font-bold text-white"
              onClick={() => void navigator.clipboard?.writeText(PUSH_SQL).then(() => setPushSetupNotice("SQL copied — paste it in Supabase > SQL Editor and run."))}>
              Copy SQL
            </button>
          </div>
        ) : tab === "ads" ? (
          <div className="grid gap-4 lg:grid-cols-2">
            <div className={cardCls}>
              <p className="text-lg font-extrabold text-zinc-800">💰 Ads — add or change anytime</p>
              <p className="mt-1 text-sm leading-relaxed text-zinc-500">
                Changes save and sync to every visitor automatically. Add your AdSense ID when Google
                approves you, or put your own advert (banner picture + link) below.
              </p>
              <label className="mt-4 flex items-center gap-2 text-sm font-bold text-zinc-700">
                <input
                  type="checkbox"
                  checked={settings.adsEnabled !== false}
                  onChange={(e) => onSettings({ ...settings, adsEnabled: e.target.checked })}
                  className="h-5 w-5 accent-emerald-600"
                />
                Show ad slots (labelled “Advertisement”)
              </label>
              <label className="mt-4 block text-sm font-bold text-zinc-700">
                Google AdSense publisher ID
                <input
                  value={settings.adsensePublisherId ?? ""}
                  onChange={(e) => onSettings({ ...settings, adsensePublisherId: e.target.value })}
                  placeholder="ca-pub-1234567890123456"
                  className={`${inputCls} mt-1.5`}
                />
              </label>
              <p className="mt-4 text-sm font-extrabold text-zinc-800">Your own advert / affiliate banner</p>
              <label className="mt-3 block text-sm font-bold text-zinc-700">
                Advert link (where visitors go when they tap)
                <input
                  value={settings.affiliateLink ?? ""}
                  onChange={(e) => onSettings({ ...settings, affiliateLink: e.target.value })}
                  placeholder="https://partner.example/?ref=footgoal"
                  className={`${inputCls} mt-1.5`}
                />
              </label>
              <label className="mt-3 block text-sm font-bold text-zinc-700">
                Banner picture URL (optional)
                <input
                  value={settings.affiliateBannerImageUrl ?? ""}
                  onChange={(e) => onSettings({ ...settings, affiliateBannerImageUrl: e.target.value })}
                  placeholder="https://example.com/banner.jpg"
                  className={`${inputCls} mt-1.5`}
                />
              </label>
              <label className="mt-3 block text-sm font-bold text-zinc-700">
                Banner text (optional if picture is set)
                <input
                  value={settings.affiliateBannerText ?? ""}
                  onChange={(e) => onSettings({ ...settings, affiliateBannerText: e.target.value })}
                  placeholder="e.g. 🔥 Bet on tonight's big match — join here"
                  className={`${inputCls} mt-1.5`}
                />
              </label>
              <button
                type="button"
                className="mt-4 rounded-full bg-[#0a3d2a] px-5 py-2.5 font-extrabold text-white hover:bg-emerald-800"
                onClick={() => {
                  onSettings({ ...settings });
                  setNotice("Ads saved and syncing to every visitor via Supabase.");
                }}
              >
                Save ads
              </button>
              <p className="mt-3 text-xs leading-relaxed text-zinc-400">
                Your own banner shows in the in-feed slot (and everywhere until AdSense is added).
                With nothing set, slots show the default 1xBet / FOOTGOAL WhatsApp banners. Never click your own ads.
              </p>
            </div>
            <div className={cardCls}>
              <p className="font-extrabold text-zinc-800">Preview</p>
              <p className="mt-1 text-xs text-zinc-400">This is how your advert slot looks to visitors.</p>
              <div className="mt-3">
                {settings.adsEnabled === false ? (
                  <p className="rounded-xl bg-zinc-50 px-4 py-6 text-center text-sm font-bold text-zinc-400">
                    Ads are OFF — visitors see no ad slots.
                  </p>
                ) : (settings.affiliateLink ?? "").trim() &&
                  ((settings.affiliateBannerText ?? "").trim() ||
                    (settings.affiliateBannerImageUrl ?? "").trim()) ? (
                  <AdSlot variant="in-feed" settings={settings} />
                ) : (settings.adsensePublisherId ?? "").trim() ? (
                  <div className="overflow-hidden rounded-2xl border border-dashed border-zinc-300 bg-white px-4 py-3 text-center">
                    <p className="text-[10px] font-extrabold tracking-[0.2em] text-zinc-400 uppercase">Advertisement</p>
                    <p className="mt-2 rounded-xl bg-emerald-50 px-4 py-6 text-sm font-bold text-emerald-800">
                      ✅ Google AdSense is set ({(settings.adsensePublisherId ?? "").trim()}). Real
                      Google ads will show here for visitors.
                    </p>
                  </div>
                ) : (
                  <AdSlot variant="in-feed" settings={settings} />
                )}
              </div>
            </div>
          </div>
        ) : tab === "news" ? (
          <div className="grid gap-4 lg:grid-cols-2">
            <div className={cardCls}>
              <p className="font-extrabold text-zinc-800">{editingId ? "Edit news" : "Add your own FOOTGOAL news"}</p>
              <p className="mt-1 text-xs text-zinc-400">Your news appears first in the homepage News column, marked FOOTGOAL.</p>
              <div className="mt-3 space-y-3">
                <input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Headline *" className={inputCls} />
                <input value={form.image} onChange={(e) => setForm({ ...form, image: e.target.value })} placeholder="Image URL (optional)" className={inputCls} />
                <textarea value={form.excerpt} onChange={(e) => setForm({ ...form, excerpt: e.target.value })} placeholder="Short excerpt (optional)" rows={3} className={inputCls} />
                <input value={form.url} onChange={(e) => setForm({ ...form, url: e.target.value })} placeholder="Link URL (optional)" className={inputCls} />
                <input value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} placeholder="Category e.g. Transfers, NPFL" className={inputCls} />
                <div className="flex gap-2">
                  <button type="button" onClick={saveNews} className="rounded-full bg-emerald-600 px-5 py-2.5 font-extrabold text-white hover:bg-emerald-700">
                    {editingId ? "Save changes" : "Publish news"}
                  </button>
                  {editingId ? (
                    <button type="button" onClick={() => { setEditingId(null); setForm({ title: "", image: "", excerpt: "", url: "", category: "FOOTGOAL" }); }} className="rounded-full bg-zinc-100 px-5 py-2.5 font-bold text-zinc-700">
                      Cancel
                    </button>
                  ) : null}
                </div>
              </div>
            </div>
            <div className={`${cardCls} !p-0 overflow-hidden`}>
              <p className="border-b border-zinc-100 bg-zinc-50 px-5 py-3 font-extrabold text-zinc-800">
                Your news ({customNews.length})
              </p>
              {customNews.length === 0 ? (
                <p className="px-5 py-8 text-center text-sm text-zinc-400">No FOOTGOAL news yet. Add your first headline.</p>
              ) : (
                customNews.map((n) => (
                  <div key={n.id} className="flex gap-3 border-b border-zinc-50 px-5 py-3 last:border-b-0">
                    {n.image ? <img src={n.image} alt="" className="h-14 w-[72px] shrink-0 rounded-lg object-cover" loading="lazy" /> : null}
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-bold text-zinc-800">{n.title}</p>
                      <p className="text-xs text-zinc-400">{n.category || "FOOTGOAL"} · {timeAgo(n.createdAt)}</p>
                      <div className="mt-1.5 flex gap-3 text-xs font-bold">
                        <button type="button" className="text-emerald-700 hover:underline" onClick={() => { setEditingId(n.id); setForm({ title: n.title, image: n.image, excerpt: n.excerpt, url: n.url, category: n.category }); }}>
                          Edit
                        </button>
                        <button type="button" className="text-red-600 hover:underline" onClick={() => { onCustomNews(customNews.filter((x) => x.id !== n.id)); setNotice("News deleted."); }}>
                          Delete
                        </button>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        ) : tab === "transfers" ? (
          <div className="grid gap-4 lg:grid-cols-2">
            <div className={cardCls}>
              <p className="font-extrabold text-zinc-800">{editingTransferId ? "Edit confirmed transfer" : "Add confirmed transfer"}</p>
              <p className="mt-1 text-xs text-zinc-400">
                Confirmed deals show in the league Transfers tab, grouped by club In/Out. Rumours come
                from the news feed automatically.
              </p>
              <div className="mt-3 space-y-3">
                <input value={tForm.player} onChange={(e) => setTForm({ ...tForm, player: e.target.value })} placeholder="Player name *" className={inputCls} />
                <div className="grid grid-cols-2 gap-3">
                  <input value={tForm.from} onChange={(e) => setTForm({ ...tForm, from: e.target.value })} placeholder="From club" className={inputCls} />
                  <input value={tForm.to} onChange={(e) => setTForm({ ...tForm, to: e.target.value })} placeholder="To club" className={inputCls} />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <input value={tForm.fee} onChange={(e) => setTForm({ ...tForm, fee: e.target.value })} placeholder="Fee e.g. £50m (optional)" className={inputCls} />
                  <select value={tForm.type} onChange={(e) => setTForm({ ...tForm, type: e.target.value as Transfer["type"] })} className={inputCls}>
                    <option value="Permanent">Permanent</option>
                    <option value="Loan">Loan</option>
                    <option value="Free">Free</option>
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <input type="date" value={tForm.date} onChange={(e) => setTForm({ ...tForm, date: e.target.value })} className={inputCls} />
                  <select value={tForm.league} onChange={(e) => setTForm({ ...tForm, league: e.target.value })} className={inputCls}>
                    <option value="all">All leagues</option>
                    {LEAGUES.map((l) => (
                      <option key={l.code} value={l.code}>{l.name}</option>
                    ))}
                  </select>
                </div>
                <div className="flex gap-2">
                  <button type="button" onClick={saveTransfer} className="rounded-full bg-emerald-600 px-5 py-2.5 font-extrabold text-white hover:bg-emerald-700">
                    {editingTransferId ? "Save changes" : "Add confirmed transfer"}
                  </button>
                  {editingTransferId ? (
                    <button type="button" onClick={() => { setEditingTransferId(null); setTForm({ player: "", from: "", to: "", fee: "", type: "Permanent", date: new Date().toISOString().slice(0, 10), league: "eng.1" }); }} className="rounded-full bg-zinc-100 px-5 py-2.5 font-bold text-zinc-700">
                      Cancel
                    </button>
                  ) : null}
                </div>
              </div>
            </div>
            <div className={`${cardCls} !p-0 overflow-hidden`}>
              <p className="border-b border-zinc-100 bg-zinc-50 px-5 py-3 font-extrabold text-zinc-800">
                Confirmed transfers ({transfers.length})
              </p>
              {transfers.length === 0 ? (
                <p className="px-5 py-8 text-center text-sm text-zinc-400">
                  No confirmed transfers yet. Add the first done deal.
                </p>
              ) : (
                transfers.map((t) => (
                  <div key={t.id} className="border-b border-zinc-50 px-5 py-3 last:border-b-0">
                    <p className="text-sm font-extrabold text-zinc-900">
                      {t.player} <span className="font-semibold text-zinc-500">{t.from || "Free agent"} → {t.to || "Released"}</span>
                    </p>
                    <p className="text-xs text-zinc-400">
                      {t.type}{t.fee ? ` · ${t.fee}` : ""}{t.date ? ` · ${t.date}` : ""} · {t.league === "all" ? "All leagues" : leagueOf(t.league as LeagueCode).name}
                    </p>
                    <div className="mt-1.5 flex gap-3 text-xs font-bold">
                      <button type="button" className="text-emerald-700 hover:underline" onClick={() => { setEditingTransferId(t.id); setTForm({ player: t.player, from: t.from, to: t.to, fee: t.fee, type: t.type, date: t.date, league: t.league }); }}>
                        Edit
                      </button>
                      <button type="button" className="text-red-600 hover:underline" onClick={() => { saveTransfers(transfers.filter((x) => x.id !== t.id)); setNotice("Transfer deleted."); }}>
                        Delete
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        ) : tab === "banner" ? (
          <div className={cardCls}>
            <p className="font-extrabold text-zinc-800">Announcement banner</p>
            <p className="mt-1 text-xs text-zinc-400">Shows under the header on the homepage when switched on.</p>
            <textarea
              value={announcement.text}
              onChange={(e) => onAnnouncement({ ...announcement, text: e.target.value })}
              placeholder="e.g. 🔥 Big match tonight 9pm — follow live on FOOTGOAL!"
              rows={2}
              className={`${inputCls} mt-3`}
            />
            <div className="mt-3 flex flex-wrap items-center gap-4">
              <label className="flex items-center gap-2 text-sm font-bold text-zinc-700">
                <input type="checkbox" checked={announcement.on} onChange={(e) => onAnnouncement({ ...announcement, on: e.target.checked })} className="h-5 w-5 accent-emerald-600" />
                Banner ON
              </label>
              <label className="flex items-center gap-2 text-sm font-bold text-zinc-700">
                Color
                <input type="color" value={announcement.color} onChange={(e) => onAnnouncement({ ...announcement, color: e.target.value })} className="h-9 w-14 cursor-pointer rounded border border-zinc-200" />
              </label>
            </div>
            {announcement.text ? (
              <p className="mt-4 rounded-xl px-4 py-3 text-center text-sm font-extrabold text-white" style={{ backgroundColor: announcement.color }}>
                {announcement.text}
              </p>
            ) : null}
          </div>
        ) : tab === "settings" ? (
          <div className="grid gap-4 lg:grid-cols-2">
            <div className={cardCls}>
              <p className="font-extrabold text-zinc-800">Site settings</p>
              <label className="mt-4 block text-sm font-bold text-zinc-700">
                Live refresh (when a match is live)
                <select
                  value={settings.liveRefreshSeconds ?? 1}
                  onChange={(e) => onSettings({ ...settings, liveRefreshSeconds: Number(e.target.value), refreshSeconds: Number(e.target.value) })}
                  className={`${inputCls} mt-1.5`}
                >
                  {[1, 5, 10, 20, 30].map((s) => (
                    <option key={s} value={s}>{s} second{s === 1 ? " (fastest)" : "s"}</option>
                  ))}
                </select>
              </label>
              <label className="mt-4 flex items-center gap-2 text-sm font-bold text-zinc-700">
                <input
                  type="checkbox"
                  checked={settings.soundDefault}
                  onChange={(e) => onSettings({ ...settings, soundDefault: e.target.checked })}
                  className="h-5 w-5 accent-emerald-600"
                />
                Goal sound ON by default
              </label>
              <p className="mt-4 text-sm font-extrabold text-zinc-800">Goal sound (default for visitors)</p>
              <div className="mt-2 space-y-1.5">
                {GOAL_SOUNDS.map((gs) => (
                  <div key={gs.id} className="flex items-center gap-2.5 rounded-xl bg-zinc-50 px-3.5 py-2">
                    <label className="flex flex-1 cursor-pointer items-center gap-2.5 text-sm font-semibold text-zinc-700">
                      <input
                        type="radio"
                        name="goal-sound"
                        checked={(settings.goalSound ?? 1) === gs.id}
                        onChange={() => onSettings({ ...settings, goalSound: gs.id })}
                        className="h-5 w-5 accent-emerald-600"
                      />
                      {gs.icon} {gs.id}. {gs.name}
                    </label>
                    <button type="button" onClick={() => testGoalSound(gs.id)} className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-extrabold text-white hover:bg-emerald-500">🔊 Test</button>
                  </div>
                ))}
              </div>
              <p className="mt-5 text-sm font-extrabold text-zinc-800">💰 Monetization</p>
              <label className="mt-3 flex items-center gap-2 text-sm font-bold text-zinc-700">
                <input
                  type="checkbox"
                  checked={settings.adsEnabled !== false}
                  onChange={(e) => onSettings({ ...settings, adsEnabled: e.target.checked })}
                  className="h-5 w-5 accent-emerald-600"
                />
                Show ad slots (labelled “Advertisement”)
              </label>
              <label className="mt-3 block text-sm font-bold text-zinc-700">
                Google AdSense publisher ID
                <input
                  value={settings.adsensePublisherId ?? ""}
                  onChange={(e) => onSettings({ ...settings, adsensePublisherId: e.target.value })}
                  placeholder="ca-pub-1234567890123456"
                  className={`${inputCls} mt-1.5`}
                />
              </label>
              <label className="mt-3 block text-sm font-bold text-zinc-700">
                Affiliate link
                <input
                  value={settings.affiliateLink ?? ""}
                  onChange={(e) => onSettings({ ...settings, affiliateLink: e.target.value })}
                  placeholder="https://partner.example/?ref=footgoal"
                  className={`${inputCls} mt-1.5`}
                />
              </label>
              <label className="mt-3 block text-sm font-bold text-zinc-700">
                Affiliate banner picture URL
                <input
                  value={settings.affiliateBannerImageUrl ?? ""}
                  onChange={(e) => onSettings({ ...settings, affiliateBannerImageUrl: e.target.value })}
                  placeholder="https://example.com/banner.jpg"
                  className={`${inputCls} mt-1.5`}
                />
              </label>
              <label className="mt-3 block text-sm font-bold text-zinc-700">
                Affiliate banner text
                <input
                  value={settings.affiliateBannerText ?? ""}
                  onChange={(e) => onSettings({ ...settings, affiliateBannerText: e.target.value })}
                  placeholder="e.g. 🔥 Bet on tonight's big match — join here"
                  className={`${inputCls} mt-1.5`}
                />
              </label>
              <p className="mt-2 text-xs leading-relaxed text-zinc-400">
                Saved automatically and synced to every visitor via Supabase. Until an AdSense ID
                or affiliate banner is added, slots show the default 1xBet / FOOTGOAL WhatsApp banners
                placeholder. The in-feed slot prefers the affiliate banner. Never click your own
                ads.
              </p>
              <p className="mt-5 text-sm font-extrabold text-zinc-800">Leagues on homepage</p>
              <div className="mt-2 space-y-1.5">
                {LEAGUES.map((l) => {
                  const enabled = !settings.disabledLeagues.includes(l.code);
                  return (
                    <label key={l.code} className="flex items-center gap-2.5 rounded-xl bg-zinc-50 px-3.5 py-2 text-sm font-semibold text-zinc-700">
                      <input
                        type="checkbox"
                        checked={enabled}
                        onChange={(e) => {
                          if (!e.target.checked && enabledCount <= 1) {
                            setNotice("Keep at least one league on.");
                            return;
                          }
                          onSettings({
                            ...settings,
                            disabledLeagues: e.target.checked
                              ? settings.disabledLeagues.filter((c) => c !== l.code)
                              : [...settings.disabledLeagues, l.code],
                          });
                        }}
                        className="h-5 w-5 accent-emerald-600"
                      />
                      <span>{l.flag} {l.name}</span>
                      <span className="text-xs font-normal text-zinc-400">{l.country}</span>
                    </label>
                  );
                })}
              </div>
            </div>
            <div className={cardCls}>
              <p className="font-extrabold text-zinc-800">Change admin password</p>
              {!pwChanged ? (
                <p className="mt-2 rounded-xl bg-amber-50 px-3.5 py-2.5 text-sm font-semibold text-amber-800">
                  You are still using the default password. Change it now.
                </p>
              ) : null}
              <div className="mt-3 space-y-3">
                <input type="password" value={pwForm.current} onChange={(e) => setPwForm({ ...pwForm, current: e.target.value })} placeholder="Current password" className={inputCls} />
                <input type="password" value={pwForm.next} onChange={(e) => setPwForm({ ...pwForm, next: e.target.value })} placeholder="New password (min 6 characters)" className={inputCls} />
                <input type="password" value={pwForm.confirm} onChange={(e) => setPwForm({ ...pwForm, confirm: e.target.value })} placeholder="Repeat new password" className={inputCls} />
                <button
                  type="button"
                  onClick={() => {
                    if (hashPassword(pwForm.current) !== storedHash()) setNotice("Current password is wrong.");
                    else if (pwForm.next.length < 6) setNotice("New password must be at least 6 characters.");
                    else if (pwForm.next !== pwForm.confirm) setNotice("New passwords do not match.");
                    else {
                      const newHash = hashPassword(pwForm.next);
                      try {
                        window.localStorage.setItem(KEY_PW_HASH, newHash);
                      } catch {
                        /* ignore */
                      }
                      // Sync the hash via Supabase site_settings so the new
                      // password works on phone, computer, everywhere.
                      onSettings({ ...settings, adminPasswordHash: newHash });
                      setPwForm({ current: "", next: "", confirm: "" });
                      setNotice("Admin password changed and synced — use it on every device. Keep it safe — there is no email reset yet.");
                    }
                  }}
                  className="rounded-full bg-[#0a3d2a] px-5 py-2.5 font-extrabold text-white hover:bg-emerald-800"
                >
                  Change password
                </button>
              </div>
            </div>
          </div>
        ) : tab === "newsletter" ? (
          <div className={`${cardCls} !p-0 overflow-hidden`}>
            <div className="flex flex-wrap items-center gap-2 border-b border-zinc-100 bg-zinc-50 px-5 py-3">
              <p className="flex-1 font-extrabold text-zinc-800">Newsletter subscribers ({subscribers.length})</p>
              <button
                type="button"
                className="rounded-full bg-zinc-900 px-4 py-1.5 text-xs font-bold text-white"
                onClick={() => {
                  void navigator.clipboard?.writeText(subscribers.join("\n")).then(
                    () => setNotice("All emails copied."),
                    () => setNotice("Copy failed on this browser."),
                  );
                }}
              >
                Copy all
              </button>
              <button
                type="button"
                className="rounded-full bg-emerald-600 px-4 py-1.5 text-xs font-bold text-white"
                onClick={() => downloadFile("footgoal-newsletter.csv", `email\n${subscribers.join("\n")}`, "text/csv")}
              >
                Export CSV
              </button>
            </div>
            <p className="px-5 pt-3 text-xs text-zinc-400">
              These are sign-ups saved on this device from the footer newsletter form.
            </p>
            {subscribers.length === 0 ? (
              <p className="px-5 py-8 text-center text-sm text-zinc-400">No subscribers yet on this device.</p>
            ) : (
              subscribers.map((email) => (
                <div key={email} className="flex items-center gap-3 border-b border-zinc-50 px-5 py-2.5 text-sm last:border-b-0">
                  <span className="min-w-0 flex-1 truncate font-medium text-zinc-700">{email}</span>
                  <button type="button" className="text-xs font-bold text-red-600 hover:underline" onClick={() => saveSubscribers(subscribers.filter((x) => x !== email))}>
                    Delete
                  </button>
                </div>
              ))
            )}
          </div>
        ) : (
          <div className={cardCls}>
            <p className="font-extrabold text-zinc-800">Backup &amp; restore</p>
            <p className="mt-1 text-sm leading-relaxed text-zinc-500">
              Download all admin data (your news, transfers, announcement, settings, newsletter list and password
              hash) as one JSON file. Import it on another device to carry your setup over.
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <button type="button" onClick={exportBackup} className="rounded-full bg-emerald-600 px-5 py-2.5 font-extrabold text-white hover:bg-emerald-700">
                ⬇ Export backup JSON
              </button>
              <label className="cursor-pointer rounded-full bg-zinc-100 px-5 py-2.5 font-bold text-zinc-700 hover:bg-zinc-200">
                ⬆ Import backup
                <input
                  type="file"
                  accept="application/json,.json"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) importBackup(f);
                    e.target.value = "";
                  }}
                />
              </label>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

/* Refresh-stays routing: the current view lives in the URL hash
   (#/match/eng.1/401…/lineup, #/league/eng.1/table, #/team?…,
   #/news?nt=top, #/matches?date=…&filter=live) plus sessionStorage,
   so reload restores the same page and Back/Forward work. Admin
   (#money/#admin, /money) and Gmail OAuth (#access_token=…) hashes
   are never touched by this. */
type RouteState = {
  day: string; filter: Filter; focusLeague: LeagueCode | null;
  newsTab: "foryou" | "latest" | "top" | "rumours";
  mobileView: "matches" | "leagues" | "news";
  page: InfoPageKey | null;
  leaguePage: { code: LeagueCode; tab: LeagueTab } | null;
  matchPage: Match | null; matchTab: MatchTab;
  teamPage: TeamRef | null; playerPage: PlayerRef | null;
  articlePage: ArticlePage | null;
};
const ROUTE_KEY = "footgoal-route-v1";
const LEAGUE_TAB_KEYS: LeagueTab[] = ["overview", "table", "fixtures", "players", "teams", "transfers", "seasons", "news"];
const MATCH_TAB_KEYS: MatchTab[] = ["facts", "commentary", "lineup", "table", "stats", "h2h"];
const FILTER_KEYS: Filter[] = ["all", "live", "finished", "upcoming", "favorites", "following", "ontv"];
function dateKey(d: Date): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
function isSpecialLocation(): boolean {
  try {
    const h = window.location.hash;
    return window.location.pathname === "/money" || window.location.pathname === "/money/"
      || h === "#money" || h === "#admin"
      || /(?:^#|&)access_token=/.test(h) || /(?:^#|&)error(_description)?=/.test(h);
  } catch { return false; }
}
function serializeRoute(r: RouteState, todayKey: string): string {
  const q = new URLSearchParams();
  if (r.day && r.day !== todayKey) q.set("date", r.day);
  if (r.filter !== "all") q.set("filter", r.filter);
  if (r.focusLeague) q.set("league", r.focusLeague);
  if (r.newsTab !== "foryou") q.set("nt", r.newsTab);
  let path = "/matches";
  if (r.articlePage) {
    const a = r.articlePage.article;
    path = `/article/${encodeURIComponent(a.id)}`;
    q.set("h", articleHeadline(a).slice(0, 300));
    if (articleDescription(a)) q.set("d", articleDescription(a).slice(0, 600));
    if (a.image) q.set("img", a.image.slice(0, 500));
    if (a.published) q.set("pub", a.published.slice(0, 40));
    if (articleCategory(a)) q.set("cat", articleCategory(a).slice(0, 80));
    if (articleAuthor(a)) q.set("auth", articleAuthor(a).slice(0, 80));
    if (a.source) q.set("src", a.source.slice(0, 40));
  } else if (r.playerPage) {
    path = "/player";
    if (r.playerPage.id) q.set("id", r.playerPage.id);
    q.set("name", r.playerPage.name);
    if (r.playerPage.team) q.set("team", r.playerPage.team);
    if (r.playerPage.league) q.set("pl", r.playerPage.league);
  } else if (r.teamPage) {
    path = "/team";
    if (r.teamPage.id) q.set("id", r.teamPage.id);
    q.set("name", r.teamPage.name);
    if (r.teamPage.logo) q.set("logo", r.teamPage.logo);
    q.set("tl", r.teamPage.league);
  } else if (r.matchPage) {
    const eventId = r.matchPage.eventId ?? r.matchPage.id.replace(`${r.matchPage.league}-`, "");
    path = `/match/${r.matchPage.league}/${encodeURIComponent(eventId)}/${r.matchTab}`;
    q.set("md", r.matchPage.date);
    q.set("home", r.matchPage.home.name);
    q.set("away", r.matchPage.away.name);
    if (r.matchPage.home.id) q.set("hid", r.matchPage.home.id);
    if (r.matchPage.away.id) q.set("aid", r.matchPage.away.id);
    if (r.matchPage.home.logo) q.set("hlogo", r.matchPage.home.logo);
    if (r.matchPage.away.logo) q.set("alogo", r.matchPage.away.logo);
    if (r.matchPage.home.score) q.set("hs", r.matchPage.home.score);
    if (r.matchPage.away.score) q.set("as", r.matchPage.away.score);
    if (r.matchPage.venue) q.set("venue", r.matchPage.venue);
  } else if (r.leaguePage) {
    path = `/league/${r.leaguePage.code}/${r.leaguePage.tab}`;
  } else if (r.page) {
    path = `/page/${r.page}`;
  } else if (r.mobileView === "news") {
    path = "/news";
  } else if (r.mobileView === "leagues") {
    path = "/leagues";
  }
  const qs = q.toString();
  return `#${path}${qs ? `?${qs}` : ""}`;
}
function parseRoute(hash: string, todayKey: string, storedMatch?: Match | null, storedArticle?: ArticlePage | null): RouteState | null {
  if (!hash.startsWith("#/")) return null;
  const [rawPath, rawQuery = ""] = hash.slice(1).split("?");
  const parts = rawPath.split("/").filter(Boolean).map((x) => { try { return decodeURIComponent(x); } catch { return x; } });
  const q = new URLSearchParams(rawQuery);
  const cap = (v: string | null, n = 120) => (v ? v.slice(0, n) : "");
  const date = q.get("date");
  const r: RouteState = {
    day: date && /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : todayKey,
    filter: FILTER_KEYS.includes(q.get("filter") as Filter) ? (q.get("filter") as Filter) : "all",
    focusLeague: LEAGUES.some((l) => l.code === q.get("league")) ? q.get("league") : null,
    newsTab: (["foryou", "latest", "top", "rumours"].includes(q.get("nt") ?? "") ? q.get("nt") : "foryou") as RouteState["newsTab"],
    mobileView: "matches", page: null, leaguePage: null,
    matchPage: null, matchTab: "facts", teamPage: null, playerPage: null, articlePage: null,
  };
  const kind = parts[0] ?? "matches";
  if (kind === "article" && parts[1]) {
    const id = parts[1].slice(0, 200);
    r.mobileView = "news";
    r.articlePage = storedArticle && storedArticle.article.id === id ? storedArticle : {
      article: {
        id,
        headline: cleanNewsText(cap(q.get("h"), 300)) || "Football news",
        description: cleanNewsText(cap(q.get("d"), 600)),
        image: cap(q.get("img"), 500) || undefined,
        published: cap(q.get("pub"), 40),
        url: "",
        category: cleanNewsText(cap(q.get("cat"), 80)) || undefined,
        author: cleanNewsText(cap(q.get("auth"), 80)) || undefined,
        source: cap(q.get("src"), 40) || undefined,
      },
      pool: [],
    };
  } else if (kind === "player" && cap(q.get("name"))) {
    r.playerPage = { id: cap(q.get("id"), 40) || undefined, name: cap(q.get("name")), team: cap(q.get("team")) || undefined, league: LEAGUES.some((l) => l.code === q.get("pl")) ? (q.get("pl") as LeagueCode) : undefined };
  } else if (kind === "team" && cap(q.get("name"))) {
    r.teamPage = { id: cap(q.get("id"), 40) || undefined, name: cap(q.get("name")), logo: cap(q.get("logo"), 500) || undefined, league: LEAGUES.some((l) => l.code === q.get("tl")) ? (q.get("tl") as LeagueCode) : "eng.1" };
  } else if (kind === "match" && LEAGUES.some((l) => l.code === parts[1]) && parts[2]) {
    const league = parts[1] as LeagueCode;
    const eventId = parts[2].slice(0, 40);
    r.matchTab = MATCH_TAB_KEYS.includes(parts[3] as MatchTab) ? (parts[3] as MatchTab) : "facts";
    r.matchPage = storedMatch && storedMatch.id === `${league}-${eventId}` ? storedMatch : {
      id: `${league}-${eventId}`, eventId, league,
      date: cap(q.get("md"), 40) || new Date().toISOString(),
      state: "pre", detail: "",
      home: { id: cap(q.get("hid"), 40) || undefined, name: cap(q.get("home")) || "Home", logo: cap(q.get("hlogo"), 500) || undefined, score: cap(q.get("hs"), 10) || undefined },
      away: { id: cap(q.get("aid"), 40) || undefined, name: cap(q.get("away")) || "Away", logo: cap(q.get("alogo"), 500) || undefined, score: cap(q.get("as"), 10) || undefined },
      venue: cap(q.get("venue")) || undefined,
      goals: [], yellowCards: [], redCards: [],
    };
  } else if (kind === "league" && LEAGUES.some((l) => l.code === parts[1])) {
    r.leaguePage = { code: parts[1] as LeagueCode, tab: LEAGUE_TAB_KEYS.includes(parts[2] as LeagueTab) ? (parts[2] as LeagueTab) : "overview" };
  } else if (kind === "page" && ["about", "contact", "privacy", "terms"].includes(parts[1] ?? "")) {
    r.page = parts[1] as InfoPageKey;
  } else if (kind === "news") {
    r.mobileView = "news";
  } else if (kind === "leagues") {
    r.mobileView = "leagues";
  } else if (kind !== "matches") {
    return null;
  }
  return r;
}

export function FootGoal() {
  const [today] = useState<Date>(() => new Date());
  const [day, setDay] = useState<Date>(() => new Date());
  const [dateWindow, setDateWindow] = useState(0);
  const [calOpen, setCalOpen] = useState(false);
  const [calMonth, setCalMonth] = useState<Date>(() => { const n=new Date(); return new Date(n.getFullYear(), n.getMonth(), 1); });
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");
  const [focusLeague, setFocusLeague] = useState<LeagueCode | null>(null);
  const [byLeague, setByLeague] = useState<Partial<Record<LeagueCode, Match[]>>>({});
  const [standings, setStandings] = useState<Partial<Record<LeagueCode, Row[]>>>({});
  const [scorers, setScorers] = useState<Scorer[]>([]);
  const homeScorers = useScorerTeams(scorers);
  const [scorerPics, setScorerPics] = useState<Record<string, string>>({});
  const [favorites, setFavorites] = useState<string[]>([]);
  const [favTeams, setFavTeams] = useState<FavTeam[]>([]);
  const [favNotice, setFavNotice] = useState("");
  const favTeamsRef = useRef<FavTeam[]>([]);
  favTeamsRef.current = favTeams;
  const favProfileReadyRef = useRef(false);
  const [loading, setLoading] = useState(true);
  const [bootDone, setBootDone] = useState(false);
  useEffect(() => { const t = window.setTimeout(() => setBootDone(true), 1400); return () => window.clearTimeout(t); }, []);
  const [error, setError] = useState("");
  const [updated, setUpdated] = useState("");
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [flashIds, setFlashIds] = useState<string[]>([]);
  const [news, setNews] = useState<Article[]>([]);
  const [leaguePage, setLeaguePage] = useState<{ code: LeagueCode; tab: LeagueTab } | null>(null);
  const [matchPage, setMatchPage] = useState<Match | null>(null);
  const [followedMatches, setFollowedMatches] = useState<Match[]>([]);
  const [info, setInfo] = useState<string | null>(null);
  const [page, setPage] = useState<InfoPageKey | null>(null);
  const [newsletterEmail, setNewsletterEmail] = useState("");
  const [newsletterDone, setNewsletterDone] = useState(false);
  const [soundOn, setSoundOn] = useState(true);
  const [visitorGoalSound, setVisitorGoalSound] = useState<number | null>(null);
  const [notifSounds, setNotifSounds] = useState<Record<NotifEvent, number>>(DEFAULT_NOTIF_SOUNDS);
  const [notifEnabled, setNotifEnabled] = useState<Record<NotifEvent, boolean>>(DEFAULT_NOTIF_ENABLED);
  const [notifOpen, setNotifOpen] = useState(false);
  const [pushOn, setPushOn] = useState(false);
  const [pushNotice, setPushNotice] = useState("");
  const [pushPromptDismissed, setPushPromptDismissed] = useState(true);
  const [onboardStep, setOnboardStep] = useState<0 | 1 | 2>(0);
  const [showAdmin, setShowAdmin] = useState(false);
  const [customNews, setCustomNews] = useState<CustomNews[]>([]);
  const [announcement, setAnnouncement] = useState<Announcement>(DEFAULT_ANNOUNCEMENT);
  const [settings, setSettings] = useState<SiteSettings>(DEFAULT_SETTINGS);
  const effectiveGoalSound = visitorGoalSound ?? settings.goalSound ?? 1;
  const enabledLeagues = useMemo(
    () => LEAGUES.filter((l) => l.top && !settings.disabledLeagues.includes(l.code)),
    [settings.disabledLeagues],
  );
  const [notifPerm, setNotifPerm] = useState<string>("default");
  const [installPrompt, setInstallPrompt] = useState<{
    prompt: () => Promise<void>;
    userChoice: Promise<{ outcome: string }>;
  } | null>(null);
  const [appInstalled, setAppInstalled] = useState(false);
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const isGmailAdmin = isAdminEmail(authUser?.email);
  const [authNotice, setAuthNotice] = useState("");
  const [emailCodeEmail, setEmailCodeEmail] = useState("");
  const [emailCode, setEmailCode] = useState("");
  const [emailCodeSent, setEmailCodeSent] = useState(false);
  const [emailCodeBusy, setEmailCodeBusy] = useState(false);
  const [emailCodeMsg, setEmailCodeMsg] = useState("");
  const [googleOpening, setGoogleOpening] = useState(false);
  const [mobileView, setMobileView] = useState<"matches" | "leagues" | "news">("matches");
  const [moreOpen, setMoreOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [newsTab, setNewsTab] = useState<"foryou" | "latest" | "top" | "rumours">("foryou");
  const [teamPage, setTeamPage] = useState<TeamRef | null>(null);
  const [playerPage, setPlayerPage] = useState<PlayerRef | null>(null);
  const [articlePage, setArticlePage] = useState<ArticlePage | null>(null);
  const [matchTab, setMatchTab] = useState<MatchTab>("facts");
  const [routeReady, setRouteReady] = useState(false);
  const routeFirstSyncRef = useRef(true);
  const routeApplyingRef = useRef(false);
  const routeLastRef = useRef("");
  const routeCanBackRef = useRef(false);
  const [leagueQuery, setLeagueQuery] = useState("");
  const [topLeaguesOpen, setTopLeaguesOpen] = useState(true);
  const [mobileLeaguesOpen, setMobileLeaguesOpen] = useState(true);
  const [newsOpen, setNewsOpen] = useState(true);
  const [searchResults, setSearchResults] = useState<{ id: string; name: string; type: string; league?: string }[]>([]);
  const [searchPics, setSearchPics] = useState<Record<string, string>>({});
  useEffect(() => { const names = searchResults.filter((r) => r.type === "athlete").map((r) => r.name); if (names.length) void fetchWikiPics(names).then((f) => setSearchPics((prev) => ({ ...prev, ...f }))).catch(() => {}); }, [searchResults]);
  // Read the saved choice on the FIRST render (not in an effect after
  // paint) so a refresh stays in the mode the user left it in — dark
  // stays dark, light stays light, no flash/reset to light.
  const [prefs, setPrefs] = useState<FootgoalPrefs>(() => loadPrefs());
  const [systemDark, setSystemDark] = useState<boolean>(() => { try { return window.matchMedia("(prefers-color-scheme: dark)").matches; } catch { return false; } });
  const [homeQuery, setHomeQuery] = useState("");
  const [collapsedLeagues, setCollapsedLeagues] = useState<string[]>(() => { try { return JSON.parse(window.localStorage.getItem("footgoal-collapsed-leagues") ?? "[]") as string[]; } catch { return []; } });
  const [sortByTime, setSortByTime] = useState(false);
  const [newsShowAll, setNewsShowAll] = useState(false);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  useEffect(() => {
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const apply = () => setSystemDark(mq.matches);
    apply();
    mq.addEventListener?.("change", apply);
    return () => mq.removeEventListener?.("change", apply);
  }, []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setMenuOpen(true);
        window.setTimeout(() => searchInputRef.current?.focus(), 60);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  const effectiveDark = prefs.theme === "dark" || (prefs.theme === "system" && systemDark);
  useEffect(() => { applyThemeToDocument(effectiveDark); }, [effectiveDark]);
  const toggleCollapsed = (code: string) => setCollapsedLeagues((prev) => {
    const next = prev.includes(code) ? prev.filter((c) => c !== code) : [...prev, code];
    try { window.localStorage.setItem("footgoal-collapsed-leagues", JSON.stringify(next)); } catch { /* ignore */ }
    return next;
  });
  const updatePrefs = (patch: Partial<FootgoalPrefs>) => {
    setPrefs((prev) => {
      const next = { ...prev, ...patch };
      try { window.localStorage.setItem("footgoal-prefs", JSON.stringify(next)); } catch { /* ignore */ }
      return next;
    });
  };

  // Refresh-stays: restore the view from the hash (or sessionStorage
  // when returning from Gmail sign-in / opening /money), then keep the
  // hash + sessionStorage in sync so reload and Back stay put.
  const applyRoute = useCallback((r: RouteState) => {
    const [y, m, d] = r.day.split("-").map(Number);
    if (y && m && d) setDay(new Date(y, m - 1, d, 12));
    setFilter(r.filter);
    setFocusLeague(r.focusLeague);
    setNewsTab(r.newsTab);
    setMobileView(r.mobileView);
    setPage(r.page);
    setLeaguePage(r.leaguePage);
    setMatchPage(r.matchPage);
    setMatchTab(r.matchTab);
    setTeamPage(r.teamPage);
    setPlayerPage(r.playerPage);
    setArticlePage(r.articlePage);
    setMenuOpen(false);
    setMoreOpen(false);
  }, []);
  useEffect(() => {
    try {
      let stored: { hash?: string; match?: Match | null; articlePage?: ArticlePage | null } = {};
      try { stored = JSON.parse(window.sessionStorage.getItem(ROUTE_KEY) ?? "{}") as typeof stored; } catch { /* ignore */ }
      const todayKey = dateKey(new Date());
      const fromHash = isSpecialLocation() ? null : parseRoute(window.location.hash, todayKey, stored.match, stored.articlePage);
      const restored = fromHash ?? (stored.hash ? parseRoute(stored.hash, todayKey, stored.match, stored.articlePage) : null);
      if (restored) {
        routeApplyingRef.current = true;
        applyRoute(restored);
        routeLastRef.current = serializeRoute(restored, todayKey);
      }
    } catch { /* routing is best-effort; scores still work */ }
    setRouteReady(true);
    const onPop = () => {
      if (isSpecialLocation()) return;
      const hash = window.location.hash;
      if (hash && hash === routeLastRef.current) return;
      let stored: { match?: Match | null; articlePage?: ArticlePage | null } = {};
      try { stored = JSON.parse(window.sessionStorage.getItem(ROUTE_KEY) ?? "{}") as typeof stored; } catch { /* ignore */ }
      const todayKey = dateKey(new Date());
      const r = parseRoute(hash, todayKey, stored.match, stored.articlePage) ?? parseRoute("#/matches", todayKey);
      if (!r) return;
      routeApplyingRef.current = true;
      routeLastRef.current = hash || "#/matches";
      applyRoute(r);
      window.scrollTo({ top: 0 });
    };
    window.addEventListener("popstate", onPop);
    window.addEventListener("hashchange", onPop);
    return () => {
      window.removeEventListener("popstate", onPop);
      window.removeEventListener("hashchange", onPop);
    };
  }, [applyRoute]);
  useEffect(() => {
    if (!routeReady || showAdmin || isSpecialLocation()) return;
    const hash = serializeRoute({
      day: dateKey(day), filter, focusLeague, newsTab, mobileView, page,
      leaguePage, matchPage, matchTab, teamPage, playerPage, articlePage,
    }, dateKey(today));
    try {
      window.sessionStorage.setItem(ROUTE_KEY, JSON.stringify({ hash, match: matchPage, articlePage }));
    } catch { /* ignore */ }
    if (hash === window.location.hash) {
      routeLastRef.current = hash;
      routeApplyingRef.current = false;
      routeFirstSyncRef.current = false;
      return;
    }
    if (routeApplyingRef.current) {
      // State just came from the URL/session (restore or Back): align
      // the address bar without adding a history entry.
      routeApplyingRef.current = false;
      routeFirstSyncRef.current = false;
      routeLastRef.current = hash;
      try { window.history.replaceState(null, "", window.location.pathname + window.location.search + hash); } catch { /* ignore */ }
      return;
    }
    if (routeFirstSyncRef.current || (!window.location.hash && routeLastRef.current === hash)) {
      // First sync, or the hash was stripped by the Gmail OAuth return /
      // closing admin: restore it in place, no extra Back step.
      routeFirstSyncRef.current = false;
      routeLastRef.current = hash;
      try { window.history.replaceState(null, "", window.location.pathname + window.location.search + hash); } catch { /* ignore */ }
      return;
    }
    routeLastRef.current = hash;
    routeCanBackRef.current = true;
    try { window.history.pushState(null, "", window.location.pathname + window.location.search + hash); } catch { /* ignore */ }
  }, [routeReady, showAdmin, authUser, authNotice, day, filter, focusLeague, newsTab, mobileView, page, leaguePage, matchPage, matchTab, teamPage, playerPage, articlePage, today]);
  const goBackOr = useCallback((clear: () => void) => {
    if (routeCanBackRef.current) window.history.back();
    else clear();
  }, []);

  // PWA: register the service worker and capture Chrome's install prompt.
  useEffect(() => {
    try {
      if ("serviceWorker" in navigator) {
        void navigator.serviceWorker.register("/sw.js").catch(() => {});
      }
      if (window.matchMedia("(display-mode: standalone)").matches) setAppInstalled(true);
    } catch {
      /* ignore */
    }
    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(
        e as unknown as {
          prompt: () => Promise<void>;
          userChoice: Promise<{ outcome: string }>;
        },
      );
    };
    const onInstalled = () => {
      setAppInstalled(true);
      setInstallPrompt(null);
    };
    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  const installApp = useCallback(async () => {
    if (!installPrompt) return;
    try {
      await installPrompt.prompt();
      const choice = await installPrompt.userChoice;
      if (choice.outcome === "accepted") setAppInstalled(true);
    } catch {
      /* ignore */
    }
    setInstallPrompt(null);
  }, [installPrompt]);
  // Gmail sign-in: handle the Supabase redirect back (#access_token=...),
  // restore a saved session, and refresh it when it has expired.
  useEffect(() => {
    const saveSession = (session: AuthSession) => {
      try {
        window.localStorage.setItem(KEY_AUTH_SESSION, JSON.stringify(session));
      } catch {
        /* ignore */
      }
      setAuthUser(session.user);
    };
    const clearSession = () => {
      try {
        window.localStorage.removeItem(KEY_AUTH_SESSION);
      } catch {
        /* ignore */
      }
      setAuthUser(null);
    };
    void (async () => {
      try {
        const hash = new URLSearchParams(window.location.hash.replace(/^#/, ""));
        const accessToken = hash.get("access_token");
        const authError = hash.get("error_description") || hash.get("error");
        if (accessToken || authError) {
          window.history.replaceState(
            null,
            "",
            window.location.pathname + window.location.search,
          );
        }
        if (authError && !accessToken) {
          setAuthNotice(
            "Gmail sign-in is not switched on yet. Please try again later — scores still work without signing in.",
          );
          return;
        }
        if (accessToken) {
          const user = await sbFetchUser(accessToken);
          if (!user) {
            setAuthNotice("Gmail sign-in did not finish. Please try again.");
            return;
          }
          saveSession({
            accessToken,
            refreshToken: hash.get("refresh_token") ?? "",
            expiresAt:
              Number(hash.get("expires_at")) ||
              Math.floor(Date.now() / 1000) + (Number(hash.get("expires_in")) || 3600),
            user,
          });
          if (isAdminEmail(user.email)) {
            // Owner's Gmail: go straight into the admin dashboard.
            setShowAdmin(true);
            setAuthNotice(`Welcome, ${user.name}! Admin dashboard opened — no password needed.`);
          } else {
            setAuthNotice(`Welcome, ${user.name}! You are signed in with Gmail.`);
          }
          return;
        }
        const saved = lsGet<AuthSession | null>(KEY_AUTH_SESSION, null);
        if (!saved?.accessToken || !saved.user) return;
        if (saved.expiresAt > Math.floor(Date.now() / 1000) + 60) {
          setAuthUser(saved.user);
          return;
        }
        const refreshed = await sbRefreshSession(saved);
        if (refreshed) saveSession(refreshed);
        else clearSession();
      } catch {
        /* sign-in is optional; never block the scores */
      }
    })();
  }, []);

  // Traffic: one anonymous visit per browser session.
  useEffect(() => {
    void sbRecordVisit();
  }, []);
  // Accounts: record/update the signed-in user's profile once per session.
  useEffect(() => {
    if (!authUser?.id || !authUser.email) return;
    void (async () => {
      const saved = await sbEnsureFreshSession();
      if (!saved?.accessToken || saved.user?.id !== authUser.id) return;
      await sbRecordProfile(authUser, saved.accessToken);
    })();
  }, [authUser]);

  const signInWithGmail = useCallback(() => {
    if (!SUPABASE_ON) {
      setAuthNotice(
        "Gmail sign-in is not switched on yet. Scores still work without signing in.",
      );
      return;
    }
    setGoogleOpening(true);
    const redirectTo = window.location.origin + window.location.pathname;
    window.location.href =
      `${SUPABASE_URL}/auth/v1/authorize?provider=google` +
      `&redirect_to=${encodeURIComponent(redirectTo)}`;
  }, []);


  const sendEmailCode = useCallback(async () => {
    const email = emailCodeEmail.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { setEmailCodeMsg("Enter a correct email address."); return; }
    if (!SUPABASE_ON) { setEmailCodeMsg("Email sign-in is not switched on yet."); return; }
    setEmailCodeBusy(true); setEmailCodeMsg("");
    try {
      const res = await fetch(`${SUPABASE_URL}/auth/v1/otp`, {
        method: "POST",
        headers: { apikey: SUPABASE_ANON_KEY, "Content-Type": "application/json" },
        body: JSON.stringify({ email, create_user: true }),
      });
      if (!res.ok) throw new Error("send failed");
      setEmailCodeSent(true);
      setEmailCodeMsg("Code sent. Check your email inbox.");
    } catch { setEmailCodeMsg("Could not send the code. Please try again."); }
    setEmailCodeBusy(false);
  }, [emailCodeEmail]);

  const verifyEmailCode = useCallback(async () => {
    const email = emailCodeEmail.trim().toLowerCase();
    const token = emailCode.trim();
    if (!/^\d{6}$/.test(token)) { setEmailCodeMsg("Enter the 6-digit code from your email."); return; }
    setEmailCodeBusy(true); setEmailCodeMsg("");
    try {
      const res = await fetch(`${SUPABASE_URL}/auth/v1/verify`, {
        method: "POST",
        headers: { apikey: SUPABASE_ANON_KEY, "Content-Type": "application/json" },
        body: JSON.stringify({ type: "email", email, token }),
      });
      const data = (await res.json()) as Record<string, unknown>;
      if (!res.ok || typeof data.access_token !== "string") throw new Error("verify failed");
      const user = data.user && typeof data.user === "object"
        ? authUserFrom(data.user as Record<string, unknown>)
        : await sbFetchUser(data.access_token);
      if (!user) throw new Error("no user");
      const session: AuthSession = {
        accessToken: data.access_token,
        refreshToken: typeof data.refresh_token === "string" ? data.refresh_token : "",
        expiresAt: typeof data.expires_at === "number" ? data.expires_at : Math.floor(Date.now() / 1000) + (typeof data.expires_in === "number" ? data.expires_in : 3600),
        user,
      };
      try { window.localStorage.setItem(KEY_AUTH_SESSION, JSON.stringify(session)); } catch { /* ignore */ }
      setAuthUser(user);
      setMenuOpen(false); setMoreOpen(false);
      if (isAdminEmail(user.email)) { setShowAdmin(true); setAuthNotice(`Welcome, ${user.name}! Admin dashboard opened.`); }
      else setAuthNotice(`Welcome, ${user.name}! You are signed in.`);
    } catch { setEmailCodeMsg("That code did not work. Check it and try again."); }
    setEmailCodeBusy(false);
  }, [emailCodeEmail, emailCode]);

  /* Email-code + Google sign-in card, styled like the reference:
     clean dark card, email/code above, OR divider, white Google button. */
  const renderSignInCard = () => (
    <div className="mt-1 rounded-2xl border border-[#8a6a3b]/60 bg-[#140d07] p-4 text-[#e8d5b5] shadow-xl">
      <label className="block text-xs font-bold tracking-wide text-[#d8c39a]" htmlFor="fg-email-code-email">Email address</label>
      <input
        id="fg-email-code-email"
        type="email"
        autoComplete="email"
        value={emailCodeEmail}
        onChange={(e) => setEmailCodeEmail(e.target.value)}
        placeholder="you@example.com"
        className="mt-1.5 w-full rounded-xl border border-[#6b5433] bg-[#1e150c] px-4 py-3 text-sm font-semibold text-white placeholder:text-[#9a8663] focus:border-[#c9a227] focus:outline-none"
      />
      <button type="button" disabled={emailCodeBusy} onClick={() => void sendEmailCode()} className="mt-3 w-full rounded-xl bg-[#c9a227] px-4 py-3 text-sm font-extrabold text-[#140d07] transition hover:bg-[#dbb63a] disabled:opacity-60">
        {emailCodeBusy && !emailCodeSent ? "Sending code…" : emailCodeSent ? "Send code again" : "Send code to my email"}
      </button>
      {emailCodeSent ? (
        <>
          <label className="mt-4 block text-xs font-bold tracking-wide text-[#d8c39a]" htmlFor="fg-email-code">6-digit code</label>
          <input
            id="fg-email-code"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            value={emailCode}
            onChange={(e) => setEmailCode(e.target.value.replace(/\D/g, ""))}
            placeholder="123456"
            className="mt-1.5 w-full rounded-xl border border-[#6b5433] bg-[#1e150c] px-4 py-3 text-center text-lg font-extrabold tracking-[0.35em] text-white placeholder:text-[#9a8663] focus:border-[#c9a227] focus:outline-none"
          />
          <button type="button" disabled={emailCodeBusy} onClick={() => void verifyEmailCode()} className="mt-3 w-full rounded-xl bg-[#c9a227] px-4 py-3 text-sm font-extrabold text-[#140d07] transition hover:bg-[#dbb63a] disabled:opacity-60">
            {emailCodeBusy ? "Verifying…" : "Verify code & sign in"}
          </button>
        </>
      ) : null}
      {emailCodeMsg ? <p className="mt-3 text-sm font-semibold text-[#d8c39a]">{emailCodeMsg}</p> : null}
      <div className="my-4 flex items-center gap-3" aria-hidden="true">
        <span className="h-px flex-1 bg-[#8a6a3b]/70" />
        <span className="text-xs font-bold tracking-[0.2em] text-[#d8c39a]">OR</span>
        <span className="h-px flex-1 bg-[#8a6a3b]/70" />
      </div>
      <button type="button" onClick={signInWithGmail} className="flex w-full items-center justify-center gap-3 rounded-[14px] bg-white px-4 py-3.5 text-[15px] font-extrabold text-zinc-900 shadow transition hover:bg-zinc-100">
        <svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.1H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 8 3l5.7-5.7C34.3 6.1 29.3 4 24 4 13 4 4 13 4 24s9 20 20 20 20-9 20-20c0-1.3-.1-2.7-.4-3.9z"/><path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 8 3l5.7-5.7C34.3 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16 44 24 44z"/><path fill="#1976D2" d="M43.6 20.1H42V20H24v8h11.3c-.8 2.3-2.3 4.3-4.1 5.6l6.2 5.2C36.9 39.2 44 34 44 24c0-1.3-.1-2.7-.4-3.9z"/></svg>
        Sign up / Sign in with Google
      </button>
      {googleOpening ? <p className="mt-3 text-sm font-semibold text-[#d8c39a]">Opening Google sign-in…</p> : null}
    </div>
  );


  const signOut = useCallback(async () => {
    const saved = lsGet<AuthSession | null>(KEY_AUTH_SESSION, null);
    try {
      window.localStorage.removeItem(KEY_AUTH_SESSION);
    } catch {
      /* ignore */
    }
    setAuthUser(null);
    setShowAdmin(false);
    setAuthNotice("You have signed out. See you at the next match!");
    if (SUPABASE_ON && saved?.accessToken) {
      try {
        await fetch(`${SUPABASE_URL}/auth/v1/logout`, {
          method: "POST",
          headers: {
            apikey: SUPABASE_ANON_KEY,
            Authorization: `Bearer ${saved.accessToken}`,
          },
        });
      } catch {
        /* local session already cleared */
      }
    }
  }, []);

  const prevRef = useRef<Map<string, { home: number; away: number; state: string; yellows: number; reds: number; detail: string; statusName: string }>>(
    new Map(),
  );
  const prevDayRef = useRef<string>("");
  const loadInFlightRef = useRef<Set<string>>(new Set());
  const byLeagueRef = useRef<Partial<Record<LeagueCode, Match[]>>>({});
  byLeagueRef.current = byLeague;
  const loadFailuresRef = useRef(0);
  const loadBackoffUntilRef = useRef(0);
  const lastFullLoadRef = useRef(0);
  const interactedRef = useRef(false);
  const audioRef = useRef<AudioContext | null>(null);
  const soundRef = useRef(true);
  soundRef.current = soundOn;
  const goalSoundRef = useRef(1);
  goalSoundRef.current = effectiveGoalSound;
  const notifSoundsRef = useRef<Record<NotifEvent, number>>(DEFAULT_NOTIF_SOUNDS);
  notifSoundsRef.current = notifSounds;
  const notifEnabledRef = useRef<Record<NotifEvent, boolean>>(DEFAULT_NOTIF_ENABLED);
  notifEnabledRef.current = notifEnabled;
  const notifFiredRef = useRef<Set<string> | null>(null);
  const favoritesRef = useRef<string[]>([]);
  favoritesRef.current = favorites;
  const matchPageRef = useRef<Match | null>(null);
  matchPageRef.current = matchPage;

  const announcementRef = useRef<Announcement>(DEFAULT_ANNOUNCEMENT);
  const settingsRef = useRef<SiteSettings>(DEFAULT_SETTINGS);
  const settingsSyncTimer = useRef<number | undefined>(undefined);
  const queueSettingsSync = useCallback(() => {
    if (!SUPABASE_ON) return;
    window.clearTimeout(settingsSyncTimer.current);
    settingsSyncTimer.current = window.setTimeout(() => {
      void sbSyncSiteSettings(announcementRef.current, settingsRef.current);
    }, 800);
  }, []);

  useEffect(() => {
    const cn = lsGet<CustomNews[]>(KEY_CUSTOM_NEWS, []);
    const localNews = Array.isArray(cn) ? cn : [];
    setCustomNews(localNews);
    const localAnnouncement = {
      ...DEFAULT_ANNOUNCEMENT,
      ...lsGet(KEY_ANNOUNCEMENT, DEFAULT_ANNOUNCEMENT),
    };
    announcementRef.current = localAnnouncement;
    setAnnouncement(localAnnouncement);
    const st = { ...DEFAULT_SETTINGS, ...lsGet(KEY_SETTINGS, DEFAULT_SETTINGS) };
    // Migrate a password changed before sync existed (hash only in this
    // browser) into settings so it uploads to Supabase for other devices.
    if (!st.adminPasswordHash) {
      try {
        const localHash = window.localStorage.getItem(KEY_PW_HASH);
        if (localHash) st.adminPasswordHash = localHash;
      } catch {
        /* ignore */
      }
    }
    settingsRef.current = st;
    setSettings(st);
    lsSet(KEY_SETTINGS, st);
    if (SUPABASE_ON) {
      void (async () => {
        const mergedNews = mergeById(
          localNews,
          sbCollection<CustomNews>(await sbRows("custom_news")),
        );
        setCustomNews(mergedNews);
        lsSet(KEY_CUSTOM_NEWS, mergedNews);
        void sbLoadTransfers();
        const rows = await sbRows("site_settings");
        const remote = rows[0]?.data as
          | { announcement?: Announcement; settings?: SiteSettings }
          | undefined;
        if (remote?.announcement) {
          const a = { ...DEFAULT_ANNOUNCEMENT, ...remote.announcement };
          announcementRef.current = a;
          setAnnouncement(a);
          lsSet(KEY_ANNOUNCEMENT, a);
        }
        if (remote?.settings) {
          const s2: SiteSettings = {
            ...DEFAULT_SETTINGS,
            ...remote.settings,
            // Remote hash wins; otherwise keep a locally migrated hash and
            // upload it so other devices can log in with it.
            adminPasswordHash:
              remote.settings.adminPasswordHash || settingsRef.current.adminPasswordHash,
          };
          settingsRef.current = s2;
          setSettings(s2);
          lsSet(KEY_SETTINGS, s2);
          if (s2.adminPasswordHash) {
            try {
              window.localStorage.setItem(KEY_PW_HASH, s2.adminPasswordHash);
            } catch {
              /* ignore */
            }
            if (!remote.settings.adminPasswordHash) queueSettingsSync();
          }
        } else if (settingsRef.current.adminPasswordHash) {
          queueSettingsSync();
        }
      })();
    }
    try {
      const gs = Number(window.localStorage.getItem("footgoal-goal-sound"));
      if (GOAL_SOUNDS.some((s) => s.id === gs)) setVisitorGoalSound(gs);
      const savedNotif = JSON.parse(window.localStorage.getItem("footgoal-notification-sounds") ?? "{}") as Partial<Record<NotifEvent, number>>;
      setNotifSounds(() => {
        const next = { ...DEFAULT_NOTIF_SOUNDS };
        for (const e of NOTIF_EVENTS) {
          const v = Number(savedNotif[e.key]);
          if (GOAL_SOUNDS.some((x) => x.id === v)) next[e.key] = v;
        }
        // Carry an older single goal-sound choice into the goal event.
        if (!savedNotif.goal && GOAL_SOUNDS.some((x) => x.id === gs)) next.goal = gs;
        return next;
      });
      const savedEnabled = JSON.parse(window.localStorage.getItem("footgoal-notification-enabled") ?? "{}") as Partial<Record<NotifEvent, boolean>>;
      setNotifEnabled(() => {
        const next = { ...DEFAULT_NOTIF_ENABLED };
        for (const e of NOTIF_EVENTS) if (typeof savedEnabled[e.key] === "boolean") next[e.key] = savedEnabled[e.key] as boolean;
        return next;
      });
      const snd = window.localStorage.getItem("footgoal-sound");
      if (snd === "off" || (snd === null && !st.soundDefault)) setSoundOn(false);
    } catch {
      /* ignore */
    }
    // Admin is intentionally not linked anywhere on the homepage.
    // Secret entry: /money (also #money, with #admin kept as fallback).
    const checkHash = () =>
      setShowAdmin(
        window.location.pathname === "/money" ||
          window.location.pathname === "/money/" ||
          window.location.hash === "#money" ||
          window.location.hash === "#admin",
      );
    checkHash();
    window.addEventListener("hashchange", checkHash);
    return () => window.removeEventListener("hashchange", checkHash);
  }, []);

  const closeAdmin = useCallback(() => {
    setShowAdmin(false);
    try {
      const path =
        window.location.pathname === "/money" || window.location.pathname === "/money/"
          ? "/"
          : window.location.pathname + window.location.search;
      window.history.pushState(null, "", path);
    } catch {
      window.location.hash = "";
    }
    window.scrollTo({ top: 0 });
  }, []);
  const updateCustomNews = useCallback((n: CustomNews[]) => {
    setCustomNews(n);
    lsSet(KEY_CUSTOM_NEWS, n);
    void sbSyncCollection("custom_news", n);
  }, []);
  const updateAnnouncement = useCallback(
    (a: Announcement) => {
      announcementRef.current = a;
      setAnnouncement(a);
      lsSet(KEY_ANNOUNCEMENT, a);
      queueSettingsSync();
    },
    [queueSettingsSync],
  );
  const updateSettings = useCallback((st: SiteSettings) => {
    settingsRef.current = st;
    setSettings(st);
    lsSet(KEY_SETTINGS, st);
    queueSettingsSync();
    setSoundOn(st.soundDefault);
    try {
      window.localStorage.setItem("footgoal-sound", st.soundDefault ? "on" : "off");
    } catch {
      /* ignore */
    }
  }, [queueSettingsSync]);

  useEffect(() => {
    try {
      if (window.localStorage.getItem("footgoal-sound") === "off") setSoundOn(false);
      if ("Notification" in window) setNotifPerm(Notification.permission);
    } catch {
      /* ignore */
    }
    const mark = () => {
      interactedRef.current = true;
    };
    window.addEventListener("pointerdown", mark);
    window.addEventListener("keydown", mark);
    return () => {
      window.removeEventListener("pointerdown", mark);
      window.removeEventListener("keydown", mark);
    };
  }, []);

  const beep = useCallback((whistleBlows = 0, event?: NotifEvent) => {
    if (!soundRef.current || !interactedRef.current) return;
    try {
      const Ctx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctx) return;
      audioRef.current = audioRef.current ?? new Ctx();
      const ctx = audioRef.current;
      void ctx.resume();
      if (event) playGoalSound(ctx, notifSoundsRef.current[event] ?? goalSoundRef.current);
      else if (whistleBlows > 0) playWhistle(ctx, whistleBlows);
      else playGoalSound(ctx, goalSoundRef.current);
    } catch {
      /* ignore */
    }
  }, []);

  const pushAlert = useCallback(
    (kind: Alert["kind"], title: string, body: string, matchId: string, whistleBlows = 0, event?: NotifEvent, dedupeKey?: string) => {
      // Per-event toggle: off means no banner, no phone notification, no sound.
      if (event && notifEnabledRef.current[event] === false) return;
      // Dedupe across refreshes/reloads: each real event fires once.
      if (dedupeKey) {
        if (!notifFiredRef.current) {
          try {
            notifFiredRef.current = new Set(JSON.parse(window.localStorage.getItem("footgoal-notif-fired") ?? "[]") as string[]);
          } catch { notifFiredRef.current = new Set(); }
        }
        if (notifFiredRef.current.has(dedupeKey)) return;
        notifFiredRef.current.add(dedupeKey);
        try {
          window.localStorage.setItem("footgoal-notif-fired", JSON.stringify([...notifFiredRef.current].slice(-300)));
        } catch { /* ignore */ }
      }
      const id = Date.now() + Math.random();
      setAlerts((prev) => [{ id, kind, title, body }, ...prev].slice(0, 4));
      window.setTimeout(() => setAlerts((prev) => prev.filter((a) => a.id !== id)), 12_000);
      setFlashIds((prev) => [...new Set([...prev, matchId])]);
      window.setTimeout(
        () => setFlashIds((prev) => prev.filter((x) => x !== matchId)),
        12_000,
      );
      beep(whistleBlows, event);
      // Phone drop-down notification via the service worker (required on
      // Android Chrome / installed PWA; plain `new Notification` is blocked
      // there). Falls back to the Notification constructor on desktop.
      try {
        if ("Notification" in window && Notification.permission === "granted") {
          const opts: NotificationOptions & { vibrate?: number[]; renotify?: boolean } = {
            body,
            icon: "/icon-192.png",
            badge: "/icon-192.png",
            tag: dedupeKey ?? `footgoal-${matchId}-${kind}`,
            renotify: true,
            vibrate: [120, 60, 120],
            data: { url: "/" },
          };
          const show = async () => {
            if ("serviceWorker" in navigator) {
              const reg = await navigator.serviceWorker.ready;
              await reg.showNotification(`FOOTGOAL ${title}`, opts);
            } else {
              new Notification(`FOOTGOAL ${title}`, opts);
            }
          };
          void show().catch(() => {
            try { new Notification(`FOOTGOAL ${title}`, { body }); } catch { /* ignore */ }
          });
        }
      } catch {
        /* ignore */
      }
    },
    [beep],
  );

  const toggleSound = () => {
    interactedRef.current = true;
    setSoundOn((prev) => {
      try {
        window.localStorage.setItem("footgoal-sound", prev ? "off" : "on");
      } catch {
        /* ignore */
      }
      return !prev;
    });
  };

  const enableNotifications = async () => {
    interactedRef.current = true;
    try {
      if ("serviceWorker" in navigator) void navigator.serviceWorker.register("/sw.js").catch(() => {});
      if ("Notification" in window) setNotifPerm(await Notification.requestPermission());
      else setNotifPerm("unsupported");
    } catch {
      /* ignore */
    }
  };

  /* Web Push: subscribe this device and save subscription + preferences
     in Supabase so the push-sender can alert this phone while closed. */
  const currentPushPrefs = useCallback((enabled: boolean): PushPrefs => ({
    enabled,
    events: { ...notifEnabledRef.current },
    teams: [...new Set([
      ...favTeamsRef.current.map((f) => f.name),
      ...followedList("footgoal-followed-teams"),
    ])],
    leagues: followedList("footgoal-followed-leagues"),
  }), []);
  const enablePush = useCallback(async (): Promise<boolean> => {
    interactedRef.current = true;
    try {
      if (!pushSupported()) { setPushNotice("Push is not supported in this browser. On iPhone, install FOOTGOAL to the home screen first (iOS 16.4+)."); return false; }
      if (!authUser?.id) { setPushNotice("Sign in with Gmail first, then enable notifications."); return false; }
      const pub = (settingsRef.current.vapidPublicKey ?? "").trim();
      if (!pub) { setPushNotice("Push is being set up by the admin — please try again soon."); return false; }
      const perm = await Notification.requestPermission();
      setNotifPerm(perm);
      if (perm !== "granted") { setPushNotice("Notifications were not allowed. You can allow FOOTGOAL in your browser settings anytime."); return false; }
      const reg = await navigator.serviceWorker.register("/sw.js");
      await navigator.serviceWorker.ready;
      let sub = await reg.pushManager.getSubscription();
      if (!sub) {
        sub = await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(pub) as BufferSource,
        });
      }
      const session = await sbEnsureFreshSession();
      if (!session?.accessToken) { setPushNotice("Sign-in expired — sign in again, then enable notifications."); return false; }
      const ok = await sbSavePushSubscription(authUser, session.accessToken, sub, currentPushPrefs(true));
      setPushOn(ok);
      setPushNotice(ok
        ? "✅ Push on — goals, cards and more for your favourite teams will drop on this phone, even when FOOTGOAL is closed."
        : "Could not save your subscription yet (push setup may not be finished). Please try again later.");
      return ok;
    } catch {
      setPushNotice("Could not enable push on this device. Check browser notification settings and try again.");
      return false;
    }
  }, [authUser, currentPushPrefs]);
  const disablePush = useCallback(async () => {
    try {
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.getSubscription();
      const session = await sbEnsureFreshSession();
      if (sub && session?.accessToken) await sbDeletePushSubscription(session.accessToken, sub.endpoint);
      if (sub) await sub.unsubscribe();
    } catch { /* still mark off locally */ }
    setPushOn(false);
    setPushNotice("Push notifications off for this device. You can turn them back on anytime here.");
  }, []);
  // On sign-in: reflect existing subscription, refresh saved preferences,
  // and show the activation prompt once (never nag after decline/dismiss).
  useEffect(() => {
    try { setPushPromptDismissed(window.localStorage.getItem("footgoal-push-prompt-dismissed") === "1"); } catch { setPushPromptDismissed(false); }
    if (!authUser?.id || !pushSupported()) return;
    void (async () => {
      try {
        const reg = await navigator.serviceWorker.ready;
        const sub = await reg.pushManager.getSubscription();
        setPushOn(Boolean(sub) && Notification.permission === "granted");
        if (sub && Notification.permission === "granted") {
          const session = await sbEnsureFreshSession();
          if (session?.accessToken) void sbSavePushSubscription(authUser, session.accessToken, sub, currentPushPrefs(true));
        }
      } catch { /* ignore */ }
    })();
  }, [authUser, currentPushPrefs]);
  // Keep saved preferences in sync when events/favourites change.
  useEffect(() => {
    if (!pushOn || !authUser?.id || !pushSupported()) return;
    const t = window.setTimeout(() => {
      void (async () => {
        try {
          const reg = await navigator.serviceWorker.ready;
          const sub = await reg.pushManager.getSubscription();
          const session = await sbEnsureFreshSession();
          if (sub && session?.accessToken) void sbSavePushSubscription(authUser, session.accessToken, sub, currentPushPrefs(true));
        } catch { /* ignore */ }
      })();
    }, 800);
    return () => window.clearTimeout(t);
  }, [pushOn, authUser, notifEnabled, favTeams, currentPushPrefs]);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem("footgoal-favorites");
      if (raw) setFavorites(JSON.parse(raw) as string[]);
      const fm = window.localStorage.getItem("footgoal-followed-matches");
      if (fm) setFollowedMatches(JSON.parse(fm) as Match[]);
    } catch {
      /* ignore */
    }
  }, []);

  useEffect(() => { setFavTeams(loadFavTeams()); }, []);
  const toggleFavTeam = useCallback((t: FavTeam) => {
    interactedRef.current = true;
    setFavTeams((prev) => {
      const exists = prev.some((x) => normTeam(x.name) === normTeam(t.name));
      if (!exists && prev.length >= 2) {
        setFavNotice("You already have 2 favourites — remove one first to choose another.");
        window.setTimeout(() => setFavNotice(""), 4000);
        return prev;
      }
      const next = exists ? prev.filter((x) => normTeam(x.name) !== normTeam(t.name)) : [...prev, t].slice(0, 2);
      try { window.localStorage.setItem(KEY_FAV_TEAMS, JSON.stringify(next)); } catch { /* ignore */ }
      // Also follow the team so Following/news include it.
      try {
        const followed = followedList("footgoal-followed-teams");
        const key = normTeam(t.name);
        const nf = exists ? followed.filter((x) => x !== key) : [...new Set([...followed, key])];
        window.localStorage.setItem("footgoal-followed-teams", JSON.stringify(nf));
      } catch { /* ignore */ }
      setFavNotice(exists ? `${t.name} removed from favourites.` : `⭐ ${t.name} is now your favourite — kickoff, goal and missed-penalty alerts on.`);
      window.setTimeout(() => setFavNotice(""), 4000);
      return next;
    });
  }, []);
  // Signed in: pull favourites from profile if this device has none, then keep profile in sync.
  useEffect(() => {
    favProfileReadyRef.current = false;
    if (!authUser?.id) return;
    const saved = lsGet<AuthSession | null>(KEY_AUTH_SESSION, null);
    if (!saved?.accessToken || saved.user?.id !== authUser.id) return;
    void (async () => {
      let hasFavs = loadFavTeams().length > 0;
      if (!hasFavs) {
        const remote = await sbLoadFavouriteTeams(authUser, saved.accessToken);
        if (remote.length > 0) {
          hasFavs = true;
          setFavTeams(remote);
          try { window.localStorage.setItem(KEY_FAV_TEAMS, JSON.stringify(remote)); } catch { /* ignore */ }
        }
      }
      favProfileReadyRef.current = true;
      // New user onboarding: favourite teams first, then notifications.
      try {
        const doneKey = `footgoal-onboarded-${authUser.id}`;
        if (hasFavs) window.localStorage.setItem(doneKey, "1");
        else if (!isAdminEmail(authUser.email) && window.localStorage.getItem(doneKey) !== "1") setOnboardStep(1);
      } catch { /* ignore */ }
    })();
  }, [authUser]);
  useEffect(() => {
    if (!authUser?.id || !favProfileReadyRef.current) return;
    const saved = lsGet<AuthSession | null>(KEY_AUTH_SESSION, null);
    if (!saved?.accessToken || saved.user?.id !== authUser.id) return;
    const t = window.setTimeout(() => void sbSyncFavouriteTeams(authUser, saved.accessToken, favTeams), 600);
    return () => window.clearTimeout(t);
  }, [favTeams, authUser]);

  const finishOnboarding = useCallback(() => {
    setOnboardStep(0);
    try { if (authUser?.id) window.localStorage.setItem(`footgoal-onboarded-${authUser.id}`, "1"); } catch { /* ignore */ }
  }, [authUser]);
  const toggleFav = useCallback((m: Match) => {
    interactedRef.current = true;
    const key = favKey(m);
    setFavorites((prev) => {
      const next = prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key];
      try {
        window.localStorage.setItem("footgoal-favorites", JSON.stringify(next));
      } catch {
        /* ignore */
      }
      return next;
    });
    setFollowedMatches((prev) => {
      const exists = prev.some((x) => favKey(x) === key && x.date === m.date);
      const next = exists
        ? prev.filter((x) => !(favKey(x) === key && x.date === m.date))
        : [...prev.filter((x) => new Date(x.date).getTime() > Date.now() - 3 * 3600_000), m];
      try {
        window.localStorage.setItem("footgoal-followed-matches", JSON.stringify(next));
      } catch {
        /* ignore */
      }
      return next;
    });
  }, []);

  const load = useCallback(async (onlyCodes?: string[], sweep = false) => {
    if (Date.now() < loadBackoffUntilRef.current) return; // error/429 backoff
    // Per-league in-flight guard: a slow 30s sweep of other leagues can
    // never block hot live leagues, and no league is fetched twice at once.
    const leagues = (onlyCodes ? enabledLeagues.filter((l) => onlyCodes.includes(l.code)) : enabledLeagues)
      .filter((l) => !loadInFlightRef.current.has(l.code));
    if (leagues.length === 0) return;
    if (!onlyCodes || sweep) lastFullLoadRef.current = Date.now();
    for (const l of leagues) loadInFlightRef.current.add(l.code);
    try {
    const results = await Promise.allSettled(
      leagues.map(async (l) => {
        const ctrl = new AbortController();
        const killer = setTimeout(() => ctrl.abort(), 4500);
        const res = await fetch(
          `https://site.api.espn.com/apis/site/v2/sports/soccer/${l.code}/scoreboard?dates=${ymd(day)}`,
          { cache: "no-store", signal: ctrl.signal },
        ).finally(() => clearTimeout(killer));
        if (!res.ok) throw new Error(String(res.status));
        const data = await res.json();
        const matches = parseMatches(data, l.code, Date.now());
        // Show each league the moment it lands instead of waiting for
        // the slowest league, so scores/clocks sync with other apps.
        setByLeague((prev) => ({ ...prev, [l.code]: matches }));
        setUpdated(fmtTime(new Date().toISOString()));
        return [l.code, matches] as const;
      }),
    );
    const next: Partial<Record<LeagueCode, Match[]>> = {};
    let ok = 0;
    for (const r of results) {
      if (r.status === "fulfilled") {
        next[r.value[0]] = r.value[1];
        ok += 1;
      }
    }
    const rateLimited = results.some((r) => r.status === "rejected" && r.reason instanceof Error && r.reason.message === "429");
    if (ok === 0) {
      loadFailuresRef.current += 1;
      loadBackoffUntilRef.current = Date.now() + (rateLimited ? 15_000 : Math.min(30_000, 1000 * 2 ** Math.min(loadFailuresRef.current, 5)));
      if (!onlyCodes || sweep) setError("Could not load scores. Check your connection and try again.");
    } else {
      if (rateLimited) {
        // Partial success: short pause only, hot leagues resume quickly.
        loadBackoffUntilRef.current = Date.now() + 5_000;
      } else if (ok === leagues.length) {
        loadFailuresRef.current = 0;
      }
      const dayKey = ymd(day);
      const fresh = leagues.flatMap((l) => next[l.code] ?? []);
      if (prevDayRef.current === dayKey && prevRef.current.size > 0) {
        for (const m of fresh) {
          const prev = prevRef.current.get(m.id);
          if (!prev) continue;
          const home = Number(m.home.score ?? 0);
          const away = Number(m.away.score ?? 0);
          const score = `${m.home.name} ${home} - ${away} ${m.away.name}`;
          const favHome = isFavTeamName(favTeamsRef.current, m.home.name);
          const favAway = isFavTeamName(favTeamsRef.current, m.away.name);
          const favMatch = favHome || favAway;
          const followedTeams = followedList("footgoal-followed-teams");
          const followedLeagues = followedList("footgoal-followed-leagues");
          const watched =
            favMatch ||
            favoritesRef.current.includes(favKey(m)) ||
            matchPageRef.current?.id === m.id ||
            followedLeagues.includes(m.league) ||
            followedTeams.includes(normTeam(m.home.name)) ||
            followedTeams.includes(normTeam(m.away.name));
          if (watched && home + away > prev.home + prev.away) {
            const last = m.goals[m.goals.length - 1];
            const scorerFav = last ? isFavTeamName(favTeamsRef.current, last.team) : false;
            if (favMatch && scorerFav) {
              pushAlert("goal", "⭐⚽ GOOAL! YOUR TEAM SCORES!", last ? `${score} · ${last.player} ${last.minute}` : score, m.id, 0, "goal", `${m.id}|goal|${home}-${away}`);
            } else if (favMatch) {
              pushAlert("red", "⚽ Goal against your team", last ? `${score} · ${last.player} ${last.minute}` : score, m.id, 0, "goal", `${m.id}|goal|${home}-${away}`);
            } else {
              pushAlert("goal", "⚽ GOAL!", last ? `${score} · ${last.player} ${last.minute}` : score, m.id, 0, "goal", `${m.id}|goal|${home}-${away}`);
            }
          }
          if (watched && m.yellowCards.length > prev.yellows) {
            const card = m.yellowCards[m.yellowCards.length - 1];
            const cardFav = card ? isFavTeamName(favTeamsRef.current, card.team) : false;
            pushAlert(
              "yellow",
              favMatch && cardFav ? "🟨 YELLOW CARD — YOUR TEAM!" : "🟨 YELLOW CARD!",
              card ? `${score} · ${card.player} ${card.minute}` : score,
              m.id,
              0,
              "yellowCard",
              `${m.id}|yellow|${m.yellowCards.length}`,
            );
          }
          if (watched && m.redCards.length > prev.reds) {
            const card = m.redCards[m.redCards.length - 1];
            const cardFav = card ? isFavTeamName(favTeamsRef.current, card.team) : false;
            pushAlert(
              "red",
              favMatch && cardFav ? "🟥 RED CARD — YOUR TEAM!" : "🟥 RED CARD!",
              card ? `${score} · ${card.player} ${card.minute}` : score,
              m.id,
              0,
              "redCard",
              `${m.id}|red|${m.redCards.length}`,
            );
          }
          if (watched && prev.state === "pre" && m.state === "in") {
            pushAlert("whistle", favMatch ? "⭐🎺 KICKOFF! YOUR TEAM IS PLAYING" : "🎺 KICKOFF!", `${m.home.name} vs ${m.away.name} has started`, m.id, 1, "kickoff", `${m.id}|kickoff`);
          }
          const isHT = (d: string, n: string) => /half ?time|^HT$/i.test(d) || /HALFTIME/i.test(n);
          if (watched && m.state === "in" && isHT(m.detail, m.statusName ?? "") && !isHT(prev.detail, prev.statusName)) {
            pushAlert("whistle", "🎺 HALF-TIME", score, m.id, 0, "halfTime", `${m.id}|ht`);
          }
          if (watched && prev.state === "in" && m.state === "post") {
            pushAlert("ft", favMatch ? "⭐🏁 FULL TIME — YOUR TEAM" : "🏁 FULL TIME", score, m.id, 0, "fullTime", `${m.id}|ft|${home}-${away}`);
          }
        }
      }
      const mergedPrev = prevDayRef.current === dayKey && onlyCodes ? new Map(prevRef.current) : new Map();
      for (const m of fresh) {
        mergedPrev.set(m.id, {
          home: Number(m.home.score ?? 0),
          away: Number(m.away.score ?? 0),
          state: m.state,
          yellows: m.yellowCards.length,
          reds: m.redCards.length,
          detail: m.detail,
          statusName: m.statusName ?? "",
        });
      }
      prevDayRef.current = dayKey;
      prevRef.current = mergedPrev;
      setByLeague((prev) => (onlyCodes ? { ...prev, ...next } : next));
      setError("");
      setUpdated(fmtTime(new Date().toISOString()));
    }
    setLoading(false);
    } finally {
      for (const l of leagues) loadInFlightRef.current.delete(l.code);
    }
  }, [day, pushAlert, enabledLeagues]);

  useEffect(() => {
    setLoading(true);
    void load();
  }, [load]);
  useEffect(() => {
    /* 1-second live refresh without hammering ESPN: every second poll
       only the top leagues that have a live match (or a kickoff within
       15 minutes, so kickoff is caught sharp), and sweep all top leagues
       every 30s so a new live match elsewhere is picked up. load() has
       an in-flight guard, no-store fetches and exponential backoff. */
    const tick = (force = false) => {
      const now = Date.now();
      const hotCodes = enabledLeagues
        .filter((l) => (byLeagueRef.current[l.code] ?? []).some((m) => {
          if (m.state === "in") return true;
          if (m.state !== "pre") return false;
          const ko = new Date(m.date).getTime();
          return ko >= now - 5 * 60_000 && ko <= now + 15 * 60_000;
        }))
        .map((l) => l.code);
      if (force || now - lastFullLoadRef.current >= 30_000) {
        // Split sweep: hot leagues fetch in parallel, never queued
        // behind the other leagues' 30s sweep.
        const rest = enabledLeagues.map((l) => l.code).filter((c) => !hotCodes.includes(c));
        if (hotCodes.length > 0) void load(hotCodes);
        if (rest.length > 0) void load(rest, true);
        else lastFullLoadRef.current = now;
      } else if (hotCodes.length > 0) void load(hotCodes);
    };
    // Minimum 2s hot poll: still sharp after ESPN publishes, far less
    // 429/backoff risk than hammering every second from every phone.
    const t = setInterval(() => tick(), Math.max(2, settings.liveRefreshSeconds ?? 1) * 1000);
    const onWake = () => { if (document.visibilityState === "visible") tick(true); };
    document.addEventListener("visibilitychange", onWake);
    window.addEventListener("focus", onWake);
    window.addEventListener("online", onWake);
    return () => {
      clearInterval(t);
      document.removeEventListener("visibilitychange", onWake);
      window.removeEventListener("focus", onWake);
      window.removeEventListener("online", onWake);
    };
  }, [load, enabledLeagues, settings.liveRefreshSeconds]);

  const loadStandings = useCallback(
    async (code: LeagueCode) => {
      if (standings[code]?.length) return;
      try {
        const res = await fetch(`https://site.api.espn.com/apis/v2/sports/soccer/${code}/standings`, { cache: "no-store" });
        if (!res.ok) throw new Error(String(res.status));
        const rows = parseStandings(await res.json());
        // Only cache a real table: caching [] on a feed hiccup left the
        // mini-table empty for the whole session with no retry.
        if (rows.length) setStandings((prev) => ({ ...prev, [code]: rows }));
      } catch { /* leave uncached so the next view retries */ }
    },
    [standings],
  );

  useStandingsRefresh("eng.1", hasRecentResult(byLeague["eng.1"] ?? []), (rows) =>
    setStandings((prev) => ({ ...prev, "eng.1": rows })),
  );
  const plFinishedCounts = useSeasonFinishedCounts("eng.1", hasRecentResult(byLeague["eng.1"] ?? []));
  useEffect(() => {
    void loadStandings("eng.1");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useLeadersRefresh("eng.1", (d) => {
    const shown = withTiedCutoff(d.goals, 5);
    setScorers(shown);
    void fetchWikiPics(shown.map((x) => x.name), Object.fromEntries(shown.map((x) => [normTeam(x.name), x.team])))
      .then((found) => setScorerPics((prev) => ({ ...prev, ...found }))).catch(() => {});
  });

  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) { setSearchResults([]); return; }
    let alive = true;
    const t = setTimeout(() => {
      fetch(`https://site.api.espn.com/apis/common/v3/search?query=${encodeURIComponent(q)}&limit=12`)
        .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
        .then((d) => {
          if (!alive) return; // a newer keystroke superseded this search
          /* eslint-disable @typescript-eslint/no-explicit-any */
          const items: any[] = d?.items ?? [];
          setSearchResults(items.filter((i: any) => i.sport === "soccer" && (i.type === "team" || i.type === "athlete")).slice(0, 8).map((i: any) => ({ id: String(i.id), name: String(i.displayName ?? ""), type: String(i.type), league: i.league ? String(i.league) : i.defaultLeague?.slug ? String(i.defaultLeague.slug) : undefined })));
          /* eslint-enable @typescript-eslint/no-explicit-any */
        })
        .catch(() => { if (alive) setSearchResults([]); });
    }, 350);
    return () => { alive = false; clearTimeout(t); };
  }, [query]);

  useEffect(() => {
    const loadNews = () => {
      fetchNews()
        .then(setNews)
        .catch(() => undefined);
    };
    loadNews();
    const t = setInterval(loadNews, 10 * 60_000);
    return () => clearInterval(t);
  }, []);

  const allMatches = useMemo(() => enabledLeagues.flatMap((l) => byLeague[l.code] ?? []), [byLeague, enabledLeagues]);

  // Followed-match alerts while the site/app is open: 15 minutes before
  // kickoff (banner + notification + sound) and a whistle at kickoff.
  // Half-time / full-time whistles fire from live status transitions above.
  useEffect(() => {
    const check = () => {
      const nowMs = Date.now();
      let fired: string[] = [];
      try {
        fired = JSON.parse(window.localStorage.getItem("footgoal-alert-fired") ?? "[]") as string[];
      } catch { /* ignore */ }
      const pool = [
        ...new Map(
          [...followedMatches, ...allMatches.filter((m) => favorites.includes(favKey(m)) || isFavTeamName(favTeams, m.home.name) || isFavTeamName(favTeams, m.away.name) || followedList("footgoal-followed-teams").includes(normTeam(m.home.name)) || followedList("footgoal-followed-teams").includes(normTeam(m.away.name)) || followedList("footgoal-followed-leagues").includes(m.league))]
            .map((m) => [`${favKey(m)}|${m.date}`, m]),
        ).values(),
      ];
      let changed = false;
      for (const m of pool) {
        const ko = new Date(m.date).getTime();
        const label = `${m.home.name} vs ${m.away.name}`;
        const warnKey = `${m.id}|${m.date}|15`;
        if (ko - nowMs > 0 && ko - nowMs <= 15 * 60_000 && !fired.includes(warnKey)) {
          fired.push(warnKey); changed = true;
          pushAlert("kickoff", "⏰ KICKOFF IN 15 MINUTES", `${label} · ${fmtTime(m.date)} WAT`, m.id, 1, "kickoff", `${m.id}|15min`);
        }
        const koKey = `${m.id}|${m.date}|ko`;
        if (nowMs >= ko && nowMs < ko + 2 * 60_000 && m.state !== "post" && !fired.includes(koKey)) {
          fired.push(koKey); changed = true;
          pushAlert("whistle", "🎺 KICKOFF!", `${label} has started`, m.id, 1, "kickoff", `${m.id}|kickoff`);
        }
      }
      if (changed) {
        try {
          window.localStorage.setItem("footgoal-alert-fired", JSON.stringify(fired.slice(-100)));
        } catch { /* ignore */ }
      }
    };
    check();
    const t = setInterval(check, 10_000);
    return () => clearInterval(t);
  }, [followedMatches, allMatches, favorites, favTeams, pushAlert]);

  // Substitution + missed-penalty alerts for favourite / followed /
  // starred matches: poll live watched match summaries (key events) while
  // the site/app is open or in a background tab. Events already present on
  // first sight of a match are seeded silently, and every event id is
  // deduped in localStorage, so opening mid-match never replays old subs.
  const summarySeenRef = useRef<Set<string>>(new Set());
  const summaryPollBusyRef = useRef(false);
  const summaryPollFailuresRef = useRef(0);
  const summaryPollBackoffUntilRef = useRef(0);
  useEffect(() => {
    let alive = true;
    const check = async () => {
      if (summaryPollBusyRef.current) return; // 1s poll never stacks
      if (Date.now() < summaryPollBackoffUntilRef.current) return; // error backoff
      summaryPollBusyRef.current = true;
      try {
      const followedTeams = followedList("footgoal-followed-teams");
      const followedLeagues = followedList("footgoal-followed-leagues");
      const live = allMatches.filter((m) => m.state === "in" && (
        isFavTeamName(favTeams, m.home.name) || isFavTeamName(favTeams, m.away.name) ||
        favorites.includes(favKey(m)) || matchPageRef.current?.id === m.id ||
        followedLeagues.includes(m.league) ||
        followedTeams.includes(normTeam(m.home.name)) || followedTeams.includes(normTeam(m.away.name))
      )).slice(0, 6);
      let pollFailed = false;
      let pollRateLimited = false;
      await Promise.all(live.map(async (m) => {
        try {
          const res = await fetch(`https://site.api.espn.com/apis/site/v2/sports/soccer/${m.league}/summary?event=${encodeURIComponent(m.eventId ?? m.id)}`, { cache: "no-store" });
          if (!res.ok) { pollFailed = true; if (res.status === 429) pollRateLimited = true; return; }
          if (!alive) return;
          const data = await res.json();
          /* eslint-disable @typescript-eslint/no-explicit-any */
          const events: any[] = [
            ...((data?.keyEvents ?? []) as any[]),
            ...(((data?.commentary ?? []) as any[]).map((c: any) => c?.play).filter(Boolean)),
          ];
          /* eslint-enable @typescript-eslint/no-explicit-any */
          const firstSight = !summarySeenRef.current.has(m.id);
          summarySeenRef.current.add(m.id);
          const score = `${m.home.name} ${m.home.score ?? 0} - ${m.away.score ?? 0} ${m.away.name}`;
          const seenIds = new Set<string>();
          for (const e of events) {
            const playId = String(e?.id ?? "");
            if (!playId || seenIds.has(playId)) continue;
            seenIds.add(playId);
            const typeText = String(e?.type?.text ?? "");
            const text = String(e?.text ?? "");
            const minute = String(e?.clock?.displayValue ?? "");
            const teamName = String(e?.team?.displayName ?? "");
            const favTeam = teamName ? isFavTeamName(favTeams, teamName) : false;
            if (/^substitution$/i.test(typeText)) {
              if (!firstSight && alive) {
                pushAlert("sub", favTeam ? "⭐🔄 SUBSTITUTION — YOUR TEAM" : "🔄 SUBSTITUTION", `${score}${minute ? ` · ${minute}` : ""} · ${text}`, m.id, 0, "substitution", `${m.id}|sub|${playId}`);
              } else {
                // Seed silently: mark fired without showing anything.
                try {
                  const fired = JSON.parse(window.localStorage.getItem("footgoal-notif-fired") ?? "[]") as string[];
                  if (!fired.includes(`${m.id}|sub|${playId}`)) {
                    fired.push(`${m.id}|sub|${playId}`);
                    window.localStorage.setItem("footgoal-notif-fired", JSON.stringify(fired.slice(-300)));
                    notifFiredRef.current?.add(`${m.id}|sub|${playId}`);
                  }
                } catch { /* ignore */ }
              }
            } else if (/penalty/i.test(`${typeText} ${text}`) && /(miss|saved|save|post|bar|off target|wide|over)/i.test(text) && !/scored|goal!/i.test(text)) {
              if (!firstSight && alive) {
                pushAlert("red", favTeam ? "⭐❌ PENALTY MISSED — YOUR TEAM!" : "❌ PENALTY MISSED!", `${score}${minute ? ` · ${minute}` : ""} · ${text.slice(0, 110)}`, m.id, 0, "missedPenalty", `${m.id}|penmiss|${playId}`);
              } else {
                try {
                  const fired = JSON.parse(window.localStorage.getItem("footgoal-notif-fired") ?? "[]") as string[];
                  if (!fired.includes(`${m.id}|penmiss|${playId}`)) {
                    fired.push(`${m.id}|penmiss|${playId}`);
                    window.localStorage.setItem("footgoal-notif-fired", JSON.stringify(fired.slice(-300)));
                    notifFiredRef.current?.add(`${m.id}|penmiss|${playId}`);
                  }
                } catch { /* ignore */ }
              }
            }
          }
        } catch { pollFailed = true; /* feed hiccup — backoff, then retry */ }
      }));
      if (pollFailed && live.length > 0) {
        summaryPollFailuresRef.current += 1;
        summaryPollBackoffUntilRef.current = Date.now() + (pollRateLimited ? 15_000 : Math.min(30_000, 1000 * 2 ** Math.min(summaryPollFailuresRef.current, 5)));
      } else if (live.length > 0) {
        summaryPollFailuresRef.current = 0;
      }
      } finally { summaryPollBusyRef.current = false; }
    };
    void check();
    const t = setInterval(() => void check(), 1_000);
    return () => { alive = false; clearInterval(t); };
  }, [allMatches, favTeams, favorites, pushAlert]);

  const liveCount = allMatches.filter((m) => m.state === "in").length;
  const isFollowingMatch = (m: Match) => {
    const teams = followedList("footgoal-followed-teams");
    const leagues = followedList("footgoal-followed-leagues");
    return favorites.includes(favKey(m)) || leagues.includes(m.league) || teams.includes(normTeam(m.home.name)) || teams.includes(normTeam(m.away.name)) || isFavTeamName(favTeams, m.home.name) || isFavTeamName(favTeams, m.away.name);
  };

  const counts = useMemo(
    () => ({
      all: allMatches.length,
      live: liveCount,
      finished: allMatches.filter((m) => m.state === "post").length,
      upcoming: allMatches.filter((m) => m.state === "pre").length,
      favorites: allMatches.filter((m) => favorites.includes(favKey(m))).length,
      following: allMatches.filter((m) => isFollowingMatch(m)).length,
      ontv: allMatches.filter((m) => nigerianTvChannels(m.broadcast).length > 0).length,
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [allMatches, liveCount, favorites, teamPage, leaguePage],
  );

  const sections = useMemo(() => {
    const q = query.trim().toLowerCase();
    const hq = homeQuery.trim().toLowerCase();
    const rank = { in: 0, pre: 1, post: 2 } as const;
    return enabledLeagues.filter((l) => !focusLeague || l.code === focusLeague)
      .map((l) => {
        const list = (byLeague[l.code] ?? []).filter((m) => {
          if (filter === "live" && m.state !== "in") return false;
          if (filter === "finished" && m.state !== "post") return false;
          if (filter === "upcoming" && m.state !== "pre") return false;
          if (filter === "favorites" && !favorites.includes(favKey(m))) return false;
          if (filter === "following" && !isFollowingMatch(m)) return false;
          if (filter === "ontv" && nigerianTvChannels(m.broadcast).length === 0) return false;
          if (
            q &&
            !m.home.name.toLowerCase().includes(q) &&
            !m.away.name.toLowerCase().includes(q)
          ) {
            return false;
          }
          if (
            hq &&
            !`${l.name} ${l.country}`.toLowerCase().includes(hq) &&
            !m.home.name.toLowerCase().includes(hq) &&
            !m.away.name.toLowerCase().includes(hq)
          ) {
            return false;
          }
          return true;
        });
        return {
          league: l,
          matches: [...list].sort((a, b) =>
            sortByTime ? a.date.localeCompare(b.date) : rank[a.state] - rank[b.state] || a.date.localeCompare(b.date),
          ),
        };
      })
      .filter((s) => s.matches.length > 0)
      .sort((a, b) => sortByTime ? (a.matches[0]?.date ?? "").localeCompare(b.matches[0]?.date ?? "") : 0);
  }, [byLeague, filter, query, homeQuery, sortByTime, favorites, focusLeague, enabledLeagues, teamPage, leaguePage]); // eslint-disable-line react-hooks/exhaustive-deps

  const mergedNews = useMemo<Article[]>(
    () => [
      ...customNews.map((n) => ({
        id: n.id,
        headline: cleanNewsText(n.title),
        description: cleanNewsText(n.excerpt),
        image: (() => {
          const cleaned = cleanImageUrl(n.image);
          return cleaned ? espnSized(cleaned) : undefined;
        })(),
        published: n.createdAt,
        url: n.url,
        source: "FOOTGOAL",
        category: cleanNewsText(n.category) || undefined,
      })),
      ...mergeSeedNews(news),
    ],
    [customNews, news],
  );

  const scrollTo = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
  };
  const openArticle = (a: Article, pool: Article[]) => {
    setArticlePage({ article: a, pool: pool.length ? pool : mergedNews });
    setPage(null);
    setMobileView("news");
    setMenuOpen(false);
    setMoreOpen(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };
  const openTeam = (t: TeamRef) => { setArticlePage(null); setTeamPage(t); setPlayerPage(null); setMatchPage(null); setLeaguePage(null); setPage(null); setMobileView("matches"); window.scrollTo({ top: 0, behavior: "smooth" }); };
  const openPlayer = (pl: PlayerRef) => { setArticlePage(null); setPlayerPage(pl); setPage(null); setMobileView("matches"); window.scrollTo({ top: 0, behavior: "smooth" }); };
  const openMatch = (m: Match) => {
    interactedRef.current = true;
    setArticlePage(null);
    setTeamPage(null); setPlayerPage(null);
    setMatchTab("facts");
    setMatchPage(m);
    setPage(null);
    setMobileView("matches");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };
  const openPage = (p: InfoPageKey) => {
    setMenuOpen(false);
    setArticlePage(null);
    setPage(p);
    setTeamPage(null); setPlayerPage(null);
    setMatchPage(null);
    setLeaguePage(null);
    setMoreOpen(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };
  const pickLeague = (code: LeagueCode | null) => {
    setArticlePage(null);
    setPage(null);
    setTeamPage(null); setPlayerPage(null);
    setMatchPage(null);
    if (code) {
      setLeaguePage({ code, tab: "overview" });
      window.scrollTo({ top: 0, behavior: "smooth" });
    } else {
      setLeaguePage(null);
      setFocusLeague(null);
      window.setTimeout(() => scrollTo("matches"), 60);
    }
  };
  const goHome = () => {
    setMenuOpen(false);
    setArticlePage(null);
    setPage(null);
    setTeamPage(null); setPlayerPage(null);
    setMatchPage(null);
    setLeaguePage(null);
    setFocusLeague(null);
    window.setTimeout(() => scrollTo("matches"), 60);
  };

  const filterLabel =
    filter === "all" ? "All matches" : filter === "live" ? "Live" : filter === "finished" ? "Finished" : filter === "upcoming" ? "Upcoming" : filter === "following" ? "Following" : filter === "ontv" ? "On TV" : "★ Favorites";
  const leagueLabel = focusLeague
    ? (enabledLeagues.find((l) => l.code === focusLeague)?.name ?? "All leagues")
    : "All leagues";

  const newsForYou = (() => {
    const favNames = [...favTeams.map((f) => f.name), ...followedList("footgoal-followed-teams")];
    const leagueNames = followedList("footgoal-followed-leagues").map((c) => leagueOf(c).name);
    const hit = (a: Article) => {
      const text = `${a.headline} ${a.description} ${a.category ?? ""}`.toLowerCase();
      return favNames.some((t) => t && text.includes(t.toLowerCase())) || leagueNames.some((t) => t && text.includes(t.toLowerCase()));
    };
    return [...mergedNews].sort((a, b) => Number(hit(b)) - Number(hit(a)) || b.published.localeCompare(a.published));
  })();
  const trendingNews = [...mergedNews].filter((a) => a.image).sort((a, b) => b.published.localeCompare(a.published)).slice(0, newsShowAll ? 8 : 4);

  const FILTERS: { key: Filter; label: string }[] = [
    { key: "all", label: "All" },
    { key: "live", label: "Live" },
    { key: "finished", label: "Finished" },
    { key: "upcoming", label: "Upcoming" },
    { key: "favorites", label: "★ Favorites" },
    { key: "following", label: "Following" },
    { key: "ontv", label: "📺 On TV" },
  ];

  return (
    <div className={`min-h-dvh bg-zinc-100 font-sans text-zinc-900 ${effectiveDark ? "fg-dark" : ""}`}>
      {!bootDone ? (
        <div aria-label="FOOTGOAL loading" className="fixed inset-0 z-[100] flex flex-col items-center justify-center bg-[#0a3d2a]">
          <img src="/logo.svg?v=2" alt="FOOTGOAL" className="h-44 w-44 animate-pulse rounded-full object-cover shadow-2xl ring-2 ring-amber-300/80 sm:h-56 sm:w-56" />
          <p className="mt-5 text-sm font-extrabold tracking-[0.3em] text-amber-300">FOOTGOAL</p>
          <p className="mt-1 text-xs font-semibold text-emerald-200/80">Live Football Scores</p>
        </div>
      ) : null}
      {effectiveDark ? (
        <style>{`.fg-dark{background:#0b1220!important;color:#e5e7eb!important}.fg-dark .bg-white{background:#111827!important}.fg-dark .bg-zinc-50,.fg-dark .bg-zinc-100{background:#1f2937!important}.fg-dark .text-zinc-900,.fg-dark .text-zinc-800,.fg-dark .text-zinc-700{color:#f3f4f6!important}.fg-dark .text-zinc-600,.fg-dark .text-zinc-500,.fg-dark .text-zinc-400{color:#9ca3af!important}.fg-dark .border-zinc-100,.fg-dark .border-zinc-200,.fg-dark .border-zinc-50{border-color:#374151!important}.fg-dark footer{background:#111827!important}.fg-dark .bg-amber-50,.fg-dark .bg-amber-100{background:#451a03!important}.fg-dark .bg-amber-400,.fg-dark .bg-amber-500{color:#451a03!important}.fg-dark .text-emerald-950{color:#451a03!important}.fg-dark .bg-emerald-50{background:#052e22!important}.fg-dark .fg-powered{background:#ffffff!important;color:#042f24!important;box-shadow:0 0 0 2px #34d399!important}.fg-dark .fg-article-link{color:#6ee7b7!important}.fg-dark select{color:#f3f4f6}.fg-dark select option{color:#111827;background:#ffffff}`}</style>
      ) : null}
      <style>{`
        @keyframes fg-rise{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:none}}
        @keyframes fg-kinetic{from{opacity:0;transform:translateY(.55em) rotate(2deg)}to{opacity:1;transform:none}}
        @keyframes fg-live-ring{0%{box-shadow:0 0 0 0 rgba(220,38,38,.55)}70%{box-shadow:0 0 0 7px rgba(220,38,38,0)}100%{box-shadow:0 0 0 0 rgba(220,38,38,0)}}
        @keyframes fg-flash{0%{background-color:#a7f3d0}100%{background-color:transparent}}
        @keyframes fg-ticker{from{transform:translateX(0)}to{transform:translateX(-50%)}}
        @keyframes fg-shine{from{background-position:200% center}to{background-position:-200% center}}
        .fg-card-in{animation:fg-rise .55s cubic-bezier(.22,.8,.32,1) both}
        .fg-kinetic{display:inline-block;overflow:hidden;vertical-align:bottom}
        .fg-kinetic>span{display:inline-block;animation:fg-kinetic .6s cubic-bezier(.22,.8,.32,1) both}
        .fg-kinetic>span:nth-child(2){animation-delay:.09s}
        .fg-shine{background:linear-gradient(100deg,#6ee7b7 20%,#fde68a 40%,#6ee7b7 60%);background-size:200% auto;-webkit-background-clip:text;background-clip:text;color:transparent;animation:fg-shine 3.2s linear infinite}
        .fg-live-badge{animation:fg-live-ring 1.8s ease-out infinite}
        .fg-match-row{transition:background-color .25s ease,transform .25s ease}
        @media(hover:hover){.fg-match-row:hover{background-color:#ecfdf5;transform:translateX(2px)}}
        .fg-flash{animation:fg-flash 1.4s ease-out both}
        .fg-icon{transition:transform .22s ease,box-shadow .22s ease,filter .22s ease}
        .fg-icon:hover,.fg-icon:focus-visible{transform:translateY(-3px) scale(1.07);box-shadow:0 8px 18px rgba(10,61,42,.28);filter:brightness(1.05)}
        .fg-news-item{transition:background-color .25s ease,transform .25s ease}
        .fg-dropdown{display:grid;transition:grid-template-rows .35s ease,opacity .3s ease}
        .fg-dropdown>div{overflow:hidden;min-height:0}
        .fg-chevron{transition:transform .3s ease}
        @media(hover:hover){.fg-news-item:hover{background-color:#f0fdf4;transform:translateX(2px)}}
        .fg-ticker-wrap{overflow:hidden}
        .fg-ticker{display:inline-flex;gap:3rem;white-space:nowrap;animation:fg-ticker 22s linear infinite;will-change:transform}
        .fg-ticker-wrap:hover .fg-ticker{animation-play-state:paused}
        @keyframes fg-ad-breathe{0%,100%{transform:scale(1);box-shadow:0 2px 10px rgba(10,61,42,.14)}50%{transform:scale(1.012) translateY(-1px);box-shadow:0 8px 24px rgba(10,61,42,.28)}}
        @keyframes fg-ad-shine-sweep{0%{transform:translateX(-160%) skewX(-18deg)}55%,100%{transform:translateX(260%) skewX(-18deg)}}
        @keyframes fg-ad-cta{0%,88%,100%{transform:scale(1) rotate(0deg)}91%{transform:scale(1.06) rotate(-1.2deg)}94%{transform:scale(1.06) rotate(1.2deg)}97%{transform:scale(1.03) rotate(0deg)}}
        @keyframes fg-ad-ball{0%,100%{transform:translateY(-50%) rotate(0deg)}50%{transform:translateY(calc(-50% - 7px)) rotate(9deg)}}
        @keyframes fg-ad-logo{0%,100%{transform:scale(1)}50%{transform:scale(1.035)}}
        .fg-ad-anim{animation:fg-ad-breathe 3.6s ease-in-out infinite;will-change:transform}
        .fg-ad-shinebar{position:relative;overflow:hidden}
        .fg-ad-shinebar::after{content:"";position:absolute;top:0;bottom:0;left:0;width:38%;background:linear-gradient(100deg,transparent,rgba(255,255,255,.34),transparent);transform:translateX(-160%) skewX(-18deg);animation:fg-ad-shine-sweep 3.6s ease-in-out infinite;pointer-events:none;z-index:15}
        .fg-ad-cta{animation:fg-ad-cta 3.6s ease-in-out infinite;will-change:transform}
        .fg-ad-ball{animation:fg-ad-ball 3.6s ease-in-out infinite;will-change:transform}
        .fg-ad-logo{animation:fg-ad-logo 3.6s ease-in-out infinite;will-change:transform}
        @media (prefers-reduced-motion: reduce){
          .fg-card-in,.fg-kinetic>span,.fg-shine,.fg-live-badge,.fg-flash,.fg-ticker,.fg-ad-anim,.fg-ad-cta,.fg-ad-ball,.fg-ad-logo,.fg-ad-shinebar::after{animation:none!important}
          .fg-match-row,.fg-icon,.fg-news-item,.fg-dropdown,.fg-chevron{transition:none!important}
          .fg-match-row:hover,.fg-icon:hover,.fg-news-item:hover{transform:none!important}
        }
      `}</style>
      <header className="sticky top-0 z-20 bg-[#0a3d2a] text-white shadow-md">
        <div className="mx-auto flex max-w-7xl flex-nowrap items-center gap-2 px-3 py-2.5 sm:gap-3 sm:px-4 sm:py-3">
          <button type="button" onClick={goHome} className="flex shrink-0 items-center gap-1.5 text-xl font-extrabold tracking-tight sm:gap-2 sm:text-2xl">
            <img src="/logo.svg?v=2" alt="FOOTGOAL logo" className="h-9 w-9 shrink-0 rounded-full object-cover ring-1 ring-amber-300/70 sm:h-10 sm:w-10" />
            <span className="fg-kinetic" aria-label="FOOTGOAL"><span className="fg-shine">FOOT</span><span>GOAL</span></span>
          </button>
          <div className="ml-auto flex shrink-0 items-center gap-2 sm:gap-3">
            {liveCount > 0 ? (
              <span className="fg-live-badge inline-flex shrink-0 items-center gap-1 rounded-full bg-red-600 px-2 py-1 text-[10px] font-bold sm:gap-1.5 sm:px-3 sm:text-xs">
                <span className="h-2 w-2 animate-pulse rounded-full bg-white" />
                {liveCount} LIVE
              </span>
            ) : null}
            <button
              type="button"
              onClick={() => setMenuOpen((v) => !v)}
              aria-label={menuOpen ? "Close menu" : "Open menu"}
              aria-expanded={menuOpen}
              className="flex h-10 w-11 shrink-0 items-center justify-center rounded-xl bg-white/10 text-2xl leading-none font-bold text-white hover:bg-white/20"
            >
              {menuOpen ? "✕" : "☰"}
            </button>
          </div>
        </div>
        {menuOpen ? (
          <nav aria-label="FOOTGOAL menu" className="border-t border-white/10">
            <div className="mx-auto max-h-[82dvh] max-w-7xl overflow-y-auto px-3 py-3 sm:px-4">
              <div className="ml-auto w-full max-w-sm rounded-2xl bg-white p-3 text-zinc-900 shadow-xl">
                <input
                  ref={searchInputRef}
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="🔍 Search teams, players, leagues… (Ctrl+K)"
                  aria-label="Search teams, players, leagues"
                  className="w-full rounded-full border border-zinc-200 bg-zinc-50 px-4 py-2.5 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-emerald-500 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => { void enableNotifications(); setNotifOpen((v) => !v); }}
                  className={`mt-2 flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-bold ${notifPerm === "granted" ? "bg-emerald-600 text-white" : "hover:bg-emerald-50"}`}
                >
                  <span>🔔</span>
                  <span className="flex-1">Notifications</span>
                  <span className="text-xs font-extrabold">{notifPerm === "granted" ? "Alerts on" : "Goal alerts"} {notifOpen ? "▲" : "▼"}</span>
                </button>
                {authUser ? (
                  <div className="mt-1 rounded-xl px-3 py-2">
                    <div className="flex items-center gap-2">
                      {authUser.avatar ? (
                        <img src={authUser.avatar} alt={authUser.name} referrerPolicy="no-referrer" className="h-8 w-8 rounded-full object-cover" />
                      ) : (
                        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-amber-400 text-xs font-extrabold text-emerald-950">{authUser.name.slice(0, 1).toUpperCase()}</span>
                      )}
                      <span className="min-w-0 flex-1 truncate text-sm font-bold">{authUser.name}</span>
                      <button type="button" onClick={() => void signOut()} className="shrink-0 rounded-full bg-zinc-100 px-3 py-1.5 text-xs font-bold hover:bg-zinc-200">Sign out</button>
                    </div>
                    {isGmailAdmin ? (
                      <button type="button" onClick={() => { setMenuOpen(false); setShowAdmin(true); }} className="mt-2 w-full rounded-full bg-amber-400 px-3 py-2 text-sm font-black text-zinc-900 ring-1 ring-amber-600 hover:bg-amber-300">⚙️ Admin</button>
                    ) : null}
                  </div>
                ) : (
                  <>{renderSignInCard()}</>
                )}
                <div className="mt-1 rounded-xl bg-zinc-50 px-3 py-2.5">
                  {notifOpen ? (
                    <div className="space-y-2 pt-2.5">
                      <div className="rounded-lg bg-emerald-50 px-2.5 py-2">
                        <p className="text-xs font-extrabold text-emerald-900">📲 Phone push {pushOn ? "ON" : "OFF"} — alerts in your phone panel, even when FOOTGOAL is closed, for your favourite/followed teams.</p>
                        {authUser ? (
                          pushOn ? (
                            <button type="button" onClick={() => void disablePush()} className="mt-1.5 rounded-full bg-zinc-900 px-3 py-1.5 text-xs font-bold text-white">Turn off push</button>
                          ) : (
                            <button type="button" onClick={() => void enablePush()} className="mt-1.5 rounded-full bg-[#0a3d2a] px-3 py-1.5 text-xs font-bold text-white">Enable Notifications</button>
                          )
                        ) : (
                          <p className="mt-1 text-[11px] font-semibold text-zinc-500">Sign in with Gmail above first, then enable push here.</p>
                        )}
                        {pushNotice ? <p className="mt-1.5 text-[11px] font-semibold text-zinc-600">{pushNotice}</p> : null}
                      </div>
                      <button type="button" onClick={toggleSound} aria-label={soundOn ? "Mute notifications" : "Unmute notifications"} className="flex w-full items-center gap-2 rounded-lg bg-zinc-100 px-2.5 py-2 text-left text-xs font-extrabold text-zinc-800">
                        <span>{soundOn ? "🔊" : "🔇"}</span>
                        <span>Notification sound {soundOn ? "on" : "off"} — tap to {soundOn ? "mute" : "unmute"}</span>
                      </button>
                      {NOTIF_EVENTS.map((ev) => (
                        <label key={ev.key} className="flex items-center gap-2 text-xs font-bold text-zinc-800">
                          <input
                            type="checkbox"
                            checked={notifEnabled[ev.key]}
                            aria-label={`${ev.label} notifications on or off`}
                            onChange={(e) => {
                              const on = e.target.checked;
                              setNotifEnabled((prev) => {
                                const next = { ...prev, [ev.key]: on };
                                try { window.localStorage.setItem("footgoal-notification-enabled", JSON.stringify(next)); } catch { /* ignore */ }
                                return next;
                              });
                              if (on) void enableNotifications();
                            }}
                            className="h-4 w-4 shrink-0 accent-emerald-600"
                          />
                          <span className="w-28 shrink-0">{ev.icon} {ev.label}</span>
                          <select
                            value={notifSounds[ev.key]}
                            aria-label={`${ev.label} notification sound`}
                            onChange={(e) => {
                              const v = Number(e.target.value);
                              setNotifSounds((prev) => {
                                const next = { ...prev, [ev.key]: v };
                                try { window.localStorage.setItem("footgoal-notification-sounds", JSON.stringify(next)); } catch { /* ignore */ }
                                return next;
                              });
                              if (ev.key === "goal") {
                                setVisitorGoalSound(v);
                                try { window.localStorage.setItem("footgoal-goal-sound", String(v)); } catch { /* ignore */ }
                              }
                              setSoundOn(true);
                              try { window.localStorage.setItem("footgoal-sound", "on"); } catch { /* ignore */ }
                              interactedRef.current = true;
                            }}
                            className="min-w-0 flex-1 rounded-full border border-zinc-300 bg-white px-2 py-1.5 text-xs font-bold text-zinc-900 focus:outline-none"
                          >
                            {GOAL_SOUNDS.map((gs) => (
                              <option key={gs.id} value={gs.id}>{gs.icon} {gs.name}</option>
                            ))}
                          </select>
                        </label>
                      ))}
                      <p className="text-[11px] font-semibold text-zinc-500">
                        {notifPerm === "granted"
                          ? "✅ Phone notifications on — they drop on your phone for favourite, followed and starred matches."
                          : notifPerm === "denied"
                            ? "⚠️ Notifications are blocked in your browser settings — allow FOOTGOAL notifications there to get phone alerts."
                            : "Tap Notifications above and allow, so alerts drop on your phone."}{" "}
                        Tick each event on/off and pick its sound. With phone push ON above, alerts reach your phone panel even when FOOTGOAL is closed. Event ticks below control both in-app and push alerts.
                      </p>
                    </div>
                  ) : null}
                </div>
                <details className="group mt-2 rounded-xl bg-amber-100 px-3 py-2.5 ring-1 ring-amber-300">
                  <summary className="flex cursor-pointer list-none items-center gap-2 text-sm font-extrabold text-zinc-900 [&::-webkit-details-marker]:hidden">
                    <span className="min-w-0 flex-1 truncate">⭐ My Favourite Teams{favTeams.length > 0 ? ` · ${favTeams.map((f) => `${f.icon} ${f.name}`).join(" · ")}` : ""} <span className="text-xs font-bold text-zinc-400">({favTeams.length}/2)</span></span>
                    <span aria-hidden="true" className="shrink-0 text-zinc-400 transition-transform group-open:rotate-180">▼</span>
                  </summary>
                  <div className="pt-2">
                    <FavouritePicker favs={favTeams} onToggle={toggleFavTeam} />
                    {favNotice ? <p className="mt-2 text-xs font-bold text-emerald-700">{favNotice}</p> : null}
                  </div>
                </details>
                <details className="group mt-2 rounded-xl bg-zinc-50 px-3 py-2.5">
                  <summary className="flex cursor-pointer list-none items-center gap-2 text-sm font-extrabold text-zinc-900 [&::-webkit-details-marker]:hidden">
                    <span className="min-w-0 flex-1 truncate">⚙ Filters <span className="font-semibold text-zinc-500">· {leagueLabel} · {filterLabel} <span className="text-[11px] tabular-nums opacity-70">{counts[filter]}</span></span></span>
                    <span aria-hidden="true" className="shrink-0 text-zinc-400 transition-transform group-open:rotate-180">▼</span>
                  </summary>
                  <div className="space-y-2.5 pt-2.5">
                    <div className="relative">
                      <div className="flex snap-x gap-1.5 overflow-x-auto px-0.5 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                        <button type="button" onClick={() => { setFocusLeague(null); setMenuOpen(false); setPage(null); setTeamPage(null); setPlayerPage(null); setMatchPage(null); setLeaguePage(null); setMobileView("matches"); }} className={`shrink-0 snap-start rounded-full px-3 py-1.5 text-[13px] font-semibold whitespace-nowrap shadow-sm ${focusLeague === null ? "bg-[#0a3d2a] text-white" : "bg-zinc-100 text-zinc-700"}`}>🌍 All</button>
                        {enabledLeagues.map((l) => (
                          <button key={l.code} type="button" onClick={() => { setFocusLeague(l.code); setMenuOpen(false); setPage(null); setTeamPage(null); setPlayerPage(null); setMatchPage(null); setLeaguePage(null); setMobileView("matches"); }} className={`shrink-0 snap-start rounded-full px-3 py-1.5 text-[13px] font-semibold whitespace-nowrap shadow-sm ${focusLeague === l.code ? "bg-[#0a3d2a] text-white" : "bg-zinc-100 text-zinc-700"}`}>{l.flag} {l.name}</button>
                        ))}
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {FILTERS.map((f) => (
                        <button key={f.key} type="button" onClick={() => { setFilter(f.key); setMenuOpen(false); setPage(null); setTeamPage(null); setPlayerPage(null); setMatchPage(null); setLeaguePage(null); setMobileView("matches"); }} className={`rounded-full px-3 py-1.5 text-[13px] font-bold whitespace-nowrap shadow-sm ${filter === f.key ? (f.key === "live" ? "bg-red-600 text-white" : "bg-emerald-600 text-white") : "bg-zinc-100 text-zinc-600 hover:bg-emerald-50"}`}>
                          {f.label}<span className="ml-1 text-[11px] font-semibold tabular-nums opacity-70">{counts[f.key]}</span>
                        </button>
                      ))}
                    </div>
                    <p className="text-[11px] text-zinc-400">{fmtDay(day)}{updated ? ` · updated ${updated} WAT` : ""}</p>
                  </div>
                </details>
                <details className="group mt-2 rounded-xl bg-zinc-50 px-3 py-2.5">
                  <summary className="flex cursor-pointer list-none items-center gap-2 text-sm font-extrabold text-zinc-900 [&::-webkit-details-marker]:hidden">
                    <span className="min-w-0 flex-1 truncate">🎨 Preferences <span className="font-semibold text-zinc-500">· {prefs.theme} · {prefs.currency} · {prefs.temperature} · {prefs.distance}</span></span>
                    <span aria-hidden="true" className="shrink-0 text-zinc-400 transition-transform group-open:rotate-180">▼</span>
                  </summary>
                  <div className="space-y-2.5 pt-2.5">
                    <div className="grid grid-cols-3 gap-1.5">
                      {([["light", "☀️ Light"], ["dark", "🌙 Dark"], ["system", "📱 System"]] as const).map(([t, label]) => (
                        <button key={t} type="button" onClick={() => updatePrefs({ theme: t })} className={`rounded-full py-1.5 text-xs font-extrabold ${prefs.theme === t ? "bg-[#0a3d2a] text-white" : "bg-zinc-100 text-zinc-600"}`}>{label}</button>
                      ))}
                    </div>
                    {([
                      { label: "Currency", key: "currency", options: ["NGN ₦", "USD $", "GBP £", "EUR €"] },
                      { label: "Temperature", key: "temperature", options: ["°C", "°F"] },
                      { label: "Distance", key: "distance", options: ["km", "miles"] },
                    ] as const).map((row) => (
                      <label key={row.key} className="flex items-center justify-between gap-3 text-sm">
                        <span className="font-bold text-zinc-700">{row.label}</span>
                        <select value={prefs[row.key]} onChange={(e) => updatePrefs({ [row.key]: e.target.value })} className="rounded-full bg-zinc-100 px-3 py-1.5 text-sm font-extrabold text-zinc-800 focus:outline-none">
                          {row.options.map((o) => <option key={o} value={o}>{o}</option>)}
                        </select>
                      </label>
                    ))}
                  </div>
                </details>
                {installPrompt && !appInstalled ? (
                  <button type="button" onClick={() => void installApp()} className="mt-1 flex w-full items-center gap-3 rounded-xl bg-amber-400 px-3 py-2.5 text-left text-sm font-black text-zinc-900 ring-1 ring-amber-600 hover:bg-amber-300">
                    <span>📲</span> Install App
                  </button>
                ) : null}
                <div className="my-2 border-t border-zinc-100" />
                <button type="button" onClick={() => { setMobileView("matches"); goHome(); }} className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-bold hover:bg-emerald-50"><span>⚽</span> Matches</button>
                <button type="button" onClick={() => { setMenuOpen(false); setPage(null); setTeamPage(null); setPlayerPage(null); setMatchPage(null); setLeaguePage(null); setMobileView("leagues"); window.scrollTo({ top: 0, behavior: "smooth" }); }} className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-bold hover:bg-emerald-50"><span>🏆</span> Leagues</button>
                <button type="button" onClick={() => { setMenuOpen(false); setPage(null); setLeaguePage(null); setMobileView("news"); window.setTimeout(() => scrollTo("news"), 60); }} className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-bold hover:bg-emerald-50"><span>📰</span> News</button>
                <button type="button" onClick={() => openPage("about")} className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-bold hover:bg-emerald-50"><span>ℹ️</span> About</button>
                <button type="button" onClick={() => openPage("contact")} className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-bold hover:bg-emerald-50"><span>✉️</span> Contact</button>
                <button type="button" onClick={() => openPage("privacy")} className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-bold hover:bg-emerald-50"><span>🔒</span> Privacy Policy</button>
                <button type="button" onClick={() => openPage("terms")} className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-bold hover:bg-emerald-50"><span>📄</span> Terms</button>
              </div>
            </div>
          </nav>
        ) : null}
      </header>

      {query.trim().length >= 2 ? (
        <div className="mx-auto max-w-7xl px-3 pt-3 sm:px-4">
          <div className="overflow-hidden rounded-2xl bg-white shadow-sm">
            <p className="border-b border-zinc-100 px-4 py-2.5 text-xs font-extrabold tracking-wide text-zinc-400 uppercase">Search results</p>
            {LEAGUES.filter((l) => `${l.name} ${l.country}`.toLowerCase().includes(query.trim().toLowerCase())).slice(0, 4).map((l) => (
              <button key={l.code} type="button" onClick={() => { pickLeague(l.code); setQuery(""); setMenuOpen(false); }} className="flex w-full items-center gap-3 border-b border-zinc-50 px-4 py-2.5 text-left text-sm hover:bg-emerald-50"><span>{l.flag}</span><span className="flex-1 font-bold">{l.name}</span><span className="text-xs text-zinc-400">League · {l.country}</span></button>
            ))}
            {searchResults.map((r) => (
              <button key={`${r.type}-${r.id}`} type="button" onClick={() => { if (r.type === "team") openTeam({ id: r.id, name: r.name, league: r.league && LEAGUES.some((l) => l.code === r.league) ? r.league : "eng.1" }); else openPlayer({ id: r.id, name: r.name, league: r.league }); setQuery(""); setMenuOpen(false); }} className="flex w-full items-center gap-3 border-b border-zinc-50 px-4 py-2.5 text-left text-sm last:border-b-0 hover:bg-emerald-50">{r.type === "team" ? <span>⚽</span> : <FaceImg srcs={[searchPics[normTeam(r.name)]]} name={r.name} jersey="👤" size={28} ring="d4d4d8" />}<span className="flex-1 font-bold">{r.name}</span><span className="text-xs text-zinc-400">{r.type === "team" ? "Team" : "Player"}</span></button>
            ))}
            {searchResults.length === 0 ? <p className="px-4 py-3 text-sm text-zinc-400">Searching… teams and players from the live feed.</p> : null}
          </div>
        </div>
      ) : null}

      {authNotice ? (
        <div className="flex items-center justify-center gap-3 bg-emerald-50 px-4 py-2.5 text-center text-sm font-bold text-emerald-900">
          <span>{authNotice}</span>
          <button
            type="button"
            onClick={() => setAuthNotice("")}
            aria-label="Dismiss"
            className="rounded-full bg-emerald-900/10 px-2 py-0.5 text-xs font-extrabold hover:bg-emerald-900/20"
          >
            ✕
          </button>
        </div>
      ) : null}

      {authUser && onboardStep === 0 && !pushOn && !pushPromptDismissed && notifPerm !== "denied" && settings.vapidPublicKey ? (
        <div className="mx-auto mt-3 w-full max-w-3xl px-3 sm:px-4">
          <div className="flex flex-wrap items-center gap-3 rounded-2xl bg-[#0a3d2a] px-4 py-3.5 text-white shadow-lg">
            <span className="text-2xl">🔔</span>
            <div className="min-w-0 flex-1">
              <p className="font-extrabold">Never miss a goal from your team</p>
              <p className="text-sm text-emerald-100">Goals, red cards, lineups and full-time results straight to your phone — even when FOOTGOAL is closed.</p>
            </div>
            <button type="button" onClick={() => void enablePush()} className="rounded-full bg-amber-400 px-4 py-2 text-sm font-black text-zinc-900 hover:bg-amber-300">
              Enable Notifications
            </button>
            <button type="button" aria-label="Not now" className="rounded-full bg-white/10 px-3 py-2 text-sm font-bold hover:bg-white/20"
              onClick={() => { setPushPromptDismissed(true); try { window.localStorage.setItem("footgoal-push-prompt-dismissed", "1"); } catch { /* ignore */ } }}>
              Not now
            </button>
          </div>
          {pushNotice ? <p className="mt-2 text-center text-sm font-semibold text-zinc-600">{pushNotice}</p> : null}
        </div>
      ) : null}

      {authUser && onboardStep > 0 ? (
        <div className="fixed inset-0 z-[70] flex items-end justify-center bg-black/60 p-3 sm:items-center" role="dialog" aria-modal="true" aria-label="Welcome to FOOTGOAL">
          <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-3xl bg-white p-5 shadow-2xl">
            <p className="text-xs font-black uppercase tracking-widest text-emerald-700">Welcome, {authUser.name} ⚽ Step {onboardStep} of 2</p>
            {onboardStep === 1 ? (
              <>
                <h2 className="mt-1 text-2xl font-black text-zinc-900">Choose your favourite teams</h2>
                <p className="mt-1 text-sm font-semibold text-zinc-500">Pick up to 2 clubs or countries. {favTeams.length}/2 selected</p>
                <div className="mt-4"><FavouritePicker favs={favTeams} onToggle={toggleFavTeam} /></div>
                {favNotice ? <p className="mt-2 text-center text-sm font-bold text-emerald-700">{favNotice}</p> : null}
                <button type="button" disabled={favTeams.length === 0} onClick={() => setOnboardStep(2)} className="mt-5 w-full rounded-full bg-[#0a3d2a] py-3 text-base font-black text-white disabled:opacity-40">Continue</button>
                <button type="button" onClick={() => setOnboardStep(2)} className="mt-2 w-full rounded-full bg-zinc-100 py-2.5 text-sm font-bold text-zinc-600">Skip for now</button>
              </>
            ) : (
              <>
                <div className="mt-2 text-center text-5xl">🔔</div>
                <h2 className="mt-2 text-center text-2xl font-black text-zinc-900">Never miss a goal</h2>
                <p className="mt-1 text-center text-sm font-semibold text-zinc-500">Get goals, red cards, kick-off, half-time and full-time alerts for your favourite teams.</p>
                <button type="button" onClick={() => { void (async () => { if (settings.vapidPublicKey) await enablePush(); else await enableNotifications(); finishOnboarding(); })(); }} className="mt-5 w-full rounded-full bg-amber-400 py-3 text-base font-black text-zinc-900">Enable Notifications</button>
                <button type="button" onClick={finishOnboarding} className="mt-2 w-full rounded-full bg-zinc-100 py-2.5 text-sm font-bold text-zinc-600">Not now</button>
                {pushNotice ? <p className="mt-2 text-center text-sm font-semibold text-zinc-500">{pushNotice}</p> : null}
              </>
            )}
          </div>
        </div>
      ) : null}

      {announcement.on && announcement.text.trim() ? (
        <div className="fg-ticker-wrap px-4 py-2.5 text-sm font-extrabold text-white" style={{ backgroundColor: announcement.color }}>
          <div className="fg-ticker"><span>{announcement.text}</span><span aria-hidden="true">{announcement.text}</span></div>
        </div>
      ) : null}

      {alerts.length > 0 ? (
        <div className="pointer-events-none fixed inset-x-0 top-20 z-50 flex flex-col items-center gap-2 px-3">
          {alerts.map((a) => (
            <div
              key={a.id}
              className={`pointer-events-auto flex w-full max-w-xl items-center gap-3 rounded-2xl px-5 py-4 text-white shadow-2xl ${
                a.kind === "goal"
                  ? "animate-bounce bg-emerald-600"
                  : a.kind === "red"
                    ? "bg-red-600"
                    : a.kind === "yellow"
                      ? "bg-amber-500 text-zinc-900"
                    : a.kind === "sub"
                      ? "bg-sky-700"
                    : a.kind === "kickoff"
                      ? "bg-amber-500"
                      : a.kind === "whistle"
                        ? "bg-[#0a3d2a]"
                        : "bg-zinc-800"
              }`}
            >
              <div className="min-w-0 flex-1">
                <p className="text-2xl font-extrabold tracking-tight">{a.title}</p>
                <p className="truncate text-sm font-semibold">{a.body}</p>
              </div>
              <button
                type="button"
                aria-label="Dismiss alert"
                onClick={() => setAlerts((prev) => prev.filter((x) => x.id !== a.id))}
                className="shrink-0 rounded-full bg-white/20 px-2.5 py-1 font-bold hover:bg-white/30"
              >
                ✕
              </button>
            </div>
          ))}
        </div>
      ) : null}

      {showAdmin ? (
        <AdminView
          onClose={closeAdmin}
          gmailAdmin={isGmailAdmin}
          onGmailSignOut={() => void signOut()}
          matchCount={allMatches.length}
          liveCount={liveCount}
          favoritesCount={favorites.length}
          customNews={customNews}
          onCustomNews={updateCustomNews}
          announcement={announcement}
          onAnnouncement={updateAnnouncement}
          settings={settings}
          onSettings={updateSettings}
        />
      ) : page ? (
        <InfoPage page={page} onBack={() => goBackOr(goHome)} onNavigate={openPage} />
      ) : articlePage ? (
        <NewsReader
          key={articlePage.article.id + articleHeadline(articlePage.article)}
          article={articlePage.article}
          pool={articlePage.pool}
          fallbackPool={mergedNews}
          onBack={() => goBackOr(() => { setArticlePage(null); setMobileView("news"); })}
          onOpenArticle={openArticle}
        />
      ) : (
      <div className="mx-auto grid max-w-7xl gap-4 px-3 py-4 sm:px-4 lg:grid-cols-[220px_minmax(0,1fr)_300px]">
        {/* Left sidebar — popular leagues */}
        <aside id="leagues" className="hidden scroll-mt-24 lg:block">
          <div className="sticky top-24 overflow-hidden rounded-2xl bg-white shadow-sm">
            <button type="button" aria-expanded={topLeaguesOpen} aria-controls="top-leagues-list" onClick={() => setTopLeaguesOpen((v) => !v)} className="flex w-full items-center justify-between border-b border-zinc-100 bg-emerald-50 px-4 py-3 text-left text-xs font-extrabold tracking-wide text-emerald-800 uppercase hover:bg-emerald-100">
              <span>Top leagues</span>
              <span aria-hidden="true" className="fg-chevron text-base leading-none" style={{ transform: topLeaguesOpen ? "rotate(180deg)" : "none" }}>⌄</span>
            </button>
            <div id="top-leagues-list" className="fg-dropdown" style={{ gridTemplateRows: topLeaguesOpen ? "1fr" : "0fr", opacity: topLeaguesOpen ? 1 : 0 }} aria-hidden={!topLeaguesOpen}>
            <div>
            <button
              type="button"
              onClick={() => pickLeague(null)}
              className={`flex w-full items-center gap-2.5 px-4 py-2.5 text-left text-sm font-semibold hover:bg-emerald-50 ${
                leaguePage === null ? "bg-emerald-50 text-emerald-800" : "text-zinc-700"
              }`}
            >
              🌍 All leagues{leaguePage === null ? <span className="ml-auto font-extrabold text-emerald-700">✓</span> : null}
            </button>
            {enabledLeagues.map((l) => (
              <button
                key={l.code}
                type="button"
                onClick={() => pickLeague(l.code)}
                className={`flex w-full items-center gap-2.5 px-4 py-2.5 text-left text-sm hover:bg-emerald-50 ${
                  leaguePage?.code === l.code
                    ? "bg-emerald-50 font-bold text-emerald-800"
                    : "font-medium text-zinc-700"
                }`}
              >
                <span>{l.flag}</span>
                <span className="min-w-0">
                  <span className="block truncate">{l.name}</span>
                  <span className="block text-xs font-normal text-zinc-400">{l.country}</span>
                </span>
                {(byLeague[l.code] ?? []).some((m) => m.state === "in") ? (
                  <span className="ml-auto h-2 w-2 shrink-0 animate-pulse rounded-full bg-red-600" />
                ) : leaguePage?.code === l.code ? (
                  <span className="ml-auto font-extrabold text-emerald-700">✓</span>
                ) : null}
              </button>
            ))}
            <div className="border-t border-zinc-100 px-4 py-3">
              <input value={leagueQuery} onChange={(e) => setLeagueQuery(e.target.value)} placeholder="Search leagues…" className="w-full rounded-full bg-zinc-100 px-3 py-2 text-sm focus:outline-none" />
              <div className="mt-2 max-h-72 overflow-y-auto">
                {[...new Set(LEAGUES.map((l) => l.country))].sort().map((country) => {
                  const list = LEAGUES.filter((l) => l.country === country && `${l.name} ${l.country}`.toLowerCase().includes(leagueQuery.trim().toLowerCase()));
                  if (!list.length) return null;
                  return <div key={country}><p className="px-1 pt-2 text-[11px] font-extrabold tracking-wide text-zinc-400 uppercase">{country}</p>{list.map((l) => <button key={l.code} type="button" onClick={() => pickLeague(l.code)} className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-sm hover:bg-emerald-50"><span>{l.flag}</span><span className="truncate font-medium">{l.name}</span></button>)}</div>;
                })}
              </div>
            </div>
            </div>
            </div>
          </div>
        </aside>

        {/* Mobile leagues view */}
        {mobileView === "leagues" ? (
          <section className="overflow-hidden rounded-2xl bg-white shadow-sm lg:hidden">
            <button type="button" aria-expanded={mobileLeaguesOpen} aria-controls="mobile-leagues-list" onClick={() => setMobileLeaguesOpen((v) => !v)} className="flex w-full items-center justify-between border-b border-zinc-100 bg-emerald-50 px-4 py-3 text-left text-base font-extrabold text-emerald-800 uppercase hover:bg-emerald-100"><span>🏆 Top leagues</span><span aria-hidden="true" className="fg-chevron text-xl leading-none" style={{ transform: mobileLeaguesOpen ? "rotate(180deg)" : "none" }}>⌄</span></button>
            <div id="mobile-leagues-list" className="fg-dropdown" style={{ gridTemplateRows: mobileLeaguesOpen ? "1fr" : "0fr", opacity: mobileLeaguesOpen ? 1 : 0 }} aria-hidden={!mobileLeaguesOpen}>
            <div>
            <div className="border-b border-zinc-100 px-4 py-3"><input value={leagueQuery} onChange={(e) => setLeagueQuery(e.target.value)} placeholder="🔍 Search leagues…" className="w-full rounded-full bg-zinc-100 px-4 py-2.5 text-sm focus:outline-none" /></div>
            <button type="button" onClick={() => { pickLeague(null); setMobileView("matches"); }} className="flex w-full items-center gap-3 border-b border-zinc-50 px-4 py-3.5 text-left font-semibold text-zinc-700">🌍 All leagues{leaguePage === null ? <span className="ml-auto font-extrabold text-emerald-700">✓</span> : null}</button>
            {[...new Set(LEAGUES.map((l) => l.country))].sort().map((country) => {
              const list = LEAGUES.filter((l) => l.country === country && `${l.name} ${l.country}`.toLowerCase().includes(leagueQuery.trim().toLowerCase()));
              if (!list.length) return null;
              return (
                <div key={country}>
                  <p className="bg-zinc-50 px-4 py-2 text-xs font-extrabold tracking-wide text-zinc-400 uppercase">{country}</p>
                  {list.map((l) => (
                    <button key={l.code} type="button" onClick={() => { pickLeague(l.code); setMobileView("matches"); }} className="flex w-full items-center gap-3 border-b border-zinc-50 px-4 py-3.5 text-left last:border-b-0">
                      <span className="text-xl">{l.flag}</span>
                      <span className="min-w-0 flex-1"><span className="block truncate font-bold text-zinc-800">{l.name}</span><span className="block text-xs text-zinc-400">{l.country}{l.top ? " · Top league" : ""}</span></span>
                      <span className="text-zinc-300">›</span>
                    </button>
                  ))}
                </div>
              );
            })}
            </div>
            </div>
          </section>
        ) : null}
        {/* Main column */}
        <div className={`min-w-0 ${mobileView !== "matches" ? "max-lg:hidden" : ""}`}>
        {playerPage ? (
          <PlayerView key={playerPage.id ?? playerPage.name} player={playerPage} onBack={() => goBackOr(() => setPlayerPage(null))} />
        ) : teamPage ? (
          <TeamView key={`${teamPage.league}-${teamPage.id ?? teamPage.name}`} team={teamPage} liveMatches={byLeague[teamPage.league] ?? []} favorites={favorites} flashIds={flashIds} onFav={toggleFav} onBack={() => goBackOr(() => setTeamPage(null))} onOpenMatch={openMatch} onOpenPlayer={openPlayer} onTeam={openTeam} onOpenArticle={openArticle} />
        ) : matchPage ? (
          <MatchView
            key={matchPage.id}
            prefs={prefs}
            match={allMatches.find((m) => m.id === matchPage.id) ?? matchPage}
            liveMatches={byLeague[matchPage.league] ?? []}
            initialTab={matchTab}
            onTabChange={setMatchTab}
            followed={favorites.includes(favKey(matchPage))}
            onFollow={toggleFav}
            onBack={() => goBackOr(() => setMatchPage(null))}
            onTeam={openTeam}
            onPlayer={openPlayer}
            onOpenArticle={openArticle}
          />
        ) : leaguePage ? (
          <LeagueView
            key={leaguePage.code}
            code={leaguePage.code}
            liveMatches={byLeague[leaguePage.code] ?? []}
            initialTab={leaguePage.tab}
            onTabChange={(t) => setLeaguePage((prev) => (prev ? { ...prev, tab: t } : prev))}
            favorites={favorites}
            flashIds={flashIds}
            onFav={toggleFav}
            onBack={() => goBackOr(goHome)}
            onOpenMatch={openMatch}
            onTeam={openTeam}
            onPlayer={openPlayer}
            onOpenArticle={openArticle}
          />
        ) : (
        <main id="matches" className="min-w-0 scroll-mt-24">
          {/* Date strip with week arrows */}
          <div className="mb-2.5 flex overflow-hidden rounded-2xl bg-white shadow-sm">
            <button
              type="button"
              aria-label="Previous week"
              title="Previous week"
              onClick={() => { setDateWindow((w) => w - 7); setDay((d) => addDays(d, -7)); }}
              className="flex w-8 shrink-0 items-center justify-center text-xl font-extrabold text-[#0a3d2a] hover:bg-emerald-50 active:bg-emerald-100 sm:w-10"
            >
              ‹
            </button>
            <div className="grid min-w-0 flex-1 grid-cols-7">
            {[-3, -2, -1, 0, 1, 2, 3].map((baseOffset) => {
              const offset = dateWindow + baseOffset;
              const d = addDays(today, offset);
              const selected = ymd(d) === ymd(day);
              const isToday = ymd(d) === ymd(today);
              return (
                <button
                  key={offset}
                  type="button"
                  aria-current={isToday ? "date" : undefined}
                  onClick={() => { if (selected) { setCalMonth(new Date(d.getFullYear(), d.getMonth(), 1)); setCalOpen(true); } else setDay(d); }}
                  title={selected ? "Tap again to open calendar" : undefined}
                  className={`min-w-0 px-0.5 py-2 text-center sm:px-1 sm:py-2.5 ${
                    selected
                      ? "bg-[#0a3d2a] text-white"
                      : isToday
                        ? "bg-emerald-100 text-[#0a3d2a] shadow-[inset_0_0_0_2px_#10b981] hover:bg-emerald-200"
                        : "text-zinc-600 hover:bg-emerald-50"
                  }`}
                >
                  <span className={`block truncate text-[9px] font-bold tracking-wide uppercase sm:text-[11px] ${selected ? "text-emerald-300" : isToday ? "text-emerald-700" : "text-zinc-400"}`}>
                    {isToday
                      ? "Today"
                      : d.toLocaleDateString("en-NG", { weekday: "short", timeZone: "Africa/Lagos" })}
                  </span>
                  <span className="mt-0.5 flex items-baseline justify-center gap-0.5 whitespace-nowrap tabular-nums">
                    <span className="text-base leading-none font-extrabold sm:text-lg">
                      {d.toLocaleDateString("en-NG", { day: "numeric", timeZone: "Africa/Lagos" })}
                    </span>
                    <span className={`text-[9px] font-bold uppercase sm:text-[10px] ${selected ? "text-emerald-200" : isToday ? "text-emerald-700" : "text-zinc-400"}`}>
                      {d.toLocaleDateString("en-NG", { month: "short", timeZone: "Africa/Lagos" })}
                    </span>
                  </span>
                </button>
              );
            })}
            </div>
            <button
              type="button"
              aria-label="Next week"
              title="Next week"
              onClick={() => { setDateWindow((w) => w + 7); setDay((d) => addDays(d, 7)); }}
              className="flex w-8 shrink-0 items-center justify-center text-xl font-extrabold text-[#0a3d2a] hover:bg-emerald-50 active:bg-emerald-100 sm:w-10"
            >
              ›
            </button>
          </div>

          {calOpen ? (() => {
            const y = calMonth.getFullYear(), mo = calMonth.getMonth();
            const first = new Date(y, mo, 1);
            const start = addDays(first, -first.getDay());
            const cells = Array.from({length:42}, (_,i)=>addDays(start,i));
            const pick = (d: Date) => { setDay(d); const diff = Math.round((new Date(d.getFullYear(),d.getMonth(),d.getDate()).getTime() - new Date(today.getFullYear(),today.getMonth(),today.getDate()).getTime())/86400000); setDateWindow(diff); setCalOpen(false); };
            return (
            <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true" aria-label="Choose date" onClick={()=>setCalOpen(false)}>
              <div className="w-full max-w-sm rounded-3xl bg-white p-4 shadow-2xl" onClick={(e)=>e.stopPropagation()}>
                <div className="mb-3 flex items-center justify-between">
                  <button type="button" aria-label="Previous month" onClick={()=>setCalMonth(new Date(y,mo-1,1))} className="flex h-10 w-10 items-center justify-center rounded-full bg-zinc-100 text-xl font-extrabold text-zinc-700 hover:bg-emerald-100">‹</button>
                  <p className="text-lg font-extrabold text-zinc-900">{calMonth.toLocaleDateString("en-NG",{month:"long",year:"numeric"})}</p>
                  <button type="button" aria-label="Next month" onClick={()=>setCalMonth(new Date(y,mo+1,1))} className="flex h-10 w-10 items-center justify-center rounded-full bg-zinc-100 text-xl font-extrabold text-zinc-700 hover:bg-emerald-100">›</button>
                </div>
                <div className="grid grid-cols-7 text-center text-xs font-bold text-zinc-500">{["Sun","Mon","Tue","Wed","Thu","Fri","Sat"].map(d=><span key={d} className="py-1.5">{d}</span>)}</div>
                <div className="grid grid-cols-7 text-center">
                  {cells.map(d=>{ const inM=d.getMonth()===mo; const isT=ymd(d)===ymd(today); const sel=ymd(d)===ymd(day); return (
                    <button key={ymd(d)} type="button" onClick={()=>pick(d)} aria-current={isT?"date":undefined} className={`mx-auto my-0.5 flex h-10 w-10 items-center justify-center rounded-full text-[15px] tabular-nums ${sel?"bg-[#0a3d2a] font-extrabold text-white":isT?"bg-emerald-100 font-extrabold text-[#0a3d2a] ring-2 ring-emerald-500 hover:bg-emerald-200":inM?"font-semibold text-zinc-800 hover:bg-emerald-50":"text-zinc-300 hover:bg-zinc-50"}`}>{d.getDate()}</button>);})}
                </div>
                <div className="mt-3 flex gap-2">
                  <button type="button" onClick={()=>pick(today)} className="flex-1 rounded-full bg-emerald-600 py-2.5 font-extrabold text-white">Today</button>
                  <button type="button" onClick={()=>setCalOpen(false)} className="flex-1 rounded-full bg-zinc-100 py-2.5 font-extrabold text-zinc-700">Close</button>
                </div>
              </div>
            </div>); })() : null}
          <section className="mb-4 rounded-2xl bg-white px-3 py-3 shadow-sm">
            <input value={homeQuery} onChange={(e) => setHomeQuery(e.target.value)} placeholder="🔍 Filter leagues or teams…" aria-label="Filter leagues or teams" className="w-full rounded-full border border-zinc-200 bg-zinc-50 px-4 py-2.5 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-emerald-500 focus:outline-none" />
            <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
              <button type="button" onClick={() => setFilter(filter === "live" ? "all" : "live")} className={`rounded-full px-3.5 py-1.5 text-[13px] font-extrabold ${filter === "live" ? "bg-red-600 text-white" : "bg-zinc-100 text-zinc-600"}`}>● Live{counts.live ? ` ${counts.live}` : ""}</button>
              <button type="button" onClick={() => setFilter(filter === "ontv" ? "all" : "ontv")} className={`rounded-full px-3.5 py-1.5 text-[13px] font-extrabold ${filter === "ontv" ? "bg-emerald-600 text-white" : "bg-zinc-100 text-zinc-600"}`}>📺 On TV{counts.ontv ? ` ${counts.ontv}` : ""}</button>
              <button type="button" onClick={() => setSortByTime((v) => !v)} aria-pressed={sortByTime} className={`rounded-full px-3.5 py-1.5 text-[13px] font-extrabold ${sortByTime ? "bg-[#0a3d2a] text-white" : "bg-zinc-100 text-zinc-600"}`}>🕐 By time</button>
              <span className="ml-auto flex gap-1.5">
                <button type="button" onClick={() => { const codes = sections.map((x) => x.league.code); setCollapsedLeagues(codes); try { window.localStorage.setItem("footgoal-collapsed-leagues", JSON.stringify(codes)); } catch { /* ignore */ } }} className="rounded-full bg-zinc-100 px-3 py-1.5 text-xs font-extrabold text-zinc-600">Hide all</button>
                <button type="button" onClick={() => { setCollapsedLeagues([]); try { window.localStorage.setItem("footgoal-collapsed-leagues", "[]"); } catch { /* ignore */ } }} className="rounded-full bg-zinc-100 px-3 py-1.5 text-xs font-extrabold text-zinc-600">Show all</button>
              </span>
            </div>
            {homeQuery.trim() ? <p className="mt-2 text-xs font-semibold text-zinc-400">{sections.reduce((n, x) => n + x.matches.length, 0)} match(es) matching “{homeQuery.trim()}” <button type="button" onClick={() => setHomeQuery("")} className="font-extrabold text-emerald-700">Clear</button></p> : null}
          </section>

          {loading && allMatches.length === 0 ? (
            <div className="rounded-2xl bg-white py-16 text-center text-zinc-400 shadow-sm">
              ⚽ Loading matches…
            </div>
          ) : error && allMatches.length === 0 ? (
            <div className="rounded-2xl bg-white py-16 text-center shadow-sm">
              <p className="text-zinc-600">{error}</p>
              <button
                type="button"
                onClick={() => void load()}
                className="mt-4 rounded-full bg-emerald-600 px-6 py-2 font-bold text-white"
              >
                Retry
              </button>
            </div>
          ) : sections.length === 0 ? (
            <div className="rounded-2xl bg-white py-16 text-center text-zinc-400 shadow-sm">
              {filter === "favorites"
                ? "No favorite matches here yet. Tap ☆ on a match to follow it."
                : filter === "following"
                  ? "No followed matches today. Follow a team, league or match first."
                  : filter === "ontv"
                    ? "No Nigerian TV listings (SuperSport/GOtv/DStv) in the feed for today's matches yet."
                    : filter === "live"
                  ? "No live matches right now. Check Upcoming for kickoff times."
                  : `No matches found for ${fmtDay(day)}. Try another day or league.`}
            </div>
          ) : (
            <div className="space-y-4">
              {sections.map(({ league: l, matches }, sectionIdx) => (
                <Fragment key={l.code}>
                <section
                  id={`league-${l.code}`}
                  className="fg-card-in scroll-mt-24 overflow-hidden rounded-2xl bg-white shadow-sm"
                  style={{ animationDelay: `${Math.min(sectionIdx, 6) * 70}ms` }}
                >
                  <div className="flex items-center gap-2.5 border-b border-zinc-100 bg-zinc-50 px-4 py-2.5">
                    <span className="text-base">{l.flag}</span>
                    <button type="button" onClick={() => pickLeague(l.code)} className="min-w-0 flex-1 truncate text-left text-sm hover:underline">
                      <span className="font-extrabold text-zinc-800">{l.country} - {l.name}</span>
                    </button>
                    {matches.some((m) => m.state === "in") ? (
                      <span className="inline-flex items-center gap-1 text-xs font-bold text-red-600">
                        <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-red-600" />
                        LIVE
                      </span>
                    ) : null}
                    <button type="button" onClick={() => toggleCollapsed(l.code)} aria-label={collapsedLeagues.includes(l.code) ? `Show ${l.name} matches` : `Hide ${l.name} matches`} aria-expanded={!collapsedLeagues.includes(l.code)} className="shrink-0 rounded-full bg-zinc-100 px-2 py-1 text-xs font-black text-zinc-500">{collapsedLeagues.includes(l.code) ? "⌄" : "⌃"}</button>
                  </div>
                  {collapsedLeagues.includes(l.code) ? <p className="px-4 py-2.5 text-xs font-semibold text-zinc-400">{matches.length} match{matches.length === 1 ? "" : "es"} hidden — tap ⌄ to show</p> : matches.map((m) => (
                    <MatchRow
                      key={m.id}
                      m={m}
                      fav={favorites.includes(favKey(m))}
                      flash={flashIds.includes(m.id)}
                      onFav={toggleFav}
                      onOpen={openMatch}
                      onTeam={openTeam}
                    />
                  ))}
                </section>
                {l.code === "eng.1" || (sectionIdx === 0 && !sections.some((x) => x.league.code === "eng.1")) ? <BettingPartnersCard /> : null}
                </Fragment>
              ))}
              <AdSlot variant="in-feed" settings={settings} />
            </div>
          )}
        </main>
        )}
        </div>

        {/* Right sidebar — News, PL table + scorers */}
        <aside className={`min-w-0 ${mobileView !== "news" ? "max-lg:hidden" : ""}`}>
          <div className="space-y-4 lg:sticky lg:top-24">
            <section id="news" className="fg-card-in scroll-mt-24 overflow-hidden rounded-2xl bg-white shadow-sm">
              <button type="button" aria-expanded={newsOpen} aria-controls="news-body" onClick={() => setNewsOpen((v) => !v)} className="flex w-full items-center justify-between border-b border-zinc-100 bg-emerald-50 px-4 py-3 text-left text-sm font-extrabold text-emerald-900 hover:bg-emerald-100">
                <span>📰 News</span>
                <span aria-hidden="true" className="fg-chevron text-lg leading-none" style={{ transform: newsOpen ? "rotate(180deg)" : "none" }}>⌄</span>
              </button>
              <div id="news-body" className="fg-dropdown" style={{ gridTemplateRows: newsOpen ? "1fr" : "0fr", opacity: newsOpen ? 1 : 0 }} aria-hidden={!newsOpen}>
              <div>
              <div className="flex flex-wrap gap-2 border-b border-zinc-100 px-4 py-2.5">
                {(["foryou", "latest", "top", "rumours"] as const).map((t) => (
                  <button key={t} type="button" onClick={() => setNewsTab(t)} className={`rounded-full px-4 py-1.5 text-sm font-extrabold ${newsTab === t ? "bg-[#0a3d2a] text-white" : "bg-zinc-100 text-zinc-600"}`}>
                    {t === "foryou" ? "For you" : t === "latest" ? "Latest" : t === "top" ? "Top stories" : "Transfer rumours"}
                  </button>
                ))}
              </div>
              {trendingNews.length > 0 ? (
                <div className="border-b border-zinc-100 px-4 py-3">
                  <p className="text-xs font-extrabold tracking-wide text-zinc-400 uppercase">🔥 Trending</p>
                  <div className="mt-2 space-y-2">
                    {trendingNews.map((a, i) => (
                      <button type="button" key={a.id} onClick={() => openArticle(a, mergedNews)} className="flex w-full items-start gap-2.5 text-left">
                        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#0a3d2a] text-xs font-black text-amber-300">{i + 1}</span>
                        <span className="min-w-0"><span className="line-clamp-2 block text-sm leading-snug font-bold text-zinc-800">{articleHeadline(a)}</span><span className="text-xs text-zinc-400">{timeAgo(a.published)}</span></span>
                      </button>
                    ))}
                  </div>
                  <button type="button" onClick={() => setNewsShowAll((v) => !v)} className="mt-2 text-xs font-extrabold text-emerald-700">{newsShowAll ? "Show less" : "See more trending"}</button>
                </div>
              ) : null}
              <NewsList articles={newsTab === "latest" ? [...mergedNews].sort((a, b) => b.published.localeCompare(a.published)) : newsTab === "rumours" ? mergedNews.filter((a) => /transfer|sign|deal|loan|rumou?r|bid|contract|join|move/i.test(`${a.headline} ${a.description}`)) : newsTab === "top" ? mergedNews.filter((a) => a.image).slice(0, 12) : newsForYou} featured onOpenArticle={openArticle} />
              </div>
              </div>
            </section>
            <AdSlot variant="sidebar" settings={settings} />
            <section id="pl-table" className="fg-card-in scroll-mt-24 overflow-hidden rounded-2xl bg-white shadow-sm" style={{ animationDelay: "90ms" }}>
              <p className="border-b border-zinc-100 bg-zinc-50 px-4 py-3 text-sm font-extrabold text-zinc-800">
                🏴󠁧󠁢󠁥󠁮󠁧󠁿 Premier League
                <span className="font-semibold text-zinc-400"> · Table</span>
              </p>
              <StandingsTable rows={liveTableRows(standings["eng.1"] ?? [], byLeague["eng.1"] ?? [], "eng.1", plFinishedCounts)} mini leagueCode="eng.1" onTeam={openTeam} />
              <button
                type="button"
                onClick={() => {
                  setLeaguePage({ code: "eng.1", tab: "table" });
                  window.scrollTo({ top: 0, behavior: "smooth" });
                }}
                className="w-full border-t border-zinc-100 px-4 py-2.5 text-center text-sm font-bold text-emerald-700 hover:bg-emerald-50"
              >
                Full table →
              </button>
            </section>

            {homeScorers.length > 0 ? (
              <section className="fg-card-in overflow-hidden rounded-2xl bg-white shadow-sm" style={{ animationDelay: "160ms" }}>
                <p className="border-b border-zinc-100 bg-zinc-50 px-4 py-3 text-sm font-extrabold text-zinc-800">
                  👟 Top scorers {currentSeasonLabel()}
                  <span className="font-semibold text-zinc-400"> · Premier League</span>
                </p>
                {homeScorers.map((s, i) => (
                  <div
                    key={`${s.name}-${i}`}
                    className="flex items-center gap-3 border-b border-zinc-50 px-4 py-2 text-sm last:border-b-0"
                  >
                    <span className="w-4 text-zinc-400 tabular-nums">{tiedRank(homeScorers, i)}</span>
                    <FaceImg key={`${s.name}-${scorerPics[normTeam(s.name)] ?? ""}`} srcs={[s.headshot, scorerPics[normTeam(s.name)]]} name={s.name} jersey="" size={32} ring="d4d4d8" />
                    <span className="min-w-0 flex-1">
                      <button type="button" onClick={() => openPlayer({ id: s.id, name: s.name, team: s.team, league: "eng.1" })} className="block truncate text-left font-semibold text-zinc-800 hover:text-emerald-700 hover:underline">{s.name}</button>
                      {(s.team || (/^\s*(h\.?\s+|harvey\s+)?barnes\s*$/i.test(s.name) ? "Newcastle United" : "")) ? <span className="block truncate text-xs text-zinc-400">{s.team || (/^\s*(h\.?\s+|harvey\s+)?barnes\s*$/i.test(s.name) ? "Newcastle United" : "")}</span> : null}
                    </span>
                    <span className="font-extrabold text-emerald-700 tabular-nums">{s.goals}</span>
                  </div>
                ))}
              </section>
            ) : null}
          </div>
        </aside>
      </div>

      )}

      <footer id="about" className="scroll-mt-24 border-t border-zinc-200 bg-white pb-20 lg:pb-0">
        {!showAdmin ? (
          <div className="mx-auto max-w-3xl px-4 pt-6">
            <AdSlot variant="footer" settings={settings} />
          </div>
        ) : null}
        <div className="mx-auto max-w-5xl px-4 py-8 text-center text-sm text-zinc-500">
          <p className="text-2xl font-extrabold text-zinc-800"><span className="fg-kinetic"><span className="text-emerald-600">FOOT</span><span>GOAL</span></span> ⚽</p>
          <p className="mx-auto mt-2 max-w-md text-zinc-600">
            Live scores, fixtures, results, tables, player stats, transfers and news — all in Nigeria time.
          </p>
          <div className="mt-4 flex items-center justify-center gap-3" aria-label="Contact FOOTGOAL">
            <a href="tel:+2348105787940" aria-label="Call FOOTGOAL" title="Call" className="fg-icon flex h-11 w-11 items-center justify-center rounded-full bg-emerald-700 text-white shadow-sm transition hover:bg-emerald-800">
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor" aria-hidden="true"><path d="M6.62 10.79a15.05 15.05 0 0 0 6.59 6.59l2.2-2.2a1 1 0 0 1 1.02-.24c1.12.37 2.33.57 3.57.57a1 1 0 0 1 1 1V20a1 1 0 0 1-1 1C10.4 21 3 13.6 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.25.2 2.45.57 3.57a1 1 0 0 1-.25 1.02l-2.2 2.2Z"/></svg>
            </a>
            <a href="https://wa.me/2348105787940?text=Hello%20FOOTGOAL%2C%20I%20want%20to%20chat." target="_blank" rel="noopener noreferrer" aria-label="Chat on WhatsApp Business" title="WhatsApp Business" className="fg-icon flex h-11 w-11 items-center justify-center rounded-full bg-[#25D366] text-white shadow-sm transition hover:brightness-95">
              <svg viewBox="0 0 24 24" className="h-6 w-6" fill="currentColor" aria-hidden="true"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm5.2 14.2c-.2.6-1.3 1.2-1.8 1.2-.5.1-1 .2-3.4-.7-2.9-1.2-4.7-4.1-4.9-4.3-.1-.2-1.1-1.5-1.1-2.9s.7-2 1-2.3c.2-.3.5-.3.7-.3h.5c.2 0 .4 0 .6.5l.9 2.1c.1.2.1.4 0 .6l-.4.6-.4.5c-.1.1-.3.3-.1.6.2.3.8 1.4 1.8 2.2 1.2 1.1 2.3 1.5 2.6 1.6.3.1.5.1.7-.1l1-1.2c.2-.3.4-.2.7-.1l2.1 1c.3.2.5.3.6.4 0 .1 0 .7-.2 1.2Z"/></svg>
            </a>
            <a href="https://mail.google.com/mail/?view=cm&fs=1&to=josephbluetag@gmail.com&su=Hello%20FOOTGOAL" target="_blank" rel="noopener noreferrer" aria-label="Email FOOTGOAL" title="Email" className="fg-icon flex h-11 w-11 items-center justify-center rounded-full bg-white shadow ring-2 ring-zinc-300 transition hover:bg-zinc-50">
              <svg viewBox="0 0 24 24" className="h-6 w-6" aria-hidden="true"><path fill="#EA4335" d="M3 5h3v14H3z"/><path fill="#FBBC04" d="M21 5h-3v14h3z"/><path fill="#34A853" d="M18 19h-3v-6.5l3-2.3z"/><path fill="#4285F4" d="M6 19h3v-6.5L6 10.2z"/><path fill="#C5221F" d="m12 13.2-6-4.5V5l6 4.5L18 5v3.7z"/></svg>
            </a>
          </div>
          <nav aria-label="Footer" className="mx-auto mt-5 flex max-w-3xl flex-wrap items-center justify-center gap-x-4 gap-y-2 font-semibold text-zinc-700">
            <button type="button" className="hover:text-emerald-700" onClick={goHome}>Matches</button>
            <button type="button" className="hover:text-emerald-700" onClick={() => { setArticlePage(null); setPage(null); setLeaguePage(null); setMobileView("news"); window.setTimeout(() => scrollTo("news"), 60); }}>News</button>
            <button type="button" className="hover:text-emerald-700" onClick={() => { setPage(null); setLeaguePage({ code: "eng.1", tab: "transfers" }); window.scrollTo({ top: 0, behavior: "smooth" }); }}>Transfer Center</button>
            <button type="button" className="hover:text-emerald-700" onClick={() => { setPage(null); setLeaguePage({ code: "eng.1", tab: "transfers" }); window.scrollTo({ top: 0, behavior: "smooth" }); }}>Rumors</button>
            <button type="button" className="hover:text-emerald-700" onClick={() => setInfo("tv")}>TV schedules</button>
            <button type="button" className="hover:text-emerald-700" onClick={() => openPage("about")}>About</button>
            <a href="/contact" className="hover:text-emerald-700">Contact</a>
            <a href="/privacy" className="hover:text-emerald-700">Privacy Policy</a>
            <a href="/terms" className="hover:text-emerald-700">Terms</a>
            <button type="button" className="hover:text-emerald-700" onClick={() => setInfo("faq")}>FAQ</button>
            <button type="button" className="hover:text-emerald-700" onClick={() => { setPage(null); setLeaguePage({ code: "fifa.world", tab: "overview" }); window.scrollTo({ top: 0, behavior: "smooth" }); }}>FIFA Rankings</button>
            <button type="button" className="hover:text-emerald-700" onClick={() => setInfo("predictor")}>Predictor</button>
            <button type="button" className="hover:text-emerald-700" onClick={() => setInfo("newsletter")}>Newsletter</button>
            {installPrompt && !appInstalled ? (
              <button type="button" className="font-extrabold text-emerald-700 hover:text-emerald-800" onClick={() => void installApp()}>📲 Install App</button>
            ) : null}
          </nav>
          <a href="https://wa.me/2348105787940?text=Hello%20FOOTGOAL%2C%20I%20want%20to%20chat." target="_blank" rel="noopener noreferrer" aria-label="Chat on WhatsApp Business" className="fg-powered fg-icon mx-auto mt-5 block w-fit max-w-full rounded-full bg-emerald-50 px-2.5 py-1 text-[10px] font-extrabold leading-snug text-[#042f24] ring-2 ring-[#042f24] transition hover:-translate-y-0.5 sm:text-xs">FOOTGOAL ⚽ Powered by JOETECH SOLUTIONS</a>
        </div>
      </footer>

      {/* Mobile bottom navigation (phone only) */}
      <nav className={`fixed inset-x-0 bottom-0 z-40 ${showAdmin ? "hidden" : "grid"} grid-cols-4 border-t border-white/10 bg-[#0a3d2a] pb-[env(safe-area-inset-bottom)] text-white shadow-2xl lg:hidden`} aria-label="FOOTGOAL">
        {([
          { key: "matches", icon: "⚽", label: "Matches" },
          { key: "leagues", icon: "🏆", label: "Leagues" },
          { key: "news", icon: "📰", label: "News" },
          { key: "more", icon: "☰", label: "More" },
        ] as const).map((item) => {
          const active = item.key === "more" ? moreOpen : mobileView === item.key && !moreOpen;
          return (
            <button key={item.key} type="button" onClick={() => {
              if (item.key === "more") { setMoreOpen(true); return; }
              setMoreOpen(false); setPage(null); setMobileView(item.key);
              if (item.key === "matches") goHome();
              if (item.key === "news") { setArticlePage(null); setLeaguePage(null); setMatchPage(null); }
              window.scrollTo({ top: 0, behavior: "smooth" });
            }} className={`flex flex-col items-center gap-0.5 py-2.5 text-[11px] font-extrabold ${active ? "text-amber-300" : "text-emerald-100/80"}`}>
              <span className="text-xl leading-none">{item.icon}</span>{item.label}
            </button>
          );
        })}
      </nav>

      {moreOpen ? (
        <div className="fixed inset-0 z-50 bg-black/50 lg:hidden" role="dialog" aria-modal="true" aria-label="More settings" onClick={() => setMoreOpen(false)}>
          <div className="absolute inset-x-0 bottom-0 max-h-[88dvh] overflow-y-auto rounded-t-3xl bg-white p-5 pb-24 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-xl font-extrabold text-zinc-900">☰ More</h2>
              <button type="button" aria-label="Close" onClick={() => setMoreOpen(false)} className="rounded-full bg-zinc-100 px-3 py-1 font-bold text-zinc-600">✕</button>
            </div>
            {authUser ? (
              <div className="flex items-center gap-3 rounded-2xl bg-emerald-50 px-4 py-3">
                {authUser.avatar ? <img src={authUser.avatar} alt="" referrerPolicy="no-referrer" className="h-10 w-10 rounded-full object-cover" /> : <span className="flex h-10 w-10 items-center justify-center rounded-full bg-amber-400 font-extrabold text-emerald-950">{authUser.name.slice(0, 1).toUpperCase()}</span>}
                <span className="min-w-0 flex-1"><span className="block truncate font-extrabold text-zinc-800">{authUser.name}</span><span className="block truncate text-xs text-zinc-500">{authUser.email}</span></span>
                <button type="button" onClick={() => void signOut()} className="rounded-full bg-white px-3 py-1.5 text-xs font-extrabold text-zinc-700 shadow-sm">Sign out</button>
              </div>
            ) : (
              <>{renderSignInCard()}</>
            )}
            {isGmailAdmin ? (
              <button type="button" onClick={() => { setMoreOpen(false); setShowAdmin(true); }} className="mt-3 flex w-full items-center justify-center gap-2 rounded-2xl bg-amber-400 py-3 font-black text-zinc-900 ring-1 ring-amber-600 shadow-sm">
                ⚙️ Open Admin Dashboard
              </button>
            ) : null}
            <p className="mt-5 text-xs font-extrabold tracking-wide text-zinc-400 uppercase">Theme</p>
            <div className="mt-2 grid grid-cols-3 gap-2">
              {(["light", "dark", "system"] as const).map((t) => (
                <button key={t} type="button" onClick={() => updatePrefs({ theme: t })} className={`rounded-2xl py-3 font-extrabold capitalize ${prefs.theme === t ? "bg-[#0a3d2a] text-white" : "bg-zinc-100 text-zinc-600"}`}>{t === "light" ? "☀️ Light" : t === "dark" ? "🌙 Dark" : "📱 System"}</button>
              ))}
            </div>
            {([
              { label: "Language", key: "language", options: ["English"] },
              { label: "Currency", key: "currency", options: ["NGN ₦", "USD $", "GBP £", "EUR €"] },
              { label: "Odds format", key: "odds", options: ["Decimal", "Fractional", "American"] },
              { label: "Temperature", key: "temperature", options: ["°C", "°F"] },
            ] as const).map((row) => (
              <label key={row.key} className="mt-4 flex items-center justify-between gap-3 border-b border-zinc-50 pb-3">
                <span className="font-bold text-zinc-700">{row.label}</span>
                <select value={prefs[row.key]} onChange={(e) => updatePrefs({ [row.key]: e.target.value })} className="rounded-full bg-zinc-100 px-3 py-2 text-sm font-extrabold text-zinc-800 focus:outline-none">
                  {row.options.map((o) => <option key={o} value={o}>{o}</option>)}
                </select>
              </label>
            ))}
            <div className="mt-5 grid grid-cols-2 gap-2 text-sm font-extrabold">
              {([["about", "About"], ["contact", "Contact"], ["privacy", "Privacy Policy"], ["terms", "Terms"]] as const).map(([k, label]) => (
                <button key={k} type="button" onClick={() => openPage(k)} className="rounded-2xl bg-zinc-100 py-3 text-zinc-700">{label}</button>
              ))}
            </div>
            <p className="mt-4 text-center text-xs text-zinc-400">FOOTGOAL ⚽ Powered by JOETECH SOLUTIONS</p>
          </div>
        </div>
      ) : null}

      {info ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-4" role="dialog" aria-modal="true">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <h2 className="text-xl font-extrabold text-zinc-900">
                {info === "tv" ? "TV schedules" : info === "faq" ? "FAQ" : info === "predictor" ? "Predictor" : "Newsletter"}
              </h2>
              <button type="button" aria-label="Close" onClick={() => setInfo(null)} className="rounded-full bg-zinc-100 px-2.5 py-1 font-bold text-zinc-600">✕</button>
            </div>
            {info === "tv" ? (
              <div className="mt-3">
                {allMatches.filter((m) => nigerianTvChannels(m.broadcast).length > 0).length > 0 ? (
                  <div className="max-h-[50dvh] space-y-2 overflow-y-auto">
                    {allMatches.filter((m) => nigerianTvChannels(m.broadcast).length > 0).sort((a, b) => a.date.localeCompare(b.date)).map((m) => (
                      <button key={`tvm-${m.id}`} type="button" onClick={() => { setInfo(null); openMatch(m); }} className="flex w-full min-w-0 items-center gap-2 rounded-xl bg-zinc-50 px-3 py-2.5 text-left hover:bg-emerald-50">
                        <span className="shrink-0 text-xs font-black text-zinc-500 tabular-nums">{m.state === "in" ? "LIVE" : fmtTime(m.date)}</span>
                        <span className="min-w-0 flex-1"><span className="block truncate text-sm font-bold text-zinc-800">{m.home.name} vs {m.away.name}</span><span className="block truncate text-xs font-semibold text-emerald-700">📺 {nigerianTvChannels(m.broadcast).join(", ")}</span></span>
                      </button>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm leading-relaxed text-zinc-600">No Nigerian TV listings (SuperSport/GOtv/DStv/Canal+/StarTimes) in the feed for today's matches yet. Kickoff times are on the home page in Nigeria time (WAT) — check back closer to kickoff.</p>
                )}
              </div>
            ) : info === "faq" ? (
              <div className="mt-3 space-y-3 text-sm leading-relaxed text-zinc-600">
                <p><strong className="text-zinc-800">How fast are scores?</strong> The live clock ticks every second and live scores refresh every second while a match is live, with goal, red-card and full-time alerts.</p>
                <p><strong className="text-zinc-800">Do I need an account?</strong> No. Star matches and follow leagues — they are saved on your device.</p>
                <p><strong className="text-zinc-800">Which leagues?</strong> Premier League, Champions League, LaLiga, Bundesliga, Serie A, Europa League, Ligue 1, World Cup, NPFL and FA Cup.</p>
              </div>
            ) : info === "predictor" ? (
              <p className="mt-3 text-sm leading-relaxed text-zinc-600">
                The FOOTGOAL Predictor game is coming soon — predict scores, earn points and compete
                with friends. Keep following your favorite leagues meanwhile.
              </p>
            ) : newsletterDone ? (
              <p className="mt-3 text-sm leading-relaxed text-zinc-600">
                ✅ You are on the list on this device. FOOTGOAL news updates will launch soon.
              </p>
            ) : (
              <form
                className="mt-3"
                onSubmit={(e) => {
                  e.preventDefault();
                  try {
                    const email = newsletterEmail.trim().toLowerCase();
                    const list = loadSubscribers();
                    if (email && !list.includes(email)) lsSet(KEY_SUBSCRIBERS, [email, ...list]);
                    if (email) sbInsertNewsletter(email);
                    window.localStorage.setItem("footgoal-newsletter", email);
                  } catch {
                    /* ignore */
                  }
                  setNewsletterDone(true);
                }}
              >
                <p className="text-sm leading-relaxed text-zinc-600">
                  Get FOOTGOAL headlines and big-match alerts. Sign-up is saved on this device for now.
                </p>
                <input
                  type="email"
                  required
                  value={newsletterEmail}
                  onChange={(e) => setNewsletterEmail(e.target.value)}
                  placeholder="Your email address"
                  className="mt-3 w-full rounded-full border border-zinc-200 px-4 py-2.5 text-sm focus:border-emerald-500 focus:outline-none"
                />
                <button type="submit" className="mt-3 w-full rounded-full bg-emerald-600 py-2.5 font-extrabold text-white hover:bg-emerald-700">
                  Join newsletter
                </button>
              </form>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}

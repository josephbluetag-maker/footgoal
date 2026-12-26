import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

const DESCRIPTION =
  "FOOTGOAL — live football scores, fixtures, results and league tables. Premier League, La Liga, Serie A, Bundesliga, Ligue 1, Champions League and NPFL, updated every minute.";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "FOOTGOAL — Live Football Scores" },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: "FOOTGOAL — Live Football Scores" },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: FootGoal,
});

const LEAGUES = [
  { code: "eng.1", name: "Premier League", country: "England", flag: "🏴󠁧󠁢󠁥󠁮󠁧󠁿" },
  { code: "esp.1", name: "La Liga", country: "Spain", flag: "🇪🇸" },
  { code: "ita.1", name: "Serie A", country: "Italy", flag: "🇮🇹" },
  { code: "ger.1", name: "Bundesliga", country: "Germany", flag: "🇩🇪" },
  { code: "fra.1", name: "Ligue 1", country: "France", flag: "🇫🇷" },
  { code: "uefa.champions", name: "Champions League", country: "Europe", flag: "⭐" },
  { code: "nga.1", name: "NPFL", country: "Nigeria", flag: "🇳🇬" },
] as const;

type LeagueCode = (typeof LEAGUES)[number]["code"];
type Filter = "all" | "live" | "finished" | "upcoming" | "favorites";

type Team = { name: string; logo?: string; score?: string; winner?: boolean };
type Goal = { minute: string; player: string; team: string };
type Alert = { id: number; kind: "goal" | "red" | "ft"; title: string; body: string };
type Match = {
  id: string;
  league: LeagueCode;
  date: string;
  state: "pre" | "in" | "post";
  detail: string;
  clock?: string;
  home: Team;
  away: Team;
  venue?: string;
  goals: Goal[];
  redCards: Goal[];
};
type Row = {
  pos: number;
  name: string;
  logo?: string;
  p: string;
  w: string;
  d: string;
  l: string;
  gd: string;
  pts: string;
};
type Scorer = { name: string; team: string; goals: string };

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

/* eslint-disable @typescript-eslint/no-explicit-any */
function parseMatches(data: any, league: LeagueCode): Match[] {
  const events: any[] = data?.events ?? [];
  return events.map((e) => {
    const comp = e.competitions?.[0] ?? {};
    const cs: any[] = comp.competitors ?? [];
    const mk = (c: any): Team => ({
      name: c?.team?.displayName ?? "TBC",
      logo: c?.team?.logo,
      score: c?.score,
      winner: c?.winner,
    });
    const goals: Goal[] = (comp.details ?? [])
      .filter((x: any) => x.scoringPlay)
      .map((x: any) => ({
        minute: x.clock?.displayValue ?? "",
        player: x.athletesInvolved?.[0]?.displayName ?? "Goal",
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
      league,
      date: e.date,
      state: e.status?.type?.state ?? "pre",
      detail: e.status?.type?.shortDetail ?? e.status?.type?.detail ?? "",
      clock: e.status?.displayClock,
      home: mk(cs.find((c) => c.homeAway === "home") ?? cs[0]),
      away: mk(cs.find((c) => c.homeAway === "away") ?? cs[1]),
      venue: comp.venue?.fullName,
      goals,
      redCards,
    };
  });
}
function parseStandings(data: any): Row[] {
  const entries: any[] = data?.children?.[0]?.standings?.entries ?? data?.standings?.entries ?? [];
  return entries.map((en, i) => {
    const stat = (n: string) =>
      String(en.stats?.find((s: any) => s.name === n)?.displayValue ?? "-");
    return {
      pos: i + 1,
      name: en.team?.displayName ?? "",
      logo: en.team?.logos?.[0]?.href,
      p: stat("gamesPlayed"),
      w: stat("wins"),
      d: stat("ties"),
      l: stat("losses"),
      gd: stat("pointDifferential"),
      pts: stat("points"),
    };
  });
}
function parseScorers(data: any): Scorer[] {
  const cats: any[] = data?.categories ?? data?.leaders ?? [];
  const goalsCat =
    cats.find((c) => /goal/i.test(String(c?.name ?? c?.displayName ?? ""))) ?? cats[0];
  const leaders: any[] = goalsCat?.leaders ?? [];
  return leaders.slice(0, 5).map((l) => ({
    name: l.athlete?.displayName ?? l.athlete?.shortName ?? "",
    team: l.athlete?.team?.displayName ?? l.team?.displayName ?? "",
    goals: String(l.displayValue ?? l.value ?? ""),
  })).filter((s) => s.name);
}
/* eslint-enable @typescript-eslint/no-explicit-any */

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

function MatchRow({
  m,
  fav,
  flash,
  onFav,
}: {
  m: Match;
  fav: boolean;
  flash?: boolean;
  onFav: (m: Match) => void;
}) {
  const [open, setOpen] = useState(false);
  const live = m.state === "in";
  const done = m.state === "post";
  return (
    <div
      className={`border-b border-zinc-100 transition-colors duration-1000 last:border-b-0 ${
        flash ? "bg-emerald-200" : live ? "bg-red-50/60" : ""
      }`}
    >
      <div className="flex items-center gap-1 px-2 py-2.5 sm:gap-2 sm:px-3">
        <button
          type="button"
          onClick={() => setOpen(!open)}
          className="grid min-w-0 flex-1 grid-cols-[52px_minmax(0,1fr)_64px_minmax(0,1fr)] items-center gap-1 text-left sm:grid-cols-[64px_minmax(0,1fr)_76px_minmax(0,1fr)] sm:gap-2"
        >
          <span
            className={`text-xs font-bold tabular-nums ${
              live ? "text-red-600" : done ? "text-zinc-400" : "text-zinc-500"
            }`}
          >
            {live ? (
              <span className="inline-flex items-center gap-1">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-red-600" />
                {m.clock || m.detail || "LIVE"}
              </span>
            ) : done ? (
              "FT"
            ) : (
              fmtTime(m.date)
            )}
          </span>
          <span className="flex min-w-0 items-center justify-end gap-2">
            <span
              className={`truncate text-right text-sm ${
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
              className={`truncate text-sm ${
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
            {live ? <span className="text-red-600"> · LIVE {m.clock ?? m.detail}</span> : null}
            {done ? <span className="text-zinc-400"> · Full time</span> : null}
          </p>
          <p>
            📅 {fmtDay(new Date(m.date))} · {fmtTime(m.date)} (Nigeria time)
          </p>
          {m.venue ? <p>🏟️ {m.venue}</p> : null}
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

function StandingsTable({ rows, mini = false }: { rows: Row[]; mini?: boolean }) {
  const shown = mini ? rows.slice(0, 10) : rows;
  if (rows.length === 0) {
    return <p className="px-4 py-6 text-center text-sm text-zinc-400">Table loading or not available.</p>;
  }
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-zinc-100 text-left text-xs text-zinc-400">
            <th className="px-3 py-2 font-semibold">#</th>
            <th className="px-2 py-2 font-semibold">Team</th>
            <th className="px-1.5 py-2 text-center font-semibold">P</th>
            {!mini ? <th className="px-1.5 py-2 text-center font-semibold">W</th> : null}
            {!mini ? <th className="px-1.5 py-2 text-center font-semibold">D</th> : null}
            {!mini ? <th className="px-1.5 py-2 text-center font-semibold">L</th> : null}
            <th className="px-1.5 py-2 text-center font-semibold">GD</th>
            <th className="px-3 py-2 text-center font-semibold">Pts</th>
          </tr>
        </thead>
        <tbody>
          {shown.map((r) => (
            <tr
              key={r.pos}
              className={`border-b border-zinc-50 last:border-b-0 ${
                r.pos <= 4 ? "bg-emerald-50/70" : ""
              }`}
            >
              <td className="px-3 py-1.5 text-zinc-400 tabular-nums">{r.pos}</td>
              <td className="max-w-0 px-2 py-1.5">
                <span className="flex items-center gap-2 font-medium text-zinc-800">
                  {r.logo ? (
                    <img src={r.logo} alt="" width={18} height={18} className="h-[18px] w-[18px] shrink-0 object-contain" loading="lazy" />
                  ) : null}
                  <span className="truncate">{r.name}</span>
                </span>
              </td>
              <td className="px-1.5 py-1.5 text-center tabular-nums">{r.p}</td>
              {!mini ? <td className="px-1.5 py-1.5 text-center tabular-nums">{r.w}</td> : null}
              {!mini ? <td className="px-1.5 py-1.5 text-center tabular-nums">{r.d}</td> : null}
              {!mini ? <td className="px-1.5 py-1.5 text-center tabular-nums">{r.l}</td> : null}
              <td className="px-1.5 py-1.5 text-center tabular-nums">{r.gd}</td>
              <td className="px-3 py-1.5 text-center font-extrabold text-emerald-700 tabular-nums">{r.pts}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function FootGoal() {
  const [today] = useState<Date>(() => new Date());
  const [day, setDay] = useState<Date>(() => new Date());
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");
  const [focusLeague, setFocusLeague] = useState<LeagueCode | null>(null);
  const [byLeague, setByLeague] = useState<Partial<Record<LeagueCode, Match[]>>>({});
  const [standings, setStandings] = useState<Partial<Record<LeagueCode, Row[]>>>({});
  const [scorers, setScorers] = useState<Scorer[]>([]);
  const [openTable, setOpenTable] = useState<LeagueCode | null>(null);
  const [favorites, setFavorites] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [updated, setUpdated] = useState("");
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [flashIds, setFlashIds] = useState<string[]>([]);
  const [soundOn, setSoundOn] = useState(true);
  const [notifPerm, setNotifPerm] = useState<string>("default");
  const prevRef = useRef<Map<string, { home: number; away: number; state: string; reds: number }>>(
    new Map(),
  );
  const prevDayRef = useRef<string>("");
  const interactedRef = useRef(false);
  const audioRef = useRef<AudioContext | null>(null);
  const soundRef = useRef(true);
  soundRef.current = soundOn;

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

  const beep = useCallback(() => {
    if (!soundRef.current || !interactedRef.current) return;
    try {
      const Ctx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctx) return;
      audioRef.current = audioRef.current ?? new Ctx();
      const ctx = audioRef.current;
      void ctx.resume();
      [880, 1320].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.frequency.value = freq;
        osc.type = "sine";
        gain.gain.setValueAtTime(0.18, ctx.currentTime + i * 0.22);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + i * 0.22 + 0.35);
        osc.connect(gain).connect(ctx.destination);
        osc.start(ctx.currentTime + i * 0.22);
        osc.stop(ctx.currentTime + i * 0.22 + 0.4);
      });
    } catch {
      /* ignore */
    }
  }, []);

  const pushAlert = useCallback(
    (kind: Alert["kind"], title: string, body: string, matchId: string) => {
      const id = Date.now() + Math.random();
      setAlerts((prev) => [{ id, kind, title, body }, ...prev].slice(0, 4));
      window.setTimeout(() => setAlerts((prev) => prev.filter((a) => a.id !== id)), 12_000);
      setFlashIds((prev) => [...new Set([...prev, matchId])]);
      window.setTimeout(
        () => setFlashIds((prev) => prev.filter((x) => x !== matchId)),
        12_000,
      );
      beep();
      try {
        if ("Notification" in window && Notification.permission === "granted") {
          new Notification(`FOOTGOAL ${title}`, { body });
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
      if ("Notification" in window) setNotifPerm(await Notification.requestPermission());
    } catch {
      /* ignore */
    }
  };

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem("footgoal-favorites");
      if (raw) setFavorites(JSON.parse(raw) as string[]);
    } catch {
      /* ignore */
    }
  }, []);

  const toggleFav = useCallback((m: Match) => {
    setFavorites((prev) => {
      const key = favKey(m);
      const next = prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key];
      try {
        window.localStorage.setItem("footgoal-favorites", JSON.stringify(next));
      } catch {
        /* ignore */
      }
      return next;
    });
  }, []);

  const load = useCallback(async () => {
    const results = await Promise.allSettled(
      LEAGUES.map(async (l) => {
        const res = await fetch(
          `https://site.api.espn.com/apis/site/v2/sports/soccer/${l.code}/scoreboard?dates=${ymd(day)}`,
        );
        if (!res.ok) throw new Error(String(res.status));
        return [l.code, parseMatches(await res.json(), l.code)] as const;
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
    if (ok === 0) {
      setError("Could not load scores. Check your connection and try again.");
    } else {
      const dayKey = ymd(day);
      const fresh = LEAGUES.flatMap((l) => next[l.code] ?? []);
      if (prevDayRef.current === dayKey && prevRef.current.size > 0) {
        for (const m of fresh) {
          const prev = prevRef.current.get(m.id);
          if (!prev) continue;
          const home = Number(m.home.score ?? 0);
          const away = Number(m.away.score ?? 0);
          const score = `${m.home.name} ${home} - ${away} ${m.away.name}`;
          if (home + away > prev.home + prev.away) {
            const last = m.goals[m.goals.length - 1];
            pushAlert(
              "goal",
              "⚽ GOAL!",
              last ? `${score} · ${last.player} ${last.minute}` : score,
              m.id,
            );
          }
          if (m.redCards.length > prev.reds) {
            const card = m.redCards[m.redCards.length - 1];
            pushAlert(
              "red",
              "🟥 RED CARD!",
              card ? `${score} · ${card.player} ${card.minute}` : score,
              m.id,
            );
          }
          if (prev.state === "in" && m.state === "post") {
            pushAlert("ft", "🏁 FULL TIME", score, m.id);
          }
        }
      }
      prevDayRef.current = dayKey;
      prevRef.current = new Map(
        fresh.map((m) => [
          m.id,
          {
            home: Number(m.home.score ?? 0),
            away: Number(m.away.score ?? 0),
            state: m.state,
            reds: m.redCards.length,
          },
        ]),
      );
      setByLeague(next);
      setError("");
      setUpdated(fmtTime(new Date().toISOString()));
    }
    setLoading(false);
  }, [day, pushAlert]);

  const anyLive = LEAGUES.some((l) => (byLeague[l.code] ?? []).some((m) => m.state === "in"));
  useEffect(() => {
    setLoading(true);
    void load();
  }, [load]);
  useEffect(() => {
    const t = setInterval(() => void load(), anyLive ? 10_000 : 60_000);
    return () => clearInterval(t);
  }, [load, anyLive]);

  const loadStandings = useCallback(
    async (code: LeagueCode) => {
      if (standings[code]) return;
      try {
        const res = await fetch(`https://site.api.espn.com/apis/v2/sports/soccer/${code}/standings`);
        const rows = parseStandings(await res.json());
        setStandings((prev) => ({ ...prev, [code]: rows }));
      } catch {
        setStandings((prev) => ({ ...prev, [code]: [] }));
      }
    },
    [standings],
  );

  useEffect(() => {
    void loadStandings("eng.1");
    fetch("https://site.api.espn.com/apis/site/v2/sports/soccer/eng.1/leaders")
      .then((r) => r.json())
      .then((d) => setScorers(parseScorers(d)))
      .catch(() => setScorers([]));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const allMatches = useMemo(() => LEAGUES.flatMap((l) => byLeague[l.code] ?? []), [byLeague]);
  const liveCount = allMatches.filter((m) => m.state === "in").length;

  const counts = useMemo(
    () => ({
      all: allMatches.length,
      live: liveCount,
      finished: allMatches.filter((m) => m.state === "post").length,
      upcoming: allMatches.filter((m) => m.state === "pre").length,
      favorites: allMatches.filter((m) => favorites.includes(favKey(m))).length,
    }),
    [allMatches, liveCount, favorites],
  );

  const sections = useMemo(() => {
    const q = query.trim().toLowerCase();
    const rank = { in: 0, pre: 1, post: 2 } as const;
    return LEAGUES.filter((l) => !focusLeague || l.code === focusLeague)
      .map((l) => {
        const list = (byLeague[l.code] ?? []).filter((m) => {
          if (filter === "live" && m.state !== "in") return false;
          if (filter === "finished" && m.state !== "post") return false;
          if (filter === "upcoming" && m.state !== "pre") return false;
          if (filter === "favorites" && !favorites.includes(favKey(m))) return false;
          if (
            q &&
            !m.home.name.toLowerCase().includes(q) &&
            !m.away.name.toLowerCase().includes(q)
          ) {
            return false;
          }
          return true;
        });
        return {
          league: l,
          matches: [...list].sort(
            (a, b) => rank[a.state] - rank[b.state] || a.date.localeCompare(b.date),
          ),
        };
      })
      .filter((s) => s.matches.length > 0 || openTable === s.league.code);
  }, [byLeague, filter, query, favorites, focusLeague, openTable]);

  const scrollTo = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
  };
  const pickLeague = (code: LeagueCode | null) => {
    setFocusLeague(code);
    window.setTimeout(() => scrollTo(code ? `league-${code}` : "matches"), 60);
  };
  const toggleTable = (code: LeagueCode) => {
    if (openTable === code) {
      setOpenTable(null);
    } else {
      setOpenTable(code);
      void loadStandings(code);
    }
  };

  const FILTERS: { key: Filter; label: string }[] = [
    { key: "all", label: "All" },
    { key: "live", label: "Live" },
    { key: "finished", label: "Finished" },
    { key: "upcoming", label: "Upcoming" },
    { key: "favorites", label: "★ Favorites" },
  ];

  return (
    <div className="min-h-dvh bg-zinc-100 font-sans text-zinc-900">
      <header className="sticky top-0 z-20 bg-[#0a3d2a] text-white shadow-md">
        <div className="mx-auto flex max-w-7xl items-center gap-3 px-4 py-3">
          <p className="flex items-center gap-2 text-2xl font-extrabold tracking-tight">
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-lg">⚽</span>
            <span>
              <span className="text-emerald-300">FOOT</span>GOAL
            </span>
          </p>
          <nav className="ml-2 hidden items-center gap-1 text-sm font-semibold md:flex">
            <button type="button" onClick={() => scrollTo("matches")} className="rounded-full px-3 py-1.5 hover:bg-white/10">
              Matches
            </button>
            <button type="button" onClick={() => scrollTo("leagues")} className="rounded-full px-3 py-1.5 hover:bg-white/10">
              Leagues
            </button>
            <button type="button" onClick={() => scrollTo("pl-table")} className="rounded-full px-3 py-1.5 hover:bg-white/10">
              Table
            </button>
          </nav>
          <div className="ml-auto flex items-center gap-3">
            {liveCount > 0 ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-red-600 px-3 py-1 text-xs font-bold">
                <span className="h-2 w-2 animate-pulse rounded-full bg-white" />
                {liveCount} LIVE
              </span>
            ) : null}
            <button
              type="button"
              onClick={() => void enableNotifications()}
              className={`rounded-full px-3 py-1.5 text-xs font-bold ${
                notifPerm === "granted"
                  ? "bg-emerald-500 text-white"
                  : "bg-white/10 text-white hover:bg-white/20"
              }`}
            >
              🔔 {notifPerm === "granted" ? "Alerts on" : "Goal alerts"}
            </button>
            <button
              type="button"
              onClick={toggleSound}
              aria-label={soundOn ? "Mute goal sound" : "Unmute goal sound"}
              className="rounded-full bg-white/10 px-2.5 py-1.5 text-sm hover:bg-white/20"
            >
              {soundOn ? "🔊" : "🔇"}
            </button>
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="🔍 Search team…"
              className="hidden w-52 rounded-full border border-white/20 bg-white/10 px-4 py-2 text-sm text-white placeholder:text-emerald-100/70 focus:border-emerald-300 focus:outline-none sm:block"
            />
          </div>
        </div>
        <div className="px-4 pb-3 sm:hidden">
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="🔍 Search team… e.g. Arsenal"
            className="w-full rounded-full border border-white/20 bg-white/10 px-4 py-2 text-sm text-white placeholder:text-emerald-100/70 focus:border-emerald-300 focus:outline-none"
          />
        </div>
      </header>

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

      <div className="mx-auto grid max-w-7xl gap-4 px-3 py-4 sm:px-4 lg:grid-cols-[220px_minmax(0,1fr)_300px]">
        {/* Left sidebar — popular leagues */}
        <aside id="leagues" className="hidden scroll-mt-24 lg:block">
          <div className="sticky top-24 overflow-hidden rounded-2xl bg-white shadow-sm">
            <p className="border-b border-zinc-100 px-4 py-3 text-xs font-extrabold tracking-wide text-zinc-400 uppercase">
              Popular leagues
            </p>
            <button
              type="button"
              onClick={() => pickLeague(null)}
              className={`flex w-full items-center gap-2.5 px-4 py-2.5 text-left text-sm font-semibold hover:bg-emerald-50 ${
                focusLeague === null ? "bg-emerald-50 text-emerald-800" : "text-zinc-700"
              }`}
            >
              🌍 All leagues
            </button>
            {LEAGUES.map((l) => (
              <button
                key={l.code}
                type="button"
                onClick={() => pickLeague(l.code)}
                className={`flex w-full items-center gap-2.5 px-4 py-2.5 text-left text-sm hover:bg-emerald-50 ${
                  focusLeague === l.code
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
                ) : null}
              </button>
            ))}
          </div>
        </aside>

        {/* Main column */}
        <main id="matches" className="min-w-0 scroll-mt-24">
          {/* Date strip */}
          <div className="mb-3 grid grid-cols-7 overflow-hidden rounded-2xl bg-white shadow-sm">
            {[-3, -2, -1, 0, 1, 2, 3].map((offset) => {
              const d = addDays(today, offset);
              const selected = ymd(d) === ymd(day);
              return (
                <button
                  key={offset}
                  type="button"
                  onClick={() => setDay(d)}
                  className={`px-1 py-2.5 text-center ${
                    selected ? "bg-[#0a3d2a] text-white" : "text-zinc-600 hover:bg-emerald-50"
                  }`}
                >
                  <span className={`block text-[11px] font-bold uppercase ${selected ? "text-emerald-300" : "text-zinc-400"}`}>
                    {offset === 0
                      ? "Today"
                      : d.toLocaleDateString("en-NG", { weekday: "short", timeZone: "Africa/Lagos" })}
                  </span>
                  <span className="block text-sm font-extrabold tabular-nums">
                    {d.toLocaleDateString("en-NG", { day: "numeric", month: "short", timeZone: "Africa/Lagos" })}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Mobile league chips */}
          <div className="mb-3 flex gap-2 overflow-x-auto pb-1 lg:hidden">
            <button
              type="button"
              onClick={() => pickLeague(null)}
              className={`whitespace-nowrap rounded-full px-3.5 py-1.5 text-sm font-semibold shadow-sm ${
                focusLeague === null ? "bg-[#0a3d2a] text-white" : "bg-white text-zinc-700"
              }`}
            >
              🌍 All
            </button>
            {LEAGUES.map((l) => (
              <button
                key={l.code}
                type="button"
                onClick={() => pickLeague(l.code)}
                className={`whitespace-nowrap rounded-full px-3.5 py-1.5 text-sm font-semibold shadow-sm ${
                  focusLeague === l.code ? "bg-[#0a3d2a] text-white" : "bg-white text-zinc-700"
                }`}
              >
                {l.flag} {l.name}
              </button>
            ))}
          </div>

          {/* Filters */}
          <div className="mb-3 flex flex-wrap items-center gap-2">
            {FILTERS.map((f) => (
              <button
                key={f.key}
                type="button"
                onClick={() => setFilter(f.key)}
                className={`rounded-full px-3.5 py-1.5 text-sm font-bold shadow-sm ${
                  filter === f.key
                    ? f.key === "live"
                      ? "bg-red-600 text-white"
                      : "bg-emerald-600 text-white"
                    : "bg-white text-zinc-600 hover:bg-emerald-50"
                }`}
              >
                {f.label}
                <span className="ml-1.5 text-xs font-semibold opacity-70 tabular-nums">
                  {counts[f.key]}
                </span>
              </button>
            ))}
            <span className="ml-auto text-xs text-zinc-400">
              {fmtDay(day)}
              {updated ? ` · updated ${updated} WAT` : ""}
            </span>
          </div>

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
                : filter === "live"
                  ? "No live matches right now. Check Upcoming for kickoff times."
                  : `No matches found for ${fmtDay(day)}. Try another day or league.`}
            </div>
          ) : (
            <div className="space-y-4">
              {sections.map(({ league: l, matches }) => (
                <section
                  key={l.code}
                  id={`league-${l.code}`}
                  className="scroll-mt-24 overflow-hidden rounded-2xl bg-white shadow-sm"
                >
                  <div className="flex items-center gap-2.5 border-b border-zinc-100 bg-zinc-50 px-4 py-2.5">
                    <span className="text-base">{l.flag}</span>
                    <p className="min-w-0 flex-1 truncate text-sm">
                      <span className="font-extrabold text-zinc-800">{l.name}</span>
                      <span className="text-zinc-400"> · {l.country}</span>
                    </p>
                    {matches.some((m) => m.state === "in") ? (
                      <span className="inline-flex items-center gap-1 text-xs font-bold text-red-600">
                        <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-red-600" />
                        LIVE
                      </span>
                    ) : null}
                    <button
                      type="button"
                      onClick={() => toggleTable(l.code)}
                      className={`rounded-full px-3 py-1 text-xs font-bold ${
                        openTable === l.code
                          ? "bg-[#0a3d2a] text-white"
                          : "bg-emerald-100 text-emerald-800 hover:bg-emerald-200"
                      }`}
                    >
                      Table {openTable === l.code ? "▲" : "▾"}
                    </button>
                  </div>
                  {matches.map((m) => (
                    <MatchRow
                      key={m.id}
                      m={m}
                      fav={favorites.includes(favKey(m))}
                      flash={flashIds.includes(m.id)}
                      onFav={toggleFav}
                    />
                  ))}
                  {openTable === l.code ? (
                    <div className="border-t border-zinc-100">
                      <StandingsTable rows={standings[l.code] ?? []} />
                    </div>
                  ) : null}
                </section>
              ))}
            </div>
          )}
        </main>

        {/* Right sidebar — PL table + scorers */}
        <aside className="min-w-0">
          <div className="space-y-4 lg:sticky lg:top-24">
            <section id="pl-table" className="scroll-mt-24 overflow-hidden rounded-2xl bg-white shadow-sm">
              <p className="border-b border-zinc-100 bg-zinc-50 px-4 py-3 text-sm font-extrabold text-zinc-800">
                🏴󠁧󠁢󠁥󠁮󠁧󠁿 Premier League
                <span className="font-semibold text-zinc-400"> · Table</span>
              </p>
              <StandingsTable rows={standings["eng.1"] ?? []} mini />
              <button
                type="button"
                onClick={() => {
                  pickLeague("eng.1");
                  setOpenTable("eng.1");
                  void loadStandings("eng.1");
                }}
                className="w-full border-t border-zinc-100 px-4 py-2.5 text-center text-sm font-bold text-emerald-700 hover:bg-emerald-50"
              >
                Full table →
              </button>
            </section>

            {scorers.length > 0 ? (
              <section className="overflow-hidden rounded-2xl bg-white shadow-sm">
                <p className="border-b border-zinc-100 bg-zinc-50 px-4 py-3 text-sm font-extrabold text-zinc-800">
                  👟 Top scorers
                  <span className="font-semibold text-zinc-400"> · Premier League</span>
                </p>
                {scorers.map((s, i) => (
                  <div
                    key={`${s.name}-${i}`}
                    className="flex items-center gap-3 border-b border-zinc-50 px-4 py-2 text-sm last:border-b-0"
                  >
                    <span className="w-4 text-zinc-400 tabular-nums">{i + 1}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-semibold text-zinc-800">{s.name}</span>
                      {s.team ? <span className="block truncate text-xs text-zinc-400">{s.team}</span> : null}
                    </span>
                    <span className="font-extrabold text-emerald-700 tabular-nums">{s.goals}</span>
                  </div>
                ))}
              </section>
            ) : null}
          </div>
        </aside>
      </div>

      <footer className="border-t border-zinc-200 bg-white">
        <div className="mx-auto max-w-7xl px-4 py-6 text-center text-sm text-zinc-500">
          <p className="font-extrabold text-zinc-800">
            <span className="text-emerald-600">FOOT</span>GOAL ⚽ Powered by JOETECH SOLUTIONS
          </p>
          <p>Live scores, fixtures, results &amp; tables — all times Nigeria (WAT). Live scores refresh every 10 seconds — goal alerts enter sharp sharp ⚽</p>
        </div>
      </footer>
    </div>
  );
}

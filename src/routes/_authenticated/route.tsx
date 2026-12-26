import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link, Outlet, redirect } from "@tanstack/react-router";
import { Compass, MessageCircle, ShieldCheck, UserRound } from "lucide-react";

import { Logo } from "@/components/logo";
import { isAdminQuery, matchesQuery, myProfileQuery } from "@/lib/dating-queries";

export const Route = createFileRoute("/_authenticated")({
  beforeLoad: async ({ context }) => {
    if (!context.session) throw redirect({ to: "/" });
    const profile = await context.queryClient.fetchQuery(myProfileQuery);
    if (!profile) throw redirect({ to: "/onboarding" });
    if (profile.suspended) throw redirect({ to: "/suspended" });
    return { profile };
  },
  component: AppShell,
});

const TABS = [
  { to: "/discover", label: "Discover", icon: Compass },
  { to: "/matches", label: "Matches", icon: MessageCircle },
  { to: "/profile", label: "Profile", icon: UserRound },
] as const;

function AppShell() {
  const { data: matches } = useQuery(matchesQuery);
  const unread = matches?.filter((match) => match.unread).length ?? 0;
  const { data: isAdmin } = useQuery(isAdminQuery);

  const tabs = TABS.map((tab) => (
    <Link
      key={tab.to}
      to={tab.to}
      className="relative flex flex-1 flex-col items-center gap-1 rounded-full px-4 py-2 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground data-[status=active]:text-primary md:flex-none md:flex-row md:gap-2 md:text-sm md:data-[status=active]:bg-accent md:data-[status=active]:text-accent-foreground"
    >
      <span className="relative">
        <tab.icon className="size-5" />
        {tab.to === "/matches" && unread > 0 ? (
          <span
            className="absolute -right-2.5 -top-1.5 flex min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[0.65rem] font-bold leading-4 text-primary-foreground"
            aria-label={`${unread} unread`}
          >
            {unread}
          </span>
        ) : null}
      </span>
      {tab.label}
    </Link>
  ));

  return (
    <div className="flex h-dvh flex-col">
      <header className="shrink-0 border-b border-border bg-card/80 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between gap-4 px-4">
          <Link to="/discover" aria-label="Kindred home">
            <Logo />
          </Link>
          <div className="flex items-center gap-1">
            <nav aria-label="Main" className="hidden items-center gap-1 md:flex">
              {tabs}
            </nav>
            {isAdmin ? (
              <Link
                to="/admin"
                className="flex items-center gap-2 rounded-full px-4 py-2 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
              >
                <ShieldCheck className="size-5" /> Admin
              </Link>
            ) : null}
          </div>
        </div>
      </header>
      <main className="min-h-0 flex-1 overflow-y-auto">
        <Outlet />
      </main>
      <nav
        aria-label="Main"
        className="flex shrink-0 border-t border-border bg-card px-2 pb-[max(0.25rem,env(safe-area-inset-bottom))] pt-1 md:hidden"
      >
        {tabs}
      </nav>
    </div>
  );
}

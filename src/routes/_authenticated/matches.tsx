import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link, Outlet, useParams } from "@tanstack/react-router";
import { Heart, Loader2 } from "lucide-react";

import { Avatar } from "@/components/profile-card";
import { Button } from "@/components/ui/button";
import { errorMessage, matchesQuery } from "@/lib/dating-queries";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/matches")({
  head: () => ({
    meta: [
      { title: "Matches — Kindred" },
      { name: "description", content: "Your matches and conversations on Kindred." },
      { property: "og:title", content: "Matches — Kindred" },
      { property: "og:description", content: "Your matches and conversations on Kindred." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: MatchesLayout,
});

function MatchesLayout() {
  const params = useParams({ strict: false });
  const activeId = params.matchId;
  const matches = useQuery(matchesQuery);

  let list;
  if (matches.isPending) {
    list = (
      <div className="flex flex-1 items-center justify-center" role="status" aria-label="Loading matches">
        <Loader2 className="size-6 animate-spin text-primary" />
      </div>
    );
  } else if (matches.isError) {
    list = (
      <div className="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-center">
        <p className="text-sm text-muted-foreground">{errorMessage(matches.error)}</p>
        <Button size="sm" onClick={() => void matches.refetch()}>
          Try again
        </Button>
      </div>
    );
  } else if (matches.data.length === 0) {
    list = (
      <div className="flex flex-1 flex-col items-center justify-center gap-3 p-8 text-center">
        <span className="flex size-14 items-center justify-center rounded-full bg-accent text-accent-foreground">
          <Heart className="size-6" />
        </span>
        <h2 className="text-2xl font-semibold">No matches yet</h2>
        <p className="text-sm text-muted-foreground">
          When you and someone else like each other, they show up here.
        </p>
        <Button asChild className="rounded-full">
          <Link to="/discover">Find people</Link>
        </Button>
      </div>
    );
  } else {
    list = (
      <ul className="flex-1 overflow-y-auto p-2">
        {matches.data.map((match) => (
          <li key={match.id}>
            <Link
              to="/matches/$matchId"
              params={{ matchId: match.id }}
              className={cn(
                "grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-2xl p-3 transition-colors hover:bg-accent/60",
                activeId === match.id && "bg-accent",
              )}
            >
              <Avatar profile={match.other} className="size-14" />
              <div className="min-w-0">
                <p className={cn("truncate font-semibold", match.unread && "text-primary")}>
                  {match.other.display_name}, {match.other.age}
                </p>
                <p
                  className={cn(
                    "truncate text-sm text-muted-foreground",
                    match.unread && "font-semibold text-foreground",
                  )}
                >
                  {match.last_message
                    ? `${match.last_message.mine ? "You: " : ""}${match.last_message.body}`
                    : "New match. Say hello!"}
                </p>
              </div>
              {match.unread ? (
                <span className="size-2.5 rounded-full bg-primary" aria-label="Unread" />
              ) : (
                <span />
              )}
            </Link>
          </li>
        ))}
      </ul>
    );
  }

  return (
    <div className="mx-auto flex h-full max-w-5xl">
      <aside
        className={cn(
          "w-full flex-col border-border md:flex md:w-80 md:shrink-0 md:border-r",
          activeId ? "hidden" : "flex",
        )}
      >
        <h1 className="px-5 pb-2 pt-5 text-3xl font-semibold">Matches</h1>
        {list}
      </aside>
      <section className={cn("min-w-0 flex-1 flex-col md:flex", activeId ? "flex" : "hidden")}>
        <Outlet />
      </section>
    </div>
  );
}

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Heart, Loader2, RotateCcw, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState, type PointerEvent } from "react";
import { toast } from "sonner";

import { Avatar, ProfileCard } from "@/components/profile-card";
import { SafetyMenu } from "@/components/safety-menu";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { PublicProfile } from "@/lib/dating";
import { useMyProfile } from "@/hooks/use-my-profile";
import { deckQuery, errorMessage } from "@/lib/dating-queries";
import { resetPassesFn, swipeFn } from "@/lib/dating.functions";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/discover")({
  head: () => ({
    meta: [
      { title: "Discover — Kindred" },
      { name: "description", content: "Browse profiles and like the people you want to meet." },
      { property: "og:title", content: "Discover — Kindred" },
      { property: "og:description", content: "Browse profiles and like the people you want to meet." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Discover,
});

const SWIPE_DISTANCE = 110;

function Discover() {
  const queryClient = useQueryClient();
  const deck = useQuery(deckQuery);
  const { data: me } = useMyProfile();
  const [index, setIndex] = useState(0);
  const [leaving, setLeaving] = useState<"left" | "right" | null>(null);
  const [dragX, setDragX] = useState(0);
  const dragStart = useRef<number | null>(null);
  const [matched, setMatched] = useState<{ profile: PublicProfile; matchId: string } | null>(null);

  const profiles = deck.data ?? [];
  const current = profiles[index];
  const next = profiles[index + 1];

  useEffect(() => {
    setIndex(0);
  }, [deck.dataUpdatedAt]);

  const swipeServer = useServerFn(swipeFn);
  const swipe = useMutation({
    mutationFn: (input: { profile: PublicProfile; liked: boolean }) =>
      swipeServer({ data: { targetId: input.profile.user_id, liked: input.liked } }),
    onSuccess: (result, input) => {
      if (result.matchId) {
        setMatched({ profile: input.profile, matchId: result.matchId });
        void queryClient.invalidateQueries({ queryKey: ["matches"] });
      }
    },
    onError: (error) => {
      toast.error(errorMessage(error));
      void deck.refetch();
    },
  });

  const reset = useMutation({
    mutationFn: useServerFn(resetPassesFn),
    onSuccess: () => deck.refetch(),
    onError: (error) => toast.error(errorMessage(error)),
  });

  const exhausted = profiles.length > 0 && index >= profiles.length;
  const { refetch, isFetching } = deck;
  useEffect(() => {
    if (exhausted && !swipe.isPending && !isFetching) void refetch();
  }, [exhausted, swipe.isPending, isFetching, refetch]);

  const busy = leaving !== null || swipe.isPending;
  const decide = useCallback(
    (liked: boolean) => {
      if (!current || busy) return;
      setLeaving(liked ? "right" : "left");
      swipe.mutate({ profile: current, liked });
      window.setTimeout(() => {
        setIndex((value) => value + 1);
        setLeaving(null);
        setDragX(0);
      }, 220);
    },
    [current, busy, swipe],
  );

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && ["INPUT", "TEXTAREA", "BUTTON"].includes(target.tagName)) return;
      if (matched || document.querySelector('[role="dialog"], [role="alertdialog"], [role="menu"]')) return;
      if (event.key === "ArrowRight") decide(true);
      if (event.key === "ArrowLeft") decide(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [decide, matched]);

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    const target = event.target as HTMLElement;
    // Menus and dialogs render outside the card but their events still bubble here.
    if (busy || !event.currentTarget.contains(target) || target.closest("button, a")) return;
    dragStart.current = event.clientX;
    event.currentTarget.setPointerCapture(event.pointerId);
  };
  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (dragStart.current === null) return;
    setDragX(event.clientX - dragStart.current);
  };
  const onPointerUp = () => {
    if (dragStart.current === null) return;
    dragStart.current = null;
    if (dragX > SWIPE_DISTANCE) decide(true);
    else if (dragX < -SWIPE_DISTANCE) decide(false);
    else setDragX(0);
  };

  const offset = leaving === "right" ? 600 : leaving === "left" ? -600 : dragX;

  let body;
  if (deck.isPending || (exhausted && deck.isFetching)) {
    body = (
      <div className="flex flex-1 items-center justify-center" role="status" aria-label="Loading profiles">
        <Loader2 className="size-8 animate-spin text-primary" />
      </div>
    );
  } else if (deck.isError) {
    body = (
      <div className="flex flex-1 flex-col items-center justify-center gap-4 text-center">
        <p className="text-muted-foreground">{errorMessage(deck.error)}</p>
        <Button onClick={() => void deck.refetch()}>Try again</Button>
      </div>
    );
  } else if (!current) {
    body = (
      <div className="flex flex-1 flex-col items-center justify-center gap-4 px-4 text-center">
        <span className="flex size-16 items-center justify-center rounded-full bg-accent text-accent-foreground">
          <Heart className="size-7" />
        </span>
        <h1 className="text-3xl font-semibold">You have seen everyone for now</h1>
        <p className="max-w-sm text-muted-foreground">
          {me?.paused
            ? "Your profile is hidden, so new people cannot see you either. "
            : "New people join all the time, so check back soon. "}
          You can also widen who you see or take a second look at people you passed.
        </p>
        <div className="flex flex-wrap justify-center gap-3">
          <Button
            variant="outline"
            className="rounded-full"
            disabled={reset.isPending}
            onClick={() => reset.mutate({})}
          >
            <RotateCcw /> See people I passed again
          </Button>
          <Button asChild className="rounded-full">
            <Link to="/profile">Change who I see</Link>
          </Button>
        </div>
      </div>
    );
  } else {
    body = (
      <>
        <div className="relative max-h-[42rem] min-h-0 flex-1">
          {next ? (
            <div className="absolute inset-0 scale-[0.96] opacity-70" aria-hidden="true">
              <ProfileCard profile={next} />
            </div>
          ) : null}
          <div
            key={current.user_id}
            data-testid="deck-card"
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerUp}
            className={cn(
              "absolute inset-0 touch-pan-y select-none",
              (leaving !== null || dragStart.current === null) &&
                "transition-transform duration-200 ease-out motion-reduce:transition-none",
            )}
            style={{
              transform: `translateX(${offset}px) rotate(${offset / 28}deg)`,
              opacity: leaving ? 0.4 : 1,
            }}
          >
            <ProfileCard
              profile={current}
              priority
              topRight={
                <SafetyMenu
                  profile={current}
                  onRemoved={() => void deck.refetch()}
                  triggerClassName="bg-card/90"
                />
              }
            />
            {dragX > 40 || leaving === "right" ? (
              <span className="absolute left-5 top-14 -rotate-12 rounded-xl border-4 border-primary bg-card/90 px-3 py-1 font-display text-2xl font-bold text-primary">
                LIKE
              </span>
            ) : null}
            {dragX < -40 || leaving === "left" ? (
              <span className="absolute right-5 top-14 rotate-12 rounded-xl border-4 border-plum bg-card/90 px-3 py-1 font-display text-2xl font-bold text-plum">
                PASS
              </span>
            ) : null}
          </div>
        </div>
        <div className="flex shrink-0 items-center justify-center gap-6 pt-4">
          <Button
            variant="outline"
            aria-label={`Pass on ${current.display_name}`}
            disabled={busy}
            onClick={() => decide(false)}
            className="size-16 rounded-full border-2 bg-card shadow-soft [&_svg]:size-7"
          >
            <X />
          </Button>
          <Button
            aria-label={`Like ${current.display_name}`}
            disabled={busy}
            onClick={() => decide(true)}
            className="size-20 rounded-full bg-warm shadow-soft hover:opacity-90 [&_svg]:size-9"
          >
            <Heart className="fill-current" />
          </Button>
        </div>
      </>
    );
  }

  return (
    <div className="mx-auto flex h-full max-w-md flex-col justify-center px-4 py-4">
      {me && !me.photo_url ? (
        <p role="alert" className="mb-3 rounded-2xl bg-destructive/10 px-4 py-2 text-center text-sm text-destructive">
          Your photo was removed for breaking the community guidelines, so nobody can see you.{" "}
          <Link to="/profile" className="font-semibold underline underline-offset-2">
            Add a new photo
          </Link>
        </p>
      ) : null}
      {me?.paused && current ? (
        <p className="mb-3 rounded-2xl bg-accent px-4 py-2 text-center text-sm text-accent-foreground">
          Your profile is hidden.{" "}
          <Link to="/profile" className="font-semibold underline underline-offset-2">
            Show it again
          </Link>
        </p>
      ) : null}
      {body}

      <Dialog open={matched !== null} onOpenChange={(open) => !open && setMatched(null)}>
        <DialogContent className="text-center sm:max-w-sm">
          {matched ? (
            <>
              <DialogHeader className="items-center">
                <div className="mb-2 flex animate-pop-in items-center justify-center">
                  {me ? (
                    <Avatar
                      profile={me}
                      className="size-24 border-4 border-card shadow-soft"
                    />
                  ) : null}
                  <Avatar
                    profile={matched.profile}
                    className="-ml-6 size-24 border-4 border-card shadow-soft"
                  />
                </div>
                <DialogTitle className="font-display text-3xl">It is a match!</DialogTitle>
                <DialogDescription>
                  You and {matched.profile.display_name} like each other. Say hello while it is
                  fresh.
                </DialogDescription>
              </DialogHeader>
              <div className="mt-2 flex flex-col gap-2">
                <Button asChild className="h-11 rounded-full bg-warm hover:opacity-90">
                  <Link to="/matches/$matchId" params={{ matchId: matched.matchId }}>
                    Send a message
                  </Link>
                </Button>
                <Button variant="ghost" className="rounded-full" onClick={() => setMatched(null)}>
                  Keep browsing
                </Button>
              </div>
            </>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}

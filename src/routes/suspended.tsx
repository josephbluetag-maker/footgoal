import { SignOutButton } from "@lovable.dev/lovable-auth-js";
import { createFileRoute, Link, redirect, useRouter } from "@tanstack/react-router";
import { ShieldAlert } from "lucide-react";

import { Logo } from "@/components/logo";
import { Button } from "@/components/ui/button";
import { lovable } from "@/integrations/lovable-client";
import { myProfileQuery } from "@/lib/dating-queries";

export const Route = createFileRoute("/suspended")({
  beforeLoad: async ({ context }) => {
    if (!context.session) throw redirect({ to: "/" });
    const profile = await context.queryClient.fetchQuery({ ...myProfileQuery, staleTime: 0 });
    if (!profile) throw redirect({ to: "/onboarding" });
    if (!profile.suspended) throw redirect({ to: "/discover" });
    return { reason: profile.suspended_reason };
  },
  head: () => ({
    meta: [
      { title: "Profile suspended — Kindred" },
      { name: "description", content: "This Kindred profile is suspended." },
      { property: "og:title", content: "Profile suspended — Kindred" },
      { property: "og:description", content: "This Kindred profile is suspended." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Suspended,
});

function Suspended() {
  const { reason } = Route.useRouteContext();
  const router = useRouter();

  return (
    <div className="min-h-dvh">
      <header className="mx-auto flex max-w-2xl items-center px-5 py-5">
        <Logo />
      </header>
      <main className="mx-auto max-w-2xl px-5 pb-16 pt-10">
        <div className="rounded-3xl border border-destructive/30 bg-card p-7 shadow-soft sm:p-10">
          <ShieldAlert className="size-10 text-destructive" />
          <h1 className="mt-5 text-4xl font-semibold">Your profile is suspended</h1>
          <p className="mt-4 leading-relaxed text-muted-foreground">
            Other people cannot see you, and you cannot like, match or message while the
            suspension is in place.
          </p>
          {reason ? (
            <p className="mt-4 rounded-2xl bg-muted p-4 leading-relaxed">
              <span className="font-semibold">Reason: </span>
              {reason}
            </p>
          ) : null}
          <p className="mt-4 leading-relaxed text-muted-foreground">
            Suspensions follow a review against the{" "}
            <Link to="/guidelines" className="font-medium text-foreground underline underline-offset-2">
              community guidelines
            </Link>
            .
          </p>
          <SignOutButton
            client={lovable.auth}
            callbackURL="/"
            onSignedOut={() => {
              void router.invalidate();
            }}
          >
            <Button variant="outline" className="mt-6 rounded-full">
              Sign out
            </Button>
          </SignOutButton>
        </div>
      </main>
    </div>
  );
}

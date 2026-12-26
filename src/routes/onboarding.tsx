import { SignOutButton } from "@lovable.dev/lovable-auth-js";
import { useQueryClient } from "@tanstack/react-query";
import { createFileRoute, redirect, useNavigate, useRouter } from "@tanstack/react-router";

import { Logo } from "@/components/logo";
import { ProfileForm } from "@/components/profile-form";
import { Button } from "@/components/ui/button";
import { lovable } from "@/integrations/lovable-client";
import { myProfileQuery } from "@/lib/dating-queries";

export const Route = createFileRoute("/onboarding")({
  beforeLoad: async ({ context }) => {
    if (!context.session) throw redirect({ to: "/" });
    const profile = await context.queryClient.fetchQuery(myProfileQuery);
    if (profile) throw redirect({ to: "/discover" });
  },
  head: () => ({
    meta: [
      { title: "Create your profile — Kindred" },
      { name: "description", content: "Set up your Kindred profile to start meeting people." },
      { property: "og:title", content: "Create your profile — Kindred" },
      { property: "og:description", content: "Set up your Kindred profile to start meeting people." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Onboarding,
});

function Onboarding() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const router = useRouter();

  return (
    <div className="min-h-dvh">
      <header className="mx-auto flex max-w-2xl items-center justify-between gap-4 px-5 py-5">
        <Logo />
        <SignOutButton
          client={lovable.auth}
          callbackURL="/"
          onSignedOut={() => {
            void router.invalidate();
          }}
        >
          <Button variant="ghost" size="sm">
            Sign out
          </Button>
        </SignOutButton>
      </header>
      <main className="mx-auto max-w-2xl px-5 pb-16 pt-6">
        <h1 className="text-4xl font-semibold sm:text-5xl">Let people get to know you</h1>
        <p className="mb-8 mt-3 text-lg text-muted-foreground">
          This is what others will see. You can change any of it later.
        </p>
        <ProfileForm
          initial={null}
          submitLabel="Start meeting people"
          onSaved={(profile) => {
            queryClient.setQueryData(myProfileQuery.queryKey, profile);
            void navigate({ to: "/discover" });
          }}
        />
      </main>
    </div>
  );
}

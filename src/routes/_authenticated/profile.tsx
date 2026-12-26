import { ManageAccountButton, SignOutButton } from "@lovable.dev/lovable-auth-js";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate, useRouter } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { toast } from "sonner";

import { ProfileForm } from "@/components/profile-form";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { lovable } from "@/integrations/lovable-client";
import { useMyProfile } from "@/hooks/use-my-profile";
import { errorMessage, myProfileQuery } from "@/lib/dating-queries";
import { deleteProfileFn } from "@/lib/dating.functions";

export const Route = createFileRoute("/_authenticated/profile")({
  head: () => ({
    meta: [
      { title: "Your profile — Kindred" },
      { name: "description", content: "Edit your Kindred profile and who you see." },
      { property: "og:title", content: "Your profile — Kindred" },
      { property: "og:description", content: "Edit your Kindred profile and who you see." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: ProfilePage,
});

function ProfilePage() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const router = useRouter();
  const profile = useMyProfile();
  const { data: session } = lovable.auth.useSession();
  const [accountError, setAccountError] = useState<string | null>(null);

  const remove = useMutation({
    mutationFn: useServerFn(deleteProfileFn),
    onSuccess: () => {
      queryClient.setQueryData(myProfileQuery.queryKey, null);
      queryClient.removeQueries({ queryKey: ["matches"] });
      queryClient.removeQueries({ queryKey: ["deck"] });
      queryClient.removeQueries({ queryKey: ["conversation"] });
      toast.success("Your profile, matches and messages are deleted.");
      void navigate({ to: "/onboarding" });
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  if (profile.isError || !profile.data) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-3 p-8 text-center">
        <p className="text-muted-foreground">
          {profile.isError ? errorMessage(profile.error) : "We could not find your profile."}
        </p>
        <Button onClick={() => void profile.refetch()}>Try again</Button>
      </div>
    );
  }

  const user = session?.user;
  const onAuthError = (failure: { message?: string }) =>
    setAccountError(failure.message ?? "That did not work. Please try again.");

  return (
    <div className="mx-auto max-w-2xl space-y-6 px-4 py-6">
      <h1 className="text-4xl font-semibold">Your profile</h1>
      <ProfileForm
        key={profile.data.user_id}
        initial={profile.data}
        submitLabel="Save changes"
        showVisibility
        onSaved={(saved) => {
          queryClient.setQueryData(myProfileQuery.queryKey, saved);
          void queryClient.invalidateQueries({ queryKey: ["deck"] });
          toast.success("Your profile is saved.");
        }}
      />

      <section className="rounded-3xl border border-border bg-card p-5 shadow-soft sm:p-7">
        <h2 className="text-xl font-semibold">Account</h2>
        <div className="mt-4 grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3">
          {user?.image ? (
            <img src={user.image} alt="" className="size-11 rounded-full object-cover" />
          ) : (
            <span className="flex size-11 items-center justify-center rounded-full bg-accent font-semibold text-accent-foreground">
              {(user?.name ?? user?.email ?? "?").slice(0, 1).toUpperCase()}
            </span>
          )}
          <div className="min-w-0">
            <p className="truncate font-medium">{user?.name ?? user?.email ?? "Signed in"}</p>
            {user?.name && user.email ? (
              <p className="truncate text-sm text-muted-foreground">{user.email}</p>
            ) : null}
          </div>
        </div>
        <div className="mt-5 flex flex-wrap gap-3">
          <ManageAccountButton client={lovable.auth} locale="en" onError={onAuthError}>
            <Button variant="outline" className="rounded-full">
              Manage account
            </Button>
          </ManageAccountButton>
          <SignOutButton
            client={lovable.auth}
            callbackURL="/"
            onError={onAuthError}
            onSignedOut={() => {
              void router.invalidate();
            }}
          >
            <Button variant="outline" className="rounded-full">
              Sign out
            </Button>
          </SignOutButton>
        </div>
        {accountError ? (
          <p role="alert" className="mt-3 text-sm font-medium text-destructive">
            {accountError}
          </p>
        ) : null}
        <p className="mt-5 text-sm text-muted-foreground">
          Please keep to the{" "}
          <Link to="/guidelines" className="font-medium text-foreground underline underline-offset-2">
            community guidelines
          </Link>
          .
        </p>
      </section>

      <section className="rounded-3xl border border-destructive/30 bg-card p-5 sm:p-7">
        <h2 className="text-xl font-semibold">Delete my profile</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          This removes your profile, photo, likes, matches and messages for good. Your sign-in
          stays, so you can make a new profile later.
        </p>
        <AlertDialog>
          <AlertDialogTrigger asChild>
            <Button variant="destructive" className="mt-4 rounded-full">
              Delete my profile
            </Button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Delete your profile for good?</AlertDialogTitle>
              <AlertDialogDescription>
                Your matches will no longer see you or your messages. This cannot be undone.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Keep my profile</AlertDialogCancel>
              <AlertDialogAction
                disabled={remove.isPending}
                onClick={(event) => {
                  event.preventDefault();
                  remove.mutate({});
                }}
              >
                Delete everything
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </section>
    </div>
  );
}

import { SignInButton, SignUpButton } from "@lovable.dev/lovable-auth-js";
import { useRouter } from "@tanstack/react-router";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { lovable } from "@/integrations/lovable-client";
import { cn } from "@/lib/utils";

/** Sign in and Create account, for visitors who are signed out. */
export function AuthButtons({
  size = "default",
  showSignUp = true,
  className,
}: {
  size?: "default" | "lg";
  showSignUp?: boolean;
  className?: string;
}) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const shared = {
    client: lovable.auth,
    callbackURL: "/discover",
    errorCallbackURL: "/",
    locale: "en",
    onSignedIn: () => {
      void router.invalidate();
    },
    onError: (failure: { message?: string }) =>
      setError(failure.message ?? "Sign-in did not complete. Please try again."),
  };
  const big = size === "lg" ? "h-12 rounded-full px-7 text-base" : "rounded-full px-5";

  return (
    <div className={cn("flex flex-col gap-2", className)}>
      <div className="flex flex-wrap items-center gap-3">
        {showSignUp ? (
          <SignUpButton {...shared}>
            <Button className={cn(big, "bg-warm shadow-soft hover:opacity-90")}>
              Create your profile
            </Button>
          </SignUpButton>
        ) : null}
        <SignInButton {...shared}>
          <Button variant={showSignUp ? "outline" : "default"} className={big}>
            Sign in
          </Button>
        </SignInButton>
      </div>
      {error ? (
        <p role="alert" className="text-sm font-medium text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  );
}

import { createFileRoute, Link, redirect } from "@tanstack/react-router";
import { Heart, MessageCircle, ShieldCheck, Sparkles, UserRound } from "lucide-react";

import amaraImg from "@/assets/images/sample_amara_1798244663681.jpg";
import danielImg from "@/assets/images/sample_daniel_single_1798244678943.jpg";
import robinImg from "@/assets/images/sample_robin_1798244664332.jpg";
import { AuthButtons } from "@/components/auth-buttons";
import { Logo } from "@/components/logo";
import { Button } from "@/components/ui/button";
import { lovable } from "@/integrations/lovable-client";

const DESCRIPTION =
  "Kindred is a simple, respectful dating app. Make a profile, like the people who catch your eye and chat once the feeling is mutual.";

export const Route = createFileRoute("/")({
  validateSearch: (search): { error?: string; error_description?: string } => {
    const error = search["error"];
    const description = search["error_description"];
    return {
      ...(typeof error === "string" ? { error } : {}),
      ...(typeof description === "string" ? { error_description: description } : {}),
    };
  },
  beforeLoad: ({ context, search }) => {
    if (context.session && !search.error) throw redirect({ to: "/discover" });
  },
  head: () => ({
    meta: [
      { title: "Kindred — dating with good manners" },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: "Kindred — dating with good manners" },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Landing,
});

const STEPS = [
  {
    icon: UserRound,
    title: "Make your profile",
    text: "A photo, a few lines about you and who you would like to meet. It takes two minutes.",
  },
  {
    icon: Heart,
    title: "Like who you like",
    text: "Browse one profile at a time. Like or pass. Nobody is told when you pass.",
  },
  {
    icon: MessageCircle,
    title: "Chat when it is mutual",
    text: "You can only message someone once you have both liked each other.",
  },
];

const PROMISES = [
  "Adults only. Everyone confirms they are 18 or older.",
  "No nudity or explicit content, in photos or in messages.",
  "Block or report anyone in two taps. They are never told.",
  "Hide or delete your profile whenever you want.",
];

function HeroCard({
  src,
  name,
  detail,
  className,
  priority = false,
}: {
  src: string;
  name: string;
  detail: string;
  className: string;
  priority?: boolean;
}) {
  return (
    <figure
      className={`absolute w-[58%] overflow-hidden rounded-3xl border-4 border-card bg-card shadow-card ${className}`}
    >
      <img
        src={src}
        alt={`Sample profile photo of ${name}`}
        width={810}
        height={1080}
        loading={priority ? "eager" : "lazy"}
        fetchPriority={priority ? "high" : "auto"}
        className="aspect-[3/4] w-full object-cover"
      />
      <figcaption className="absolute inset-x-0 bottom-0 bg-linear-to-t from-plum/85 to-transparent p-4 pt-10 text-plum-foreground">
        <p className="font-display text-xl font-semibold">{name}</p>
        <p className="text-sm opacity-90">{detail}</p>
      </figcaption>
    </figure>
  );
}

function Landing() {
  const { error, error_description } = Route.useSearch();
  const { data: session } = lovable.auth.useSession();

  return (
    <div className="min-h-dvh overflow-x-hidden">
      <header className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-5">
        <Logo />
        {session ? (
          <Button asChild className="rounded-full px-5">
            <Link to="/discover">Open Kindred</Link>
          </Button>
        ) : (
          <AuthButtons showSignUp={false} />
        )}
      </header>

      <main>
        {error ? (
          <div className="mx-auto max-w-6xl px-5">
            <div
              role="alert"
              className="rounded-2xl border border-destructive/30 bg-destructive/10 p-4 text-sm"
            >
              <p className="font-semibold text-destructive">Sign-in did not complete.</p>
              {error_description ? (
                <p className="mt-1 text-foreground/80">{error_description}</p>
              ) : null}
              <p className="mt-1 text-foreground/80">Please try signing in again.</p>
            </div>
          </div>
        ) : null}

        <section className="mx-auto grid max-w-6xl items-center gap-12 px-5 pb-20 pt-10 lg:grid-cols-2 lg:pt-16">
          <div>
            <p className="inline-flex items-center gap-2 rounded-full bg-accent px-4 py-1.5 text-sm font-medium text-accent-foreground">
              <Sparkles className="size-4" /> Dating with good manners
            </p>
            <h1 className="mt-6 text-5xl font-semibold leading-[1.05] sm:text-6xl">
              Meet someone <span className="text-warm">worth getting to know.</span>
            </h1>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-muted-foreground">
              Kindred keeps dating simple. Real profiles, one at a time. You only chat when you
              have both said yes, and everything stays friendly and non-explicit.
            </p>
            <div className="mt-8">
              {session ? (
                <Button asChild className="h-12 rounded-full bg-warm px-7 text-base shadow-soft hover:opacity-90">
                  <Link to="/discover">Open Kindred</Link>
                </Button>
              ) : (
                <AuthButtons size="lg" />
              )}
            </div>
            <p className="mt-4 text-sm text-muted-foreground">Free to join. For adults 18 and over.</p>
          </div>

          <div className="relative mx-auto aspect-[5/6] w-full max-w-md">
            <div className="absolute inset-[8%] rounded-full bg-warm opacity-20 blur-3xl" />
            <HeroCard src={danielImg} name="Daniel, 33" detail="Lisbon" className="left-0 top-[14%] -rotate-6" />
            <HeroCard src={robinImg} name="Robin, 30" detail="Amsterdam" className="right-0 top-[6%] rotate-6" />
            <HeroCard src={amaraImg} name="Amara, 29" detail="Lagos" className="left-[21%] top-[20%]" priority />
            <div className="absolute bottom-[4%] left-1/2 flex -translate-x-1/2 items-center gap-2 rounded-full bg-card px-5 py-3 shadow-card">
              <Heart className="size-5 fill-primary text-primary" />
              <span className="whitespace-nowrap text-sm font-semibold">It is a match</span>
            </div>
          </div>
        </section>

        <section className="bg-card py-20">
          <div className="mx-auto max-w-6xl px-5">
            <h2 className="max-w-xl text-4xl font-semibold">Three steps. No games.</h2>
            <ol className="mt-12 grid gap-6 md:grid-cols-3">
              {STEPS.map((step, index) => (
                <li key={step.title} className="rounded-3xl border border-border bg-background p-7">
                  <div className="flex items-center justify-between">
                    <span className="flex size-12 items-center justify-center rounded-2xl bg-accent text-accent-foreground">
                      <step.icon className="size-6" />
                    </span>
                    <span className="font-display text-4xl font-semibold text-border">
                      {index + 1}
                    </span>
                  </div>
                  <h3 className="mt-6 text-2xl font-semibold">{step.title}</h3>
                  <p className="mt-2 leading-relaxed text-muted-foreground">{step.text}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-5 py-20">
          <div className="grid gap-10 rounded-[2rem] bg-plum p-8 text-plum-foreground sm:p-12 lg:grid-cols-2">
            <div>
              <ShieldCheck className="size-10 text-primary-glow" />
              <h2 className="mt-5 text-4xl font-semibold">A kinder place to meet people.</h2>
              <p className="mt-4 max-w-md leading-relaxed opacity-85">
                Kindred is for getting to know someone, not for explicit content. These rules
                apply to everyone.
              </p>
              <Link
                to="/guidelines"
                className="mt-6 inline-block font-semibold underline underline-offset-4"
              >
                Read the community guidelines
              </Link>
            </div>
            <ul className="space-y-4 self-center">
              {PROMISES.map((promise) => (
                <li key={promise} className="flex gap-3">
                  <Heart className="mt-1 size-4 shrink-0 fill-primary-glow text-primary-glow" />
                  <span className="leading-relaxed">{promise}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>
      </main>

      <footer className="border-t border-border">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-5 py-8 text-sm text-muted-foreground">
          <Logo className="text-foreground" />
          <Link to="/guidelines" className="hover:text-foreground">
            Community guidelines
          </Link>
        </div>
      </footer>
    </div>
  );
}

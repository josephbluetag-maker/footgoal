import { createFileRoute, Link } from "@tanstack/react-router";

import { Logo } from "@/components/logo";

const DESCRIPTION =
  "The rules everyone on Kindred agrees to: adults only, no explicit content, and respect in every conversation.";

export const Route = createFileRoute("/guidelines")({
  head: () => ({
    meta: [
      { title: "Community guidelines — Kindred" },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: "Community guidelines — Kindred" },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "article" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Guidelines,
});

const RULES = [
  {
    title: "Adults only",
    text: "You must be 18 or older to have a profile. If someone seems younger, report them and we will look into it.",
  },
  {
    title: "Keep it non-explicit",
    text: "No nudity, sexual content or sexual requests in photos, bios or messages. Kindred is for getting to know each other.",
  },
  {
    title: "Be yourself",
    text: "Use your own recent photo and your real first name and age. No impersonation, and no profiles for businesses.",
  },
  {
    title: "Be kind",
    text: "No harassment, hate, threats or pressure. If someone is not interested, wish them well and move on.",
  },
  {
    title: "No selling or scams",
    text: "Do not ask for money, advertise, or send people to other services.",
  },
  {
    title: "Stay safe",
    text: "Keep personal details such as your address private until you trust someone. Meet in a public place the first time and tell a friend where you are going.",
  },
];

function Guidelines() {
  return (
    <div className="min-h-dvh">
      <header className="mx-auto flex max-w-3xl items-center justify-between px-5 py-5">
        <Link to="/" aria-label="Kindred home">
          <Logo />
        </Link>
      </header>
      <main className="mx-auto max-w-3xl px-5 pb-20 pt-8">
        <h1 className="text-5xl font-semibold">Community guidelines</h1>
        <p className="mt-4 text-lg leading-relaxed text-muted-foreground">
          Everyone on Kindred agrees to these rules. Profiles that break them can be removed.
        </p>
        <ol className="mt-10 space-y-5">
          {RULES.map((rule, index) => (
            <li key={rule.title} className="rounded-3xl border border-border bg-card p-6">
              <h2 className="text-2xl font-semibold">
                <span className="mr-2 text-primary">{index + 1}.</span>
                {rule.title}
              </h2>
              <p className="mt-2 leading-relaxed text-muted-foreground">{rule.text}</p>
            </li>
          ))}
        </ol>
        <p className="mt-10 leading-relaxed text-muted-foreground">
          To block or report someone, open the menu with three dots on their profile or in your
          conversation with them. They are never told who reported them.
        </p>
      </main>
    </div>
  );
}

import { createFileRoute } from "@tanstack/react-router";
import { InfoPageShell } from "./index";

// Real crawlable page: https://footgoal.pages.dev/terms
// (the in-app #/page/terms hash page keeps working too)
export const Route = createFileRoute("/terms")({
  head: () => ({
    meta: [
      { title: "Terms of Use — FOOTGOAL" },
      { name: "description", content: "FOOTGOAL Terms of Use — live scores service, no betting advice, advertising and affiliate links, acceptable use." },
      { property: "og:title", content: "Terms of Use — FOOTGOAL" },
      { property: "og:description", content: "FOOTGOAL Terms of Use — live scores service, no betting advice, advertising and affiliate links, acceptable use." },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "https://footgoal.pages.dev/terms" },
      { property: "og:image", content: "https://footgoal.pages.dev/icon-512.png" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:image", content: "https://footgoal.pages.dev/icon-512.png" },
    ],
    links: [{ rel: "canonical", href: "https://footgoal.pages.dev/terms" }],
  }),
  component: () => <InfoPageShell page="terms" />,
});

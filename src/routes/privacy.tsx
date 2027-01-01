import { createFileRoute } from "@tanstack/react-router";
import { InfoPageShell } from "./index";

// Real crawlable page: https://footgoal.pages.dev/privacy
// (the in-app #/page/privacy hash page keeps working too)
export const Route = createFileRoute("/privacy")({
  head: () => ({
    meta: [
      { title: "Privacy Policy — FOOTGOAL" },
      { name: "description", content: "FOOTGOAL Privacy Policy — what information FOOTGOAL collects, how we use it, cookies and advertising, and your choices." },
      { property: "og:title", content: "Privacy Policy — FOOTGOAL" },
      { property: "og:description", content: "FOOTGOAL Privacy Policy — what information FOOTGOAL collects, how we use it, cookies and advertising, and your choices." },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "https://footgoal.pages.dev/privacy" },
      { property: "og:image", content: "https://footgoal.pages.dev/icon-512.png" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:image", content: "https://footgoal.pages.dev/icon-512.png" },
    ],
    links: [{ rel: "canonical", href: "https://footgoal.pages.dev/privacy" }],
  }),
  component: () => <InfoPageShell page="privacy" />,
});

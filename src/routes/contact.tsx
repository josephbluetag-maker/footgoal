import { createFileRoute } from "@tanstack/react-router";
import { InfoPageShell } from "./index";

// Real crawlable page: https://footgoal.pages.dev/contact
// (the in-app #/page/contact hash page keeps working too)
export const Route = createFileRoute("/contact")({
  head: () => ({
    meta: [
      { title: "Contact Us — FOOTGOAL" },
      { name: "description", content: "Contact FOOTGOAL — email, phone and WhatsApp Business +234 810 578 7940, advertising and partnership enquiries." },
      { property: "og:title", content: "Contact Us — FOOTGOAL" },
      { property: "og:description", content: "Contact FOOTGOAL — email, phone and WhatsApp Business +234 810 578 7940, advertising and partnership enquiries." },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "https://footgoal.pages.dev/contact" },
      { property: "og:image", content: "https://footgoal.pages.dev/icon-512.png" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:image", content: "https://footgoal.pages.dev/icon-512.png" },
    ],
    links: [{ rel: "canonical", href: "https://footgoal.pages.dev/contact" }],
  }),
  component: () => <InfoPageShell page="contact" />,
});

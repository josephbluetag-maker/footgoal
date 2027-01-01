import { createFileRoute } from "@tanstack/react-router";

// Browsers and crawlers ask for /favicon.ico even though FOOTGOAL's icon
// ships as PNG/SVG. Serve the PNG icon at that exact path.
export const Route = createFileRoute("/favicon.ico")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const icon = await fetch(new URL("/favicon-32.png", request.url));
        if (!icon.ok) return new Response(null, { status: 404 });
        return new Response(icon.body, {
          headers: {
            "content-type": "image/png",
            "cache-control": "public, max-age=86400",
          },
        });
      },
    },
  },
});

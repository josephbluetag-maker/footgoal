import { createFileRoute } from "@tanstack/react-router";

const PHOTO_PATH = /^[0-9a-f-]{36}\/[0-9a-f-]{36}\.jpg$/;

// Profile photos live in a private bucket; only signed-in people can load them.
export const Route = createFileRoute("/api/photos/$")({
  server: {
    handlers: {
      GET: async ({ request, params }) => {
        const path = params._splat ?? "";
        if (!PHOTO_PATH.test(path)) return new Response("Not found", { status: 404 });

        try {
          const { isAuthConfigured } = await import("@/integrations/auth/auth.server");
          if (!isAuthConfigured()) {
            return new Response("Sign in to view photos", { status: 401 });
          }

          const { lovable } = await import("@/integrations/lovable.server");
          const session = await lovable.auth.getClientSession({ request });
          if (!session) return new Response("Sign in to view photos", { status: 401 });

          if (!process.env["SUPABASE_URL"] || !process.env["SUPABASE_SERVICE_ROLE_KEY"]) {
            return new Response("Storage not configured", { status: 503 });
          }

          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          const { data, error } = await supabaseAdmin.storage.from("profile-photos").download(path);
          if (error || !data) return new Response("Not found", { status: 404 });

          return new Response(data, {
            headers: {
              "Content-Type": "image/jpeg",
              "Cache-Control": "private, max-age=604800, immutable",
            },
          });
        } catch (error) {
          console.error(
            "[photos] handler failed:",
            error instanceof Error ? error.message : String(error),
          );
          return new Response("Service unavailable", { status: 503 });
        }
      },
    },
  },
});

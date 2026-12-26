import { createFileRoute } from "@tanstack/react-router";

async function handle(request: Request) {
  const pathname = new URL(request.url).pathname;
  const isSessionCheck =
    request.method === "GET" &&
    (pathname.endsWith("/session") || pathname.endsWith("/get-session"));

  const { isAuthConfigured } = await import("@/integrations/auth/auth.server");
  if (!isAuthConfigured()) {
    if (isSessionCheck) {
      return Response.json(null, {
        status: 200,
        headers: { "Cache-Control": "private, no-store" },
      });
    }
    return Response.json(
      {
        error: "auth_not_configured",
        message: "Authentication is not configured in this environment.",
      },
      { status: 503, headers: { "Cache-Control": "private, no-store" } },
    );
  }

  try {
    const { lovable } = await import("@/integrations/lovable.server");
    const routes = lovable.auth.routes();
    const handler =
      request.method === "GET" ? routes.server.handlers.GET : routes.server.handlers.POST;
    return await handler({ request });
  } catch (error) {
    console.error("[auth] handler failed:", error instanceof Error ? error.message : String(error));
    if (isSessionCheck) {
      return Response.json(null, {
        status: 200,
        headers: { "Cache-Control": "private, no-store" },
      });
    }
    return Response.json(
      {
        error: "auth_unavailable",
        message: "Authentication service is temporarily unavailable.",
      },
      { status: 503, headers: { "Cache-Control": "private, no-store" } },
    );
  }
}

export const Route = createFileRoute("/api/auth/$")({
  server: {
    handlers: {
      GET: ({ request }) => handle(request),
      POST: ({ request }) => handle(request),
    },
  },
});

// Created by the Lovable Auth integration. Edit to tune SDK options; it is
// only re-created when deleted.
import { createAuthServer, type AuthServer } from "@lovable.dev/lovable-auth-js/server";

import { AUTH_SETUP } from "@/integrations/auth/setup";

let instance: AuthServer | null = null;

export function isAuthConfigured(): boolean {
  const tenantId = process.env["LOVABLE_AUTH_TENANT_ID"] ?? process.env["LOVABLE_TENANT_ID"];
  const clientId = process.env["LOVABLE_AUTH_CLIENT_ID"] ?? process.env["LOVABLE_OAUTH_CLIENT_ID"];
  const clientSecret =
    process.env["LOVABLE_AUTH_CLIENT_SECRET"] ?? process.env["LOVABLE_OAUTH_CLIENT_SECRET"];
  return Boolean(tenantId && clientId && clientSecret);
}

export function getAuth(): AuthServer {
  if (!instance) {
    instance = createAuthServer({
      setup: AUTH_SETUP,
      trustRequestOrigin: true,
      errorURL: "/",
    });
  }
  return instance;
}

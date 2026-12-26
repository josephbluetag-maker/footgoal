import { createFileRoute } from "@tanstack/react-router";
import { FootGoal } from "./index";

// Secret admin entry: https://footgoal.lovable.app/money
// Not linked anywhere on the homepage. FootGoal shows the admin login
// when the path is /money (see checkHash in index.tsx).
export const Route = createFileRoute("/money")({
  head: () => ({
    meta: [{ title: "FOOTGOAL" }, { name: "robots", content: "noindex, nofollow" }],
  }),
  component: FootGoal,
});

<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `get_connector_setup_url` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Project rules

- **All dating data goes through server functions.** `src/lib/dating.functions.ts` checks the signed-in user, then `src/lib/dating.server.ts` reads and writes with the admin client, scoped to that user id. Tables only grant users read access to their own rows. Why: other people's profiles must never expose a date of birth or hidden fields through the data API.
- **Matching and discovery live in the database** (`record_swipe`, `discover_profiles`), callable only by the server. Why: a like and its match must be recorded together, and the filters must not be skippable.
- **Profile photos are private.** They are stored in the `profile-photos` bucket and served to signed-in users by `src/routes/api/photos.$.ts`; `profiles.photo_url` holds that app URL. Why: public buckets are not allowed here and signed URLs would change on every refresh.
- **Shared rules stay in `src/lib/dating.ts`** (age limit, validation, labels) so the browser and the server use the same checks; cover rule changes in `src/test/dating.test.ts`.
- **The profile loaded by the `_authenticated` guard is passed through route context** (`useMyProfile`). Why: the server render and the browser must start from the same data.

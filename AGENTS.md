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

- Signed-in pages live under `src/routes/_authenticated/` (client-only) and read data with the browser client in `src/lib/queries.ts`; access is enforced by row-level security. Why: the session is in the browser.
- Orders are created and moved only through the `place_order` and `update_order_status` database functions; `src/lib/orders.ts` mirrors the status rules for the UI. Why: stock, totals and notifications must change together.
- Roles (`farmer`/`consumer`) live in `user_roles`, set by the signup trigger. Private contact details live in `profile_private`, never on `profiles`. Why: profiles are readable by all signed-in users.
- All UI text goes through `src/lib/i18n.tsx` (`t(key)`); add the English and Telugu strings together. Why: Telugu must stay complete.
- Uploaded photos go to the private `farm-media` bucket under `<user id>/…` and are shown through long-lived signed links (`src/lib/upload.ts`). Why: the workspace blocks public buckets.

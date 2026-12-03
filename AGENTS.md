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
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Project rules

- Keep rainfall duration and hourly-equivalent intensity in the shared flood-data helpers; duration describes the additional rainfall total without inventing time-dependent river or drainage physics.

- Version official-update query keys when adding sources, and normalize absent hotspot sources before sidebar/map rendering; older hydration or preview snapshots must not crash existing layers or invent readings/timestamps.

- Refresh official sources independently through fixed public endpoints and validated parsers; never convert missing measurements into zero, merge mismatched gauges, or treat MET forecasts as rainfall measurements. Keep source timestamps and simulation labels visible on both map and sidebar.
- Seed official-data queries from serialized route-loader snapshots so server and client show identical readings and timestamps during hydration without duplicate initial requests.

- Fetch public PHN Klang predictions through a fixed-endpoint server function; preserve Chart Datum, use the latest ten-minute sample at or before MYT selection, and never extrapolate beyond provider dates. Share illustrative drainage impacts between sidebar and map, separately from official predictions.

- Keep the flood map clipped to the Selangor state boundary, with panning and zooming restricted to it. The boundary geometry in `src/lib/selangor-boundary.ts` (simplified geoBoundaries MYS ADM1, ODbL) is the single source of truth for both the mask and inside/outside checks, so the map and any "is this in Selangor" logic can never disagree.

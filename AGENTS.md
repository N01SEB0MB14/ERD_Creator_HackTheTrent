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

## Architecture
- `src/store/schemaStore.ts` (Zustand) is the single source of truth for schema state; components read only via `useSchemaStore`, never the raw JSON or sample data — matches the DFD's D1 store.
- SchemaMap UI lives in `src/components/schemamap/`, one small component per file; `DiagramPanel` lazy-loads the React Flow canvas client-only (SSR safety), and graph building, layout and crow's foot end derivation live in the pure `src/lib/graph.ts` so it stays testable.
- Schema JSON import goes through the pure `parseSchemaJson` (zod, lenient input incl. nested foreignKeys/references → strict `SchemaState`, with non-blocking warnings so nothing is dropped silently); `importStore` holds only import UI state (text, errors) and writes to the schema store on success.
- Canvas node positions are UI state in `ErdCanvas`, not the schema store: dagre (`layoutNodes`) and fitView run on mount and when the store's `layoutVersion` changes (explicit loads only); relationship/column edits rebuild edges only (`buildEdges`) from current positions, so the layout never jumps.
- Crow's foot end wording and labels come from the pure helpers in `src/lib/graph.ts` (`END_LABELS`, `endsLabel`, `endsDescription`, `relationshipEnds`); panels import them instead of defining their own copy, so the diagram, the edit panel and the details list can never disagree.
- Undo/redo history (past/future snapshots, cap 50) lives in schemaStore; each edit action commits exactly one snapshot via one set(), loads clear history, undo/redo never touch layoutVersion.
- Schema export is the pure `serializeSchema` in `src/lib/exportSchema.ts` (tables + relationships only, never UI state such as selection, positions or history) and its output must round-trip through `parseSchemaJson` unchanged; the toolbar's Export just downloads that text.

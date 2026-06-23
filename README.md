# Graph Admin UI

A small, free, single-user web app to manually manage the Neo4j graph data
(`Skill`, `Project`, `Accomplishment`, `Course`, `JobRole`) used by `resume_agent`.

## Decoupling

This app is **independent** of the Python `resume_agent` package:

- Separate project, separate `package.json`, no imports from `resume_agent`.
- Its own Neo4j connection (`lib/neo4j.ts`) configured via its own `.env.local`
  (copy `.env.local.example`). The only thing shared with `resume_agent` is the
  Neo4j database itself — delete this folder any time with zero impact on the pipeline.
- Schema (`Skill`/`Project`/`Accomplishment`/`Course`/`JobRole` labels and
  relationship types `HAS_SKILL`/`ACHIEVED`/`USING`/`GAINED_IN`/`LEARNED_IN`/`REQUIRED`/`WORKED_ON`)
  matches what `resume_agent/graph/cypher_templates.py` already expects, but this app
  does not import or depend on that file.

## Setup

```bash
cd graph-admin-ui
npm install
cp .env.local.example .env.local   # fill in your Neo4j credentials
npm run dev
```

Open http://localhost:3000.

## Pages

**`/` — main dashboard**, two columns, header stays sticky while you scroll:

- **Accomplishments** (left) — numbered list. Add inline, edit text, add free-form
  tags, link/delink Skills (searchable picker) and Projects via chip pickers. Delete is
  immediate (no confirmation prompt) but shows a brief toast afterward.
- **Skills** (right) — search, filter by Category / Type / Level / Missing, "Show
  deleted" toggle, sort (defaults to newest-first). Each row shows `category`, `type`,
  `level`, `years_experience`, `last_used` as badges/text, plus a "Missing" badge when
  `is_missing` is set. Click the pencil to edit: all non-embedding properties are
  editable — the known ones get dedicated inputs (`is_missing` is a checkbox, not a
  free-form key), and anything else on the node shows as a free-form key/value row.
  Link/delink against Job Roles and Courses via chip pickers. New skills appear at the
  top of the list (sorted by creation time) and skill names are validated unique
  (case-insensitive) on both create and rename.

**`/manage` — reference data**, linked from the header ("Manage Reference Data →").
Simple create / rename / soft-delete for Courses, Job Roles, and Projects (no fixed
properties beyond `name`). Skills keep their full editor on the main dashboard instead
of being duplicated here.

### Skill property conventions

Skill nodes stay schema-less in Neo4j — any property is allowed — but the UI gives
special treatment to keys defined in `lib/skillSchema.ts`:
`category`, `type` (e.g. `tech_skill` / `soft_skill`), `level` (`Beginner` /
`Intermediate` / `Advanced` / `Expert`), `years_experience`, `last_used`, plus the
system keys `is_missing`, `deleted`, `created_at` (dedicated toggle / soft-delete /
sort-only — never shown in "Other properties"). Rename/extend that file for different
keys or level labels.

**Embeddings are never shown or editable.** Any property whose key matches `/embed/i`
(e.g. `embedding`, `skillEmbedding`) is stripped out server-side before data ever
reaches the browser (`lib/queries.ts`), and the update action additionally refuses to
`SET`/`REMOVE` any such key even if a request tried to. Saving a Skill's properties uses
`SET s += {...}` plus a targeted `REMOVE` for deleted keys — never a full-node
overwrite — so any embedding property on a node is preserved untouched no matter what
you edit in the UI.

### Soft delete

Skill, Course, Job Role, and Project all use soft delete: a `deleted: "yes"/"no"`
property instead of removing the node, so nothing is ever permanently lost from the
UI. Deleted items are hidden by default (a "Show deleted" checkbox reveals them with a
"Restore" button). **Caveat:** the Python pipeline doesn't know about `deleted` —
`graph_retrieval.py`'s `ALL_SKILL_NAMES` / project queries will still match against
soft-deleted nodes. If you want deleted Skills excluded from resume generation too,
that query needs a `WHERE coalesce(s.deleted, "no") <> "yes"` filter added on the
Python side (not done here, since this batch of changes was scoped to the admin UI).

### Accomplishment `text` property (breaking rename, with fallback)

Accomplishment text is now read/written via the `text` property instead of
`description`, per explicit request. To avoid silently losing pre-existing data:
this UI's `listAccomplishments` query and the Python pipeline's
`cypher_templates.py` both read `coalesce(a.text, a.description)`, so accomplishments
created before this change still display correctly. All **writes** (create/edit) now
only ever set `a.text` — old `a.description` values on not-yet-edited nodes become
stale/orphaned but harmless. No other Python file needed updating since
`AccomplishmentInfo.description` is just an internal Pydantic field name, unrelated to
the Neo4j property key.

## Design notes / known simplifications

- Job Role / Course / Project / Skill "create new" pickers do a plain `MERGE`/`CREATE`
  by typed name — they do **not** replicate the embedding-based fuzzy-dedup that the
  Python pipeline (`graph_writer.py`) uses for Job Roles. If you type a near-duplicate
  name here, you'll get a second node. Prefer picking an existing entry from the
  dropdown when one already exists. (Skill names are the one exception — those are
  validated unique, case-insensitively, on both create and rename.)
- Creating a new Accomplishment requires an existing `Candidate` node in the graph
  (it links the accomplishment via `ACHIEVED`). If none exists yet, the form shows a
  clear inline error — create one via the pipeline or Neo4j Browser first.
- Most mutations are plain Next.js Server Actions wired to `<form action={...}>`.
  Validation-aware ones (Skill create/rename, Accomplishment create, "create new and
  link" pickers, `/manage` create/rename) use `useActionState` so errors show inline
  instead of crashing the page. Accomplishment delete is invoked directly (not via a
  form) so it can show a toast afterward. Every successful mutation calls
  `revalidatePath`, which re-fetches fresh data from Neo4j — there's no client-side
  cache to keep in sync.
- The header's connection status reflects whether the dashboard's data fetch actually
  succeeded this request (not a separate health check) — if Neo4j is unreachable, the
  page shows a "Disconnected" badge and an error panel instead of crashing.

## Deploying (optional)

Free on Vercel's hobby tier:

```bash
npx vercel
```

Set `NEO4J_URI`, `NEO4J_USERNAME`, `NEO4J_PASSWORD`, `NEO4J_DATABASE` as Vercel
environment variables (your Neo4j instance must be reachable from the internet,
e.g. Neo4j Aura). Since this has no authentication, consider enabling Vercel's
built-in Deployment Protection (free on personal accounts) so the URL isn't public.

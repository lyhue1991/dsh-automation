# Repository Guidelines

## Project Structure & Module Organization

This repository contains the DSH Automation Cordis plugin: a front-end extension for the scheduled tasks that DSH ships (`dsh-schedule` for scheduling and model tools, `dsh-client-ui-schedule` for the official page). It never redefines scheduling, storage, or tools; every read and write goes through `ctx.remote.schedule`.

- `src/index.ts` — Host entry with an empty `apply`; it exists only so the bundle has a Loader row.
- `src/client/` — Browser/UI code; React components use PascalCase names. Key modules: `index.tsx` (slot registrations: sidebar tabs, the shadow of the official Automations nav row, and the More-menu entry to the official page), `schedule-runtime.ts` (observable catalog over the official Remote and the mutations), `schedule-mapping.ts` (official records ↔ view model and form: typed timings, Cron/RRULE parsing, update patches, schedule-created sessions), `created-sessions.ts` (remembers `new_once` reserved conversations), `create-modal.tsx` / `task-modals.tsx` / `native-session-list.tsx` (forms, edit/create wrappers, sidebar tree).
- `tests/` — Node.js Test suites, official-Schedule fixtures, and the `dsh-client-ui-primitives` stub.
- `scripts/` — Build and release-note utilities.
- `lib/` — Generated bundles and declarations committed for plugin consumption.
- `assets/`, `docs/`, and root changelogs — screenshots, Chinese handoff/architecture notes, and release documentation.

## Build, Test, and Development Commands

Use Node.js 22.19+ or 24 and pnpm.

- `pnpm install` — install dependencies.
- `pnpm typecheck` — run the strict TypeScript compiler without emitting.
- `pnpm test` — run all `tests/*.test.ts` suites with DSH stubs and `tsx`.
- `pnpm build` — emit declarations plus the empty Host ESM entry and the browser bundle into `lib/`.
- `pnpm check` — run typecheck, tests, and build; do this before committing.

To exercise the plugin locally, build it and add it to DSH Web with `dsh plugin --profile web add .`, then refresh the page: a page that was already open does not pick up a newly enabled client bundle by itself. The official `schedule` and `ui-schedule` plugins must stay enabled.

## Coding Style & Naming Conventions

Write TypeScript ESM with `.ts` import extensions. Follow the existing two-space indentation, trailing commas, strict typing, and explicit public types. Prefer descriptive kebab-case file names such as `schedule-mapping.ts`; use PascalCase for React components and interfaces where existing code does so. Keep the boundary to the official API explicit: mutate only through `ctx.remote.schedule`, submit only changed fields with `expectedUpdatedAt`, and never read or write schedule storage directly. No formatter or linter is configured, so match surrounding code and ensure `pnpm check` passes.

## Testing Guidelines

Tests use `node:test`, `node:assert/strict`, small handcrafted stubs, and the official-Schedule fixtures in `tests/schedule-fixtures.ts`. Name files `*.test.ts` and group behavior by the module or user-facing flow. Add regression tests when touching the official record ↔ form mapping (Cron/RRULE parsing, DST), update-patch construction, the derivation of schedule-created sessions, slot registration at the client entry, or the bundle contract. Run a targeted suite with `node --import ./tests/register-dsh-stubs.mjs --import tsx --test tests/schedule-mapping.test.ts`, then the full suite.

## Commit & Pull Request Guidelines

History uses Conventional Commit prefixes such as `docs:` and `chore:`; use concise scoped subjects such as `fix(client):` when helpful. Keep generated `lib/` artifacts in sync when source changes affect published bundles.

Pull requests should include a short behavioral summary, test evidence, linked issues, migration/config notes, and screenshots for visible Web UI changes. Target DSH 0.3.x only (`engines.dsh` decides compatibility) and document intentional changes to what the plugin reads from or hides in the official UI.

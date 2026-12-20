# Changelog

[简体中文](CHANGELOG.zh-CN.md)

## 1.1.0 — 2026-12-20

- Removed the Settings → Scheduled Tasks page and its settings-slice icon. The plugin now exposes scheduled tasks only through the Scheduled Tasks tab beside Project Sessions and the official Automations page under the sidebar's More menu.

## 1.0.1 — 2026-12-20

- Restore file and folder `@` completion in the task create/edit form: candidates come from the official `workspaceFiles` Remote bound to the selected workspace's session, alongside historical sessions, and include quoted paths and directory mentions. The file lookup was lost in 1.0.0 when the plugin's Host `reference-files` RPC was removed.

## 1.0.0 — 2026-12-20

**Breaking change**: the plugin is now a front-end extension of the built-in scheduled tasks and no longer implements a scheduler.

- No longer disables the official `schedule` and `ui-schedule` plugins, and no longer registers a Host service, the `automation_create` / `automation_manage` tools, a system prompt, the approval hook, or the `/dsh-automation` RPC. Scheduling, delivery, storage, and model tools are owned by `dsh-schedule` (`schedule_create` / `schedule_list` / `schedule_view` / `schedule_edit`); the Host entry is an empty `apply`.
- The Scheduled Tasks sidebar tab reads the official catalog (`remote.schedule.catalog`) and delivery records (`history`), refreshes on `schedule/changed` and connection resets, and runs / pauses / resumes / deletes through the official `run` and `edit`.
- Create and edit keep the existing form and submit to the official `create` / `edit`. Time rules map one-to-one onto the official typed timings (at / every / daily / weekly / cron); every-N-days uses an RRULE with a time-zone anchor, and complex RRULEs or Crons created by the Agent are kept as written and edited as raw text. Edits submit only changed fields with `expectedUpdatedAt`; conflicts prompt a refresh.
- Form fields are reduced to what the official API supports: the destination (a new conversation each run / one new conversation, reused / the current conversation), the working directory (or the Host default), and the Agent preset. The permission boundary, model/reasoning-effort, and skills pickers are gone.
- Conversations created by scheduled tasks are hidden from Project Sessions and shown only under Scheduled Tasks; tasks that deliver into a conversation you already have leave it in place. The conversation id reserved by a `new_once` target is remembered in localStorage so it is still recognized after the official target becomes `session`.
- Collapses the official Automations nav row by shadowing the `schedules` cell of `sidebar.panellist` at a lower priority and hiding the row; the official page stays listed in the sidebar's More menu. Without the official `ui-schedule` nothing is registered.
- The Scheduled Tasks sidebar now groups deliveries by their target Session: multiple deliveries to the same reused Session (a `session` target, a converted `new_once` target, or repeated manual runs) collapse into one row with the latest delivery time and running state. Previously every delivery record rendered as another row keyed by the same session id, duplicating React keys and making a manual run appear to start multiple sessions and add multiple records.
- Fixes a DSH 0.3.0 startup hang: the official row was detected through `entriesOfSlot`, which only returns the shadowing winner, so the plugin's own priority -1 shadow hid the official entry, caused a false "unregistered" result and re-registered/unregistered the shadow forever in a microtask loop. Detection now reads the raw slot ledger. Since DSH 0.3's More menu only lists unpinned panels, the plugin also registers a `sidebar.panellist.actions` row that opens the official Automations page.
- The settings icon now uses the official `settings.section.icon` slot instead of a MutationObserver; "Run history" becomes "Deliveries", since official receipts only confirm inbox delivery.
- Supports DSH 0.3.x only: adds `engines.dsh: ^0.3.0-rc.4`, bumps dev dependencies to `0.3.0-rc.4`, drops Host implementation packages from peer dependencies, and adds `@deepseek-ai/dsh-schedule`.
- The legacy `dsh_automation` storage (tasks and run records) and `dsh-automation-session-*` conversations are no longer read; migrate or delete them yourself.

## 0.5.3 — 2026-12-19

- Scheduled automation runs now send their first message with `source: { kind: 'user' }`, allowing the official Goal tools (`create_goal` / `update_goal`) to pass their direct-human turn authorization check.
- Each scheduled task group in the sidebar now shows only the latest 5 run sessions by default, with a “Show N more sessions” control to expand and collapse the rest. Reopening a collapsed task folder resets the group to 5 sessions.

## 0.5.2 — 2026-12-13

- Fix the sidebar and settings pages failing to load scheduled tasks on DSH 0.3.0-rc.1: since 0.3.0, Connection admits each browser login as its own `Peer` instance (`principal.kind === 'owner'`) instead of reusing the shared `ctx.connection.browserPeer` object, so the RPC ownership guard `peer !== browserPeer` rejected every browser request with `forbidden`. The guard now accepts any owner-principal Peer and keeps rejecting others, which also preserves the 0.2.x behavior.
- Widen peer dependency ranges to `>=0.2.1-rc.2 <0.4.0` to declare DSH 0.3.x compatibility.

## 0.5.1 — 2026-11-15

- Adapt to DSH 0.2.2: peer/dev dependencies move to `0.2.2-rc.2`, and the client inject list switches to the new `dsh-api-session-controller` and `dsh-client-ui-layout/sidebar/workspace/primitives` packages while dropping the removed `dsh-client-runtime`. `react-dom` is now an optional peer dependency.
- The agent registry no longer assumes `ctx.agents.roots()` exists: `listRootAgents()` falls back to the newer `list()` API and filters out subagents, so tool mounting, preset switching and preset exclusion keep working on 0.2.2.
- Model selection is passed through in full: `agentOptions` spreads the whole selection, and `installAutomationModelSelection()` calls the new `agent.model.select()` before installing the selection state, so resumed sessions and unattended runs no longer fall back to the default model.
- RPC calls are now bound to the browser owner: because newer Connection builds ignore the `authority` option, the handler compares `peer` with `ctx.connection.browserPeer` and rejects other callers with `forbidden`.
- Settings and sidebar: the standalone `sidebar.schedule` slot registration is removed in favour of the shared settings view; opening a scheduled session prefers `ctx.uiWorkspace.openSession()` and falls back to `ctx.sessions.open()`. The main pane gains proper scrolling, padding and narrow-screen styles, with new client regression tests covering the entry points.

## 0.5.0 — 2026-10-18

- Upgrade to DSH 0.2.x: peer dependencies now require `>=0.2.1-rc.2 <0.3.0`, dev dependencies are pinned to `0.2.1-rc.2`, and preset imports move from `dsh-agent-presets` to the split `dsh-agent-preset` + `dsh-agent-preset-registry` packages. The `agentPresets` service surface (mount/list/defaultId/composedPreset) is unchanged.
- The plugin now takes over scheduled tasks on new DSH builds: its profile patch disables the official `schedule` host service and the built-in "Scheduled tasks" settings page (`ui-schedule`). The official `tool-schedule` session tool stays declared but goes inert on its own — it only registers tools inside `ctx.inject(['schedule'])`, so with the service off it disappears from the tool catalog without an extra patch. Disable this plugin to restore the official schedule stack.
- The automation system prompt shrinks to two routing sentences: schedule requests go to `automation_create`, and OS-level cron stays off the table unless asked. Parameter mapping, examples, and the Asia/Shanghai default moved into the `automation_create` tool description, where they belong. `schedule_create` is no longer referenced anywhere: with the official tool disabled, mentioning it could only tempt the model into calling a tool that no longer exists.

## 0.4.0 — 2026-10-03

- The sidebar no longer depends on `dsh-codex-ui`: it wraps the official workspace tree directly, with the "Tasks / Scheduled tasks" tabs coexisting with the official search and workspace menus. The related probing and downgrading logic was removed.
- The in-progress indicator on scheduled-task rows now uses the same rotating spinner as the official StateDot (track + breathing arc), replacing the old pixel-chase dots, and degrades with the system reduced-motion setting.
- Scheduled session rows and group headers get a quick archive button, so archiving no longer requires opening the "⋯" menu. When the host does not pass `archiveSession` through, it falls back to the official `ctx.uiWorkspace.archiveSession`; `uiWorkspace` is now declared in the client inject list and its read is guarded, so an undeclared ctx property can no longer throw and retire the whole `sidebar.workspaces` slot.
- New `excludedAgentPresets` config (default `['minimal']`): agents on excluded presets no longer mount the automation management tools.

## 0.3.6 — 2026-09-25

- DSH 0.1.7 renamed the size-suffixed primitive icon exports (`IconEllipsisOutline16` → `IconEllipsisOutlineRegular`), so the four host icons the scheduled-task sidebar imported resolved to `undefined`. Rendering one threw during render, and the supervised `sidebar.workspaces` single slot retired its registration — the whole workspace region, project sessions included, went blank until a page reload. Those icons are now local copies in the plugin.
- Give the scheduled-task sidebar its own error boundary: an internal crash falls back to the native workspace tree instead of tearing down the host registration, and rendering an undeclared host child slot (`sidebar.channels`) no longer throws.
- Add a regression test that forbids importing size-suffixed host icons and pins the fallback boundary in place.

## 0.3.3 — 2026-09-08

- Read automation session event logs through the API supported by both older and newer DSH Session runtimes, preventing completed runs from being marked failed with `events is not iterable`.

## 0.3.2 — 2026-09-03

- Enable `@` references in scheduled-task prompt forms, with workspace file lookup and DSH session suggestions.
- Raise the default concurrent automation run limit from 2 to 4, and reject manual runs once that global limit is already active.

## 0.3.1 — 2026-09-02

- Include `agentPreset` in automation snapshot results so the edit form preserves the selected preset instead of silently falling back to the default.

## 0.3.0 — 2026-09-01

- Add Agent preset selection to scheduled tasks. The Web create/edit forms and Agent create/update APIs now expose Host presets, persist the selected preset, and validate it against the currently available list.
- Expand the unattended tool allowlist with additional Host and PI tools, including `bash_io`, `find`, `ls`, and goal-tracking tools.

## 0.2.0 — 2026-08-31

- Keep a finished run's session alive as an interactive session (`liveSessionLimit`, default 20) instead of disposing it right away, so the Web composer no longer turns into "Session unavailable" until a restart. The kept Agent has its unattended tool guard lifted and approval policy restored to `ask`; eviction skips sessions running a user turn, and `forgetSession` or service shutdown still releases them. Set `liveSessionLimit: 0` to restore the old dispose-immediately behavior.
- Convert host/tool-facing strings to English: `automation_*` tool and parameter descriptions, the `tool:automation` prompt section, unattended tool-guard reasons, approval reasons, and service/executor/rpc error messages. Web UI strings remain locale-driven in `src/client`.

## 0.1.0 — 2026-08-29

Initial release under the `@lyhue1991/dsh-automation` package scope.

- Run scheduled coding tasks in independent, auditable DSH sessions.
- Manage tasks from a Web settings page and through a dedicated Agent.
- Add a sidebar **Scheduled** tab with task folders and per-run sub-sessions.
- Store task definitions and execution history in DSH storage, filterable by day, week, month, task, or status.
- Scope every run and workspace to the source workspace, and align permissions with Host official presets.
- Support once, hourly, daily, weekly, monthly, and custom schedule types.

<div align="center">

  # DSH Automation

  **A front-end extension for DeepSeek Harness scheduled tasks, next to Project Sessions in the sidebar**

  [简体中文](README.zh-CN.md) · [Changelog](CHANGELOG.md) · [Apache-2.0](LICENSE)

  [![License: Apache-2.0](https://img.shields.io/badge/License-Apache--2.0-blue.svg)](LICENSE)
  [![npm package](https://img.shields.io/npm/v/%40lyhue1991%2Fdsh-automation.svg?label=npm%20package)](https://www.npmjs.com/package/@lyhue1991/dsh-automation)
  [![npm downloads](https://img.shields.io/npm/dt/%40lyhue1991%2Fdsh-automation.svg?label=npm%20downloads)](https://www.npmjs.com/package/@lyhue1991/dsh-automation)
  [![DSH Web Plugin](https://img.shields.io/badge/DSH%20Web-Plugin-0f766e.svg)](https://github.com/lyhue1991/dsh-automation)
  [![Node.js 22 or later](https://img.shields.io/badge/Node.js-22%20or%20later-339933.svg?logo=node.js&logoColor=white)](https://nodejs.org/)
</div>

DSH Automation is a community-maintained [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) (DSH) plugin, not an official DeepSeek AI product.

Derived from an Apache-2.0 licensed original, [@michengai/dsh-automation](https://github.com/MichengAI/dsh-automation); see [NOTICE](NOTICE).

Since 1.0.0 this plugin no longer ships a scheduler. It is a **front-end extension** for the built-in scheduled tasks: scheduling, delivery, storage, and the model tools (`schedule_create` / `schedule_list` / `schedule_view` / `schedule_edit`) come from DSH's own `dsh-schedule`; this plugin only provides the UI.

## Features

- **Scheduled Tasks sidebar tab** — beside Project Sessions, grouped by task with the conversations each delivery created; search, run now, pause/resume, delete, and archive a whole group.
- **Conversations stay in place** — conversations created by scheduled tasks appear only under Scheduled Tasks instead of cluttering Project Sessions; tasks that deliver into your own conversation leave it where it is.
- **Collapses the built-in Automations nav row** — the official page stays reachable from the sidebar's More menu.
- **Create and edit in place** — no jump to the official page; time rules map one-to-one onto the official typed timings, and complex RRULEs created by the Agent are kept as written.
- **Settings → Scheduled Tasks** — task cards and delivery records; you can also describe the work in any conversation and let the Agent create it.

## Requirements

- DSH 0.3.x (`engines.dsh: ^0.3.0-rc.4`).
- The built-in `schedule` and `ui-schedule` plugins stay enabled; this plugin no longer disables them.

## Upgrading from 0.5.x

- The Host service, the `automation_create` / `automation_manage` tools, and the `/dsh-automation` RPC are gone; use the official `schedule_*` tools instead.
- The legacy `dsh_automation` storage (tasks and run records) and `dsh-automation-session-*` conversations are no longer read; migrate or delete them before upgrading.
- Tasks no longer carry a permission boundary, model/reasoning-effort, or skills selection; the official API only lets a task choose the working directory and the Agent preset of the conversations it creates.

## Installation

Install from npm into the `web` profile:

```powershell
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$OutputEncoding = [System.Text.Encoding]::UTF8
dsh plugin --profile web add @lyhue1991/dsh-automation@latest --registry=https://registry.npmjs.org/
dsh --profile web --dump-config
```

Restart DSH Web and hard-refresh the browser. Pin a version with `@1.0.0` instead of `@latest` when needed.

From source (requires Node.js 22.19+), clone the repo, then:

```powershell
Set-Location D:\Repository\deepseek-harness-plugin
git clone https://github.com/lyhue1991/dsh-automation.git
Set-Location .\dsh-automation
pnpm install
pnpm build
dsh plugin --profile web add .
dsh --profile web --dump-config
```

Restart DSH Web and hard-refresh the browser.

## License

[Apache License 2.0](LICENSE)

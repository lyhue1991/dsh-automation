<div align="center">

  # DSH Automation

  **官方定时任务的前端扩展：在左侧栏「项目会话」旁管理定时任务**

  [English](README.md) · [更新日志](CHANGELOG.zh-CN.md) · [Apache-2.0](LICENSE)

  [![许可证：Apache-2.0](https://img.shields.io/badge/许可证-Apache--2.0-blue.svg)](LICENSE)
  [![npm package](https://img.shields.io/npm/v/%40lyhue1991%2Fdsh-automation.svg?label=npm%20package)](https://www.npmjs.com/package/@lyhue1991/dsh-automation)
  [![npm 下载量](https://img.shields.io/npm/dt/%40lyhue1991%2Fdsh-automation.svg?label=npm%20%E4%B8%8B%E8%BD%BD%E9%87%8F)](https://www.npmjs.com/package/@lyhue1991/dsh-automation)
  [![DSH Web Plugin](https://img.shields.io/badge/DSH%20Web-Plugin-0f766e.svg)](https://github.com/lyhue1991/dsh-automation)
  [![Node.js 22 or later](https://img.shields.io/badge/Node.js-22%20or%20later-339933.svg?logo=node.js&logoColor=white)](https://nodejs.org/)
</div>

DSH Automation 是社区维护的 [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness)（DSH）插件，并非 DeepSeek AI 官方产品。

衍生自 Apache-2.0 开源原版 [@michengai/dsh-automation](https://github.com/MichengAI/dsh-automation)，详见 [NOTICE](NOTICE)。

从 1.0.0 起，本插件不再自带调度引擎，而是官方定时任务的**前端扩展**：调度、投递、存储和模型工具（`schedule_create` / `schedule_list` / `schedule_view` / `schedule_edit`）全部由 DSH 自带的 `dsh-schedule` 提供，本插件只负责界面。

## 主要功能

- **侧栏「定时任务」页签** — 与「项目会话」并排，按任务分组展示投递会话；支持搜索、立即运行、暂停/恢复、删除和整组归档。
- **会话各归其位** — 由定时任务创建的会话只出现在「定时任务」里，不再混进「项目会话」；投递到你已有会话的任务不影响该会话。
- **收起官方「自动化任务」导航行** — 官方页面仍可从侧栏「更多」菜单进入。
- **原表单新建与编辑** — 不跳转官方页面；时间规则与官方带类型时间一一对应，Agent 创建的复杂 RRULE 原样保留。
- **设置 → 定时任务** — 任务卡片与投递记录，也可在任意对话里描述需求让 Agent 创建。

## 环境要求

- DSH 0.3.x（`engines.dsh: ^0.3.0-rc.4`）。
- 官方 `schedule` 与 `ui-schedule` 保持启用；本插件不再禁用它们。

## 从 0.5.x 升级

- 不再提供 Host 服务、`automation_create` / `automation_manage` 工具与 `/dsh-automation` RPC；请改用官方 `schedule_*` 工具。
- 旧版 `dsh_automation` 存储（任务与运行记录）和 `dsh-automation-session-*` 会话不再读取，升级前请自行迁移或删除。
- 任务不再带权限边界、模型/推理等级和技能选择；官方只支持为创建的会话指定工作目录和 Agent 预设。

## 安装

从 npm 安装到 `web` profile：

```powershell
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$OutputEncoding = [System.Text.Encoding]::UTF8
dsh plugin --profile web add @lyhue1991/dsh-automation@latest --registry=https://registry.npmjs.org/
dsh --profile web --dump-config
```

重启 DSH Web 并在浏览器硬刷新。需要钉死某一版时，把 `@latest` 换成 `@1.0.1`。

从源码安装（需 Node.js 22.19+），克隆仓库后：

```powershell
Set-Location D:\Repository\deepseek-harness-plugin
git clone https://github.com/lyhue1991/dsh-automation.git
Set-Location .\dsh-automation
pnpm install
pnpm build
dsh plugin --profile web add .
dsh --profile web --dump-config
```

重启 DSH Web 并在浏览器硬刷新。

## 许可证

本项目采用 [Apache License 2.0](LICENSE)。

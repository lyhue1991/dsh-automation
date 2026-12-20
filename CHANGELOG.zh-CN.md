# 更新日志

[English](CHANGELOG.md)

## 1.1.0 — 2026-12-20

- 移除「设置 → 定时任务」配置页及其设置导航图标；现在只保留左侧栏与「项目会话」并排的「定时任务」页签，以及「更多」菜单下官方「自动化任务」入口。

## 1.0.1 — 2026-12-20

- 恢复任务新建 / 编辑表单的 `@` 文件与目录补全：候选改由官方 `workspaceFiles` Remote 按所选工作区对应会话获取，与历史会话一起展示，并支持带空格路径和目录 mention；修复 1.0.0 移除 Host `reference-files` RPC 后文件候选丢失的问题。

## 1.0.0 — 2026-12-20

**破坏性变更**：插件改为官方定时任务的前端扩展，不再实现调度引擎。

- 不再禁用官方 `schedule` 与 `ui-schedule`，也不再注册 Host 服务、`automation_create` / `automation_manage` 工具、系统提示词、审批钩子和 `/dsh-automation` RPC；调度、投递、存储和模型工具全部交给官方 `dsh-schedule`（`schedule_create` / `schedule_list` / `schedule_view` / `schedule_edit`）。Host 入口只剩空的 `apply`。
- 侧栏「定时任务」页签改读官方目录（`remote.schedule.catalog`）和投递记录（`history`），监听 `schedule/changed` 与连接重置刷新；立即运行、暂停/恢复、删除走官方 `run` / `edit`。
- 新建和编辑保留原表单体验，提交到官方 `create` / `edit`：时间规则与官方带类型时间（at / every / daily / weekly / cron）一一对应，「每 N 天」用带时区锚点的 RRULE 表达；Agent 创建的复杂 RRULE / Cron 原样保留，在表单里以原文编辑。编辑只提交真正改动的字段并带 `expectedUpdatedAt`，冲突时提示刷新。
- 表单字段收敛到官方能力：执行位置（每次新建对话 / 新建对话并复用 / 当前关联对话）、工作目录（可为宿主默认）、Agent 预设；移除权限边界、模型与推理等级、技能选择。
- 由定时任务创建的会话从「项目会话」隐藏，只在「定时任务」页签展示；投递到用户已有会话的任务不影响该会话。`new_once` 目标预留的会话 id 记在 localStorage，官方把目标改写成 `session` 后仍能识别。
- 收起官方「自动化任务」导航行：以更低优先级遮蔽 `sidebar.panellist` 的 `schedules` 一格并隐藏该行；「更多」菜单仍列出官方页面。没有安装官方 `ui-schedule` 时不注册遮蔽项。
- 左侧栏「定时任务」按目标会话合并投递：同一会话收到多次投递（目标是 `session`、`new_once` 转换后的会话或多次手动触发）只显示一行，取最近一次投递时间并合并运行态。此前每条投递记录都按相同的 sessionId 渲染成独立会话行，导致 React key 重复、DOM 行累加，手动触发一次看起来会启动多个会话并增加多条记录。
- 修复 DSH 0.3.0 启动卡死：此前用 `entriesOfSlot` 判断官方「自动化任务」行是否存在，而该接口只返回遮蔽后的胜者，本插件的 priority -1 遮蔽项会把官方条目挤掉，导致误判官方已卸载并在微任务里无限注册 / 注销遮蔽项。现改为读取原始注册账本；同时因为 DSH 0.3 的「更多」菜单只列出未固定面板，插件额外注册 `sidebar.panellist.actions` 一行来打开官方「自动化任务」页面。
- 设置页图标改走官方 `settings.section.icon` 槽位，移除 MutationObserver 替换图标的做法；「执行记录」改为「投递记录」——官方回执只表示指令已投递到会话收件箱。
- 只支持 DSH 0.3.x：新增 `engines.dsh: ^0.3.0-rc.4`，dev 依赖升级到 `0.3.0-rc.4`，peer 依赖移除 Host 实现包并加入 `@deepseek-ai/dsh-schedule`。
- 旧版 `dsh_automation` 存储（任务与运行记录）和 `dsh-automation-session-*` 会话不再读取，需要自行迁移或删除。

## 0.5.3 — 2026-12-19

- 定时任务执行时的首条消息 source 改为 `{ kind: 'user' }`，使官方 Goal 工具（`create_goal` / `update_goal`）的人类轮次授权校验通过。
- 侧栏定时任务每个任务下默认只展示最新 5 个运行会话，超过时显示「展开其余 N 个会话」，支持展开与收起；收起任务文件夹后重新打开会恢复为 5 条。

## 0.5.2 — 2026-12-13

- 修复 DSH 0.3.0-rc.1 上侧栏与设置页无法加载定时任务的问题：0.3.0 起 Connection 为每个浏览器登录分配独立 Peer 实例（`principal.kind === 'owner'`），不再复用共享的 `ctx.connection.browserPeer` 对象，导致 RPC 属主守卫 `peer !== browserPeer` 把所有浏览器请求判为 `forbidden`。守卫改为接受任意 owner principal 的 Peer，其余调用仍然拒绝，0.2.x 行为不受影响。
- peer 依赖范围放宽到 `>=0.2.1-rc.2 <0.4.0`，声明支持 DSH 0.3.x。

## 0.5.1 — 2026-11-15

- 适配 DSH 0.2.2：peer/dev 依赖升级到 `0.2.2-rc.2`，客户端 inject 列表改用新的 `dsh-api-session-controller` 与 `dsh-client-ui-layout/sidebar/workspace/primitives` 等包，移除已废弃的 `dsh-client-runtime`，并把 `react-dom` 加为可选 peer 依赖。
- Agent 注册表不再假定 `ctx.agents.roots()` 一定存在：新增 `listRootAgents()`，在新版 `list()` 接口上过滤 subagent，保证自动化工具挂载、preset 切换与 preset 排除逻辑在 0.2.2 上仍然生效。
- 模型选择完整透传：`agentOptions` 展开整个 selection，并新增 `installAutomationModelSelection()` 先调用新版 `agent.model.select()` 再安装选择状态，避免恢复会话或无人值守运行时模型回落到默认值。
- RPC 增加来源校验：新版 Connection 忽略 `authority` 选项后，handler 通过 `peer` 与 `ctx.connection.browserPeer` 比对，非浏览器属主的请求直接返回 `forbidden`。
- 设置页与侧栏：移除独立的 `sidebar.schedule` 槽位注册，统一由设置页渲染任务视图；打开定时会话优先走 `ctx.uiWorkspace.openSession()`，回退 `ctx.sessions.open()`；补齐主区域滚动、内边距与窄屏样式，并新增客户端入口回归测试。

## 0.5.0 — 2026-10-18

- 兼容升级到 DSH 0.2.x：peer 依赖要求 `>=0.2.1-rc.2 <0.3.0`，dev 依赖钉在 `0.2.1-rc.2`，preset 导入从 `dsh-agent-presets` 迁移到拆分后的 `dsh-agent-preset` + `dsh-agent-preset-registry`。`agentPresets` 服务面（mount/list/defaultId/composedPreset）保持不变。
- 插件现在在新版 DSH 上接管定时任务：profile patch 禁用官方 `schedule` Host 服务和内置「自动化任务」设置页（`ui-schedule`）。官方 `tool-schedule` 会话工具保留声明但会自动失效——它只在 `ctx.inject(['schedule'])` 回调内注册工具，服务关闭后即从工具目录消失，无需额外 patch。停用本插件即可恢复官方 schedule 全套功能。
- 自动化系统提示词精简为两句路由引导：定时需求一律走 `automation_create`，用户没主动要求时不建议操作系统级 cron。参数映射、示例和 Asia/Shanghai 默认时区移入 `automation_create` 工具描述。全文不再提及 `schedule_create`——官方工具已禁用，再点名它只会诱导模型调用不存在的工具。

## 0.4.0 — 2026-10-03

- 侧栏不再依赖 `dsh-codex-ui`：直接包裹官方工作区任务树，"任务 / 定时任务"页签与官方搜索、工作区菜单共存；相关探测与降级逻辑一并移除。
- 定时任务行内正在进行状态改用与官方一致的转圈动画（StateDot 旋转 + 呼吸弧），替换旧的像素追逐点，并随系统减弱动效设置降级。
- 定时会话行与分组标题新增快捷归档按钮，无需展开"⋯"菜单即可归档。宿主不透传 `archiveSession` 时回退调用官方 `ctx.uiWorkspace.archiveSession`；`uiWorkspace` 已加入客户端 inject 声明，且读取失败时静默降级，避免未声明的 ctx 属性抛错注销整个 `sidebar.workspaces` 槽位。
- 新增 `excludedAgentPresets` 配置（默认 `['minimal']`）：使用极简 preset 的 agent 不再挂载自动化管理工具。

## 0.3.6 — 2026-09-25

- DSH 0.1.7 把带尺寸后缀的图标导出改名（`IconEllipsisOutline16` → `IconEllipsisOutlineRegular`），定时任务侧栏引用的四个宿主机图标因此变成 `undefined`；渲染到它们时抛错，宿主随即注销 `sidebar.workspaces` 单槽注册，工作区连同项目会话一起变空白，只有刷新页面才能恢复。这四个图标现在改为插件自带副本。
- 定时任务侧栏补上自己的错误边界：内部崩溃只回退到官方任务树，不再连累宿主注册；渲染宿主未声明的子槽（`sidebar.channels`）也不会再抛错。
- 新增回归测试：禁止再从宿主导入带尺寸后缀的图标，并锁定兜底边界。

## 0.3.3 — 2026-09-08

- 兼容新旧 DSH Session 运行时的事件日志 API，避免任务实际完成但在汇总结果时因 `events is not iterable` 被标记为失败。

## 0.3.2 — 2026-09-03

- 定时任务提示词表单支持 `@` 引用，可搜索工作区文件并推荐 DSH 会话。
- 默认并发自动化运行上限从 2 提升到 4；已达全局并发上限时立即运行会被拒绝。

## 0.3.1 — 2026-09-02

- 自动化快照结果现在会返回 `agentPreset`，编辑表单可保留用户已选择的 preset，不会再静默回退到默认值。

## 0.3.0 — 2026-09-01

- 定时任务支持选择 Agent preset。Web 创建/编辑表单与 Agent 创建/更新 API 现在会展示 Host presets、持久化所选 preset，并按当前可用列表校验。
- 扩充无人值守工具白名单，加入更多 Host/PI 工具，包括 `bash_io`、`find`、`ls` 和目标跟踪工具。

## 0.2.0 — 2026-08-31

- 任务跑完后不再立刻 dispose 会话，而是把 Agent 转成交互会话保活（`liveSessionLimit`，默认 20）。此前 dispose 会向 Web 客户端推送 `session-removed`，而客户端把该会话标记为永久下线（「会话不可用」，只有重启/刷新才能恢复）。保活的 Agent 会解除无人值守工具 guard 并把审批策略恢复为 `ask`；驱逐时跳过正在执行用户回合的会话，删除会话与服务关闭仍会正常释放。设为 `0` 可回到跑完立即释放的旧行为。
- Host 侧面向模型的文案统一改为英文：`automation_*` 工具与参数描述、`tool:automation` 系统提示词段、无人值守工具守卫拒绝原因、审批确认理由，以及 service/executor/rpc 错误信息。Web UI 文案仍由 `src/client` 的 zh/en locale 体系提供。

## 0.1.0 — 2026-08-29

`@lyhue1991/dsh-automation` 包名下的首个版本。

- 在独立、可审计的 DSH Session 中按计划执行编码任务。
- 通过 Web 设置页与专属 Agent 双入口管理任务。
- 侧栏新增「定时」页签，以任务文件夹组织运行子会话。
- 任务定义与执行历史存入 DSH 存储，可按日、周、月、任务或状态筛选。
- 每次运行与工作区都限定在来源工作区，权限对齐 Host 官方预置。
- 支持 once、每小时、每日、每周、每月和自定义调度类型。

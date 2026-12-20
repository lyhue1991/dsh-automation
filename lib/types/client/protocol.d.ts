/**
 * 侧栏与设置页使用的视图模型。官方 Schedule 任务和投递回执在
 * `schedule-mapping.ts` 里映射成这里的形状，界面组件只认识这些类型。
 */
/** `ended` 是官方生命周期：一次性任务已投递，或重复规则再无后续发生时点。 */
export type AutomationStatus = 'active' | 'paused' | 'ended';
/**
 * 官方只记录「指令已投递到会话收件箱」，不表示模型执行成功或失败。
 * `running` 仅用于最近一次投递仍在复用目标里排队或执行的任务。
 */
export type AutomationRunStatus = 'delivered' | 'running';
/** 官方投递目标：每次新建会话、新建一次后复用、或投递到已有会话。 */
export type DeliveryTargetKind = 'new' | 'new_once' | 'session';
export interface AgentPresetOption {
    readonly id: string;
    readonly name?: string;
    readonly description?: string;
    /** 预设无法组合会话时的原因；有值时不可选。 */
    readonly broken?: string;
    readonly isDefault?: boolean;
}
/**
 * 表单与列表共用的时间规则。除 `raw` 外都与官方的带类型时间一一对应；
 * `raw` 保留无法用结构化控件表达的 Cron 或 RRULE 原文。
 */
export type AutomationSchedule = {
    readonly kind: 'once';
    readonly at: string;
} | {
    readonly kind: 'interval';
    readonly everyMinutes: number;
    readonly everySeconds: number;
} | {
    readonly kind: 'daily';
    readonly time: string;
    readonly timeZone: string;
} | {
    readonly kind: 'weekly';
    readonly time: string;
    readonly weekdays: readonly number[];
    readonly timeZone: string;
} | {
    readonly kind: 'hourly';
    readonly minute: number;
    readonly timeZone: string;
} | {
    readonly kind: 'monthly';
    readonly day: number;
    readonly time: string;
    readonly timeZone: string;
} | {
    readonly kind: 'custom';
    readonly everyDays: number;
    readonly time: string;
    readonly timeZone: string;
} | {
    readonly kind: 'raw';
    readonly rule: 'cron' | 'rrule';
    readonly text: string;
    readonly timeZone: string;
};
export interface WorkspaceOption {
    readonly id: string;
    readonly title: string;
    readonly path: string;
}
export interface AutomationViewModel {
    readonly id: string;
    readonly name: string;
    readonly prompt: string;
    readonly status: AutomationStatus;
    readonly schedule: AutomationSchedule;
    /** 界面时区：带时区的规则取规则自身时区，绝对时间取浏览器时区。 */
    readonly timeZone: string;
    readonly targetKind: DeliveryTargetKind;
    /** `session` 目标或已预留的 `new_once` 目标会话。 */
    readonly targetSessionId?: string;
    /** 创建会话时使用的 Agent 预设；省略表示宿主默认。 */
    readonly agentPreset?: string;
    /** 创建会话时使用的工作目录；省略表示宿主默认。 */
    readonly workspaceCwd?: string;
    /** 由 `workspaceCwd` 对照当前工作区列表解析出的 id。 */
    readonly workspaceId?: string;
    /** 活动任务的下次投递时间：计划发生时点与宿主最早允许投递时间取较晚者。 */
    readonly nextRunAt?: string;
    readonly lastRunAt?: string;
    /** 最近一次投递仍在复用目标里排队或执行。 */
    readonly executionActive: boolean;
    readonly createdAt?: string;
    /** 编辑时回传给宿主做乐观并发比较。 */
    readonly updatedAt?: string;
}
export interface AutomationRunViewModel {
    /** `${taskId}:${messageId}`；同一条批次消息可被多个任务共享，所以带上任务 id。 */
    readonly id: string;
    readonly automationId: string;
    readonly automationName: string;
    readonly status: AutomationRunStatus;
    /** 定时投递为发生时点的目标时间；手动投递为入队前采样的时间。 */
    readonly scheduledFor: string;
    readonly deliveredAt: string;
    readonly sessionId?: string;
    /** 投递时的任务指令快照；旧回执可能缺失。 */
    readonly prompt?: string;
}
export interface AutomationSnapshot {
    readonly workspaces: readonly WorkspaceOption[];
    readonly presets: readonly AgentPresetOption[];
    /** 宿主默认 Agent 预设；没有默认预设时为空串，表示交给宿主决定。 */
    readonly defaultPreset: string;
    readonly automations: readonly AutomationViewModel[];
    readonly runs: readonly AutomationRunViewModel[];
    /** 由定时任务创建的会话，从「项目会话」里隐藏，只在「定时任务」页签展示。 */
    readonly hiddenSessionIds: readonly string[];
    readonly serverNow: string;
}
export interface CreateAutomationInput {
    readonly name: string;
    readonly prompt: string;
    readonly schedule: AutomationSchedule;
    readonly timeZone: string;
    readonly targetKind: DeliveryTargetKind;
    readonly cwd?: string;
    readonly agentPreset?: string;
}
export declare function isTransportError(error: unknown): boolean;

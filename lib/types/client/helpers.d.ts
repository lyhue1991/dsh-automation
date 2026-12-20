import type { Translate } from './contracts.js';
import type { AutomationSchedule, AutomationSnapshot, AutomationViewModel, CreateAutomationInput, DeliveryTargetKind, WorkspaceOption } from './protocol.js';
/** `raw` 保留无法用结构化控件表达的 Cron / RRULE 原文。 */
export type ScheduleKind = 'once' | 'interval' | 'hourly' | 'daily' | 'weekly' | 'monthly' | 'custom' | 'raw';
export interface AutomationFormState {
    readonly name: string;
    readonly prompt: string;
    readonly scheduleKind: ScheduleKind;
    readonly onceAt: string;
    readonly everyMinutes: string;
    readonly time: string;
    readonly weekdays: readonly number[];
    readonly hourlyMinute: string;
    readonly monthDay: string;
    readonly customDays: string;
    readonly rawRule: 'cron' | 'rrule';
    readonly rawText: string;
    readonly timeZone: string;
    readonly targetKind: DeliveryTargetKind;
    /** 工作区 id；空串表示使用宿主默认目录。 */
    readonly workspaceId: string;
    /** Agent 预设 id；空串表示宿主默认预设。 */
    readonly agentPreset: string;
}
export type FormErrorKey = 'form.error.name' | 'form.error.nameTooLong' | 'form.error.prompt' | 'form.error.once' | 'form.error.interval' | 'form.error.weekdays' | 'form.error.rule' | 'form.error.timeZone';
export declare class AutomationFormError extends Error {
    readonly key: FormErrorKey;
    constructor(key: FormErrorKey);
}
/** 官方对任务名的上限。 */
export declare const TITLE_MAX_LENGTH = 120;
export declare function localDateTimeValue(date?: Date): string;
export declare function defaultFormState(now?: Date, workspaces?: readonly WorkspaceOption[]): AutomationFormState;
/** 表单里结构化控件的取值 → 视图模型的时间规则。 */
export declare function scheduleFromForm(form: AutomationFormState): AutomationSchedule;
export declare function buildCreateInput(form: AutomationFormState, workspaces: readonly WorkspaceOption[], now?: Date, options?: {
    readonly allowPastOnce?: boolean;
}): CreateAutomationInput;
export interface OverviewStats {
    readonly total: number;
    readonly active: number;
    /** 最近一次投递仍在执行中的任务数。 */
    readonly running: number;
    readonly nextRunAt?: string;
}
export declare function deriveOverview(snapshot: AutomationSnapshot): OverviewStats;
export declare function formatRelativeTime(iso: string, now: Date, t: Translate): string;
export declare function shortSessionId(sessionId: string): string;
export declare function formatSchedule(schedule: AutomationSchedule, t: Translate): string;
export declare function workspaceLabel(item: {
    readonly workspaceId?: string;
    readonly cwd?: string;
}, workspaces: readonly WorkspaceOption[]): string;
export declare function formatWithin(iso: string, now: Date, t: Translate): string;
export declare function clockTime(iso: string): string;
export type HistoryRange = 'day' | 'week' | 'month';
export declare const HISTORY_STATUS_OPTIONS: readonly ["delivered", "running"];
export type AutomationSortKey = 'created' | 'planned';
export type AutomationSortDirection = 'asc' | 'desc';
export interface HistoryGroup {
    readonly key: string;
    readonly label: string;
    readonly items: readonly import('./protocol.js').AutomationRunViewModel[];
}
/** 设置页任务列表排序：计划时间 = nextRunAt，无计划的任务固定排最后。 */
export declare function sortAutomations(items: readonly AutomationViewModel[], key: AutomationSortKey, direction: AutomationSortDirection): AutomationViewModel[];
export interface SortPreferenceStorage {
    getItem(key: string): string | null;
    setItem(key: string, value: string): void;
}
export declare const SETTINGS_SORT_DEFAULT_KEY = "dsh-automation.sort-default.settings";
export declare const OVERVIEW_SORT_DEFAULT_KEY = "dsh-automation.sort-default.overview";
/** 读取已保存的默认排序；缺失、损坏或无存储时返回 undefined，由调用方用自身默认值。 */
export declare function readSortDefault(storage: SortPreferenceStorage | undefined, storageKey: string): {
    readonly key: AutomationSortKey;
    readonly direction: AutomationSortDirection;
} | undefined;
export declare function writeSortDefault(storage: SortPreferenceStorage, storageKey: string, key: AutomationSortKey, direction: AutomationSortDirection): void;
export declare function groupHistory(runs: readonly import('./protocol.js').AutomationRunViewModel[], range: HistoryRange, now: Date, t: Translate): HistoryGroup[];
/** 官方任务 → 编辑表单的初始取值。 */
export declare function formFromAutomation(item: AutomationViewModel, workspaces?: readonly WorkspaceOption[]): AutomationFormState;

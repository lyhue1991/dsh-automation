/**
 * 官方 Schedule 记录与本地视图模型、表单之间的纯映射。
 *
 * 带类型的官方时间（at / every / daily / weekly / cron）与表单的结构化控件
 * 一一对应；模型创建的 RRULE 只在能无损还原成控件时才拆开，其余保留原文
 * （`raw`），编辑时原样回传，避免把看不懂的规则改坏。
 */
import type { ScheduleCatalogEntry, ScheduleCreateRequest, ScheduleDeliveryRecord, SchedulePatch, ScheduleRecord, ScheduleTiming } from '@deepseek-ai/dsh-schedule/client';
import type { CreatedSessionRegistry } from './created-sessions.js';
import type { AutomationRunViewModel, AutomationSchedule, AutomationViewModel, CreateAutomationInput, WorkspaceOption } from './protocol.js';
export declare function browserTimeZone(): string;
export declare function isValidTimeZone(zone: string): boolean;
interface ZonedParts {
    readonly year: number;
    readonly month: number;
    readonly day: number;
    readonly hour: number;
    readonly minute: number;
    readonly second: number;
}
/** 读取某个时刻在指定时区的墙上时钟；无效时区回退到 UTC。 */
export declare function zonedParts(instant: number, timeZone: string): ZonedParts;
/** 把时区里的墙上时钟（`YYYYMMDD`、`HHMMSS`）换算成 UTC 时刻；两次逼近覆盖夏令时偏移。 */
export declare function zonedTimeToInstant(date: string, time: string, timeZone: string): number;
/** 把能由表单控件表达的五字段 Cron 拆成结构化规则，其余保留原文。 */
export declare function scheduleFromCron(expression: string, timeZone: string): AutomationSchedule;
/** 把简单的 RRULE 拆成结构化规则；任何无法无损还原的部分都保留原文。 */
export declare function scheduleFromRRule(text: string): AutomationSchedule;
/** 官方已存记录 → 视图模型的时间规则。 */
export declare function scheduleFromRecord(record: ScheduleRecord): AutomationSchedule;
/** 「每 N 天」没有带类型的官方输入，用带时区锚点的 RRULE 表达。 */
export declare function dailyIntervalRule(everyDays: number, time: string, timeZone: string, now: Date): string;
/** 视图模型 / 表单的时间规则 → 官方带类型时间。 */
export declare function scheduleTiming(schedule: AutomationSchedule, now: Date): ScheduleTiming;
export declare function scheduleEquals(left: AutomationSchedule, right: AutomationSchedule): boolean;
export declare function buildCreateRequest(input: CreateAutomationInput, now: Date): ScheduleCreateRequest;
/** 编辑只提交真正改动的字段；没碰的时间规则和投递目标保持宿主里的原样。 */
export declare function buildUpdatePatch(original: AutomationViewModel, input: CreateAutomationInput, now: Date): SchedulePatch;
export declare function patchIsEmpty(patch: SchedulePatch): boolean;
/** 规则自身携带的时区；绝对时间没有时区，回退到浏览器时区。 */
export declare function scheduleZone(schedule: AutomationSchedule): string;
/** 官方目录条目 → 列表 / 表单使用的任务视图。 */
export declare function toAutomation(entry: ScheduleCatalogEntry, workspaces: readonly WorkspaceOption[]): AutomationViewModel;
/** 官方投递回执 → 执行记录视图。 */
export declare function toRun(entry: ScheduleCatalogEntry, record: ScheduleDeliveryRecord): AutomationRunViewModel;
/**
 * 由定时任务创建的会话：`new` 目标的每个投递会话、`new_once` 预留或创建的
 * 那一个会话。投递到用户已有会话的 `session` 目标不算，除非客户端记录表明
 * 它原本是 `new_once` 创建出来的。
 */
export declare function scheduleCreatedSessionIds(entry: ScheduleCatalogEntry, records: readonly ScheduleDeliveryRecord[], registry: Pick<CreatedSessionRegistry, 'get' | 'remember'>): string[];
export {};

/**
 * 官方 Schedule Remote 之上的客户端数据层：读取任务目录与投递记录，提交管理操作。
 * 调度、执行、存储都在宿主里，这里不保存任何任务状态。
 */
import type { ScheduleCatalogEntry, ScheduleCreateRequest, ScheduleDeliveryHistoryRequest, ScheduleDeliveryHistoryResult, ScheduleEditRequest, ScheduleEditResult, ScheduleId, ScheduleRunResult } from '@deepseek-ai/dsh-schedule/client';
import type { Translate } from './contracts.js';
import { type CreatedSessionRegistry } from './created-sessions.js';
import { type AgentPresetOption, type AutomationSnapshot, type CreateAutomationInput, type WorkspaceOption } from './protocol.js';
/** 官方 Remote 调用的最小结果形状；失败时不抛出，而是返回 `ok: false`。 */
export interface RemoteFailure {
    readonly code: string;
    readonly message: string;
    readonly details?: {
        readonly code?: string;
    } & Record<string, unknown>;
}
export type RemoteResult<T> = {
    readonly ok: true;
    readonly value: T;
} | {
    readonly ok: false;
    readonly error: RemoteFailure;
};
/** 本插件用到的 `ctx.remote.schedule` 子集。 */
export interface ScheduleRemote {
    catalog(): Promise<RemoteResult<ScheduleCatalogEntry[]>>;
    history(request: ScheduleDeliveryHistoryRequest): Promise<RemoteResult<ScheduleDeliveryHistoryResult>>;
    create(request: ScheduleCreateRequest): Promise<RemoteResult<ScheduleCatalogEntry>>;
    edit(request: ScheduleEditRequest): Promise<RemoteResult<ScheduleEditResult>>;
    run(request: {
        readonly id: ScheduleId;
    }): Promise<RemoteResult<ScheduleRunResult>>;
}
export interface ScheduleRuntimeDeps {
    readonly schedule: ScheduleRemote;
    /** Agent 预设名册；缺省或不可用时表单只提供「宿主默认」。 */
    readonly presets?: () => Promise<RemoteResult<{
        readonly presets: readonly AgentPresetOption[];
    }>>;
    readonly workspaces: () => readonly WorkspaceOption[];
    readonly registry?: CreatedSessionRegistry;
}
/** 宿主拒绝了一次 Schedule 操作；`code` 是官方稳定错误码。 */
export declare class ScheduleRequestError extends Error {
    readonly code: string;
    readonly detailsCode: string | undefined;
    constructor(code: string, message: string, detailsCode?: string);
}
export interface AutomationClientState {
    readonly phase: 'idle' | 'loading' | 'ready' | 'error';
    readonly snapshot?: AutomationSnapshot;
    readonly error?: string;
    readonly refreshedAt?: number;
}
export interface AutomationStateSource {
    getSnapshot(): AutomationClientState;
    subscribe(listener: () => void): () => void;
}
export interface AutomationRuntime {
    readonly source: AutomationStateSource;
    refresh(): Promise<void>;
    createAutomation(input: CreateAutomationInput): Promise<void>;
    /** 只提交相对原任务真正改动的字段，并以读取时的 `updatedAt` 做并发比较。 */
    updateAutomation(automationId: string, input: CreateAutomationInput): Promise<void>;
    mutateAutomation(automationId: string, mutation: 'pause' | 'resume' | 'delete'): Promise<void>;
    runNow(automationId: string): Promise<void>;
}
/** 把宿主拒绝翻译成界面文案；无法识别的失败保留原始消息。 */
export declare function scheduleErrorMessage(error: unknown, t: Translate): string;
export declare function createScheduleRuntime(deps: ScheduleRuntimeDeps): AutomationRuntime;

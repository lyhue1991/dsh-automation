/** 侧栏定时树与原生任务列表的纯函数，供组件和单测共用。 */
import type { ClientContext } from './contracts.js';
export declare const NATIVE_SIDEBAR_TAB_KEY = "dsh-automation.sidebar-tab";
/** 与官方工作区会话树一致：默认只展示最新 5 条，其余临时展开。 */
export declare const COLLAPSED_SCHEDULED_SESSION_LIMIT = 5;
/**
 * 宿主工作区插槽往往不透传 archiveSession（官方侧栏靠 slot 注入归档能力），
 * 因此在宿主缺省时回退到 ctx.uiWorkspace 的官方会话归档接口。
 */
export declare function resolveArchiveSession(ctx: ClientContext, props: object): ((sessionId: string) => void | Promise<void>) | undefined;
export interface ScheduleRailSession {
    readonly id: string;
    readonly running: boolean;
    readonly status: string;
    readonly label: string;
    /** 同一个投递会话最近一次投递的时间（ISO）。 */
    readonly latestAt?: string;
}
export interface ScheduleRailGroup {
    readonly id: string;
    readonly name: string;
    readonly sessions: readonly ScheduleRailSession[];
}
/** 投递记录里侧栏树需要的字段。 */
export interface ScheduleRunLike {
    readonly automationId: string;
    readonly sessionId?: string;
    readonly status: string;
    readonly deliveredAt?: string;
    readonly scheduledFor: string;
}
export interface NativeSessionLike {
    readonly id?: string;
    readonly title?: string;
    readonly displayTitle?: string;
    readonly blank?: boolean;
    readonly origin?: string;
    readonly updatedAt?: number | string;
    readonly running?: boolean;
}
export interface NativeWorkspaceLike {
    readonly id?: string;
    readonly workspaceId?: string;
    readonly title?: string;
    readonly path?: string;
    readonly sessionIds?: readonly string[];
}
export type NativeSidebarTab = 'tasks' | 'channels' | 'schedule';
/** 定时执行会话的展示时间：`YYYY-MM-DD HH:mm`。 */
export declare function formatRunStamp(iso: string): string;
/** 定时会话标题复刻任务树：优先用 Session 真实标题，没有再用执行时间兜底。 */
export declare function scheduledSessionTitle(liveTitle: string | undefined, fallbackLabel: string): string;
export declare function sessionUpdatedAtIso(value: number | string | undefined, fallback: string): string;
/** 定时任务会话组的折叠视图：超过上限时默认只显示前 limit 条，展开后显示全部。 */
export declare function scheduledSessionsView<T>(sessions: readonly T[], expanded: boolean, limit?: number): {
    readonly visible: readonly T[];
    readonly hiddenCount: number;
    readonly expandable: boolean;
};
/**
 * 按任务分组投递会话：组 = 官方任务，会话按最近投递时间从新到旧。
 * 同一会话被多次投递（session / 已转换的 new_once 目标，或多次手动触发）只保留一行，
 * 否则每次投递都会在侧栏多出一个看起来像新会话的重复行。
 */
export declare function groupScheduledSessions(automations: readonly {
    readonly id: string;
    readonly name: string;
}[], runs: readonly ScheduleRunLike[]): ScheduleRailGroup[];
export interface OverviewAutomationLike {
    readonly id: string;
    readonly name: string;
    readonly status: string;
    readonly nextRunAt?: string;
}
export interface TaskOverviewRow {
    readonly id: string;
    readonly name: string;
    readonly status: string;
    readonly nextRunAt?: string;
    readonly lastSessionId?: string;
}
/** 任务总览：每个任务一行；最近一次留有会话的投递决定该行是否可点开。 */
export declare function deriveTaskOverviewRows(automations: readonly OverviewAutomationLike[], runs: readonly ScheduleRunLike[]): TaskOverviewRow[];
/** 归档中的、以及宿主已经不认识的会话，都不应再出现在定时页。 */
export declare function keepScheduledSessionLink(sessionId: string | undefined, archived: ReadonlySet<string>, presentIds?: ReadonlySet<string>): boolean;
export declare function collectScheduledSessionIds(runs: readonly {
    readonly sessionId?: string | null;
}[] | undefined): Set<string>;
/**
 * 任务树要藏的会话：由定时任务创建的会话（见 `hiddenSessionIds`），以及频道会话。
 * 投递到用户已有会话的任务不在此列，那些会话本来就是用户自己的。
 */
export declare function isHiddenSidebarSessionId(id: string, hiddenIds?: ReadonlySet<string>): boolean;
export declare function isNativeTaskSession(item: NativeSessionLike | undefined, hiddenIds?: ReadonlySet<string>): boolean;
export declare function groupNativeTaskSessions(sessions: {
    readonly ids?: readonly string[];
    readonly byId?: Record<string, NativeSessionLike>;
}, workspaces: {
    readonly items?: readonly NativeWorkspaceLike[];
    readonly archivedSessionIds?: readonly string[];
} | undefined, ungroupedLabel: string, hiddenIds?: ReadonlySet<string>): {
    readonly id: string;
    readonly label: string;
    readonly sessions: readonly NativeSessionLike[];
}[];
export declare function readNativeSidebarTab(raw: string | null): NativeSidebarTab;
/** 只有当前会话变了才跟随切页签，避免点「定时」时被频道/任务会话打回去闪烁。 */
export declare function shouldFollowSessionTab(previousCurrent: string | null | undefined, current: string | null | undefined): boolean;
export declare function ownedSidebarTabIds(input: {
    readonly extraTabIds: readonly string[];
    readonly channelsReady: boolean;
}): string[];
export declare function resolveVisibleSidebarTab(input: {
    readonly tab: string;
    readonly channelsReady: boolean;
    readonly extraTabIds: readonly string[];
}): string;
/** 当前会话属于哪个页签：定时任务创建的会话归「定时」，频道会话归「频道」。 */
export declare function tabForSessionId(sessionId: string | null | undefined, hiddenIds?: ReadonlySet<string>): NativeSidebarTab | undefined;
export interface SessionListState {
    readonly ids?: readonly string[];
    readonly byId?: Record<string, NativeSessionLike>;
    readonly current?: string | null;
}
export declare function filterTaskSessionState<T extends SessionListState>(state: T | undefined, hiddenIds?: ReadonlySet<string>): T;
export interface WorkspaceListState {
    readonly items?: readonly NativeWorkspaceLike[];
    readonly archivedSessionIds?: readonly string[];
}
export interface EnsureOpenScheduledSessionInput {
    readonly id: string;
    readonly listed?: (sessionId: string) => boolean;
    readonly refresh?: () => Promise<void>;
    readonly open: (sessionId: string) => void;
}
/** 先刷新客户端会话簿再打开；避免侧栏能看见、点下去却 unknown session。 */
export declare function ensureOpenScheduledSession(input: EnsureOpenScheduledSessionInput): Promise<boolean>;
export declare function filterWorkspaceListState<T extends WorkspaceListState>(state: T | undefined, hiddenIds?: ReadonlySet<string>): T;
export type WrapperFlags = {
    __dshAutomationWrapped?: unknown;
    __dshAutomationOriginal?: unknown;
    __imConnectWrapped?: unknown;
    __imConnectOriginal?: unknown;
};
export declare function wrapperFlags(component: unknown): WrapperFlags;
export declare function isOwnAutomationWrapper(component: unknown): boolean;
export declare function isMarkedWorkspaceWrapper(component: unknown): boolean;
export declare function resolveOfficialTreeComponent(component: unknown): unknown;
export declare function isAutomationWorkspaceWrapper(item: unknown): boolean;
export declare function pickWrappableWorkspacesEntry(entries: readonly unknown[]): unknown;
export type WorkspaceGroupMode = 'workspace' | 'list';
export type WorkspaceListSort = 'manual' | 'time';
export interface SearchableRailGroup {
    readonly name: string;
    readonly sessions: readonly {
        readonly title?: string;
        readonly label?: string;
        readonly updatedAt?: string;
    }[];
}
export declare function applyWorkspaceBrowserQuery<T extends SearchableRailGroup>(groups: readonly T[], query: string, sort: WorkspaceListSort, groupMode?: WorkspaceGroupMode): T[];

import type { ComponentType, ReactNode } from 'react';
import type { AutomationLocaleKey } from './locales.js';
import type { AgentPresetOption } from './protocol.js';
import type { RemoteResult, ScheduleRemote } from './schedule-runtime.js';
import type { SessionListState, WorkspaceListState } from './schedule-rail-model.js';
export type Translate = (key: AutomationLocaleKey, params?: Record<string, unknown>) => string;
export type SessionSelector = <Selected>(select: (state: SessionListState) => Selected, equals?: (left: Selected, right: Selected) => boolean) => Selected;
export type WorkspaceSelector = <Selected>(select: (state: WorkspaceListState) => Selected, equals?: (left: Selected, right: Selected) => boolean) => Selected;
export interface ClientRpc {
    call(channel: string, endpoint: string, payload: unknown, signal?: AbortSignal): Promise<unknown>;
}
export interface SlotRegisterOptions {
    readonly name: string;
    readonly id?: string;
    readonly key?: string;
    readonly order?: number;
    readonly locale?: string;
    readonly label?: () => string;
    readonly priority?: number;
    readonly children?: Record<string, {
        readonly kind: string;
        readonly scope: string;
    }>;
    readonly inject?: () => Record<string, unknown>;
}
/** `ctx.remoteAccess.whenAccess` 的回调：返回一个 disposer，或依次产出 disposer 的生成器。 */
export type AccessEffect = (() => void) | Iterable<() => void, void, void>;
export interface WorkspaceViewLike {
    readonly workspaceId?: string;
    readonly id?: string;
    readonly title?: string;
    readonly path?: string;
    readonly sessionIds?: readonly string[];
}
export interface ClientContext {
    effect(factory: () => void | (() => void), label?: string): void;
    /** 按名现取服务；未注入的可选服务（如 `remote.agentPresets`）只能这样读。 */
    get?(name: string): unknown;
    on(name: string, listener: (...args: any[]) => unknown): () => void;
    remote: {
        $on(name: string, listener: (...args: any[]) => unknown): () => void;
        schedule: ScheduleRemote;
        agentPresets?: {
            list(): Promise<RemoteResult<{
                readonly presets: readonly AgentPresetOption[];
            }>>;
        };
    };
    remoteAccess: {
        whenAccess(action: string, callback: () => AccessEffect): () => void;
    };
    workspaces: {
        list: {
            getSnapshot(): {
                readonly items?: readonly WorkspaceViewLike[];
            };
        };
    };
    uiWorkspace?: {
        openSession?(sessionId: string): void;
        archiveSession(sessionId: string, options?: {
            readonly stopActivity?: boolean;
        }): Promise<void>;
        unarchiveSession(sessionId: string): Promise<void>;
    };
    sessions?: {
        open?(id: string): void;
        refresh?(): Promise<void>;
        list?: {
            getSnapshot(): {
                ids?: readonly string[];
                byId?: Record<string, unknown>;
                current?: string | null;
            };
        };
    };
    locale: {
        register(namespace: string, dictionaries: {
            readonly zh: Record<string, string>;
            readonly en: Record<string, string>;
        }): () => void;
        bind(namespace: string): (key: string, params?: Record<string, unknown>) => string;
    };
    slots: {
        inject(name: string, register: () => void | (() => void)): void;
        register(options: SlotRegisterOptions, component: ComponentType<any>): () => void;
        entries?(name: string): readonly unknown[];
        entriesOfSlot?(name: string): readonly unknown[];
        subscribe?(name: string, listener: () => void): () => void;
    };
}
export interface NativeSwitcherProps {
    readonly wide?: boolean;
    readonly openSession?: (sessionId: string) => void;
    readonly open?: (sessionId: string) => void;
    readonly useSessions?: SessionSelector;
    readonly useWorkspaces?: WorkspaceSelector;
    readonly renderSlot?: (name: string, props?: Record<string, unknown>) => ReactNode;
}

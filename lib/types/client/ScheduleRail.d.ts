import { type ComponentType, type ReactNode } from 'react';
import type { SessionSelector, Translate, WorkspaceSelector } from './contracts.js';
import type { FileReferenceLister } from './reference-files.js';
import type { AutomationRuntime } from './schedule-runtime.js';
import type { NativeTabRegistry } from './native-tabs.js';
export declare function ScheduleRail({ t, runtime, openSession, }: {
    readonly t: Translate;
    readonly runtime: AutomationRuntime;
    readonly openSession?: (sessionId: string) => void;
}): JSX.Element;
export declare function NativeScheduleShell({ t, runtime, officialTree, hostProps, openSession, archiveSession, useSessions, useWorkspaces, renderSlot, hasChannels, subscribeChannels, tabRegistry, wide, listFiles, }: {
    readonly t: Translate;
    readonly runtime: AutomationRuntime;
    readonly officialTree?: ComponentType<any>;
    readonly hostProps?: Record<string, unknown>;
    readonly openSession?: (sessionId: string) => void;
    readonly listFiles?: FileReferenceLister;
    readonly archiveSession?: (sessionId: string) => void | Promise<void>;
    readonly useSessions?: SessionSelector;
    readonly useWorkspaces?: WorkspaceSelector;
    readonly renderSlot?: (name: string, props?: Record<string, unknown>) => ReactNode;
    readonly hasChannels?: () => boolean;
    readonly subscribeChannels?: (listener: () => void) => () => void;
    readonly tabRegistry?: NativeTabRegistry;
    readonly wide?: boolean;
}): JSX.Element | null;

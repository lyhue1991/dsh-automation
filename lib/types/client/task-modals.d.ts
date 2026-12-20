import type { Translate } from './contracts.js';
import type { AutomationSnapshot, AutomationViewModel } from './protocol.js';
import type { FileReferenceLister } from './reference-files.js';
import type { AutomationRuntime } from './schedule-runtime.js';
type SessionMention = {
    readonly id: string;
    readonly title?: string;
};
export declare function AutomationTaskEditor({ item, snapshot, t, runtime, sessions, listFiles, onClose }: {
    readonly item: AutomationViewModel;
    readonly snapshot: AutomationSnapshot;
    readonly t: Translate;
    readonly runtime: AutomationRuntime;
    readonly sessions?: readonly SessionMention[];
    readonly listFiles?: FileReferenceLister;
    readonly onClose: () => void;
}): JSX.Element;
export declare function AutomationTaskCreator({ snapshot, t, runtime, sessions, listFiles, onClose }: {
    readonly snapshot: AutomationSnapshot;
    readonly t: Translate;
    readonly runtime: AutomationRuntime;
    readonly sessions?: readonly SessionMention[];
    readonly listFiles?: FileReferenceLister;
    readonly onClose: () => void;
}): JSX.Element;
export {};

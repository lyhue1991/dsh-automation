import type { Translate } from './contracts.js';
import type { AutomationSnapshot, AutomationViewModel } from './protocol.js';
import type { FileReferenceLister } from './reference-files.js';
import { type AutomationRuntime } from './schedule-runtime.js';
export interface AutomationViewProps {
    readonly t: Translate;
    readonly runtime: AutomationRuntime;
    readonly closeSettings?: () => void;
    readonly openSession?: (sessionId: string) => void;
    /** 新建 / 编辑表单里输入 `@` 时可引用的会话。 */
    readonly sessions?: readonly SessionMention[];
    /** 按工作区目录列出 / 搜索文件与目录。 */
    readonly listFiles?: FileReferenceLister;
}
type SessionMention = {
    readonly id: string;
    readonly title?: string;
};
export declare function AutomationView({ t, runtime, closeSettings, openSession, sessions, listFiles }: AutomationViewProps): JSX.Element;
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

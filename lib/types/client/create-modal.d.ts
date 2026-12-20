import type { Translate } from './contracts.js';
import type { AgentPresetOption, AutomationViewModel, WorkspaceOption } from './protocol.js';
import { type AutomationFormState } from './helpers.js';
import { type FileReferenceLister } from './reference-files.js';
export declare function CreateModal({ t, busy, workspaces, presets, original, draft, editing, onClose, onSubmit, sessions: sessionsProp, listFiles, }: {
    readonly t: Translate;
    readonly busy: boolean;
    readonly workspaces: readonly WorkspaceOption[];
    readonly presets: readonly AgentPresetOption[];
    /** 编辑时的原任务：决定「当前关联对话」等只读目标的展示。 */
    readonly original?: AutomationViewModel;
    readonly draft?: Partial<AutomationFormState>;
    readonly editing?: boolean;
    readonly onClose: () => void;
    readonly onSubmit: (form: AutomationFormState) => Promise<void>;
    /** 输入 `@` 时可引用的会话。 */
    readonly sessions?: readonly {
        readonly id: string;
        readonly title?: string;
    }[];
    /** 按所选工作区搜索文件 / 目录；缺省时只保留会话候选。 */
    readonly listFiles?: FileReferenceLister;
}): JSX.Element;

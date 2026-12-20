/**
 * 新建 / 编辑定时任务表单里的 `@` 补全：按表单所选工作区找到对应会话，
 * 再走官方 `remote.workspaceFiles` 列出根目录或搜索工作区文件。
 * 会话候选仍由表单传入；这里只负责文件 / 目录候选与 mention 文本。
 */
import type { ClientContext } from './contracts.js';
export interface FileReferenceOption {
    readonly path: string;
    readonly kind: 'file' | 'directory';
}
export interface FileReferenceRequest {
    readonly workspaceId: string;
    readonly query: string;
    /** 编辑投递到已有会话的任务时，优先用它作为工作目录来源。 */
    readonly sessionId?: string;
}
export type FileReferenceLister = (request: FileReferenceRequest, signal?: AbortSignal) => Promise<readonly FileReferenceOption[]>;
export interface MentionToken {
    readonly query: string;
    readonly start: number;
    readonly quoted: boolean;
}
interface ReferenceTarget {
    readonly sessionId: string;
    readonly rootPath: string;
}
/**
 * 光标前最后一个未加引号 / 已加引号的 `@` mention token。
 * 与共享 file-reference 语法保持一致：`@` 只在行首或空白后触发。
 */
export declare function activeMentionToken(text: string, caret: number): MentionToken | null;
/**
 * 把文件 / 目录候选写成提示词里的 mention 文本。
 * 含空白时使用引号形式；目录带尾斜杠（未闭合引号让用户可继续下钻）。
 */
export declare function formatFileReference(path: string, kind: 'file' | 'directory', preserveQuote?: boolean): string | undefined;
export declare function resolveReferenceTarget(ctx: ClientContext, request: FileReferenceRequest): ReferenceTarget | undefined;
/** 绑定当前客户端的官方 `workspaceFiles` Remote，供任务表单按工作区搜索文件。 */
export declare function createReferenceFileLister(ctx: ClientContext): FileReferenceLister;
export {};

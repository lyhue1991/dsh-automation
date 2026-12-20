/**
 * 新建 / 编辑定时任务表单里的 `@` 补全：按表单所选工作区找到对应会话，
 * 再走官方 `remote.workspaceFiles` 列出根目录或搜索工作区文件。
 * 会话候选仍由表单传入；这里只负责文件 / 目录候选与 mention 文本。
 */
import type { ClientContext, WorkspaceViewLike } from './contracts.js'
import type { RemoteResult } from './schedule-runtime.js'

export interface FileReferenceOption {
  readonly path: string
  readonly kind: 'file' | 'directory'
}

export interface FileReferenceRequest {
  readonly workspaceId: string
  readonly query: string
  /** 编辑投递到已有会话的任务时，优先用它作为工作目录来源。 */
  readonly sessionId?: string
}

export type FileReferenceLister = (
  request: FileReferenceRequest,
  signal?: AbortSignal,
) => Promise<readonly FileReferenceOption[]>

export interface MentionToken {
  readonly query: string
  readonly start: number
  readonly quoted: boolean
}

interface SessionSummaryLike {
  readonly cwd?: string
  readonly origin?: string
}

interface WorkspaceFilesRemote {
  list?(
    sessionId: string,
    path: string,
    signal?: AbortSignal,
  ): Promise<RemoteResult<{ readonly entries: readonly { readonly name: string; readonly type: string }[] }>>
  search?(
    sessionId: string,
    request: {
      readonly query: string
      readonly excludedPaths: readonly string[]
      readonly includeHidden: boolean
      readonly respectGitignore: boolean
    },
    signal?: AbortSignal,
  ): Promise<RemoteResult<{ readonly matches: readonly { readonly path: string; readonly type: string }[] }>>
}

interface ReferenceTarget {
  readonly sessionId: string
  readonly rootPath: string
}

/**
 * 光标前最后一个未加引号 / 已加引号的 `@` mention token。
 * 与共享 file-reference 语法保持一致：`@` 只在行首或空白后触发。
 */
export function activeMentionToken(text: string, caret: number): MentionToken | null {
  const before = text.slice(0, caret)
  const quoted = /(?:^|\s)(@"([^"]*))$/u.exec(before)
  if (quoted?.[1] !== undefined && quoted[2] !== undefined) {
    return { query: quoted[2], start: caret - quoted[1].length, quoted: true }
  }
  const plain = /(?:^|\s)(@([^\s@]*))$/u.exec(before)
  if (plain?.[1] === undefined || plain[2] === undefined) return null
  return { query: plain[2], start: caret - plain[1].length, quoted: false }
}

/**
 * 把文件 / 目录候选写成提示词里的 mention 文本。
 * 含空白时使用引号形式；目录带尾斜杠（未闭合引号让用户可继续下钻）。
 */
export function formatFileReference(path: string, kind: 'file' | 'directory', preserveQuote = false): string | undefined {
  const cleaned = path.replace(/\\/g, '/')
  if (cleaned === '') return undefined
  const target = kind === 'directory' ? (cleaned.endsWith('/') ? cleaned : `${cleaned}/`) : cleaned
  if (/[\u0000-\u001f\u007f-\u009f"]/u.test(target)) return undefined
  const quoted = preserveQuote || /\s/u.test(target)
  if (!quoted) return `@${target}`
  return kind === 'directory' ? `@"${target}` : `@"${target}"`
}

function readSessions(ctx: ClientContext): Readonly<Record<string, SessionSummaryLike>> {
  try {
    return (ctx.sessions?.list?.getSnapshot()?.byId ?? {}) as Record<string, SessionSummaryLike>
  } catch {
    return {}
  }
}

function readCurrentSession(ctx: ClientContext): string | undefined {
  try {
    const current = ctx.sessions?.list?.getSnapshot()?.current
    return typeof current === 'string' && current !== '' ? current : undefined
  } catch {
    return undefined
  }
}

function readWorkspaces(ctx: ClientContext): readonly WorkspaceViewLike[] {
  try {
    return ctx.workspaces?.list?.getSnapshot()?.items ?? []
  } catch {
    return []
  }
}

function readWorkspaceFilesRemote(ctx: ClientContext): WorkspaceFilesRemote | undefined {
  try {
    const remote = typeof ctx.get === 'function' ? ctx.get('remote.workspaceFiles') : undefined
    if (remote === undefined || remote === null || typeof remote !== 'object') return undefined
    return remote as WorkspaceFilesRemote
  } catch {
    return undefined
  }
}

function targetForWorkspace(
  workspace: WorkspaceViewLike,
  byId: Readonly<Record<string, SessionSummaryLike>>,
): ReferenceTarget | undefined {
  const rootPath = workspace.path ?? ''
  if (rootPath === '') return undefined
  const ids = workspace.sessionIds ?? []
  const listed = ids.find((id) => {
    const summary = byId[id]
    return summary !== undefined && summary.origin !== 'subagent'
  })
  if (listed !== undefined) return { sessionId: listed, rootPath }
  const byCwd = Object.keys(byId).find((id) => {
    const summary = byId[id]
    return summary !== undefined && summary.origin !== 'subagent' && summary.cwd === rootPath
  })
  return byCwd === undefined ? undefined : { sessionId: byCwd, rootPath }
}

export function resolveReferenceTarget(ctx: ClientContext, request: FileReferenceRequest): ReferenceTarget | undefined {
  const byId = readSessions(ctx)
  if (request.sessionId !== undefined && request.sessionId !== '') {
    return { sessionId: request.sessionId, rootPath: byId[request.sessionId]?.cwd ?? '' }
  }
  const workspaces = readWorkspaces(ctx)
  if (request.workspaceId !== '') {
    const workspace = workspaces.find(item => (item.workspaceId ?? item.id) === request.workspaceId)
    if (workspace !== undefined) return targetForWorkspace(workspace, byId)
    // 旧任务可能保留已注销工作区的原始目录路径。
    const rootPath = request.workspaceId
    const sessionId = Object.keys(byId).find((id) => {
      const summary = byId[id]
      return summary !== undefined && summary.origin !== 'subagent' && summary.cwd === rootPath
    })
    return sessionId === undefined ? undefined : { sessionId, rootPath }
  }
  // 「宿主默认目录」：优先当前会话，其次第一个有会话的工作区。
  const current = readCurrentSession(ctx)
  if (current !== undefined && byId[current] !== undefined) {
    return { sessionId: current, rootPath: byId[current]?.cwd ?? '' }
  }
  for (const workspace of workspaces) {
    const target = targetForWorkspace(workspace, byId)
    if (target !== undefined) return target
  }
  const first = Object.keys(byId).find((id) => byId[id]?.origin !== 'subagent')
  return first === undefined ? undefined : { sessionId: first, rootPath: byId[first]?.cwd ?? '' }
}

/** 绑定当前客户端的官方 `workspaceFiles` Remote，供任务表单按工作区搜索文件。 */
export function createReferenceFileLister(ctx: ClientContext): FileReferenceLister {
  return async (request, signal) => {
    const target = resolveReferenceTarget(ctx, request)
    if (target === undefined) return []
    const remote = readWorkspaceFilesRemote(ctx)
    if (remote === undefined) return []
    try {
      const query = request.query.replace(/\\/g, '/').trim()
      if (query === '') {
        if (typeof remote.list !== 'function') return []
        // workspaceFiles.list 的空路径会被拒绝；绝对根路径不可用时退回 '.'（会话根）。
        const paths = target.rootPath === '' ? ['.'] : [target.rootPath, '.']
        let result: Awaited<ReturnType<NonNullable<WorkspaceFilesRemote['list']>>> | undefined
        for (const path of paths) {
          const attempt = await remote.list(target.sessionId, path, signal)
          if (attempt.ok) {
            result = attempt
            break
          }
        }
        if (result === undefined || !result.ok) return []
        return result.value.entries
          .filter(entry => (entry.type === 'file' || entry.type === 'directory') && !entry.name.startsWith('.'))
          .slice(0, 50)
          .map(entry => ({ path: entry.name, kind: entry.type as 'file' | 'directory' }))
          .sort((left, right) => Number(right.kind === 'directory') - Number(left.kind === 'directory') || left.path.localeCompare(right.path))
      }
      if (typeof remote.search !== 'function') return []
      const result = await remote.search(target.sessionId, {
        query,
        excludedPaths: [],
        includeHidden: false,
        respectGitignore: true,
      }, signal)
      if (!result.ok) return []
      const seen = new Set<string>()
      const options: FileReferenceOption[] = []
      for (const match of result.value.matches) {
        if (match.type !== 'file' && match.type !== 'directory') continue
        if (match.path === '' || seen.has(match.path)) continue
        seen.add(match.path)
        options.push({ path: match.path, kind: match.type })
        if (options.length >= 30) break
      }
      return options
    } catch {
      // 文件补全是可选能力：搜索失败时仍保留历史会话候选。
      return []
    }
  }
}

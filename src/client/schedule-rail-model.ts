/** 侧栏定时树与原生任务列表的纯函数，供组件和单测共用。 */

import type { ClientContext } from './contracts.js'

export const NATIVE_SIDEBAR_TAB_KEY = 'dsh-automation.sidebar-tab'
/** 与官方工作区会话树一致：默认只展示最新 5 条，其余临时展开。 */
export const COLLAPSED_SCHEDULED_SESSION_LIMIT = 5

/**
 * 宿主工作区插槽往往不透传 archiveSession（官方侧栏靠 slot 注入归档能力），
 * 因此在宿主缺省时回退到 ctx.uiWorkspace 的官方会话归档接口。
 */
export function resolveArchiveSession(
  ctx: ClientContext,
  props: object,
): ((sessionId: string) => void | Promise<void>) | undefined {
  const hostArchive = (props as Record<string, unknown>).archiveSession
  if (typeof hostArchive === 'function') return hostArchive as (sessionId: string) => void | Promise<void>
  let workspace: ClientContext['uiWorkspace']
  try {
    workspace = ctx.uiWorkspace
  } catch {
    return undefined
  }
  if (workspace === undefined) return undefined
  const archive = workspace.archiveSession
  if (typeof archive !== 'function') return undefined
  return (sessionId) => workspace.archiveSession(sessionId)
}

export interface ScheduleRailSession {
  readonly id: string
  readonly running: boolean
  readonly status: string
  readonly label: string
  /** 同一个投递会话最近一次投递的时间（ISO）。 */
  readonly latestAt?: string
}

export interface ScheduleRailGroup {
  readonly id: string
  readonly name: string
  readonly sessions: readonly ScheduleRailSession[]
}

/** 投递记录里侧栏树需要的字段。 */
export interface ScheduleRunLike {
  readonly automationId: string
  readonly sessionId?: string
  readonly status: string
  readonly deliveredAt?: string
  readonly scheduledFor: string
}

export interface NativeSessionLike {
  readonly id?: string
  readonly title?: string
  readonly displayTitle?: string
  readonly blank?: boolean
  readonly origin?: string
  readonly updatedAt?: number | string
  readonly running?: boolean
}

export interface NativeWorkspaceLike {
  readonly id?: string
  readonly workspaceId?: string
  readonly title?: string
  readonly path?: string
  readonly sessionIds?: readonly string[]
}

export type NativeSidebarTab = 'tasks' | 'channels' | 'schedule'

/** 定时执行会话的展示时间：`YYYY-MM-DD HH:mm`。 */
export function formatRunStamp(iso: string): string {
  const value = new Date(iso)
  if (Number.isNaN(value.getTime())) return iso
  const date = `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, '0')}-${String(value.getDate()).padStart(2, '0')}`
  const time = `${String(value.getHours()).padStart(2, '0')}:${String(value.getMinutes()).padStart(2, '0')}`
  return `${date} ${time}`
}

/** 定时会话标题复刻任务树：优先用 Session 真实标题，没有再用执行时间兜底。 */
export function scheduledSessionTitle(liveTitle: string | undefined, fallbackLabel: string): string {
  const title = liveTitle?.trim() ?? ''
  return title !== '' ? title : fallbackLabel
}

export function sessionUpdatedAtIso(value: number | string | undefined, fallback: string): string {
  if (typeof value === 'number' && Number.isFinite(value)) return new Date(value).toISOString()
  if (typeof value === 'string' && value.trim() !== '') return value
  return fallback
}

/** 定时任务会话组的折叠视图：超过上限时默认只显示前 limit 条，展开后显示全部。 */
export function scheduledSessionsView<T>(
  sessions: readonly T[],
  expanded: boolean,
  limit: number = COLLAPSED_SCHEDULED_SESSION_LIMIT,
): { readonly visible: readonly T[]; readonly hiddenCount: number; readonly expandable: boolean } {
  const hiddenCount = Math.max(0, sessions.length - limit)
  const expandable = hiddenCount > 0
  return {
    visible: expanded || !expandable ? sessions : sessions.slice(0, limit),
    hiddenCount,
    expandable,
  }
}

/**
 * 按任务分组投递会话：组 = 官方任务，会话按最近投递时间从新到旧。
 * 同一会话被多次投递（session / 已转换的 new_once 目标，或多次手动触发）只保留一行，
 * 否则每次投递都会在侧栏多出一个看起来像新会话的重复行。
 */
export function groupScheduledSessions(
  automations: readonly { readonly id: string; readonly name: string }[],
  runs: readonly ScheduleRunLike[],
): ScheduleRailGroup[] {
  return automations.map(({ id, name }) => {
    const latest = new Map<string, { readonly run: ScheduleRunLike; readonly stamp: number; readonly running: boolean }>()
    for (const run of runs) {
      if (run.automationId !== id || run.sessionId === undefined || run.sessionId === '') continue
      const stamp = Date.parse(run.deliveredAt ?? run.scheduledFor)
      const current = latest.get(run.sessionId)
      if (current === undefined || stamp > current.stamp) {
        latest.set(run.sessionId, {
          run,
          stamp: Number.isFinite(stamp) ? stamp : 0,
          running: run.status === 'running',
        })
      } else if (run.status === 'running' && !current.running) {
        // 保持最近一次投递的时间/标签，但同一会话任一条仍在运行就继续显示运行态。
        latest.set(run.sessionId, { ...current, running: true })
      }
    }
    const sessions = [...latest.entries()]
      .sort((left, right) => right[1].stamp - left[1].stamp)
      .map(([sessionId, { run, running }]) => ({
        id: sessionId,
        running,
        status: running ? 'running' : run.status,
        label: formatRunStamp(run.deliveredAt ?? run.scheduledFor) + ' - ' + name,
        latestAt: run.deliveredAt ?? run.scheduledFor,
      }))
    return { id, name, sessions }
  })
}

export interface OverviewAutomationLike {
  readonly id: string
  readonly name: string
  readonly status: string
  readonly nextRunAt?: string
}

export interface TaskOverviewRow {
  readonly id: string
  readonly name: string
  readonly status: string
  readonly nextRunAt?: string
  readonly lastSessionId?: string
}

/** 任务总览：每个任务一行；最近一次留有会话的投递决定该行是否可点开。 */
export function deriveTaskOverviewRows(
  automations: readonly OverviewAutomationLike[],
  runs: readonly ScheduleRunLike[],
): TaskOverviewRow[] {
  const lastByAutomation = new Map<string, ScheduleRunLike>()
  for (const run of runs) {
    if (run.sessionId === undefined || run.sessionId === '') continue
    const current = lastByAutomation.get(run.automationId)
    const stamp = Date.parse(run.deliveredAt ?? run.scheduledFor)
    const currentStamp = current === undefined ? Number.NaN : Date.parse(current.deliveredAt ?? current.scheduledFor)
    if (current === undefined || stamp >= currentStamp) lastByAutomation.set(run.automationId, run)
  }
  return automations.map(item => {
    const last = lastByAutomation.get(item.id)
    return {
      id: item.id,
      name: item.name,
      status: item.status,
      ...(item.nextRunAt === undefined ? {} : { nextRunAt: item.nextRunAt }),
      ...(last === undefined ? {} : { lastSessionId: last.sessionId }),
    }
  })
}

/** 归档中的、以及宿主已经不认识的会话，都不应再出现在定时页。 */
export function keepScheduledSessionLink(
  sessionId: string | undefined,
  archived: ReadonlySet<string>,
  presentIds?: ReadonlySet<string>,
): boolean {
  if (sessionId === undefined || sessionId === '') return false
  if (archived.has(sessionId)) return false
  if (presentIds === undefined) return true
  return presentIds.has(sessionId)
}

export function collectScheduledSessionIds(runs: readonly { readonly sessionId?: string | null }[] | undefined): Set<string> {
  const ids = new Set<string>()
  for (const run of runs ?? []) {
    const id = run.sessionId
    if (typeof id === 'string' && id !== '') ids.add(id)
  }
  return ids
}

/**
 * 任务树要藏的会话：由定时任务创建的会话（见 `hiddenSessionIds`），以及频道会话。
 * 投递到用户已有会话的任务不在此列，那些会话本来就是用户自己的。
 */
export function isHiddenSidebarSessionId(id: string, hiddenIds: ReadonlySet<string> = new Set()): boolean {
  return id.startsWith('im:') || hiddenIds.has(id)
}

export function isNativeTaskSession(item: NativeSessionLike | undefined, hiddenIds: ReadonlySet<string> = new Set()): boolean {
  if (item === undefined || item.blank === true) return false
  if (item.origin === 'im' || item.origin === 'subagent') return false
  const id = item.id ?? ''
  if (id.startsWith('im:')) return false
  return !hiddenIds.has(id)
}

export function groupNativeTaskSessions(
  sessions: { readonly ids?: readonly string[]; readonly byId?: Record<string, NativeSessionLike> },
  workspaces: { readonly items?: readonly NativeWorkspaceLike[]; readonly archivedSessionIds?: readonly string[] } | undefined,
  ungroupedLabel: string,
  hiddenIds: ReadonlySet<string> = new Set(),
): { readonly id: string; readonly label: string; readonly sessions: readonly NativeSessionLike[] }[] {
  const byId = sessions.byId ?? {}
  const archived = new Set(workspaces?.archivedSessionIds ?? [])
  const assigned = new Set<string>()
  const groups: { id: string; label: string; sessions: NativeSessionLike[] }[] = []
  for (const workspace of workspaces?.items ?? []) {
    const items = (workspace.sessionIds ?? [])
      .map(id => byId[id])
      .filter((item): item is NativeSessionLike => item !== undefined && item.id !== undefined && isNativeTaskSession(item, hiddenIds) && !archived.has(item.id))
    for (const item of items) {
      if (item.id !== undefined) assigned.add(item.id)
    }
    if (items.length > 0) {
      groups.push({
        id: workspace.workspaceId ?? workspace.id ?? workspace.path ?? workspace.title ?? 'workspace',
        label: workspace.title || workspace.path || ungroupedLabel,
        sessions: items,
      })
    }
  }
  const ungrouped = (sessions.ids ?? [])
    .map(id => byId[id])
    .filter((item): item is NativeSessionLike => item !== undefined && item.id !== undefined && !assigned.has(item.id) && isNativeTaskSession(item, hiddenIds) && !archived.has(item.id))
  if (ungrouped.length > 0) groups.push({ id: '', label: ungroupedLabel, sessions: ungrouped })
  return groups
}

export function readNativeSidebarTab(raw: string | null): NativeSidebarTab {
  if (raw === 'channels' || raw === 'schedule' || raw === 'tasks') return raw
  return 'tasks'
}

/** 只有当前会话变了才跟随切页签，避免点「定时」时被频道/任务会话打回去闪烁。 */
export function shouldFollowSessionTab(previousCurrent: string | null | undefined, current: string | null | undefined): boolean {
  const prev = previousCurrent ?? ''
  const next = current ?? ''
  return next !== '' && prev !== next
}

export function ownedSidebarTabIds(input: {
  readonly extraTabIds: readonly string[]
  readonly channelsReady: boolean
}): string[] {
  const ids: string[] = ['tasks']
  for (const id of input.extraTabIds) {
    if (id === '' || id === 'tasks' || id === 'schedule' || ids.includes(id)) continue
    ids.push(id)
  }
  if (input.channelsReady && !ids.includes('channels')) ids.push('channels')
  ids.push('schedule')
  return ids
}

export function resolveVisibleSidebarTab(input: {
  readonly tab: string
  readonly channelsReady: boolean
  readonly extraTabIds: readonly string[]
}): string {
  if (input.extraTabIds.includes(input.tab)) return input.tab
  if (input.tab === 'channels' && !input.channelsReady) return 'tasks'
  return input.tab
}

/** 当前会话属于哪个页签：定时任务创建的会话归「定时」，频道会话归「频道」。 */
export function tabForSessionId(sessionId: string | null | undefined, hiddenIds?: ReadonlySet<string>): NativeSidebarTab | undefined {
  if (sessionId === undefined || sessionId === null || sessionId === '') return undefined
  if (hiddenIds?.has(sessionId) === true) return 'schedule'
  if (sessionId.startsWith('im:')) return 'channels'
  return undefined
}

export interface SessionListState {
  readonly ids?: readonly string[]
  readonly byId?: Record<string, NativeSessionLike>
  readonly current?: string | null
}

const taskFilterCache = new WeakMap<object, { key: string; result: object }>()
const workspaceFilterCache = new WeakMap<object, { key: string; result: object }>()

function hiddenCacheKey(hiddenIds: ReadonlySet<string>): string {
  if (hiddenIds.size === 0) return ''
  return [...hiddenIds].sort().join('\0')
}

export function filterTaskSessionState<T extends SessionListState>(state: T | undefined, hiddenIds: ReadonlySet<string> = new Set()): T {
  const src = (state ?? { ids: [], byId: {}, current: null }) as T
  const key = hiddenCacheKey(hiddenIds)
  if (typeof src === 'object' && src !== null) {
    const hit = taskFilterCache.get(src)
    if (hit !== undefined && hit.key === key) return hit.result as T
  }
  const ids = (src.ids ?? []).filter(id => !isHiddenSidebarSessionId(String(id), hiddenIds))
  const unchanged = ids.length === (src.ids ?? []).length
  const result = unchanged ? src : { ...src, ids, byId: Object.fromEntries(ids.map(id => [id, src.byId?.[id]]).filter(entry => entry[1] !== undefined)) }
  if (typeof src === 'object' && src !== null) taskFilterCache.set(src, { key, result })
  return result
}

export interface WorkspaceListState {
  readonly items?: readonly NativeWorkspaceLike[]
  readonly archivedSessionIds?: readonly string[]
}

export interface EnsureOpenScheduledSessionInput {
  readonly id: string
  readonly listed?: (sessionId: string) => boolean
  readonly refresh?: () => Promise<void>
  readonly open: (sessionId: string) => void
}

/** 先刷新客户端会话簿再打开；避免侧栏能看见、点下去却 unknown session。 */
export async function ensureOpenScheduledSession(input: EnsureOpenScheduledSessionInput): Promise<boolean> {
  const id = input.id.trim()
  if (id === '') return false
  if (input.listed?.(id) !== true && input.refresh !== undefined) {
    await input.refresh().catch(() => undefined)
  }
  try {
    input.open(id)
    return true
  } catch {
    return false
  }
}

export function filterWorkspaceListState<T extends WorkspaceListState>(state: T | undefined, hiddenIds: ReadonlySet<string> = new Set()): T {
  const src = (state ?? { items: [], archivedSessionIds: [] }) as T
  const key = hiddenCacheKey(hiddenIds)
  if (typeof src === 'object' && src !== null) {
    const hit = workspaceFilterCache.get(src)
    if (hit !== undefined && hit.key === key) return hit.result as T
  }
  let changed = false
  const items = (src.items ?? []).map((workspace) => {
    const sessionIds = (workspace.sessionIds ?? []).filter(sid => !isHiddenSidebarSessionId(String(sid), hiddenIds))
    if (sessionIds.length !== (workspace.sessionIds ?? []).length) {
      changed = true
      return { ...workspace, sessionIds }
    }
    return workspace
  })
  const result = changed ? { ...src, items } : src
  if (typeof src === 'object' && src !== null) workspaceFilterCache.set(src, { key, result })
  return result
}

export type WrapperFlags = {
  __dshAutomationWrapped?: unknown
  __dshAutomationOriginal?: unknown
  __imConnectWrapped?: unknown
  __imConnectOriginal?: unknown
}

export function wrapperFlags(component: unknown): WrapperFlags {
  if (component === undefined || component === null || (typeof component !== 'function' && typeof component !== 'object')) return {}
  return component as WrapperFlags
}

export function isOwnAutomationWrapper(component: unknown): boolean {
  return wrapperFlags(component).__dshAutomationWrapped === true
}

export function isMarkedWorkspaceWrapper(component: unknown): boolean {
  const flags = wrapperFlags(component)
  return flags.__dshAutomationWrapped === true
    || flags.__dshAutomationOriginal !== undefined
    || flags.__imConnectWrapped === true
    || flags.__imConnectOriginal !== undefined
}

export function resolveOfficialTreeComponent(component: unknown): unknown {
  const seen = new Set<unknown>()
  let current = component
  while (current !== undefined && current !== null && !seen.has(current)) {
    seen.add(current)
    const flags = wrapperFlags(current)
    const next = flags.__dshAutomationOriginal ?? flags.__imConnectOriginal
    if (next !== undefined && next !== current) {
      current = next
      continue
    }
    if (flags.__dshAutomationWrapped === true || flags.__imConnectWrapped === true) return undefined
    return current
  }
  return undefined
}

export function isAutomationWorkspaceWrapper(item: unknown): boolean {
  const record = item as { options?: { id?: unknown }; component?: { displayName?: unknown; name?: unknown } }
  const id = String(record?.options?.id ?? '')
  const name = String(record?.component?.displayName ?? record?.component?.name ?? '')
  return id === 'dsh-automation-native-switcher'
    || id === 'dsh-automation-wrap-bump'
    || name === 'AutomationNativeWorkspaceShell'
    || name === 'AutomationWrapBump'
    || isOwnAutomationWrapper(record?.component)
}

export function pickWrappableWorkspacesEntry(entries: readonly unknown[]): unknown {
  for (const item of entries) {
    const record = item as { component?: unknown }
    if (record?.component === undefined) continue
    if (isAutomationWorkspaceWrapper(item)) continue
    return item
  }
  return undefined
}

export type WorkspaceGroupMode = 'workspace' | 'list'
export type WorkspaceListSort = 'manual' | 'time'

export interface SearchableRailGroup {
  readonly name: string
  readonly sessions: readonly { readonly title?: string; readonly label?: string; readonly updatedAt?: string }[]
}

export function applyWorkspaceBrowserQuery<T extends SearchableRailGroup>(
  groups: readonly T[],
  query: string,
  sort: WorkspaceListSort,
  groupMode: WorkspaceGroupMode = 'workspace',
): T[] {
  const needle = query.trim().toLocaleLowerCase()
  const filtered = groups.map((group) => {
    if (needle === '') return group
    if (group.name.toLocaleLowerCase().includes(needle)) return group
    const sessions = group.sessions.filter((session) => `${session.title ?? ''} ${session.label ?? ''}`.toLocaleLowerCase().includes(needle))
    return { ...group, sessions }
  }).filter((group) => needle === '' || group.sessions.length > 0 || group.name.toLocaleLowerCase().includes(needle))
  if (groupMode === 'list') {
    const sessions = filtered.flatMap((group) => [...group.sessions])
    if (sort === 'time') sessions.sort((left, right) => sessionTime(right) - sessionTime(left))
    const emptyGroups = filtered.filter((group) => group.sessions.length === 0)
    const sessionGroup = filtered.find((group) => group.sessions.length > 0)
    return sessionGroup === undefined
      ? emptyGroups
      : [{ ...sessionGroup, name: '', sessions }, ...emptyGroups]
  }
  if (sort === 'manual') return filtered
  return [...filtered].sort((left, right) => latestSessionTime(right) - latestSessionTime(left))
}

function sessionTime(session: { readonly updatedAt?: string }): number {
  const ts = Date.parse(session.updatedAt ?? '')
  return Number.isFinite(ts) ? ts : 0
}

function latestSessionTime(group: SearchableRailGroup): number {
  let latest = 0
  for (const session of group.sessions) {
    const ts = sessionTime(session)
    if (ts > latest) latest = ts
  }
  return latest
}

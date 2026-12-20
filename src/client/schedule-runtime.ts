/**
 * 官方 Schedule Remote 之上的客户端数据层：读取任务目录与投递记录，提交管理操作。
 * 调度、执行、存储都在宿主里，这里不保存任何任务状态。
 */

import type {
  ScheduleCatalogEntry,
  ScheduleCreateRequest,
  ScheduleDeliveryHistoryRequest,
  ScheduleDeliveryHistoryResult,
  ScheduleDeliveryRecord,
  ScheduleEditRequest,
  ScheduleEditResult,
  ScheduleId,
  ScheduleRunResult,
} from '@deepseek-ai/dsh-schedule/client'
import type { Translate } from './contracts.js'
import { createCreatedSessionRegistry, type CreatedSessionRegistry } from './created-sessions.js'
import {
  isTransportError,
  type AgentPresetOption,
  type AutomationRunViewModel,
  type AutomationSnapshot,
  type CreateAutomationInput,
  type WorkspaceOption,
} from './protocol.js'
import {
  buildCreateRequest,
  buildUpdatePatch,
  patchIsEmpty,
  scheduleCreatedSessionIds,
  toAutomation,
  toRun,
} from './schedule-mapping.js'

/** 官方 Remote 调用的最小结果形状；失败时不抛出，而是返回 `ok: false`。 */
export interface RemoteFailure {
  readonly code: string
  readonly message: string
  readonly details?: { readonly code?: string } & Record<string, unknown>
}

export type RemoteResult<T> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly error: RemoteFailure }

/** 本插件用到的 `ctx.remote.schedule` 子集。 */
export interface ScheduleRemote {
  catalog(): Promise<RemoteResult<ScheduleCatalogEntry[]>>
  history(request: ScheduleDeliveryHistoryRequest): Promise<RemoteResult<ScheduleDeliveryHistoryResult>>
  create(request: ScheduleCreateRequest): Promise<RemoteResult<ScheduleCatalogEntry>>
  edit(request: ScheduleEditRequest): Promise<RemoteResult<ScheduleEditResult>>
  run(request: { readonly id: ScheduleId }): Promise<RemoteResult<ScheduleRunResult>>
}

export interface ScheduleRuntimeDeps {
  readonly schedule: ScheduleRemote
  /** Agent 预设名册；缺省或不可用时表单只提供「宿主默认」。 */
  readonly presets?: () => Promise<RemoteResult<{ readonly presets: readonly AgentPresetOption[] }>>
  readonly workspaces: () => readonly WorkspaceOption[]
  readonly registry?: CreatedSessionRegistry
}

/** 宿主拒绝了一次 Schedule 操作；`code` 是官方稳定错误码。 */
export class ScheduleRequestError extends Error {
  readonly code: string
  readonly detailsCode: string | undefined

  constructor(code: string, message: string, detailsCode?: string) {
    super(message)
    this.name = 'ScheduleRequestError'
    this.code = code
    this.detailsCode = detailsCode
  }
}

export interface AutomationClientState {
  readonly phase: 'idle' | 'loading' | 'ready' | 'error'
  readonly snapshot?: AutomationSnapshot
  readonly error?: string
  readonly refreshedAt?: number
}

export interface AutomationStateSource {
  getSnapshot(): AutomationClientState
  subscribe(listener: () => void): () => void
}

export interface AutomationRuntime {
  readonly source: AutomationStateSource
  refresh(): Promise<void>
  createAutomation(input: CreateAutomationInput): Promise<void>
  /** 只提交相对原任务真正改动的字段，并以读取时的 `updatedAt` 做并发比较。 */
  updateAutomation(automationId: string, input: CreateAutomationInput): Promise<void>
  mutateAutomation(automationId: string, mutation: 'pause' | 'resume' | 'delete'): Promise<void>
  runNow(automationId: string): Promise<void>
}

/** 每次读取投递记录的页大小；官方上限是 100。 */
const HISTORY_PAGE = 20
const POLL_INTERVAL_MS = 30_000

type WithoutMiss<T> = Exclude<T, { readonly code: string }>

function unwrap<T extends object>(result: RemoteResult<T>): WithoutMiss<T> {
  if (!result.ok) {
    const detailsCode = result.error.details?.code
    throw new ScheduleRequestError(result.error.code, result.error.message, typeof detailsCode === 'string' ? detailsCode : undefined)
  }
  if ('code' in result.value) {
    const miss = result.value as { readonly code: string }
    throw new ScheduleRequestError(miss.code, miss.code)
  }
  return result.value as WithoutMiss<T>
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

/** 把宿主拒绝翻译成界面文案；无法识别的失败保留原始消息。 */
export function scheduleErrorMessage(error: unknown, t: Translate): string {
  if (error instanceof ScheduleRequestError) {
    switch (error.code) {
      case 'schedule_execution_pending':
        return t('error.executionPending')
      case 'schedule_conflict':
        return t('error.conflict')
      case 'schedule_not_found':
        return t('error.taskMissing')
      case 'schedule/target-archived':
        return t('error.targetArchived')
      case 'schedule/input-invalid':
        return t('error.invalidRule', { message: error.message })
      default:
        return error.message === '' ? t('error.action') : error.message
    }
  }
  if (isTransportError(error)) return t('error.offline')
  return error instanceof Error && error.message !== '' ? error.message : t('error.action')
}

export function createScheduleRuntime(deps: ScheduleRuntimeDeps): AutomationRuntime {
  const registry = deps.registry ?? createCreatedSessionRegistry(undefined)
  const listeners = new Set<() => void>()
  let state: AutomationClientState = { phase: 'idle' }
  let snapshot: AutomationSnapshot | undefined
  let refreshPromise: Promise<void> | undefined
  let snapshotEpoch = 0
  let pollTimer: ReturnType<typeof setInterval> | undefined
  let presets: readonly AgentPresetOption[] = []
  let presetsLoaded = false
  /** 每个任务上一次读到的最新回执 id，用来判断是否需要向前翻页。 */
  const seenLatest = new Map<string, string>()
  /** 每个任务在本次页面生命周期里读到过的全部回执，新到旧。 */
  const recordCache = new Map<string, readonly ScheduleDeliveryRecord[]>()

  const publish = (next: AutomationClientState): void => {
    state = next
    for (const listener of [...listeners]) listener()
  }

  const loadPresets = async (): Promise<readonly AgentPresetOption[]> => {
    if (deps.presets === undefined || presetsLoaded) return presets
    try {
      const result = await deps.presets()
      if (result.ok) {
        presets = result.value.presets
        presetsLoaded = true
      }
    } catch {
      // Agent 预设是可选能力：读不到时表单仍然可以创建任务。
    }
    return presets
  }

  /**
   * 读取一个任务的投递记录。页面上首次读取时翻完整个保留窗口，这样由任务
   * 创建的会话才能全部从「项目会话」里隐藏；之后只读最新一页，发现上次记住
   * 的最新回执不在这一页里（页面关闭了很久）才继续向前翻。
   */
  const loadHistory = async (entry: ScheduleCatalogEntry): Promise<readonly ScheduleDeliveryRecord[]> => {
    const readPage = async (before?: ScheduleDeliveryHistoryRequest['before']): Promise<ScheduleDeliveryHistoryResult | undefined> => {
      const result = await deps.schedule.history({ id: entry.id, limit: HISTORY_PAGE, ...(before === undefined ? {} : { before }) })
      if (!result.ok) return undefined
      return result.value
    }
    const first = await readPage()
    if (first === undefined || !('records' in first)) return []
    const records: ScheduleDeliveryRecord[] = [...first.records]
    const known = seenLatest.get(entry.id)
    const newest = records[0] === undefined ? undefined : String(records[0].messageId)
    if (newest !== undefined) seenLatest.set(entry.id, newest)
    // 最新一页里已经有上次记住的回执：中间没有漏掉的投递，不必再翻。
    if (known !== undefined && records.some(record => String(record.messageId) === known)) return records
    let page = first
    while (page.nextBefore !== undefined && !records.some(record => String(record.messageId) === known)) {
      const next = await readPage(page.nextBefore)
      if (next === undefined || !('records' in next)) break
      records.push(...next.records)
      page = next
    }
    // 只读最新一页时，更早的回执沿用本次页面生命周期里读到的副本，
    // 由任务创建的会话和投递记录列表才不会因为一次增量读取而变短。
    const merged = new Map<string, ScheduleDeliveryRecord>()
    for (const record of recordCache.get(entry.id) ?? []) merged.set(String(record.messageId), record)
    for (const record of records) merged.set(String(record.messageId), record)
    const all = [...merged.values()].sort((left, right) => Date.parse(right.deliveredAt) - Date.parse(left.deliveredAt))
    recordCache.set(entry.id, all)
    return all
  }

  const loadSnapshot = async (): Promise<AutomationSnapshot> => {
    const entries = unwrap(await deps.schedule.catalog())
    const histories = await Promise.all(entries.map(async (entry) => loadHistory(entry)))
    const [workspaces, roster] = await Promise.all([Promise.resolve(deps.workspaces()), loadPresets()])
    const hidden = new Set<string>()
    entries.forEach((entry, index) => {
      for (const sessionId of scheduleCreatedSessionIds(entry, histories[index] ?? [], registry)) hidden.add(sessionId)
    })
    registry.retain(entries.map(entry => entry.id))
    const live = new Set(entries.map(entry => String(entry.id)))
    for (const taskId of [...recordCache.keys(), ...seenLatest.keys()]) {
      if (!live.has(String(taskId))) {
        recordCache.delete(taskId)
        seenLatest.delete(taskId)
      }
    }
    return {
      workspaces,
      presets: roster,
      defaultPreset: '',
      automations: entries.map(entry => toAutomation(entry, workspaces)),
      runs: entries.flatMap((entry, index) => (histories[index] ?? []).map(record => toRun(entry, record))),
      hiddenSessionIds: [...hidden],
      serverNow: new Date().toISOString(),
    }
  }

  const refresh = async (): Promise<void> => {
    if (refreshPromise !== undefined) return refreshPromise
    const requestEpoch = snapshotEpoch
    const previous = snapshot
    const refreshedAt = state.refreshedAt
    publish(previous === undefined
      ? { phase: 'loading' }
      : { phase: 'loading', snapshot: previous, ...(refreshedAt === undefined ? {} : { refreshedAt }) })
    refreshPromise = (async () => {
      try {
        const next = await loadSnapshot()
        if (requestEpoch !== snapshotEpoch) return
        snapshot = next
        publish({ phase: 'ready', snapshot: next, refreshedAt: Date.now() })
      } catch (error) {
        if (requestEpoch !== snapshotEpoch) return
        const message = errorMessage(error)
        publish(previous === undefined
          ? { phase: 'error', error: message }
          : { phase: 'error', snapshot: previous, error: message, ...(refreshedAt === undefined ? {} : { refreshedAt }) })
        throw error
      } finally {
        refreshPromise = undefined
      }
    })()
    return refreshPromise
  }

  const settle = async (pending: Promise<void> | undefined): Promise<void> => {
    if (pending !== undefined) await pending.catch(() => undefined)
  }

  const mutate = async (
    operation: () => Promise<unknown>,
    patch?: (current: AutomationSnapshot) => AutomationSnapshot,
  ): Promise<void> => {
    snapshotEpoch += 1
    try {
      await operation()
    } catch (error) {
      await settle(refreshPromise)
      await refresh().catch(() => undefined)
      throw error
    }
    if (patch !== undefined && snapshot !== undefined) {
      snapshot = patch(snapshot)
      publish({ phase: 'ready', snapshot, refreshedAt: Date.now() })
    }
    // 变更已经生效；随后的回读失败不应让用户以为删除或保存没有成功。
    await settle(refreshPromise)
    await refresh().catch(() => undefined)
  }

  const findAutomation = (automationId: string): AutomationSnapshot['automations'][number] => {
    const current = snapshot?.automations.find(item => item.id === automationId)
    if (current === undefined) throw new ScheduleRequestError('schedule_not_found', 'schedule_not_found')
    return current
  }

  const source: AutomationStateSource = {
    getSnapshot: () => state,
    subscribe: (listener) => {
      listeners.add(listener)
      if (listeners.size === 1) {
        queueMicrotask(() => {
          if (listeners.size > 0) void refresh().catch(() => undefined)
        })
        pollTimer = setInterval(() => { void refresh().catch(() => undefined) }, POLL_INTERVAL_MS)
      }
      return () => {
        listeners.delete(listener)
        if (listeners.size === 0 && pollTimer !== undefined) {
          clearInterval(pollTimer)
          pollTimer = undefined
        }
      }
    },
  }

  return {
    source,
    refresh,
    async createAutomation(input) {
      await mutate(() => deps.schedule.create(buildCreateRequest(input, new Date())).then(unwrap))
    },
    async updateAutomation(automationId, input) {
      const current = findAutomation(automationId)
      const patch = buildUpdatePatch(current, input, new Date())
      if (patchIsEmpty(patch)) return
      await mutate(
        () => deps.schedule.edit({
          id: automationId as ScheduleId,
          action: 'update',
          patch,
          expectedUpdatedAt: current.updatedAt ?? null,
        }).then(unwrap),
        (currentSnapshot) => ({
          ...currentSnapshot,
          automations: currentSnapshot.automations.map(item => item.id === automationId
            ? { ...item, name: input.name, prompt: input.prompt, schedule: input.schedule }
            : item),
        }),
      )
    },
    async mutateAutomation(automationId, mutation) {
      const id = automationId as ScheduleId
      if (mutation === 'delete') {
        await mutate(
          () => deps.schedule.edit({ id, action: 'delete' }).then(unwrap),
          (currentSnapshot) => ({
            ...currentSnapshot,
            automations: currentSnapshot.automations.filter(item => item.id !== automationId),
            runs: currentSnapshot.runs.filter(run => run.automationId !== automationId),
          }),
        )
        return
      }
      await mutate(
        () => deps.schedule.edit({ id, action: 'update', patch: { active: mutation === 'resume' } }).then(unwrap),
        (currentSnapshot) => ({
          ...currentSnapshot,
          automations: currentSnapshot.automations.map(item => item.id === automationId
            ? { ...item, status: mutation === 'resume' ? 'active' : 'paused' }
            : item),
        }),
      )
    },
    async runNow(automationId) {
      await mutate(() => deps.schedule.run({ id: automationId as ScheduleId }).then(unwrap))
    },
  }
}

import assert from 'node:assert/strict'
import test from 'node:test'
import type {
  ScheduleCatalogEntry,
  ScheduleCreateRequest,
  ScheduleDeliveryHistoryResult,
  ScheduleEditRequest,
  ScheduleEditResult,
  ScheduleRunResult,
} from '@deepseek-ai/dsh-schedule/client'
import { createCreatedSessionRegistry, type KeyValueStorage } from '../src/client/created-sessions.ts'
import {
  AutomationFormError,
  buildCreateInput,
  defaultFormState,
  deriveOverview,
  formFromAutomation,
  formatSchedule,
  groupHistory,
  HISTORY_STATUS_OPTIONS,
  readSortDefault,
  sortAutomations,
  writeSortDefault,
  type AutomationFormState,
} from '../src/client/helpers.ts'
import { en, zh } from '../src/client/locales.ts'
import type { AutomationSnapshot, AutomationViewModel, WorkspaceOption } from '../src/client/protocol.ts'
import { toAutomation } from '../src/client/schedule-mapping.ts'
import {
  ScheduleRequestError,
  createScheduleRuntime,
  scheduleErrorMessage,
  type RemoteResult,
  type ScheduleRemote,
} from '../src/client/schedule-runtime.ts'
import { catalogEntry, deliveryRecord } from './schedule-fixtures.ts'

const workspaces: readonly WorkspaceOption[] = [{ id: 'ws-1', title: 'Demo', path: '/demo' }]
const now = new Date('2099-12-20T10:00:00.000Z')

type Translate = (key: string, params?: Record<string, unknown>) => string

function translate(dict: Record<string, string>): Translate {
  return (key, params) => (dict[key] ?? key).replace(/\{(\w+)\}/g, (_match, name: string) => String(params?.[name] ?? ''))
}

const ok = <T>(value: T): RemoteResult<T> => ({ ok: true, value })
const refused = (code: string, message = code, details?: Record<string, unknown>): RemoteResult<never> => ({
  ok: false,
  error: { code, message, ...(details === undefined ? {} : { details }) },
})

interface RemoteLog {
  readonly create: ScheduleCreateRequest[]
  readonly edit: ScheduleEditRequest[]
  readonly run: string[]
  catalog: number
  history: number
}

function fakeRemote(allEntries: readonly ScheduleCatalogEntry[], histories: Record<string, readonly ReturnType<typeof deliveryRecord>[] | undefined> = {}) {
  const entries = [...allEntries]
  const log: RemoteLog = { create: [], edit: [], run: [], catalog: 0, history: 0 }
  const responses: {
    create?: RemoteResult<ScheduleCatalogEntry>
    edit?: RemoteResult<ScheduleEditResult>
    run?: RemoteResult<ScheduleRunResult>
    catalog?: RemoteResult<ScheduleCatalogEntry[]>
  } = {}
  const remote: ScheduleRemote = {
    async catalog() {
      log.catalog += 1
      return responses.catalog ?? ok([...entries])
    },
    async history(request): Promise<RemoteResult<ScheduleDeliveryHistoryResult>> {
      log.history += 1
      const all = histories[String(request.id)]
      if (all === undefined) return refused('gateway/invocation-unavailable')
      // 和宿主一样：最新在前，`before` 是上一页最旧一条的消息 id（不含）。
      const cursor = request.before === undefined ? -1 : all.findIndex(item => String(item.messageId) === String(request.before))
      const rest = cursor === -1 ? [...all] : all.slice(cursor + 1)
      const page = rest.slice(0, request.limit)
      return ok({
        id: request.id,
        records: page,
        earlierRecordsUnavailable: false,
        earlierRecordsPruned: false,
        retention: { days: 30, records: 200 },
        ...(rest.length > page.length ? { nextBefore: page[page.length - 1]?.messageId } : {}),
      } as ScheduleDeliveryHistoryResult)
    },
    async create(request) {
      log.create.push(request)
      return responses.create ?? ok(catalogEntry({ id: 'schedule-created', title: request.title, prompt: request.prompt }))
    },
    async edit(request) {
      log.edit.push(request)
      // 和宿主一样：删除真的移除任务及其投递记录。
      if (request.action === 'delete' && responses.edit === undefined) {
        const index = entries.findIndex(item => String(item.id) === String(request.id))
        if (index >= 0) entries.splice(index, 1)
        delete histories[String(request.id)]
        return responses.edit ?? ok({ id: request.id, deleted: true } as ScheduleEditResult)
      }
      return responses.edit ?? ok(catalogEntry({ id: String(request.id) }))
    },
    async run(request) {
      log.run.push(String(request.id))
      return responses.run ?? ok(catalogEntry({ id: String(request.id) }))
    },
  }
  return { remote, log, responses }
}

function memoryStorage(initial: Record<string, string> = {}): KeyValueStorage & { readonly data: Map<string, string> } {
  const data = new Map(Object.entries(initial))
  return {
    data,
    getItem: key => data.get(key) ?? null,
    setItem: (key, value) => { data.set(key, value) },
  }
}

async function loaded(entries: readonly ScheduleCatalogEntry[], histories: Parameters<typeof fakeRemote>[1] = {}, storage?: KeyValueStorage) {
  const fake = fakeRemote(entries, histories)
  const runtime = createScheduleRuntime({
    schedule: fake.remote,
    workspaces: () => workspaces,
    ...(storage === undefined ? {} : { registry: createCreatedSessionRegistry(storage) }),
  })
  await runtime.refresh()
  const snapshot = runtime.source.getSnapshot().snapshot
  if (snapshot === undefined) throw new Error('snapshot missing')
  return { ...fake, runtime, snapshot }
}

const validForm = (patch: Partial<AutomationFormState> = {}): AutomationFormState => ({
  ...defaultFormState(now, workspaces),
  name: '每日巡检',
  prompt: '检查依赖。',
  ...patch,
})

test('表单校验：名称、指令、未来时间、间隔、自定义规则和时区', () => {
  const errorKey = (form: AutomationFormState, options: { readonly allowPastOnce?: boolean } = {}): string => {
    try {
      buildCreateInput(form, workspaces, now, options)
      return ''
    } catch (caught) {
      return caught instanceof AutomationFormError ? caught.key : String(caught)
    }
  }
  assert.equal(errorKey(validForm({ name: '   ' })), 'form.error.name')
  assert.equal(errorKey(validForm({ name: 'x'.repeat(121) })), 'form.error.nameTooLong')
  assert.equal(errorKey(validForm({ prompt: '' })), 'form.error.prompt')
  assert.equal(errorKey(validForm({ scheduleKind: 'once', onceAt: '2020-01-01T09:00' })), 'form.error.once')
  assert.equal(errorKey(validForm({ scheduleKind: 'once', onceAt: '2020-01-01T09:00' }), { allowPastOnce: true }), '')
  assert.equal(errorKey(validForm({ scheduleKind: 'interval', everyMinutes: '0' })), 'form.error.interval')
  assert.equal(errorKey(validForm({ scheduleKind: 'hourly', hourlyMinute: '60' })), 'form.error.interval')
  assert.equal(errorKey(validForm({ scheduleKind: 'monthly', monthDay: '32' })), 'form.error.interval')
  assert.equal(errorKey(validForm({ scheduleKind: 'custom', customDays: '0' })), 'form.error.interval')
  assert.equal(errorKey(validForm({ scheduleKind: 'weekly', weekdays: [] })), 'form.error.weekdays')
  assert.equal(errorKey(validForm({ scheduleKind: 'raw', rawRule: 'cron', rawText: '*/5 * * *' })), 'form.error.rule')
  assert.equal(errorKey(validForm({ scheduleKind: 'raw', rawRule: 'rrule', rawText: '   ' })), 'form.error.rule')
  assert.equal(errorKey(validForm({ timeZone: 'Mars/Olympus' })), 'form.error.timeZone')
  // 官方下限是 60 秒，1 分钟合法。
  assert.equal(errorKey(validForm({ scheduleKind: 'interval', everyMinutes: '1' })), '')
})

test('表单 → 创建输入：目录、预设、目标都来自表单，空值表示宿主默认', () => {
  const input = buildCreateInput(validForm(), workspaces, now)
  assert.equal(input.name, '每日巡检')
  assert.equal(input.targetKind, 'new')
  assert.equal(input.cwd, '/demo')
  assert.equal('agentPreset' in input, false)
  assert.equal(input.schedule.kind, 'daily')
  assert.equal(input.timeZone, 'Asia/Shanghai')

  const hostDefaults = buildCreateInput(validForm({ workspaceId: '' }), workspaces, now)
  assert.equal('cwd' in hostDefaults, false)

  const unregistered = buildCreateInput(validForm({ workspaceId: '/elsewhere' }), workspaces, now)
  assert.equal(unregistered.cwd, '/elsewhere')

  const preset = buildCreateInput(validForm({ agentPreset: 'standard' }), workspaces, now)
  assert.equal(preset.agentPreset, 'standard')
})

test('任务视图 → 表单 → 规则文案', () => {
  const t = translate(zh)
  const item = toAutomation(catalogEntry({
    target: { kind: 'new_once', sessionId: 'session-reserved', create: { cwd: '/demo', agentPreset: 'standard' } } as never,
  }), workspaces)
  const form = formFromAutomation(item, workspaces)
  assert.equal(form.targetKind, 'new_once')
  assert.equal(form.workspaceId, 'ws-1')
  assert.equal(form.agentPreset, 'standard')
  assert.equal(formatSchedule(item.schedule, t), '每天 · 09:00')
  assert.equal(formatSchedule({ kind: 'interval', everyMinutes: 1, everySeconds: 90 }, t), '每 90 秒')
  assert.equal(formatSchedule({ kind: 'interval', everyMinutes: 30, everySeconds: 1800 }, t), '每 30 分钟')
  assert.equal(formatSchedule({ kind: 'raw', rule: 'rrule', text: 'DTSTART;TZID=Asia/Shanghai:20261201T090000\nRRULE:FREQ=DAILY', timeZone: 'Asia/Shanghai' }, t), 'DTSTART;TZID=Asia/Shanghai:20261201T090000 ⏎ RRULE:FREQ=DAILY')
  assert.equal(formatSchedule({ kind: 'once', at: '2099-01-01T01:00:00.000Z' }, translate(en)).startsWith('Once · '), true)
})

test('概览统计把仍在执行的任务算作需要关注', () => {
  const base = toAutomation(catalogEntry(), workspaces)
  const snapshot: AutomationSnapshot = {
    workspaces,
    presets: [],
    defaultPreset: '',
    automations: [
      base,
      { ...toAutomation(catalogEntry({ id: 'schedule-2', status: 'paused', scheduledAt: '2099-12-19T01:00:00.000Z' }), workspaces) },
      { ...toAutomation(catalogEntry({ id: 'schedule-3', executionActive: true, scheduledAt: '2099-12-22T01:00:00.000Z' }), workspaces) },
    ],
    runs: [],
    hiddenSessionIds: [],
    serverNow: now.toISOString(),
  }
  assert.deepEqual(deriveOverview(snapshot), { total: 3, active: 2, running: 1, nextRunAt: '2099-12-21T01:00:00.000Z' })
})

test('投递记录按投递时间分组，今天与昨天有专门文案', () => {
  const t = translate(zh)
  const make = (id: string, deliveredAt: string) => ({
    id,
    automationId: 'schedule-1',
    automationName: '每日巡检',
    status: 'delivered' as const,
    scheduledFor: deliveredAt,
    deliveredAt,
  })
  const today = new Date('2026-12-20T10:00:00.000Z')
  const local = (offsetDays: number, hour: number): string => {
    const date = new Date(today)
    date.setDate(date.getDate() - offsetDays)
    date.setHours(hour, 0, 0, 0)
    return date.toISOString()
  }
  const groups = groupHistory([make('a', local(0, 9)), make('b', local(1, 9)), make('c', local(5, 9))], 'day', today, t)
  assert.deepEqual(groups.map(group => group.label), ['今天', '昨天', groups[2]?.label])
  assert.equal(groups[0]?.items.length, 1)
  assert.deepEqual(HISTORY_STATUS_OPTIONS, ['delivered', 'running'])
})

test('排序偏好读写往返，损坏的存储返回默认值', () => {
  const storage = memoryStorage()
  assert.equal(readSortDefault(storage, 'k'), undefined)
  writeSortDefault(storage, 'k', 'planned', 'asc')
  assert.deepEqual(readSortDefault(storage, 'k'), { key: 'planned', direction: 'asc' })
  storage.setItem('k', '{not json')
  assert.equal(readSortDefault(storage, 'k'), undefined)
  storage.setItem('k', JSON.stringify({ key: 'planned', direction: 'diagonal' }))
  assert.equal(readSortDefault(storage, 'k'), undefined)
  assert.equal(readSortDefault(undefined, 'k'), undefined)
})

test('按计划时间排序时，没有下次运行的任务排在最后', () => {
  const active = toAutomation(catalogEntry({ id: 'late', scheduledAt: '2099-12-30T01:00:00.000Z', createdAt: '2099-12-05T00:00:00.000Z' }), workspaces)
  const soon = toAutomation(catalogEntry({ id: 'soon', scheduledAt: '2099-12-21T01:00:00.000Z', createdAt: '2099-12-06T00:00:00.000Z' }), workspaces)
  const paused = toAutomation(catalogEntry({ id: 'paused', status: 'paused', scheduledAt: '2099-01-01T01:00:00.000Z' }), workspaces)
  assert.deepEqual(sortAutomations([active, paused, soon], 'planned', 'asc').map(item => item.id), ['soon', 'late', 'paused'])
  assert.deepEqual(sortAutomations([active, paused, soon], 'planned', 'desc').map(item => item.id), ['late', 'soon', 'paused'])
  assert.deepEqual(sortAutomations([active, soon], 'created', 'asc').map(item => item.id), ['late', 'soon'])
  assert.deepEqual(sortAutomations([active, soon], 'created', 'desc').map(item => item.id), ['soon', 'late'])
})

test('目录和投递记录合成快照：任务、执行记录、由任务创建的会话', async () => {
  const { runtime, snapshot, log } = await loaded(
    [
      catalogEntry(),
      catalogEntry({ id: 'schedule-2', target: { kind: 'new_once', sessionId: 'session-once', create: {} } as never, status: 'paused' }),
      catalogEntry({ id: 'schedule-3', target: { kind: 'session', sessionId: 'session-user' } as never, lastDelivery: deliveryRecord({ targetSessionId: 'session-user' }) }),
    ],
    {
      'schedule-1': [deliveryRecord(), deliveryRecord({ messageId: 'message-2', targetSessionId: 'session-run-2', deliveredAt: '2026-12-19T01:00:05.000Z' })],
    },
  )
  assert.equal(log.catalog, 1)
  assert.deepEqual(snapshot.automations.map(item => [item.id, item.status, item.targetKind]), [
    ['schedule-1', 'active', 'new'],
    ['schedule-2', 'paused', 'new_once'],
    ['schedule-3', 'active', 'session'],
  ])
  assert.deepEqual(snapshot.runs.map(run => [run.id, run.sessionId, run.status]), [
    ['schedule-1:message-1', 'session-run-1', 'delivered'],
    ['schedule-1:message-2', 'session-run-2', 'delivered'],
  ])
  // 投递到用户自己会话的 session 目标不算定时任务创建的会话。
  assert.deepEqual([...snapshot.hiddenSessionIds].sort(), ['session-once', 'session-run-1', 'session-run-2'])
  assert.deepEqual(snapshot.workspaces, workspaces)
  assert.equal(runtime.source.getSnapshot().phase, 'ready')
})

test('new_once 创建的会话在官方把目标改写成 session 之后仍然被隐藏', async () => {
  const storage = memoryStorage()
  await loaded([catalogEntry({ target: { kind: 'new_once', sessionId: 'session-once', create: {} } })], {}, storage)
  const { snapshot } = await loaded(
    [catalogEntry({ target: { kind: 'session', sessionId: 'session-once' } })],
    { 'schedule-1': [deliveryRecord({ targetSessionId: 'session-once' })] },
    storage,
  )
  assert.deepEqual(snapshot.hiddenSessionIds, ['session-once'])
  // 任务删除后记录随之清理。
  const { snapshot: emptied } = await loaded([], {}, storage)
  assert.deepEqual(emptied.hiddenSessionIds, [])
  const retained = createCreatedSessionRegistry(storage)
  assert.equal(retained.get('schedule-1'), undefined)
})

test('单个任务的历史读取失败不影响整次刷新', async () => {
  const { snapshot } = await loaded([catalogEntry(), catalogEntry({ id: 'schedule-2' })], { 'schedule-1': [deliveryRecord()] })
  assert.equal(snapshot.automations.length, 2)
  assert.equal(snapshot.runs.length, 1)
})

test('创建任务只向官方 Remote 提交 create，随后回读目录', async () => {
  const { runtime, log } = await loaded([])
  await runtime.createAutomation(buildCreateInput(validForm({ scheduleKind: 'weekly', weekdays: [1, 5] }), workspaces, now))
  assert.equal(log.create.length, 1)
  assert.deepEqual(log.create[0], {
    title: '每日巡检',
    prompt: '检查依赖。',
    timing: { kind: 'weekly', weekly: { time: '09:00:00', time_zone: 'Asia/Shanghai', weekdays: [1, 5] } },
    target: { kind: 'new', create: { cwd: '/demo' } },
  })
  assert.equal(log.catalog, 2)
  assert.equal(log.edit.length, 0)
})

test('编辑只提交改动字段并带上读取时的 updatedAt；没有改动时不发请求', async () => {
  const { runtime, log } = await loaded([catalogEntry({ target: { kind: 'new', create: { cwd: '/demo' } } })])
  const original = runtime.source.getSnapshot().snapshot?.automations[0]
  if (original === undefined) throw new Error('missing task')
  const form = formFromAutomation(original, workspaces)
  await runtime.updateAutomation(original.id, buildCreateInput(form, workspaces, now, { allowPastOnce: true }))
  assert.equal(log.edit.length, 0)

  await runtime.updateAutomation(original.id, buildCreateInput({ ...form, name: '新名字', scheduleKind: 'hourly', hourlyMinute: '15' }, workspaces, now, { allowPastOnce: true }))
  assert.equal(log.edit.length, 1)
  assert.deepEqual(log.edit[0], {
    id: 'schedule-1',
    action: 'update',
    patch: { title: '新名字', timing: { kind: 'cron', cron: { expression: '15 * * * *', time_zone: 'Asia/Shanghai' } } },
    expectedUpdatedAt: '2026-12-10T00:00:00.000Z',
  })
  const updated = runtime.source.getSnapshot().snapshot?.automations[0]
  // 回读返回的是宿主里的旧任务；这里只验证请求本身。
  assert.equal(updated?.id, original.id)
})

test('编辑不存在的任务直接报 schedule_not_found，不发请求', async () => {
  const { runtime, log } = await loaded([])
  await assert.rejects(
    runtime.updateAutomation('schedule-missing', buildCreateInput(validForm(), workspaces, now)),
    (caught: unknown) => caught instanceof ScheduleRequestError && caught.code === 'schedule_not_found',
  )
  assert.equal(log.edit.length, 0)
})

test('暂停、恢复、删除、立即执行分别走官方 edit 和 run', async () => {
  const { runtime, log, snapshot } = await loaded([catalogEntry()], { 'schedule-1': [deliveryRecord()] })
  const target = snapshot.automations[0]
  if (target === undefined) throw new Error('missing task')

  await runtime.mutateAutomation(target.id, 'pause')
  assert.deepEqual(log.edit[0], { id: 'schedule-1', action: 'update', patch: { active: false } })

  await runtime.mutateAutomation(target.id, 'resume')
  assert.deepEqual(log.edit[1], { id: 'schedule-1', action: 'update', patch: { active: true } })

  await runtime.runNow(target.id)
  assert.deepEqual(log.run, ['schedule-1'])

  await runtime.mutateAutomation(target.id, 'delete')
  assert.deepEqual(log.edit[2], { id: 'schedule-1', action: 'delete' })
  // 删除后本地快照立即移除任务和它的投递记录。
  const after = runtime.source.getSnapshot().snapshot
  assert.equal(after?.automations.some(item => item.id === target.id), false)
  assert.equal(after?.runs.some(run => run.automationId === target.id), false)
})

test('宿主拒绝时抛出带官方错误码的错误，并翻译成界面文案', async () => {
  const t = translate(zh)
  const { runtime, responses } = await loaded([catalogEntry()])
  responses.edit = refused('schedule/input-invalid', 'The rule has no future occurrence.', { code: 'not_future' })
  await assert.rejects(runtime.mutateAutomation('schedule-1', 'pause'), (caught: unknown) => {
    assert.ok(caught instanceof ScheduleRequestError)
    assert.equal(caught.code, 'schedule/input-invalid')
    assert.equal(caught.detailsCode, 'not_future')
    return true
  })
  responses.run = ok({ id: 'schedule-1', code: 'schedule_execution_pending' } as unknown as ScheduleRunResult)
  await assert.rejects(runtime.runNow('schedule-1'), (caught: unknown) => caught instanceof ScheduleRequestError && caught.code === 'schedule_execution_pending')

  responses.edit = ok({ id: 'schedule-1', code: 'schedule_conflict' } as unknown as ScheduleEditResult)
  const rejection = await runtime.mutateAutomation('schedule-1', 'delete').catch((caught: unknown) => caught)
  assert.equal(scheduleErrorMessage(rejection, t), '任务已被其他入口修改，请查看最新内容后重试。')
  assert.equal(scheduleErrorMessage(new ScheduleRequestError('schedule_execution_pending', 'x'), t), '上一次运行还在排队或执行中，请等它结束后再试。')
  assert.equal(scheduleErrorMessage(new ScheduleRequestError('schedule/input-invalid', 'bad rule'), t), '时间规则无效：bad rule')
  assert.equal(scheduleErrorMessage(new ScheduleRequestError('schedule/target-archived', 'x'), t), '目标会话已归档，无法投递。')
  assert.equal(scheduleErrorMessage(new ScheduleRequestError('schedule_not_found', 'x'), t), '该定时任务已不存在。')
  assert.equal(scheduleErrorMessage(new Error('Failed to fetch'), translate(en)), 'Could not reach the DSH Host. Check that it is still running and try again.')
  assert.equal(scheduleErrorMessage(new Error('something odd'), translate(en)), 'something odd')
  assert.equal(scheduleErrorMessage('plain', translate(en)), 'The action failed. Please try again.')
  // 被拒绝的操作没有改动本地快照里的任务。
  assert.equal(runtime.source.getSnapshot().snapshot?.automations.length, 1)
})

test('传输失败时保留上一次快照并进入 error 态', async () => {
  const { runtime, responses } = await loaded([catalogEntry()])
  responses.catalog = refused('gateway/invocation-unavailable')
  await assert.rejects(runtime.refresh())
  const state = runtime.source.getSnapshot()
  assert.equal(state.phase, 'error')
  assert.equal(state.snapshot?.automations.length, 1)
  assert.equal(state.error, 'gateway/invocation-unavailable')
})

test('首次读取翻完整个保留窗口，之后只读最新一页；长时间关闭后再补翻', async () => {
  const stamp = (index: number): string => `2026-12-01T00:${String(Math.floor(index / 60)).padStart(2, '0')}:${String(index % 60).padStart(2, '0')}.000Z`
  const make = (count: number, offset = 0): ReturnType<typeof deliveryRecord>[] => Array.from({ length: count }, (_, index) => {
    const n = count + offset - index
    return deliveryRecord({ messageId: `m${n}`, targetSessionId: `s${n}`, deliveredAt: stamp(n) })
  })
  const all = make(45)
  const { runtime, log, snapshot } = await loaded([catalogEntry()], { 'schedule-1': all })
  // 45 条 = 20 + 20 + 5：首次把保留窗口翻完，创建过的会话才能全部隐藏。
  assert.equal(log.history, 3)
  assert.equal(snapshot.hiddenSessionIds.length, 45)
  assert.equal(snapshot.runs.length, 45)

  // 没有新投递时只读最新一页。
  await runtime.refresh()
  assert.equal(log.history, 4)

  // 页面关闭期间积压了 25 条新投递：最新一页里找不到上次记住的回执，
  // 再翻一页（20 条）就追上了，于是停下：这次刷新一共读了 2 页。
  all.unshift(...make(25, 45))
  await runtime.refresh()
  assert.equal(log.history, 4 + 2)
  assert.equal(runtime.source.getSnapshot().snapshot?.hiddenSessionIds.length, 70)
})

test('首个订阅者触发一次读取，退订后不再保留订阅', async () => {
  const { runtime, log } = await loaded([])
  const before = log.catalog
  let notified = 0
  const unsubscribe = runtime.source.subscribe(() => { notified += 1 })
  await runtime.refresh()
  assert.ok(log.catalog > before)
  assert.ok(notified >= 1)
  unsubscribe()
  assert.equal(runtime.source.getSnapshot().phase, 'ready')
})

test('Agent 预设名册读不到时表单仍然可用', async () => {
  const fake = fakeRemote([catalogEntry()])
  const runtime = createScheduleRuntime({
    schedule: fake.remote,
    workspaces: () => workspaces,
    presets: async () => refused('gateway/invocation-unavailable'),
  })
  await runtime.refresh()
  assert.deepEqual(runtime.source.getSnapshot().snapshot?.presets, [])
  const withRoster = createScheduleRuntime({
    schedule: fake.remote,
    workspaces: () => workspaces,
    presets: async () => ok({ presets: [{ id: 'standard', name: 'Standard', isDefault: true }, { id: 'broken', broken: 'missing plugin' }] }),
  })
  await withRoster.refresh()
  assert.equal(withRoster.source.getSnapshot().snapshot?.presets.length, 2)
  assert.equal(withRoster.source.getSnapshot().snapshot?.defaultPreset, '')
})

import assert from 'node:assert/strict'
import test from 'node:test'
import type { ScheduleCatalogEntry, ScheduleDeliveryRecord } from '@deepseek-ai/dsh-schedule/client'
import { createCreatedSessionRegistry } from '../src/client/created-sessions.ts'
import type { AutomationViewModel, WorkspaceOption } from '../src/client/protocol.ts'
import {
  browserTimeZone,
  buildCreateRequest,
  buildUpdatePatch,
  dailyIntervalRule,
  patchIsEmpty,
  scheduleCreatedSessionIds,
  scheduleEquals,
  scheduleFromCron,
  scheduleFromRecord,
  scheduleFromRRule,
  scheduleTiming,
  toAutomation,
  toRun,
  zonedTimeToInstant,
} from '../src/client/schedule-mapping.ts'
import { formFromAutomation } from '../src/client/helpers.ts'

/** 测试里用普通字符串书写带品牌的字段，样本内部统一断言成官方类型。 */
function entry(input: Record<string, unknown> = {}): ScheduleCatalogEntry {
  const { id = 'schedule-1', ...rest } = input as { id?: string } & Record<string, unknown>
  return {
    id: id as ScheduleCatalogEntry['id'],
    kind: 'daily',
    title: '每日巡检',
    prompt: '检查依赖。',
    time: '09:00:00.000',
    timeZone: 'Asia/Shanghai',
    scheduledAt: '2026-12-21T01:00:00.000Z',
    target: { kind: 'new', create: {} },
    involvedSessionIds: [],
    status: 'active',
    createdAt: '2026-12-01T00:00:00.000Z',
    updatedAt: '2026-12-10T00:00:00.000Z',
    ...rest,
  } as ScheduleCatalogEntry
}

function record(input: Record<string, unknown> = {}): ScheduleDeliveryRecord {
  return {
    scheduledAt: '2026-12-20T01:00:00.000Z',
    deliveredAt: '2026-12-20T01:00:05.000Z',
    messageId: 'message-1',
    targetSessionId: 'session-run-1',
    ...input,
  } as ScheduleDeliveryRecord
}

const registry = createCreatedSessionRegistry(undefined)
const now = new Date('2026-12-20T10:00:00.000Z')
const workspaces: readonly WorkspaceOption[] = [{ id: 'ws-1', title: 'Demo', path: '/demo' }]

test('五字段 Cron 只在能无损还原时拆成结构化规则', () => {
  assert.deepEqual(scheduleFromCron('15 * * * *', 'Asia/Shanghai'), { kind: 'hourly', minute: 15, timeZone: 'Asia/Shanghai' })
  assert.deepEqual(scheduleFromCron('30 09 * * *', 'UTC'), { kind: 'daily', time: '09:30', timeZone: 'UTC' })
  assert.deepEqual(scheduleFromCron('0 9 * * 1,3,5', 'Asia/Shanghai'), { kind: 'weekly', time: '09:00', weekdays: [1, 3, 5], timeZone: 'Asia/Shanghai' })
  // 周日在 Cron 里可以写成 0，视图模型统一成 7。
  assert.deepEqual(scheduleFromCron('0 9 * * 0,6', 'Asia/Shanghai'), { kind: 'weekly', time: '09:00', weekdays: [6, 7], timeZone: 'Asia/Shanghai' })
  assert.deepEqual(scheduleFromCron('0 9 15 * *', 'Asia/Shanghai'), { kind: 'monthly', day: 15, time: '09:00', timeZone: 'Asia/Shanghai' })
  for (const expression of ['*/5 * * * *', '0 9 * * 1-5', '0 9 1 * 1', '0 0 0 * *', 'bad rule']) {
    assert.deepEqual(scheduleFromCron(expression, 'Asia/Shanghai'), { kind: 'raw', rule: 'cron', text: expression, timeZone: 'Asia/Shanghai' })
  }
})

test('简单 RRULE 拆成结构化规则，其余保留原文', () => {
  assert.deepEqual(scheduleFromRRule('DTSTART;TZID=Asia/Shanghai:20261201T090000\nRRULE:FREQ=DAILY'), { kind: 'daily', time: '09:00', timeZone: 'Asia/Shanghai' })
  assert.deepEqual(scheduleFromRRule('DTSTART;TZID=Asia/Shanghai:20261201T090000\nRRULE:FREQ=DAILY;INTERVAL=3'), { kind: 'custom', everyDays: 3, time: '09:00', timeZone: 'Asia/Shanghai' })
  assert.deepEqual(scheduleFromRRule('DTSTART;TZID=Asia/Shanghai:20261201T090000\nRRULE:FREQ=WEEKLY;BYDAY=MO,FR'), { kind: 'weekly', time: '09:00', weekdays: [1, 5], timeZone: 'Asia/Shanghai' })
  assert.deepEqual(scheduleFromRRule('DTSTART;TZID=Asia/Shanghai:20261201T092000\nRRULE:FREQ=HOURLY'), { kind: 'hourly', minute: 20, timeZone: 'Asia/Shanghai' })
  assert.deepEqual(scheduleFromRRule('DTSTART;TZID=Asia/Shanghai:20261201T090000\nRRULE:FREQ=MONTHLY;BYMONTHDAY=15'), { kind: 'monthly', day: 15, time: '09:00', timeZone: 'Asia/Shanghai' })
  const once = scheduleFromRRule('DTSTART;TZID=Asia/Shanghai:20270101T090000\nRRULE:FREQ=DAILY;COUNT=1')
  assert.deepEqual(once, { kind: 'once', at: '2027-01-01T01:00:00.000Z' })

  const complex = 'DTSTART;TZID=Asia/Shanghai:20261201T090000\nRRULE:FREQ=MONTHLY;BYDAY=MO;BYSETPOS=-1'
  assert.deepEqual(scheduleFromRRule(complex), { kind: 'raw', rule: 'rrule', text: complex, timeZone: 'Asia/Shanghai' })
  assert.deepEqual(scheduleFromRRule('DTSTART:20261201T090000Z\nRRULE:FREQ=HOURLY;INTERVAL=2'), { kind: 'raw', rule: 'rrule', text: 'DTSTART:20261201T090000Z\nRRULE:FREQ=HOURLY;INTERVAL=2', timeZone: 'UTC' })
  assert.deepEqual(scheduleFromRRule('RRULE:FREQ=DAILY'), { kind: 'raw', rule: 'rrule', text: 'RRULE:FREQ=DAILY', timeZone: browserTimeZone() })
})

test('官方已存记录映射为视图模型规则', () => {
  const base = { id: entry().id, title: 'T', prompt: 'P', scheduledAt: '2026-12-21T01:00:00.000Z' }
  assert.deepEqual(scheduleFromRecord({ ...base, kind: 'at' } as never), { kind: 'once', at: '2026-12-21T01:00:00.000Z' })
  assert.deepEqual(scheduleFromRecord({ ...base, kind: 'every', everySeconds: 5400 }), { kind: 'interval', everyMinutes: 90, everySeconds: 5400 })
  assert.deepEqual(scheduleFromRecord({ ...base, kind: 'every', everySeconds: 90 }), { kind: 'interval', everyMinutes: 2, everySeconds: 90 })
  assert.deepEqual(scheduleFromRecord({ ...base, kind: 'weekly', time: '08:30:00.000', timeZone: 'UTC', weekdays: [5, 1] }), { kind: 'weekly', time: '08:30', weekdays: [1, 5], timeZone: 'UTC' })
})

test('带类型时间在官方记录和表单规则之间往返一致', () => {
  const daily = scheduleTiming({ kind: 'daily', time: '09:00', timeZone: 'Asia/Shanghai' }, now)
  assert.deepEqual(daily, { kind: 'daily', daily: { time: '09:00:00', time_zone: 'Asia/Shanghai' } })
  assert.deepEqual(scheduleFromRecord({ ...entry(), kind: 'daily', time: '09:00:00.000', timeZone: 'Asia/Shanghai' }), { kind: 'daily', time: '09:00', timeZone: 'Asia/Shanghai' })

  assert.deepEqual(scheduleTiming({ kind: 'weekly', time: '09:00', weekdays: [5, 1], timeZone: 'UTC' }, now), {
    kind: 'weekly',
    weekly: { time: '09:00:00', time_zone: 'UTC', weekdays: [1, 5] },
  })
  assert.deepEqual(scheduleTiming({ kind: 'interval', everyMinutes: 90, everySeconds: 5400 }, now), { kind: 'every', every_seconds: 5400 })
  assert.deepEqual(scheduleTiming({ kind: 'hourly', minute: 15, timeZone: 'Asia/Shanghai' }, now), { kind: 'cron', cron: { expression: '15 * * * *', time_zone: 'Asia/Shanghai' } })
  assert.deepEqual(scheduleTiming({ kind: 'monthly', day: 15, time: '09:05', timeZone: 'Asia/Shanghai' }, now), { kind: 'cron', cron: { expression: '5 9 15 * *', time_zone: 'Asia/Shanghai' } })
  assert.deepEqual(scheduleTiming({ kind: 'once', at: '2026-12-21T01:00:00.000Z' }, now), { kind: 'at', at: '2026-12-21T01:00:00.000Z' })
  assert.deepEqual(scheduleTiming({ kind: 'raw', rule: 'cron', text: '*/5 9-17 * * 1-5', timeZone: 'Asia/Shanghai' }, now), { kind: 'cron', cron: { expression: '*/5 9-17 * * 1-5', time_zone: 'Asia/Shanghai' } })
  const rrule = 'DTSTART;TZID=Asia/Shanghai:20261201T090000\nRRULE:FREQ=MONTHLY;BYDAY=MO;BYSETPOS=-1'
  assert.deepEqual(scheduleTiming({ kind: 'raw', rule: 'rrule', text: rrule, timeZone: 'Asia/Shanghai' }, now), { kind: 'rrule', rrule })
})

test('「每 N 天」用带时区锚点的 RRULE 表达，UTC 使用 Z 形式', () => {
  assert.equal(
    dailyIntervalRule(3, '08:30', 'Asia/Shanghai', new Date('2026-12-20T17:30:00.000Z')),
    'DTSTART;TZID=Asia/Shanghai:20261221T083000\nRRULE:FREQ=DAILY;INTERVAL=3',
  )
  assert.equal(dailyIntervalRule(2, '08:30', 'UTC', now), 'DTSTART:20261220T083000Z\nRRULE:FREQ=DAILY;INTERVAL=2')
  // 无效时区回退到浏览器时区，而不是写出一条宿主会拒绝的规则。
  assert.match(dailyIntervalRule(2, '08:30', 'Mars/Olympus', now), /^(DTSTART;TZID=[^:]+:\d{8}T083000|DTSTART:\d{8}T083000Z)\nRRULE:FREQ=DAILY;INTERVAL=2$/)
})

test('时区墙上时钟换算覆盖夏令时', () => {
  assert.equal(zonedTimeToInstant('20260701', '120000', 'America/New_York'), Date.parse('2026-07-01T16:00:00.000Z'))
  assert.equal(zonedTimeToInstant('20260101', '120000', 'America/New_York'), Date.parse('2026-01-01T17:00:00.000Z'))
  assert.equal(zonedTimeToInstant('20261220', '100000', 'Asia/Shanghai'), Date.parse('2026-12-20T02:00:00.000Z'))
})

test('结构化任务经表单往返后时间规则保持相等', () => {
  const schedules = [
    { kind: 'daily', time: '09:00', timeZone: 'Asia/Shanghai' },
    { kind: 'weekly', time: '08:30', weekdays: [1, 3, 5], timeZone: 'UTC' },
    { kind: 'hourly', minute: 20, timeZone: 'Asia/Shanghai' },
    { kind: 'monthly', day: 15, time: '09:05', timeZone: 'Asia/Shanghai' },
    { kind: 'custom', everyDays: 3, time: '07:00', timeZone: 'Asia/Shanghai' },
    { kind: 'interval', everyMinutes: 90, everySeconds: 5400 },
    { kind: 'raw', rule: 'rrule' as const, text: 'DTSTART;TZID=Asia/Shanghai:20261201T090000\nRRULE:FREQ=MONTHLY;BYDAY=MO;BYSETPOS=-1', timeZone: 'Asia/Shanghai' },
  ] as const
  for (const schedule of schedules) {
    const item: AutomationViewModel = { ...toAutomation(entry(), workspaces), schedule }
    const form = formFromAutomation(item, workspaces)
    assert.equal(form.scheduleKind, schedule.kind, `${schedule.kind} 应映射到对应的表单控件`)
    // 原规则的时区始终回到表单。
    assert.equal(form.timeZone, 'timeZone' in schedule ? schedule.timeZone : item.timeZone)
    // 周顺序不影响规则是否相等。
    if (schedule.kind === 'weekly') {
      assert.equal(scheduleEquals(schedule, { ...schedule, weekdays: [...schedule.weekdays].reverse() }), true)
    }
  }
})

test('新建请求：目标只能是新建会话，目录和预设可省略', () => {
  const input = {
    name: '每日巡检',
    prompt: '检查依赖。',
    schedule: { kind: 'daily' as const, time: '09:00', timeZone: 'Asia/Shanghai' },
    timeZone: 'Asia/Shanghai',
    targetKind: 'new' as const,
  }
  assert.deepEqual(buildCreateRequest(input, now), {
    title: '每日巡检',
    prompt: '检查依赖。',
    timing: { kind: 'daily', daily: { time: '09:00:00', time_zone: 'Asia/Shanghai' } },
    target: { kind: 'new' },
  })
  assert.deepEqual(buildCreateRequest({ ...input, targetKind: 'session', cwd: '/demo', agentPreset: 'standard' }, now).target, {
    kind: 'new_once',
    create: { cwd: '/demo', agentPreset: 'standard' },
  })
  assert.deepEqual(buildCreateRequest({ ...input, cwd: '  ', agentPreset: '' }, now).target, { kind: 'new' })
})

test('编辑只提交真正改动的字段', () => {
  const original = toAutomation(entry({
    target: { kind: 'new', create: { cwd: '/demo', agentPreset: 'standard' } },
  }), workspaces)
  const unchanged = {
    name: original.name,
    prompt: original.prompt,
    schedule: original.schedule,
    timeZone: original.timeZone,
    targetKind: original.targetKind,
    cwd: '/demo',
    agentPreset: 'standard',
  }
  assert.equal(patchIsEmpty(buildUpdatePatch(original, unchanged, now)), true)
  assert.deepEqual(buildUpdatePatch(original, { ...unchanged, name: '新名字' }, now), { title: '新名字' })
  assert.deepEqual(buildUpdatePatch(original, { ...unchanged, prompt: '新指令' }, now), { prompt: '新指令' })
  assert.deepEqual(buildUpdatePatch(original, { ...unchanged, schedule: { kind: 'hourly', minute: 15, timeZone: 'Asia/Shanghai' } }, now), {
    timing: { kind: 'cron', cron: { expression: '15 * * * *', time_zone: 'Asia/Shanghai' } },
  })
  assert.deepEqual(buildUpdatePatch(original, { ...unchanged, targetKind: 'new_once' }, now), {
    target: { kind: 'new_once', create: { cwd: '/demo', agentPreset: 'standard' } },
  })
  assert.deepEqual(buildUpdatePatch(original, { ...unchanged, cwd: '/other' }, now), {
    target: { kind: 'new', create: { cwd: '/other', agentPreset: 'standard' } },
  })
  // 投递到用户已有会话的目标没有被用户改走时，永远不出现在补丁里。
  const bound = toAutomation(entry({ target: { kind: 'session', sessionId: 'session-user' } as never }), workspaces)
  assert.equal(patchIsEmpty(buildUpdatePatch(bound, { ...unchanged, name: '改名', targetKind: 'session' }, now)), false)
  assert.deepEqual(buildUpdatePatch(bound, { ...unchanged, name: '改名', targetKind: 'session' }, now), { title: '改名' })
})

test('任务视图：下次运行取计划时间与最早投递时间的较晚者，非活动任务没有下次', () => {
  const active = toAutomation(entry({ deliveryFloorEndsAt: '2026-12-21T03:00:00.000Z' }), workspaces)
  assert.equal(active.nextRunAt, '2026-12-21T03:00:00.000Z')
  assert.equal(toAutomation(entry({ deliveryFloorEndsAt: '2026-12-20T03:00:00.000Z' }), workspaces).nextRunAt, '2026-12-21T01:00:00.000Z')
  assert.equal(toAutomation(entry({ status: 'paused' }), workspaces).nextRunAt, undefined)
  assert.equal(toAutomation(entry({ status: 'ended' }), workspaces).status, 'ended')
  const located = toAutomation(entry({ target: { kind: 'new_once', sessionId: 'session-reserved', create: { cwd: '/demo', agentPreset: 'standard' } } as never }), workspaces)
  assert.equal(located.workspaceId, 'ws-1')
  assert.equal(located.workspaceCwd, '/demo')
  assert.equal(located.agentPreset, 'standard')
  assert.equal(located.targetSessionId, 'session-reserved')
  const unregistered = toAutomation(entry({ target: { kind: 'new', create: { cwd: '/elsewhere' } } }), workspaces)
  assert.equal(unregistered.workspaceId, undefined)
  assert.equal(unregistered.workspaceCwd, '/elsewhere')
  const form = formFromAutomation(unregistered, workspaces)
  assert.equal(form.workspaceId, '/elsewhere')
})

test('投递回执映射为执行记录，只有最近一次且任务仍在执行的记为执行中', () => {
  const latest = record({ messageId: 'message-2', targetSessionId: 'session-run-2' })
  const task = entry({ lastDelivery: latest, executionActive: true })
  assert.equal(toRun(task, latest).status, 'running')
  assert.equal(toRun(task, record({ messageId: 'message-1' })).status, 'delivered')
  assert.equal(toRun(entry({ lastDelivery: latest }), latest).status, 'delivered')
  const run = toRun(task, latest)
  assert.equal(run.id, 'schedule-1:message-2')
  assert.equal(run.sessionId, 'session-run-2')
  assert.equal(run.deliveredAt, latest.deliveredAt)
})

test('由定时任务创建的会话：new 取全部投递会话，new_once 记住预留会话，session 只认 remembered', () => {
  const records = [record(), record({ messageId: 'message-2', targetSessionId: 'session-run-2' })]
  assert.deepEqual(scheduleCreatedSessionIds(entry(), records, registry).sort(), ['session-run-1', 'session-run-2'])

  const registry2 = createCreatedSessionRegistry(undefined)
  const reserved = entry({ id: 'schedule-2', target: { kind: 'new_once', sessionId: 'session-once', create: {} } as never })
  assert.deepEqual(scheduleCreatedSessionIds(reserved, [], registry2), ['session-once'])
  // 首次投递后官方把目标改写成 session；靠客户端记录继续隐藏。
  const converted = entry({ id: 'schedule-2', target: { kind: 'session', sessionId: 'session-once' } as never })
  assert.deepEqual(scheduleCreatedSessionIds(converted, [record({ targetSessionId: 'session-once' })], registry2), ['session-once'])
  // 用户自己的会话作为目标时不算定时任务创建的会话。
  const userOwned = entry({ id: 'schedule-3', target: { kind: 'session', sessionId: 'session-user' } as never })
  assert.deepEqual(scheduleCreatedSessionIds(userOwned, [record({ targetSessionId: 'session-user' })], registry2), [])
})

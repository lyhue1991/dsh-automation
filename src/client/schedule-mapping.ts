/**
 * 官方 Schedule 记录与本地视图模型、表单之间的纯映射。
 *
 * 带类型的官方时间（at / every / daily / weekly / cron）与表单的结构化控件
 * 一一对应；模型创建的 RRULE 只在能无损还原成控件时才拆开，其余保留原文
 * （`raw`），编辑时原样回传，避免把看不懂的规则改坏。
 */

import type {
  ScheduleCatalogEntry,
  ScheduleCreateRequest,
  ScheduleDeliveryRecord,
  SchedulePatch,
  ScheduleRecord,
  ScheduleTargetRequest,
  ScheduleTiming,
} from '@deepseek-ai/dsh-schedule/client'
import type { CreatedSessionRegistry } from './created-sessions.js'
import type {
  AutomationRunViewModel,
  AutomationSchedule,
  AutomationViewModel,
  CreateAutomationInput,
  WorkspaceOption,
} from './protocol.js'

const DAY_CODES: Readonly<Record<string, number>> = { MO: 1, TU: 2, WE: 3, TH: 4, FR: 5, SA: 6, SU: 7 }

/** 去重并升序排列 ISO 星期编号（周一为 1）。 */
function sortedWeekdays(days: readonly number[]): number[] {
  return [...new Set(days)].sort((left, right) => left - right)
}

const pad = (value: number): string => String(value).padStart(2, '0')

export function browserTimeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
  } catch {
    return 'UTC'
  }
}

export function isValidTimeZone(zone: string): boolean {
  if (zone.trim() === '') return false
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: zone })
    return true
  } catch {
    return false
  }
}

interface ZonedParts {
  readonly year: number
  readonly month: number
  readonly day: number
  readonly hour: number
  readonly minute: number
  readonly second: number
}

function asUtc(parts: ZonedParts): number {
  return Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second)
}

/** 读取某个时刻在指定时区的墙上时钟；无效时区回退到 UTC。 */
export function zonedParts(instant: number, timeZone: string): ZonedParts {
  const options: Intl.DateTimeFormatOptions = {
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }
  let formatter: Intl.DateTimeFormat
  try {
    formatter = new Intl.DateTimeFormat('en-US', { ...options, timeZone })
  } catch {
    formatter = new Intl.DateTimeFormat('en-US', { ...options, timeZone: 'UTC' })
  }
  const parts: Record<string, string> = {}
  for (const part of formatter.formatToParts(new Date(instant))) parts[part.type] = part.value
  return {
    year: Number(parts['year']),
    month: Number(parts['month']),
    day: Number(parts['day']),
    hour: Number(parts['hour']),
    minute: Number(parts['minute']),
    second: Number(parts['second']),
  }
}

/** 把时区里的墙上时钟（`YYYYMMDD`、`HHMMSS`）换算成 UTC 时刻；两次逼近覆盖夏令时偏移。 */
export function zonedTimeToInstant(date: string, time: string, timeZone: string): number {
  const year = Number(date.slice(0, 4))
  const month = Number(date.slice(4, 6))
  const day = Number(date.slice(6, 8))
  const hour = Number(time.slice(0, 2))
  const minute = Number(time.slice(2, 4))
  const second = Number(time.slice(4, 6) || '0')
  if (![year, month, day, hour, minute, second].every(Number.isFinite)) return Number.NaN
  const local = { year, month, day, hour, minute, second }
  let instant = asUtc(local)
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const offset = asUtc(zonedParts(instant, timeZone)) - instant
    instant = asUtc(local) - offset
  }
  return instant
}

function clockFrom(value: string): string {
  const match = /^(\d{2}):(\d{2})/.exec(value)
  return match === null ? '00:00' : `${match[1]}:${match[2]}`
}

function splitClock(value: string): { readonly hour: number; readonly minute: number } {
  const [hour = '0', minute = '0'] = value.split(':')
  return { hour: Number(hour), minute: Number(minute) }
}

function rawRule(rule: 'cron' | 'rrule', text: string, timeZone: string): AutomationSchedule {
  return { kind: 'raw', rule, text: text.trim(), timeZone }
}

const isPlainNumber = (value: string | undefined): value is string => /^\d{1,2}$/.test(value ?? '')

/** 把能由表单控件表达的五字段 Cron 拆成结构化规则，其余保留原文。 */
export function scheduleFromCron(expression: string, timeZone: string): AutomationSchedule {
  const fields = expression.trim().split(/\s+/)
  if (fields.length !== 5) return rawRule('cron', expression, timeZone)
  const [minute, hour, dayOfMonth, month, dayOfWeek] = fields as [string | undefined, string | undefined, string | undefined, string | undefined, string | undefined]
  if (!isPlainNumber(minute)) return rawRule('cron', expression, timeZone)
  const at = (hourValue: number): string => `${pad(hourValue)}:${pad(Number(minute))}`
  if (hour === '*' && dayOfMonth === '*' && month === '*' && dayOfWeek === '*') {
    return { kind: 'hourly', minute: Number(minute), timeZone }
  }
  if (isPlainNumber(hour) && dayOfMonth === '*' && month === '*' && dayOfWeek === '*') {
    return { kind: 'daily', time: at(Number(hour)), timeZone }
  }
  if (isPlainNumber(hour) && dayOfMonth === '*' && month === '*' && dayOfWeek !== undefined && /^\d(?:,\d)*$/.test(dayOfWeek)) {
    const days = dayOfWeek.split(',').map(value => Number(value) === 0 ? 7 : Number(value))
    if (days.every(day => day >= 1 && day <= 7)) {
      return { kind: 'weekly', time: at(Number(hour)), weekdays: sortedWeekdays(days), timeZone }
    }
  }
  if (isPlainNumber(hour) && isPlainNumber(dayOfMonth) && month === '*' && dayOfWeek === '*') {
    const day = Number(dayOfMonth)
    if (day >= 1 && day <= 31) return { kind: 'monthly', day, time: at(Number(hour)), timeZone }
  }
  return rawRule('cron', expression, timeZone)
}

/** 把简单的 RRULE 拆成结构化规则；任何无法无损还原的部分都保留原文。 */
export function scheduleFromRRule(text: string): AutomationSchedule {
  const lines = text.split('\n').map(line => line.trim()).filter(line => line !== '')
  const start = lines.find(line => line.startsWith('DTSTART'))
  const rule = lines.find(line => line.startsWith('RRULE:'))
  if (start === undefined || rule === undefined || lines.length !== 2) return rawRule('rrule', text, browserTimeZone())

  const zoned = /^DTSTART;TZID=([^:]+):(\d{8})T(\d{6})$/.exec(start)
  const utc = /^DTSTART:(\d{8})T(\d{6})Z$/.exec(start)
  let timeZone: string
  let date: string | undefined
  let clock: string | undefined
  if (zoned !== null) {
    timeZone = zoned[1] ?? ''
    date = zoned[2]
    clock = zoned[3]
  } else if (utc !== null) {
    timeZone = 'UTC'
    date = utc[1]
    clock = utc[2]
  } else {
    return rawRule('rrule', text, browserTimeZone())
  }
  if (date === undefined || clock === undefined) return rawRule('rrule', text, browserTimeZone())
  // DTSTART 的时刻是紧凑的 THHMMSS，不是 HH:mm:ss。
  const time = `${clock.slice(0, 2)}:${clock.slice(2, 4)}`

  const parts: Record<string, string> = {}
  for (const entry of rule.slice('RRULE:'.length).split(';')) {
    const separator = entry.indexOf('=')
    if (separator === -1) continue
    parts[entry.slice(0, separator)] = entry.slice(separator + 1)
  }
  // 只认领表单能完整表达的子集；出现其他部分时保留原文。
  if (!Object.keys(parts).every(key => key === 'FREQ' || key === 'INTERVAL' || key === 'COUNT' || key === 'BYDAY' || key === 'BYMINUTE' || key === 'BYMONTHDAY' || key === 'WKST')) {
    return rawRule('rrule', text, timeZone)
  }
  const frequency = parts['FREQ']
  const interval = parts['INTERVAL'] === undefined ? 1 : Number(parts['INTERVAL'])
  const single = parts['COUNT'] === '1'
  if (!Number.isInteger(interval) || interval < 1) return rawRule('rrule', text, timeZone)
  const plain = parts['COUNT'] === undefined || single

  if (frequency === 'DAILY' && plain && parts['BYDAY'] === undefined && parts['BYMINUTE'] === undefined && parts['BYMONTHDAY'] === undefined) {
    if (single) {
      const instant = zonedTimeToInstant(date, clock, timeZone)
      return Number.isFinite(instant) ? { kind: 'once', at: new Date(instant).toISOString() } : rawRule('rrule', text, timeZone)
    }
    return interval === 1
      ? { kind: 'daily', time, timeZone }
      : { kind: 'custom', everyDays: interval, time, timeZone }
  }
  if (frequency === 'WEEKLY' && plain && interval === 1 && parts['BYDAY'] !== undefined) {
    const codes = parts['BYDAY'].split(',')
    const days: number[] = []
    for (const code of codes) {
      const day = DAY_CODES[code]
      if (day !== undefined) days.push(day)
    }
    if (days.length === codes.length && days.length > 0) {
      return { kind: 'weekly', time, weekdays: sortedWeekdays(days), timeZone }
    }
  }
  if (frequency === 'HOURLY' && plain && interval === 1 && parts['BYDAY'] === undefined && parts['BYMONTHDAY'] === undefined) {
    const minute = parts['BYMINUTE'] === undefined ? Number(clock.slice(2, 4)) : Number(parts['BYMINUTE'])
    if (Number.isInteger(minute) && minute >= 0 && minute <= 59) return { kind: 'hourly', minute, timeZone }
  }
  if (frequency === 'MONTHLY' && plain && interval === 1 && parts['BYDAY'] === undefined && parts['BYMONTHDAY'] !== undefined && /^\d{1,2}$/.test(parts['BYMONTHDAY'])) {
    const day = Number(parts['BYMONTHDAY'])
    if (day >= 1 && day <= 31) return { kind: 'monthly', day, time, timeZone }
  }
  return rawRule('rrule', text, timeZone)
}

/** 官方已存记录 → 视图模型的时间规则。 */
export function scheduleFromRecord(record: ScheduleRecord): AutomationSchedule {
  switch (record.kind) {
    case 'after':
    case 'at':
      return { kind: 'once', at: record.scheduledAt }
    case 'every':
      return {
        kind: 'interval',
        everyMinutes: Math.max(1, Math.round(record.everySeconds / 60)),
        everySeconds: record.everySeconds,
      }
    case 'daily':
      return { kind: 'daily', time: clockFrom(record.time), timeZone: record.timeZone }
    case 'weekly':
      return { kind: 'weekly', time: clockFrom(record.time), weekdays: sortedWeekdays(record.weekdays), timeZone: record.timeZone }
    case 'cron':
      return scheduleFromCron(record.expression, record.timeZone)
    case 'rrule':
      return scheduleFromRRule(record.rrule)
  }
}

/** 「每 N 天」没有带类型的官方输入，用带时区锚点的 RRULE 表达。 */
export function dailyIntervalRule(everyDays: number, time: string, timeZone: string, now: Date): string {
  const zone = isValidTimeZone(timeZone) ? timeZone.trim() : browserTimeZone()
  const today = zonedParts(now.getTime(), zone)
  const stamp = `${today.year}${pad(today.month)}${pad(today.day)}T${time.replace(':', '')}00`
  const rule = `RRULE:FREQ=DAILY;INTERVAL=${everyDays}`
  return zone === 'UTC' ? `DTSTART:${stamp}Z\n${rule}` : `DTSTART;TZID=${zone}:${stamp}\n${rule}`
}

/** 视图模型 / 表单的时间规则 → 官方带类型时间。 */
export function scheduleTiming(schedule: AutomationSchedule, now: Date): ScheduleTiming {
  const zone = (value: string): string => (isValidTimeZone(value) ? value.trim() : browserTimeZone())
  switch (schedule.kind) {
    case 'once':
      return { kind: 'at', at: new Date(schedule.at).toISOString() }
    case 'interval':
      return { kind: 'every', every_seconds: Math.max(60, schedule.everySeconds) }
    case 'daily':
      return { kind: 'daily', daily: { time: `${schedule.time}:00`, time_zone: zone(schedule.timeZone) } }
    case 'weekly':
      return {
        kind: 'weekly',
        weekly: { time: `${schedule.time}:00`, time_zone: zone(schedule.timeZone), weekdays: sortedWeekdays(schedule.weekdays) },
      }
    case 'hourly':
      return { kind: 'cron', cron: { expression: `${schedule.minute} * * * *`, time_zone: zone(schedule.timeZone) } }
    case 'monthly': {
      const { hour, minute } = splitClock(schedule.time)
      return { kind: 'cron', cron: { expression: `${minute} ${hour} ${schedule.day} * *`, time_zone: zone(schedule.timeZone) } }
    }
    case 'custom':
      return { kind: 'rrule', rrule: dailyIntervalRule(schedule.everyDays, schedule.time, schedule.timeZone, now) }
    case 'raw':
      return schedule.rule === 'cron'
        ? { kind: 'cron', cron: { expression: schedule.text.trim(), time_zone: zone(schedule.timeZone) } }
        : { kind: 'rrule', rrule: schedule.text }
  }
}

function normalizeSchedule(schedule: AutomationSchedule): string {
  switch (schedule.kind) {
    case 'once':
      return `once:${Date.parse(schedule.at)}`
    case 'interval':
      return `interval:${schedule.everySeconds}`
    case 'weekly':
      return `weekly:${schedule.time}:${schedule.timeZone}:${sortedWeekdays(schedule.weekdays).join(',')}`
    default:
      return JSON.stringify(schedule)
  }
}

export function scheduleEquals(left: AutomationSchedule, right: AutomationSchedule): boolean {
  return normalizeSchedule(left) === normalizeSchedule(right)
}

function creationSpec(input: Pick<CreateAutomationInput, 'cwd' | 'agentPreset'>): { readonly cwd?: string; readonly agentPreset?: string } {
  const cwd = input.cwd?.trim() ?? ''
  const agentPreset = input.agentPreset?.trim() ?? ''
  return {
    ...(cwd === '' ? {} : { cwd }),
    ...(agentPreset === '' ? {} : { agentPreset }),
  }
}

function targetRequest(input: CreateAutomationInput): ScheduleTargetRequest {
  const create = creationSpec(input)
  const spec = create.cwd === undefined && create.agentPreset === undefined ? {} : { create }
  // 新建任务不能指向已有会话；表单只在编辑时保留这种目标。
  return input.targetKind === 'session' ? { kind: 'new_once', ...spec } : { kind: input.targetKind, ...spec }
}

export function buildCreateRequest(input: CreateAutomationInput, now: Date): ScheduleCreateRequest {
  return {
    title: input.name,
    prompt: input.prompt,
    timing: scheduleTiming(input.schedule, now),
    target: targetRequest(input),
  }
}

function targetChanged(original: AutomationViewModel, input: CreateAutomationInput): boolean {
  if (input.targetKind !== original.targetKind) return true
  if (original.targetKind === 'session') return false
  const create = creationSpec(input)
  return create.cwd !== original.workspaceCwd || create.agentPreset !== original.agentPreset
}

/** 编辑只提交真正改动的字段；没碰的时间规则和投递目标保持宿主里的原样。 */
export function buildUpdatePatch(original: AutomationViewModel, input: CreateAutomationInput, now: Date): SchedulePatch {
  const patch: { title?: string; prompt?: string; timing?: ScheduleTiming; target?: ScheduleTargetRequest } = {}
  if (input.name !== original.name) patch.title = input.name
  if (input.prompt !== original.prompt) patch.prompt = input.prompt
  if (!scheduleEquals(original.schedule, input.schedule)) patch.timing = scheduleTiming(input.schedule, now)
  if (targetChanged(original, input)) patch.target = targetRequest(input)
  return patch
}

export function patchIsEmpty(patch: SchedulePatch): boolean {
  return Object.keys(patch).length === 0
}

/** 规则自身携带的时区；绝对时间没有时区，回退到浏览器时区。 */
export function scheduleZone(schedule: AutomationSchedule): string {
  return 'timeZone' in schedule ? schedule.timeZone : browserTimeZone()
}

function nextRunAt(entry: ScheduleCatalogEntry): string {
  const planned = Date.parse(entry.scheduledAt)
  const floor = entry.deliveryFloorEndsAt === undefined ? Number.NaN : Date.parse(entry.deliveryFloorEndsAt)
  const latest = Math.max(Number.isFinite(planned) ? planned : 0, Number.isFinite(floor) ? floor : 0)
  return new Date(latest).toISOString()
}

/** 官方目录条目 → 列表 / 表单使用的任务视图。 */
export function toAutomation(entry: ScheduleCatalogEntry, workspaces: readonly WorkspaceOption[]): AutomationViewModel {
  const schedule = scheduleFromRecord(entry)
  const target = entry.target
  const cwd = target.kind === 'session' ? undefined : target.create?.cwd
  const agentPreset = target.kind === 'session' ? undefined : target.create?.agentPreset
  const workspaceId = cwd === undefined ? undefined : workspaces.find(workspace => workspace.path === cwd)?.id
  return {
    id: entry.id,
    name: entry.title,
    prompt: entry.prompt,
    status: entry.status,
    schedule,
    timeZone: scheduleZone(schedule),
    targetKind: target.kind,
    ...(target.kind === 'new' ? {} : { targetSessionId: String(target.sessionId) }),
    ...(agentPreset === undefined ? {} : { agentPreset }),
    ...(cwd === undefined ? {} : { workspaceCwd: cwd }),
    ...(workspaceId === undefined ? {} : { workspaceId }),
    ...(entry.status === 'active' ? { nextRunAt: nextRunAt(entry) } : {}),
    ...(entry.lastDelivery === undefined ? {} : { lastRunAt: entry.lastDelivery.deliveredAt }),
    executionActive: entry.executionActive === true,
    ...(entry.createdAt === undefined ? {} : { createdAt: entry.createdAt }),
    ...(entry.updatedAt === undefined ? {} : { updatedAt: entry.updatedAt }),
  }
}

/** 官方投递回执 → 执行记录视图。 */
export function toRun(entry: ScheduleCatalogEntry, record: ScheduleDeliveryRecord): AutomationRunViewModel {
  const latest = entry.lastDelivery
  const running = entry.executionActive === true
    && latest !== undefined
    && latest.messageId === record.messageId
    && latest.targetSessionId === record.targetSessionId
  const sessionId = typeof record.targetSessionId === 'string' ? record.targetSessionId : undefined
  return {
    id: `${entry.id}:${String(record.messageId)}`,
    automationId: entry.id,
    automationName: entry.title,
    status: running ? 'running' : 'delivered',
    scheduledFor: record.scheduledAt,
    deliveredAt: record.deliveredAt,
    ...(sessionId === undefined ? {} : { sessionId }),
    ...(record.prompt === undefined ? {} : { prompt: record.prompt }),
  }
}

/**
 * 由定时任务创建的会话：`new` 目标的每个投递会话、`new_once` 预留或创建的
 * 那一个会话。投递到用户已有会话的 `session` 目标不算，除非客户端记录表明
 * 它原本是 `new_once` 创建出来的。
 */
export function scheduleCreatedSessionIds(
  entry: ScheduleCatalogEntry,
  records: readonly ScheduleDeliveryRecord[],
  registry: Pick<CreatedSessionRegistry, 'get' | 'remember'>,
): string[] {
  const target = entry.target
  if (target.kind === 'new') {
    const ids = new Set<string>()
    for (const record of records) {
      if (typeof record.targetSessionId === 'string' && record.targetSessionId !== '') ids.add(record.targetSessionId)
    }
    if (entry.lastDelivery !== undefined) ids.add(String(entry.lastDelivery.targetSessionId))
    return [...ids]
  }
  if (target.kind === 'new_once') {
    const sessionId = String(target.sessionId)
    registry.remember(entry.id, sessionId)
    return [sessionId]
  }
  const known = registry.get(entry.id)
  const sessionId = String(target.sessionId)
  return known !== undefined && known === sessionId ? [sessionId] : []
}

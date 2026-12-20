import type { Translate } from './contracts.js'
import { browserTimeZone, isValidTimeZone, scheduleZone } from './schedule-mapping.js'
import type {
  AutomationRunStatus,
  AutomationSchedule,
  AutomationSnapshot,
  AutomationViewModel,
  CreateAutomationInput,
  DeliveryTargetKind,
  WorkspaceOption,
} from './protocol.js'

/** `raw` 保留无法用结构化控件表达的 Cron / RRULE 原文。 */
export type ScheduleKind = 'once' | 'interval' | 'hourly' | 'daily' | 'weekly' | 'monthly' | 'custom' | 'raw'

export interface AutomationFormState {
  readonly name: string
  readonly prompt: string
  readonly scheduleKind: ScheduleKind
  readonly onceAt: string
  readonly everyMinutes: string
  readonly time: string
  readonly weekdays: readonly number[]
  readonly hourlyMinute: string
  readonly monthDay: string
  readonly customDays: string
  readonly rawRule: 'cron' | 'rrule'
  readonly rawText: string
  readonly timeZone: string
  readonly targetKind: DeliveryTargetKind
  /** 工作区 id；空串表示使用宿主默认目录。 */
  readonly workspaceId: string
  /** Agent 预设 id；空串表示宿主默认预设。 */
  readonly agentPreset: string
}

export type FormErrorKey =
  | 'form.error.name'
  | 'form.error.nameTooLong'
  | 'form.error.prompt'
  | 'form.error.once'
  | 'form.error.interval'
  | 'form.error.weekdays'
  | 'form.error.rule'
  | 'form.error.timeZone'

export class AutomationFormError extends Error {
  constructor(readonly key: FormErrorKey) {
    super(key)
  }
}

/** 官方对任务名的上限。 */
export const TITLE_MAX_LENGTH = 120

/** 看起来像绝对路径的工作区选择值；未注册目录的任务仍能原样保留它。 */
const looksLikePath = (value: string): boolean => value.startsWith('/') || /^[A-Za-z]:[\\/]/.test(value)

export function localDateTimeValue(date = new Date()): string {
  const future = new Date(date.getTime() + 60 * 60 * 1000)
  future.setMinutes(0, 0, 0)
  const offset = future.getTimezoneOffset() * 60_000
  return new Date(future.getTime() - offset).toISOString().slice(0, 16)
}

export function defaultFormState(
  now = new Date(),
  workspaces: readonly WorkspaceOption[] = [],
): AutomationFormState {
  return {
    name: '',
    prompt: '',
    scheduleKind: 'daily',
    onceAt: localDateTimeValue(now),
    everyMinutes: '60',
    time: '09:00',
    weekdays: [1, 2, 3, 4, 5],
    hourlyMinute: '00',
    monthDay: '1',
    customDays: '2',
    rawRule: 'rrule',
    rawText: '',
    timeZone: browserTimeZone(),
    targetKind: 'new',
    workspaceId: workspaces[0]?.id ?? '',
    agentPreset: '',
  }
}

function formTimeZone(form: Pick<AutomationFormState, 'timeZone'>): string {
  const zone = form.timeZone.trim() || browserTimeZone()
  if (!isValidTimeZone(zone)) throw new AutomationFormError('form.error.timeZone')
  return zone
}

/** 表单里结构化控件的取值 → 视图模型的时间规则。 */
export function scheduleFromForm(form: AutomationFormState): AutomationSchedule {
  const timeZone = formTimeZone(form)
  switch (form.scheduleKind) {
    case 'once': {
      const at = new Date(form.onceAt)
      if (!Number.isFinite(at.getTime())) throw new AutomationFormError('form.error.once')
      return { kind: 'once', at: at.toISOString() }
    }
    case 'interval': {
      const everyMinutes = Number(form.everyMinutes)
      if (!Number.isInteger(everyMinutes) || everyMinutes < 1 || everyMinutes > 43_200) {
        throw new AutomationFormError('form.error.interval')
      }
      return { kind: 'interval', everyMinutes, everySeconds: everyMinutes * 60 }
    }
    case 'daily':
      return { kind: 'daily', time: form.time, timeZone }
    case 'weekly': {
      if (form.weekdays.length === 0) throw new AutomationFormError('form.error.weekdays')
      return { kind: 'weekly', time: form.time, weekdays: [...form.weekdays].sort((left, right) => left - right), timeZone }
    }
    case 'hourly': {
      const minute = Number(form.hourlyMinute)
      if (!Number.isInteger(minute) || minute < 0 || minute > 59) throw new AutomationFormError('form.error.interval')
      return { kind: 'hourly', minute, timeZone }
    }
    case 'monthly': {
      const day = Number(form.monthDay)
      if (!Number.isInteger(day) || day < 1 || day > 31) throw new AutomationFormError('form.error.interval')
      return { kind: 'monthly', day, time: form.time, timeZone }
    }
    case 'custom': {
      const everyDays = Number(form.customDays)
      if (!Number.isInteger(everyDays) || everyDays < 1 || everyDays > 3_650) throw new AutomationFormError('form.error.interval')
      return { kind: 'custom', everyDays, time: form.time, timeZone }
    }
    case 'raw': {
      const text = form.rawText.trim()
      // 宿主做最终校验；这里只挡住明显没填完的输入。
      if (text === '' || (form.rawRule === 'cron' && text.split(/\s+/).length !== 5)) {
        throw new AutomationFormError('form.error.rule')
      }
      return { kind: 'raw', rule: form.rawRule, text, timeZone }
    }
  }
}

export function buildCreateInput(
  form: AutomationFormState,
  workspaces: readonly WorkspaceOption[],
  now = new Date(),
  options: { readonly allowPastOnce?: boolean } = {},
): CreateAutomationInput {
  const name = form.name.trim()
  const prompt = form.prompt.trim()
  if (name === '') throw new AutomationFormError('form.error.name')
  if (name.length > TITLE_MAX_LENGTH) throw new AutomationFormError('form.error.nameTooLong')
  if (prompt === '') throw new AutomationFormError('form.error.prompt')
  const schedule = scheduleFromForm(form)
  if (schedule.kind === 'once' && options.allowPastOnce !== true && Date.parse(schedule.at) <= now.getTime()) {
    throw new AutomationFormError('form.error.once')
  }
  const selected = workspaces.find(item => item.id === form.workspaceId)
  const cwd = selected?.path ?? (looksLikePath(form.workspaceId) ? form.workspaceId : '')
  const agentPreset = form.agentPreset.trim()
  return {
    name,
    prompt,
    schedule,
    timeZone: scheduleZone(schedule),
    targetKind: form.targetKind,
    ...(cwd === '' ? {} : { cwd }),
    ...(agentPreset === '' ? {} : { agentPreset }),
  }
}

export interface OverviewStats {
  readonly total: number
  readonly active: number
  /** 最近一次投递仍在执行中的任务数。 */
  readonly running: number
  readonly nextRunAt?: string
}

export function deriveOverview(snapshot: AutomationSnapshot): OverviewStats {
  const next = snapshot.automations
    .filter(item => item.status === 'active' && item.nextRunAt !== undefined)
    .map(item => item.nextRunAt as string)
    .sort((left, right) => Date.parse(left) - Date.parse(right))[0]
  return {
    total: snapshot.automations.length,
    active: snapshot.automations.filter(item => item.status === 'active').length,
    running: snapshot.automations.filter(item => item.executionActive).length,
    ...(next === undefined ? {} : { nextRunAt: next }),
  }
}

export function formatRelativeTime(iso: string, now: Date, t: Translate): string {
  const value = Date.parse(iso)
  if (!Number.isFinite(value)) return iso
  const deltaMinutes = Math.round((value - now.getTime()) / 60_000)
  const abs = Math.abs(deltaMinutes)
  if (abs < 1) return t('time.now')
  const future = deltaMinutes > 0
  if (abs < 60) return t(future ? 'time.inMinute' : 'time.minuteAgo', { count: abs })
  const hours = Math.round(abs / 60)
  if (hours < 24) return t(future ? 'time.inHour' : 'time.hourAgo', { count: hours })
  const days = Math.round(hours / 24)
  return t(future ? 'time.inDay' : 'time.dayAgo', { count: days })
}

export function shortSessionId(sessionId: string): string {
  return sessionId.length <= 12 ? sessionId : `${sessionId.slice(0, 8)}…${sessionId.slice(-4)}`
}

export function formatSchedule(schedule: AutomationSchedule, t: Translate): string {
  switch (schedule.kind) {
    case 'once':
      return t('schedule.onceAt', { time: new Date(schedule.at).toLocaleString() })
    case 'interval':
      return schedule.everySeconds % 60 === 0
        ? t('schedule.everyMinutes', { count: schedule.everySeconds / 60 })
        : t('schedule.everySeconds', { count: schedule.everySeconds })
    case 'daily':
      return t('schedule.dailyAt', { time: schedule.time })
    case 'weekly': {
      const days = schedule.weekdays.map(day => t(`day.${day}` as 'day.1' | 'day.2' | 'day.3' | 'day.4' | 'day.5' | 'day.6' | 'day.7')).join('、')
      return t('schedule.weeklyAt', { days, time: schedule.time })
    }
    case 'hourly':
      return t('schedule.hourlyAt', { minute: String(schedule.minute).padStart(2, '0') })
    case 'monthly':
      return t('schedule.monthlyAt', { day: schedule.day, time: schedule.time })
    case 'custom':
      return t('schedule.customAt', { count: schedule.everyDays, time: schedule.time })
    case 'raw':
      return schedule.text.replace(/\s*\n\s*/g, ' ⏎ ')
  }
}

export function workspaceLabel(
  item: { readonly workspaceId?: string; readonly cwd?: string },
  workspaces: readonly WorkspaceOption[],
): string {
  const found = workspaces.find(workspace => workspace.id === item.workspaceId)
  return found?.title || item.cwd || item.workspaceId || '-'
}

export function formatWithin(iso: string, now: Date, t: Translate): string {
  const delta = Date.parse(iso) - now.getTime()
  if (!Number.isFinite(delta) || delta <= 0) return t('time.now')
  const minutes = Math.max(1, Math.ceil(delta / 60_000))
  if (minutes < 60) return t('time.withinMinute', { count: minutes })
  const hours = Math.ceil(minutes / 60)
  if (hours < 24) return t('time.withinHour', { count: hours })
  return t('time.withinDay', { count: Math.ceil(hours / 24) })
}

export function clockTime(iso: string): string {
  const value = new Date(iso)
  if (Number.isNaN(value.getTime())) return iso
  return value.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false })
}

export type HistoryRange = 'day' | 'week' | 'month'

export const HISTORY_STATUS_OPTIONS = ['delivered', 'running'] as const satisfies readonly AutomationRunStatus[]

export type AutomationSortKey = 'created' | 'planned'
export type AutomationSortDirection = 'asc' | 'desc'

export interface HistoryGroup {
  readonly key: string
  readonly label: string
  readonly items: readonly import('./protocol.js').AutomationRunViewModel[]
}

function sortStamp(value: string): number {
  const parsed = Date.parse(value)
  return Number.isFinite(parsed) ? parsed : 0
}

/** 设置页任务列表排序：计划时间 = nextRunAt，无计划的任务固定排最后。 */
export function sortAutomations(
  items: readonly AutomationViewModel[],
  key: AutomationSortKey,
  direction: AutomationSortDirection,
): AutomationViewModel[] {
  const factor = direction === 'asc' ? 1 : -1
  return items.slice().sort((left, right) => {
    if (key === 'planned') {
      const leftNext = leftNextOf(left)
      const rightNext = leftNextOf(right)
      if (leftNext === undefined || rightNext === undefined) {
        if (leftNext === undefined && rightNext === undefined) {
          return left.name.localeCompare(right.name) || left.id.localeCompare(right.id)
        }
        return leftNext === undefined ? 1 : -1
      }
      const primary = sortStamp(leftNext) - sortStamp(rightNext)
      if (primary !== 0) return primary * factor
      return left.name.localeCompare(right.name) || left.id.localeCompare(right.id)
    }
    const leftCreated = left.createdAt
    const rightCreated = right.createdAt
    if (leftCreated === undefined || rightCreated === undefined) {
      if (leftCreated === undefined && rightCreated === undefined) {
        return left.name.localeCompare(right.name) || left.id.localeCompare(right.id)
      }
      return leftCreated === undefined ? 1 : -1
    }
    const primary = sortStamp(leftCreated) - sortStamp(rightCreated)
    if (primary !== 0) return primary * factor
    return left.id.localeCompare(right.id)
  })
}

function leftNextOf(item: AutomationViewModel): string | undefined {
  return item.status === 'active' ? item.nextRunAt : undefined
}

export interface SortPreferenceStorage {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
}

export const SETTINGS_SORT_DEFAULT_KEY = 'dsh-automation.sort-default.settings'
export const OVERVIEW_SORT_DEFAULT_KEY = 'dsh-automation.sort-default.overview'

/** 读取已保存的默认排序；缺失、损坏或无存储时返回 undefined，由调用方用自身默认值。 */
export function readSortDefault(
  storage: SortPreferenceStorage | undefined,
  storageKey: string,
): { readonly key: AutomationSortKey; readonly direction: AutomationSortDirection } | undefined {
  if (storage === undefined) return undefined
  try {
    const raw = storage.getItem(storageKey)
    if (raw === null) return undefined
    const parsed = JSON.parse(raw) as { readonly key?: unknown; readonly direction?: unknown }
    if (parsed.key !== 'created' && parsed.key !== 'planned') return undefined
    if (parsed.direction !== 'asc' && parsed.direction !== 'desc') return undefined
    return { key: parsed.key, direction: parsed.direction }
  } catch {
    return undefined
  }
}

export function writeSortDefault(
  storage: SortPreferenceStorage,
  storageKey: string,
  key: AutomationSortKey,
  direction: AutomationSortDirection,
): void {
  storage.setItem(storageKey, JSON.stringify({ key, direction }))
}

export function groupHistory(
  runs: readonly import('./protocol.js').AutomationRunViewModel[],
  range: HistoryRange,
  now: Date,
  t: Translate,
): HistoryGroup[] {
  const buckets = new Map<string, import('./protocol.js').AutomationRunViewModel[]>()
  for (const run of runs) {
    const at = new Date(run.deliveredAt ?? run.scheduledFor)
    if (Number.isNaN(at.getTime())) continue
    let key: string
    if (range === 'month') {
      key = `${at.getFullYear()}-${String(at.getMonth() + 1).padStart(2, '0')}`
    } else if (range === 'week') {
      const start = startOfWeek(at)
      key = localDayKey(start)
    } else {
      key = localDayKey(at)
    }
    const existing = buckets.get(key) ?? []
    existing.push(run)
    buckets.set(key, existing)
  }
  return [...buckets.entries()].map(([key, items]) => ({
    key,
    label: items[0] === undefined ? key : (
      range === 'month'
        ? t('history.month', { month: key.replace('-', '/') })
        : range === 'week'
          ? t('history.week', { date: key.slice(5).replace('-', '/') })
          : key === localDayKey(now)
            ? t('history.today')
            : key === localDayKey(new Date(now.getTime() - 86_400_000))
              ? t('history.yesterday')
              : t('history.date', { date: key.slice(5).replace('-', '/') })
    ),
    items,
  }))
}

function localDayKey(value: Date): string {
  return `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, '0')}-${String(value.getDate()).padStart(2, '0')}`
}

function startOfWeek(value: Date): Date {
  const next = new Date(value)
  const day = next.getDay()
  const offset = day === 0 ? 6 : day - 1
  next.setHours(0, 0, 0, 0)
  next.setDate(next.getDate() - offset)
  return next
}

function toLocalInput(iso: string): string {
  const value = new Date(iso)
  if (Number.isNaN(value.getTime())) return localDateTimeValue()
  const offset = value.getTimezoneOffset() * 60_000
  return new Date(value.getTime() - offset).toISOString().slice(0, 16)
}

/** 官方任务 → 编辑表单的初始取值。 */
export function formFromAutomation(
  item: AutomationViewModel,
  workspaces: readonly WorkspaceOption[] = [],
): AutomationFormState {
  const base = defaultFormState(new Date(), workspaces)
  const schedule = item.schedule
  const registered = item.workspaceId ?? (item.workspaceCwd === undefined || !looksLikePath(item.workspaceCwd) ? '' : item.workspaceCwd)
  const common = {
    ...base,
    name: item.name,
    prompt: item.prompt,
    timeZone: scheduleZone(schedule) || item.timeZone || base.timeZone,
    targetKind: item.targetKind,
    workspaceId: registered,
    agentPreset: item.agentPreset ?? '',
  }
  switch (schedule.kind) {
    case 'once':
      return { ...common, scheduleKind: 'once', onceAt: toLocalInput(schedule.at) }
    case 'interval':
      return { ...common, scheduleKind: 'interval', everyMinutes: String(schedule.everyMinutes) }
    case 'hourly':
      return { ...common, scheduleKind: 'hourly', hourlyMinute: String(schedule.minute).padStart(2, '0') }
    case 'daily':
      return { ...common, scheduleKind: 'daily', time: schedule.time }
    case 'weekly':
      return { ...common, scheduleKind: 'weekly', time: schedule.time, weekdays: [...schedule.weekdays] }
    case 'monthly':
      return { ...common, scheduleKind: 'monthly', time: schedule.time, monthDay: String(schedule.day) }
    case 'custom':
      return { ...common, scheduleKind: 'custom', time: schedule.time, customDays: String(schedule.everyDays) }
    case 'raw':
      return { ...common, scheduleKind: 'raw', rawRule: schedule.rule, rawText: schedule.text }
  }
}

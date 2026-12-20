import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import type { Translate } from './contracts.js'
import { CreateModal } from './create-modal.js'
import { DeleteConfirmation } from './delete-confirmation.js'
import { DropdownMenu } from './dropdown-menu.js'
import { ChatIcon, ClockIcon, InfoIcon, MoreIcon, PencilIcon, PlayIcon, PlusIcon, RefreshIcon, TrashIcon } from './icons.js'
import { setChatPrefill } from './prefill.js'
import { SortMenu } from './sort-menu.js'
import {
  buildCreateInput,
  clockTime,
  formFromAutomation,
  formatSchedule,
  formatWithin,
  groupHistory,
  HISTORY_STATUS_OPTIONS,
  readSortDefault,
  sortAutomations,
  SETTINGS_SORT_DEFAULT_KEY,
  type AutomationFormState,
  type AutomationSortDirection,
  type AutomationSortKey,
  type HistoryRange,
  type SortPreferenceStorage,
} from './helpers.js'
import type { AutomationRunStatus, AutomationRunViewModel, AutomationSnapshot, AutomationViewModel } from './protocol.js'
import type { FileReferenceLister } from './reference-files.js'
import { scheduleErrorMessage, type AutomationRuntime } from './schedule-runtime.js'
import {
  AUTOMATION_TASK_SETTINGS_EVENT,
  clearAutomationTaskSettingsRequest,
  parseAutomationTaskSettingsRequest,
  readAutomationTaskSettingsRequest,
  resolveAutomationTaskSettings,
  type AutomationTaskSettingsRequest,
} from './task-settings-request.js'

type ExampleKey = 'examples.1.title' | 'examples.2.title' | 'examples.3.title'
const EXAMPLES: readonly { readonly name: ExampleKey; readonly scheduleKind: 'daily' | 'weekly'; readonly time: string; readonly weekdays: readonly number[] }[] = [
  { name: 'examples.1.title', scheduleKind: 'daily', time: '09:00', weekdays: [1, 2, 3, 4, 5] },
  { name: 'examples.2.title', scheduleKind: 'weekly', time: '10:00', weekdays: [1] },
  { name: 'examples.3.title', scheduleKind: 'weekly', time: '08:00', weekdays: [1, 2, 3, 4, 5] },
]
const EXAMPLE_BODY = ['examples.1.body', 'examples.2.body', 'examples.3.body'] as const
const EXAMPLE_CHIP = ['examples.1.chip', 'examples.2.chip', 'examples.3.chip'] as const

const SORT_STORAGE: SortPreferenceStorage | undefined = typeof window === 'undefined' ? undefined : window.localStorage
const TASK_SETTINGS_STORAGE: Storage | undefined = typeof window === 'undefined' ? undefined : window.sessionStorage

type Tab = 'mine' | 'runs'

export interface AutomationViewProps {
  readonly t: Translate
  readonly runtime: AutomationRuntime
  readonly closeSettings?: () => void
  readonly openSession?: (sessionId: string) => void
  /** 新建 / 编辑表单里输入 `@` 时可引用的会话。 */
  readonly sessions?: readonly SessionMention[]
  /** 按工作区目录列出 / 搜索文件与目录。 */
  readonly listFiles?: FileReferenceLister
}

type SessionMention = { readonly id: string; readonly title?: string }

export function AutomationView({ t, runtime, closeSettings, openSession, sessions, listFiles }: AutomationViewProps): JSX.Element {
  const state = useSyncExternalStore(runtime.source.subscribe, runtime.source.getSnapshot, runtime.source.getSnapshot)
  const [tab, setTab] = useState<Tab>('mine')
  const [query, setQuery] = useState('')
  const [creating, setCreating] = useState(false)
  const [editing, setEditing] = useState<AutomationViewModel>()
  const [deleteTarget, setDeleteTarget] = useState<AutomationViewModel>()
  const [draft, setDraft] = useState<Partial<AutomationFormState>>()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()
  const [historyRange, setHistoryRange] = useState<HistoryRange>('day')
  const [historyTask, setHistoryTask] = useState('all')
  const [historyStatus, setHistoryStatus] = useState<'all' | AutomationRunStatus>('all')
  const [sortKey, setSortKey] = useState<AutomationSortKey>(() => readSortDefault(SORT_STORAGE, SETTINGS_SORT_DEFAULT_KEY)?.key ?? 'created')
  const [sortDirection, setSortDirection] = useState<AutomationSortDirection>(() => readSortDefault(SORT_STORAGE, SETTINGS_SORT_DEFAULT_KEY)?.direction ?? 'desc')
  const [taskSettingsRequest, setTaskSettingsRequest] = useState<AutomationTaskSettingsRequest | undefined>(() => readAutomationTaskSettingsRequest(TASK_SETTINGS_STORAGE))
  const snapshot = state.snapshot
  const now = useMemo(() => new Date(snapshot?.serverNow ?? Date.now()), [snapshot?.serverNow, state.refreshedAt])

  const workspaces = snapshot?.workspaces ?? []
  const automations = sortAutomations(
    (snapshot?.automations ?? []).filter(item => query.trim() === '' || `${item.name} ${item.prompt}`.toLowerCase().includes(query.trim().toLowerCase())),
    sortKey,
    sortDirection,
  )
  const runs = (snapshot?.runs ?? []).filter((run) => {
    if (historyTask !== 'all' && run.automationId !== historyTask) return false
    if (historyStatus !== 'all' && run.status !== historyStatus) return false
    return true
  })
  const groups = groupHistory(runs, historyRange, now, t)

  const runAction = async (action: () => Promise<void>): Promise<void> => {
    setBusy(true)
    setError(undefined)
    try {
      await action()
    } catch (caught) {
      setError(scheduleErrorMessage(caught, t))
    } finally {
      setBusy(false)
    }
  }

  const closeModal = (): void => {
    setCreating(false)
    setDraft(undefined)
    setEditing(undefined)
  }

  const openCreate = (partial?: Partial<AutomationFormState>): void => {
    setEditing(undefined)
    setDraft(partial)
    setCreating(true)
  }

  const openEdit = (item: AutomationViewModel): void => {
    setEditing(item)
    setDraft(formFromAutomation(item, workspaces))
    setCreating(true)
  }

  useEffect(() => {
    if (typeof window === 'undefined') return
    const onTaskSettings = (event: Event): void => {
      const request = parseAutomationTaskSettingsRequest((event as CustomEvent<unknown>).detail)
      if (request !== undefined) setTaskSettingsRequest(request)
    }
    window.addEventListener(AUTOMATION_TASK_SETTINGS_EVENT, onTaskSettings)
    return () => { window.removeEventListener(AUTOMATION_TASK_SETTINGS_EVENT, onTaskSettings) }
  }, [])

  useEffect(() => {
    if (taskSettingsRequest === undefined || snapshot === undefined) return
    const item = resolveAutomationTaskSettings(taskSettingsRequest, snapshot.automations, snapshot.runs)
    clearAutomationTaskSettingsRequest(TASK_SETTINGS_STORAGE)
    setTaskSettingsRequest(undefined)
    setTab('mine')
    setQuery('')
    if (item === undefined) {
      setError(t('error.taskMissing'))
      return
    }
    openEdit(item)
  }, [snapshot, taskSettingsRequest, t])

  return (
    <div className="dsh-st-shell">
      <header className="dsh-st-top">
        <div className="dsh-st-heading">
          <h1>{t('tab')}</h1>
          <p>{t('header.lead')}</p>
        </div>
        <div className="dsh-st-toolbar">
          <input className="dsh-st-search" value={query} placeholder={t('search.placeholder')} onChange={event => setQuery(event.target.value)} />
          <button type="button" className="dsh-st-btn" onClick={() => {
            setChatPrefill(t('chat.prompt'))
            closeSettings?.()
          }}><ChatIcon />{t('action.chatCreate')}</button>
          <button type="button" className="dsh-st-btn dsh-st-btn--primary" onClick={() => openCreate()}><PlusIcon />{t('action.create')}</button>
          <button type="button" className="dsh-st-icon" onClick={() => { void runtime.refresh() }} aria-label={t('section.refresh')}><RefreshIcon /></button>
        </div>
      </header>

      <div className="dsh-st-banner" role="note">
        <span><InfoIcon />{t('banner.host')}</span>
      </div>

      <section className="dsh-st-examples">
        <div className="dsh-st-examples-head">
          <h2>{t('examples.title')}</h2>
        </div>
        <div className="dsh-st-example-row">
          {EXAMPLES.map((example, index) => (
            <button
              key={example.name}
              type="button"
              className="dsh-st-example"
              onClick={() => openCreate({
                name: t(example.name),
                prompt: t(EXAMPLE_BODY[index] ?? example.name),
                scheduleKind: example.scheduleKind,
                time: example.time,
                weekdays: example.weekdays,
              })}
            >
              <strong>{t(example.name)}</strong>
              <p>{t(EXAMPLE_BODY[index] ?? example.name)}</p>
              <span className="dsh-st-chip"><ClockIcon />{t(EXAMPLE_CHIP[index] ?? example.name)}</span>
            </button>
          ))}
        </div>
      </section>

      {error !== undefined && <p className="dsh-st-error">{error}</p>}
      {(state.phase === 'idle' || (state.phase === 'loading' && snapshot === undefined)) && <p className="dsh-st-muted">{t('loading')}</p>}
      {state.phase === 'error' && snapshot === undefined && (
        <div className="dsh-st-empty">
          <h3>{t('error.title')}</h3>
          <p>{state.error}</p>
          <button type="button" className="dsh-st-btn dsh-st-btn--primary" onClick={() => { void runtime.refresh() }}>{t('error.retry')}</button>
        </div>
      )}

      <div className="dsh-st-tabs">
        <button type="button" className={tab === 'mine' ? 'is-on' : ''} onClick={() => setTab('mine')}>{t('tabs.mine')}</button>
        <button type="button" className={tab === 'runs' ? 'is-on' : ''} onClick={() => setTab('runs')}>{t('tabs.runs')}</button>
        {tab === 'mine' && (
          <div className="dsh-st-sort-wrap">
            <SortMenu
              t={t}
              {...(SORT_STORAGE === undefined ? {} : { storage: SORT_STORAGE })}
              storageKey={SETTINGS_SORT_DEFAULT_KEY}
              sortKey={sortKey}
              sortDirection={sortDirection}
              onSelect={(key, direction) => {
                setSortKey(key)
                setSortDirection(direction)
              }}
            />
          </div>
        )}
        {tab === 'runs' && (
          <div className="dsh-st-filters">
            {(['day', 'week', 'month'] as const).map(range => (
              <button key={range} type="button" className={historyRange === range ? 'is-on' : ''} onClick={() => setHistoryRange(range)}>
                {t(`history.range.${range}`)}
              </button>
            ))}
            <DropdownMenu
              ariaLabel={t('history.allTasks')}
              options={[
                { key: 'all', label: t('history.allTasks'), selected: historyTask === 'all', onSelect: () => setHistoryTask('all') },
                ...(snapshot?.automations ?? []).map(item => ({
                  key: item.id,
                  label: item.name,
                  selected: historyTask === item.id,
                  onSelect: () => setHistoryTask(item.id),
                })),
              ]}
            />
            <DropdownMenu
              ariaLabel={t('history.allStatus')}
              options={[
                { key: 'all', label: t('history.allStatus'), selected: historyStatus === 'all', onSelect: () => setHistoryStatus('all') },
                ...HISTORY_STATUS_OPTIONS.map(status => ({
                  key: status,
                  label: t(`status.${status}`),
                  selected: historyStatus === status,
                  onSelect: () => setHistoryStatus(status),
                })),
              ]}
            />
          </div>
        )}
      </div>

      {tab === 'mine' && (
        automations.length === 0
          ? <div className="dsh-st-empty"><h3>{t('empty.title')}</h3><p>{t('empty.body')}</p></div>
          : <div className="dsh-st-grid">
              {automations.map(item => (
                <TaskCard
                  key={item.id}
                  item={item}
                  t={t}
                  now={now}
                  busy={busy}
                  onEdit={() => openEdit(item)}
                  onToggle={() => { void runAction(() => runtime.mutateAutomation(item.id, item.status === 'active' ? 'pause' : 'resume')) }}
                  onRun={() => { void runAction(() => runtime.runNow(item.id)) }}
                  onDelete={() => setDeleteTarget(item)}
                />
              ))}
            </div>
      )}

      {tab === 'runs' && (
        groups.length === 0
          ? <div className="dsh-st-empty">{t('runs.empty')}</div>
          : <div className="dsh-st-timeline">
              {groups.map(group => (
                <section key={group.key} className="dsh-st-group">
                  <h3>{group.label}</h3>
                  {group.items.map(run => <RunRow key={run.id} run={run} t={t} {...(openSession === undefined ? {} : { openSession })} />)}
                </section>
              ))}
            </div>
      )}

      {creating && (
        <CreateModal
          key={editing?.id ?? 'create'}
          t={t}
          busy={busy}
          workspaces={workspaces}
          presets={snapshot?.presets ?? []}
          {...(editing === undefined ? {} : { original: editing })}
          {...(sessions === undefined ? {} : { sessions })}
          {...(listFiles === undefined ? {} : { listFiles })}
          editing={editing !== undefined}
          {...(draft === undefined ? {} : { draft })}
          onClose={closeModal}
          onSubmit={async (form) => {
            const input = buildCreateInput(form, workspaces, new Date(), { allowPastOnce: editing !== undefined })
            await runAction(async () => {
              if (editing === undefined) await runtime.createAutomation(input)
              else await runtime.updateAutomation(editing.id, input)
              closeModal()
            })
          }}
        />
      )}
      <DeleteConfirmation
        target={deleteTarget}
        t={t}
        busy={busy}
        onCancel={() => setDeleteTarget(undefined)}
        onConfirm={() => {
          const target = deleteTarget
          if (target === undefined) return
          void runAction(async () => {
            await runtime.mutateAutomation(target.id, 'delete')
            setDeleteTarget(undefined)
          })
        }}
      />
    </div>
  )
}

export function AutomationTaskEditor({ item, snapshot, t, runtime, sessions, listFiles, onClose }: {
  readonly item: AutomationViewModel
  readonly snapshot: AutomationSnapshot
  readonly t: Translate
  readonly runtime: AutomationRuntime
  readonly sessions?: readonly SessionMention[]
  readonly listFiles?: FileReferenceLister
  readonly onClose: () => void
}): JSX.Element {
  const [busy, setBusy] = useState(false)
  return <CreateModal
    t={t}
    busy={busy}
    workspaces={snapshot.workspaces}
    presets={snapshot.presets}
    original={item}
    {...(sessions === undefined ? {} : { sessions })}
    {...(listFiles === undefined ? {} : { listFiles })}
    draft={formFromAutomation(item, snapshot.workspaces)}
    editing
    onClose={onClose}
    onSubmit={async (form) => {
      setBusy(true)
      try {
        await runtime.updateAutomation(item.id, buildCreateInput(form, snapshot.workspaces, new Date(), { allowPastOnce: true }))
        onClose()
      } finally {
        setBusy(false)
      }
    }}
  />
}

export function AutomationTaskCreator({ snapshot, t, runtime, sessions, listFiles, onClose }: {
  readonly snapshot: AutomationSnapshot
  readonly t: Translate
  readonly runtime: AutomationRuntime
  readonly sessions?: readonly SessionMention[]
  readonly listFiles?: FileReferenceLister
  readonly onClose: () => void
}): JSX.Element {
  const [busy, setBusy] = useState(false)
  return <CreateModal
    t={t}
    busy={busy}
    workspaces={snapshot.workspaces}
    presets={snapshot.presets}
    {...(sessions === undefined ? {} : { sessions })}
    {...(listFiles === undefined ? {} : { listFiles })}
    onClose={onClose}
    onSubmit={async (form) => {
      setBusy(true)
      try {
        await runtime.createAutomation(buildCreateInput(form, snapshot.workspaces, new Date()))
        onClose()
      } finally {
        setBusy(false)
      }
    }}
  />
}

function TaskCard({
  item, t, now, busy, onEdit, onToggle, onRun, onDelete,
}: {
  readonly item: AutomationViewModel
  readonly t: Translate
  readonly now: Date
  readonly busy: boolean
  readonly onEdit: () => void
  readonly onToggle: () => void
  readonly onRun: () => void
  readonly onDelete: () => void
}): JSX.Element {
  const [menu, setMenu] = useState(false)
  const root = useRef<HTMLElement>(null)
  useEffect(() => {
    if (!menu) return
    const close = (event: MouseEvent): void => {
      if (root.current !== null && !root.current.contains(event.target as Node)) setMenu(false)
    }
    document.addEventListener('mousedown', close)
    return () => { document.removeEventListener('mousedown', close) }
  }, [menu])

  return (
    <article className={`dsh-st-card${item.status === 'ended' ? ' is-ended' : ''}`} ref={root} onClick={onEdit}>
      <div className="dsh-st-card-head">
        <button type="button" className={`dsh-st-switch ${item.status === 'active' ? 'is-on' : ''}`} role="switch" aria-checked={item.status === 'active'} aria-label={t(`status.${item.status}`)} disabled={busy} onClick={(event) => { event.stopPropagation(); onToggle() }} />
        <span className="dsh-st-card-state">{t(`status.${item.status}`)}</span>
        <button type="button" className="dsh-st-more" onClick={(event) => { event.stopPropagation(); setMenu(value => !value) }} aria-label={t('card.more')}><MoreIcon /></button>
        {menu && (
          <div className="dsh-st-menu" onClick={event => event.stopPropagation()}>
            <button type="button" disabled={busy} onClick={() => { setMenu(false); onRun() }}><PlayIcon width={16} height={16} />{t('menu.run')}</button>
            <button type="button" disabled={busy} onClick={() => { setMenu(false); onEdit() }}><PencilIcon width={16} height={16} />{t('menu.edit')}</button>
            <button type="button" className="is-danger" disabled={busy} onClick={() => { setMenu(false); onDelete() }}><TrashIcon width={16} height={16} />{t('menu.delete')}</button>
          </div>
        )}
      </div>
      <h3>{item.name}</h3>
      <p>{item.prompt}</p>
      <div className="dsh-st-card-foot">
        <span className="dsh-st-chip"><ClockIcon />{formatSchedule(item.schedule, t)}</span>
        <span>{item.status !== 'active' || item.nextRunAt === undefined ? t('stats.noneScheduled') : t('history.nextApprox', { when: formatWithin(item.nextRunAt, now, t) })}</span>
      </div>
    </article>
  )
}

function RunRow({ run, t, openSession }: {
  readonly run: AutomationRunViewModel
  readonly t: Translate
  readonly openSession?: (sessionId: string) => void
}): JSX.Element {
  return (
    <article className={`dsh-st-run is-${run.status}`}>
      <strong>{run.automationName}</strong>
      <p>
        <span>{clockTime(run.deliveredAt)}</span>
        <span>{t(`status.${run.status}`)}</span>
        {run.sessionId !== undefined && (
          <button type="button" className="dsh-st-link" onClick={() => openSession?.(run.sessionId as string)}>{t('run.openSession')}</button>
        )}
      </p>
    </article>
  )
}

import { useEffect, useRef, useState, type FormEvent } from 'react'
import type { Translate } from './contracts.js'
import type { AgentPresetOption, AutomationViewModel, WorkspaceOption } from './protocol.js'
import { AutomationFormError, defaultFormState, type AutomationFormState, type ScheduleKind } from './helpers.js'
import { activeMentionToken, formatFileReference, type FileReferenceLister, type FileReferenceOption } from './reference-files.js'
import { scheduleErrorMessage } from './schedule-runtime.js'
import { FolderIcon, PresetIcon } from './icons.js'
import { MenuHostProvider, MenuPanel, MenuRow, MenuSelect } from './menu.js'

const WEEKDAYS = [1, 2, 3, 4, 5, 6, 7] as const
const KINDS: readonly ScheduleKind[] = ['once', 'interval', 'hourly', 'daily', 'weekly', 'monthly', 'custom', 'raw']
const HOURS = Array.from({ length: 24 }, (_, index) => String(index).padStart(2, '0'))
const MINUTES = Array.from({ length: 60 }, (_, index) => String(index).padStart(2, '0'))
const looksLikePath = (value: string): boolean => value.startsWith('/') || /^[A-Za-z]:[\\/]/.test(value)

interface ReferenceItem {
  readonly key: string
  readonly path: string
  readonly directory?: boolean
  readonly sessionId?: string
  readonly title?: string
}

export function CreateModal({
  t, busy, workspaces, presets, original, draft, editing, onClose, onSubmit, sessions: sessionsProp, listFiles,
}: {
  readonly t: Translate
  readonly busy: boolean
  readonly workspaces: readonly WorkspaceOption[]
  readonly presets: readonly AgentPresetOption[]
  /** 编辑时的原任务：决定「当前关联对话」等只读目标的展示。 */
  readonly original?: AutomationViewModel
  readonly draft?: Partial<AutomationFormState>
  readonly editing?: boolean
  readonly onClose: () => void
  readonly onSubmit: (form: AutomationFormState) => Promise<void>
  /** 输入 `@` 时可引用的会话。 */
  readonly sessions?: readonly { readonly id: string; readonly title?: string }[]
  /** 按所选工作区搜索文件 / 目录；缺省时只保留会话候选。 */
  readonly listFiles?: FileReferenceLister
}): JSX.Element {
  const [form, setForm] = useState<AutomationFormState>(() => ({ ...defaultFormState(new Date(), workspaces), ...draft }))
  const [validationError, setValidationError] = useState<string>()
  const [fileReferences, setFileReferences] = useState<readonly FileReferenceOption[]>([])
  const update = (patch: Partial<AutomationFormState>): void => {
    setForm(current => ({ ...current, ...patch }))
    setValidationError(undefined)
  }

  useEffect(() => {
    const onKey = (event: KeyboardEvent): void => {
      if (event.key !== 'Escape') return
      // 下拉菜单打开时先让菜单吃掉这次 Escape，避免连同弹窗一起关掉。
      if (document.querySelector('.dsh-st-mask .dsh-st-select-menu') !== null) return
      event.preventDefault()
      event.stopPropagation()
      event.stopImmediatePropagation()
      onClose()
    }
    window.addEventListener('keydown', onKey, true)
    return () => { window.removeEventListener('keydown', onKey, true) }
  }, [onClose])

  const handleSubmit = async (event: FormEvent): Promise<void> => {
    event.preventDefault()
    try {
      await onSubmit(form)
    } catch (caught) {
      setValidationError(caught instanceof AutomationFormError ? t(caught.key) : scheduleErrorMessage(caught, t))
    }
  }

  const datePart = form.onceAt.slice(0, 10)
  const timePart = form.onceAt.slice(11, 16) || '09:00'
  const today = localDateValue(new Date())
  const minOnceTime = datePart === today ? localTimeValue(new Date()) : undefined
  const [menuHost, setMenuHost] = useState<HTMLDivElement | null>(null)
  const workspace = workspaces.find(item => item.id === form.workspaceId)
  const promptRef = useRef<HTMLTextAreaElement>(null)
  const caretRef = useRef(0)
  const rememberCaret = (): void => {
    const el = promptRef.current
    if (el !== null) caretRef.current = el.selectionStart
  }
  const mention = activeMentionToken(form.prompt, caretRef.current)
  const preferredSessionId = form.targetKind === 'session' && original?.targetKind === 'session' ? original.targetSessionId : undefined
  useEffect(() => {
    if (mention === null || listFiles === undefined) {
      setFileReferences([])
      return
    }
    const controller = new AbortController()
    let active = true
    void listFiles({
      workspaceId: form.workspaceId,
      query: mention.query,
      ...(preferredSessionId === undefined ? {} : { sessionId: preferredSessionId }),
    }, controller.signal).then((items) => {
      if (active) setFileReferences(items)
    }).catch(() => {
      if (active) setFileReferences([])
    })
    return () => {
      active = false
      controller.abort()
    }
  }, [mention?.query, form.workspaceId, form.targetKind, preferredSessionId, listFiles])
  const references: readonly ReferenceItem[] = mention === null
    ? []
    : [
        ...fileReferences.slice(0, 30).map(item => ({
          key: `file:${item.kind}:${item.path}`,
          path: item.path,
          directory: item.kind === 'directory',
        })),
        ...(sessionsProp ?? [])
          .filter(item => `${item.title ?? ''} ${item.id}`.toLowerCase().includes(mention.query.toLowerCase()))
          .slice(0, 20)
          .map(item => ({
            key: `session:${item.id}`,
            path: item.title ?? item.id,
            sessionId: item.id,
            ...(item.title === undefined ? {} : { title: item.title }),
          })),
      ]
  const insertReference = (item: ReferenceItem): void => {
    if (mention === null) return
    const label = item.sessionId === undefined
      ? formatFileReference(item.path, item.directory === true ? 'directory' : 'file', mention.quoted)
      : `@[${item.title ?? item.sessionId}](dsh-session:${encodeURIComponent(item.sessionId)})`
    if (label === undefined) return
    const next = form.prompt.slice(0, mention.start) + label + form.prompt.slice(caretRef.current)
    const caret = mention.start + label.length
    update({ prompt: next })
    queueMicrotask(() => { const el = promptRef.current; if (el !== null) { el.focus(); el.setSelectionRange(caret, caret); caretRef.current = caret } })
    setFileReferences([])
  }

  // 已经投递到用户会话的任务可以改走新建会话，但新建的任务不能反过来指向已有会话。
  const targetOptions: readonly { readonly value: 'new' | 'new_once' | 'session'; readonly label: string }[] = [
    { value: 'new', label: t('form.target.new') },
    { value: 'new_once', label: t('form.target.newOnce') },
    ...(original?.targetKind === 'session' ? [{ value: 'session' as const, label: t('form.target.session') }] : []),
  ]
  const sessionTarget = form.targetKind === 'session'
  const workspaceOptions: readonly WorkspaceOption[] = looksLikePath(form.workspaceId) && workspace === undefined
    ? [...workspaces, { id: form.workspaceId, title: form.workspaceId, path: form.workspaceId }]
    : workspaces
  const presetOptions = [
    { value: '', label: t('form.presetDefault') },
    ...presets.filter(option => option.broken === undefined).map(option => ({ value: option.id, label: option.name ?? option.id })),
  ]

  return (
    <div className="dsh-st-mask" role="presentation">
      <MenuHostProvider host={menuHost}>
      <form className="dsh-st-modal" onClick={event => event.stopPropagation()} onSubmit={handleSubmit}>
        <div className="dsh-st-modal-head">
          <div>
            <h2>{editing === true ? t('modal.edit') : t('modal.title')}</h2>
            <p>{t('form.subtitle')}</p>
          </div>
          <button type="button" className="dsh-st-icon" onClick={onClose} aria-label={t('form.cancel')}>×</button>
        </div>

        <label className="dsh-st-field">
          {t('form.name')}
          <input value={form.name} placeholder={t('form.namePlaceholder')} maxLength={120} onChange={event => update({ name: event.target.value })} />
        </label>

        <div className="dsh-st-field">
          {t('form.planTime')}
          <div className="dsh-st-inline">
            <MenuSelect
              value={form.scheduleKind}
              options={KINDS.map(kind => ({ value: kind, label: t(`form.${kind}`) }))}
              onChange={value => update({ scheduleKind: value })}
            />
            {form.scheduleKind === 'once' && (
              <>
                <input type="date" min={today} value={datePart} onChange={event => update({ onceAt: clampOnceAt(`${event.target.value}T${timePart}`) })} />
                <TimeSelect value={timePart} {...(minOnceTime === undefined ? {} : { minTime: minOnceTime })} onChange={value => update({ onceAt: clampOnceAt(`${datePart}T${value}`) })} />
              </>
            )}
            {form.scheduleKind === 'interval' && (
              <>
                <input className="is-narrow" type="number" min={1} value={form.everyMinutes} onChange={event => update({ everyMinutes: event.target.value })} />
                <span className="dsh-st-suffix">{t('form.minutesShort')}</span>
              </>
            )}
            {form.scheduleKind === 'hourly' && (
              <>
                <MenuSelect value={form.hourlyMinute} options={MINUTES.map(item => ({ value: item, label: item }))} onChange={value => update({ hourlyMinute: value })} />
                <span className="dsh-st-suffix">{t('form.minutesShort')}</span>
              </>
            )}
            {(form.scheduleKind === 'daily' || form.scheduleKind === 'weekly') && (
              <TimeSelect value={form.time} onChange={value => update({ time: value })} />
            )}
            {form.scheduleKind === 'monthly' && (
              <>
                <MenuSelect
                  value={form.monthDay}
                  options={Array.from({ length: 31 }, (_, index) => {
                    const day = String(index + 1)
                    return { value: day, label: t('form.monthDay', { day }) }
                  })}
                  onChange={value => update({ monthDay: value })}
                />
                <TimeSelect value={form.time} onChange={value => update({ time: value })} />
              </>
            )}
            {form.scheduleKind === 'custom' && (
              <>
                <input className="is-narrow" type="number" min={1} max={3650} value={form.customDays} onChange={event => update({ customDays: event.target.value })} />
                <span className="dsh-st-suffix">{t('form.daysShort')}</span>
                <TimeSelect value={form.time} onChange={value => update({ time: value })} />
              </>
            )}
          </div>
          {form.scheduleKind === 'raw' && (
            <>
              <textarea
                className="dsh-st-raw-rule"
                rows={2}
                spellCheck={false}
                value={form.rawText}
                placeholder={t('form.rawPlaceholder')}
                aria-label={t('form.raw')}
                onChange={event => update({ rawText: event.target.value, rawRule: event.target.value.includes('\n') ? 'rrule' : form.rawRule })}
              />
              <p className="dsh-st-field-hint">{t('form.rawHint')}</p>
            </>
          )}
        </div>

        {form.scheduleKind === 'weekly' && (
          <div className="dsh-st-weekdays">
            {WEEKDAYS.map(day => (
              <button
                key={day}
                type="button"
                className={form.weekdays.includes(day) ? 'is-on' : ''}
                onClick={() => update({
                  weekdays: form.weekdays.includes(day) ? form.weekdays.filter(value => value !== day) : [...form.weekdays, day],
                })}
              >
                {t(`day.${day}`)}
              </button>
            ))}
          </div>
        )}

        <div className="dsh-st-field">
          {t('form.target')}
          <MenuSelect value={form.targetKind} options={targetOptions} onChange={value => update({ targetKind: value })} />
        </div>

        <div className="dsh-st-field">
          <span>{t('form.prompt')}</span>
          <div className="dsh-st-prompt-card">
            <textarea ref={promptRef} value={form.prompt} placeholder={t('form.promptPlaceholder')} onChange={event => { rememberCaret(); update({ prompt: event.target.value })}} onSelect={rememberCaret} onClick={rememberCaret} onKeyUp={rememberCaret} />
            {references.length > 0 && mention !== null && <div className="dsh-st-reference-menu" role="listbox">
              {references.map(item => <button key={item.key} type="button" onMouseDown={event => event.preventDefault()} onClick={() => insertReference(item)}>
                <span>{item.sessionId === undefined ? (item.directory === true ? 'folder' : 'file') : 'session'}</span>
                <span>{item.sessionId === undefined ? (item.directory === true ? `${item.path}/` : item.path) : (item.title ?? item.sessionId)}</span>
              </button>)}
            </div>}
            <div className="dsh-st-composer">
              <div className="dsh-st-composer-left">
                {!sessionTarget && (
                  <>
                    <MenuPanel ghost up label={<><FolderIcon width={14} height={14} />{workspace?.title || (looksLikePath(form.workspaceId) ? form.workspaceId : t('form.workspaceDefault'))}</>}>
                      <MenuRow
                        icon={<FolderIcon width={14} height={14} />}
                        label={t('form.workspaceDefault')}
                        active={form.workspaceId === ''}
                        onClick={() => update({ workspaceId: '' })}
                      />
                      {workspaceOptions.map(item => (
                        <MenuRow
                          key={item.id}
                          icon={<FolderIcon width={14} height={14} />}
                          label={item.title}
                          hint={item.path}
                          active={item.id === form.workspaceId}
                          onClick={() => update({ workspaceId: item.id })}
                        />
                      ))}
                    </MenuPanel>
                    <MenuSelect
                      pill
                      up
                      icon={<PresetIcon width={14} height={14} />}
                      value={presetOptions.some(option => option.value === form.agentPreset) ? form.agentPreset : ''}
                      options={presetOptions}
                      onChange={value => update({ agentPreset: value })}
                    />
                  </>
                )}
              </div>
            </div>
          </div>
        </div>

        {validationError !== undefined && <p className="dsh-st-error">{validationError}</p>}
        <div className="dsh-st-modal-actions">
          <button type="button" className="dsh-st-btn" onClick={onClose} disabled={busy}>{t('form.cancel')}</button>
          <button type="submit" className="dsh-st-btn dsh-st-btn--primary" disabled={busy}>{t('modal.save')}</button>
        </div>
      </form>
      <div className="dsh-st-flyout-root" ref={setMenuHost} />
      </MenuHostProvider>
    </div>
  )
}

function TimeSelect({
  value,
  onChange,
  minTime,
}: {
  readonly value: string
  readonly onChange: (value: string) => void
  readonly minTime?: string
}): JSX.Element {
  const hour = value.slice(0, 2) || '09'
  const minute = value.slice(3, 5) || '00'
  const minHour = minTime?.slice(0, 2)
  const minMinute = minTime?.slice(3, 5)
  const hours = HOURS.filter(item => minHour === undefined || item >= minHour)
  const minutes = MINUTES.filter(item => minHour === undefined || hour > minHour || minMinute === undefined || item >= minMinute)
  return (
    <div className="dsh-st-time">
      <MenuSelect value={hour} options={hours.map(item => ({ value: item, label: item }))} onChange={next => onChange(`${next}:${minute}`)} />
      <span className="dsh-st-time-sep">:</span>
      <MenuSelect value={minute} options={minutes.map(item => ({ value: item, label: item }))} onChange={next => onChange(`${hour}:${next}`)} />
    </div>
  )
}

function localDateValue(now: Date): string {
  const offset = now.getTimezoneOffset() * 60_000
  return new Date(now.getTime() - offset).toISOString().slice(0, 10)
}

function localTimeValue(now: Date): string {
  const offset = now.getTimezoneOffset() * 60_000
  return new Date(now.getTime() - offset).toISOString().slice(11, 16)
}

function clampOnceAt(value: string): string {
  const selected = new Date(value)
  const now = new Date()
  if (!Number.isFinite(selected.getTime()) || selected.getTime() > now.getTime()) return value
  const next = new Date(now.getTime() + 60_000)
  next.setSeconds(0, 0)
  const offset = next.getTimezoneOffset() * 60_000
  return new Date(next.getTime() - offset).toISOString().slice(0, 16)
}

import { createElement, useLayoutEffect, useEffect, useRef, type ComponentType } from 'react'
import { MenuItemButton } from '@deepseek-ai/dsh-client-ui-primitives'
import { AutomationView } from './AutomationView.js'
import type { ClientContext, NativeSwitcherProps, SessionSelector, WorkspaceSelector, WorkspaceViewLike } from './contracts.js'
import type { RemoteResult } from './schedule-runtime.js'
import { createCreatedSessionRegistry, type KeyValueStorage } from './created-sessions.js'
import { ClockIcon } from './icons.js'
import { en, NS, zh } from './locales.js'
import {
  attachNativeTabRegistry,
  createNativeTabRegistry,
  findNativeTabRegistry,
  isForeignSidebarHost,
} from './native-tabs.js'
import { applyPrefillToDom, peekChatPrefill, subscribeChatPrefill, takeChatPrefill } from './prefill.js'
import type { AgentPresetOption, WorkspaceOption } from './protocol.js'
import { createReferenceFileLister } from './reference-files.js'
import { createScheduleRuntime } from './schedule-runtime.js'
import { NativeScheduleSessionList } from './native-session-list.js'
import { NativeScheduleShell } from './ScheduleRail.js'
import { ensureOpenScheduledSession, pickWrappableWorkspacesEntry, resolveArchiveSession, resolveOfficialTreeComponent } from './schedule-rail-model.js'
import { installStyles } from './styles.js'

export const name = 'dsh-automation-client'
export const inject = ['slots', 'locale', 'remote', 'remote.schedule', 'remoteAccess', 'workspaces', 'sessions', 'uiWorkspace']

/** 官方「自动化任务」面板在 `sidebar.panellist` 和 `main` 里的 id。 */
const OFFICIAL_PANEL_ID = 'schedules'
const HIDDEN_PANEL_ATTRIBUTE = 'data-dsh-automation-hidden-panel'

type MutableSlotEntry = {
  component?: ComponentType<any>
  options?: { id?: unknown; priority?: unknown }
}

type HostComponent = ComponentType<any> & {
  displayName?: string
  __dshNativeTabHost?: boolean
  __dshAutomationWrapped?: boolean
  __dshAutomationOriginal?: ComponentType<any>
}

function isSessionSelector(value: unknown): value is SessionSelector {
  return typeof value === 'function'
}

function isWorkspaceSelector(value: unknown): value is WorkspaceSelector {
  return typeof value === 'function'
}

function safeLocalStorage(): KeyValueStorage | undefined {
  try {
    return typeof window === 'undefined' ? undefined : window.localStorage
  } catch {
    return undefined
  }
}

function readWorkspaces(ctx: ClientContext): WorkspaceOption[] {
  let items: readonly WorkspaceViewLike[] = []
  try {
    items = ctx.workspaces?.list?.getSnapshot()?.items ?? []
  } catch {
    items = []
  }
  const options: WorkspaceOption[] = []
  for (const item of items) {
    const id = item.workspaceId ?? item.id
    const path = item.path ?? ''
    if (id === undefined || path === '') continue
    options.push({ id, title: item.title || path, path })
  }
  return options
}

/**
 * 官方「自动化任务」导航行的替身：以更低优先级遮蔽它在 `sidebar.panellist`
 * 里的那一格，挂载后把自己所在的行隐藏。侧栏仍然拥有这一行，「更多」菜单
 * 也照常列出官方页面，所以只是收起导航行，不是摘掉官方入口。
 */
function OfficialPanelRow({ size }: { readonly size?: number }): JSX.Element {
  const ref = useRef<HTMLSpanElement>(null)
  useLayoutEffect(() => {
    const element = ref.current
    if (element === null) return
    const row = element.closest('nav > div')
    if (row instanceof HTMLElement) {
      row.setAttribute(HIDDEN_PANEL_ATTRIBUTE, OFFICIAL_PANEL_ID)
      row.style.display = 'none'
    }
  }, [])
  return <span ref={ref} className="dsh-st-panel-cloaker"><ClockIcon width={size ?? 16} height={size ?? 16} /></span>
}

function SettingsSectionIcon({ size }: { readonly size?: number }): JSX.Element {
  return <ClockIcon width={size ?? 16} height={size ?? 16} />
}

type PresetRoster = RemoteResult<{ readonly presets: readonly AgentPresetOption[] }>

/**
 * Agent 预设名册是可选能力。它不在 inject 列表里，所以不能写
 * `ctx.remote.agentPresets`（Cordis 会拒绝读取未注入的服务属性），
 * 每次读取时用 `ctx.get` 现取；取不到就当作没有预设。
 */
function readPresetRoster(ctx: ClientContext): Promise<PresetRoster> {
  const roster = typeof ctx.get === 'function' ? ctx.get('remote.agentPresets') as { list(): Promise<PresetRoster> } | undefined : undefined
  if (roster === undefined) return Promise.resolve({ ok: false, error: { code: 'gateway/invocation-unavailable', message: 'agent presets unavailable' } })
  return roster.list()
}

export function apply(ctx: ClientContext): void {
  ctx.effect(() => installStyles(), 'dsh-automation: styles')
  ctx.effect(() => ctx.locale.register(NS, { zh, en }), 'dsh-automation: locale')
  const t = ctx.locale.bind(NS)
  const runtime = createScheduleRuntime({
    schedule: ctx.remote.schedule,
    presets: () => readPresetRoster(ctx),
    workspaces: () => readWorkspaces(ctx),
    registry: createCreatedSessionRegistry(safeLocalStorage()),
  })
  const listFiles = createReferenceFileLister(ctx)
  // 任务目录只在当前 Peer 可读时订阅；宿主在每次管理写入和投递后发出
  // `schedule/changed`，连接重置后重新读取。
  ctx.remoteAccess.whenAccess('schedule/catalog', function* () {
    yield ctx.remote.$on('schedule/changed', () => { void runtime.refresh().catch(() => undefined) })
    yield ctx.on('connection/reset', () => { void runtime.refresh().catch(() => undefined) })
    void runtime.refresh().catch(() => undefined)
  })
  const openSession = createScheduledSessionOpener(ctx)
  ctx.slots.inject('settings.section', () => ctx.slots.register({
    name: 'settings.section',
    id: 'scheduled-tasks',
    order: 28,
    locale: NS,
    label: () => t('tab'),
  }, function ScheduledTasksSettings(props: { close?: () => void }) {
    const sessions = Object.entries(ctx.sessions?.list?.getSnapshot().byId ?? {}).map(([id, value]) => {
      const item = value as { title?: string; displayTitle?: string }
      const title = item.title ?? item.displayTitle
      return { id, ...(title === undefined ? {} : { title }) }
    })
    return createElement(AutomationView, { t, runtime, openSession, sessions, listFiles, ...(props.close === undefined ? {} : { closeSettings: props.close }) })
  }))
  ctx.slots.inject('settings.section.icon', () => ctx.slots.register({
    name: 'settings.section.icon',
    id: 'scheduled-tasks',
    locale: NS,
  }, SettingsSectionIcon))
  ctx.slots.inject('sidebar.panellist', () => {
    let disposeShadow: (() => void) | undefined
    const sync = (): void => {
      // 必须读原始条目账本：`entriesOfSlot` 只返回遮蔽后的胜者，本插件自己的
      // priority -1 遮蔽项会把官方条目从结果里挤掉，误判官方已卸载后反复
      // 注册 / 注销，最终在微任务里死循环拖垮页面启动。
      const official = readRawSlotEntries(ctx, 'sidebar.panellist').some(isOfficialPanelEntry)
      if (official === (disposeShadow !== undefined)) return
      if (!official) {
        disposeShadow?.()
        disposeShadow = undefined
        return
      }
      try {
        disposeShadow = ctx.slots.register({
          name: 'sidebar.panellist',
          id: OFFICIAL_PANEL_ID,
          priority: -1,
          order: 10,
          locale: NS,
          label: () => t('panel.official'),
        }, OfficialPanelRow)
      } catch (error) {
        // 这一格已被别的插件以同样优先级遮蔽：官方入口保持对方的结果，
        // 不能让整条 sidebar.panellist 注入失败而拖垮本插件的其余注册。
        console.warn('[dsh-automation] 无法遮蔽官方「自动化任务」入口', error)
      }
    }
    sync()
    const unsub = typeof ctx.slots.subscribe === 'function' ? ctx.slots.subscribe('sidebar.panellist', sync) : () => undefined
    return () => { unsub(); disposeShadow?.() }
  })
  // DSH 0.3 的「更多」菜单只列出未固定的面板；官方「自动化任务」行被隐藏后，
  // 这里补一条等价入口，保证官方页面仍能从「更多」打开。
  ctx.slots.inject('sidebar.panellist.actions', () => {
    function OfficialPanelMenuAction(props: {
      readonly entries?: readonly { readonly id?: string }[]
      readonly onOpen?: (id: string) => void
      readonly onDismiss?: () => void
    }): JSX.Element | null {
      const hasOfficial = Array.isArray(props.entries) && props.entries.some(entry => entry.id === OFFICIAL_PANEL_ID)
      if (!hasOfficial || typeof props.onOpen !== 'function') return null
      return <MenuItemButton
        icon={<ClockIcon width={16} height={16} />}
        onSelect={() => {
          props.onDismiss?.()
          props.onOpen?.(OFFICIAL_PANEL_ID)
        }}
      >{t('panel.official')}</MenuItemButton>
    }
    return ctx.slots.register({
      name: 'sidebar.panellist.actions',
      id: 'dsh-automation-official-panel',
      order: -10,
      locale: NS,
    }, OfficialPanelMenuAction)
  })
  ctx.slots.inject('sidebar.workspaces', () => {
    let wrappedEntry: MutableSlotEntry | undefined
    let originalComp: ComponentType<any> | undefined
    let removeInsertedTab = (): void => undefined
    let wrapped = false
    let syncing = false
    let retryTimer: number | undefined
    const listenChannels = (listener: () => void) => ctx.slots.subscribe?.('sidebar.channels', listener) ?? (() => undefined)
    const stopRetry = (): void => {
      if (retryTimer !== undefined) {
        window.clearInterval(retryTimer)
        retryTimer = undefined
      }
    }
    const unwrap = (): void => {
      stopRetry()
      removeInsertedTab()
      removeInsertedTab = (): void => undefined
      if (wrappedEntry !== undefined && originalComp !== undefined) {
        try { wrappedEntry.component = originalComp } catch { /* ignore */ }
      }
      wrappedEntry = undefined
      originalComp = undefined
      wrapped = false
    }
    const insertScheduleTab = (entry: unknown, openSession?: (id: string) => void): boolean => {
      const registry = findNativeTabRegistry(entry)
      if (registry === undefined) return false
      if (registry.getTabs().some(item => item.id === 'schedule')) return true
      removeInsertedTab = registry.insert({
        id: 'schedule',
        label: t('sidebar.tab'),
        order: 30,
        matchSession: (sessionId) => runtime.source.getSnapshot().snapshot?.hiddenSessionIds.includes(sessionId) === true,
        render: (props) => {
          const hostOpen = typeof props.openSession === 'function'
            ? props.openSession as (id: string) => void
            : typeof props.open === 'function'
              ? props.open as (id: string) => void
              : openSession
          const opener = createScheduledSessionOpener(ctx, hostOpen)
          const archiveSession = resolveArchiveSession(ctx, props)
          return createElement(NativeScheduleSessionList, {
            t,
            runtime,
            listFiles,
            openSession: opener,
            ...(isSessionSelector(props.useSessions) ? { useSessions: props.useSessions } : {}),
            ...(isWorkspaceSelector(props.useWorkspaces) ? { useWorkspaces: props.useWorkspaces } : {}),
            ...(typeof props.renameSession === 'function' ? { renameSession: props.renameSession as any } : {}),
            ...(archiveSession === undefined ? {} : { archiveSession }),
            ...(typeof props.deleteSession === 'function' ? { deleteSession: props.deleteSession as any } : {}),
            ...(typeof props.forkSession === 'function' ? { forkSession: props.forkSession as any } : {}),
          })
        },
      })
      return true
    }
    const insertIntoKnownHosts = (): boolean => {
      const entries = readSlotEntries(ctx, 'sidebar.workspaces')
      for (const entry of entries) {
        const record = entry as { component?: unknown }
        if (insertScheduleTab(entry) || insertScheduleTab(record.component)) return true
      }
      return wrappedEntry !== undefined && insertScheduleTab(wrappedEntry)
    }
    const ensureScheduleTab = (): void => {
      if (insertIntoKnownHosts()) {
        stopRetry()
        return
      }
      if (retryTimer !== undefined) return
      let tries = 0
      retryTimer = window.setInterval(() => {
        tries += 1
        if (insertIntoKnownHosts() || tries >= 20) stopRetry()
      }, 250)
    }
    const sync = (): void => {
      if (syncing) return
      syncing = true
      try {
        const entries = readSlotEntries(ctx, 'sidebar.workspaces')
        const occupant = pickWrappableWorkspacesEntry(entries) as MutableSlotEntry | undefined
        const current = occupant?.component
        if (current !== undefined && isForeignSidebarHost(current)) {
          ensureScheduleTab()
          return
        }
        if (wrappedEntry?.component !== undefined && (wrappedEntry.component as HostComponent).__dshAutomationWrapped === true) {
          ensureScheduleTab()
          return
        }
        if (occupant?.component === undefined || wrapped) return
        const resolved = resolveOfficialTreeComponent(occupant.component)
        if (resolved === undefined) return
        originalComp = resolved as ComponentType<any>
        const registry = createNativeTabRegistry(originalComp)
        attachNativeTabRegistry(occupant, registry)
        function AutomationNativeWorkspaceShell(innerProps: NativeSwitcherProps): JSX.Element | null {
          const opener = createScheduledSessionOpener(ctx, innerProps.openSession ?? innerProps.open)
          const archiveSession = resolveArchiveSession(ctx, innerProps)
          return createElement(NativeScheduleShell, {
            t,
            runtime,
            listFiles,
            hostProps: innerProps as Record<string, unknown>,
            openSession: opener,
            ...(archiveSession === undefined ? {} : { archiveSession }),
            tabRegistry: registry,
            ...(innerProps.wide === undefined ? {} : { wide: innerProps.wide }),
            hasChannels: () => slotHasEntries(ctx, 'sidebar.channels'),
            subscribeChannels: listenChannels,
            ...(innerProps.useSessions === undefined ? {} : { useSessions: innerProps.useSessions }),
            ...(innerProps.useWorkspaces === undefined ? {} : { useWorkspaces: innerProps.useWorkspaces }),
            ...(innerProps.renderSlot === undefined ? {} : { renderSlot: innerProps.renderSlot }),
            ...(originalComp === undefined ? {} : { officialTree: originalComp }),
          })
        }
        const marked = AutomationNativeWorkspaceShell as HostComponent
        marked.displayName = 'AutomationNativeWorkspaceShell'
        marked.__dshNativeTabHost = true
        marked.__dshAutomationWrapped = true
        marked.__dshAutomationOriginal = originalComp
        attachNativeTabRegistry(marked, registry)
        occupant.component = marked
        wrappedEntry = occupant
        wrapped = true
        ensureScheduleTab()
      } catch (error) {
        console.warn('[dsh-automation] 包裹官方任务树失败', error)
      } finally {
        syncing = false
      }
    }
    sync()
    const unsub = typeof ctx.slots.subscribe === 'function' ? ctx.slots.subscribe('sidebar.workspaces', sync) : () => undefined
    ensureScheduleTab()
    return () => { unsub(); unwrap() }
  })
  ctx.slots.inject('conversation.input.left', () => ctx.slots.register({
    name: 'conversation.input.left',
    id: 'dsh-automation-prefill',
    order: 80,
    locale: NS,
  }, PrefillBridge))
}

function createScheduledSessionOpener(
  ctx: ClientContext,
  hostOpen?: (sessionId: string) => void,
): (sessionId: string) => void {
  const openRuntime = typeof ctx.uiWorkspace?.openSession === 'function'
    ? (id: string) => { ctx.uiWorkspace!.openSession!(id) }
    : typeof ctx.sessions?.open === 'function'
      ? (id: string) => { ctx.sessions!.open!(id) }
      : undefined
  return (sessionId) => {
    void ensureOpenScheduledSession({
      id: sessionId,
      listed: (id) => {
        const snap = ctx.sessions?.list?.getSnapshot()
        return snap?.byId?.[id] !== undefined || (snap?.ids ?? []).some(item => item === id)
      },
      ...(ctx.sessions?.refresh === undefined ? {} : { refresh: () => ctx.sessions!.refresh!() }),
      open: (id) => {
        if (openRuntime !== undefined) openRuntime(id)
        else hostOpen?.(id)
      },
    })
  }
}
function PrefillBridge(props: { inputActions?: { setDraft(text: string): void } }): null {
  useEffect(() => {
    const applyPrefill = (text: string | null): void => {
      if (text === null || text === '') return
      if (props.inputActions !== undefined) {
        props.inputActions.setDraft(text)
        takeChatPrefill()
        return
      }
      if (applyPrefillToDom(text)) takeChatPrefill()
    }
    applyPrefill(peekChatPrefill())
    return subscribeChatPrefill(applyPrefill)
  }, [props.inputActions])
  return null
}

/** 遮蔽后每格胜出的条目；用于决定要包裹哪个 `sidebar.workspaces` 占位者。 */
function readSlotEntries(ctx: ClientContext, name: string): readonly unknown[] {
  try {
    const read = ctx.slots.entriesOfSlot ?? ctx.slots.entries
    return read?.call(ctx.slots, name) ?? []
  } catch {
    return []
  }
}

/** 原始注册账本，包含被更低优先级遮蔽的条目；用于探测官方入口是否仍然存在。 */
function readRawSlotEntries(ctx: ClientContext, name: string): readonly unknown[] {
  try {
    const read = ctx.slots.entries ?? ctx.slots.entriesOfSlot
    return read?.call(ctx.slots, name) ?? []
  } catch {
    return []
  }
}

function slotHasEntries(ctx: ClientContext, name: string): boolean {
  return readRawSlotEntries(ctx, name).length > 0
}

/** 官方注册的那一格（优先级 0）；本插件自己的遮蔽项优先级为 -1，不算数。 */
function isOfficialPanelEntry(entry: unknown): boolean {
  const record = entry as { options?: { id?: unknown; priority?: unknown } } | undefined
  return record?.options?.id === OFFICIAL_PANEL_ID && (record.options.priority ?? 0) === 0
}

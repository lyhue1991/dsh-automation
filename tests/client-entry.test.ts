import assert from 'node:assert/strict'
import test from 'node:test'
import type { ComponentType } from 'react'
import type { SlotRegisterOptions } from '../src/client/contracts.ts'
import { apply } from '../src/client/index.tsx'

type Registered = { options: SlotRegisterOptions; component: ComponentType<any> }

const TRIGGERED = ['settings.section', 'settings.section.icon', 'sidebar.panellist', 'sidebar.panellist.actions']

function createContext(input: { readonly officialPanel?: boolean } = {}) {
  const entries: Registered[] = []
  const listeners = new Map<string, () => void>()
  const access: string[] = []
  let catalogReads = 0
  const officialEntry = { options: { id: 'schedules', order: 10 }, component: () => null }
  const slotEntries = new Map<string, unknown[]>([['sidebar.panellist', input.officialPanel === false ? [] : [officialEntry]]])
  let rosterReads = 0
  const ctx = {
    // 测试环境没有 DOM：样式等 effect 只登记，不执行工厂。
    effect: () => () => undefined,
    get: (name: string) => {
      // Agent 预设名册是可选 Remote：只能经 ctx.get 读取，不能直接访问 ctx.remote.agentPresets。
      rosterReads += 1
      return name === 'remote.agentPresets' ? { list: async () => ({ ok: true, value: { presets: [{ id: 'standard', name: 'Standard' }] } }) } : undefined
    },
    on: (name: string, listener: () => void) => { listeners.set(name, listener); return () => undefined },
    remote: {
      $on: (name: string, listener: () => void) => { listeners.set(name, listener); return () => undefined },
      schedule: {
        catalog: async () => { catalogReads += 1; return { ok: true, value: [] } },
        history: async () => ({ ok: true, value: { id: 'x', records: [], earlierRecordsUnavailable: false, earlierRecordsPruned: false, retention: { days: 30, records: 200 } } }),
        create: async () => ({ ok: true, value: {} }),
        edit: async () => ({ ok: true, value: {} }),
        run: async () => ({ ok: true, value: {} }),
      },
    },
    remoteAccess: {
      whenAccess: (action: string, callback: () => unknown) => {
        access.push(action)
        // 宿主对 owner 立即放行：这里同样立即执行回调。
        const effect = callback() as Generator<() => void> | (() => void)
        if (typeof effect === 'function') effect()
        else for (const dispose of effect) dispose()
        return () => undefined
      },
    },
    workspaces: { list: { getSnapshot: () => ({ items: [{ workspaceId: 'ws-1', title: 'Demo', path: '/demo' }] }) } },
    sessions: { list: { getSnapshot: () => ({ byId: {} }) }, refresh: async () => undefined },
    uiWorkspace: {},
    locale: { bind: () => (key: string) => key },
    slots: {
      inject(name: string, register: () => unknown) {
        if (TRIGGERED.includes(name)) register()
      },
      register(options: SlotRegisterOptions, component: ComponentType<any>) {
        entries.push({ options, component })
        return () => undefined
      },
      entriesOfSlot: (name: string) => slotEntries.get(name) ?? [],
      subscribe: () => () => undefined,
    },
  }
  return { ctx, entries, listeners, access, catalogReads: () => catalogReads, rosterReads: () => rosterReads, slotEntries }
}

test('入口只在官方有「自动化任务」行时遮蔽它，并且用更低的优先级', () => {
  const { ctx, entries } = createContext()
  apply(ctx as never)
  const shadow = entries.filter(entry => entry.options.name === 'sidebar.panellist')
  assert.equal(shadow.length, 1)
  assert.equal(shadow[0]?.options.id, 'schedules')
  assert.equal(shadow[0]?.options.priority, -1)
  // 不注册自己的全局面板，也不碰官方的 main 面板。
  assert.equal(entries.some(entry => entry.options.name === 'main'), false)
  assert.equal(entries.filter(entry => entry.options.name === 'settings.section').length, 1)
  assert.equal(entries.find(entry => entry.options.name === 'settings.section')?.options.id, 'scheduled-tasks')
  // 设置页图标走官方 settings.section.icon 槽位，而不是改写宿主 DOM。
  const icon = entries.find(entry => entry.options.name === 'settings.section.icon')
  assert.equal(icon?.options.id, 'scheduled-tasks')
  // DSH 0.3 的「更多」菜单只列未固定项，额外补一条打开官方页面的入口。
  const more = entries.find(entry => entry.options.name === 'sidebar.panellist.actions')
  assert.equal(more?.options.id, 'dsh-automation-official-panel')
})

test('没有安装官方 ui-schedule 时不注册遮蔽项', () => {
  const { ctx, entries } = createContext({ officialPanel: false })
  apply(ctx as never)
  assert.equal(entries.some(entry => entry.options.name === 'sidebar.panellist'), false)
})

test('拿到目录读取权限后订阅 schedule/changed 并立即读取一次', async () => {
  const { ctx, listeners, access, catalogReads, rosterReads } = createContext()
  apply(ctx as never)
  assert.deepEqual(access, ['schedule/catalog'])
  assert.equal(catalogReads(), 1)
  assert.doesNotMatch(String(apply), /ctx\.remote\.agentPresets/)
  assert.equal(typeof listeners.get('schedule/changed'), 'function')
  assert.equal(typeof listeners.get('connection/reset'), 'function')
  // 等首次读取落定后再模拟变更；进行中的读取会被合并而不是重复请求。
  await new Promise(resolve => setTimeout(resolve, 0))
  assert.equal(catalogReads(), 1)
  // 名册在首次读取快照时经 ctx.get 现取一次，之后沿用缓存。
  assert.equal(rosterReads(), 1)
  listeners.get('schedule/changed')?.()
  await new Promise(resolve => setTimeout(resolve, 0))
  assert.equal(catalogReads(), 2)
  listeners.get('connection/reset')?.()
  await new Promise(resolve => setTimeout(resolve, 0))
  assert.equal(catalogReads(), 3)
  assert.equal(rosterReads(), 1)
})

/**
 * 按官方 `SlotRegistry` 的语义模拟 `sidebar.panellist` 这个 list slot：
 * 同 id 按 priority 升序遮蔽，`entriesOfSlot` 只返回每格胜者，
 * 注册 / 注销通过微任务通知订阅者。旧实现在这种语义下会无限互斥注销。
 */
function createRealisticSlotContext(input: { readonly officialPanel?: boolean } = {}) {
  type LiveEntry = { options: SlotRegisterOptions; component: ComponentType<any>; live: boolean }
  const raw = new Map<string, LiveEntry[]>()
  const listeners = new Map<string, Set<() => void>>()
  let notifications = 0
  let registerCalls = 0
  let disposeCalls = 0
  let notifiedStopped = false
  const sortEntries = (name: string): LiveEntry[] => {
    const list = (raw.get(name) ?? []).slice()
    list.sort((a, b) => ((a.options.priority ?? 0) - (b.options.priority ?? 0)) || ((a.options.order ?? 0) - (b.options.order ?? 0)))
    return list
  }
  const winners = (name: string): LiveEntry[] => {
    const seen = new Set<string | undefined>()
    const out: LiveEntry[] = []
    for (const entry of sortEntries(name)) {
      const cell = entry.options.id
      if (seen.has(cell)) continue
      seen.add(cell)
      out.push(entry)
    }
    return out
  }
  const notify = (name: string): void => {
    if (notifiedStopped) return
    notifications += 1
    if (notifications > 200) {
      notifiedStopped = true
      return
    }
    queueMicrotask(() => {
      for (const listener of [...(listeners.get(name) ?? [])]) listener()
    })
  }
  const addEntry = (options: SlotRegisterOptions, component: ComponentType<any>): () => void => {
    const name = options.name
    const live = sortEntries(name)
    const clash = live.find(entry => entry.options.id === options.id && (entry.options.priority ?? 0) === (options.priority ?? 0))
    if (clash !== undefined) throw new Error(`list slot "${name}" already has an entry with id "${options.id}" at this priority`)
    const entry: LiveEntry = { options, component, live: true }
    raw.set(name, [...(raw.get(name) ?? []), entry])
    notify(name)
    let disposed = false
    return () => {
      if (disposed) return
      disposed = true
      disposeCalls += 1
      entry.live = false
      raw.set(name, (raw.get(name) ?? []).filter(item => item !== entry))
      notify(name)
    }
  }
  const ctx = {
    effect: () => () => undefined,
    get: () => undefined,
    on: () => () => undefined,
    remote: {
      $on: () => () => undefined,
      schedule: {
        catalog: async () => ({ ok: true, value: [] }),
        history: async () => ({ ok: true, value: { id: 'x', records: [], earlierRecordsUnavailable: false, earlierRecordsPruned: false, retention: { days: 30, records: 200 } } }),
        create: async () => ({ ok: true, value: {} }),
        edit: async () => ({ ok: true, value: {} }),
        run: async () => ({ ok: true, value: {} }),
      },
    },
    remoteAccess: {
      whenAccess: (_action: string, callback: () => unknown) => {
        const effect = callback() as Generator<() => void> | (() => void)
        if (typeof effect === 'function') effect()
        else for (const dispose of effect) dispose()
        return () => undefined
      },
    },
    workspaces: { list: { getSnapshot: () => ({ items: [] }) } },
    sessions: { list: { getSnapshot: () => ({ byId: {} }) } },
    uiWorkspace: {},
    locale: { bind: () => (key: string) => key },
    slots: {
      inject(name: string, callback: () => unknown) {
        if (name === 'settings.section' || name === 'settings.section.icon' || name === 'sidebar.panellist' || name === 'sidebar.panellist.actions') callback()
      },
      register(options: SlotRegisterOptions, component: ComponentType<any>) {
        if (options.name === 'sidebar.panellist') registerCalls += 1
        return addEntry(options, component)
      },
      entries: (name: string) => sortEntries(name),
      entriesOfSlot: (name: string) => winners(name),
      subscribe: (name: string, listener: () => void) => {
        const set = listeners.get(name) ?? new Set<() => void>()
        set.add(listener)
        listeners.set(name, set)
        return () => { set.delete(listener) }
      },
    },
  }
  return {
    ctx,
    registerCalls: () => registerCalls,
    disposeCalls: () => disposeCalls,
    notifications: () => notifications,
    addOfficial: () => addEntry({ name: 'sidebar.panellist', id: 'schedules', order: 10 } as SlotRegisterOptions, () => null),
  }
}

test('遮蔽官方入口后不会因 entriesOfSlot 只返回胜者而反复注册注销', async () => {
  const realistic = createRealisticSlotContext()
  realistic.addOfficial()
  apply(realistic.ctx as never)
  await new Promise(resolve => setTimeout(resolve, 0))
  await new Promise(resolve => setTimeout(resolve, 0))
  assert.equal(realistic.registerCalls(), 1)
  assert.equal(realistic.disposeCalls(), 0)
  assert.ok(realistic.notifications() < 10)
})

test('官方入口晚于本插件注册时仍会在出现后遮蔽一次', async () => {
  const realistic = createRealisticSlotContext()
  apply(realistic.ctx as never)
  await new Promise(resolve => setTimeout(resolve, 0))
  assert.equal(realistic.registerCalls(), 0)
  realistic.addOfficial()
  await new Promise(resolve => setTimeout(resolve, 0))
  await new Promise(resolve => setTimeout(resolve, 0))
  assert.equal(realistic.registerCalls(), 1)
  assert.equal(realistic.disposeCalls(), 0)
})

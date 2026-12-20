/**
 * 记住 `new_once` 目标预留的会话 id。官方在首次投递后会把目标改写成
 * `session`，此时已经分不清它是「定时任务创建的会话」还是用户自己的会话；
 * 这份客户端记录让这类会话在页面重载后仍然只出现在「定时任务」页签里。
 */

export const CREATED_SESSIONS_STORAGE_KEY = 'dsh-automation.schedule-created-sessions'

export interface KeyValueStorage {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
}

export interface CreatedSessionRegistry {
  /** 某个任务创建的会话 id；没有记录时返回 undefined。 */
  get(taskId: string): string | undefined
  remember(taskId: string, sessionId: string): void
  /** 丢弃已经不存在的任务，避免记录无限增长。 */
  retain(taskIds: readonly string[]): void
}

type CreatedSessionMap = Readonly<Record<string, string>>

export function parseCreatedSessions(raw: string | null): CreatedSessionMap {
  if (raw === null || raw.trim() === '') return {}
  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    return {}
  }
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) return {}
  const result: Record<string, string> = {}
  for (const [taskId, sessionId] of Object.entries(parsed as Record<string, unknown>)) {
    if (taskId === '' || typeof sessionId !== 'string' || sessionId === '') continue
    result[taskId] = sessionId
  }
  return result
}

export function serializeCreatedSessions(map: CreatedSessionMap): string {
  return JSON.stringify(map)
}

export function createCreatedSessionRegistry(storage: KeyValueStorage | undefined): CreatedSessionRegistry {
  let map = readInitial(storage)
  function readInitial(source: KeyValueStorage | undefined): CreatedSessionMap {
    try {
      return parseCreatedSessions(source?.getItem(CREATED_SESSIONS_STORAGE_KEY) ?? null)
    } catch {
      return {}
    }
  }
  const write = (): void => {
    try {
      storage?.setItem(CREATED_SESSIONS_STORAGE_KEY, serializeCreatedSessions(map))
    } catch {
      // 隐私模式或禁用存储时只保留内存记录。
    }
  }
  return {
    get: taskId => map[taskId],
    remember(taskId, sessionId) {
      if (map[taskId] === sessionId) return
      map = { ...map, [taskId]: sessionId }
      write()
    },
    retain(taskIds) {
      const keep = new Set(taskIds)
      if (Object.keys(map).every(taskId => keep.has(taskId))) return
      map = Object.fromEntries(Object.entries(map).filter(([taskId]) => keep.has(taskId)))
      write()
    },
  }
}

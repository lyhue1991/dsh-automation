import assert from 'node:assert/strict'
import test from 'node:test'
import {
  CREATED_SESSIONS_STORAGE_KEY,
  createCreatedSessionRegistry,
  parseCreatedSessions,
  serializeCreatedSessions,
  type KeyValueStorage,
} from '../src/client/created-sessions.ts'

function memoryStorage(initial: Record<string, string> = {}): KeyValueStorage & { readonly data: Map<string, string> } {
  const data = new Map(Object.entries(initial))
  return {
    data,
    getItem: key => data.get(key) ?? null,
    setItem: (key, value) => { data.set(key, value) },
  }
}

test('解析记录时忽略损坏或不合规的内容', () => {
  assert.deepEqual(parseCreatedSessions(null), {})
  assert.deepEqual(parseCreatedSessions('   '), {})
  assert.deepEqual(parseCreatedSessions('{broken'), {})
  assert.deepEqual(parseCreatedSessions('[1,2]'), {})
  assert.deepEqual(parseCreatedSessions('{"a":"session-a","b":123,"":"session-x","c":""}'), { a: 'session-a' })
})

test('记住 new_once 预留的会话并写回存储', () => {
  const storage = memoryStorage()
  const registry = createCreatedSessionRegistry(storage)
  assert.equal(registry.get('schedule-1'), undefined)
  registry.remember('schedule-1', 'session-once')
  registry.remember('schedule-1', 'session-once')
  assert.equal(registry.get('schedule-1'), 'session-once')
  assert.deepEqual(parseCreatedSessions(storage.getItem(CREATED_SESSIONS_STORAGE_KEY)), { 'schedule-1': 'session-once' })
  // 同一份存储重新打开后记录仍在。
  assert.equal(createCreatedSessionRegistry(storage).get('schedule-1'), 'session-once')
  assert.equal(serializeCreatedSessions({ a: 'b' }), '{"a":"b"}')
})

test('任务删除后丢弃对应记录，没有变化时不写存储', () => {
  const writes: number[] = []
  const storage = memoryStorage({ [CREATED_SESSIONS_STORAGE_KEY]: '{"a":"session-a","b":"session-b"}' })
  const setItem = storage.setItem
  storage.setItem = (key, value) => { writes.push(value.length); setItem(key, value) }
  const registry = createCreatedSessionRegistry(storage)
  registry.retain(['a', 'b', 'c'])
  assert.equal(writes.length, 0)
  registry.retain(['a'])
  assert.equal(writes.length, 1)
  assert.equal(registry.get('b'), undefined)
  assert.equal(registry.get('a'), 'session-a')
})

test('没有存储或存储不可用时只保留内存记录', () => {
  const memory = createCreatedSessionRegistry(undefined)
  memory.remember('schedule-1', 'session-once')
  assert.equal(memory.get('schedule-1'), 'session-once')

  const broken = createCreatedSessionRegistry({
    getItem: () => { throw new Error('denied') },
    setItem: () => { throw new Error('denied') },
  })
  broken.remember('schedule-1', 'session-once')
  assert.equal(broken.get('schedule-1'), 'session-once')
})

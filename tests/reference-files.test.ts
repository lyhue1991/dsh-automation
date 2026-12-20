import assert from 'node:assert/strict'
import test from 'node:test'
import {
  activeMentionToken,
  createReferenceFileLister,
  formatFileReference,
  resolveReferenceTarget,
} from '../src/client/reference-files.ts'

test('@ mention 词法支持普通与带引号路径', () => {
  assert.deepEqual(activeMentionToken('检查 @src/cl', '检查 @src/cl'.length), { query: 'src/cl', start: 3, quoted: false })
  assert.deepEqual(activeMentionToken('检查 @"my folder/fi', '检查 @"my folder/fi'.length), { query: 'my folder/fi', start: 3, quoted: true })
  assert.equal(activeMentionToken('mail@example.com', 'mail@example.com'.length), null)
  assert.deepEqual(activeMentionToken('@', 1), { query: '', start: 0, quoted: false })
})

test('文件 / 目录 mention 按共享语法加引号和目录斜杠', () => {
  assert.equal(formatFileReference('src/client/index.tsx', 'file'), '@src/client/index.tsx')
  assert.equal(formatFileReference('src/client', 'directory'), '@src/client/')
  assert.equal(formatFileReference('my notes/a.md', 'file'), '@"my notes/a.md"')
  assert.equal(formatFileReference('my notes', 'directory'), '@"my notes/')
  assert.equal(formatFileReference('bad\npath', 'file'), undefined)
})

test('按所选工作区选择对应会话作为文件搜索根', () => {
  const ctx = {
    workspaces: {
      list: {
        getSnapshot: () => ({
          items: [
            { workspaceId: 'ws-a', path: '/repo/a', title: 'A', sessionIds: ['s-a'] },
            { workspaceId: 'ws-b', path: '/repo/b', title: 'B', sessionIds: ['missing'] },
          ],
        }),
      },
    },
    sessions: {
      list: {
        getSnapshot: () => ({
          byId: {
            's-a': { cwd: '/repo/a', origin: 'user' },
            's-b': { cwd: '/repo/b', origin: 'user' },
          },
        }),
      },
    },
  }
  assert.deepEqual(resolveReferenceTarget(ctx as never, { workspaceId: 'ws-a', query: '' }), { sessionId: 's-a', rootPath: '/repo/a' })
  // workspace.sessionIds 里没有现存会话时按 cwd 回退。
  assert.deepEqual(resolveReferenceTarget(ctx as never, { workspaceId: 'ws-b', query: '' }), { sessionId: 's-b', rootPath: '/repo/b' })
  // 编辑投递到已有会话的任务时优先用目标会话。
  assert.deepEqual(resolveReferenceTarget(ctx as never, { workspaceId: '', query: '', sessionId: 's-b' }), { sessionId: 's-b', rootPath: '/repo/b' })
  assert.deepEqual(resolveReferenceTarget(ctx as never, { workspaceId: '/repo/c', query: '' }), undefined)
})

test('通过官方 workspaceFiles.list / search 列出并搜索所选目录', async () => {
  const calls: unknown[] = []
  const ctx = {
    get: (name: string) => name === 'remote.workspaceFiles' ? {
      list: async (sessionId: string, path: string) => {
        calls.push(['list', sessionId, path])
        return { ok: true, value: { entries: [{ name: '.git', type: 'directory' }, { name: 'src', type: 'directory' }, { name: 'README.md', type: 'file' }, { name: 'socket', type: 'other' }] } }
      },
      search: async (sessionId: string, request: { query: string }) => {
        calls.push(['search', sessionId, request])
        return { ok: true, value: { matches: [{ path: 'src/client/index.tsx', type: 'file' }, { path: 'src', type: 'directory' }, { path: 'src/client/index.tsx', type: 'file' }, { path: 'pipe', type: 'other' }] } }
      },
    } : undefined,
    workspaces: { list: { getSnapshot: () => ({ items: [{ workspaceId: 'ws-a', path: '/repo/a', sessionIds: ['s-a'] }] }) } },
    sessions: { list: { getSnapshot: () => ({ byId: { 's-a': { cwd: '/repo/a' } } }) } },
  }
  const list = createReferenceFileLister(ctx as never)
  assert.deepEqual(await list({ workspaceId: 'ws-a', query: '' }), [
    { path: 'src', kind: 'directory' },
    { path: 'README.md', kind: 'file' },
  ])
  assert.deepEqual(calls[0], ['list', 's-a', '/repo/a'])
  assert.deepEqual(await list({ workspaceId: 'ws-a', query: 'src/cl' }), [
    { path: 'src/client/index.tsx', kind: 'file' },
    { path: 'src', kind: 'directory' },
  ])
  assert.deepEqual(calls[1], ['search', 's-a', { query: 'src/cl', excludedPaths: [], includeHidden: false, respectGitignore: true }])
  // 没有官方 Remote 时静默为空，不影响会话候选。
  const withoutRemote = createReferenceFileLister({ ...ctx, get: () => undefined } as never)
  assert.deepEqual(await withoutRemote({ workspaceId: 'ws-a', query: '' }), [])
})

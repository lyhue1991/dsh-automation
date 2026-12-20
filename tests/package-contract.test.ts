import assert from 'node:assert/strict'
import { access, readFile } from 'node:fs/promises'
import test from 'node:test'

interface PackageManifest {
  name?: string
  version?: string
  description?: string
  exports?: Record<string, { default?: string } | string>
  files?: string[]
  peerDependencies?: Record<string, string>
  peerDependenciesMeta?: Record<string, { optional?: boolean }>
  scripts?: Record<string, string>
  engines?: { node?: string; dsh?: string }
  dependencies?: Record<string, string>
  dsh?: {
    bundle?: { patch?: string }
    client?: { platform?: string; inject?: string[] }
  }
}

const root = new URL('../', import.meta.url)

test('包是只含前端的 DSH bundle：不禁用官方 schedule，也不带 Host 依赖', async () => {
  const manifest = JSON.parse(
    await readFile(new URL('package.json', root), 'utf8'),
  ) as PackageManifest

  assert.equal(manifest.name, '@lyhue1991/dsh-automation')
  assert.equal(manifest.dsh?.bundle?.patch, './cordis.patch.yml')
  assert.equal(manifest.dsh?.client?.platform, 'web')
  assert.deepEqual(manifest.dsh?.client?.inject, [
    '@deepseek-ai/dsh-api-remotes',
    '@deepseek-ai/dsh-api-session-controller',
    '@deepseek-ai/dsh-api-workspace-controller',
    '@deepseek-ai/dsh-client-connection',
    '@deepseek-ai/dsh-client-locale',
    '@deepseek-ai/dsh-client-ui-layout',
    '@deepseek-ai/dsh-client-ui-sidebar',
    '@deepseek-ai/dsh-client-ui-sidebar-right',
    '@deepseek-ai/dsh-client-ui-workspace',
    '@deepseek-ai/dsh-client-ui-primitives',
    '@deepseek-ai/dsh-client-ui-settings',
    '@deepseek-ai/dsh-client-ui-conversation',
  ])
  assert.deepEqual(manifest.exports?.['./client'], {
    types: './lib/types/client/index.d.ts',
    default: './lib/client.js',
  })
  assert.ok(manifest.files?.includes('lib'))
  assert.ok(manifest.files?.includes('cordis.patch.yml'))
  assert.equal(manifest.scripts?.prepare, undefined)
  // 只支持 DSH 0.3.x：engines.dsh 是唯一裁决者。
  assert.equal(manifest.engines?.dsh, '^0.3.0-rc.4')
  // 不再依赖任何 Host 侧实现包。
  for (const removed of ['@deepseek-ai/dsh-agent', '@deepseek-ai/dsh-llm', '@deepseek-ai/dsh-session', '@deepseek-ai/dsh-storage-domain', '@deepseek-ai/dsh-tools', '@deepseek-ai/dsh-user-approval', '@deepseek-ai/dsh-workspace', '@deepseek-ai/dsh-permission-presets']) {
    assert.equal(manifest.peerDependencies?.[removed], undefined, `${removed} 不应再出现在 peerDependencies`)
  }
  assert.equal(manifest.peerDependencies?.['@deepseek-ai/dsh-schedule'], '>=0.3.0-rc.4 <0.4.0')
  assert.deepEqual(Object.keys(manifest.dependencies ?? {}), [])
  assert.equal(manifest.peerDependencies?.react, '^18.2.0')
  assert.deepEqual(manifest.peerDependenciesMeta?.react, { optional: true })
  assert.deepEqual(manifest.peerDependenciesMeta?.['react-dom'], { optional: true })

  const patch = await readFile(new URL('cordis.patch.yml', root), 'utf8')
  assert.match(patch, /^\s*- insert:\s*$/m)
  assert.match(patch, /^\s*- id: dsh-automation\s*$/m)
  assert.match(patch, /^\s*name: ['"]@lyhue1991\/dsh-automation['"]\s*$/m)
  assert.doesNotMatch(patch, /^- id: (schedule|ui-schedule)$/m)
  assert.doesNotMatch(patch, /disabled:\s*true/)

  await Promise.all([
    access(new URL('lib/index.js', root)),
    access(new URL('lib/client.js', root)),
    access(new URL('lib/types/index.d.ts', root)),
    access(new URL('lib/types/client/index.d.ts', root)),
  ])
  const clientBundle = await readFile(new URL('lib/client.js', root), 'utf8')
  assert.match(clientBundle, /window\.__ModuleLoader__\.load\(/)
  assert.match(clientBundle, /@lyhue1991\/dsh-automation/)
  // 官方类型只用于编译，不应把 @deepseek-ai/dsh-schedule 打进浏览器包。
  assert.doesNotMatch(clientBundle, /require\(["']@deepseek-ai\/dsh-schedule/)
  const hostSource = await readFile(new URL('src/index.ts', root), 'utf8')
  assert.match(hostSource, /export function apply\(\): void \{\}/)
  assert.doesNotMatch(hostSource, /AutomationService|registerAutomationRpc|registerAutomationTools/)
})

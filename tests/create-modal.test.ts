import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'

const read = (path: string): string => readFileSync(new URL(`../src/client/${path}`, import.meta.url), 'utf8')

test('新建弹窗点遮罩不能关闭，只能取消或 ESC', () => {
  const modal = read('create-modal.tsx')
  assert.match(modal, /<div className="dsh-st-mask" role="presentation">/)
  assert.match(modal, /<form className="dsh-st-modal" onClick=\{event => event\.stopPropagation\(\)\}/)
  assert.match(modal, /if \(event\.key !== 'Escape'\) return/)
  assert.doesNotMatch(modal, /onClick=\{onClose\}>\s*<MenuHostProvider|mask[\s\S]{0,80}onClick=\{onClose\}/)
})

test('任务表单的 @ 补全同时接入所选工作区的文件候选', () => {
  const modal = read('create-modal.tsx')
  assert.match(modal, /listFiles/)
  assert.match(modal, /activeMentionToken/)
  assert.match(modal, /formatFileReference/)
  assert.match(modal, /dsh-st-reference-menu/)
  assert.match(modal, /item\.directory === true \? 'folder' : 'file'/)
  const refs = read('reference-files.ts')
  assert.match(refs, /remote\.workspaceFiles/)
  assert.match(refs, /remote\.search\(target\.sessionId, \{/)
  assert.doesNotMatch(refs, /\/dsh-automation/)
})

test('表单只提供官方 Schedule 能兑现的选项：不再出现权限边界、模型和技能', () => {
  const modal = read('create-modal.tsx')
  assert.doesNotMatch(modal, /RiskConfirmation|permission|ModelPicker|modelT|skills/)
  // 执行位置、宿主默认目录、宿主默认预设都是官方请求里真实存在的取值。
  assert.match(modal, /t\('form\.target\.new'\)/)
  assert.match(modal, /t\('form\.target\.newOnce'\)/)
  assert.match(modal, /original\?\.targetKind === 'session'/)
  assert.match(modal, /t\('form\.workspaceDefault'\)/)
  assert.match(modal, /t\('form\.presetDefault'\)/)
  // 看不懂的 Cron / RRULE 以原文保留，由用户决定是否改写。
  assert.match(modal, /form\.scheduleKind === 'raw'/)
  assert.match(modal, /scheduleErrorMessage\(caught, t\)/)
})

test('下拉浮层在弹窗宿主里仍然可点击', () => {
  const styles = read('styles.ts')
  assert.match(styles, /\.dsh-st-flyout-root \.dsh-st-select-menu,\.dsh-st-flyout-root \.dsh-st-model-select-menu\{pointer-events:auto\}/)
})

test('删除任务必须先显示确认对话框', () => {
  const view = read('native-session-list.tsx')
  const confirmation = read('delete-confirmation.tsx')
  assert.match(view, /setDeleteTaskTarget\(group\.automation\)/)
  assert.match(view, /<DeleteConfirmation/)
  assert.match(confirmation, /role="alertdialog"/)
  assert.match(confirmation, /card\.confirmDelete/)
  assert.match(confirmation, /card\.confirmDeleteHint/)
  assert.match(confirmation, /card\.confirm/)
})

test('侧栏都通过官方 Remote 写入，不再调用插件私有 RPC', () => {
  const runtime = read('schedule-runtime.ts')
  assert.match(runtime, /deps\.schedule\.create\(/)
  assert.match(runtime, /deps\.schedule\.edit\(/)
  assert.match(runtime, /deps\.schedule\.run\(/)
  assert.doesNotMatch(runtime, /\/dsh-automation|connection\.rpc/)
  const list = read('native-session-list.tsx')
  assert.doesNotMatch(list, /automation_create|automation_manage/)
})

/** 侧栏「定时任务」页签使用的新建 / 编辑任务弹窗包装。 */
import { useState } from 'react'
import type { Translate } from './contracts.js'
import { CreateModal } from './create-modal.js'
import { buildCreateInput, formFromAutomation } from './helpers.js'
import type { AutomationSnapshot, AutomationViewModel } from './protocol.js'
import type { FileReferenceLister } from './reference-files.js'
import type { AutomationRuntime } from './schedule-runtime.js'

type SessionMention = { readonly id: string; readonly title?: string }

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

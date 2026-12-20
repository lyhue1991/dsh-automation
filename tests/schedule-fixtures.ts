/** 测试用的官方 Schedule 数据样本；字段形状与 `@deepseek-ai/dsh-schedule/client` 一致。 */

import type { ScheduleCatalogEntry, ScheduleDeliveryRecord } from '@deepseek-ai/dsh-schedule/client'

/** 测试里用普通字符串书写带品牌的字段，样本内部统一断言成官方类型。 */
export function catalogEntry(input: Record<string, unknown> = {}): ScheduleCatalogEntry {
  const { id = 'schedule-1', ...rest } = input as { id?: string } & Record<string, unknown>
  return {
    id: id as ScheduleCatalogEntry['id'],
    kind: 'daily',
    title: '每日巡检',
    prompt: '检查依赖。',
    time: '09:00:00.000',
    timeZone: 'Asia/Shanghai',
    scheduledAt: '2099-12-21T01:00:00.000Z',
    target: { kind: 'new', create: {} },
    involvedSessionIds: [],
    status: 'active',
    createdAt: '2026-12-01T00:00:00.000Z',
    updatedAt: '2026-12-10T00:00:00.000Z',
    ...rest,
  } as ScheduleCatalogEntry
}

export function deliveryRecord(input: Record<string, unknown> = {}): ScheduleDeliveryRecord {
  return {
    scheduledAt: '2026-12-20T01:00:00.000Z',
    deliveredAt: '2026-12-20T01:00:05.000Z',
    messageId: 'message-1',
    targetSessionId: 'session-run-1',
    prompt: '检查依赖。',
    ...input,
  } as ScheduleDeliveryRecord
}

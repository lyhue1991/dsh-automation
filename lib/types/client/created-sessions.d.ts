/**
 * 记住 `new_once` 目标预留的会话 id。官方在首次投递后会把目标改写成
 * `session`，此时已经分不清它是「定时任务创建的会话」还是用户自己的会话；
 * 这份客户端记录让这类会话在页面重载后仍然只出现在「定时任务」页签里。
 */
export declare const CREATED_SESSIONS_STORAGE_KEY = "dsh-automation.schedule-created-sessions";
export interface KeyValueStorage {
    getItem(key: string): string | null;
    setItem(key: string, value: string): void;
}
export interface CreatedSessionRegistry {
    /** 某个任务创建的会话 id；没有记录时返回 undefined。 */
    get(taskId: string): string | undefined;
    remember(taskId: string, sessionId: string): void;
    /** 丢弃已经不存在的任务，避免记录无限增长。 */
    retain(taskIds: readonly string[]): void;
}
type CreatedSessionMap = Readonly<Record<string, string>>;
export declare function parseCreatedSessions(raw: string | null): CreatedSessionMap;
export declare function serializeCreatedSessions(map: CreatedSessionMap): string;
export declare function createCreatedSessionRegistry(storage: KeyValueStorage | undefined): CreatedSessionRegistry;
export {};

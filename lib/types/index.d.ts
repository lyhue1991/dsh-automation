/**
 * dsh-automation 的 Host 入口。
 *
 * 本插件只是官方定时任务（`@deepseek-ai/dsh-schedule` 与
 * `@deepseek-ai/dsh-client-ui-schedule`）的前端扩展：调度、投递、存储和
 * 模型工具全部由官方实现负责，这里不注册任何服务、工具或 RPC。
 */
export declare const name = "dsh-automation";
export declare function apply(): void;

import { registerHooks } from 'node:module'

const primitivesStub = new URL('./dsh-client-primitives-stub.mjs', import.meta.url).href

// 客户端组件直接 import 的 DSH 运行时包在测试里换成空实现；
// `@deepseek-ai/dsh-schedule/client` 只用于类型，编译后已被擦除。
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === '@deepseek-ai/dsh-client-ui-primitives') return { url: primitivesStub, shortCircuit: true }
    return nextResolve(specifier, context)
  },
})

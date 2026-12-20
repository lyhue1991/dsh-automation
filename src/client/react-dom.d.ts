/** 客户端组件直接使用的 react-dom 子集；浏览器里由宿主模块表提供真实实现。 */

declare module 'react-dom' {
  import type { ReactNode, ReactPortal } from 'react'
  export function createPortal(children: ReactNode, container: Element | DocumentFragment): ReactPortal
}

import React from 'react'
import {createRoot, Root} from 'react-dom/client'
import {act} from 'react-dom/test-utils'

import ErrorBoundary from './ErrorBoundary'
;(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true

function BrokenComponent(): JSX.Element {
  throw new Error('测试渲染异常')
}

describe('ErrorBoundary', () => {
  let container: HTMLDivElement
  let root: Root

  beforeEach(() => {
    container = document.createElement('div')
    document.body.appendChild(container)
    root = createRoot(container)
  })

  afterEach(() => {
    act(() => {
      root.unmount()
    })
    container.remove()
  })

  it('渲染异常时展示错误信息和恢复按钮', () => {
    const errorSpy = jest.spyOn(console, 'error').mockImplementation(() => {})
    act(() => {
      root.render(
        <ErrorBoundary>
          <BrokenComponent />
        </ErrorBoundary>
      )
    })

    expect(container.textContent).toContain('界面加载出错')
    expect(container.textContent).toContain('测试渲染异常')
    expect(container.textContent).toContain('重新加载')
    expect(container.textContent).toContain('重置登录配置并重新加载')
    errorSpy.mockRestore()
  })

  it('正常渲染子组件', () => {
    act(() => {
      root.render(
        <ErrorBoundary>
          <div>正常内容</div>
        </ErrorBoundary>
      )
    })
    expect(container.textContent).toContain('正常内容')
  })
})

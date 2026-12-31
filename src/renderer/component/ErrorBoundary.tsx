import React from 'react'

interface ErrorBoundaryState {
  error: Error | null
}

/**
 * 全局错误边界：渲染异常时展示可恢复页面，避免整页白屏
 */
export default class ErrorBoundary extends React.Component<React.PropsWithChildren<any>, ErrorBoundaryState> {
  state: ErrorBoundaryState = {error: null}

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {error}
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    console.error('界面渲染异常:', error, errorInfo)
  }

  private reload = () => {
    window.location.reload()
  }

  private resetConfig = () => {
    try {
      localStorage.removeItem('config')
    } catch (error) {
      console.warn('重置登录配置失败:', error)
    }
    window.location.reload()
  }

  render() {
    const {error} = this.state
    if (!error) {
      return this.props.children
    }

    return (
      <div className={'flex flex-col h-screen justify-center items-center p-8 text-center'}>
        <h2 className={'text-xl mb-2'}>界面加载出错</h2>
        <p className={'mb-4 text-gray-500 break-all'}>{error.message || String(error)}</p>
        <div className={'flex flex-row'}>
          <button
            className={'px-4 py-1 mr-3 rounded bg-blue-500 text-white cursor-pointer'}
            type={'button'}
            onClick={this.reload}
          >
            重新加载
          </button>
          <button
            className={'px-4 py-1 rounded border border-gray-300 cursor-pointer'}
            type={'button'}
            onClick={this.resetConfig}
          >
            重置登录配置并重新加载
          </button>
        </div>
      </div>
    )
  }
}

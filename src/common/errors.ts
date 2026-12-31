/**
 * 登录会话失效（cookie 过期、被重定向到登录页等）
 */
export class SessionExpiredError extends Error {
  constructor(message = '登录已失效，请重新登录') {
    super(message)
    this.name = 'SessionExpiredError'
    Object.setPrototypeOf(this, SessionExpiredError.prototype)
  }
}

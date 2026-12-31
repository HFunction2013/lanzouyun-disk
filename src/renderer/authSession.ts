import {Cookie} from 'tough-cookie'

import {cookieJar} from '../common/cookie'
import {SessionExpiredError} from '../common/errors'
import {withTimeout} from '../common/util'
import {config} from './store/Config'

export const PROFILE_TIMEOUT = 20000

export interface RestoreSessionOptions {
  profile: () => Promise<any>
  logout: () => Promise<void>
  timeoutMs?: number
  restoreCookies?: (cookies: Electron.Cookie[]) => Promise<number>
}

export type RestoreSessionResult = {status: 'idle' | 'ready'} | {status: 'error' | 'expired'; error: string}

/**
 * 将持久化的 cookie 写入内存 cookieJar
 */
export async function restoreCookies(cookies: Electron.Cookie[]) {
  let restored = 0
  for (const cookie of Array.isArray(cookies) ? cookies : []) {
    if (
      !cookie ||
      typeof cookie.name !== 'string' ||
      typeof cookie.value !== 'string' ||
      typeof cookie.domain !== 'string'
    ) {
      continue
    }
    const {name, expirationDate} = cookie
    const cookiePath = cookie.path || '/'
    try {
      const url = `${cookie.secure ? 'https://' : 'http://'}${cookie.domain.replace(/^\./, '')}${cookiePath}`
      const value = Cookie.fromJSON({
        ...cookie,
        key: name,
        path: cookiePath,
        ...(expirationDate ? {expires: new Date(expirationDate * 1000)} : {}),
      } as any)
      if (!value) continue
      await cookieJar.setCookie(value, url, {ignoreError: true})
      restored++
    } catch (error) {
      console.warn('恢复 cookie 失败:', name, error)
    }
  }
  return restored
}

/**
 * 恢复登录会话并拉取账号配置。
 * - 会话失效（cookie 无效/过期、接口跳转登录页）：清理登录状态并提示重新登录
 * - 网络/解析等临时错误：保留登录状态，允许用户重试
 */
export async function restoreSession(options: RestoreSessionOptions): Promise<RestoreSessionResult> {
  const {profile, logout, timeoutMs = PROFILE_TIMEOUT, restoreCookies: restore = restoreCookies} = options

  if (!config.isLogin) {
    config.authLoading = false
    return {status: 'idle'}
  }

  config.setAuthLoading()

  try {
    if (!config.hasValidLoginCookie()) {
      throw new SessionExpiredError('登录信息无效，请重新登录')
    }

    const restored = await restore(config.cookies)
    if (restored === 0) {
      throw new SessionExpiredError('登录信息已失效，请重新登录')
    }

    const info = await withTimeout(profile(), timeoutMs, '获取账号配置超时，请检查网络后重试')

    // 请求期间用户可能已经退出登录
    if (!config.isLogin) {
      config.authLoading = false
      return {status: 'idle'}
    }

    if (!info || !info.more || typeof info.more.url !== 'string' || !info.more.url.trim()) {
      throw new SessionExpiredError('登录已失效，请重新登录')
    }

    config.update(info)
    config.setAuthReady()
    return {status: 'ready'}
  } catch (error: any) {
    if (error instanceof SessionExpiredError) {
      try {
        await logout()
      } catch (e) {
        console.warn('清理登录状态失败:', e)
      }
      if (config.isLogin) {
        config.clear()
      }
      const message = error.message || '登录已失效，请重新登录'
      config.setAuthError(message)
      return {status: 'expired', error: message}
    }

    const message = error?.message || '加载账号配置失败'
    config.setAuthError(message)
    return {status: 'error', error: message}
  }
}

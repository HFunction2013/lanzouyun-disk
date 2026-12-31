import {makeAutoObservable, computed} from 'mobx'
import {persist} from 'mobx-persist'

import {normalizeHttpUrl} from '../../common/util'

type BaseProps<T> = Partial<Pick<T, {[P in keyof T]: T[P] extends (...args: any) => any ? never : P}[keyof T]>>

export const DEFAULT_USER_AGENT =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/112.0.5615.204 Safari/537.36'

export function createDefaultMore() {
  return {url: '', data: {vei: ''}}
}

function normalizeInt(value: unknown, fallback: number, min: number, max: number) {
  const num = typeof value === 'number' ? value : Number(value)
  if (!Number.isFinite(num)) return fallback
  return Math.min(max, Math.max(min, Math.round(num)))
}

export function normalizeCookies(value: unknown): Electron.Cookie[] {
  if (!Array.isArray(value)) return []
  return value.filter(
    (item): item is Electron.Cookie =>
      !!item &&
      typeof item === 'object' &&
      typeof (item as Electron.Cookie).name === 'string' &&
      typeof (item as Electron.Cookie).value === 'string' &&
      typeof (item as Electron.Cookie).domain === 'string' &&
      typeof (item as Electron.Cookie).path === 'string'
  )
}

export function normalizeMore(value: unknown) {
  const more = value && typeof value === 'object' ? (value as {url?: unknown; data?: unknown}) : {}
  const url = typeof more.url === 'string' ? more.url.trim() : ''
  const rawData = more.data && typeof more.data === 'object' ? (more.data as {vei?: unknown}) : {}
  const vei = typeof rawData.vei === 'string' ? rawData.vei : ''
  return {url, data: {vei}}
}

export class Config {
  @computed get isLogin() {
    return this.hasValidLoginCookie()
  }

  // 是否完成配置文件的获取，包括用户信息，接口信息
  @computed get isComplete() {
    return this.isLogin && !!this.more?.url
  }

  // *** 认证状态（不持久化） start ***
  authLoading = false
  authError = ''
  authNonce = 0
  // *** 认证状态 end ***

  // *** 网络配置 start ***
  @persist('list') cookies: Electron.Cookie[] = []
  @persist domain = '' // https://wwn.lanzouf.com

  // 解决文件上传问题
  @persist referer = ''
  @persist lastLogin = '' // "2022-04-23 21:03:29"
  // @persist('list') supportList: string[] = [] // ['tar']
  @persist verification = '' // 188****8888
  @persist maxSize = '100m' // Math.floor(100000000 / 1024 / 1024) // 100M
  @persist('object') more = createDefaultMore()
  // 设置 prefixUrl
  @persist lanzouUrl = ''
  // *** 网络配置 end ***

  // *** 本地配置 start ***
  splitSize = '100m'

  // cookie 和 uag 匹配即可请求成功
  @persist userAgent = DEFAULT_USER_AGENT

  // 是否默认此地址为下载路径
  @persist setDefaultDownloadDir = false

  // 文件下载位置
  @persist downloadDir = ''

  // 主题
  @persist themeSource: Electron.NativeTheme['themeSource']

  // 同时上传/下载数量
  @persist uploadMax = 1
  @persist downloadMax = 2

  // 上传流量警戒线
  @persist uploadWarningSize = 7 // 单位 G
  @persist uploadWarningEnabled = true
  // *** 本地配置 end ***

  constructor() {
    makeAutoObservable(this)
  }

  hasValidLoginCookie() {
    return (
      Array.isArray(this.cookies) &&
      this.cookies.some(
        value => value && value.name === 'phpdisk_info' && typeof value.value === 'string' && value.value.length > 0
      )
    )
  }

  /**
   * 修复持久化数据中损坏/非法的字段，避免渲染或请求阶段抛异常
   */
  normalize() {
    this.cookies = normalizeCookies(this.cookies)
    this.domain = typeof this.domain === 'string' ? this.domain : ''
    this.referer = normalizeHttpUrl(this.referer, false)
    this.lastLogin = typeof this.lastLogin === 'string' ? this.lastLogin : ''
    this.verification = typeof this.verification === 'string' ? this.verification : ''
    this.maxSize = typeof this.maxSize === 'string' && this.maxSize ? this.maxSize : '100m'
    this.more = normalizeMore(this.more)
    this.lanzouUrl = normalizeHttpUrl(this.lanzouUrl)
    this.userAgent = typeof this.userAgent === 'string' && this.userAgent ? this.userAgent : DEFAULT_USER_AGENT
    this.setDefaultDownloadDir = !!this.setDefaultDownloadDir
    this.downloadDir = typeof this.downloadDir === 'string' ? this.downloadDir : ''
    if (this.themeSource !== 'light' && this.themeSource !== 'dark' && this.themeSource !== 'system') {
      this.themeSource = undefined
    }
    this.uploadMax = normalizeInt(this.uploadMax, 1, 1, 3)
    this.downloadMax = normalizeInt(this.downloadMax, 2, 1, 5)
    this.uploadWarningSize = normalizeInt(this.uploadWarningSize, 7, 1, 1000000)
    this.uploadWarningEnabled = this.uploadWarningEnabled !== false
    this.splitSize = typeof this.splitSize === 'string' && this.splitSize ? this.splitSize : '100m'
  }

  // update 过滤空项
  update(data: BaseProps<Config>) {
    // delete data.maxSize
    data = Object.keys(data).reduce((prev, key) => (data[key] ? {...prev, [key]: data[key]} : prev), {})
    if (Object.keys(data).length) {
      Object.assign(this, data)
      this.normalize()
    }
  }

  clear() {
    this.cookies = []
    this.domain = ''
    this.referer = ''
    this.lastLogin = ''
    this.verification = ''
    this.more = createDefaultMore()
    this.authLoading = false
    this.authError = ''
  }

  /**
   * 持久化数据损坏时恢复到默认配置
   */
  reset() {
    this.clear()
    this.maxSize = '100m'
    this.lanzouUrl = ''
    this.splitSize = '100m'
    this.userAgent = DEFAULT_USER_AGENT
    this.setDefaultDownloadDir = false
    this.downloadDir = ''
    this.themeSource = undefined
    this.uploadMax = 1
    this.downloadMax = 2
    this.uploadWarningSize = 7
    this.uploadWarningEnabled = true
    this.authNonce = 0
  }

  setAuthLoading() {
    this.authLoading = true
    this.authError = ''
  }

  setAuthReady() {
    this.authLoading = false
    this.authError = ''
  }

  setAuthError(message: string) {
    this.authLoading = false
    this.authError = message || '加载账号配置失败'
  }

  retryAuth() {
    this.authError = ''
    this.authNonce++
  }

  // set(data: BaseProps<Config>) {
  //   Object.assign(this, data)
  // }
}

export const config = new Config()

import {SessionExpiredError} from '../common/errors'
import {restoreSession, restoreCookies} from './authSession'
import {config} from './store/Config'

const loginCookie = {
  name: 'phpdisk_info',
  value: 'abc',
  domain: '.woozooo.com',
  path: '/',
  secure: true,
}

const profileInfo = {
  domain: 'demo',
  lastLogin: '2026-12-31 12:00:00',
  maxSize: '100m',
  verification: '',
  referer: 'https://up.woozooo.com/mydisk.php?item=files',
  more: {url: '/doupload.php', data: {vei: 'vei'}},
}

function mockDeps(overrides: Partial<Parameters<typeof restoreSession>[0]> = {}) {
  return {
    profile: jest.fn().mockResolvedValue(profileInfo),
    logout: jest.fn().mockImplementation(async () => config.clear()),
    restoreCookies: jest.fn().mockResolvedValue(1),
    ...overrides,
  }
}

describe('restoreSession', () => {
  beforeEach(() => {
    config.reset()
    config.cookies = [loginCookie] as any
    config.lanzouUrl = 'https://up.woozooo.com'
  })

  it('加载成功时更新配置并结束 loading', async () => {
    const deps = mockDeps()
    const result = await restoreSession(deps)

    expect(result).toEqual({status: 'ready'})
    expect(config.isComplete).toBe(true)
    expect(config.more).toEqual({url: '/doupload.php', data: {vei: 'vei'}})
    expect(config.authLoading).toBe(false)
    expect(config.authError).toBe('')
  })

  it('登录失效时清理会话并提示重新登录', async () => {
    const deps = mockDeps({
      profile: jest.fn().mockRejectedValue(new SessionExpiredError('登录已失效，请重新登录')),
    })
    const result = await restoreSession(deps)

    expect(result).toEqual({status: 'expired', error: '登录已失效，请重新登录'})
    expect(deps.logout).toHaveBeenCalledTimes(1)
    expect(config.isLogin).toBe(false)
    expect(config.authError).toBe('登录已失效，请重新登录')
    expect(config.authLoading).toBe(false)
  })

  it('logout 异常时仍清理持久化登录状态', async () => {
    const deps = mockDeps({
      profile: jest.fn().mockRejectedValue(new SessionExpiredError()),
      logout: jest.fn().mockRejectedValue(new Error('清理 Cookie 失败')),
    })
    const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {})
    const result = await restoreSession(deps)

    expect(result.status).toBe('expired')
    expect(config.isLogin).toBe(false)
    expect(config.authError).toBeTruthy()
    warnSpy.mockRestore()
  })

  it('网络等临时错误保留登录状态，设置可重试错误', async () => {
    const deps = mockDeps({
      profile: jest.fn().mockRejectedValue(new Error('网络连接失败')),
    })
    const result = await restoreSession(deps)

    expect(result).toEqual({status: 'error', error: '网络连接失败'})
    expect(deps.logout).not.toHaveBeenCalled()
    expect(config.isLogin).toBe(true)
    expect(config.authError).toBe('网络连接失败')
    expect(config.authLoading).toBe(false)
  })

  it('配置拉取超时后返回错误状态', async () => {
    const deps = mockDeps({
      profile: jest.fn().mockReturnValue(new Promise(() => {})),
      timeoutMs: 20,
    })
    const result = await restoreSession(deps)

    expect(result.status).toBe('error')
    expect(config.authError).toContain('超时')
    expect(config.isLogin).toBe(true)
  })

  it('拉取结果缺少 more.url 时按登录失效处理', async () => {
    const deps = mockDeps({
      profile: jest.fn().mockResolvedValue({more: {url: '', data: {vei: ''}}}),
    })
    const result = await restoreSession(deps)

    expect(result.status).toBe('expired')
    expect(deps.logout).toHaveBeenCalled()
    expect(config.isLogin).toBe(false)
  })

  it('未登录时直接返回 idle', async () => {
    config.reset()
    const deps = mockDeps()
    const result = await restoreSession(deps)
    expect(result).toEqual({status: 'idle'})
    expect(deps.profile).not.toHaveBeenCalled()
  })

  it('cookie 无法恢复时按登录失效处理', async () => {
    const deps = mockDeps({restoreCookies: jest.fn().mockResolvedValue(0)})
    const result = await restoreSession(deps)
    expect(result.status).toBe('expired')
    expect(deps.profile).not.toHaveBeenCalled()
    expect(config.isLogin).toBe(false)
  })
})

describe('restoreCookies', () => {
  it('恢复合法 cookie，忽略非法 cookie', async () => {
    const restored = await restoreCookies([
      {
        name: 'phpdisk_info',
        value: 'abc',
        domain: '.woozooo.com',
        path: '/',
        secure: true,
        httpOnly: true,
        session: false,
        expirationDate: Date.now() / 1000 + 3600,
        hostOnly: false,
        sameSite: 'unspecified',
      } as any,
      {name: 'invalid'} as any,
    ])
    expect(restored).toBe(1)
  })
})

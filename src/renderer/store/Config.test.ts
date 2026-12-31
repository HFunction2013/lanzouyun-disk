import {Config, normalizeCookies, normalizeMore} from './Config'

describe('Config 数据归一化', () => {
  it('normalizeCookies 过滤非法 cookie', () => {
    expect(normalizeCookies('broken')).toEqual([])
    expect(normalizeCookies(null)).toEqual([])
    expect(
      normalizeCookies([
        {name: 'phpdisk_info', value: 'abc', domain: '.woozooo.com', path: '/'},
        {name: 'invalid'},
        null,
      ] as any)
    ).toEqual([{name: 'phpdisk_info', value: 'abc', domain: '.woozooo.com', path: '/', secure: undefined} as any])
  })

  it('normalizeMore 修复缺失字段', () => {
    expect(normalizeMore(null)).toEqual({url: '', data: {vei: ''}})
    expect(normalizeMore({url: ' /doupload.php ', data: {vei: 123}})).toEqual({
      url: '/doupload.php',
      data: {vei: ''},
    })
    expect(normalizeMore({url: '/doupload.php', data: {vei: 'abc'}})).toEqual({
      url: '/doupload.php',
      data: {vei: 'abc'},
    })
  })

  it('normalize 修复非法持久化字段', () => {
    const config = new Config()
    config.cookies = 'broken' as any
    config.lanzouUrl = 'not a url'
    config.referer = 'not a url'
    config.more = null as any
    config.themeSource = 'invalid' as any
    config.uploadMax = NaN
    config.downloadMax = 999

    config.normalize()

    expect(config.cookies).toEqual([])
    expect(config.lanzouUrl).toBe('')
    expect(config.referer).toBe('')
    expect(config.more).toEqual({url: '', data: {vei: ''}})
    expect(config.themeSource).toBeUndefined()
    expect(config.uploadMax).toBe(1)
    expect(config.downloadMax).toBe(5)
    expect(config.isLogin).toBe(false)
    expect(config.isComplete).toBe(false)
  })

  it('保留合法配置并识别登录状态', () => {
    const config = new Config()
    config.cookies = [{name: 'phpdisk_info', value: 'abc', domain: '.woozooo.com', path: '/'}] as any
    config.lanzouUrl = 'https://up.woozooo.com/mydisk.php'
    config.referer = 'https://up.woozooo.com/mydisk.php?item=files'
    config.more = {url: '/doupload.php', data: {vei: 'abc'}}

    config.normalize()

    expect(config.lanzouUrl).toBe('https://up.woozooo.com')
    expect(config.referer).toBe('https://up.woozooo.com/mydisk.php?item=files')
    expect(config.isLogin).toBe(true)
    expect(config.isComplete).toBe(true)
  })

  it('update 过滤空值并归一化', () => {
    const config = new Config()
    config.update({
      lanzouUrl: 'javascript:alert(1)',
      referer: 'https://up.woozooo.com/mydisk.php',
      more: {url: '/doupload.php', data: {vei: 'vei'}},
      domain: '',
    })
    expect(config.lanzouUrl).toBe('')
    expect(config.referer).toBe('https://up.woozooo.com/mydisk.php')
    expect(config.more).toEqual({url: '/doupload.php', data: {vei: 'vei'}})
    expect(config.domain).toBe('')
  })

  it('reset 与 retryAuth 恢复初始状态', () => {
    const config = new Config()
    config.cookies = [{name: 'phpdisk_info', value: 'abc', domain: '.woozooo.com', path: '/'}] as any
    config.authError = '加载失败'
    config.retryAuth()
    expect(config.authError).toBe('')
    expect(config.authNonce).toBe(1)

    config.reset()
    expect(config.cookies).toEqual([])
    expect(config.lanzouUrl).toBe('')
    expect(config.authLoading).toBe(false)
    expect(config.authError).toBe('')
    expect(config.authNonce).toBe(0)
  })
})

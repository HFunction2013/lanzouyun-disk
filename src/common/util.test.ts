import {isLoginPageHtml, isSpecificFile, normalizeHttpUrl, resolveUrl, withTimeout} from './util'

describe('测试 util', () => {
  it('测试 isSpecificFile 匹配规则', () => {
    expect(isSpecificFile('xxxx')).toBe(false)
    expect(isSpecificFile('xxxx.zip')).toBe(false)
    expect(isSpecificFile('xxxx.lzy.zip')).toBe(true)
    expect(isSpecificFile('xxxx.lzy.rar')).toBe(false)
    expect(isSpecificFile('xxxx.azw3.osz')).toBe(false)
    expect(isSpecificFile('xxxx.zip.azw3.osz')).toBe(true)
    expect(isSpecificFile('xxxx.zip.o01azw3.osz')).toBe(false)
    expect(isSpecificFile('xxxx.mp4.09.zip.mobi')).toBe(false)
  })

  it('normalizeHttpUrl 过滤非法地址', () => {
    expect(normalizeHttpUrl('https://up.woozooo.com/mydisk.php')).toBe('https://up.woozooo.com')
    expect(normalizeHttpUrl('https://up.woozooo.com/mydisk.php', false)).toBe('https://up.woozooo.com/mydisk.php')
    expect(normalizeHttpUrl('not a url')).toBe('')
    expect(normalizeHttpUrl('javascript:alert(1)')).toBe('')
    expect(normalizeHttpUrl(null)).toBe('')
    expect(normalizeHttpUrl('')).toBe('')
  })

  it('resolveUrl 在 base 非法时返回空串而不抛异常', () => {
    expect(resolveUrl('/mydisk.php?item=recycle', 'https://up.woozooo.com')).toBe(
      'https://up.woozooo.com/mydisk.php?item=recycle'
    )
    expect(resolveUrl('/mydisk.php?item=recycle', 'not a url')).toBe('')
  })

  it('isLoginPageHtml 识别登录/退出页面', () => {
    expect(
      isLoginPageHtml(
        '<html><script>location.href="https://accounts.woozooo.com/accounts.php?action=login"</script></html>'
      )
    ).toBe(true)
    expect(isLoginPageHtml('<html><body><div class="info">退出中...</div></body></html>')).toBe(true)
    expect(isLoginPageHtml('<html><body><iframe src="/main.php"></iframe></body></html>')).toBe(false)
    expect(isLoginPageHtml('<html><body>普通页面</body></html>')).toBe(false)
  })

  it('withTimeout 在超时后 reject', async () => {
    await expect(withTimeout(new Promise(() => {}), 10, '请求超时')).rejects.toThrow('请求超时')
    await expect(withTimeout(Promise.resolve('ok'), 100, '请求超时')).resolves.toBe('ok')
  })
})

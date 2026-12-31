import {BrowserWindow, getCurrentWindow, session} from '@electron/remote'
import {cookieJar} from '../../common/cookie'
import {config} from '../store/Config'
import project from '../../project.config'

export const login = async () => {
  const parent = getCurrentWindow()
  const bounds = parent.getBounds()
  const uag = parent.webContents.getUserAgent()

  const win = new BrowserWindow({...bounds, title: '登录'})
  parent.hide()

  let checkTimer: ReturnType<typeof setInterval> = null
  const clearTimer = () => {
    if (checkTimer) {
      clearInterval(checkTimer)
      checkTimer = null
    }
  }

  let winBounds = null
  win.on('moved', event => event.sender && (winBounds = event.sender.getBounds()))
  win.on('resized', event => event.sender && (winBounds = event.sender.getBounds()))
  win.on('closed', () => {
    clearTimer()
    winBounds && !parent.isDestroyed() && parent.setBounds(winBounds)
    if (!parent.isDestroyed()) {
      parent.show()
    }
  })

  await win.loadURL(project.rootUrl + project.page.login, {userAgent: uag})
  await win.webContents.insertCSS('*{visibility:hidden}.p1{visibility:visible}.p1 *{visibility:inherit}')

  // 检查 cookies 并更新 config
  const checkCookies = async (webContents: Electron.WebContents) => {
    if (!win || win.isDestroyed() || webContents.isDestroyed()) return false
    const cookies = await webContents.session.cookies.get({})
    const cookie = cookies.find(value => value.name === 'phpdisk_info' && value.value)
    if (!cookie) return false

    let origin = ''
    try {
      origin = new URL(webContents.getURL()).origin
    } catch (e) {
      return false
    }
    if (!origin) return false

    // ** 蓝奏云的 cookie 参数 uag 是根据登录窗口的 user-agent 来生成的，防止模拟请求，
    // ** 所以各窗口和请求工具的 user-agent 要保持一致
    const userAgent = webContents.getUserAgent()
    config.update({
      userAgent,
      lanzouUrl: origin,
      cookies: cookies.map(value => ({...value})),
    })
    clearTimer()
    if (!win.isDestroyed()) {
      win.close()
    }
    return true
  }

  if (await checkCookies(win.webContents)) {
    return
  }

  // 监听页面响应 + 定时检查 cookie，避免登录成功后无法自动关闭窗口
  win.webContents.session.webRequest.onResponseStarted({urls: [`*://*${project.page.home}*`]}, details => {
    checkCookies(details.webContents).catch(error => console.warn('检查登录 cookie 失败:', error))
  })
  checkTimer = setInterval(() => {
    if (!win || win.isDestroyed()) {
      clearTimer()
      return
    }
    checkCookies(win.webContents).catch(error => console.warn('检查登录 cookie 失败:', error))
  }, 1000)
}

export const logout = async () => {
  try {
    const cookies = await session.defaultSession.cookies.get({})
    try {
      await session.defaultSession.clearStorageData({storages: ['localstorage']})
    } catch (error) {
      console.warn('清理本地存储失败:', error)
    }
    const cookieNames = ['phpdisk_info']
    const cookie = (cookies || []).filter(value => cookieNames.includes(value.name))
    if (cookie.length) {
      await Promise.all(
        cookie.map(value => {
          const url = (value.secure ? 'https://' : 'http://') + value.domain.replace(/^\./, '') + value.path
          return session.defaultSession.cookies.remove(url, value.name).catch(error => {
            console.warn('删除登录 cookie 失败:', error)
          })
        })
      )
    }
  } catch (error) {
    console.warn('退出登录失败:', error)
  } finally {
    try {
      await cookieJar.removeAllCookies()
    } catch (error) {
      console.warn('清空 cookieJar 失败:', error)
    }
    // 无论 session 中是否还有 cookie，都要清空持久化的登录状态
    config.clear()
  }
}

import is from 'electron-is'
import {app, Menu, nativeImage, session, Tray, ipcMain} from 'electron'
import {initialize} from '@electron/remote/main'
import path from 'path'

import {safeUserAgent} from './util'
import AppWindow from './AppWindow'

initialize()

const isDev = is.dev()

let main: AppWindow

if (!isDev && !app.requestSingleInstanceLock()) {
  app.quit()
}

app.on('ready', () => {
  initUA()

  createWindow()
  initTray()
  initEvents()

  load()
})

function initUA() {
  const ua = session.defaultSession.getUserAgent()
  const userAgent = safeUserAgent(ua)
  session.defaultSession.setUserAgent(userAgent)
}

function initTray() {
  if (!is.macOS()) {
    const icon = isDev
      ? path.join(__dirname, '..', '..', '..', 'public', 'icon.png')
      : path.join(__dirname, '..', 'icon.png')
    const image = nativeImage.createFromPath(icon)
    const tray = new Tray(image)
    tray.setToolTip('蓝奏云盘')

    const contextMenu = Menu.buildFromTemplate([
      // {label: '显示蓝奏云盘', click: this.showWindow},
      {label: '显示蓝奏云盘', click: main.showWindow},
      {label: '退出', click: () => app.quit()},
    ])
    tray.on('click', main.showWindow)
    tray.setContextMenu(contextMenu)
  }
}

function initEvents() {
  if (is.production()) {
    // 与单一实例锁关联
    app.on('second-instance', main.showWindow)
  }
  app.on('activate', () => {
    if (!main) {
      createWindow()
    } else if (!main.win.isVisible()) {
      main.win.show()
    }
  })
  app.on('before-quit', () => {
    if (main) {
      main.closeable = true
    }
  })

  // 监听渲染进程的检查更新请求
  ipcMain.on('check-update', () => {
    main.checkForUpdates().catch(error => console.error('检查更新失败:', error))
  })
}

function createWindow() {
  if (main && !main.win?.isDestroyed()) {
    main.destroy()
  }

  main = new AppWindow()
  return main
}

const loadURL = isDev ? 'http://localhost:3000' : `file://${path.join(__dirname, '..', 'index.html')}`

function escapeHtml(text: string) {
  return text.replace(/[&<>"']/g, ch => {
    switch (ch) {
      case '&':
        return '&amp;'
      case '<':
        return '&lt;'
      case '>':
        return '&gt;'
      case '"':
        return '&quot;'
      default:
        return '&#39;'
    }
  })
}

async function load() {
  try {
    await main.win.loadURL(loadURL)
    if (isDev) {
      main.win.webContents.openDevTools({mode: 'bottom'})
    }
  } catch (error: any) {
    console.error('页面加载失败:', error)
    if (main?.win && !main.win.isDestroyed()) {
      main.win.show()
      const message = escapeHtml(`${error?.message || error}`)
      const html = `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><title>蓝奏云盘</title></head><body style="margin:0;height:100vh;display:flex;flex-direction:column;align-items:center;justify-content:center;font-family:sans-serif;color:#333"><h2>页面加载失败</h2><p style="max-width:80%;word-break:break-all;color:#888">${message}</p><button style="padding:6px 16px;cursor:pointer" onclick="location.reload()">重新加载</button></body></html>`
      try {
        await main.win.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(html)}`)
      } catch (e) {
        console.error('加载错误页面失败:', e)
      }
    }
  }
}

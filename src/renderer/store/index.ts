import {configure} from 'mobx'
import {create} from 'mobx-persist'
import {nativeTheme, app} from '@electron/remote'

import {Upload} from './Upload'
import {Download} from './Download'
import {TaskStatus} from './AbstractTask'
import {config} from './Config'
import {UploadTask} from './task/UploadTask'
import {DownloadTask} from './task/DownloadTask'
import {finish} from './Finish'
import {SyncTask} from './task/SyncTask'

configure({
  enforceActions: 'never',
})

export const hydrate = create({
  storage: localStorage,
  debounce: 200,
})

export const upload = new Upload()
export const download = new Download()

function makePause<T extends {tasks: {status: TaskStatus}[]}>(task: T) {
  task.tasks.forEach(task => {
    if (task.status === TaskStatus.pending) {
      task.status = TaskStatus.pause
    }
    return task
  })
  return task
}

function removeStorageKey(key: string) {
  try {
    localStorage.removeItem(key)
  } catch (error) {
    console.warn(`清理损坏的本地数据失败(${key}):`, error)
  }
}

function safeHydrate<T>(key: string, store: T, onReset: (store: T) => void, initialState?: any) {
  return hydrate(key, store, initialState).catch(error => {
    console.error(`恢复本地数据失败(${key}):`, error)
    removeStorageKey(key)
    try {
      onReset(store)
    } catch (e) {
      console.error(`重置本地数据失败(${key}):`, e)
    }
    return store
  })
}

function toArray<T>(value: T[]): T[] {
  return Array.isArray(value) ? value.filter(Boolean) : []
}

// 合理做法：合并完再初始化的，但目前没遇到什么问题
safeHydrate(
  'download',
  download,
  value => {
    value.list = []
  },
  (window as any).__STATE__?.download
).then(value => {
  try {
    value.list = toArray(value.list).map(item => {
      const task = makePause(item)
      return new DownloadTask(task)
    })
  } catch (error) {
    console.error('恢复下载任务失败:', error)
    value.list = []
    removeStorageKey('download')
  }
})

safeHydrate(
  'upload',
  upload,
  value => {
    value.list = []
  },
  (window as any).__STATE__?.upload
).then(value => {
  try {
    value.list = toArray(value.list).map(item => {
      const task = makePause(item)
      return new UploadTask(task)
    })
  } catch (error) {
    console.error('恢复上传任务失败:', error)
    value.list = []
    removeStorageKey('upload')
  }
})

safeHydrate(
  'config',
  config,
  value => {
    value.reset()
  },
  (window as any).__STATE__?.config
).then(async value => {
  try {
    value.normalize()

    if (!value.downloadDir) {
      value.downloadDir = app.getPath('downloads')
    }

    // 同步软件外观
    if (!value.themeSource) {
      value.themeSource = nativeTheme.themeSource
    } else if (value.themeSource !== nativeTheme.themeSource) {
      nativeTheme.themeSource = value.themeSource
    }
  } catch (error) {
    console.error('初始化配置失败:', error)
  }
})

safeHydrate(
  'finish',
  finish,
  value => {
    value.downloadList = []
    value.uploadList = []
    value.syncList = []
  },
  (window as any).__STATE__?.finish
).then(value => {
  try {
    value.downloadList = toArray(value.downloadList).map(item => new DownloadTask(item))
    value.uploadList = toArray(value.uploadList).map(item => new UploadTask(item))
    value.syncList = toArray(value.syncList).map(item => new SyncTask(item))
  } catch (error) {
    console.error('恢复已完成任务失败:', error)
    value.downloadList = []
    value.uploadList = []
    value.syncList = []
    removeStorageKey('finish')
  }
})

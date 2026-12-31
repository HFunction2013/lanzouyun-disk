import * as http from '../http'
import cheerio from 'cheerio'
import {Matcher} from './matcher'
import {config, Config} from '../../renderer/store/Config'
import {SessionExpiredError} from '../errors'
import {isLoginPageHtml, resolveUrl} from '../util'

enum PROFILE_EL {
  个性域名 = '个性域名', // domain
  最近登录时间 = '最近登录时间', // lastLogin
  允许上传类型 = '允许上传类型', // supportList
  单个文件大小 = '单个文件大小', // maxSize
  安全验证 = '安全验证', // verification
}

export async function profile() {
  const [main, my] = await Promise.all([
    http.request.get('mydisk.php').text(),
    http.request.get('mydisk.php?item=profile&action=mypower', {context: {hideMessage: true}}).text(),
  ])

  const $main = cheerio.load(main)
  const $my = cheerio.load(my)
  const profiles = $my('.mf')
    .filter((index, value) => {
      return Object.values(PROFILE_EL).some(name => $my('.mf1', value).text()?.includes(name))
    })
    .toArray()
    .reduce((prev, el) => {
      const label = $my('.mf1', el).text().trim().replace(/:$/, '')
      switch (label) {
        case PROFILE_EL.个性域名:
          return {...prev, domain: $my('#domaindiynow', el).text()}
        case PROFILE_EL.最近登录时间:
          return {...prev, lastLogin: $my('.mf2', el).text()}
        case PROFILE_EL.允许上传类型:
          return {...prev, supportList: ($my('.mf2', el).html() || '').split('<br>').join(',').split(',')}
        case PROFILE_EL.单个文件大小:
          return {...prev, maxSize: $my('font', el).text().trim()}
        case PROFILE_EL.安全验证:
          return {...prev, verification: $my('#phone_id', el).text().trim()}
      }
      return prev
    }, {} as Pick<Config, 'referer' | 'domain' | 'lastLogin' | 'maxSize' | 'verification'> & {supportList: string[]})

  const iframe = $main('iframe').attr('src')
  if (!iframe) {
    if (isLoginPageHtml(main)) {
      throw new SessionExpiredError()
    }
    throw new Error('获取账号配置失败：页面中未找到文件列表入口')
  }

  const mainUrl = resolveUrl(iframe, config.lanzouUrl)
  if (!mainUrl) {
    throw new Error('获取账号配置失败：账号地址无效')
  }

  const mainPage = await http.request.get(iframe).text()
  if (isLoginPageHtml(mainPage)) {
    throw new SessionExpiredError()
  }
  let ajaxData
  try {
    ajaxData = await Matcher.parseFileMoreAjax(mainPage)
  } catch (error: any) {
    throw new Error(`解析账号配置失败：${error?.message || '页面结构异常'}`)
  }
  if (!ajaxData || typeof ajaxData.url !== 'string' || !ajaxData.url) {
    throw new Error('解析账号配置失败：未找到文件列表接口')
  }

  return {
    ...profiles,
    more: ajaxData,
    referer: mainUrl,
  }
}

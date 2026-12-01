import { app } from 'electron'
import fs from 'fs'
import path from 'path'

// 极小的本地设置存储，只放界面/交互偏好，不写进聊天库（data.db 只存消息）
function settingsFile () {
  return path.join(app.getPath('userData'), 'settings.json')
}

export function getSetting (key, fallback) {
  try {
    const data = JSON.parse(fs.readFileSync(settingsFile(), 'utf8'))
    if (data && typeof data === 'object' && Object.prototype.hasOwnProperty.call(data, key)) {
      return data[key]
    }
    return fallback
  } catch (error) {
    // 文件不存在或内容损坏，一律回落到默认值
    return fallback
  }
}

export function setSetting (key, value) {
  try {
    let data = {}
    try {
      data = JSON.parse(fs.readFileSync(settingsFile(), 'utf8'))
    } catch (error) {
      data = {}
    }
    if (!data || typeof data !== 'object') data = {}
    data[key] = value
    fs.writeFileSync(settingsFile(), JSON.stringify(data))
  } catch (error) {
    // 偏好写不进去不影响主流程，静默忽略
  }
}

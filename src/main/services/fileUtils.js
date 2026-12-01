import fs from 'fs'
import path from 'path'
import { app } from 'electron'

// 同名文件不覆盖，按浏览器下载的老规矩加序号
export function uniquePath (dir, name) {
  const parsed = path.parse(name)
  let candidate = path.join(dir, name)
  let index = 1
  while (fs.existsSync(candidate)) {
    candidate = path.join(dir, `${parsed.name} (${index})${parsed.ext}`)
    index++
  }
  return candidate
}

// 系统的「下载」目录并不总能取到：Windows 上把「下载」重定向到一块不存在的盘符（比如没插 D 盘）时，
// app.getPath('downloads') 会直接抛 Failed to get 'downloads' path。
// 这里按「下载 → 文档 → 用户主目录 → 程序数据目录」逐级退让，返回第一个真实存在的目录；全都取不到返回空串。
export function getDefaultSaveDir () {
  for (const key of ['downloads', 'documents', 'home']) {
    try {
      const dir = app.getPath(key)
      if (dir && fs.existsSync(dir)) return dir
    } catch (error) {
      console.log(`getPath('${key}') failed: ${error.message}`)
    }
  }
  try {
    const dir = path.join(app.getPath('userData'), 'downloads')
    fs.mkdirSync(dir, { recursive: true })
    return dir
  } catch (error) {
    console.log('no usable save dir: ' + error.message)
    return ''
  }
}

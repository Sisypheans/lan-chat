// 菜单「清空聊天」：清掉本机全部聊天消息、挂在消息上的下载记录、本机共享副本与网络缓存。
// 只影响本机；对方库里的消息、以及已经下载到本地的文件都不动。
import { dialog } from 'electron'
import fs from 'fs'
import path from 'path'
import { countMessages, clearMessages } from './chatDb'
import { getShareDir } from '../server/server'

// 共享目录里的文件副本（只统计文件，忽略子目录）
function listSharedFiles () {
  const dir = getShareDir()
  try {
    if (!fs.existsSync(dir)) return []
    return fs.readdirSync(dir).filter((name) => {
      try {
        return fs.statSync(path.join(dir, name)).isFile()
      } catch (error) {
        return false
      }
    })
  } catch (error) {
    console.log('read share dir failed:', error)
    return []
  }
}

function removeSharedFiles (names) {
  const dir = getShareDir()
  let removed = 0
  for (const name of names) {
    try {
      fs.unlinkSync(path.join(dir, name))
      removed++
    } catch (error) {
      console.log('remove shared file failed:', name, error.message)
    }
  }
  return removed
}

function activeWindow () {
  const win = global.wc
  return win && !win.isDestroyed() ? win : null
}

export default async function clearChat () {
  const win = activeWindow()
  const total = await countMessages()
  const sharedFiles = listSharedFiles()

  const options = {
    type: 'warning',
    title: '清空聊天',
    message: `确定要清空本机全部聊天记录吗？（共 ${total} 条消息）`,
    detail: [
      '将删除：',
      `· ${total} 条聊天消息及其下载记录`,
      `· 本机共享目录里的 ${sharedFiles.length} 个文件副本（对方之后再点这些文件将无法下载）`,
      '· 网络缓存',
      '',
      '已下载到你本地的文件不会被删除。',
      '此操作不可恢复。'
    ].join('\n'),
    buttons: ['取消', '清空'],
    defaultId: 0,
    cancelId: 0,
    noLink: true
  }
  const { response } = win
    ? await dialog.showMessageBox(win, options)
    : await dialog.showMessageBox(options)
  if (response !== 1) return

  const result = await clearMessages()
  const removedFiles = removeSharedFiles(sharedFiles)
  let cacheCleared = false
  try {
    if (win) {
      await win.webContents.session.clearCache()
      cacheCleared = true
    }
  } catch (error) {
    console.log('clear http cache failed:', error.message)
  }

  if (!result.ok) {
    dialog.showErrorBox('清空失败', '聊天记录删除失败，请重启程序后重试。')
    return
  }

  // 让界面重新从库里读一遍：清空过程中若正好收到新消息，这条消息也会被一起带出来，不会两边不一致
  if (win) {
    win.webContents.send('chat-cleared', {
      messages: result.removed,
      files: removedFiles,
      cacheCleared
    })
  }
  console.log(`clear chat: messages=${result.removed} files=${removedFiles} cache=${cacheCleared}`)
}

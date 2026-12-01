/* eslint-disable no-case-declarations */
import { ipcMain, dialog } from 'electron'
import os from 'os'
import { takeSavePath } from './downloadQueue'
import { getDefaultSaveDir, uniquePath } from './fileUtils'
import { setDownloadPath } from './chatDb'
// 版本以package.json为基准。
const version = require('../../../package.json').version
// 您的下载地址
const baseUrl = 'http://127.0.0.1:25565/'
var Sysarch = null
var defaultDownloadUrL = null
// 识别操作系统位数D
os.arch().includes('64') ? Sysarch = 'win64' : Sysarch = 'win32'
// 识别操作系统
// linux自己修改后缀名哦，我没有linux就没有测试了
if (os.platform().includes('win32')) {
  defaultDownloadUrL = baseUrl + `electron_${version}_${Sysarch}.exe?${new Date().getTime()}`
} else if (os.platform().includes('linux')) {
  defaultDownloadUrL = baseUrl + `electron_${version}_${Sysarch}?${new Date().getTime()}`
} else {
  defaultDownloadUrL = baseUrl + `electron_${version}_mac.dmg?${new Date().getTime()}`
}
export default {
  download(mainWindow) {
    ipcMain.handle('start-download', (event, msg) => {
      mainWindow.webContents.downloadURL(msg?.downloadUrL || defaultDownloadUrL)
    })
    mainWindow.webContents.session.on('will-download', (event, item, webContents) => {
      // 优先用用户在保存对话框里选好的路径；没有排队路径时退回可用的默认目录，同名加序号不覆盖
      const pendingItem = takeSavePath()
      let chosenPath = pendingItem && pendingItem.filePath
      if (!chosenPath) {
        const dir = getDefaultSaveDir()
        // 一个目录都取不到时不调 setSavePath，交给 Electron 自己弹保存框，免得在这里抛错中断下载
        if (dir) chosenPath = uniquePath(dir, item.getFilename())
      }
      const filePath = chosenPath
      if (filePath) item.setSavePath(filePath)
      // 下载进度
      item.on('updated', (event, state) => {
        switch (state) {
          case 'progressing':
            mainWindow.webContents.send('download-progress', (item.getReceivedBytes() / item.getTotalBytes() * 100).toFixed(0))
            break
          case 'interrupted ':
            mainWindow.webContents.send('download-paused', true)
            break
          default:

            break
        }
      })
      // 下载完成或失败
      item.once('done', (event, state) => {
        switch (state) {
          case 'completed':
            // 没指定过路径时（交给 Electron 弹的保存框）以最终落地路径为准
            const savedPath = filePath || item.getSavePath()
            const data = {
              filePath: savedPath,
              fileId: pendingItem ? pendingItem.fileId : ''
            }
            // 先把下载位置写进对应的消息文档，再通知界面，避免界面与库短暂不一致
            const notify = () => {
              if (!mainWindow.isDestroyed()) mainWindow.webContents.send('download-done', data)
            }
            if (data.fileId) {
              setDownloadPath(data.fileId, savedPath).then(notify, notify)
            } else {
              notify()
            }
            break
          case 'interrupted':
            mainWindow.webContents.send('download-error', true)
            dialog.showErrorBox('下载出错', '下载中断：可能是对方已退出程序或清理了共享文件，请确认对方在线后重试。')
            break
          default:
            break
        }
      })
    })
  }
}

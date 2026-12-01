import { ipcMain, dialog, shell, BrowserWindow } from 'electron'
import fs from 'fs'
import path from 'path'
import crypto from 'crypto'
import Server from '../server/index'
import Client from '../server/multicast'
import { getShareDir } from '../server/server'
import { listMessages, findDownloadPath, clearDownloadPath } from './chatDb'
import { getSetting, setSetting } from './settings'
import { pushSavePath } from './downloadQueue'
import { getDefaultSaveDir } from './fileUtils'
import { winURL } from '../config/StaticPath'

function randomId () {
  return crypto.randomBytes(8).toString('hex')
}

function sendErrorBox (error) {
  const message = error && error.message ? error.message : String(error)
  dialog.showErrorBox('错误', message)
}

export default {
  Mainfunc (mainWindow, IsUseSysTitle) {
    ipcMain.handle('IsUseSysTitle', async () => {
      return IsUseSysTitle
    })
    ipcMain.handle('windows-mini', (event, args) => {
      BrowserWindow.fromWebContents(event.sender)?.minimize()
    })
    ipcMain.handle('window-max', async (event, args) => {
      if (BrowserWindow.fromWebContents(event.sender)?.isMaximized()) {
        BrowserWindow.fromWebContents(event.sender)?.restore()
        return { status: false }
      } else {
        BrowserWindow.fromWebContents(event.sender)?.maximize()
        return { status: true }
      }
    })
    ipcMain.handle('window-close', (event, args) => {
      BrowserWindow.fromWebContents(event.sender)?.close()
    })
    ipcMain.handle('open-messagebox', async (event, arg) => {
      const res = await dialog.showMessageBox(mainWindow, {
        type: arg.type || 'info',
        title: arg.title || '',
        buttons: arg.buttons || [],
        message: arg.message || '',
        noLink: arg.noLink || true
      })
      return res
    })
    ipcMain.handle('open-errorbox', (event, arg) => {
      dialog.showErrorBox(
        arg.title,
        arg.message
      )
    })
    ipcMain.handle('statr-server', async () => {
      try {
        const serveStatus = await Server.StatrServer()
        console.log(serveStatus)
        return serveStatus
      } catch (error) {
        dialog.showErrorBox(
          '错误',
          error
        )
      }
    })
    ipcMain.handle('send-msg', (event, arg) => {
      try {
        Client.sendMsg(arg)
      } catch (error) {
        sendErrorBox(error)
      }
    })
    // 渲染层启动时从数据库读取聊天记录
    ipcMain.handle('chat-history', async () => {
      const messages = await listMessages()
      return { selfId: Client.getSenderId(), messages }
    })
    ipcMain.handle('share-file', async () => {
      try {
        const result = await dialog.showOpenDialog(mainWindow, {
          title: '选择要发送的文件',
          properties: ['openFile', 'multiSelections']
        })
        if (result.canceled || !result.filePaths || result.filePaths.length === 0) {
          return null
        }
        const port = global.fileServerPort
        if (!port) throw new Error('内置文件服务尚未启动，请稍后再试。')
        const shareDir = getShareDir()
        const files = []
        for (const source of result.filePaths) {
          const id = randomId()
          const name = path.basename(source)
          const size = fs.statSync(source).size
          fs.copyFileSync(source, path.join(shareDir, id))
          // 只发文件标识，不发地址：地址在点下载那一刻现问，发送方换 IP / 换端口都不影响
          const meta = { id, name, size }
          files.push({ ...meta })
          Client.sendMsg({ type: 'file', file: meta })
        }
        return files
      } catch (error) {
        sendErrorBox(error)
        return null
      }
    })
    ipcMain.handle('clean-share', () => {
      try {
        const shareDir = getShareDir()
        let count = 0
        for (const name of fs.readdirSync(shareDir)) {
          const target = path.join(shareDir, name)
          if (fs.statSync(target).isFile()) {
            fs.unlinkSync(target)
            count++
          }
        }
        return count
      } catch (error) {
        sendErrorBox(error)
        return 0
      }
    })
    // 自己发的文件：本机共享目录里就是那份副本，直接在资源管理器里定位，不再复制一份到下载目录
    ipcMain.handle('reveal-file', (event, arg) => {
      const safeId = path.basename(String((arg && arg.fileId) || ''))
      if (!safeId) return { ok: false, message: '文件信息不完整，无法定位' }
      const target = path.join(getShareDir(), safeId)
      if (!fs.existsSync(target)) {
        return { ok: false, message: '本地共享副本已不存在，可能已被「清理共享」删除' }
      }
      shell.showItemInFolder(target)
      return { ok: true }
    })
    // 下载别人共享的文件：下过且文件还在就直接定位；否则先确认对方在线，再让用户选保存位置
    ipcMain.handle('download-file', async (event, arg) => {
      const { senderId, fileId, name } = arg || {}
      const safeId = path.basename(String(fileId || ''))
      const safeName = path.basename(String(name || safeId))
      try {
        if (!safeId) return { ok: false, message: '文件信息不完整，无法下载' }
        // 之前下过且文件还在：直接定位，不再问地址、不再弹保存框
        // 文件是否存在只在点击这一刻检查，启动读库时不做文件系统探测
        const recorded = await findDownloadPath(safeId)
        if (recorded && fs.existsSync(recorded)) {
          shell.showItemInFolder(recorded)
          return { ok: true, opened: true }
        }
        // 记录还在但文件被移动/删除：清掉这条记录，走正常下载，并让界面去掉「已保存」标记
        const recordCleared = !!recorded
        if (recordCleared) await clearDownloadPath(safeId)
        const offer = await Client.requestFile(senderId, safeId)
        if (!offer) {
          return { ok: false, message: '对方不在线或文件已被清理，暂时无法下载', recordCleared }
        }
        // 默认目录沿用上次选择的位置；记住的目录被删、或系统取不到「下载」目录，就逐级退让
        const remembered = getSetting('lastSaveDir', '')
        const defaultDir = remembered && fs.existsSync(remembered) ? remembered : getDefaultSaveDir()
        const dialogOptions = { title: '保存文件' }
        // 一个可用目录都没有时不写 defaultPath，让系统保存框用它自己的默认位置，而不是在这里报错
        if (defaultDir) dialogOptions.defaultPath = path.join(defaultDir, safeName)
        const picked = await dialog.showSaveDialog(mainWindow, dialogOptions)
        // 用户取消：不发请求、不下载，也不改上次目录
        if (picked.canceled || !picked.filePath) return null
        setSetting('lastSaveDir', path.dirname(picked.filePath))
        pushSavePath(picked.filePath, safeId)
        const url = `http://${offer.address}:${offer.port}/share/${encodeURIComponent(safeId)}?name=${encodeURIComponent(safeName)}`
        mainWindow.webContents.downloadURL(url)
        // 开始下载不单独提示，完成时由 download-done 告知落地路径
        return { ok: true, recordCleared }
      } catch (error) {
        sendErrorBox(error)
        return { ok: false, message: error.message }
      }
    })
    // ipcMain.on('receive-msg', (event) => {
    //   event.returnValue = Client.receiveMsg();
    // // })
    // ipcMain.on('asynchronous-message', (event, arg) => {
    //   console.log('asynchronous-message trigger')
    //   event.sender.send('receive-msg', arg)
    // })
    ipcMain.handle('stop-server', async (event, arg) => {
      try {
        const serveStatus = await Server.StopServer()
        return serveStatus
      } catch (error) {
        dialog.showErrorBox(
          '错误',
          error
        )
      }
    })
    ipcMain.handle('open-win', (event, arg) => {
      const ChildWin = new BrowserWindow({
        height: 595,
        useContentSize: true,
        width: 842,
        autoHideMenuBar: true,
        minWidth: 842,
        show: false,
        frame: IsUseSysTitle,
        webPreferences: {
          nodeIntegration: true,
          webSecurity: false,
          // 如果是开发模式可以使用devTools
          devTools: process.env.NODE_ENV === 'development',
          // devTools: true,
          // 在macos中启用橡皮动画
          scrollBounce: process.platform === 'darwin',
          // 临时修复打开新窗口报错
          contextIsolation: false
        }
      })
      ChildWin.loadURL(winURL + `#${arg.url}`)
      ChildWin.webContents.once('dom-ready', () => {
        ChildWin.show()
        ChildWin.webContents.send('send-data', arg.sendData)
        if (arg.IsPay) {
          // 检查支付时候自动关闭小窗口
          const testUrl = setInterval(() => {
            const Url = ChildWin.webContents.getURL()
            if (Url.includes(arg.PayUrl)) {
              ChildWin.close()
            }
          }, 1200)
          ChildWin.on('close', () => {
            clearInterval(testUrl)
          })
        }
      })
    })
  }
}

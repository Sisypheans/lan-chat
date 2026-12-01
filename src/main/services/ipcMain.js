import { ipcMain, dialog, BrowserWindow } from 'electron'
import fs from 'fs'
import path from 'path'
import crypto from 'crypto'
import { getLanAddress } from './networkService'
import Server from '../server/index'
import Client from '../server/multicast'
import { getShareDir } from '../server/server'
import { listMessages } from './chatDb'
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
        const host = getLanAddress()
        if (!host) throw new Error('未找到可用的局域网网卡，请检查网络连接后重试。')
        const shareDir = getShareDir()
        const files = []
        for (const source of result.filePaths) {
          const id = randomId()
          const name = path.basename(source)
          const size = fs.statSync(source).size
          fs.copyFileSync(source, path.join(shareDir, id))
          const url = `http://${host}:${port}/share/${id}?name=${encodeURIComponent(name)}`
          files.push({ id, name, size, url })
          Client.sendMsg({ type: 'file', file: { id, name, size, url } })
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

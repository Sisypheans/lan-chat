/* eslint-disable no-console */
import config from '@config'
import { getLanAddress } from '../../services/networkService'
import { saveMessage } from '../../services/chatDb'
import { getShareDir } from '../server'
import path from 'path'
import fs from 'fs'
import crypto from 'crypto'
import { app } from 'electron'
const dgram = require('dgram')
var client = dgram.createSocket('udp4')

const seen = new Set()
const SEEN_LIMIT = 500

// 待响应的文件地址查询：reqId -> resolve(offer)
const pendingRequests = new Map()
const REQUEST_TIMEOUT = 4000

function randomId () {
  return crypto.randomBytes(8).toString('hex')
}

function getSenderId () {
  const dir = app.getPath('userData')
  const file = path.join(dir, 'identity.json')
  try {
    if (fs.existsSync(file)) {
      const saved = JSON.parse(fs.readFileSync(file, 'utf8'))
      if (saved && saved.id) return saved.id
    }
  } catch (error) {
    console.log('read identity failed:', error)
  }
  const id = randomId()
  try {
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true })
    fs.writeFileSync(file, JSON.stringify({ id }))
  } catch (error) {
    console.log('save identity failed:', error)
  }
  return id
}

let senderId = null

function currentSenderId () {
  if (!senderId) senderId = getSenderId()
  return senderId
}

client.on('close', () => {
  console.log('client closed')
})

client.on('error', (err) => {
  console.log('client error' + err)
})

client.on('listening', () => {
  console.log('client listening...')
  client.setBroadcast(true)
  client.setMulticastTTL(128)
  client.addMembership(config.multicastIp)
})

client.on('message', (msg, rinfo) => {
  let data
  try {
    data = JSON.parse(msg.toString())
  } catch (error) {
    console.log('drop malformed message from ' + rinfo.address)
    return
  }

  if (data.senderId === currentSenderId()) return
  if (!data.msgId) return
  if (seen.has(data.msgId)) return
  seen.add(data.msgId)
  if (seen.size > SEEN_LIMIT) {
    const oldest = seen.values().next().value
    seen.delete(oldest)
  }

  // 文件地址的请求/应答：只用于交换「文件现在在哪」，不进库、不推给界面
  if (data.type === 'file-request') {
    replyFileOffer(data, rinfo)
    return
  }
  if (data.type === 'file-offer') {
    const settle = pendingRequests.get(data.reqId)
    if (settle) settle({ address: rinfo.address, port: data.port })
    return
  }

  console.log(`receive message from ${rinfo.address}: ${msg}`)

  saveMessage(data)

  if (global.wc && !global.wc.isDestroyed()) {
    global.wc.send('receive-msg', data)
  }
})

// 有人来问「这个文件在哪」：确认自己还留着这个文件，再把当前的端口单播回去。
// 地址不写死在包里，由请求方用收到的真实来源地址，多网卡时也不会取错网段。
function replyFileOffer (data, rinfo) {
  if (data.targetId !== currentSenderId()) return
  const port = global.fileServerPort
  if (!port) return
  const fileId = path.basename(String(data.fileId || ''))
  if (!fileId) return
  let exists = false
  try {
    const full = path.join(getShareDir(), fileId)
    exists = fs.existsSync(full) && fs.statSync(full).isFile()
  } catch (error) {
    console.log('probe shared file failed:', error)
  }
  // 文件已被清理就不回复，请求方按超时当作「拿不到」
  if (!exists) return
  const offer = {
    msgId: randomId(),
    senderId: currentSenderId(),
    ip: getLanAddress() || '',
    ctime: Date.now(),
    type: 'file-offer',
    reqId: data.reqId,
    port
  }
  client.send(JSON.stringify(offer), rinfo.port, rinfo.address, (err) => {
    if (err) console.log('send file-offer failed:', err)
  })
}

// 下载前现问一次文件地址；对方离线或文件没了都会 resolve(null)
function requestFile (targetId, fileId) {
  return new Promise((resolve) => {
    if (!targetId || !fileId) return resolve(null)
    const reqId = randomId()
    const timer = setTimeout(() => {
      pendingRequests.delete(reqId)
      resolve(null)
    }, REQUEST_TIMEOUT)
    pendingRequests.set(reqId, (offer) => {
      clearTimeout(timer)
      pendingRequests.delete(reqId)
      resolve(offer)
    })
    const packet = {
      msgId: randomId(),
      senderId: currentSenderId(),
      ip: getLanAddress() || '',
      ctime: Date.now(),
      type: 'file-request',
      reqId,
      targetId,
      fileId
    }
    client.send(JSON.stringify(packet), config.multicastPort, config.multicastIp, (err) => {
      if (!err) return
      clearTimeout(timer)
      pendingRequests.delete(reqId)
      resolve(null)
    })
    console.log('request file address: ' + JSON.stringify(packet))
  })
}

client.bind(config.multicastPort)

export default {
  getSenderId () {
    return currentSenderId()
  },

  // 查询对方文件的当前地址，返回 { address, port } 或 null
  requestFile (targetId, fileId) {
    return requestFile(targetId, fileId)
  },

  sendMsg (payload) {
    const data = {
      msgId: randomId(),
      senderId: currentSenderId(),
      ip: getLanAddress() || '',
      msg: typeof payload === 'string' ? payload : (payload.msg || ''),
      type: typeof payload === 'object' && payload.type ? payload.type : 'text',
      ctime: Date.now(),
    }
    if (typeof payload === 'object' && payload.file) {
      data.file = payload.file
    }
    console.log('send message: ' + JSON.stringify(data))
    saveMessage(data)
    client.send(JSON.stringify(data), config.multicastPort, config.multicastIp)
  },
}

/* eslint-disable no-console */
import config from '@config'
import { getLanAddress } from '../../services/networkService'
import path from 'path'
import fs from 'fs'
import crypto from 'crypto'
import { app } from 'electron'
const dgram = require('dgram')
var client = dgram.createSocket('udp4')
var NeDB = require('nedb')
var db = new NeDB({
  filename: './data.db',
  autoload: true,
})

const seen = new Set()
const SEEN_LIMIT = 500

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

  console.log(`receive message from ${rinfo.address}: ${msg}`)

  db.insert(data, (err, doc) => {
    if (err) console.log('insert failed:', err)
  })

  if (global.wc && !global.wc.isDestroyed()) {
    global.wc.send('receive-msg', data)
  }
})

client.bind(config.multicastPort)

export default {
  getSenderId () {
    return currentSenderId()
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
    db.insert(data, (err, doc) => {
      if (err) console.log('insert failed:', err)
    })
    client.send(JSON.stringify(data), config.multicastPort, config.multicastIp)
  },
}

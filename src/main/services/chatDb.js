// 全局唯一的聊天数据库：所有消息统一写入 userData/data.db
import { app } from 'electron'
import path from 'path'

const NeDBModule = require('@seald-io/nedb')
const Datastore = NeDBModule.Datastore || NeDBModule

let db = null

export function getDbFile () {
  return path.join(app.getPath('userData'), 'data.db')
}

export function getDb () {
  if (!db) {
    db = new Datastore({
      filename: getDbFile(),
      autoload: true
    })
  }
  return db
}

// 写入一条消息，返回落库后的文档
export function saveMessage (doc) {
  return new Promise((resolve) => {
    getDb().insert(doc, (err, saved) => {
      if (err) console.log('insert failed:', err)
      resolve(saved || null)
    })
  })
}

// 按时间正序读取历史消息
export function listMessages (limit = 1000) {
  return new Promise((resolve) => {
    getDb()
      .find({})
      .sort({ ctime: 1 })
      .limit(limit)
      .exec((err, docs) => {
        if (err) {
          console.log('query failed:', err)
          return resolve([])
        }
        resolve(docs || [])
      })
  })
}

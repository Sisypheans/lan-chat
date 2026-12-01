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

export function countMessages () {
  return new Promise((resolve) => {
    getDb().count({}, (err, num) => {
      if (err) {
        console.log('count failed:', err)
        return resolve(0)
      }
      resolve(num || 0)
    })
  })
}

// 清空全部聊天消息（连同挂在消息上的下载记录），成功后立刻压缩一次数据文件。
// NeDB 只追加不回收，不压缩的话 data.db 会保留删除前的全部字节。
export function clearMessages () {
  return new Promise((resolve) => {
    getDb().remove({}, { multi: true }, (err, num) => {
      if (err) {
        console.log('clear messages failed:', err)
        return resolve({ ok: false, removed: 0 })
      }
      getDb().compactDatafile((compactErr) => {
        if (compactErr) console.log('compact datafile failed:', compactErr)
        resolve({ ok: true, removed: num || 0, compacted: !compactErr })
      })
    })
  })
}

// 下载记录直接挂在消息文档上：一次 chat-history 就能把「下到哪了」一起带回来。

// file.id 是每次发送时生成的随机标识，全局唯一，所以用 file.id 定位即可。
export function setDownloadPath (fileId, filePath) {
  return new Promise((resolve) => {
    if (!fileId || !filePath) return resolve(0)
    getDb().update({ 'file.id': fileId }, { $set: { downloadPath: filePath } }, { multi: true }, (err, num) => {
      if (err) console.log('save downloadPath failed:', err)
      resolve(num || 0)
    })
  })
}

export function clearDownloadPath (fileId) {
  return new Promise((resolve) => {
    if (!fileId) return resolve(0)
    getDb().update({ 'file.id': fileId }, { $unset: { downloadPath: true } }, { multi: true }, (err, num) => {
      if (err) console.log('clear downloadPath failed:', err)
      resolve(num || 0)
    })
  })
}

export function findDownloadPath (fileId) {
  return new Promise((resolve) => {
    if (!fileId) return resolve(null)
    getDb().findOne({ 'file.id': fileId }, (err, doc) => {
      if (err) {
        console.log('query downloadPath failed:', err)
        return resolve(null)
      }
      resolve(doc && doc.downloadPath ? doc.downloadPath : null)
    })
  })
}

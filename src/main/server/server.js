import express from 'express'
import path from 'path'
import fs from 'fs'
import { app as electronApp } from 'electron'
const app = express()
var NeDB = require('nedb')

var db = new NeDB({
  filename: './data.db',
  autoload: true,
})

let shareDir = null

function getShareDir () {
  if (!shareDir) {
    shareDir = path.join(electronApp.getPath('userData'), 'share')
    if (!fs.existsSync(shareDir)) {
      fs.mkdirSync(shareDir, { recursive: true })
    }
    app.get('/share/:id', (req, res) => {
      const id = path.basename(req.params.id)
      const filePath = path.join(shareDir, id)
      if (!fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) {
        return res.status(404).send('file not found')
      }
      const name = req.query.name || id
      res.setHeader('Content-Disposition', `attachment; filename*=UTF-8''${encodeURIComponent(name)}`)
      res.sendFile(filePath)
    })
  }
  return shareDir
}

app.get('/data', (req, res) => {

  db.find({}).sort({ctime: -1, _id: 1}).exec(function (err, docs) {
    res.send(docs)
  });
  console.log("find success")
})


app.post('/data', (req, res) => {
  var d = {
    "ip":"192.168.3.3",
    "mac":"aa-bb-cc-dd-ee",
    "msg":"sssss",
  }
  insert(d)
  res.send(JSON.stringify("success"))
})


function insert(d) {
  var time = (new Date()).getTime();
  db.insert({
    "preId":d.preId,
    "ip":d.ip,
    "mac":d.mac,
    "msg":d.msg,
    "type":"0",
    "ctime":time
  }, function(err, doc) {
      console.log('insert:', doc)
  })
}

export default app
export { getShareDir }

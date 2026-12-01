/* eslint-disable prefer-promise-reject-errors */
import app from './server'
import http from 'http'
import config from '@config'

const MAX_PORT_TRIES = 20

export default {
  StatrServer () {
    return new Promise((resolve, reject) => {
      let port = config.BuiltInServerPort
      let tries = 0
      const server = http.createServer(app)

      const listen = () => {
        server.listen(port)
      }

      server.on('error', (error) => {
        if (error.code === 'EADDRINUSE' && tries < MAX_PORT_TRIES) {
          tries++
          port++
          console.log(`port ${port - 1} in use, trying ${port}`)
          return listen()
        }
        switch (error.code) {
          case 'EACCES':
            reject('权限不足内置服务器启动失败，请使用管理员权限运行。')
            break
          case 'EADDRINUSE':
            reject('端口连续被占用，请关闭占用端口的程序后再试。')
            break
          default:
            reject(error)
        }
      })

      server.on('listening', () => {
        global.fileServerPort = port
        console.log(`file server listening on ${port}`)
        resolve('服务端运行中')
      })

      listen()
    })
  }
}

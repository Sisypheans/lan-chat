import process from 'node:process'
import { createRequire } from 'node:module'
import { deleteAsync } from 'del'
import chalk from 'chalk'
import cfonts from 'cfonts'
import Multispinner from 'multispinner'
import webpack from 'webpack'

const require = createRequire(import.meta.url)

process.env.NODE_ENV = 'production'

const mainConfig = require('./webpack.main.config.js')
const rendererConfig = require('./webpack.renderer.config.js')

const doneLog = chalk.bgGreen.white(' DONE ') + ' '
const errorLog = chalk.bgRed.white(' ERROR ') + ' '
const okayLog = chalk.bgBlue.white(' OKAY ') + ' '
const isCI = process.env.CI || false

// Keep build/icons (app icons) and the installer output out of the wipe list.
const CLEAN_PATTERNS = [
  'dist/electron/**',
  'build/**',
  '!build/icons',
  '!build/icons/**'
]

if (process.env.BUILD_TARGET === 'clean') {
  await clean()
} else if (process.env.BUILD_TARGET === 'web') {
  web()
} else {
  build()
}

async function clean () {
  await deleteAsync(CLEAN_PATTERNS, { force: true })
  console.log(`\n${doneLog}clear done`)
  process.exit()
}

async function build () {
  greeting()

  await deleteAsync(CLEAN_PATTERNS, { force: true })

  const tasks = ['main', 'renderer']
  const m = new Multispinner(tasks, {
    preText: 'building',
    postText: 'process'
  })

  let results = ''

  m.on('success', () => {
    process.stdout.write('\x1B[2J\x1B[0f')
    console.log(`\n\n${results}`)
    console.log(`${okayLog}take it away ${chalk.yellow('`electron-builder`')}\n`)
    process.exit()
  })

  pack(mainConfig).then(result => {
    results += result + '\n\n'
    m.success('main')
  }).catch(err => {
    m.error('main')
    console.log(`\n  ${errorLog}failed to build main process`)
    console.error(`\n${err}\n`)
    process.exit(1)
  })

  pack(rendererConfig).then(result => {
    results += result + '\n\n'
    m.success('renderer')
  }).catch(err => {
    m.error('renderer')
    console.log(`\n  ${errorLog}failed to build renderer process`)
    console.error(`\n${err}\n`)
    process.exit(1)
  })
}

function pack (config) {
  return new Promise((resolve, reject) => {
    config.mode = 'production'
    webpack(config, (err, stats) => {
      if (err) reject(err.stack || err)
      else if (stats.hasErrors()) {
        let err = ''

        stats.toString({
          chunks: false,
          colors: true
        })
          .split(/\r?\n/)
          .forEach(line => {
            err += `    ${line}\n`
          })

        reject(err)
      } else {
        resolve(stats.toString({
          chunks: false,
          colors: true
        }))
      }
    })
  })
}

function web () {
  rendererConfig.mode = 'production'
  webpack(rendererConfig, (err, stats) => {
    if (err || stats.hasErrors()) console.log(err)

    console.log(stats.toString({
      chunks: false,
      colors: true
    }))

    process.exit()
  })
}

function greeting () {
  const cols = process.stdout.columns
  let text = ''

  if (cols > 85) text = `let's-build`
  else if (cols > 60) text = `let's-|build`
  else text = false

  if (text && !isCI) {
    cfonts.say(text, {
      colors: ['yellow'],
      font: 'simple3d',
      space: false
    })
  } else console.log(chalk.yellow.bold(`\n  let's-build`))
  console.log()
}

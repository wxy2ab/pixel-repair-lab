#!/usr/bin/env node
/**
 * 一步完成：拉取远程代码 → 按需安装依赖 → 构建 → 重启本地服务。
 *
 *   npm run refresh                 拉取、构建，并以生产模式重启
 *   npm run refresh -- --lan        同时监听局域网，方便手机或平板访问
 *   npm run refresh -- --dev        以开发模式重启（带热更新）
 *   npm run refresh -- --port 5180  换一个端口
 *   npm run refresh -- --no-pull    不拉取，只用当前代码重启
 *
 * 旧进程通过仓库根目录的 .refresh.pid 识别，服务日志写入 .refresh.log。
 */
import { spawn, spawnSync } from 'node:child_process'
import { closeSync, existsSync, mkdirSync, openSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import net from 'node:net'
import { homedir, networkInterfaces } from 'node:os'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../', import.meta.url))
const pidFile = join(root, '.refresh.pid')
const logFile = join(root, '.refresh.log')
const windows = process.platform === 'win32'
const npm = windows ? 'npm.cmd' : 'npm'

const help = [
  'npm run refresh [选项]',
  '',
  '  --lan              同时监听局域网（默认只允许本机访问）',
  '  --dev              使用开发模式启动（带热更新），默认生产模式',
  '  --port <端口>      覆盖 .env 中的 PORT',
  '  --no-pull          跳过 git pull',
  '  --no-install       跳过依赖安装检查',
  '  --no-build         跳过构建（仅适用于 --dev）',
  '  --help             显示本说明',
].join('\n')

function parseArgs(argv) {
  const options = { lan: false, dev: false, port: undefined, pull: true, install: true, build: true }
  for (let index = 0; index < argv.length; index++) {
    const arg = argv[index]
    if (arg === '--help' || arg === '-h') return { help: true }
    else if (arg === '--lan') options.lan = true
    else if (arg === '--dev') options.dev = true
    else if (arg === '--no-pull') options.pull = false
    else if (arg === '--no-install') options.install = false
    else if (arg === '--no-build') options.build = false
    else if (arg === '--port') options.port = Number(argv[++index])
    else if (arg.startsWith('--port=')) options.port = Number(arg.slice('--port='.length))
    else throw new Error(`未知参数：${arg}\n\n${help}`)
  }
  if (options.port !== undefined && (!Number.isInteger(options.port) || options.port < 0 || options.port > 65535)) {
    throw new Error('--port 需要 0 到 65535 之间的整数。')
  }
  return options
}

function run(command, args, { capture = false } = {}) {
  const result = spawnSync(command, args, {
    cwd: root,
    stdio: capture ? 'pipe' : 'inherit',
    shell: windows,
    encoding: 'utf8',
  })
  if (result.error) throw result.error
  if (result.status !== 0) {
    const detail = capture && result.stderr ? `\n${result.stderr.trim()}` : ''
    throw new Error(`执行失败：${command} ${args.join(' ')}${detail}`)
  }
  return capture ? result.stdout : ''
}

function git(...args) {
  return run('git', args, { capture: true }).trim()
}

function step(title) {
  console.log(`\n▸ ${title}`)
}

function hasUpstream() {
  const result = spawnSync('git', ['rev-parse', '--abbrev-ref', '--symbolic-full-name', '@{u}'], { cwd: root, stdio: 'ignore' })
  return result.status === 0
}

function pull(options) {
  if (!options.pull) return { before: git('rev-parse', 'HEAD'), changed: [] }
  const before = git('rev-parse', 'HEAD')
  if (!hasUpstream()) {
    step('拉取远程代码')
    console.log('当前分支没有上游分支，跳过拉取')
    return { before, changed: [] }
  }
  step('拉取远程代码')
  const result = spawnSync('git', ['pull', '--ff-only'], { cwd: root, stdio: 'inherit' })
  if (result.error) throw result.error
  if (result.status !== 0) {
    throw new Error('git pull 未能快进合并。请先手动处理本地改动或分支差异，再重新运行。')
  }
  const after = git('rev-parse', 'HEAD')
  if (before === after) {
    console.log(`已是最新（${after.slice(0, 7)}）`)
    return { before, changed: [] }
  }
  const changed = git('diff', '--name-only', `${before}..${after}`).split('\n').filter(Boolean)
  console.log(`更新到 ${after.slice(0, 7)}，${changed.length} 个文件有变化`)
  return { before, changed }
}

function install(changed, options) {
  if (!options.install) return
  const needsInstall = !existsSync(join(root, 'node_modules', 'tsx', 'package.json'))
  const lockChanged = changed.includes('package-lock.json') || changed.includes('package.json')
  if (!needsInstall && !lockChanged) return
  step(needsInstall ? '安装依赖（首次运行）' : '依赖有变化，重新安装')
  run(npm, ['ci', '--include=dev'])
}

function build(options) {
  if (!options.build) return
  step('构建')
  run(npm, ['run', 'build'])
}

function portFromEnv() {
  const file = join(root, '.env')
  if (!existsSync(file)) return 5173
  const match = /^\s*PORT\s*=\s*(\d+)\s*$/m.exec(readFileSync(file, 'utf8'))
  return match ? Number(match[1]) : 5173
}

function dataDirectory() {
  if (process.env.PIXEL_REPAIR_DATA_DIR) return resolve(root, process.env.PIXEL_REPAIR_DATA_DIR)
  const preferred = process.platform === 'darwin'
    ? join(homedir(), 'Library', 'Application Support', 'PixelRepairLab')
    : process.platform === 'win32'
      ? join(process.env.LOCALAPPDATA || join(homedir(), 'AppData', 'Local'), 'PixelRepairLab')
      : join(process.env.XDG_DATA_HOME || join(homedir(), '.local', 'share'), 'pixel-repair-lab')
  try {
    mkdirSync(preferred, { recursive: true, mode: 0o700 })
    return preferred
  } catch {
    // 某些受限环境写不进用户目录，退回到仓库内已被忽略的目录。
    const fallback = join(root, '.local-data')
    mkdirSync(fallback, { recursive: true, mode: 0o700 })
    console.log(`默认数据目录不可写，改用 ${fallback}`)
    return fallback
  }
}

function probe(port, timeout = 400) {
  return new Promise(done => {
    const socket = net.connect({ port, host: '127.0.0.1' })
    const finish = value => {
      socket.destroy()
      done(value)
    }
    socket.setTimeout(timeout)
    socket.once('connect', () => finish(true))
    socket.once('timeout', () => finish(false))
    socket.once('error', () => finish(false))
  })
}

async function waitUntil(test, timeout, interval = 250) {
  const deadline = Date.now() + timeout
  while (Date.now() < deadline) {
    if (await test()) return true
    await new Promise(resolve => setTimeout(resolve, interval))
  }
  return test()
}

function readPidFile() {
  if (!existsSync(pidFile)) return undefined
  const text = readFileSync(pidFile, 'utf8').trim()
  try {
    const value = JSON.parse(text)
    if (Number.isInteger(value?.pid) && value.pid > 0) return { pid: value.pid, port: Number(value.port) || undefined }
  } catch {
    // 兼容早期只写进程号的格式。
  }
  const pid = Number(text)
  return Number.isInteger(pid) && pid > 0 ? { pid } : undefined
}

async function stop(pid, port) {
  step(`停止旧服务（PID ${pid}）`)
  try {
    process.kill(pid, 'SIGTERM')
  } catch {
    // 进程可能刚好退出。
  }
  const closed = port === undefined
    ? await waitUntil(async () => !isRunning(pid), 10000)
    : await waitUntil(async () => !(await probe(port)), 10000)
  if (closed) return
  try {
    process.kill(pid, 'SIGKILL')
  } catch {
    // 忽略：下面按端口或进程再判断。
  }
  if (port === undefined) await waitUntil(async () => !isRunning(pid), 5000)
  else await waitUntil(async () => !(await probe(port)), 5000)
}

async function prepare(port) {
  const previous = readPidFile()
  const previousRunning = previous !== undefined && isRunning(previous.pid)
  const busy = await probe(port)
  const samePort = previous !== undefined && (previous.port === undefined || previous.port === port)
  if (busy && !(previousRunning && samePort)) {
    throw new Error(`端口 ${port} 已被其它进程占用。请先停止它，或删掉 .refresh.pid 后再运行。`)
  }
  if (previousRunning && samePort) await stop(previous.pid, port)
  else if (previousRunning) await stop(previous.pid, previous.port)
  rmSync(pidFile, { force: true })
  if (await probe(port)) throw new Error(`端口 ${port} 仍被占用，请手动结束后重试。`)
}

function isRunning(pid) {
  try {
    process.kill(pid, 0)
    return true
  } catch {
    return false
  }
}

function lanAddresses() {
  const addresses = []
  for (const entries of Object.values(networkInterfaces())) {
    for (const entry of entries ?? []) {
      if (entry.family === 'IPv4' && !entry.internal) addresses.push(entry.address)
    }
  }
  return addresses
}

function start(port, options) {
  step('启动服务')
  const args = []
  if (process.allowedNodeEnvironmentFlags.has('--experimental-sqlite')) args.push('--experimental-sqlite')
  args.push('--env-file-if-exists=.env', '--import', 'tsx', 'src/server/index.ts')
  if (!options.dev) args.push('--production')

  if (existsSync(logFile) && statSync(logFile).size > 5 * 1024 * 1024) rmSync(logFile, { force: true })
  const log = openSync(logFile, 'a')
  const child = spawn(process.execPath, args, {
    cwd: root,
    detached: true,
    stdio: ['ignore', log, log],
    env: {
      ...process.env,
      PORT: String(port),
      HOST: options.lan ? '0.0.0.0' : '127.0.0.1',
      PIXEL_REPAIR_DATA_DIR: dataDirectory(),
    },
  })
  child.unref()
  closeSync(log)
  if (!child.pid) throw new Error('服务进程没有启动起来。')
  writeFileSync(pidFile, `${JSON.stringify({ pid: child.pid, port })}\n`)
  return child.pid
}

async function waitForServer(port) {
  const url = `http://127.0.0.1:${port}/api/ai/status`
  const ready = await waitUntil(async () => {
    try {
      const response = await fetch(url)
      return response.ok
    } catch {
      return false
    }
  }, 60000, 300)
  if (!ready) throw new Error(`服务在 60 秒内没有就绪，请查看 ${logFile}。`)
}

async function main() {
  const options = parseArgs(process.argv.slice(2))
  if (options.help) return console.log(help)

  const [major, minor] = process.versions.node.split('.').map(Number)
  if (major < 22 || (major === 22 && minor < 12)) {
    throw new Error(`需要 Node.js 22.12 或更新版本，当前是 ${process.versions.node}。请切换 Node 版本后重试。`)
  }

  const started = Date.now()
  const { changed } = pull(options)
  install(changed, options)
  build(options)

  const port = options.port ?? portFromEnv()
  await prepare(port)
  const pid = start(port, options)
  await waitForServer(port)

  console.log(`\n✓ 服务已就绪（PID ${pid}，用时 ${Math.round((Date.now() - started) / 1000)} 秒）`)
  console.log(`  本机：http://127.0.0.1:${port}`)
  if (options.lan) {
    const addresses = lanAddresses()
    if (addresses.length === 0) console.log('  局域网：没有找到可用的 IPv4 地址')
    for (const address of addresses) console.log(`  局域网：http://${address}:${port}`)
  }
  console.log(`  日志：${logFile}`)
}

main().catch(error => {
  console.error(`\n✗ ${error.message}`)
  process.exitCode = 1
})

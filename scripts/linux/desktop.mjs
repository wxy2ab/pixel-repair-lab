import { spawn } from 'node:child_process'
import { access, appendFile, chmod, lstat, mkdir, open, readFile, rename, unlink, writeFile } from 'node:fs/promises'
import { createConnection, createServer } from 'node:net'
import { homedir } from 'node:os'
import { dirname, join } from 'node:path'
import { createInterface } from 'node:readline'
import { setTimeout as delay } from 'node:timers/promises'
import { fileURLToPath } from 'node:url'

const launcher = fileURLToPath(import.meta.url)
const game = dirname(launcher)
const home = homedir()
const state = join(process.env.XDG_STATE_HOME || join(home, '.local/state'), 'pixel-repair-lab')
const config = join(process.env.XDG_CONFIG_HOME || join(home, '.config'), 'pixel-repair-lab')
const runtime = join(process.env.XDG_CACHE_HOME || join(home, '.cache'), 'pixel-repair-lab', 'python')
const ipc = process.env.XDG_RUNTIME_DIR ? join(process.env.XDG_RUNTIME_DIR, 'pixel-repair-lab') : state
const socketPath = join(ipc, 'desktop.sock')
const logFile = join(state, 'desktop.log')
const portFile = join(state, 'desktop-port')

function finished(child) {
  return new Promise((resolve, reject) => {
    child.once('error', reject)
    child.once('exit', (code, signal) => code === 0 ? resolve() : reject(new Error('Process exited: ' + (code ?? signal))))
  })
}

function notify(message) {
  const notice = spawn('notify-send', ['像素维修站 · Pixel Repair Lab', message], { stdio: 'ignore' })
  notice.on('error', () => {})
}

async function startGame(setChild) {
  const prepare = spawn('/bin/sh', [join(game, 'labs/prepare.sh')], { stdio: 'inherit',
    env: { ...process.env, PIXEL_REPAIR_LABS_RUNTIME_DIR: runtime } })
  setChild(prepare)
  await finished(prepare)
  const savedPort = await readFile(portFile, 'utf8').catch(error => { if (error.code !== 'ENOENT') throw error; return '0' })
  if (!/^\d{1,5}$/.test(savedPort) || Number(savedPort) > 65535) throw new Error('Invalid saved port: ' + portFile)
  // Keep the browser's origin stable; the progress, code drafts and game state are tied to it.
  const envFile = join(config, '.env')
  const server = spawn(process.execPath, ['--env-file-if-exists=' + envFile, 'server/index.mjs', '--production', '--parent-stdin'], {
    cwd: game, stdio: ['pipe', 'pipe', 'inherit'],
    env: { ...process.env, HOST: '127.0.0.1', PORT: savedPort, PIXEL_REPAIR_ENV_FILE: envFile,
      PIXEL_REPAIR_PYTHON: join(runtime, '.venv/bin/python') },
  })
  setChild(server)
  const lines = createInterface({ input: server.stdout })
  return new Promise((resolve, reject) => {
    server.once('error', reject)
    server.once('exit', () => reject(new Error('Game server stopped before opening.')))
    lines.on('line', line => {
      console.log(line)
      const ready = /^Pixel Repair Lab is running at (http:\/\/127\.0\.0\.1:(\d+))$/.exec(line)
      if (!ready) return
      writeFile(portFile + '.tmp', ready[2], { mode: 0o600 }).then(() => rename(portFile + '.tmp', portFile)).then(() => resolve(ready[1]), reject)
    })
  })
}

async function serve() {
  // The parent acquired an exclusive flock before exec. A leftover socket
  // here belongs to an earlier instance that already exited.
  const oldSocket = await lstat(socketPath).catch(error => { if (error.code !== 'ENOENT') throw error })
  if (oldSocket) {
    if (!oldSocket.isSocket()) throw new Error('Unexpected file at ' + socketPath)
    await unlink(socketPath)
  }
  let child
  let ready
  const listener = createServer(socket => {
    socket.on('error', () => {})
    socket.setTimeout(1500, () => socket.destroy())
    socket.once('data', async command => {
      socket.setTimeout(0)
      if (command.toString() === 'stop\n') {
        socket.end('stopped\n', quit)
        return
      }
      if (command.toString() !== 'open\n') return socket.destroy()
      try { socket.end(await ready + '\n') }
      catch { socket.end('error\n') }
    })
  })
  function quit() { child?.kill(); listener.close(); process.exit() }
  process.once('SIGTERM', quit)
  process.once('SIGINT', quit)
  await new Promise((resolve, reject) => { listener.once('error', reject); listener.listen(socketPath, resolve) })
  ready = startGame(current => { child = current })
  await chmod(socketPath, 0o600)
  try {
    await ready
    await finished(child)
  } finally {
    child?.kill()
    listener.close()
  }
}

function request(command) {
  return new Promise((resolve, reject) => {
    const socket = createConnection(socketPath, () => socket.write(command + '\n'))
    let reply = ''
    socket.setEncoding('utf8')
    socket.on('data', chunk => { reply += chunk })
    socket.once('end', () => resolve(reply.trim()))
    socket.once('error', reject)
  })
}

async function launch(mode) {
  const command = mode === '--stop' ? 'stop' : 'open'
  let reply
  for (let attempt = 0; attempt < 80; attempt++) {
    try { reply = await request(command); break } catch (error) {
      if (!['ENOENT', 'ECONNREFUSED'].includes(error.code)) throw error
      if (command === 'stop') return
      if (attempt === 0) {
        if (!mode) {
          const prepared = await access(join(runtime, '.venv/.portable-ready')).then(() => true, () => false)
          if (!prepared) notify('首次启动，正在准备实验台… / Preparing the offline labs for first use…')
        }
        const log = await open(logFile, 'a', 0o600)
        try {
          const leader = spawn('flock', ['--nonblock', '--no-fork', join(ipc, 'desktop.lock'), process.execPath, launcher, '--serve'],
            { detached: true, stdio: ['ignore', log.fd, log.fd] })
          await new Promise((resolve, reject) => { leader.once('spawn', resolve); leader.once('error', reject) })
          leader.unref()
        } finally { await log.close() }
      }
      await delay(100)
    }
  }
  if (command === 'stop' && reply === 'stopped') return
  if (!/^http:\/\/127\.0\.0\.1:\d+$/.test(reply ?? '')) throw new Error('Could not open the game; see ' + logFile)
  if (mode === '--no-open') console.log(reply)
  else {
    try { await finished(spawn('xdg-open', [reply], { stdio: 'ignore' })) } catch (error) {
      if (error.code !== 'ENOENT') throw error
      await finished(spawn('gio', ['open', reply], { stdio: 'ignore' }))
    }
  }
}

try {
  process.umask(0o077)
  const mode = process.argv[2]
  if (process.argv.length > 3 || (mode && !['--serve', '--stop', '--no-open', '--help'].includes(mode))) throw new Error('Unknown argument')
  if (mode === '--help') console.log('pixel-repair-lab [--no-open | --stop]. Closing the browser leaves the game service running.')
  else {
    await Promise.all([state, ipc, config].map(dir => mkdir(dir, { mode: 0o700, recursive: true })))
    if (mode === '--serve') await serve()
    else await launch(mode)
  }
} catch (error) {
  console.error(error.message)
  await appendFile(logFile, error.message + '\n', { mode: 0o600 }).catch(() => {})
  if (!process.argv[2]) notify('启动失败 / Launch failed. ' + logFile)
  process.exitCode = 1
}

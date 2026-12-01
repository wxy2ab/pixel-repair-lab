import { spawn } from 'node:child_process'
import { copyFile, mkdir, readdir } from 'node:fs/promises'
import { basename, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { buildPortableServer } from './server-bundle.mjs'

const root = fileURLToPath(new URL('../../', import.meta.url))

export function run(program, args) {
  return new Promise((accept, reject) => {
    const child = spawn(program, args, { cwd: root, stdio: 'inherit', windowsHide: true })
    child.once('error', reject)
    child.once('exit', (code, signal) => code === 0 ? accept() : reject(new Error(`${basename(program)} exited with ${signal ?? code}`)))
  })
}

export async function buildCommon(destination) {
  await run(process.execPath, [join(root, 'node_modules/typescript/bin/tsc'), '--noEmit'])
  await run(process.execPath, [join(root, 'node_modules/vite/bin/vite.js'), 'build', '--outDir', join(destination, 'dist')])
  await mkdir(join(destination, 'levels'), { recursive: true })
  for (const file of await readdir(join(root, 'levels'), { withFileTypes: true })) {
    if (file.isFile() && file.name.toLowerCase().endsWith('.json')) {
      await copyFile(join(root, 'levels', file.name), join(destination, 'levels', file.name))
    }
  }
  for (const name of ['level.schema.json', '.env.example']) {
    await copyFile(join(root, name), join(destination, name))
  }
  await buildPortableServer(destination)
}

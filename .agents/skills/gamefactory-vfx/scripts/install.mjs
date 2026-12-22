// Run at the target project's root. Copy the offline ESM adapter and its attribution together.
import { constants, copyFileSync, existsSync, lstatSync, mkdirSync, readFileSync, realpathSync } from 'node:fs'
import { isAbsolute, join, relative, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

const source = fileURLToPath(new URL('../assets/runtime/', import.meta.url))
const files = ['vfx-kit.js', 'vfx-kit.d.ts', 'LICENSE', 'SOURCE.md']
const read = file => readFileSync(file, 'utf8').replace(/\r\n/g, '\n')

function install(folder) {
  if (process.argv.length !== 3 || !folder?.trim() || folder.startsWith('-')) {
    throw new Error('Usage: node install.mjs <project-subdirectory>')
  }
  const root = realpathSync(process.cwd())
  const target = resolve(root, folder)
  const rel = relative(root, target)
  if (!rel || isAbsolute(rel) || rel.split(sep)[0] === '..') {
    throw new Error('Choose a dedicated directory inside the current project.')
  }
  let parent = root
  for (const part of rel.split(sep)) {
    parent = join(parent, part)
    const info = lstatSync(parent, { throwIfNoEntry: false })
    if (info && !info.isDirectory()) throw new Error('Expected a directory without symlinks: ' + parent)
  }

  // Check every source and destination before writing anything. Preserve local edits.
  const missing = []
  for (const file of files) {
    const data = read(join(source, file))
    const destination = join(target, file)
    const info = lstatSync(destination, { throwIfNoEntry: false })
    if (!info) missing.push(file)
    else if (!info.isFile() || read(destination) !== data) {
      throw new Error('Local file differs. Review it before integrating: ' + destination)
    }
  }
  if (!existsSync(target)) mkdirSync(target, { recursive: true })
  for (const file of missing) {
    copyFileSync(join(source, file), join(target, file), constants.COPYFILE_EXCL)
  }
  console.log(missing.length ? 'Added ' + missing.join(', ') + ' in ' + rel : 'Already installed in ' + rel)
}

try { install(process.argv[2]) }
catch (error) {
  console.error(error.message)
  process.exitCode = 1
}

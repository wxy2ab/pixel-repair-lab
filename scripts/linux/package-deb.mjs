import { spawnSync } from 'node:child_process'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../../', import.meta.url))
const destination = join(root, 'release')
const { version } = JSON.parse(await readFile(join(root, 'package.json'), 'utf8'))
const python = [['python3'], ['python'], ['py', '-3']].find(([bin, ...args]) =>
  spawnSync(bin, [...args, '-c', 'import sys; sys.exit(sys.version_info < (3, 8))'], { stdio: 'ignore', windowsHide: true }).status === 0)
if (!python) throw new Error('Python 3.8+ is required to build a Debian package.')
for (const [target, arch] of [['x64', 'amd64'], ['arm64', 'arm64']]) {
  const source = join(destination, `PixelRepairLab-${version}-linux-${target}.tar.gz`)
  const output = join(destination, `pixel-repair-lab_${version}_${arch}.deb`)
  const build = spawnSync(python[0], [...python.slice(1), join(root, 'scripts/linux/build-deb.py'), source, output, version, arch],
    { stdio: 'inherit', windowsHide: true })
  if (build.error) throw build.error
  if (build.status !== 0) process.exit(build.status ?? 1)
}

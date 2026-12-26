import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { build, type Plugin } from 'vite'

const games = ['hero-towers', 'horde-rush', 'dragon-claw', 'star-claw', 'flying-dragon-legion', 'interstellar-defense', 'kingdom-guardian', 'kingdom-towers', 'firefly-glen'] as const
const entry = '<script type="module" src="./main.tsx"></script>'
const notices = 'third-party-licenses.md'

/** Use the same page on the site and in the single-file release. A classic script and data URLs let the browser
 * load the game and its WebGL sprite sheets directly from file://, without a server or cross-origin requests. */
export function heroTowersPage(root: string) { return standaloneGamePage(root, 'hero-towers') }

/** `loose` takes the music out of the page: it is handed over file by file, and the page fetches each piece from the site's assets when
 * it is needed. Without it everything lies in the page, which then also plays from file://. */
export async function standaloneGamePage(root: string, game: typeof games[number], loose?: (fileName: string, source: string | Uint8Array) => void) {
  const folder = 'games/' + game
  const read = (file: string) => readFile(resolve(root, file), 'utf8')
  const html = await read(folder + '/index.html')
  if (!html.includes(entry)) throw new Error('Missing module entry in ' + folder)
  const result = await build({
    root, configFile: false, publicDir: false, logLevel: 'warn',
    build: {
      write: false, target: 'es2022', modulePreload: false, assetsInlineLimit: file => !(loose && file.endsWith('.ogg')),
      cssCodeSplit: false, license: { fileName: notices }, chunkSizeWarningLimit: 20000,
      rollupOptions: {
        input: resolve(root, folder, 'main.tsx'),
        output: { format: 'iife', inlineDynamicImports: true },
      },
    },
    // The page lies in games/<name>/, two folders below the assets of the site.
    experimental: { renderBuiltUrl: file => ({ runtime: 'new URL(' + JSON.stringify('../../' + file) + ',document.baseURI).href' }) },
  })
  if (Array.isArray(result) || !('output' in result)) throw new Error('Expected a single bundle for ' + game)
  let js = '', css = '', licenses = ''
  for (const file of result.output) {
    if (file.type === 'chunk' && file.isEntry && !file.imports.length && !file.dynamicImports.length) js = file.code
    else if (file.type === 'asset' && file.fileName.endsWith('.css')) css += file.source
    else if (file.type === 'asset' && file.fileName === notices) licenses = String(file.source)
    else if (loose && file.type === 'asset' && file.fileName.endsWith('.ogg')) loose(file.fileName, file.source)
    else throw new Error('Unbundled resource in ' + game + ': ' + file.fileName)
  }
  if (!js || !css || !licenses) throw new Error('Incomplete bundle for ' + game)
  // Vite inventories npm dependencies. Include the vendored VFX adapter and sprite notices in the same file.
  const runtime = '.agents/skills/gamefactory-vfx/assets/runtime/'
  const texts = await Promise.all([read('public/licenses/pixelfx.txt'), read(runtime + 'SOURCE.md'), read(runtime + 'LICENSE')])
  if (game === 'firefly-glen') texts.push(await read('public/licenses/eteru-vfx.txt'))
  if (game === 'kingdom-guardian') texts.push(await read('src/web/minigames/kingdom-guardian/fx/ETERU-NOTICES.txt'))
  if (game === 'kingdom-towers') texts.push(await read('games/kingdom-towers/music/CREDITS.md'))
  const credits = [licenses, ...texts].join('\n\n')
  return html.replace('</head>', () => '<style>\n' + css.replace(/<\/style/gi, '<\\/style') + '\n</style>\n  </head>')
    .replace(entry, () => '<script>\n' + js.replace(/<\/script/gi, '<\\/script') + '\n</script>\n' +
      '    <script id="third-party-licenses" type="text/plain">\n' + credits.replace(/<\/script/gi, '<\\/script') + '\n</script>')
}

export function heroTowersAssets(): Plugin {
  return {
    name: 'hero-towers-assets',
    apply: 'build',
    async buildStart() {
      const root = this.environment.config.root
      const loose = (fileName: string, source: string | Uint8Array) => { this.emitFile({ type: 'asset', fileName, source }) }
      for (const game of games) {
        // The web edition of Firefly Glen uses the multi-page build, so islands can load separately.
        if (game === 'firefly-glen') continue
        const folder = 'games/' + game
        this.addWatchFile(resolve(root, folder))
        this.emitFile({ type: 'asset', fileName: folder + '/index.html', source: await standaloneGamePage(root, game, loose) })
      }
    },
  }
}

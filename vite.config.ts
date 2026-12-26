import { babylonDev } from './scripts/flying-dragon-dev'
import { defineConfig, normalizePath, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import { build as bundle } from 'esbuild'
import { readFile, readdir } from 'node:fs/promises'
import { resolve } from 'node:path'
import { readMiniGameCatalog } from './src/server/miniGameCatalog'
import { heroTowersAssets } from './scripts/hero-towers'

// Load the small JSON definitions as one lazy gallery dependency, also in the offline edition.
function miniGameLevels(): Plugin {
  const moduleId = 'virtual:mini-game-levels'
  let root: string
  return {
    name: 'mini-game-levels',
    configResolved(config) { root = config.root },
    // Watch for catalog changes without making the directory an import of the virtual module.
    buildStart() { this.addWatchFile(resolve(root, 'levels/minigames')) },
    resolveId(id) { if (id === moduleId) return '\0' + id },
    async load(id) {
      if (id !== '\0' + moduleId) return
      const { catalog, issues } = await readMiniGameCatalog(root)
      if (issues.length) this.error(issues.map(issue => issue.path + ' ' + issue.message).join('\n'))
      return 'export default ' + JSON.stringify(catalog)
    },
    handleHotUpdate({ file, server }) {
      if (!file.replaceAll('\\', '/').includes('/levels/minigames/')) return
      const module = server.moduleGraph.getModuleById('\0' + moduleId)
      if (module) return [module]
    },
  }
}

// Dev serves this directory directly. Keep its classic scripts and relative art URLs
// intact in every build, excluding the optional Node server and authoring files.
function mistvaleAssets(): Plugin {
  const folder = 'games/mistvale'
  let root: string
  return {
    name: 'mistvale-assets',
    apply: 'build',
    configResolved(config) { root = resolve(config.root, folder) },
    async buildStart() {
      this.addWatchFile(root)
      for (const entry of await readdir(root, { recursive: true })) {
        const path = normalizePath(entry)
        if (!/^(?:index\.html|[\w-]+\.(?:css|js)|art\/[\w-]+\.(?:png|svg))$/.test(path)) continue
        this.emitFile({ type: 'asset', fileName: folder + '/' + path, source: await readFile(resolve(root, path)) })
      }
    },
  }
}

// Serve ES modules during development. Bundle the same entry as one classic
// script so offline WebViews can load the game without fetching module imports.
function jianghanAssets(): Plugin {
  const folder = 'games/jianghan'
  let root: string
  return {
    name: 'jianghan-assets',
    apply: 'build',
    configResolved(config) { root = resolve(config.root, folder) },
    async buildStart() {
      this.addWatchFile(root)
      const html = await readFile(resolve(root, 'index.html'), 'utf8')
      const entry = '<script type="module" src="game.js"></script>'
      if (!html.includes(entry)) this.error('Cannot find the Jianghan module entry in ' + folder + '/index.html')
      const result = await bundle({
        entryPoints: [resolve(root, 'game.js')], bundle: true, format: 'iife',
        target: 'es2020', minify: true, write: false,
      })
      this.emitFile({ type: 'asset', fileName: folder + '/index.html',
        source: html.replace(entry, '<script defer src="game.js"></script>') })
      this.emitFile({ type: 'asset', fileName: folder + '/game.js', source: result.outputFiles[0].contents })
      for (const entry of await readdir(root, { recursive: true })) {
        const path = normalizePath(entry)
        if (!/^(?:[\w-]+\.css|art\/[\w-]+\.webp)$/.test(path)) continue
        this.emitFile({ type: 'asset', fileName: folder + '/' + path, source: await readFile(resolve(root, path)) })
      }
    },
  }
}

// Vite's license report only scans node_modules. The vendored adapter ships with its own notices.
function gameFactoryNotices(): Plugin {
  return {
    name: 'gamefactory-notices',
    apply: 'build',
    async buildStart() {
      for (const name of ['LICENSE', 'SOURCE.md']) {
        const path = resolve(this.environment.config.root, '.agents/skills/gamefactory-vfx/assets/runtime', name)
        this.addWatchFile(path)
        this.emitFile({ type: 'asset', fileName: 'licenses/gamefactory/' + name, source: await readFile(path) })
      }
    },
  }
}

export default defineConfig(({ mode }) => ({
  // Generated offline HTML contains the whole game. Scan the source entries only.
  optimizeDeps: { entries: ['index.html', 'games/horde-rush/index.html', 'games/hero-towers/index.html', 'games/dragon-claw/index.html', 'games/star-claw/index.html', 'games/firefly-glen/index.html'] },
  // The training replay trees and generated builds can contain millions of files on a development machine.
  server: { watch: { ignored: [
    '**/release/**', '**/test-results*/**', '**/.local-data/**', '**/.portable-cache/**', '**/dist-standalone/**',
    '**/training/mistvale/evolution*/**', '**/labs/.venv/**', '**/labs/.cache/**',
  ] } },
  plugins: [react(), babylonDev(), miniGameLevels(), mistvaleAssets(), jianghanAssets(), heroTowersAssets(), gameFactoryNotices(), mode === 'standalone' && {
    name: 'standalone-app-entry',
    transformIndexHtml: {
      order: 'pre',
      handler: html => html.replace('/src/web/main.tsx', '/src/standalone/entry.ts'),
    },
  }],
  build: { rollupOptions: { input: ['index.html', 'games/firefly-glen/index.html'] }, license: { fileName: 'third-party-licenses.md' } },
}))

import { build } from 'esbuild'
import { readdir, readFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import type { Plugin } from 'vite'

/** The games drawn with Babylon.js. */
const folders = ['games/flying-dragon-legion', 'games/interstellar-defense']
const entry = '<script type="module" src="./main.tsx"></script>'

/** The text with everything that fits the pattern replaced by what is found for it. */
async function replaced(text: string, pattern: RegExp, found: (match: RegExpMatchArray) => Promise<string>) {
  const parts = await Promise.all([...text.matchAll(pattern)].map(async match => ({ at: match.index!, length: match[0].length, by: await found(match) })))
  return parts.reduceRight((now, { at, length, by }) => now.slice(0, at) + by + now.slice(at + length), text)
}

/** A cold browser otherwise fans out into hundreds of Babylon modules, especially WGSL chunks.
 * Only the game iframes need this build. Keep the rest of Vite and its HMR graph untouched. */
async function developmentPage(root: string, folder: string) {
  const path = resolve(root, folder)
  const [html, bundle] = await Promise.all([
    readFile(resolve(path, 'index.html'), 'utf8'),
    build({
      entryPoints: [resolve(path, 'main.tsx')], platform: 'browser', target: 'es2022',
      format: 'iife', bundle: true, write: false, outdir: path, minify: true,
      define: { 'process.env.NODE_ENV': '"development"' },
      // Pictures and music that styles and scripts name directly travel in the page, as in the release.
      loader: { '.webp': 'dataurl', '.png': 'dataurl', '.mp3': 'dataurl', '.m4a': 'dataurl', '.ogg': 'dataurl' },
      plugins: [{
        name: 'local-babylon-assets',
        setup(api) {
          api.onResolve({filter: /\?url$/}, async args => {
            const file = await api.resolve(args.path.slice(0,-4), { resolveDir: args.resolveDir, kind: 'import-statement' })
            return file.errors.length ? {errors:file.errors} : { path: file.path, namespace: 'inline' }
          })
          api.onLoad({filter: /.*/, namespace: 'inline'}, async args => ({ contents: await readFile(args.path), loader: 'dataurl' }))
          // Vite knows how to fetch a whole folder of pictures by a pattern; esbuild has to be given their names.
          api.onLoad({filter: /[\\/]minigames[\\/].*\.ts$/}, async args => {
            const text = await readFile(args.path, 'utf8')
            if (!text.includes('import.meta.glob')) return
            const names: string[] = [], contents = await replaced(text, /import\.meta\.glob(?:<[^>]*>)?\('(\.\/[\w/-]+)\/\*(\.\w+)'[^)]*\)/g, async ([, inside, ending]) => {
              const files = (await readdir(resolve(dirname(args.path), inside))).filter(name => name.endsWith(ending)).sort()
              return '{' + files.map(name => `${JSON.stringify(inside + '/' + name)}: ${'picture' + (names.push(`${inside}/${name}?url`) - 1)}`).join(', ') + '}'
            })
            return { contents: names.map((name, n) => `import picture${n} from ${JSON.stringify(name)}`).join('\n') + '\n' + contents, loader: 'ts' }
          })
        },
      }],
    }),
  ])
  const js = bundle.outputFiles.find(f=>f.path.endsWith('.js'))!.text
  const css = bundle.outputFiles.find(f=>f.path.endsWith('.css'))!.text
  return html.replace('</head>',()=>'<style>'+css+'</style></head>').replace(entry,()=>'<script>'+js.replace(/<\/script/gi,'<\\/script')+'</script>')
}
export function babylonDev(): Plugin {
  return {
    name: 'babylon-dev', apply: 'serve',
    configureServer(server) {
      const pages = new Map<string, ReturnType<typeof developmentPage>>()
      server.watcher.on('all', (_,file) => {
        // They share code with other games, so any change to the source calls for a new page.
        if (/\/(src|games)\//.test(file.replaceAll('\\','/'))) pages.clear()
      })
      server.middlewares.use(async (req,res,next)=>{
        const folder=folders.find(name => req.url?.split('?')[0] === '/'+name+'/index.html')
        if (!folder) return next()
        try {
          let page=pages.get(folder)
          if (!page) pages.set(folder, page=developmentPage(server.config.root, folder))
          const html=await page
          res.setHeader('Content-Type','text/html; charset=utf-8')
          res.setHeader('Cache-Control','no-store')
          res.end(html)
        } catch(e) { pages.delete(folder);next(e) }
      })
    },
  }
}

import { build } from 'esbuild'
import { readdir, readFile } from 'node:fs/promises'
import { basename, dirname, resolve } from 'node:path'
import type { Plugin } from 'vite'

/** The games drawn with Babylon.js. */
const folders = ['games/flying-dragon-legion', 'games/interstellar-defense', 'games/kingdom-guardian', 'games/kingdom-towers']
const entry = '<script type="module" src="./main.tsx"></script>'

/** Vite's `import.meta.glob`, as far as these pages use it: eager, one export, a star only in the name of the file. */
async function globbed(path: string) {
  const text = await readFile(path, 'utf8'), heads: string[] = []
  if (!text.includes('import.meta.glob')) return
  const calls = [...text.matchAll(/import\.meta\.glob(?:<[^(]*>)?\(([^()]*)\)/g)]
  let contents = text
  for (const [call, args] of calls) {
    const [wanted, { query = '' }] = new Function('return [' + args + ']')() as [string | string[], { query?: string }], found: string[] = []
    for (const pattern of [wanted].flat()) {
      const folder = dirname(pattern), name = new RegExp('^' + basename(pattern).replace(/[.+^${}()|[\]\\]/g, '\\$&').replace('*', '.*') + '$')
      for (const file of await readdir(resolve(dirname(path), folder)).catch(() => [])) if (name.test(file)) {
        heads.push(`import found${heads.length} from ${JSON.stringify(folder + '/' + file + query)}`)
        found.push(JSON.stringify(folder + '/' + file) + ': found' + (heads.length - 1))
      }
    }
    contents = contents.replace(call, () => '({' + found.join() + '})')
  }
  return heads.join('\n') + '\n' + contents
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
      loader: { '.webp': 'dataurl', '.png': 'dataurl', '.svg': 'dataurl', '.mp3': 'dataurl', '.m4a': 'dataurl', '.ogg': 'dataurl' },
      plugins: [{
        name: 'local-babylon-assets',
        setup(api) {
          api.onResolve({filter: /\?url$/}, async args => {
            const file = await api.resolve(args.path.slice(0,-4), { resolveDir: args.resolveDir, kind: 'import-statement' })
            return file.errors.length ? {errors:file.errors} : { path: file.path, namespace: 'inline' }
          })
          api.onLoad({filter: /[\\/](?:src|games)[\\/].*\.tsx?$/, namespace: 'file'}, async ({path}) => {
            const contents = await globbed(path)
            return contents === undefined ? undefined : { contents, loader: path.endsWith('x') ? 'tsx' : 'ts' }
          })
          api.onLoad({filter: /.*/, namespace: 'inline'}, async args => ({ contents: await readFile(args.path), loader: 'dataurl' }))
          // A worker travels inside the page, as it does in the offline edition.
          api.onResolve({filter: /\?worker&inline$/}, async args => {
            const file = await api.resolve(args.path.slice(0,-'?worker&inline'.length), { resolveDir: args.resolveDir, kind: 'import-statement' })
            return file.errors.length ? {errors:file.errors} : { path: file.path, namespace: 'worker' }
          })
          api.onLoad({filter: /.*/, namespace: 'worker'}, async args => {
            const code = await build({ entryPoints: [args.path], platform: 'browser', target: 'es2022', format: 'iife', bundle: true, write: false, minify: true })
            return { contents: 'const source = '+JSON.stringify(code.outputFiles[0].text)+'\nexport default function () { return new Worker(URL.createObjectURL(new Blob([source], { type: "text/javascript" }))) }' }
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

import { build } from 'esbuild'
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import type { Plugin } from 'vite'

/** The games drawn with Babylon.js. */
const folders = ['games/flying-dragon-legion', 'games/interstellar-defense', 'games/kingdom-guardian']
const entry = '<script type="module" src="./main.tsx"></script>'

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
      plugins: [{
        name: 'local-babylon-assets',
        setup(api) {
          api.onResolve({filter: /\?url$/}, async args => {
            const file = await api.resolve(args.path.slice(0,-4), { resolveDir: args.resolveDir, kind: 'import-statement' })
            return file.errors.length ? {errors:file.errors} : { path: file.path, namespace: 'inline' }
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

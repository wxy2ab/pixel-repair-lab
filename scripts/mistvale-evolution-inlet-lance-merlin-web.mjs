// Offline SEARCH export. The caller supplies inference weights only.
// No trainer is imported here. Provenance goes into the manifest, never the page.
import assert from 'node:assert/strict'
import {mkdirSync,readFileSync} from 'node:fs'
import {join} from 'node:path'
import {build} from 'esbuild'
import {original,sandbox} from './mistvale-evolution-inlet-watchtower-web.mjs'
import {parent,sha,save,cli} from './mistvale-evolution-inlet-harbor-pair-web.mjs'
import {adapt} from './mistvale-evolution-inlet-harbor-pair-web-local.mjs'
import {home,digest} from './mistvale-evolution-inlet-purse-data.mjs'

export const root=join(home,'../inlet-lance-merlin-web'),file='Mistvale-Lance-Merlin.html'
const revision=sha(readFileSync(new URL(import.meta.url)))
const eq=assert.deepEqual
function once(s,from,to){
  eq(s.split(from).length,2,'Ambiguous Shoal marker '+from.slice(0,40))
  return s.replace(from,()=>to)
}
export function publicPolicy(policy){
  assert.ok(policy&&typeof policy==='object'&&!Array.isArray(policy),'Expected inference JSON object')
  const copy=JSON.parse(JSON.stringify(policy))
  eq(copy,policy,'Expected lossless JSON policy')
  return copy
}
const entry=[
  "import {driver} from './mistvale-evolution-inlet-lance-merlin-live.mjs'",
  'export function start(M,ctx,base,record,launch,weights,group,policy){',
  '  const build=(m,c,f,r)=>launch(m,c,f,r,weights,group)',
  '  return driver(build,structuredClone(policy))(M,ctx,base,record)',
  '}'
].join('\n')

// Resolve only local ES modules. In particular, no packages, map files,
// Node builtins or late module loads can enter the browser dependency tree.
export async function compile(read=name=>readFileSync(new URL(name,import.meta.url),'utf8')){
  const sources={}
  const r=await build({stdin:{contents:entry,loader:'js'},bundle:true,write:false,
    platform:'browser',target:'es2022',format:'iife',globalName:'merlinLive',
    minify:true,metafile:true,legalComments:'none',logLevel:'silent',
    plugins:[{name:'merlin-inference',setup(b){
      b.onResolve({filter:/.*/},({path,kind})=>{
        assert.ok(kind==='import-statement'&&/^\.\/[a-zA-Z0-9_-]+\.m?js$/.test(path),'Unsupported browser dependency '+path)
        return {path,namespace:'merlin'}
      })
      b.onLoad({filter:/.*/,namespace:'merlin'},({path})=>{
        const contents=read(path)
        sources[path]=sha(contents)
        return {contents,loader:'js'}
      })
    }}]})
  eq(r.outputFiles.length,1)
  eq(Object.values(r.metafile.outputs)[0].imports,[])
  const code=r.outputFiles[0].text
  assert.doesNotMatch(code,/<\/script|node:|\b(?:workerData|process|require|fetch|XMLHttpRequest|WebSocket|checkpoint|winner|traceHash|trainingRows|localStorage|document|eval)\b|\bimport\s*\(|\.(?:seed|rng)\b/i)
  return {code,sources:Object.fromEntries(Object.entries(sources).sort())}
}
export function embed(kernel,code,policy){
  const model=publicPolicy(policy)
  // JSON.parse keeps keys such as __proto__ as data. Escape script boundaries
  // even if a string in the caller-supplied policy contains literal HTML.
  const data=JSON.stringify(JSON.stringify(model)).replaceAll('<','\\u003c')
  let js=once(adapt(kernel),'let c=zt(t,y),g=shoalDeploy.launch(t,d,f,p,e,c);',
    'let c=zt(t,y),g=merlinLive.start(t,d,f,p,shoalDeploy.launch,e,c,merlinPolicy);')
  js=once(js,'Inlet Shoal trial','Merlin tactical trial')
  js=once(js,'globalThis.MistvaleShoal=Object.freeze({',
    code+'\nconst merlinPolicy=JSON.parse('+data+');\nglobalThis.MistvaleLanceMerlin=Object.freeze({')
  assert.doesNotMatch(js,/<\/script/i)
  return {js,model}
}
export function shell(base,code,policy){
  eq([digest(base.m),base.m.split,sha(base.kernel),sha(base.html)],[parent,'search',base.m.js,base.m.html])
  const {js,model}=embed(base.kernel,code,policy)
  const host={v1312Turn(){},v1312Model:{}}
  sandbox(js,'MistvaleLanceMerlin').install(host)
  eq(digest(host.v1313Model.weights.campaign),base.m.hash)
  let html=once(base.html,base.kernel,js)
  html=once(html,'globalThis.MistvaleShoal.install(globalThis.MV)','globalThis.MistvaleLanceMerlin.install(globalThis.MV)')
  html=once(html,'<meta name="mistvale-shoal-model"',
    '<meta name="mistvale-lance-merlin" content="'+digest(model)+'">\n<meta name="mistvale-shoal-model"')
  html=once(html,"T('浅滩开局研究版','Shoal opening trial')","T('战术调整研究版','Merlin tactical trial')")
  assert.doesNotMatch(html,/<script[^>]+src=|globalThis\.MistvaleShoal\./i)
  return {js,html,model}
}
export async function pack(policy,verify=false,training=null){
  const {code,sources}=await compile()
  const base=original(),{js,html,model}=shell(base,code,policy)
  const manifest={revision,parent,file,base:base.m.hash,split:'search',promotion:false,
    training,sources,model:digest(model),code:sha(code),js:sha(js),html:sha(html),
    modelBytes:Buffer.byteLength(JSON.stringify(model)),policyBytes:Buffer.byteLength(code),
    pageBytes:Buffer.byteLength(html)}
  const key=digest(manifest),folder=join(root,key)
  if(!verify)mkdirSync(folder,{recursive:true})
  for(const [name,body] of Object.entries({[file]:html,'merlin.js':js,
    'policy.json':JSON.stringify(model)+'\n','manifest.json':JSON.stringify(manifest,null,2)+'\n'}))
    save(folder,name,body,verify)
  return {key,folder,manifest,model}
}
if(import.meta.main){
  assert.equal(process.argv.length,4,'Usage: --run|--verify policy.json')
  const verify=cli(),policy=JSON.parse(readFileSync(process.argv[3],'utf8'))
  console.log((await pack(policy,verify)).folder)
}

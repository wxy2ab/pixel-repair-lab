// Standalone V13.12 economy and the public screening controller.
import assert from 'node:assert/strict'
import {readFileSync,mkdirSync} from 'node:fs'
import {basename,join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {setPriority,constants} from 'node:os'
import {build} from 'esbuild'
import {plans} from './mistvale-evolution-inlet-lance-breakwater-guard.mjs'
import {home,digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {sha,save} from './mistvale-evolution-inlet-harbor-pair-web.mjs'
import {sandbox} from './mistvale-evolution-inlet-watchtower-web.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {installDelta} from './mistvale-evolution-delta-parity.mjs'
import {coverSight} from './mistvale-evolution-inlet-sight.mjs'

const eq=assert.deepEqual
const read=name=>readFileSync(new URL(name,import.meta.url),'utf8')
const revision=sha(read(import.meta.url))
export const root=join(home,'../inlet-lance-breakwater-web')
export const file='Mistvale-Breakwater.html'
function once(text,a,b){
  eq(text.split(a).length,2,'Unexpected offline template '+a)
  return text.replace(a,()=>b)
}
function portable(name,from,until){
  const text=read('./mistvale-evolution-'+name+'.mjs')
  const i=text.indexOf(from),j=text.indexOf(until,i)
  assert.ok(i>=0&&i===text.lastIndexOf(from)&&j>i)
  return text.slice(i,j).trimEnd().replace(/^export /,'')
}
export function publicModel(model){
  eq(model,plans.screen)
  return {...plans.screen}
}
// Specialize the common route to the V13.12 parent without importing
// search, other families or any observations from the archived example.
function player(build,q){
  return (M,ctx,base,record)=>{
    const normal=build(M,ctx,base,record)
    const active=guard(()=>normal,q)(M,ctx,base,record)
    return v=>v.round>=5&&v.config.townLimits?.actions?active(v):normal(v)
  }
}
export async function compile(model){
  const weights=publicModel(model)
  // Reuse the exact session, local fog handling and unchanged V13.12
  // opponent factory, without loading the previous student's parameters.
  const host=once(installDelta.toString(),'||!live.ffaId','||!live.config')
  const mask=once(portable('cairn-public','export function observer(','export function fight('),
    '{wrap:host.wrap,','{run:host.run,wrap:host.wrap,')
  const sight=once(coverSight.toString(),'return {wrap(start){','return {run:within,wrap(start){')
  const runtime=once(portable('inlet-splice-web','function runtime(model)','export async function compile('),
    "version:'Splice student'","version:'Breakwater screen'")
  const contents=[
    "import {guard} from './mistvale-evolution-inlet-lance-breakwater-guard.mjs'",player.toString(),
    "import {publicField} from './mistvale-evolution-detach-lanes.mjs'",
    host,mask,sight,installKnownForts.toString(),
    portable('cairn-port-fort','export function localView(','function protect('),
    portable('beacon-orders','export function checked(','export function match('),
    runtime,'globalThis.MistvaleBreakwater=runtime('+JSON.stringify(weights)+')'
  ].join('\n')
  const {outputFiles,metafile}=await build({
    stdin:{contents,resolveDir:fileURLToPath(new URL('.',import.meta.url))},
    platform:'browser',format:'iife',bundle:true,minify:true,metafile:true,write:false,
    target:'es2022',legalComments:'none'
  })
  const used=Object.entries(Object.values(metafile.outputs)[0].inputs)
    .filter(([name,m])=>name!=='<stdin>'&&m.bytesInOutput).map(([name])=>basename(name)).sort()
  eq(used,['contact-field','detach-lanes','inlet-lance-breakwater-guard']
    .map(s=>'mistvale-evolution-'+s+'.mjs'))
  const js=outputFiles[0].text
  assert.doesNotMatch(js.replaceAll('!=="rng"','').replaceAll('!=="seed"',''),/<\/script|node:|\b(?:import|export|process|require|fetch|WebSocket|XMLHttpRequest|workerData|archive|trainingRows|checkpoint|winner|outAt|traceHash|replay|ordinal|offset|seed|rng)\b/i)
  const M={v1312Model:{version:'13.12'},v1312Turn(){}}
  sandbox(js,'MistvaleBreakwater').install(M)
  eq(digest(M.v1313Model.weights.campaign),digest(weights))
  return js
}
export async function pack(verify=false){
  const model=publicModel(plans.screen),policy=digest(model),js=await compile(model)
  const {heroAdapter}=await import('./mistvale-evolution-march-ffa.mjs')
  const page=read('../release/Mistvale.html'),heroes=heroAdapter()
  const entry=[js,heroes,'globalThis.MistvaleBreakwater.install(globalThis.MV)'].join('\n')
  let html=once(page,'<!-- mistvale-v13-auto-model -->','<script>\n'+entry+'\n</script>')
  html=once(html,"T('自训模型 ','Self-trained ')+autoVersion","T('前排屏护研究版','Breakwater screen trial')")
  html=once(html,'</head>','  <meta name="mistvale-breakwater-model" content="'+policy+'">\n</head>')
  assert.doesNotMatch(html,/<script[^>]+src=|globalThis\.Mistvale(?:Shoal|Splice)\./i)
  const manifest={revision,rule:'limited, V13.12 economy and screen',file,split:'search',promotion:false,base:'V13.12',
    template:sha(page),heroes:sha(heroes),policy,driver:sha(read('./mistvale-evolution-inlet-lance-breakwater-guard.mjs')),js:sha(js),html:sha(html),
    modelBytes:Buffer.byteLength(JSON.stringify(model)),jsBytes:Buffer.byteLength(js),pageBytes:Buffer.byteLength(html)}
  const key=digest(manifest),folder=join(root,key)
  if(!verify)mkdirSync(folder,{recursive:true})
  for(const [name,body] of Object.entries({[file]:html,'breakwater.js':js,'plan.json':JSON.stringify(model)+'\n',
    'manifest.json':JSON.stringify(manifest,null,2)+'\n'}))save(folder,name,body,verify)
  return {folder,key,manifest,model}
}
export function cli(){
  setPriority(0,constants.priority.PRIORITY_LOW)
  assert.ok(['--run','--verify'].includes(process.argv[2]))
  return process.argv[2]==='--verify'
}
if(import.meta.main)console.log((await pack(cli())).folder)

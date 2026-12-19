// Fixed marksman experiment. Building the page does not open a training
// directory or import the six-way selector. Only the parity test needs it.
import assert from 'node:assert/strict'
import {mkdirSync,readFileSync} from 'node:fs'
import {setPriority,constants} from 'node:os'
import {basename,join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {build} from 'esbuild'
import {home,digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {sha,save} from './mistvale-evolution-inlet-harbor-pair-web.mjs'
import {sandbox} from './mistvale-evolution-inlet-watchtower-web.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {installDelta} from './mistvale-evolution-delta-parity.mjs'
import {coverSight} from './mistvale-evolution-inlet-sight.mjs'

export const root=join(home,'../inlet-refuge-web')
export const file='Mistvale-Refuge-Marksman.html'
const read=name=>readFileSync(new URL(name,import.meta.url),'utf8')
const source=name=>read('./mistvale-evolution-'+name+'.mjs')
const revision=sha(read(import.meta.url)),eq=assert.deepEqual
function once(text,a,b){
  eq(text.split(a).length,2,'Missing or ambiguous marker '+a)
  return text.replace(a,()=>b)
}
function part(name,start,end){
  const text=source(name),i=text.indexOf(start),j=text.indexOf(end,i)
  assert.ok(i>=0&&j>i&&i===text.lastIndexOf(start)&&j===text.lastIndexOf(end),name)
  return text.slice(i,j).trimEnd()
}

// These three libraries mix freestanding tactics with offline training
// dependencies. Resolve only the functions imported by the real player.
function tactics(){
  const fragments={
    'relief-public':part('relief-public','export function publicVolley(','export function publicAxis('),
    'harbor-clear':[
      "import {publicAPI} from './mistvale-evolution-relief-public.mjs'",
      "import {publicField} from './mistvale-evolution-detach-lanes.mjs'",
      part('harbor-clear','export function visible(','export function driver(')
    ].join('\n'),
    'tideline-hit-policy':[
      "import {barrage} from './mistvale-evolution-cairn-damage.mjs'",
      part('tideline-hit-policy','export function salvos(','function wave(')
    ].join('\n')
  }
  return {name:'public-tactics',setup(builder){
    builder.onLoad({filter:/mistvale-evolution-(relief-public|harbor-clear|tideline-hit-policy)\.mjs$/},
      ({path})=>({contents:fragments[basename(path,'.mjs').slice('mistvale-evolution-'.length)]}))
  }}
}
export async function compile(){
  const host=once(installDelta.toString(),'||!live.ffaId','||!live.config')
  const mask=once(part('cairn-public','export function observer(','export function fight('),
    '{wrap:host.wrap,','{run:host.run,wrap:host.wrap,')
  const sight=once(coverSight.toString(),'return {wrap(start){','return {run:within,wrap(start){')
  // Reuse the local-game session, board replacement and view guards.
  let runtime=part('inlet-splice-web','function runtime(model)','export async function compile(')
  runtime=once(runtime,'player((_M,_ctx,fallback)=>fallback,model)(M,ctx,base,()=>{})',
    "player('marksman')(M,ctx,base)")
  runtime=once(runtime,"version:'Splice student'","version:'Refuge marksman'")
  runtime=once(runtime,'Invalid student order','Invalid marksman order')
  const contents=[
    "import {player} from './mistvale-evolution-inlet-refuge-counter.mjs'",
    "import {publicField} from './mistvale-evolution-detach-lanes.mjs'",
    host,mask,sight,installKnownForts.toString(),
    part('cairn-port-fort','export function localView(','function protect('),
    part('beacon-orders','export function checked(','export function match('),
    runtime,"globalThis.MistvaleRefuge=runtime(Object.freeze({style:'marksman'}))"
  ].join('\n').replace(/^export function /gm,'function ')
  const {outputFiles,metafile}=await build({
    stdin:{contents,resolveDir:fileURLToPath(new URL('.',import.meta.url))},
    platform:'browser',format:'iife',bundle:true,minify:true,metafile:true,write:false,
    target:'es2022',legalComments:'none',plugins:[tactics()]
  })
  const used=Object.entries(Object.values(metafile.outputs)[0].inputs)
    .filter(([name,m])=>name!=='<stdin>'&&m.bytesInOutput).map(([name])=>basename(name)).sort()
  eq(used,['cairn-damage','detach-lanes','harbor-clear','inlet-refuge-counter','outrider-wing',
    'relief-mask','relief-public','tideline-hit-policy'].map(k=>'mistvale-evolution-'+k+'.mjs'))
  const js=outputFiles[0].text
  assert.doesNotMatch(js,/<\/script|node:|\b(?:import|export|require|process|fetch|WebSocket|XMLHttpRequest|workerData|archive|trainingRows|checkpoint|winner|outAt|traceHash|replay|ordinal|offset|seed|rng)\b/i)
  const M={v1312Model:{version:'13.12'},v1312Turn(){}}
  sandbox(js,'MistvaleRefuge').install(M)
  eq(digest(M.v1313Model.weights.campaign),digest({style:'marksman'}))
  return js
}

export async function pack(verify=false){
  const js=await compile(),policy=sha(js)
  const {heroAdapter}=await import('./mistvale-evolution-march-ffa.mjs')
  const page=read('../release/Mistvale.html'),heroes=heroAdapter()
  const entry=[js,heroes,'globalThis.MistvaleRefuge.install(globalThis.MV)'].join('\n')
  let html=once(page,'<!-- mistvale-v13-auto-model -->','<script>\n'+entry+'\n</script>')
  html=once(html,"T('自训模型 ','Self-trained ')+autoVersion","T('神射突击研究版','Marksman trial')")
  html=once(html,'</head>','  <meta name="mistvale-refuge-policy" content="'+policy+'">\n</head>')
  assert.doesNotMatch(html,/<script[^>]+src=|globalThis\.Mistvale(?:Timing|Shoal|Splice)\./i)
  const manifest={revision,file,style:'marksman',selector:false,promotion:false,base:'V13.12',
    source:sha(source('inlet-refuge-counter')),template:sha(page),heroes:sha(heroes),policy,
    html:sha(html),jsBytes:Buffer.byteLength(js),pageBytes:Buffer.byteLength(html)}
  const key=digest(manifest),folder=join(root,key)
  if(!verify)mkdirSync(folder,{recursive:true})
  for(const [name,body] of Object.entries({[file]:html,'marksman.js':js,
    'manifest.json':JSON.stringify(manifest,null,2)+'\n'}))save(folder,name,body,verify)
  return {key,folder,manifest}
}
export function cli(){
  setPriority(0,constants.priority.PRIORITY_LOW)
  assert.ok(['--run','--verify'].includes(process.argv[2]))
  return process.argv[2]==='--verify'
}
if(import.meta.main)console.log((await pack(cli())).folder)

// Compile the sealed SEARCH decision rule and the reachable player only.
import assert from 'node:assert/strict'
import {readFileSync,mkdirSync} from 'node:fs'
import {basename,join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {setPriority,constants} from 'node:os'
import {build} from 'esbuild'
import {plans,player as sprint} from './mistvale-evolution-inlet-ferry-economy-sprint.mjs'
import {warm,revision as fit} from './mistvale-evolution-inlet-lance-sortie-fit.mjs'
import {decide,old} from './mistvale-evolution-inlet-lance-sortie-pick.mjs'
import {observe} from './mistvale-evolution-inlet-shoal-web-policy.mjs'
import {scene} from './mistvale-evolution-inlet-shoal-meter.mjs'
import {home,digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {sha,save} from './mistvale-evolution-inlet-harbor-pair-web.mjs'
import {sandbox} from './mistvale-evolution-inlet-watchtower-web.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {installDelta} from './mistvale-evolution-delta-parity.mjs'
import {coverSight} from './mistvale-evolution-inlet-sight.mjs'

const eq=assert.deepEqual
const read=name=>readFileSync(new URL(name,import.meta.url),'utf8')
const revision=sha(read(import.meta.url))
export const root=join(home,'../inlet-lance-sortie-web')
export const file='Mistvale-Sortie.html'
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
export function choose(table,race){
  const [a,b]=table[race]
  return b>Math.max(0,a)?'column':a>0?'arrow':'base'
}
export function route(table,v){
  const c=observe(v)
  if(!c||c.goal!=='leaders'||c.n!==2||!c.slots)return 'base'
  return choose(table,c.race)
}
export function publicModel(model){
  // For this checkpoint the selected score ignores all context except
  // player count and faction. Apply the original minimum support once.
  eq([model.pick,old,model.rows.length],['faction',['arrow','column'],168])
  const table=Array.from({length:6},(_,race)=>{
    const {scores}=decide(model,{...model.rows[0].x,n:2,race},old)
    return old.map(a=>scores[a].n>=4?scores[a].faction:0)
  })
  for(const {x} of model.rows){
    eq(x.n,2)
    eq(choose(table,x.race),decide(model,x,old).routes.auto)
  }
  for(const [race,pair] of table.entries()){
    assert.ok(pair.every(Number.isFinite))
    assert.notEqual(choose(table,race),'column','New checkpoint needs an additional executor')
  }
  return table
}
export function player(build,model){
  return (M,ctx,base,record)=>{
    let start
    return v=>{
      if(!start){
        const arm=route(model,v)
        ctx.vote(arm)
        start=arm==='base'?base:sprint(plans[arm])(M,ctx,base,record)
      }
      return start(v)
    }
  }
}
export async function compile(weights){
  // Reuse the exact session, local fog handling and unchanged V13.12
  // opponent factory, without loading the previous student's parameters.
  const host=once(installDelta.toString(),'||!live.ffaId','||!live.config')
  const mask=once(portable('cairn-public','export function observer(','export function fight('),
    '{wrap:host.wrap,','{run:host.run,wrap:host.wrap,')
  const sight=once(coverSight.toString(),'return {wrap(start){','return {run:within,wrap(start){')
  const runtime=once(portable('inlet-splice-web','function runtime(model)','export async function compile('),
    "version:'Splice student'","version:'Sortie auto'")
    .replace('function driver(M,notify){','function driver(M,notify,vote){')
    .replace('const ctx={fallback:base,notify}','const ctx={fallback:base,notify,vote}')
    .replace('state.start=driver(M,t=>state.events.push(t))','state.start=driver(M,t=>state.events.push(t),a=>{state.arm=a})')
    .replace('return wrap({get changes()', 'return wrap({selected:state.arm,get changes()')
  const contents=[
    "import {masked} from './mistvale-evolution-relief-mask.mjs'",
    scene.toString(),once(observe.toString(),'{config:c,seat}=v','{config:c}=v,seat=v.seat??(!v.ffaId?0:undefined)'),
    choose.toString(),route.toString(),player.toString(),
    'const plans='+JSON.stringify({arrow:plans.arrow}),
    portable('relief-public','export function publicVolley(','export function publicAxis(').replaceAll('export ',''),
    portable('harbor-clear','export function visible(','export function driver('),
    portable('toll-position','const alive=','// Under repeated').replaceAll('export ',''),
    portable('inlet-ground-relay-policy','const key=p=>p.x','const points='),
    portable('inlet-ground-relay-policy','export function liveEdges(','const describe='),
    once(portable('inlet-ferry-economy-sprint','export function enlistScore(','if(import.meta.main)'),
      'export '+sprint.toString(),once(sprint.toString(),'function player(q)','function sprint(q)')),
    "import {publicField} from './mistvale-evolution-detach-lanes.mjs'",
    host,mask,sight,installKnownForts.toString(),
    portable('cairn-port-fort','export function localView(','function protect('),
    portable('beacon-orders','export function checked(','export function match('),
    runtime,'globalThis.MistvaleSortie=runtime('+JSON.stringify(weights)+')'
  ].join('\n')
  const {outputFiles,metafile}=await build({
    stdin:{contents,resolveDir:fileURLToPath(new URL('.',import.meta.url))},
    platform:'browser',format:'iife',bundle:true,minify:true,metafile:true,write:false,
    target:'es2022',legalComments:'none'
  })
  const used=Object.entries(Object.values(metafile.outputs)[0].inputs)
    .filter(([name,m])=>name!=='<stdin>'&&m.bytesInOutput).map(([name])=>basename(name)).sort()
  eq(used,['detach-lanes','relief-mask']
    .map(s=>'mistvale-evolution-'+s+'.mjs'))
  const js=outputFiles[0].text
  assert.doesNotMatch(js.replaceAll('!=="rng"','').replaceAll('!=="seed"',''),/<\/script|node:|\b(?:import|export|process|require|fetch|WebSocket|XMLHttpRequest|workerData|archive|trainingRows|checkpoint|winner|outAt|traceHash|replay|ordinal|offset|seed|rng)\b/i)
  const M={v1312Model:{version:'13.12'},v1312Turn(){}}
  sandbox(js,'MistvaleSortie').install(M)
  eq(digest(M.v1313Model.weights.campaign),digest(weights))
  return js
}
export async function pack(verify=false){
  const initial=warm(),model=publicModel(initial.model),policy=digest(model),js=await compile(model)
  const {heroAdapter}=await import('./mistvale-evolution-march-ffa.mjs')
  const page=read('../release/Mistvale.html'),heroes=heroAdapter()
  const entry=[js,heroes,'globalThis.MistvaleSortie.install(globalThis.MV)'].join('\n')
  let html=once(page,'<!-- mistvale-v13-auto-model -->','<script>\n'+entry+'\n</script>')
  html=once(html,"T('自训模型 ','Self-trained ')+autoVersion","T('出击选招研究版','Sortie auto trial')")
  html=once(html,'</head>','  <meta name="mistvale-sortie-model" content="'+policy+'">\n</head>')
  assert.doesNotMatch(html,/<script[^>]+src=|globalThis\.Mistvale(?:Shoal|Splice)\./i)
  const manifest={revision,rule:'limited leader duels, Ferry faction model',file,split:'search',promotion:false,base:'V13.12',
    fit,checkpoint:digest(initial.model),stamp:initial.stamp,template:sha(page),heroes:sha(heroes),policy,
    driver:sha(read('./mistvale-evolution-inlet-ferry-economy-sprint.mjs')),js:sha(js),html:sha(html),
    modelBytes:Buffer.byteLength(JSON.stringify(model)),jsBytes:Buffer.byteLength(js),pageBytes:Buffer.byteLength(html)}
  const key=digest(manifest),folder=join(root,key)
  if(!verify)mkdirSync(folder,{recursive:true})
  for(const [name,body] of Object.entries({[file]:html,'sortie.js':js,'plan.json':JSON.stringify(model)+'\n',
    'manifest.json':JSON.stringify(manifest,null,2)+'\n'}))save(folder,name,body,verify)
  return {folder,key,manifest,model}
}
export function cli(){
  setPriority(0,constants.priority.PRIORITY_BELOW_NORMAL)
  assert.ok(['--run','--verify'].includes(process.argv[2]))
  return process.argv[2]==='--verify'
}
if(import.meta.main)console.log((await pack(cli())).folder)

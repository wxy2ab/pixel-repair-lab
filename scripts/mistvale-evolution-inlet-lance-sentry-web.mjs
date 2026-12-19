// SEARCH only. Export the frozen R1 and R3 decisions, then finish city projects.
import assert from 'node:assert/strict'
import {readFileSync,mkdirSync} from 'node:fs'
import {basename,join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {setPriority,constants} from 'node:os'
import {build} from 'esbuild'
import {plans,player as sprint} from './mistvale-evolution-inlet-ferry-economy-sprint.mjs'
import {warm,revision as fit} from './mistvale-evolution-inlet-lance-sortie-fit.mjs'
import {publicModel,choose} from './mistvale-evolution-inlet-lance-sortie-web.mjs'
import {root as pace,revision as trainer,boundary} from './mistvale-evolution-inlet-lance-sortie-pace.mjs'
import {depart} from './mistvale-evolution-inlet-lance-sortie-timing.mjs'
import {finish} from './mistvale-evolution-inlet-lance-sortie-finish.mjs'
import {observe} from './mistvale-evolution-inlet-shoal-web-policy.mjs'
import {scene} from './mistvale-evolution-inlet-shoal-meter.mjs'
import {home,get,digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {sha,save} from './mistvale-evolution-inlet-harbor-pair-web.mjs'
import {sandbox} from './mistvale-evolution-inlet-watchtower-web.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {installDelta} from './mistvale-evolution-delta-parity.mjs'
import {coverSight} from './mistvale-evolution-inlet-sight.mjs'

const eq=assert.deepEqual
const read=name=>readFileSync(new URL(name,import.meta.url),'utf8')
const revision=sha(read(import.meta.url))
export const root=join(home,'../inlet-lance-sentry-web')
export const file='Mistvale-Sentry.html'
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
const timingSeal='bbf7a646db7b37100b87c2d11e794c4b9c03465f45efa8fc0718b2fc02f684df'
export function frozen(){
  const prior=warm(),p=get(pace,'plan'),snap=get(pace,'through-378')
  eq([p.split,p.revision,p.boundary,boundary,snap.j,digest(snap)],['search',trainer,378,378,378,timingSeal])
  eq(digest(prior.model),'187bc2b017e5f0424700adbf812e61a8f886ce4917720e6f28b4da20cda7e375')
  const {weights,margin}=snap.model
  eq([weights.length,margin],[31,.025])
  assert.ok(weights.every(Number.isFinite))
  return {stamp:prior.stamp,checkpoint:digest(prior.model),
    model:{opening:publicModel(prior.model),timing:{weights,margin}}}
}
// An unmodified V13.12 opening remains eligible for project completion.
// There is exactly one new closure per game, shared across the seat's turns.
export function player(build,model){
  return (M,ctx,base,record)=>{
    let start
    return v=>{
      if(!start){
        const c=observe(v)
        if(!c||c.goal!=='leaders'||c.n!==2||!c.slots)start=base
        else{
          const arm=choose(model.opening,c.race)
          record({stage:'opening',arm,round:1})
          const plan=arm==='base'?build:depart(a=>sprint(plans[a]),model.timing)
          start=finish(plan)(M,ctx,base,record)
        }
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
    "version:'Splice student'","version:'Sentry auto'")
    .replace('function driver(M,notify){','function driver(M,notify,vote){')
    .replace('(M,ctx,base,()=>{})','(M,ctx,base,vote)')
    .replace('state.start=driver(M,t=>state.events.push(t))',
      'state.start=driver(M,t=>state.events.push(t),e=>{if(e.stage!=="procure")state.votes.push(e)})')
    .replace('if(state.round!==round){','state.votes=[];if(state.round!==round){')
    .replace('return wrap({get changes()', 'return wrap({votes:state.votes,get changes()')
  const contents=[
    "import {masked} from './mistvale-evolution-relief-mask.mjs'",
    scene.toString(),once(observe.toString(),'{config:c,seat}=v','{config:c}=v,seat=v.seat??(!v.ffaId?0:undefined)'),
    "import {finish} from './mistvale-evolution-inlet-lance-sortie-finish.mjs'",
    "import {depart} from './mistvale-evolution-inlet-lance-sortie-timing.mjs'",
    choose.toString(),player.toString(),
    'const plans='+JSON.stringify({arrow:plans.arrow,column:plans.column}),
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
    runtime,'globalThis.MistvaleSentry=runtime('+JSON.stringify(weights)+')'
  ].join('\n')
  const {outputFiles,metafile}=await build({
    stdin:{contents,resolveDir:fileURLToPath(new URL('.',import.meta.url))},
    platform:'browser',format:'iife',bundle:true,minify:true,metafile:true,write:false,
    target:'es2022',legalComments:'none'
  })
  const used=Object.entries(Object.values(metafile.outputs)[0].inputs)
    .filter(([name,m])=>name!=='<stdin>'&&m.bytesInOutput).map(([name])=>basename(name)).sort()
  eq(used,['detach-lanes','inlet-ferry-position','inlet-lance-sortie-finish','inlet-lance-sortie-timing','relief-mask']
    .map(s=>'mistvale-evolution-'+s+'.mjs'))
  const js=outputFiles[0].text
  assert.doesNotMatch(js.replaceAll('!=="rng"','').replaceAll('!=="seed"',''),/<\/script|node:|\b(?:import|export|process|require|fetch|WebSocket|XMLHttpRequest|workerData|archive|trainingRows|checkpoint|winner|outAt|traceHash|replay|ordinal|offset|seed|rng)\b/i)
  const M={v1312Model:{version:'13.12'},v1312Turn(){}}
  sandbox(js,'MistvaleSentry').install(M)
  eq(digest(M.v1313Model.weights.campaign),digest(weights))
  return js
}
export async function pack(verify=false){
  const {model,checkpoint,stamp}=frozen(),policy=digest(model),js=await compile(model)
  const {heroAdapter}=await import('./mistvale-evolution-march-ffa.mjs')
  const page=read('../release/Mistvale.html'),heroes=heroAdapter()
  const entry=[js,heroes,'globalThis.MistvaleSentry.install(globalThis.MV)'].join('\n')
  let html=once(page,'<!-- mistvale-v13-auto-model -->','<script>\n'+entry+'\n</script>')
  html=once(html,"T('自训模型 ','Self-trained ')+autoVersion","T('出击时机与工程研究版','Sentry auto trial')")
  html=once(html,'</head>','  <meta name="mistvale-sentry-model" content="'+policy+'">\n</head>')
  assert.doesNotMatch(html,/<script[^>]+src=|globalThis\.Mistvale(?:Shoal|Splice)\./i)
  const manifest={revision,rule:'limited leader duels, Ferry R1, R3 departure and city projects',file,split:'search',promotion:false,base:'V13.12',
    fit,checkpoint,stamp,trainer,timingSeal,timing:digest(model.timing),template:sha(page),heroes:sha(heroes),policy,
    driver:sha(read('./mistvale-evolution-inlet-ferry-economy-sprint.mjs')),js:sha(js),html:sha(html),
    modelBytes:Buffer.byteLength(JSON.stringify(model)),jsBytes:Buffer.byteLength(js),pageBytes:Buffer.byteLength(html)}
  const key=digest(manifest),folder=join(root,key)
  if(!verify)mkdirSync(folder,{recursive:true})
  for(const [name,body] of Object.entries({[file]:html,'sentry.js':js,'plan.json':JSON.stringify(model)+'\n',
    'manifest.json':JSON.stringify(manifest,null,2)+'\n'}))save(folder,name,body,verify)
  return {folder,key,manifest,model}
}
export function cli(){
  setPriority(0,constants.priority.PRIORITY_BELOW_NORMAL)
  assert.ok(['--run','--verify'].includes(process.argv[2]))
  return process.argv[2]==='--verify'
}
if(import.meta.main)console.log((await pack(cli())).folder)

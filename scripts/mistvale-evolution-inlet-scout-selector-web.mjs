// Automatic scout controller. Only live expert choices and any genuinely
// used heads are embedded. The full fit remains outside the game page.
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

export const root=join(home,'../inlet-scout-selector-web')
export const file='Mistvale-Scout-Selector.html'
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

const arms=['pair','marksman','repeat','v0','v1','v2','v3','v5','v4','keep','travel','escort']
export function project(policies){
  eq(Object.keys(policies),['2','3','4'])
  const model={}
  for(const n of [2,3,4]){
    const p=policies[n],{expert,weights}=p
    eq(Object.keys(p).sort(),['expert','weights'])
    assert.ok(['seeded','fixed','base','learned'].includes(expert))
    eq(Object.keys(weights).sort(),arms.slice().sort())
    const clean={}
    for(const k of arms){
      const w=weights[k]
      assert.ok(Array.isArray(w)&&w.length===33&&[...w].every(Number.isFinite))
      clean[k]=[...w]
    }
    model[n]=expert==='learned'?{expert,weights:clean}:{expert}
  }
  return model
}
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
export async function compile(policies){
  const model=project(policies)
  const host=once(installDelta.toString(),'||!live.ffaId','||!live.config')
  const mask=once(part('cairn-public','export function observer(','export function fight('),
    '{wrap:host.wrap,','{run:host.run,wrap:host.wrap,')
  const sight=once(part('inlet-sight','export function coverSight(','export function protectedView('),'return {wrap(start){','return {run:within,wrap(start){')
  // Reuse the local-game session, board replacement and view guards.
  let runtime=part('inlet-splice-web','function runtime(model)','export async function compile(')
  runtime=once(runtime,'function driver(M,notify){','function driver(M,notify,record){')
  runtime=once(runtime,'const start=player((_M,_ctx,fallback)=>fallback,model)(M,ctx,base,()=>{})',
    'let launch;const start=v=>{launch??=controller(model[v.config.sides]??{expert:"base"})(M,ctx,base,record);return launch(v)}')
  runtime=once(runtime,'state={chapter,seat,events:[]}', 'state={chapter,seat,events:[],votes:[]}')
  runtime=once(runtime,'driver(M,t=>state.events.push(t))','driver(M,t=>state.events.push(t),t=>state.votes.push(t))')
  runtime=once(runtime,'get changes(){return state.events}', 'get changes(){return state.events},get votes(){return state.votes}')
  runtime=once(runtime,'install,opponent:M=>driver(M)','install,opponent:M=>driver(M),vote:(n,v,s,r)=>vote(model[n],n,v,s,r)')
  runtime=once(runtime,"version:'Splice student'","version:'Scout selector'")
  runtime=once(runtime,'Invalid student order','Invalid scout order')
  const contents=[
    "import {controller,vote} from './mistvale-evolution-inlet-scout-live.mjs'",
    "import {publicField} from './mistvale-evolution-detach-lanes.mjs'",
    host,mask,sight,installKnownForts.toString(),
    part('cairn-port-fort','export function localView(','function protect('),
    part('beacon-orders','export function checked(','export function match('),
    runtime,'const policies='+JSON.stringify(model),
    'function deepFreeze(o){if(o&&typeof o==="object"){Object.values(o).forEach(deepFreeze);Object.freeze(o)}return o}',
    'globalThis.MistvaleScoutSelector=runtime(deepFreeze(policies))'
  ].join('\n').replace(/^export function /gm,'function ')
  const {outputFiles,metafile}=await build({
    stdin:{contents,resolveDir:fileURLToPath(new URL('.',import.meta.url))},
    platform:'browser',format:'iife',bundle:true,minify:true,metafile:true,write:false,
    target:'es2022',legalComments:'none',plugins:[tactics()]
  })
  const used=Object.entries(Object.values(metafile.outputs)[0].inputs)
    .filter(([name,m])=>name!=='<stdin>'&&m.bytesInOutput).map(([name])=>basename(name)).sort()
  eq(used,['cairn-damage','contact-field','detach-lanes','harbor-clear','inlet-refuge-all-live',
    'inlet-refuge-counter','inlet-refuge-policy','inlet-refuge-vanguard','inlet-scout-live','inlet-scout-quote',
    'outrider-wing','relief-mask','relief-public','tideline-hit-policy'].map(k=>'mistvale-evolution-'+k+'.mjs'))
  const js=outputFiles[0].text
  // The quotation code excludes both private key names before copying a board.
  const inspected=once(js,'["rng","seed"]','[]')
  assert.doesNotMatch(inspected,/<\/script|node:|\b(?:import|export|require|process|fetch|WebSocket|XMLHttpRequest|workerData|archive|trainingRows|ticket|queue|rankFirst|scoreboard|checkpoint|winner|outAt|traceHash|replay|ordinal|offset|seed|rng)\b/i)
  const M={v1312Model:{version:'13.12'},v1312Turn(){}}
  sandbox(js,'MistvaleScoutSelector').install(M)
  eq(digest(M.v1313Model.weights.campaign),digest(model))
  return js
}

export async function pack(verify=false){
  const {frozen,verifyVotes}=await import('./mistvale-evolution-inlet-scout-selector-web-fit.mjs')
  const {receipt,policies,all}=frozen(),model=project(policies)
  const parity=verifyVotes(policies,model,all),js=await compile(policies),policy=sha(js)
  const api=sandbox(js,'MistvaleScoutSelector')
  const ballots=all.map(t=>{
    const k=api.vote(t.n,t.v,t.opening,4)
    return [k,k==='wait'?api.vote(t.n,t.v,t.late,5):null]
  })
  eq(digest(ballots),parity.hash)
  const {heroAdapter}=await import('./mistvale-evolution-march-ffa.mjs')
  const page=read('../release/Mistvale.html'),heroes=heroAdapter()
  const entry=[js,heroes,'globalThis.MistvaleScoutSelector.install(globalThis.MV)'].join('\n')
  let html=once(page,'<!-- mistvale-v13-auto-model -->','<script>\n'+entry+'\n</script>')
  html=once(html,"T('自训模型 ','Self-trained ')+autoVersion","T('侦察选策研究版','Scout selector trial')")
  html=once(html,'</head>','  <meta name="mistvale-scout-selector-policy" content="'+policy+'">\n</head>')
  assert.doesNotMatch(html,/<script[^>]+src=|globalThis\.Mistvale(?:Timing|Shoal|Splice)\./i)
  const manifest={revision,file,selector:true,promotion:false,base:'V13.12',split:'search',
    fitter:sha(source('inlet-scout-selector-web-fit')),source:digest(receipt),parity,model:digest(model),
    modelBytes:Buffer.byteLength(JSON.stringify(model)),template:sha(page),heroes:sha(heroes),policy,
    html:sha(html),jsBytes:Buffer.byteLength(js),pageBytes:Buffer.byteLength(html)}
  const key=digest(manifest),folder=join(root,key)
  if(!verify)mkdirSync(folder,{recursive:true})
  for(const [name,body] of Object.entries({[file]:html,'selector.js':js,
    'policies.json':JSON.stringify(policies)+'\n','model.json':JSON.stringify(model)+'\n',
    'receipt.json':JSON.stringify(receipt,null,2)+'\n',
    'manifest.json':JSON.stringify(manifest,null,2)+'\n'}))save(folder,name,body,verify)
  return {key,folder,manifest,policies,model,receipt}
}
export function cli(){
  setPriority(0,constants.priority.PRIORITY_LOW)
  assert.ok(['--run','--verify'].includes(process.argv[2]))
  return process.argv[2]==='--verify'
}
if(import.meta.main)console.log((await pack(cli())).folder)

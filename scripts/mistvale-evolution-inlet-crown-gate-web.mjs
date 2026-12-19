// Standalone leader focus experiment. The static host is a verified offline
// Grid page. Its script and weights are replaced, preserving the UI entry.
import assert from 'node:assert/strict'
import {mkdirSync,readFileSync} from 'node:fs'
import {join} from 'node:path'
import {Script} from 'node:vm'
import {home as inlet,digest,get} from './mistvale-evolution-inlet-purse-data.mjs'
import {pinned,save,cli} from './mistvale-evolution-inlet-purse-web.mjs'
import {once,part} from './mistvale-evolution-inlet-ford-web-bundle.mjs'
import {sha,compile} from './mistvale-evolution-inlet-crown-gate-web-bundle.mjs'
import {installDelta} from './mistvale-evolution-delta-parity.mjs'
import {observer} from './mistvale-evolution-cairn-public.mjs'
import {coverSight} from './mistvale-evolution-inlet-sight.mjs'
import {publicField} from './mistvale-evolution-detach-lanes.mjs'
import {localView} from './mistvale-evolution-cairn-port-fort.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {checked} from './mistvale-evolution-beacon-orders.mjs'

const eq=assert.deepEqual
export const home=join(inlet,'../inlet-crown-gate-web')
export const file='Mistvale-Inlet-CrownGate.html'
const source=join(inlet,'../inlet-grid-web',pinned)
const src=k=>readFileSync(new URL('./mistvale-evolution-inlet-'+k+'.mjs',import.meta.url),'utf8').replaceAll('\r\n','\n')
const revision=digest(['crown-gate-web','crown-gate-web-bundle','grid-web','tide-web'].map(k=>sha(src(k))))
function gatedDriver(M,notify=()=>{},record=()=>{},onBlock){
  const rival={...M.v1312Model,memory:{}},base=v=>M.v1312Turn(v,rival)
  const ctx={fallback:base,notify}
  let choice=null,turn
  const begin=protect(M,onBlock,v=>{
    if(!turn){
      const send=t=>{
        if(t.stage==='crown')choice=t.arm
        record(t)
      }
      const head=weights[v.config.sides]
      const supported=head&&!v.config.stages&&v.config.victory==='leaders'
      const active=supported?launch(head)(M,ctx,base,send):base
      turn=checked(M,ctx,active,()=>{throw Error('Unexpected order repair')})
    }
    return turn(v)
  })
  return Object.assign(begin,{choice:()=>choice})
}
export const fit='5a2cf7c4053724621ac277e734850dfb1f886b4875a58b56cb1f29420ecf82d2'
export const planKey='df8701f1026c8c0e22c0f3de46f371a86c6a469a0607f7d734a6d09c577107bb'
export const frozen='7def2b0af0da5fe3d256318b9d08c67d99a9e266863df366a2ad9ce152adfa64'
export function load(){
  const dir=join(inlet,'crown-forecast',fit),plan=get(dir,'plan'),tickets={},weights={}
  eq([plan.revision,plan.split,plan.train,digest(plan)],[fit,'search',[184,204],planKey])
  for(const n of [2,3,4]){
    const d=join(dir,String(n)),t=get(d,'ticket-205'),model=get(d,'model-205'),m=model.context
    eq([t.i,t.players,t.chain,t.frozen,t.model],[205,n,planKey,digest(model),digest(model)])
    eq(Object.keys(m).sort(),['keys','kind','mean','scale','weights'])
    eq([m.kind,m.keys],['context',[]])
    for(const v of [m.mean,m.scale,m.weights])assert.ok(v.length===24&&v.every(Number.isFinite))
    weights[n]=m
    tickets[n]={record:digest(t),full:t.model,context:digest(m)}
  }
  eq(digest(weights),frozen)
  return {tickets,weights}
}
export async function bundle(model){
  eq(digest(model),frozen)
  const install=part(src('grid-web'),'  function install(M){','  return Object.freeze({driver,install})')
  const protect=part(src('tide-web'),'function protect(M,onBlock,begin)','function tideDriver(')
  const clean=f=>f.toString().replaceAll('\r\n','\n')
  const contents=[
    "import {gate as launch,verdict} from './mistvale-evolution-inlet-crown-gate.mjs'",
    once(clean(installDelta),'||!live.ffaId','||!live.config'),
    once(clean(observer),'{wrap:host.wrap,','{run:host.run,wrap:host.wrap,'),
    once(clean(coverSight),'return {wrap(start){','return {run:within,wrap(start){'),
    ...[publicField,localView,installKnownForts,checked].map(clean),
    protect,'const weights=Object.freeze('+JSON.stringify(model)+')',
    once(clean(gatedDriver),'function gatedDriver(','function driver('),
    once(install,"version:'Inlet Grid'","version:'Inlet CrownGate trial'"),
    'globalThis.MistvaleCrownGate=Object.freeze({driver,install,evaluate:x=>verdict(weights[x.players],x)})'
  ].join('\n')
  return compile(contents)
}
export function sandbox(js){
  return new Script(js+'\n;MistvaleCrownGate').runInNewContext({structuredClone},{contextCodeGeneration:{strings:false,wasm:false}})
}
export async function pack(verify=false){
  const {tickets,weights}=load(),hash=digest(weights)
  const m=get(source,'manifest')
  eq(digest(m),pinned)
  const kernel=readFileSync(join(source,'grid.js'),'utf8'),page=readFileSync(join(source,m.file),'utf8')
  eq([sha(kernel),sha(page)],[m.js,m.html])
  const {js,sources}=await bundle(weights),M={v1312Model:{},v1312Turn(){}}
  sandbox(js).install(M)
  eq(digest(M.v1313Model.weights.campaign),hash)
  const host=once(once(page,kernel,js),'globalThis.MistvaleGrid.install(globalThis.MV)','globalThis.MistvaleCrownGate.install(globalThis.MV)')
  const named=once(host,"T('分阶段策略实验','Inlet Grid trial')","T('集火时机研究版','Crown gate trial')")
  const html=once(named,'<meta name="mistvale-grid-model" content="'+m.hash+'">',
    '<meta name="mistvale-crown-gate-model" content="'+hash+'">')
  assert.ok(!html.includes('MistvaleGrid')&&!html.includes('MistvaleShoal'))
  const data=JSON.stringify(weights)+'\n'
  const receipt={revision,file,hash,fit,planKey,tickets,scope:'leaders/first qualifying turn opening, once per game',split:'search',promotion:false,
    source:{bundle:pinned,html:m.html,removed:m.js},inputs:sources,
    js:sha(js),html:sha(html),parameters:sha(data),bytes:Buffer.byteLength(js),pageBytes:Buffer.byteLength(html)}
  const key=digest(receipt),folder=join(home,key)
  if(!verify)mkdirSync(folder,{recursive:true})
  for(const [k,v] of Object.entries({[file]:html,'crown-gate.js':js,'weights.json':data,'manifest.json':JSON.stringify(receipt,null,2)+'\n'}))
    save(folder,k,v,verify)
  return {key,folder,receipt,weights}
}
if(import.meta.main)console.log((await pack(cli())).folder)

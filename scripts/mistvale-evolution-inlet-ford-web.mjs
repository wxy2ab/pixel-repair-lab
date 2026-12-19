// Standalone first-contact policy. The static host is a verified offline
// Grid page. Its script and weights are replaced, preserving the UI entry.
import assert from 'node:assert/strict'
import {mkdirSync,readFileSync} from 'node:fs'
import {join} from 'node:path'
import {Script} from 'node:vm'
import {home as inlet,digest,get} from './mistvale-evolution-inlet-purse-data.mjs'
import {pinned,save,cli} from './mistvale-evolution-inlet-purse-web.mjs'
import {sha,once,part,compile} from './mistvale-evolution-inlet-ford-web-bundle.mjs'
import {installDelta} from './mistvale-evolution-delta-parity.mjs'
import {observer} from './mistvale-evolution-cairn-public.mjs'
import {coverSight} from './mistvale-evolution-inlet-sight.mjs'
import {publicField} from './mistvale-evolution-detach-lanes.mjs'
import {localView} from './mistvale-evolution-cairn-port-fort.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {checked} from './mistvale-evolution-beacon-orders.mjs'

const eq=assert.deepEqual
export const home=join(inlet,'../inlet-ford-web')
export const file='Mistvale-Inlet-Ford.html'
const source=join(inlet,'../inlet-grid-web',pinned)
const src=k=>readFileSync(new URL('./mistvale-evolution-inlet-'+k+'.mjs',import.meta.url),'utf8').replaceAll('\r\n','\n')
const revision=digest(['ford-web','ford-web-bundle','grid-web','tide-web'].map(k=>sha(src(k))))
function fordDriver(M,notify=()=>{},record=()=>{},onBlock){
  const rival={...M.v1312Model,memory:{}},base=v=>M.v1312Turn(v,rival)
  const ctx={fallback:base,notify}
  let choice=null,turn
  const begin=protect(M,onBlock,v=>{
    if(!turn){
      const send=t=>{
        if(t.stage==='ford')choice=t.arm
        record(t)
      }
      const supported=!v.config.stages&&v.config.victory==='leaders'&&M.townLimits(v).actions>0
      const active=supported?launch(weights)(M,ctx,base,send):base
      turn=checked(M,ctx,active,()=>{throw Error('Unexpected order repair')})
    }
    return turn(v)
  })
  return Object.assign(begin,{choice:()=>choice})
}
export function validate(weights){
  eq(Object.keys(weights.models).sort(),['early','focus','paired'])
  const {mix,margin,care}=weights.rule
  assert.ok([mix,margin,care].every(Number.isFinite))
  for(const m of Object.values(weights.models)){
    const n=m.keys.length+32,outputs=m.w.length
    assert.ok(outputs>=3&&m.trees.length>0)
    assert.ok(m.keys.every(k=>typeof k==='string'&&/^[a-zA-Z0-9_]+$/.test(k)))
    for(const v of [m.mean,m.scale,...m.w])assert.ok(v.length===n&&v.every(Number.isFinite))
    const visit=node=>{
      if(!node.left){assert.ok(node.y.length===outputs&&node.y.every(Number.isFinite));return}
      assert.ok(Number.isSafeInteger(node.k)&&node.k>=0&&node.k<n&&Number.isFinite(node.split))
      visit(node.left);visit(node.right)
    }
    for(const tree of m.trees)visit(tree)
  }
}
export async function bundle(model){
  validate(model)
  const install=part(src('grid-web'),'  function install(M){','  return Object.freeze({driver,install})')
  const protect=part(src('tide-web'),'function protect(M,onBlock,begin)','function tideDriver(')
  const clean=f=>f.toString().replaceAll('\r\n','\n')
  const contents=[
    "import {driver as launch,pick} from './mistvale-evolution-inlet-ford-policy.mjs'",
    once(clean(installDelta),'||!live.ffaId','||!live.config'),
    once(clean(observer),'{wrap:host.wrap,','{run:host.run,wrap:host.wrap,'),
    once(clean(coverSight),'return {wrap(start){','return {run:within,wrap(start){'),
    ...[publicField,localView,installKnownForts,checked].map(clean),
    protect,'const weights='+JSON.stringify(model).replaceAll('<','\\u003c'),
    once(clean(fordDriver),'function fordDriver(','function driver('),
    once(install,"version:'Inlet Grid'","version:'Inlet Ford trial'"),
    'globalThis.MistvaleFord=Object.freeze({driver,install,decide:(x,z)=>pick(weights,x,z)})'
  ].join('\n')
  return compile(contents)
}
export function sandbox(js){
  return new Script(js+'\n;MistvaleFord').runInNewContext({structuredClone},{contextCodeGeneration:{strings:false,wasm:false}})
}
export async function pack(verify=false){
  // A one-way read of an independently sealed model. Deployment and
  // checks are deliberately absent from the fit's source dependencies.
  const {parameters}=await import('./mistvale-evolution-inlet-ford-fit.mjs')
  const weights=parameters(),hash=digest(weights)
  eq(hash,'5169199fd23161e6dfffcd4bb21534433103730c3e86dcba3573ba0d00af387b')
  const m=get(source,'manifest')
  eq(digest(m),pinned)
  const kernel=readFileSync(join(source,'grid.js'),'utf8'),page=readFileSync(join(source,m.file),'utf8')
  eq([sha(kernel),sha(page)],[m.js,m.html])
  const {js,sources}=await bundle(weights),M={v1312Model:{},v1312Turn(){}}
  sandbox(js).install(M)
  eq(digest(M.v1313Model.weights.campaign),hash)
  const host=once(once(page,kernel,js),'globalThis.MistvaleGrid.install(globalThis.MV)','globalThis.MistvaleFord.install(globalThis.MV)')
  const named=once(host,"T('分阶段策略实验','Inlet Grid trial')","T('渡口接战研究版','Ford contact trial')")
  const html=once(named,'<meta name="mistvale-grid-model" content="'+m.hash+'">',
    '<meta name="mistvale-ford-model" content="'+hash+'">')
  assert.ok(!html.includes('MistvaleGrid')&&!html.includes('MistvaleShoal'))
  const data=JSON.stringify(weights)+'\n'
  const receipt={revision,file,hash,scope:'leaders/limited at first contact',split:'search',promotion:false,
    source:{bundle:pinned,html:m.html,removed:m.js},inputs:sources,
    js:sha(js),html:sha(html),parameters:sha(data),bytes:Buffer.byteLength(js),pageBytes:Buffer.byteLength(html)}
  const key=digest(receipt),folder=join(home,key)
  if(!verify)mkdirSync(folder,{recursive:true})
  for(const [k,v] of Object.entries({[file]:html,'ford.js':js,'weights.json':data,'manifest.json':JSON.stringify(receipt,null,2)+'\n'}))
    save(folder,k,v,verify)
  return {key,folder,receipt,weights}
}
if(import.meta.main)console.log((await pack(cli())).folder)

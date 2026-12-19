// Standalone leader focus experiment. The static host is a verified offline
// Grid page. Its script and weights are replaced, preserving the UI entry.
import assert from 'node:assert/strict'
import {mkdirSync,readFileSync} from 'node:fs'
import {join} from 'node:path'
import {Script} from 'node:vm'
import {home as inlet,digest,get} from './mistvale-evolution-inlet-purse-data.mjs'
import {pinned,save,cli} from './mistvale-evolution-inlet-purse-web.mjs'
import {once,part} from './mistvale-evolution-inlet-ford-web-bundle.mjs'
import {sha,compile} from './mistvale-evolution-inlet-crown-web-bundle.mjs'
import {installDelta} from './mistvale-evolution-delta-parity.mjs'
import {observer} from './mistvale-evolution-cairn-public.mjs'
import {coverSight} from './mistvale-evolution-inlet-sight.mjs'
import {publicField} from './mistvale-evolution-detach-lanes.mjs'
import {localView} from './mistvale-evolution-cairn-port-fort.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {checked} from './mistvale-evolution-beacon-orders.mjs'

const eq=assert.deepEqual
export const home=join(inlet,'../inlet-crown-web')
export const file='Mistvale-Inlet-Crown.html'
const source=join(inlet,'../inlet-grid-web',pinned)
const src=k=>readFileSync(new URL('./mistvale-evolution-inlet-'+k+'.mjs',import.meta.url),'utf8').replaceAll('\r\n','\n')
const revision=digest(['crown-web','crown-web-bundle','grid-web','tide-web'].map(k=>sha(src(k))))
function crownDriver(M,notify=()=>{},record=()=>{},onBlock){
  const rival={...M.v1312Model,memory:{}},base=v=>M.v1312Turn(v,rival)
  const ctx={fallback:base,notify}
  let choice=null,turn
  const begin=protect(M,onBlock,v=>{
    if(!turn){
      const send=t=>{
        if(t.stage==='crown')choice=t.arm
        record(t)
      }
      const supported=!v.config.stages&&v.config.victory==='leaders'
      const active=supported?launch(weights.arm)(M,ctx,base,send):base
      turn=checked(M,ctx,active,()=>{throw Error('Unexpected order repair')})
    }
    return turn(v)
  })
  return Object.assign(begin,{choice:()=>choice})
}
export async function bundle(){
  const install=part(src('grid-web'),'  function install(M){','  return Object.freeze({driver,install})')
  const protect=part(src('tide-web'),'function protect(M,onBlock,begin)','function tideDriver(')
  const clean=f=>f.toString().replaceAll('\r\n','\n')
  const contents=[
    "import {driver as launch} from './mistvale-evolution-inlet-crown-command.mjs'",
    once(clean(installDelta),'||!live.ffaId','||!live.config'),
    once(clean(observer),'{wrap:host.wrap,','{run:host.run,wrap:host.wrap,'),
    once(clean(coverSight),'return {wrap(start){','return {run:within,wrap(start){'),
    ...[publicField,localView,installKnownForts,checked].map(clean),
    protect,"const weights=Object.freeze({arm:'rush'})",
    once(clean(crownDriver),'function crownDriver(','function driver('),
    once(install,"version:'Inlet Grid'","version:'Inlet Crown trial'"),
    'globalThis.MistvaleCrown=Object.freeze({driver,install})'
  ].join('\n')
  return compile(contents)
}
export function sandbox(js){
  return new Script(js+'\n;MistvaleCrown').runInNewContext({structuredClone},{contextCodeGeneration:{strings:false,wasm:false}})
}
export async function pack(verify=false){
  const weights={arm:'rush'},hash=digest(weights)
  const m=get(source,'manifest')
  eq(digest(m),pinned)
  const kernel=readFileSync(join(source,'grid.js'),'utf8'),page=readFileSync(join(source,m.file),'utf8')
  eq([sha(kernel),sha(page)],[m.js,m.html])
  const {js,sources}=await bundle(),M={v1312Model:{},v1312Turn(){}}
  sandbox(js).install(M)
  eq(digest(M.v1313Model.weights.campaign),hash)
  const host=once(once(page,kernel,js),'globalThis.MistvaleGrid.install(globalThis.MV)','globalThis.MistvaleCrown.install(globalThis.MV)')
  const named=once(host,"T('分阶段策略实验','Inlet Grid trial')","T('王冠集火研究版','Crown focus trial')")
  const html=once(named,'<meta name="mistvale-grid-model" content="'+m.hash+'">',
    '<meta name="mistvale-crown-model" content="'+hash+'">')
  assert.ok(!html.includes('MistvaleGrid')&&!html.includes('MistvaleShoal'))
  const data=JSON.stringify(weights)+'\n'
  const receipt={revision,file,hash,scope:'leaders/first qualifying turn opening, once per game',split:'search',promotion:false,
    source:{bundle:pinned,html:m.html,removed:m.js},inputs:sources,
    js:sha(js),html:sha(html),parameters:sha(data),bytes:Buffer.byteLength(js),pageBytes:Buffer.byteLength(html)}
  const key=digest(receipt),folder=join(home,key)
  if(!verify)mkdirSync(folder,{recursive:true})
  for(const [k,v] of Object.entries({[file]:html,'crown.js':js,'weights.json':data,'manifest.json':JSON.stringify(receipt,null,2)+'\n'}))
    save(folder,k,v,verify)
  return {key,folder,receipt,weights}
}
if(import.meta.main)console.log((await pack(cli())).folder)

// Standalone optional trial. Same V13.12 fallback, per-seat memory,
// protected observation, checked order boundary and Rally as runOne.
import assert from 'node:assert/strict'
import {build} from 'esbuild'
import {mkdirSync,readFileSync} from 'node:fs'
import {join,basename} from 'node:path'
import {Script} from 'node:vm'
import {parseArgs} from 'node:util'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {root,version} from './mistvale-evolution-jobs.mjs'
import {store} from './mistvale-evolution-relief-port.mjs'
import {checksum,clean} from './mistvale-evolution-ledger-port-bundle.mjs'
import {heroAdapter} from './mistvale-evolution-march-ffa.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {installDelta} from './mistvale-evolution-delta-parity.mjs'
import {coverSight} from './mistvale-evolution-inlet-sight.mjs'
import {observer} from './mistvale-evolution-cairn-public.mjs'
import {localView} from './mistvale-evolution-cairn-port-fort.mjs'
import {checked} from './mistvale-evolution-beacon-orders.mjs'
import {variants} from './mistvale-evolution-inlet-rally-policy.mjs'
import {opponent} from './mistvale-evolution-tideline-base.mjs'
export const home=join(root,'training/mistvale/evolution/inlet-rally-web')
export const file='Mistvale-Inlet-Rally.html'
const permitted=['inlet-rally-policy','contact-field','relief-mask','relief-public','harbor-clear','detach-lanes']
const revision=version([import.meta.url,...[...permitted,'cairn-port-fort','delta-parity','inlet-sight','cairn-public',
  'march-ffa','known-forts','beacon-orders'].map(t=>'mistvale-evolution-'+t+'.mjs')])
export const series='923c97f147a50c96b6b727053bbcf2a3f43e5ce5d0580972710d2731e1f2fd8e'
export const weights={method:'spread',...variants.spread}
assert.deepEqual(weights,{method:'spread',depth:2,near:false,width:512})
function once(s,token,replacement){
  assert.equal(s.split(token).length,2,'Missing or ambiguous token '+token)
  return s.replace(token,()=>replacement)
}
const source=name=>clean(readFileSync(new URL('./mistvale-evolution-'+name+'.mjs',import.meta.url),'utf8'))
function part(text,from,until){
  const i=text.indexOf(from),j=until?text.indexOf(until,i):text.length
  assert.ok(i>=0&&j>i)
  return text.slice(i,j)
}
function portable(name){
  assert.ok(permitted.includes(name))
  let text=source(name)
  if(name==='relief-public')text=part(text,'export function publicVolley(','export function publicAxis(')
  if(name==='harbor-clear')text=part(text,'import {publicAPI}','import {driver as original')+
    part(text,'export function visible(','export function driver(')
  return text
}
function runtime(weights){
  function driver(M,notify=()=>{},record=()=>{},onBlock){
    const rival={...M.v1312Model,memory:{}},base=v=>M.v1312Turn(v,rival)
    const ctx={notify,fallback:base}
    const start=rally(M,ctx,base,record,weights.method)
    const turn=checked(M,ctx,start,()=>{throw Error('Unexpected order repair')})
    return Object.assign(protect(M,onBlock,turn),{choice:()=>null})
  }
  function install(M){
    if(!M.v1312Model||!M.v1312Turn)throw Error('V13.12 is required')
    const previous=M.v1313Turn,carry=M.v1313Carry
    const local=new WeakMap(),sessions=new WeakMap()
    installKnownForts(M)
    M.v1313Model={version:'Rally spread trial',weights:{schema:1,stage:0,heads:{},campaign:weights}}
    M.v1313Carry=(before,after)=>{
      if(before!==after&&local.has(before)){
        const memory=local.get(before)
        if(after)local.set(after,memory)
        else sessions.delete(memory)
        local.delete(before)
      }
      return carry?.(before,after)
    }
    M.v1313Turn=(s,m=M.v1313Model,search=true,running)=>{
      if(m?.weights?.campaign!==weights)return previous(s,m,search,running)
      const wrap=x=>running?Promise.resolve(x):x
      if(running&&!running()||!M.v7Supported(s))return wrap(null)
      const memory=m.memory??local.get(s)??{}
      if(!m.memory)local.set(s,memory)
      const {seat,chapter,round}=s
      let state=sessions.get(memory)
      if(!state||state.chapter!==chapter||state.seat!==seat||round<state.round){
        state={chapter,seat,votes:[],changes:[]}
        state.begin=driver(M,t=>state.changes.push(t),t=>state.votes.push(t))
        sessions.set(memory,state)
      }
      if(state.round!==round){
        state.votes=[]
        state.changes=[]
        state.turn=state.begin(s)
        state.first=true
        state.round=round
      }
      const turn=state.turn
      return wrap({get sentryVote(){return state.votes},get sentryChange(){return state.changes},
        get route(){return state.begin.choice()},next(v=s){
          if(running&&!running()||v.phase!=='playing'||v.side||v.round!==round||v.seat!==seat||
             v.chapter!==chapter||sessions.get(memory)!==state||state.turn!==turn)return null
          if(!state.first){state.votes=[];state.changes=[]}
          state.first=false
          return turn.next(v)
        }})
    }
  }
  return Object.freeze({driver,install})
}
export async function script(){
  const host=once(clean(installDelta.toString()),'||!live.ffaId','||!live.config')
  const mask=once(clean(observer.toString()),'{wrap:host.wrap,','{run:host.run,wrap:host.wrap,')
  // Expose the same synchronous boundary used in wrap(). The UI may
  // switch seats, so always dispose both layers before applying an order.
  const sight=once(clean(coverSight.toString()),'return {wrap(start){','return {run:within,wrap(start){')
  let protect=part(source('cairn-port-fort'),'function protect(M,start)','function once(')
  protect=once(protect,'function protect(M,start)','function protect(M,onBlock,start)')
  protect=once(protect,'const mask=observer(M)','const mask=observer(M),guard=coverSight(M,mask,onBlock)')
  protect=once(protect,'mask.run(live,()=>call(v))','mask.run(live,()=>guard.run(v,()=>call(v)))')
  protect=once(protect,'finally{mask.close()}','finally{guard.close()}')
  const contents=[
    "import {publicField} from './mistvale-evolution-detach-lanes.mjs'",
    "import {rally} from './mistvale-evolution-inlet-rally-policy.mjs'",
    host,mask,sight,protect,...[checked,localView,installKnownForts,runtime].map(t=>clean(t.toString())),
    'globalThis.MistvaleRally=runtime('+JSON.stringify(weights).replaceAll('<','\\u003c')+')'
  ].join('\n')
  const result=await build({stdin:{contents,resolveDir:join(root,'scripts'),sourcefile:'inlet-entry.js'},
    plugins:[{name:'portable',setup(b){
      b.onLoad({filter:/\.mjs$/},({path})=>{
        const name=basename(path).match(/^mistvale-evolution-([a-z0-9-]+)\.mjs$/)?.[1]
        return {contents:portable(name),loader:'js'}
      })
    }}],platform:'browser',format:'iife',treeShaking:true,bundle:true,write:false,
    target:'es2022',legalComments:'none',minify:true,charset:'utf8'})
  const js=result.outputFiles[0].text
  assert.doesNotMatch(js,/<\/script|\b(import|export|require|process|workerData|document|fetch|WebSocket|checkpoint|replay|winner|trainingRows|traceHash)\b|\.(?:rng|seed)\b/)
  const api=sandbox(js)
  assert.equal(typeof api.driver,'function')
  assert.equal(typeof api.install,'function')
  return js
}
function page(js,hash){
  const tpl=readFileSync(join(root,'release/Mistvale.html'),'utf8')
  const entry=[js,heroAdapter(),'globalThis.MistvaleRally.install(globalThis.MV)'].join('\n')
  new Script(entry,{filename:file})
  const body=once(tpl,'<!-- mistvale-v13-auto-model -->','<script>\n'+entry+'\n</script>')
  const named=once(body,"T('自训模型 ','Self-trained ')+autoVersion","T('协同突击试用版','Rally spread trial')")
  return once(named,'</head>','  <meta name="mistvale-grid-model" content="'+hash+'">\n</head>')
}
export async function pack(verify=false){
  const hash=digest(weights),js=await script(),html=page(js,hash)
  const data=JSON.stringify(weights)+'\n'
  const receipt={revision,file,hash,series,opponent,policy:checksum(source('inlet-rally-policy')),
    original:checksum(readFileSync(join(root,'release/Mistvale.html'))),
    parameters:checksum(data),html:checksum(html),pageBytes:Buffer.byteLength(html),
    js:checksum(js),bytes:Buffer.byteLength(js),promotion:false}
  const key=digest(receipt),folder=join(home,key)
  if(!verify)mkdirSync(folder,{recursive:true})
  for(const [f,content] of Object.entries({[file]:html,'rally.js':js,'weights.json':data,
    'manifest.json':JSON.stringify(receipt,null,2)+'\n'}))store(folder,f,content,verify)
  return {key,folder,receipt,weights}
}
export function sandbox(js){
  return new Script(js+'\n;MistvaleRally').runInNewContext({structuredClone},{contextCodeGeneration:{strings:false,wasm:false}})
}
export function cli(){
  const {values}=parseArgs({options:{verify:{type:'boolean'}}})
  return !!values.verify
}
if(import.meta.main){
  const bundle=await pack(cli())
  console.log(bundle.folder,bundle.receipt.bytes)
}

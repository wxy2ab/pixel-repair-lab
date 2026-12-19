// Standalone optional trial. Same V13.12 fallback, per-seat memory,
// protected observation, checked order boundary and Team as runOne.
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
import {plans} from './mistvale-evolution-inlet-uncovered-team.mjs'
import {opponent} from './mistvale-evolution-tideline-base.mjs'
export const home=join(root,'training/mistvale/evolution/inlet-team-web')
export const file='Mistvale-Inlet-Team.html'
const permitted=['inlet-uncovered-team','inlet-closure-assault','inlet-salvo-policy','inlet-polish-play',
  'inlet-closure-policy','inlet-revisit-policy','cairn-damage','contact-field','relief-mask','relief-public','harbor-clear','detach-lanes']
const revision=version([import.meta.url,...[...permitted,'cairn-port-fort','delta-parity','inlet-sight','cairn-public',
  'march-ffa','known-forts','beacon-orders'].map(t=>'mistvale-evolution-'+t+'.mjs')])
export const series='7587c10f6cb445de47ff04c68794e9be5a2fcf42ea4d2c4a0f94311db3a208b0'
export const menu={
  1313:['focus','协同 · 集火突击','Team · Focus'],
  1314:['paired','协同 · 轮换齐射','Team · Paired fire'],
  1315:['lead','协同 · 齐射前压','Team · Advance'],
  1316:['guard','协同 · 护卫集火','Team · Guard'],
  1317:['support','协同 · 掩护推进','Team · Support'],
  1318:['clear','协同 · 追击收尾','Team · Clean up']
}
export const weights={methods:Object.fromEntries(Object.entries(menu).map(([id,[k]])=>[id,k])),plans}
assert.deepEqual(Object.values(weights.methods).sort(),Object.keys(plans).sort())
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
  if(name==='inlet-uncovered-team')text=part(text,'import {tactic}','const revision=')+
    part(text,'export function build(','export function run(')
  if(name==='inlet-closure-policy'){
    text=part(text,'import {visible}','export function change(')
    text=once(text,'assert.ok(tactics.includes(method))',"if(!tactics.includes(method))throw Error('Unknown tactic')")
  }
  if(name==='inlet-polish-play'){
    text=part(text,'import {visible}','export function options(')
    text=once(text,'assert.equal(rules.size,edits.length)',"if(rules.size!==edits.length)throw Error('Invalid schedule')")
  }
  if(name==='relief-public')text=part(text,'export function publicVolley(','export function publicAxis(')
  if(name==='harbor-clear')text=part(text,'import {publicAPI}','import {driver as original')+
    part(text,'export function visible(','export function driver(')
  return text
}
function runtime(weights){
  function driver(M,notify=()=>{},record=()=>{},onBlock){
    const rival={...M.v1312Model,memory:{}},base=v=>M.v1312Turn(v,rival)
    const ctx={notify,fallback:base}
    const arm=weights.methods[M.qTrial]??'focus'
    const start=build(weights.plans[arm])(M,ctx,base,record)
    const turn=checked(M,ctx,start,()=>{throw Error('Unexpected order repair')})
    return Object.assign(protect(M,onBlock,turn),{choice:()=>null})
  }
  function install(M){
    if(!M.v1312Model||!M.v1312Turn)throw Error('V13.12 is required')
    const previous=M.v1313Turn,carry=M.v1313Carry
    const local=new WeakMap(),sessions=new WeakMap()
    installKnownForts(M)
    M.v1313Model={version:'Continuous coordination trial',weights:{schema:1,stage:0,heads:{},campaign:weights}}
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
      const {seat,chapter,round}=s,arm=weights.methods[M.qTrial]??'focus'
      let state=sessions.get(memory)
      if(!state||arm!==state.arm||state.chapter!==chapter||state.seat!==seat||round<state.round){
        state={chapter,seat,arm,votes:[],changes:[]}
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
    // Carry is on the last (1313) entry only. All aliases use the
    // existing selection switch, which clears prior state on changes.
    for(const id of Object.keys(weights.methods)){
      M['v'+id+'Model']=M.v1313Model
      M['v'+id+'Turn']=M.v1313Turn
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
    "import {build} from './mistvale-evolution-inlet-uncovered-team.mjs'",
    host,mask,sight,protect,...[checked,localView,installKnownForts,runtime].map(t=>clean(t.toString())),
    'globalThis.MistvaleTeam=runtime('+JSON.stringify(weights).replaceAll('<','\\u003c')+')'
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
  const entry=[js,heroAdapter(),'globalThis.MistvaleTeam.install(globalThis.MV)'].join('\n')
  new Script(entry,{filename:file})
  const body=once(tpl,'<!-- mistvale-v13-auto-model -->','<script>\n'+entry+'\n</script>')
  const codes=Object.keys(menu).reverse().join(',')
  const list=once(body,'largeMapModels.unshift(1313)','largeMapModels.unshift('+codes+')')
  const versions=once(list,'for(const version of versions){',
    'for(const version of versions){if(version>=1313&&version!==trial)continue')
  const buttons=Object.entries(menu).map(([id,[,zh,en]])=>
    "${btn('largeModel:"+id+"',T('"+zh+"','"+en+"'))}").join('\n            ')
  const named=once(versions,"${autoVersion?btn('largeModel:1313',T('自训模型 ','Self-trained ')+autoVersion):''}",buttons)
  return once(named,'</head>','  <meta name="mistvale-grid-model" content="'+hash+'">\n</head>')
}
export async function pack(verify=false){
  const hash=digest(weights),js=await script(),html=page(js,hash)
  const data=JSON.stringify(weights)+'\n'
  const receipt={revision,file,hash,series,opponent,policy:digest(permitted.map(k=>[k,checksum(portable(k))])),
    original:checksum(readFileSync(join(root,'release/Mistvale.html'))),
    parameters:checksum(data),html:checksum(html),pageBytes:Buffer.byteLength(html),
    js:checksum(js),bytes:Buffer.byteLength(js),promotion:false}
  const key=digest(receipt),folder=join(home,key)
  if(!verify)mkdirSync(folder,{recursive:true})
  for(const [f,content] of Object.entries({[file]:html,'team.js':js,'weights.json':data,
    'manifest.json':JSON.stringify(receipt,null,2)+'\n'}))store(folder,f,content,verify)
  return {key,folder,receipt,weights}
}
export function sandbox(js){
  return new Script(js+'\n;MistvaleTeam').runInNewContext({structuredClone},{contextCodeGeneration:{strings:false,wasm:false}})
}
export function cli(){
  const {values}=parseArgs({options:{verify:{type:'boolean'}}})
  return !!values.verify
}
if(import.meta.main){
  const bundle=await pack(cli())
  console.log(bundle.folder,bundle.receipt.bytes)
}

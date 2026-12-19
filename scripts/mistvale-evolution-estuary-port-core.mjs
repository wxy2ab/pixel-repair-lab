// Offline browser candidate. The fallback on every seat is the bundled
// V13.12 player. No Shared classifier, Node library or match record is loaded.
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
import {observer} from './mistvale-evolution-cairn-public.mjs'
import {localView} from './mistvale-evolution-cairn-port-fort.mjs'
import {checked} from './mistvale-evolution-beacon-orders.mjs'
import {model} from './mistvale-evolution-cairn-fit.mjs'
import {formations} from './mistvale-evolution-estuary-force.mjs'
import {hidden} from './mistvale-evolution-estuary-hidden.mjs'

export const home=join(root,'training/mistvale/evolution/estuary-port')
export const file='Mistvale-Estuary.html'
export const options={...formations,...hidden}
const permitted=['estuary-choose','estuary-force','estuary-contact','estuary-scout',
  'cairn-shelter','cairn-formation','cairn-position','cairn-warning','cairn-damage','cairn-probability',
  'sally-policy','sally-chance','sally-strike','contact-field','relief-mask','relief-public',
  'harbor-clear','toll-position','detach-lanes']
const revision=version([import.meta.url,...[...permitted,'estuary-hidden','cairn-port-fort','delta-parity',
  'cairn-public','march-ffa','known-forts','beacon-orders'].map(t=>'mistvale-evolution-'+t+'.mjs')])
export const opponent=version(['pairs','growth','weights','policy'].map(k=>'../games/mistvale/v1312-'+k+'.js'))
let fitted
export function risk(){
  fitted??=model(63)
  return fitted
}
// Provisional coverage routes for execution tests only. No outcomes used.
const routes={'2/off/3':'anchor','3/off/3':'bank','4/off/4':'base',
  '4/partial/4':'screen','3/partial/3':'wing','3/all/3':'reach','4/all/3':'flank'}
export function demo(){
  return {options,policy:Object.fromEntries(Object.entries(routes).map(([k,pick])=>[k,{pick}])),risk:risk().m}
}
export function validate(spec){
  assert.deepEqual(spec.options,options)
  assert.equal(digest(spec.risk),digest(risk().m))
  assert.ok(spec.policy&&typeof spec.policy==='object'&&!Array.isArray(spec.policy))
  for(const [k,row] of Object.entries(spec.policy)){
    assert.match(k,/^[234]\/(off|partial|all)\/[34]$/)
    assert.ok(row.pick==='base'||Object.hasOwn(options,row.pick))
  }
  // Only the actual picks, never training scores or table provenance, run
  // in the browser. Missing buckets use the same default as lookup().
  return {options,policy:Object.fromEntries(Object.entries(spec.policy).map(([k,{pick}])=>[k,{pick}])),risk:spec.risk}
}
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
  if(name.startsWith('sally-')){
    text=part(text,'import {publicField}','export function command(')
    if(name==='sally-policy')text=part(text,'import {publicField}','export function sally(')
  }
  if(name==='relief-public')text=part(text,'export function publicVolley(','export function publicAxis(')
  if(name==='harbor-clear')text=part(text,'import {publicAPI}','import {driver as original')+
    part(text,'export function visible(','export function driver(')
  if(name==='toll-position')text=part(text,'const alive=','export function angles(')
  return text
}

// Compiled into both the script and the optional game page. The closure
// owns one physical seat's V13.12 memory and one immutable opening choice.
function runtime(weights){
  function driver(M,notify=()=>{},record=()=>{}){
    const rival={...M.v1312Model,memory:{}},base=v=>M.v1312Turn(v,rival)
    const ctx={notify,fallback:base}
    let choice,turn
    const begin=protect(M,live=>{
      if(!turn){
        choice=lookup(live.config,weights.policy)
        const q=choice==='base'?null:weights.options[choice]
        if(choice!=='base'&&!q)throw Error('Unknown Estuary option')
        turn=checked(M,ctx,field(M,ctx,base,record,weights.risk,q),()=>{throw Error('Unexpected order repair')})
      }
      return turn(live)
    })
    return Object.assign(begin,{choice:()=>choice})
  }
  function install(M){
    if(!M.v1312Model||!M.v1312Turn)throw Error('V13.12 is required')
    const previous=M.v1313Turn,carry=M.v1313Carry
    const local=new WeakMap(),sessions=new WeakMap()
    installKnownForts(M)
    M.v1313Model={version:'Estuary',weights:{schema:1,stage:0,heads:{},campaign:weights}}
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
        state.round=round
      }
      const turn=state.turn
      return wrap({get sentryVote(){return state.votes},get sentryChange(){return state.changes},
        get route(){return state.begin.choice()},next(v=s){
          if(running&&!running()||v.phase!=='playing'||v.side||v.round!==round||v.seat!==seat||
             v.chapter!==chapter||sessions.get(memory)!==state||state.turn!==turn)return null
          state.votes=[]
          state.changes=[]
          return turn.next(v)
        }})
    }
  }
  return Object.freeze({driver,install})
}
export async function script(spec){
  const weights=validate(spec)
  const host=once(clean(installDelta.toString()),'||!live.ffaId','||!live.config')
  const mask=once(clean(observer.toString()),'{wrap:host.wrap,','{run:host.run,wrap:host.wrap,')
  const protect=part(source('cairn-port-fort'),'function protect(M,start)','function once(')
  const contents=[
    "import {field} from './mistvale-evolution-estuary-force.mjs'",
    "import {lookup} from './mistvale-evolution-estuary-choose.mjs'",
    host,mask,protect,...[checked,localView,installKnownForts,runtime].map(t=>clean(t.toString())),
    'globalThis.MistvaleEstuary=runtime('+JSON.stringify(weights).replaceAll('<','\\u003c')+')'
  ].join('\n')
  const result=await build({stdin:{contents,resolveDir:join(root,'scripts'),sourcefile:'estuary-entry.js'},
    plugins:[{name:'portable',setup(b){
      b.onLoad({filter:/\.mjs$/},({path})=>{
        const name=basename(path).match(/^mistvale-evolution-([a-z0-9-]+)\.mjs$/)?.[1]
        return {contents:portable(name),loader:'js'}
      })
    }}],platform:'browser',format:'iife',treeShaking:true,bundle:true,write:false,
    target:'es2022',legalComments:'none',minify:true,charset:'utf8'})
  const js=result.outputFiles[0].text
  assert.doesNotMatch(js,/<\/script|\b(import|export|require|process|workerData|document|fetch|WebSocket|checkpoint|replay|winner|trainingRows|traceHash)\b|\.(?:rng|seed)\b/)
  const api=new Script(js+'\n;MistvaleEstuary').runInNewContext({},{contextCodeGeneration:{strings:false,wasm:false}})
  assert.equal(typeof api.driver,'function')
  assert.equal(typeof api.install,'function')
  return js
}
function page(js,hash){
  const tpl=readFileSync(join(root,'release/Mistvale.html'),'utf8')
  const entry=[js,heroAdapter(),'globalThis.MistvaleEstuary.install(globalThis.MV)'].join('\n')
  new Script(entry,{filename:file})
  const body=once(tpl,'<!-- mistvale-v13-auto-model -->','<script>\n'+entry+'\n</script>')
  const named=once(body,"T('自训模型 ','Self-trained ')+autoVersion","T('河口战术实验','Estuary trial')")
  return once(named,'</head>','  <meta name="mistvale-estuary-model" content="'+hash+'">\n</head>')
}
export async function pack(input,demoMode=false,verify=false){
  const weights=validate(input),hash=digest(weights),js=await script(weights),html=page(js,hash)
  const data=JSON.stringify(weights)+'\n'
  const receipt={revision,file,hash,source:risk().key,opponent,demo:demoMode,
    model:digest(input),parameters:checksum(data),html:checksum(html),pageBytes:Buffer.byteLength(html),
    js:checksum(js),bytes:Buffer.byteLength(js),promotion:false}
  const key=digest(receipt),folder=join(home,key)
  if(!verify)mkdirSync(folder,{recursive:true})
  for(const [f,content] of Object.entries({[file]:html,'estuary.js':js,'weights.json':data,
    'manifest.json':JSON.stringify(receipt,null,2)+'\n'}))store(folder,f,content,verify)
  return {key,folder,receipt,weights}
}
export function cli(){
  const {values}=parseArgs({options:{verify:{type:'boolean'},demo:{type:'boolean'},model:{type:'string'},repeat:{type:'boolean'}}})
  assert.ok(!!values.demo!==!!values.model,'Use --demo or --model path/to/model.json')
  return {demoMode:!!values.demo,input:values.demo?demo():JSON.parse(readFileSync(values.model,'utf8')),
    verify:!!values.verify,repeat:!!values.repeat}
}
if(import.meta.main){
  const {input,demoMode,verify}=cli()
  const bundle=await pack(input,demoMode,verify)
  console.log(bundle.folder,bundle.receipt.bytes)
}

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
import {incumbent} from './mistvale-evolution-tideline-race.mjs'
import {branches} from './mistvale-evolution-inlet-field.mjs'
import {opponent,risk,validate as opening} from './mistvale-evolution-estuary-port-core.mjs'

export const home=join(root,'training/mistvale/evolution/inlet-port')
export const file='Mistvale-Inlet.html'
const permitted=['inlet-field','inlet-model','cairn-rebuild','tideline-hold-live','estuary-choose','estuary-force','estuary-contact','estuary-scout',
  'cairn-shelter','cairn-formation','cairn-position','cairn-warning','cairn-damage','cairn-probability',
  'sally-policy','sally-chance','sally-strike','contact-field','relief-mask','relief-public',
  'harbor-clear','toll-position','detach-lanes']
const revision=version([import.meta.url,...[...permitted,'tideline-race','estuary-port-core','estuary-hidden','cairn-port-fort','delta-parity',
  'cairn-public','march-ffa','known-forts','beacon-orders'].map(t=>'mistvale-evolution-'+t+'.mjs')])

const features=new Set(['round','players','fog','full','hp','ratio','adj','guard','front','cash','liquid','local',
  'direct','move','next','near','incoming','hit','dead','danger','visible','remaining','free','close','here',
  'mobile','firepower','strength','spare','horn','windStock','horns','recruit','defense','heal','exposedBow'])
export function demo(arm='prior'){
  assert.ok(branches.includes(arm))
  const arms=arm==='prior'?[]:[arm]
  return {arms,trees:[{means:arms.map(()=>1)}],margin:0}
}
// Accept the fitPlayer tree data only. No fitSearch labels, game rows,
// hidden fields, engine identifiers or arbitrary overrides of the incumbent.
export function validate(input){
  assert.deepEqual(Object.keys(input).sort(),['arms','margin','trees'])
  const {arms,trees,margin}=input
  assert.ok(Array.isArray(arms)&&new Set(arms).size===arms.length)
  assert.ok(arms.every(a=>a!=='prior'&&branches.includes(a)))
  assert.ok(Array.isArray(trees)&&trees.length&&Number.isFinite(margin))
  function copy(node){
    if(Array.isArray(node)){
      assert.ok(node.length===4&&features.has(node[0])&&Number.isFinite(node[1]),'Invalid visible split')
      return [node[0],node[1],copy(node[2]),copy(node[3])]
    }
    assert.deepEqual(Object.keys(node),['means'])
    assert.ok(Array.isArray(node.means)&&node.means.length===arms.length&&node.means.every(Number.isFinite))
    return {means:[...node.means]}
  }
  return {player:opening(incumbent()),selector:{arms:[...arms],trees:trees.map(copy),margin}}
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
// owns one physical seat's V13.12 memory and its own post-kill decision.
function runtime(weights){
  function driver(M,notify=()=>{},record=()=>{}){
    const rival={...M.v1312Model,memory:{}},base=v=>M.v1312Turn(v,rival)
    const ctx={notify,fallback:base}
    let choice=null,turn
    const select=x=>choice=choose(weights.selector,x)
    const begin=protect(M,live=>{
      turn??=checked(M,ctx,control(M,ctx,base,record,weights.player,select),()=>{throw Error('Unexpected order repair')})
      return turn(live)
    })
    return Object.assign(begin,{choice:()=>choice})
  }
  function install(M){
    if(!M.v1312Model||!M.v1312Turn)throw Error('V13.12 is required')
    const previous=M.v1313Turn,carry=M.v1313Carry
    const local=new WeakMap(),sessions=new WeakMap()
    installKnownForts(M)
    M.v1313Model={version:'Inlet',weights:{schema:1,stage:0,heads:{},campaign:weights}}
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
    "import {control} from './mistvale-evolution-inlet-field.mjs'",
    "import {choose} from './mistvale-evolution-inlet-model.mjs'",
    host,mask,protect,...[checked,localView,installKnownForts,runtime].map(t=>clean(t.toString())),
    'globalThis.MistvaleInlet=runtime('+JSON.stringify(weights).replaceAll('<','\\u003c')+')'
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
  const api=new Script(js+'\n;MistvaleInlet').runInNewContext({},{contextCodeGeneration:{strings:false,wasm:false}})
  assert.equal(typeof api.driver,'function')
  assert.equal(typeof api.install,'function')
  return js
}
function page(js,hash){
  const tpl=readFileSync(join(root,'release/Mistvale.html'),'utf8')
  const entry=[js,heroAdapter(),'globalThis.MistvaleInlet.install(globalThis.MV)'].join('\n')
  new Script(entry,{filename:file})
  const body=once(tpl,'<!-- mistvale-v13-auto-model -->','<script>\n'+entry+'\n</script>')
  const named=once(body,"T('自训模型 ','Self-trained ')+autoVersion","T('击破后调度实验','Inlet trial')")
  return once(named,'</head>','  <meta name="mistvale-inlet-model" content="'+hash+'">\n</head>')
}
export async function pack(input,demoMode=false,verify=false){
  const weights=validate(input),hash=digest(weights),js=await script(input),html=page(js,hash)
  const data=JSON.stringify(weights)+'\n'
  const receipt={revision,file,hash,source:risk().key,opening:digest(incumbent()),opponent,demo:demoMode,
    model:digest(input),parameters:checksum(data),html:checksum(html),pageBytes:Buffer.byteLength(html),
    js:checksum(js),bytes:Buffer.byteLength(js),promotion:false}
  const key=digest(receipt),folder=join(home,key)
  if(!verify)mkdirSync(folder,{recursive:true})
  for(const [f,content] of Object.entries({[file]:html,'inlet.js':js,'weights.json':data,
    'manifest.json':JSON.stringify(receipt,null,2)+'\n'}))store(folder,f,content,verify)
  return {key,folder,receipt,weights}
}
export function cli(){
  const {values}=parseArgs({options:{verify:{type:'boolean'},arm:{type:'string'},model:{type:'string'}}})
  assert.ok(!!values.arm!==!!values.model,'Use --arm prior|wheel|chase|rampart|cache or --model path/to/model.json')
  return {demoMode:!!values.arm,input:values.arm?demo(values.arm):JSON.parse(readFileSync(values.model,'utf8')),
    verify:!!values.verify}
}
if(import.meta.main){
  const {input,demoMode,verify}=cli()
  const bundle=await pack(input,demoMode,verify)
  console.log(bundle.folder,bundle.receipt.bytes)
}

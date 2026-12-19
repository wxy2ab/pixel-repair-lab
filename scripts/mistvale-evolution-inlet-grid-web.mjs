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
import {coverSight} from './mistvale-evolution-inlet-sight.mjs'
import {observer} from './mistvale-evolution-cairn-public.mjs'
import {localView} from './mistvale-evolution-cairn-port-fort.mjs'
import {checked} from './mistvale-evolution-beacon-orders.mjs'
import {incumbent} from './mistvale-evolution-tideline-race.mjs'
import {parameters as parentWeights} from './mistvale-evolution-inlet-ray.mjs'
import {get} from './mistvale-evolution-cairn-arena.mjs'
import {options} from './mistvale-evolution-inlet-sweep-policy.mjs'
import {opponent,risk} from './mistvale-evolution-estuary-port-core.mjs'

export const home=join(root,'training/mistvale/evolution/inlet-grid-web')
export const file='Mistvale-Inlet-Grid.html'
const permitted=['inlet-grid-view','inlet-grid-player','tideline-draft','tideline-gate','tideline-growth','delta-cover','harbor-shield','inlet-sweep-policy','outrider-wing','delta-policy','tideline-hit-policy','inlet-field','inlet-model','cairn-rebuild','tideline-hold-live','estuary-choose','estuary-force','estuary-contact','estuary-scout',
  'cairn-shelter','cairn-formation','cairn-position','cairn-warning','cairn-damage','cairn-probability',
  'sally-policy','sally-chance','sally-strike','contact-field','relief-mask','relief-public',
  'harbor-clear','toll-position','detach-lanes']
const revision=version([import.meta.url,...[...permitted,'inlet-ray','inlet-port-core','tideline-race','estuary-port-core','estuary-hidden','cairn-port-fort','delta-parity',
  'inlet-sight','cairn-public','march-ffa','known-forts','beacon-orders'].map(t=>'mistvale-evolution-'+t+'.mjs')])

export const series='c12dca8f73c539f8c5a728b53b42f2d887146055f8c7b780f040d75a24bbe22c'
export const parent='ba2224791e2ae7bd7a677c585529c89d3f03fa1095e0813d1433c3ba9ac71e55'
export const paired=join(home,'../inlet/paired',series)
export const gridHash='f5699f44d5d8aaa7169100eeec3b933f2ba3f18bd43d70633503865e760573c9'
export function parameters(){
  const dir=join(paired,'186',parent)
  const p=get(dir,'plan'),s=get(dir,'summary'),next=get(dir,'next'),grid=next.model
  assert.deepEqual([digest(p),p.index,p.revision,p.split,s.next,digest(grid),grid.index],
    [parent,186,series,'search',digest(next),gridHash,187])
  assert.deepEqual(get(paired,'batch-186'),{key:parent,chain:digest(s)})
  assert.equal(Object.keys(grid.groups).length,12)
  for(const [g,windows] of Object.entries(grid.groups)){
    if(g.includes('/limited/')){
      assert.ok(windows.invest.every(h=>['caravan','foundry'].includes(h.arm)))
      assert.ok(windows.enlist.every(h=>['guild','line'].includes(h.arm)))
    }else if(g.startsWith('leaders/'))assert.deepEqual(windows,{march:[]})
    else{
      assert.deepEqual(windows.commit,[])
      // Only the four-way default enters a second decision. The two-player
      // pursuit estimate in this model cannot enable a raid by itself.
      assert.ok(windows.pursue.every(h=>g==='eliminate/open/2'&&h.arm==='needle'))
    }
  }
  const {player,selector,raid}=parentWeights()
  assert.deepEqual(raid,{...options.needle,stop:6})
  return {player,selector,grid}
}
export function groupFor(M,s){
  const c=s.config.stages?M.stageConfig(s.config,s.chapter):s.config
  return [c.victory,M.townLimits(s).actions?'limited':'open',c.sides].join('/')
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
  if(name==='delta-policy')text=part(text,'const at=','export function departing(')
  if(name==='tideline-hit-policy')text=part(text,'import {barrage}','import {shelter,')+
    part(text,'export function salvos(','function wave(')
  if(name==='delta-cover')text=part(text,'import {sector,escort}','import {landings}')+
    part(text,'const front=','export function relocate(')
  if(name==='harbor-shield')text=part(text,'import {publicField}','import {angles,')+
    part(text,'export function sector(','export function nest(')
  // An expedition may override the root rules on chapter change.
  const rules="(live.config.stages?M.stageConfig(live.config,live.chapter):live.config)"
  if(name==='inlet-sweep-policy')text=once(text,'live.config.victory',rules+'.victory')
  if(['estuary-scout','estuary-force','estuary-contact','cairn-shelter','cairn-formation'].includes(name))
    text=once(text,'live.config.victory',rules+'.victory')
  if(name==='estuary-force')text=once(text,'v.config.victory',"(v.config.stages?M.stageConfig(v.config,v.chapter):v.config).victory")
  if(name==='inlet-field'){
    text=once(text,"if(live.config.victory!=='leaders'",'const rules='+rules+"\n    if(rules.victory!=='leaders'")
    text=once(text,'lookup(live.config,','lookup(rules,')
    text=once(text,'live.config.sides','rules.sides')
  }
  return text
}

// Compiled into both the script and the optional game page. The closure
// owns one physical seat's V13.12 memory and its own post-kill decision.
function runtime(weights){
  function driver(M,notify=()=>{},record=()=>{},onBlock){
    const rival={...M.v1312Model,memory:{}},base=v=>M.v1312Turn(v,rival)
    const ctx={notify,fallback:base}
    let choice=null,turn
    function note(t){
      if(t.stage==='routing')choice=t.arm
      record(t)
    }
    function make(arm){
      if(arm==='prior'||arm==='selector')
        return (...args)=>control(...args,weights.player,x=>arm==='prior'?'prior':choose(weights.selector,x))
      if(arm==='guild'||arm==='line')return (...args)=>release(...args,plans[arm])
      if(arm==='caravan'||arm==='foundry')return (...args)=>grow(...args,routes[arm])
      throw Error('Unavailable offline policy '+arm)
    }
    const begin=protect(M,onBlock,live=>{
      if(!turn){
        const group=groupFor(M,live)
        const start=weights.grid.groups[group]?liveDriver(M,ctx,base,note,group,weights.grid,make):base
        turn=checked(M,ctx,start,()=>{throw Error('Unexpected order repair')})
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
    M.v1313Model={version:'Inlet Grid',weights:{schema:1,stage:0,heads:{},campaign:weights}}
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
  const weights=parameters()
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
    "import {liveDriver} from './mistvale-evolution-inlet-grid-player.mjs'",
    "import {plans} from './mistvale-evolution-tideline-draft.mjs'",
    "import {release} from './mistvale-evolution-tideline-gate.mjs'",
    "import {grow,routes} from './mistvale-evolution-tideline-growth.mjs'",
    "import {control} from './mistvale-evolution-inlet-field.mjs'",
    "import {choose} from './mistvale-evolution-inlet-model.mjs'",
    host,mask,sight,protect,...[checked,localView,installKnownForts,groupFor,runtime].map(t=>clean(t.toString())),
    'globalThis.MistvaleGrid=runtime('+JSON.stringify(weights).replaceAll('<','\\u003c')+')'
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
  // Every expedition rule guard must consult the current chapter.
  assert.doesNotMatch(js,/\.config\.(?:victory|sides)\b/)
  assert.doesNotMatch(js,/<\/script|\b(import|export|require|process|workerData|document|fetch|WebSocket|checkpoint|replay|winner|trainingRows|traceHash)\b|\.(?:rng|seed)\b/)
  const api=new Script(js+'\n;MistvaleGrid').runInNewContext({},{contextCodeGeneration:{strings:false,wasm:false}})
  assert.equal(typeof api.driver,'function')
  assert.equal(typeof api.install,'function')
  return js
}
function page(js,hash){
  const tpl=readFileSync(join(root,'release/Mistvale.html'),'utf8')
  const entry=[js,heroAdapter(),'globalThis.MistvaleGrid.install(globalThis.MV)'].join('\n')
  new Script(entry,{filename:file})
  const body=once(tpl,'<!-- mistvale-v13-auto-model -->','<script>\n'+entry+'\n</script>')
  const named=once(body,"T('自训模型 ','Self-trained ')+autoVersion","T('分阶段策略实验','Inlet Grid trial')")
  return once(named,'</head>','  <meta name="mistvale-grid-model" content="'+hash+'">\n</head>')
}
export async function pack(verify=false){
  const weights=parameters(),hash=digest(weights),js=await script(),html=page(js,hash)
  const data=JSON.stringify(weights)+'\n'
  const receipt={revision,file,hash,source:risk().key,opening:digest(incumbent()),opponent,parent,
    grid:gridHash,series,model:digest(weights.selector),parameters:checksum(data),html:checksum(html),pageBytes:Buffer.byteLength(html),
    js:checksum(js),bytes:Buffer.byteLength(js),promotion:false}
  const key=digest(receipt),folder=join(home,key)
  if(!verify)mkdirSync(folder,{recursive:true})
  for(const [f,content] of Object.entries({[file]:html,'grid.js':js,'weights.json':data,
    'manifest.json':JSON.stringify(receipt,null,2)+'\n'}))store(folder,f,content,verify)
  return {key,folder,receipt,weights}
}
export function cli(){
  const {values}=parseArgs({options:{verify:{type:'boolean'}}})
  return !!values.verify
}
if(import.meta.main){
  const bundle=await pack(cli())
  console.log(bundle.folder,bundle.receipt.bytes)
}

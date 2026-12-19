// A downstream experiment. This process never plays a game, edits its
// sources or promotes a policy. The two user-visible boundaries are the
// immutable ready receipt (before results) and closed receipt (after).
import assert from 'node:assert/strict'
import {existsSync,readFileSync} from 'node:fs'
import {join,dirname,basename} from 'node:path'
import {setTimeout as wait} from 'node:timers/promises'
import {lock} from './train-mistvale-v13-auto.mjs'
import {get,save,home,digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {inputs,through} from './mistvale-evolution-inlet-relay-source.mjs'
import {train,commit,observe,stats,budget} from './mistvale-evolution-inlet-relay-model.mjs'

const dependencies=['relay-source','relay-model','relay-flow','purse-data','purse-fit','purse-frozen',
  'purse-policy','purse-pool','variety-learn','flow']
export const revision=digest(dependencies.map(k=>readFileSync(
  new URL('./mistvale-evolution-inlet-'+k+'.mjs',import.meta.url),'utf8')))
export const root=join(home,'..','inlet-relay',revision)
const size=18
function archive(dir){
  const path=k=>join(dir,k)
  return {
    has:k=>existsSync(path(k)+'.json'),
    get:k=>get(dirname(path(k)),basename(k)),
    put:(k,t,strict)=>save(dirname(path(k)),basename(k),t,strict)
  }
}
const folder=n=>'group-'+String(n).padStart(2,'0')
const classify=(pages,known)=>pages.filter(t=>t.known===known)
function totals(pages){
  return {all:stats(pages),trainOnly:stats(classify(pages,true)),forward:stats(classify(pages,false))}
}
// Generator pauses *without* inspecting a result of the next group. On
// restart it reconstructs the complete prefix from its original receipts.
export function* relay(source,store,{verify=false,width=size}={}){
  const {history:seed,queue,provenance}=source
  assert.deepEqual([provenance.end,provenance.split],[210,'search'])
  assert.ok(queue.length&&Number.isSafeInteger(width)&&width>0)
  const header={revision,provenance,width,seed:digest(seed),maps:queue.length,queue:digest(queue)}
  const history=[...seed],pages=[]
  let previous=digest(header),upstream=provenance.upstream
  const groups=Math.ceil(queue.length/width)
  store.put('plan',header,verify||store.has('ready-0'))
  for(let epoch=0;epoch<=groups;epoch++){
    const terminal=epoch===groups,index=211+epoch
    const start=pages.length,batch=queue.slice(start,start+width)
    const readyName='ready-'+epoch,endName='closed-'+epoch,dir=folder(epoch)+'/'
    const frozen=store.has(readyName),closed=store.has(endName)
    assert.ok(!closed||frozen,'Missing freeze for completed group')
    if(verify&&!frozen){
      assert.ok(!store.has('handoff')&&!store.has('ready-'+(epoch+1)),'Broken chain')
      return {status:'pending-freeze',epoch,pages:start}
    }
    const model=train(history,index)
    if(epoch===0)assert.deepEqual(model.heads,source.heads)
    const decisions=batch.map(m=>commit(model,m))
    const plan={revision,epoch,previous,upstream,start,index,model:digest(model),decisions,split:'search'}
    const key=digest(plan)
    store.put(dir+'model',model,verify||frozen)
    store.put(dir+'plan',plan,verify||frozen)
    // Both the model and the entire set of picks are now on disk. A page
    // that is even partially started is conservatively training-only.
    // Never infer this boundary again from *current* files on restart.
    const known=frozen?store.get(readyName).known:batch.map((_,k)=>source.started(start+k))
    assert.ok(known.length===batch.length&&known.every(v=>typeof v==='boolean'))
    const ready={key,model:plan.model,previous,upstream,start,known}
    const freeze=digest(ready)
    store.put(readyName,{...ready,freeze},verify||frozen)
    yield {status:'ready',epoch,key,pages:start,trainOnly:known.filter(Boolean).length,terminal}
    if(terminal){
      assert.equal(history.length,seed.length+queue.length)
      if(verify&&!store.has('handoff'))return {status:'pending-handoff',epoch,pages:start}
      const state={revision,freeze,previous,upstream,split:'search',index,history}
      const handoff={revision,epoch,key,freeze,model:plan.model,state:digest(state),previous,
        upstream,split:'search',index,maps:model.maps,seats:model.seats,limited:model.limited,
        summary:totals(pages)}
      const archived=verify||store.has('handoff')
      store.put('state',state,archived)
      store.put('handoff',handoff,archived)
      return {status:'complete',epoch,pages:start,key:digest(handoff),handoff}
    }
    const block=[]
    for(const [k,m] of batch.entries()){
      const j=start+k
      while(!source.sealed(j)){
        assert.ok(!closed,'An upstream seal disappeared')
        if(verify)return {status:'pending-page',epoch,pages:j}
        yield {status:'waiting',epoch,pages:j,i:m.i}
      }
      const data=source.read(j,upstream)
      upstream=data.upstream
      const sample=observe(m,data.rows,index,decisions[k].choices.map(t=>t.player))
      block.push({j,known:known[k],original:data.original,upstream,sample})
    }
    if(verify&&!closed){
      assert.ok(!store.has('handoff')&&!store.has('ready-'+(epoch+1)),'Missing group receipt')
      return {status:'pending-close',epoch,pages:start}
    }
    const observed=block.map(t=>t.sample),forward=classify(block,false).map(t=>t.sample)
    const schedules=budget(observed,model)
    // Offline budgets are simulated from full panels. Do not let known
    // maps compete for calls in the separate prospective comparison.
    const prospective=forward.length===observed.length?schedules:budget(forward,model)
    history.push(...observed)
    pages.push(...block)
    const report={key,freeze,upstream,previous,epoch,start,hash:digest(block),count:block.length,
      stats:totals(block),total:totals(pages),schedules,prospective}
    const receipt={key,freeze,epoch,previous,upstream,hash:digest(report)}
    store.put(dir+'pages',block,verify||closed)
    store.put(dir+'report',report,verify||closed)
    store.put(endName,receipt,verify||closed)
    previous=digest(receipt)
    yield {status:'closed',epoch,pages:pages.length,previous,stats:report.stats}
  }
}
// Read a portable terminal snapshot, without the raw bank or logger.
// Use the returned key as the immutable parent of the next experiment.
export function loadRelay(dir=root,expected){
  return readHandoff(archive(dir),expected)
}
export function readHandoff(store,expected){
  const receipt=store.get('handoff'),key=digest(receipt)
  if(expected!==undefined)assert.equal(key,expected)
  const {epoch,freeze,previous,upstream,index}=receipt
  const state=store.get('state'),model=store.get(folder(epoch)+'/model')
  assert.deepEqual([receipt.revision,receipt.split,receipt.state,receipt.model,model.index,model.maps,
    model.seats,model.limited],[revision,'search',digest(state),digest(model),index,state.history.length,
    receipt.seats,receipt.limited])
  assert.deepEqual([state.revision,state.freeze,state.previous,state.upstream,state.split,state.index],
    [revision,freeze,previous,upstream,'search',index])
  assert.equal(model.maps,receipt.maps)
  assert.ok(state.history.every(t=>t.index<index))
  return {key,model,state,receipt}
}
// No writes. For partial legacy inputs the model is diagnostic only;
// the live relay cannot consume or seal this preview.
export function check(){
  const end=through()
  if(end<197)return {status:'waiting-seed',end}
  const s=inputs(end),model=train(s.history,end+1)
  assert.deepEqual(model.heads,s.heads)
  const choices=s.queue.slice(0,size).map(m=>commit(model,m))
  let sealed=0,started=0,upstream=s.provenance.upstream
  for(const [j,m] of s.queue.entries()){
    if(s.started(j))started++
    if(!s.sealed(j))continue
    assert.equal(j,sealed)
    const data=s.read(j,upstream)
    observe(m,data.rows,end+1,m.seats.map(()=>data.original))
    sealed++
    upstream=data.upstream
  }
  return {status:'preview',revision,end,maps:model.maps,seats:model.seats,limited:model.limited,
    queue:s.queue.length,sealed,started,choices:digest(choices),matched:'ready-'+(end+1)}
}
export async function run(mode,log=t=>console.log(JSON.stringify(t))){
  assert.ok(['check','run','follow','verify'].includes(mode))
  if(mode==='check')return check()
  const verify=mode==='verify',release=verify?()=>{}:lock(root)
  try{
    log({revision,root,mode})
    let last=''
    function once(t){
      const now=digest(t)
      if(now!==last)log(t)
      last=now
    }
    while(true){
      const end=through()
      if(end===210)break
      const status={status:'waiting-seed',end,requires:'batch-210 and ready-211'}
      if(mode!=='follow')return status
      once(status)
      await wait(15000)
    }
    const store=archive(root)
    if(verify&&!store.has('plan'))return {status:'not-started'}
    const it=relay(inputs(),store,{verify})
    while(true){
      const {value,done}=it.next()
      if(done){
        if(value.status==='complete')loadRelay(root,value.key)
        return value
      }
      if(value.status==='waiting'){
        if(mode!=='follow')return value
        once(value)
        await wait(15000)
      }else once(value)
    }
  }finally{release()}
}
if(import.meta.main){
  const mode=process.argv[2]?.replace(/^--/,'')??'check'
  console.log(JSON.stringify(await run(mode)))
}

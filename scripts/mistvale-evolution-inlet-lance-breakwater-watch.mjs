// One prescribed, rotating seat per strong SEARCH board. Before seeing
// any alternative, write both the live player's choice and the retry order.
// Both responses are then played to completion from the original setup.
import assert from 'node:assert/strict'
import {existsSync,statfsSync} from 'node:fs'
import {join} from 'node:path'
import {setPriority,constants} from 'node:os'
import {setTimeout as wait} from 'node:timers/promises'
import {open} from './mistvale-v138-ffa.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {compress,environment,version} from './mistvale-evolution-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {path,verified} from './mistvale-evolution-cairn-arena.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {digest,get,home,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {runtime,release,game,audit,divergence} from './mistvale-evolution-inlet-ladder-arena-game.mjs'
import {source,control,setup,has,limit} from './mistvale-evolution-inlet-lance-control.mjs'
import {watch,signals} from './mistvale-evolution-inlet-lance-breakwater-watch-policy.mjs'
import {create,order,exportModel,decide,train,stats} from './mistvale-evolution-inlet-lance-breakwater-watch-learn.mjs'

const eq=assert.deepEqual
export const revision=version([...sources('mistvale-evolution-inlet-lance-breakwater-watch.mjs')].sort())
export const root=join(home,'lance-breakwater-watch',revision)
export function seatFor(j,m){
  eq([m.i,m.players],[468000+j,2+j%3])
  return Math.floor(j/3)%m.players
}
// Stop at the beginning of the next friendly turn or the true terminal
// state. The existence of the leader is a measured diagnostic, not a win.
export function inspect(rt,m,data,seat,point=null){
  const g=open(m.config)
  let hit=point,first=true,orphan=false
  const observe=rt.mask.wrap(v=>({next:()=>signals(rt.M,v)}))
  try{
    eq([g.s.rng=g.s.rng>>>0,digest(rt.M.mapOf(g.view()).tiles),data.repairs],[data.combat,m.terrain,[]])
    const lord=g.s.units.find(t=>t.type==='leader'&&t.side===seat)
    assert.ok(lord)
    const alive=()=>lord.hp>0&&g.s.units.includes(lord)
    for(const [offset,[k,r,a]] of data.trace.entries()){
      eq([g.side,g.s.round],[k,r])
      if(first&&k===seat&&hit&&offset>hit.offset)return {hit,alive:alive()}
      if(!orphan&&!g.s.units.some(u=>!u.side&&u.type==='leader')){g.remnantTurns[k]++;orphan=true}
      if(first&&k===seat&&!hit){
        if(!alive()||r>60)return {hit:null,alive:null}
        if(r>=6){
          const v=g.view()
          eq([v.seat,v.side],[seat,0]);v.config.seed=0
          const q=observe(v).next(v)
          if(q)hit={q,offset,prefix:digest(data.trace.slice(0,offset))}
        }
      }
      assert.ok(g.act(a))
      first=k!==g.side||a.kind==='end'
      if(first)orphan=false
    }
    eq(g.result(),data.result)
    return {hit,alive:hit?alive():null}
  }finally{g.dispose()}
}
function play(rt,m,seat,model,force){
  const seen=[]
  const adapter=(build,frozen)=>(M,ctx,base,record)=>watch(build,{model:frozen,force})(M,ctx,base,e=>{
    if(e.stage==='watch')seen.push(e)
    record(e)
  })
  const one=game(rt,m,seat,adapter,model)
  eq(seen.length,1)
  one.trigger=seen[0]
  return one
}
function trial(rt,file,key,m,seat,ref,point,arm,proposal,verify,again){
  const {model,routes}=proposal,{offset,prefix,q}=point,dest=path(file,m,seat,arm)
  const fresh=!existsSync(dest)
  if(fresh){
    assert.ok(!verify)
    const disk=statfsSync(file)
    assert.ok(disk.bavail*disk.bsize>5*1024**3)
    const one=play(rt,m,seat,model,arm),receipt=audit(rt,m,one,seat)
    const request=digest([key,m.i,m.terrain,seat,arm])
    compress(dest,{request,one,receipt,link:digest([request,one,receipt])})
  }
  const {one,receipt,link}=verified(file,key,m,seat,arm)
  eq(one.trigger,{stage:'watch',hit:q,selection:routes,arm})
  eq([receipt.repairs,one.data.repairs,one.openings[seat]],[0,[],ref.openings[seat]])
  if(!fresh)eq(audit(rt,m,one,seat),receipt)
  if(again)eq(digest(play(rt,m,seat,model,arm)),digest(one))
  const events=one.orders[seat].filter(t=>t.stage==='command/alarm')
  eq([events[0].offset,events[0].action,digest(one.data.trace.slice(0,offset))],
    [offset,q.offers[arm].action,prefix])
  for(const e of events)eq(one.data.trace[e.offset],[seat,e.round,e.action])
  const off=divergence(ref.data,one.data,seat)
  assert.ok(off===null||off>=offset)
  const {alive}=inspect(rt,m,one.data,seat,point)
  assert.equal(typeof alive,'boolean')
  return {...terminal(one.data,seat),link,alive,off,issued:events.length}
}
export async function run(mode,n=limit){
  const verify=mode==='--verify'||mode==='--replay'
  assert.ok(['--run','--follow','--verify','--replay'].includes(mode)&&Number.isInteger(n)&&n>0&&n<=limit)
  const unlock=verify?()=>{}:lock(root)
  let rt,state=null
  try{
    const prior=setup()
    eq(prior.split,'search')
    const plan={revision,split:'search',source:digest(prior),engine:environment(),release,limit,
      protocol:'All Shoal control. One seat rotates by player count before any outcome. All offers replayed. Credit after complete panel. No ineligible seat may vanish.'}
    save(root,'plan',plan,verify)
    console.log(root)
    const stop=()=>!verify&&existsSync(join(root,'STOP'))
    let chain=digest(plan)
    const all=[],terrains=new Set()
    rt=runtime()
    for(let j=0;j<n;j++){
      const tag='closed-'+j,closed=existsSync(join(root,tag+'.json')),check=verify||closed
      while(!has(j)){
        assert.ok(mode==='--follow'&&!check)
        if(stop())return
        await wait(20000)
      }
      if(stop())return
      const src=source(j),{m,stamp}=src,seat=seatFor(j,m)
      assert.ok(!terrains.has(m.terrain));terrains.add(m.terrain)
      const base=control(src),parent=src.rows[seat]
      eq(terminal(base.data,seat),parent.b)
      const {hit,alive}=inspect(rt,m,base.data,seat)
      let routes={},priority=null,record=null
      const results={base:{...parent.b,link:parent.control,alive}}
      if(hit){
        const d=join(root,'map-'+j),{q}=hit
        state??=create(q.features.length)
        const proposal=decide(state,q)
        routes=proposal.routes
        const commit={j,seat,chain,stamp,prior:digest(state),hit,proposal}
        save(d,'commit',commit,check)
        priority=order(state,q,parent.b)
        const ticket={commit:digest(commit),parent:parent.b,priority}
        save(d,'ticket',ticket,check)
        const key=digest(ticket)
        for(const {arm} of priority.scores){
          if(stop())return
          results[arm]=trial(rt,d,key,m,seat,base,hit,arm,proposal,check,mode==='--replay')
        }
        train(state,q,routes,priority,results)
        const model=exportModel(state)
        save(d,'model',model,check)
        record={key,model:digest(model)}
      }
      const row={j,seat,routes,priority,results}
      all.push(row)
      const total=stats(all)
      const s={j,seat,chain,stamp,record,row,after:digest(state),total}
      save(root,tag,s,check)
      chain=digest(s)
      if(!closed)console.log(j,seat,hit?.q.round??'-',total.offers,total.attempts,total.play.auto.wins,total.play.base.wins)
    }
    if(n===limit)save(root,'summary',{chain,total:stats(all)},verify)
    console.log(JSON.stringify({n,chain,total:stats(all)}))
  }finally{rt?.close();unlock()}
}
if(import.meta.main){
  setPriority(0,constants.priority.PRIORITY_BELOW_NORMAL)
  await run(process.argv[2],+(process.argv[3]??limit))
}

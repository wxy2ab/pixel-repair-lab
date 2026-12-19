// Transfer the duel ranking to a disjoint 120-map SEARCH stream. Use
// real engine suffixes. Full labels for retraining are billed separately
// from each scheduler's equal budget and are never passed to its reader.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync,statfsSync} from 'node:fs'
import {constants,setPriority} from 'node:os'
import {setTimeout as wait} from 'node:timers/promises'
import {version,environment} from './mistvale-evolution-jobs.mjs'
import {sources,check} from './mistvale-evolution-toll-eval-control.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {runOne,validate,opponent} from './mistvale-evolution-tideline-base.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {digest,get,home,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {root as series} from './mistvale-evolution-inlet-shoal-series.mjs'
import {runtime} from './mistvale-evolution-inlet-ladder-arena-game.mjs'
import {root as duel,summarize} from './mistvale-evolution-inlet-lance-breakwater-duel.mjs'
import {create,player,learn,lock as choose,replay} from './mistvale-evolution-inlet-lance-breakwater-duel-search.mjs'
import {root as panel,setup,observe} from './mistvale-evolution-inlet-ferry-panel.mjs'
import {root as coach,read,protocol} from './mistvale-evolution-inlet-ferry-coach.mjs'
import {predict,improve} from './mistvale-evolution-inlet-ferry-learn.mjs'
import {session} from './mistvale-evolution-inlet-ferry-game.mjs'
import {actions,execute} from './mistvale-evolution-inlet-ferry-lineup.mjs'
import {turns} from './mistvale-evolution-inlet-ferry-position.mjs'

const eq=assert.deepEqual
export const revision=version([...sources('mistvale-evolution-inlet-lance-breakwater-forward.mjs')].sort())
export const root=join(home,'lance-breakwater-forward',revision)
const exists=(d,t)=>existsSync(join(d,t+'.json'))
export function warm(){
  const initial=setup(),schema=protocol(initial),summary=get(duel,'summary'),old=get(coach,'summary')
  const models=get(coach,'models'),seen=new Set()
  eq([digest(models),old.key,initial.split],[old.models,digest(schema),'search'])
  let state,chain=digest(get(duel,'plan'))
  for(const [j,m] of initial.maps.entries()){
    const opening=get(join(panel,String(m.i)),'opening'),rows=read(schema,m,opening,j)
    const t=get(duel,'closed-'+j),commit=get(duel,'commit-'+j)
    eq([t.chain,t.old,t.commit,digest(rows)],[chain,digest(get(coach,'done-'+j)),digest(commit),get(coach,'done-'+j).source])
    state??=create(rows[0].x)
    for(const [k,r] of rows.entries())learn(state,r,commit.plans[k])
    eq(t.model,digest(player(state)))
    chain=digest(t)
    seen.add(m.terrain)
  }
  eq([chain,digest(player(state)),seen.size],[summary.chain,summary.model,84])
  const p=get(series,'plan').provenance,raw=join(home,'variety',p.variety)
  eq([p.split,get(raw,'plan').split,p.upstream],['search','search',digest(get(raw,'plan'))])
  const plan={revision,split:'search',source:p.upstream,engine:environment(),opponent,prior:digest(summary),
    previous:digest(old),warm:digest(state),limit:1080,expected:120,
    rule:'All eligible limited duel leaders. Paid parent outcome selects the objective. Combine adaptive rescues with the prior for polishing. Fully explore one seat every four maps. Update only after both seats finish.'}
  return {state,models,seen,raw,plan}
}
export function compare(t,history,old,fetch){
  function reader(name,cut,room){
    const y=fetch(name).y,paid=y.actions-cut
    return paid<=room?{paid,y}:{paid:room}
  }
  const ferry=improve(t.b,t.offset,old.orders.auto,reader)
  const table=improve(t.b,t.offset,old.orders.table,reader)
  const adaptive=replay(history,t,'adaptive',reader)
  const split=t.b.win?ferry:adaptive
  return {ferry,table,adaptive,split}
}
function testSeat(rt,m,ref,d,key,seat,t,history,old,full,verify,again){
  const log={},cx={map:m,base:ref.one.data,link:ref.link}
  const job=session(rt.M,rt.mask,cx,seat,turns,d,key,again?'verify':verify?'audit':'run')
  function fetch(name){
    if(log[name])return log[name]
    const spec=actions.find(a=>a.name===name),f=execute(spec)
    let entry
    if(spec.start===1){
      const item=runOne(rt.M,rt.mask,m,seat,name,d,key,f,verify,again)
      eq([item.receipt.repairs,item.one.data.combat],[0,cx.base.combat])
      entry={seal:item.link,y:terminal(item.one.data,seat)}
    }else{
      const fork=job.branch(name,spec,f,false)
      eq([fork.b,fork.offset],[t.b,t.offset[spec.start]])
      entry={seal:fork.seal,y:fork.y}
    }
    log[name]=entry
    return entry
  }
  try{
    const runs=compare(t,history,old,fetch)
    if(full)for(const {name} of actions)fetch(name)
    const attempts=Object.values(log)
    return {i:m.i,seat,runs,results:{base:t.b},trials:log,full,
      actual:attempts.reduce((s,a)=>s+a.y.actions,0),games:attempts.length}
  }finally{job.close()}
}
function board(rt,m,ref,d,key,state,models,k,verify,again,stop){
  const disk=statfsSync(d)
  assert.ok(verify||disk.bavail*disk.bsize>5*1024**3)
  const base=ref.one.data
  eq(check(rt.M,m,ref.one,null),ref.receipt)
  const {positions,offsets}=observe(rt.M,rt.mask,m,base)
  const seats=m.seats.map(seat=>({b:terminal(base,seat),x:positions[seat],offset:{...offsets[seat],1:0}}))
  const policies=player(state)
  const choices=seats.map(t=>choose(policies,t.x))
  const order=seats.map(t=>predict(models[t.x[1].city],t.x,t.b))
  const full=k%4===3?Math.floor(k/4)%2:null
  const task={key,prior:digest(state),base:ref.link,choices,order,full}
  save(d,'ticket',task,verify)
  const rows=[]
  for(const seat of m.seats){
    if(stop())return null
    rows.push(testSeat(rt,m,ref,d,digest(task),seat,seats[seat],state.data,order[seat],seat===full,verify,again))
  }
  save(d,'rows',rows,verify)
  if(full!==null){
    eq(Object.keys(rows[full].trials).length,actions.length)
    learn(state,{...seats[full],trials:rows[full].trials},choices[full])
    save(d,'player',player(state),verify)
  }
  return {rows,body:{ticket:digest(task),rows:digest(rows),after:digest(state)}}
}
export async function run(mode,n=1080){
  assert.ok(['--run','--follow','--verify','--replay'].includes(mode)&&Number.isInteger(n)&&n>0&&n<=1080)
  const verify=mode==='--verify'||mode==='--replay',unlock=verify?()=>{}:lock(root)
  let rt
  try{
    const {state,models,raw,seen,plan}=warm(),stop=()=>!verify&&existsSync(join(root,'STOP'))
    save(root,'plan',plan,verify)
    console.log(root)
    const all=[]
    let prior=plan.source,chain=digest(plan),games=0,materialized=0
    for(let j=0;j<n;j++){
      const tag='closed-'+j,up='map-'+(j+1),checkOnly=verify||exists(root,tag)
      while(!exists(raw,up)){
        if(stop())return
        assert.ok(mode==='--follow'&&!checkOnly)
        await wait(25000)
      }
      if(stop())return
      const s=get(raw,up),dir=join(raw,String(s.i)),p=get(dir,'plan'),m=p.map
      eq([p.split,s.key,s.i,s.j,s.chain,p.chain],['search',digest(p),m.i,j,prior,prior])
      prior=digest(s)
      assert.ok(!seen.has(m.terrain));seen.add(m.terrain)
      let body=null
      if(m.players===2&&m.config.victory==='leaders'&&m.config.townLimits?.actions){
        validate([m],'search')
        const ref=verified(dir,s.key,m,null,'base'),d=join(root,'map-'+m.i)
        const id={j,chain,prior,m,seatCount:all.length}
        save(d,'assignment',id,checkOnly)
        const q=board(rt??=runtime(),m,ref,d,digest(id),state,models,all.length/2,checkOnly,mode==='--replay',stop)
        if(!q)return
        body=q.body
        for(const r of q.rows){games+=r.games;materialized+=r.actual;all.push(r)}
        if(!checkOnly)console.log(j,m.i,games,JSON.stringify(summarize(all).search))
      }
      const seal={j,chain,prior,body,total:summarize(all),games,materialized}
      save(root,tag,seal,checkOnly)
      chain=digest(seal)
    }
    if(n===plan.limit){
      eq(all.length,2*plan.expected)
      save(root,'summary',{chain,total:summarize(all),games,materialized},verify)
    }
    console.log(n,chain,JSON.stringify(summarize(all)))
  }finally{rt?.close();unlock()}
}
if(import.meta.main){
  setPriority(0,constants.priority.PRIORITY_BELOW_NORMAL)
  await run(process.argv[2],+(process.argv[3]??1080))
}

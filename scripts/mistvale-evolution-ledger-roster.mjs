import assert from 'node:assert/strict'
import {isMainThread,workerData} from 'node:worker_threads'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {version,environment,packed,compress} from './mistvale-evolution-jobs.mjs'
import {batch} from './mistvale-parallel.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {match} from './mistvale-evolution-rendezvous-play.mjs'
import {checked} from './mistvale-evolution-beacon-orders.mjs'
import {input,parent} from './mistvale-evolution-council-games.mjs'
import {get,design,baseline} from './mistvale-evolution-pivot-source.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {evidence} from './mistvale-evolution-sentry-atlas.mjs'
import {frozen} from './mistvale-evolution-maneuver-intent-fit.mjs'
import {home,continuation} from './mistvale-evolution-ledger-games.mjs'
import {union,id} from './mistvale-evolution-ledger-union.mjs'
import {change} from './mistvale-evolution-ledger-team.mjs'

const url=new URL(import.meta.url)
const revision=version([url.href,...['ledger-union','ledger-team','ledger-games','ledger-play','truce-play',
  'pivot-source','rendezvous-play','beacon-orders','sentry-atlas','crossfire-index','fork-play',
  'maneuver-intent-fit','known-forts','council-games'].map(k=>'mistvale-evolution-'+k+'.mjs')])
const tag='ledger-roster/'+revision
export function cut(t,old,point){
  const offset=point?.offset??old.trace.findIndex(([seat,round,a])=>
    seat===t.seat&&round>=2&&['recruit','hireHero'].includes(a.kind))
  if(offset<0)return null
  const [seat,round,action]=old.trace[offset]
  assert.equal(seat,t.seat)
  if(point)assert.deepEqual([round,action],[point.round,point.proposal.original.action])
  const step=old.trace.slice(0,offset).filter(([k,r])=>k===seat&&r===round).length
  return {offset,round,step,action,draft:point?.proposal.choices.draft?.action??null}
}
function matchAt(M,src,intent,point,mode){
  const log=[],repairs=[]
  const data=match(M,src.proof,ctx=>{
    const team=parent(ctx,src.env.config.policy)
    return checked(M,team,change(M,team,intent,point,mode,e=>log.push(e)),e=>repairs.push(e))
  })
  return {data,log,repairs}
}
function check(t,old,p,mode,game){
  const {data,log}=game
  assert.deepEqual([data.terrain,data.combat],[t.terrain,old.combat])
  assert.equal(log.length,1)
  const [{round,mode:name,menu}]=log
  assert.deepEqual([round,name],[p.round,mode])
  const edits=data.events.filter(e=>e.stage==='roster')
  for(const e of data.events)assert.deepEqual(data.trace[e.offset],[t.seat,e.round,e.action])
  assert.deepEqual(data.trace.slice(0,p.offset),old.trace.slice(0,p.offset))
  if(mode==='gap'&&!menu.options.length){
    assert.deepEqual(data.trace,old.trace)
    assert.equal(edits.length,0)
  }else{
    assert.equal(edits.length,1)
    assert.equal(edits[0].offset,p.offset)
    assert.notDeepEqual(edits[0].action,p.action)
    if(mode==='gap'){
      assert.deepEqual(edits[0].action,menu.options[0].action)
      assert.notDeepEqual(edits[0].action,p.draft)
    }else{
      const actions=data.trace.slice(p.offset).filter(([k,r])=>k===t.seat&&r===p.round)
      assert.ok(!actions.some(([,,a])=>['hireHero','recruit'].includes(a.kind)))
    }
  }
  return terminal(data,t.seat)
}
if(!isMainThread&&workerData===tag){
  const M=runtime(),fetch=input(),intent=frozen().model.x
  installKnownForts(M)
  await batch(url,tag,null,({t,key,dir,verify,point})=>{
    const src=fetch(t),old=baseline(t,src).data,p=cut(t,old,point)
    const {i,index,players,terrain,seat}=t
    const trials={},wins=[],results={base:t.source}
    if(p)for(const mode of ['bank','gap']){
      const arm='roster-'+mode
      const file=join(dir,arm,i+'-'+seat+'.json.gz')
      const request=digest([key,t,p,arm,src.proof,src.env.config.policy])
      const replay=()=>matchAt(M,src,intent,p,mode)
      if(!existsSync(file)){
        assert.ok(!verify)
        const game=replay()
        check(t,old,p,mode,game)
        compress(file,{game,request,link:digest([request,game])})
      }
      const {game,link,request:q}=packed(file)
      assert.equal(request,q)
      assert.equal(link,digest([request,game]))
      const result=check(t,old,p,mode,game)
      if(verify&&(result.win||game.repairs.length))assert.deepEqual(replay(),game)
      const {menu}=game.log[0]
      if(mode==='gap')assert.deepEqual(menu,trials.bank.menu)
      const turn=continuation(game.data,t,{...p,proposal:{original:{action:p.action}}})
      trials[mode]={link,menu,turn,repairs:game.repairs.length}
      results[mode]=result
      if(result.win)wins.push(evidence(t,src.proof,arm,file,link,game.data,result))
    }
    return {i,index,seat,players,terrain,point:p,regular:!!point,trials,results,wins}
  })
}
function setup(from,to){
  assert.ok(Number.isSafeInteger(from)&&from>=33&&from<=to)
  const db=union(to)
  const seats=db.rows.filter(t=>t.index>=from&&t.index<=to&&!t.wins.length)
  const plan={revision,source:db.source,from,to,engine:environment(),intent:frozen().seal.key,seats:seats.map(id)}
  const key=digest(plan),dir=join(home,'roster',key)
  const tasks=seats.map(r=>({t:db.tasks.get(id(r)),point:db.economic.get(id(r)).point}))
  return {plan,key,dir,tasks}
}
export function rosterBook(from,to){
  const o=setup(from,to),summary=get(o.dir,'summary'),rows=get(o.dir,'rows')
  assert.deepEqual(get(o.dir,'plan'),o.plan)
  assert.equal(o.key,summary.key)
  assert.equal(digest(rows),summary.hash)
  assert.deepEqual(rows.map(id),o.plan.seats)
  return {...o,summary,rows}
}
export async function run(from,to,verify=false,threads=3){
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const {dir,key,plan,tasks}=setup(from,to)
  const release=verify?()=>{}:lock(dir)
  try{
    write(dir,'plan',plan,verify)
    console.log(JSON.stringify({key,count:tasks.length}))
    const rows=tasks.length?await batch(url,tag,tasks.map(x=>({...x,key,dir,verify})),null,threads):[]
    const trials=rows.flatMap(t=>Object.values(t.trials))
    const summary={key,hash:digest(rows),trials:trials.length,seats:rows.length,
      eligible:rows.filter(t=>t.point).length,regular:rows.filter(t=>t.regular).length,
      menus:rows.filter(t=>t.trials.gap?.menu.options.length).length,
      repairs:trials.reduce((s,t)=>s+t.repairs,0),
      bank:rows.filter(t=>t.results.bank?.win).map(id),gap:rows.filter(t=>t.results.gap?.win).map(id)}
    write(dir,'rows',rows,verify)
    write(dir,'summary',summary,verify)
    console.log(JSON.stringify(summary))
  }finally{release()}
}
if(isMainThread&&import.meta.main)await run(Number(process.argv[2]),Number(process.argv[3]),
  process.argv.includes('--verify'),Number(process.env.LEDGER_WORKERS||3))

// Native replay of every actual archer intervention, including vetoes.
// Other seats use their checked, paired control. No new holdout is opened.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {lock} from './train-mistvale-v13-auto.mjs'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {empty} from './mistvale-v13-auto-search.mjs'
import {version,packed,compress} from './mistvale-evolution-jobs.mjs'
import {open,play} from './mistvale-v138-ffa.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {adaptiveDriver} from './mistvale-evolution-adaptive-driver.mjs'
import {shared} from './mistvale-evolution-reactive-format.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {selectPolicy} from './mistvale-evolution-campaign-gate.mjs'
import {checked} from './mistvale-evolution-beacon-orders.mjs'
import {parent} from './mistvale-evolution-council-games.mjs'
import {match} from './mistvale-evolution-rendezvous-play.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {scan} from './mistvale-evolution-fork-source.mjs'
import {setup,receipt,revision as lab} from './mistvale-evolution-sentry-lab.mjs'
import {sequence} from './mistvale-evolution-sentry-cycle.mjs'
import {front} from './mistvale-evolution-relief-front.mjs'
import {home,block} from './mistvale-evolution-relief-match.mjs'

const revision=version([import.meta.url,'mistvale-v138-ffa.mjs','../games/mistvale/engine.js',
  ...['relief-match','relief-front','sentry-lab','sentry-policy','maneuver-policy','pressure-hold',
    'beacon-orders','fork-play','fork-source','contact-field'].map(k=>'mistvale-evolution-'+k+'.mjs')])
export const order=[15,14,13,11,10,16]
export const dir=join(home,'games',digest([revision,lab,order]))
function vsShared(M,{row,pool},policy,start,repairs){
  assert.equal(row.split,'search')
  assert.equal(row.rival,'shared')
  assert.deepEqual(pool.champion,empty())
  const {seat,config}=row,g=open(config)
  try{
    const combat=g.s.rng=g.s.rng>>>0
    const terrain=digest(M.mapOf(g.view()).tiles)
    assert.equal(terrain,row.terrain)
    const trace=[],events=[],view=g.view
    g.view=()=>{const v=view();v.config.seed=0;return v}
    const players=config.races.map((_,k)=>{
      const model={memory:{},weights:empty()}
      const base=(v,rule=()=>0)=>adaptiveDriver(M,M.v1313Turn,v,model,rule)
      if(k===seat)return start({fallback:base,notify:t=>events.push({offset:trace.length,...t})})
      const select=selectPolicy({gate:true},shared(policy))
      const fallback=v=>base(v,select)
      return checked(M,{fallback},fallback,e=>repairs.push({...e,seat:k,offset:trace.length}))
    })
    const result=play(g,players,undefined,(v,k,a)=>trace.push([k,v.round,a]))
    return {terrain,combat,trace,events,hash:traceHash(trace),result}
  }finally{g.dispose()}
}
function simulate(M,db,proof){
  const repairs=[],calls=[]
  const start=ctx=>{
    const team=parent(ctx,db.policy)
    return checked(M,team,front(M,team,db.intent,t=>calls.push(t)),e=>repairs.push({...e,seat:proof.row.seat}))
  }
  const data=proof.row.rival==='shared'?vsShared(M,proof,db.policy,start,repairs):match(M,proof,start)
  return {data,calls,repairs}
}
export function check(row,old,game){
  const {data,calls}=game,{seat}=row
  assert.equal(old.hash,row.joint.hash)
  const at=old.events.find(t=>t.stage==='cover').offset
  assert.equal(data.combat,old.combat)
  assert.equal(data.terrain,row.terrain)
  assert.equal(traceHash(data.trace),data.hash)
  assert.deepEqual(data.trace.slice(0,at),old.trace.slice(0,at))
  assert.equal(calls.length,1)
  const [{round,pick}]=calls
  assert.deepEqual(old.trace[at],[seat,round,row.decision.pick.guard])
  if(pick.mode==='joint')assert.deepEqual(data.trace,old.trace)
  else if(pick.mode==='solo')assert.equal(data.hash,row.solo.hash)
  else{
    assert.equal(pick.mode,'strike')
    assert.deepEqual(data.trace[at],[seat,round,pick.action])
    assert.equal(pick.action.id,pick.attack.id)
    const follow=data.events.find(t=>t.stage==='follow')
    if(follow){
      assert.equal(follow.offset,at+1)
      assert.deepEqual(data.trace[at+1],[seat,round,pick.attack])
    }
  }
  for(const t of data.events)assert.deepEqual(data.trace[t.offset],[seat,t.round,t.action])
  return {target:pick.mode,at,follow:data.events.some(t=>t.stage==='follow'),
    newGuard:!!pick.action&&pick.action.id!==row.decision.pick.guard.id,
    score:terminal(data,seat)}
}
export function stats(rows){
  const count=f=>rows.filter(f).length
  return {n:rows.length,active:count(t=>t.at!=null),follow:count(t=>t.follow),newGuard:count(t=>t.newGuard),
    modes:Object.fromEntries(Object.entries(Object.groupBy(rows,t=>t.target)).map(([k,t])=>[k,t.length])),
    base:count(t=>t.base.win),joint:count(t=>t.joint.win),archer:count(t=>t.archer.win),wins:count(t=>t.score.win),
    gained:count(t=>!t.archer.win&&t.score.win),lost:count(t=>t.archer.win&&!t.score.win),
    changed:count(t=>t.archer.hash!==t.score.hash),timeout:count(t=>t.score.timeout),
    extra:count(t=>!t.base.win&&!t.joint.win&&!t.solo.win&&t.score.win)}
}
export function sample(M,db,t,row,path,verify){
  const {i,seat,players,terrain,base,joint,solo}=row
  const archer=row.decision?.pick.role==='archer'?joint:base
  const result={i,seat,players,terrain,base,joint,archer,solo,score:archer,target:'unchanged'}
  if(row.decision?.pick.role!=='archer'||!row.cover)return result
  const {proof}=db.load(t),{value,hash}=receipt(db,t,'joint')
  assert.equal(hash,row.links.joint)
  const file=join(path,'games',i+'-'+seat+'.json.gz')
  const request=digest([revision,db.key,proof,hash])
  if(!existsSync(file)){
    assert.ok(!verify)
    const game=simulate(M,db,proof)
    check(row,value.data,game)
    compress(file,{request,game,link:digest([request,game])})
  }
  const {game,link,request:stamp}=packed(file)
  assert.equal(request,stamp)
  assert.equal(link,digest([request,game]))
  const verdict=check(row,value.data,game)
  scan({proof,base:{...game.data,win:verdict.score.win}},undefined,[])
  if(verdict.score.win!==archer.win||game.repairs.length){
    const name='native-'+i+'-'+seat
    if(!existsSync(join(path,name+'.json'))){
      assert.ok(!verify)
      assert.deepEqual(simulate(M,db,proof),game)
    }
    write(path,name,{request,link,verdict},verify)
  }
  return {...result,...verdict,repairs:game.repairs.length,link}
}
export function run({count=1,limit=108,verify=false}={}){
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  assert.ok(Number.isInteger(count)&&count>=1&&count<=order.length)
  assert.ok(Number.isInteger(limit)&&limit>0&&limit<=108&&limit%12===0)
  const release=verify?()=>{}:lock(dir),M=runtime(),undo=installKnownForts(M)
  try{
    write(dir,'plan',{revision,lab,order,decision:'first archer at initial pair only, never intervene on other roles'},verify)
    console.log(dir)
    for(const [j,index] of order.slice(0,count).entries()){
      const db=setup(index),b=block(sequence.indexOf(index)+1),path=join(dir,String(index)),rows=[]
      const plan={source:b.key,index,db:db.key,revision}
      write(path,'plan',plan,verify)
      for(const t of db.tasks.slice(0,j===count-1?limit:108)){
        const row=b.rows[t.j]
        assert.deepEqual([t.i,t.seat],[row.i,row.seat])
        const r=sample(M,db,t,row,path,verify)
        rows.push(r)
        if(r.at!=null)console.log(r.i+'/'+r.seat,r.target,r.archer.win,r.score.win)
        if(!(rows.length%12)){
          const summary={plan:digest(plan),hash:digest(rows),...stats(rows)}
          const location=join(path,String(rows.length))
          write(location,'rows',rows,verify)
          write(location,'summary',summary,verify)
          console.log(JSON.stringify({index,...stats(rows)}))
        }
      }
    }
  }finally{release();undo()}
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{count:{type:'string'},limit:{type:'string'},verify:{type:'boolean'}}})
  run({count:Number(v.count??1),limit:Number(v.limit??108),verify:v.verify})
}

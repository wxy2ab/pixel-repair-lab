// Test every seat. An unchanged parent can be reused only if the target
// order is absent or the proposed change did not fire. Run natively.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {parseArgs} from 'node:util'
import {lock} from './train-mistvale-v13-auto.mjs'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {packed,compress,version,root} from './mistvale-evolution-jobs.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {match} from './mistvale-evolution-rendezvous-play.mjs'
import {frozen} from './mistvale-evolution-maneuver-intent-fit.mjs'
import {input,parent} from './mistvale-evolution-council-games.mjs'
import {setup,original,dependencies} from './mistvale-evolution-compass-games.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {evidence} from './mistvale-evolution-sentry-atlas.mjs'
import {pivot,levy} from './mistvale-evolution-tempo-levy.mjs'
import {better} from './mistvale-evolution-beacon-search.mjs'

const revision=version([import.meta.url,'mistvale-v138-ffa.mjs','../games/mistvale/v138-actions.js',
  ...[...dependencies,'council-games','compass-games','tempo-levy','sentry-atlas','beacon-search']
    .map(k=>'mistvale-evolution-'+k+'.mjs')])
const source='4350a6b765e17f184b10585f57d7b885027c3599e13fbbb144ff45f85b3d6125'
const home=join(root,'training/mistvale/evolution'),atlas=join(home,'sentry','atlas',source)
export const indices=[12,8,9,10,11,13]
export const dir=join(home,'tempo','economy',digest([revision,source,indices]))
function play(M,{proof,env},intent){
  const decisions=[]
  const data=match(M,proof,ctx=>levy(M,parent(ctx,env.config.policy),intent,t=>decisions.push(t)))
  assert.ok(decisions.length<=1)
  return {data,decision:decisions[0]??null}
}
export function atFive(trace,seat){
  return trace.findIndex(([k,r,a])=>k===seat&&pivot(r,a))
}
export function compare(base,game,seat,offset){
  const {data,decision}=game
  assert.equal(data.combat,base.combat)
  assert.equal(data.terrain,base.terrain)
  if(!decision){
    assert.deepEqual(data.trace,base.trace)
    assert.deepEqual(data.result,base.result)
    return
  }
  assert.equal(offset,atFive(base.trace,seat))
  assert.ok(offset>=0)
  assert.deepEqual(data.trace.slice(0,offset),base.trace.slice(0,offset))
  assert.deepEqual(base.trace[offset],[seat,5,decision.original])
  assert.deepEqual(data.trace[offset],[seat,5,decision.action])
  assert.equal(decision.action.kind,'recruit')
}
export function tally(rows){
  const count=f=>rows.filter(f).length
  return {n:rows.length,hall:count(t=>t.offset>=0),changed:count(t=>t.decision),base:count(t=>t.base.win),
    wins:count(t=>t.result.win),gained:count(t=>!t.base.win&&t.result.win),lost:count(t=>t.base.win&&!t.result.win),
    extra:count(t=>t.newWin),refined:count(t=>t.refined),timeouts:count(t=>t.result.timeout),
    builtSameRound:count(t=>t.decision&&t.nextHall===5)}
}
function group(M,get,current,db,stage,players,archive,verify){
  const path=join(dir,String(current),String(players))
  const tasks=db.tasks.filter(({t})=>t.players===players)
  assert.equal(tasks.length,12*players)
  const sealed=verify||existsSync(join(path,'seal.json'))
  const plan={revision,current,players,source,stage:stage.seal.key,origin:db.key,
    tasks:tasks.map(o=>[o.t.i,o.t.seat,o.r.link])}
  const key=digest(plan)
  write(path,'plan',plan,sealed)
  const rows=[]
  for(const task of tasks){
    const {t,r}=task,{i,seat}=t,id=i+'/'+seat,old=archive.get(id),src=get(t)
    const {proof}=src,base=original(task,src),score=terminal(base,seat)
    assert.deepEqual([old.terrain,old.players,old.index],[proof.row.terrain,players,current])
    const offset=atFive(base.trace,seat)
    const record={id,players,offset,rule:r.rule,base:score,result:score,decision:null}
    if(offset>=0){
      const file=join(path,i+'-'+seat+'.json.gz')
      const request=digest([key,id,r.link,proof,src.env.config.policy])
      if(!existsSync(file)){
        assert.ok(!sealed)
        const game=play(M,src,stage.model.x)
        compare(base,game,seat,offset)
        compress(file,{request,game,link:digest([request,game])})
      }
      const {game,request:asked,link}=packed(file)
      assert.equal(request,asked)
      assert.equal(digest([request,game]),link)
      compare(base,game,seat,offset)
      const {data,decision}=game,result=terminal(data,seat)
      Object.assign(record,{decision,link,result})
      if(decision){
        const hall=data.trace.find(([k,,a])=>k===seat&&a.kind==='economy'&&a.op==='build'&&a.type==='hall')
        record.nextHall=hall?.[1]??null
        const mix=trace=>trace.filter(([k,n,a])=>k===seat&&n>=5&&n<=8&&
          ['recruit','hireHero','economy'].includes(a.kind)).map(([,n,a])=>[n,a.op??a.kind,a.type??a.hero])
        record.parentOrders=mix(base.trace);record.orders=mix(data.trace)
        if(result.win!==score.win||better(old.score,result)){
          const name='repeat-'+i+'-'+seat
          if(!existsSync(join(path,name+'.json'))){
            assert.ok(!sealed)
            assert.deepEqual(play(M,src,stage.model.x),game)
          }
          write(path,name,{request,link,result},sealed)
        }
        if(better(old.score,result)){
          record.newWin=!old.score.win
          record.refined=old.score.win
          const win=evidence(old,proof,'levy',file,link,data,result)
          Object.assign(old,win)
          record.evidence=win.witnessed
        }
      }
    }
    rows.push(record)
    if(!sealed&&(rows.length%8===0||record.newWin))console.log(JSON.stringify({id,current,players,...tally(rows)}))
  }
  const groups=Object.fromEntries([...Map.groupBy(rows.filter(t=>t.decision),t=>t.decision.x.posture)]
    .map(([k,v])=>[k,tally(v)]))
  const summary={key,hash:digest(rows),all:tally(rows),groups}
  for(const [name,x] of Object.entries({summary,rows,seal:{hash:digest(summary)}}))write(path,name,x,sealed)
  return summary
}
export function run({count=1,verify=false}={}){
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  assert.ok(Number.isSafeInteger(count)&&count>0&&count<=indices.length*3)
  const stage=frozen(),get=input(),M=runtime(),seen=new Map()
  const start=read(join(atlas,'summary.json')),rows=read(join(atlas,'rows.json'))
  assert.equal(digest(rows),start.hash)
  assert.equal(digest(read(join(atlas,'plan.json'))),source)
  const archive=new Map(rows.map(t=>[t.i+'/'+t.seat,t]))
  assert.equal(archive.size,648)
  const release=verify?()=>{}:lock(dir),undo=installKnownForts(M)
  try{
    const order=[2,3,4].flatMap(players=>indices.map(i=>[i,players]))
    write(dir,'plan',{revision,source,prior:digest(start),order},verify)
    console.log(dir)
    const history=[]
    for(const [current,players] of order.slice(0,count)){
      if(!seen.has(current))seen.set(current,setup(current))
      const report=group(M,get,current,seen.get(current),stage,players,archive,verify)
      history.push(report)
      const won=rows.filter(t=>t.score.win).length
      assert.equal(won,start.won+history.reduce((n,t)=>n+t.all.extra,0))
      const complete=[...Map.groupBy(rows,t=>t.terrain).values()].filter(a=>a.every(t=>t.score.win)).length
      const n=history.length,stamp=join(dir,'archive',String(n))
      write(stamp,'rows',rows,verify)
      write(stamp,'summary',{history,hash:digest(rows),won,complete},verify)
      console.log(JSON.stringify({n,current,players,won,complete,...report.all}))
    }
  }finally{undo();release()}
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{count:{type:'string'},verify:{type:'boolean'}}})
  run({...v,count:Number(v.count??1)})
}

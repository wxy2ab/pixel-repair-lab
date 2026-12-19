// Retrospective only. Compare the frozen first choice with the full
// candidate set. The oracle may use labels and must never drive a game.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {frames} from './mistvale-evolution-rendezvous-observe.mjs'
import {errors} from './mistvale-evolution-rendezvous-learn.mjs'
import {trained,readLane,dir as modelDir} from './mistvale-evolution-rendezvous-lane-fit.mjs'
import {laneDesign,lanePredict,orderOf} from './mistvale-evolution-rendezvous-lanes.mjs'
import {value} from './mistvale-evolution-rendezvous-zones.mjs'

const dir=join(modelDir,'diagnosis',version([import.meta.url]))
export function explain(plans,prediction,actual,seat,players){
  const error=p=>errors(p,actual,seat,players)
  const first=error(prediction.zones[0])
  const any=prediction.zones.some(p=>error(p).hit)
  const hits=plans.filter(p=>error(p).hit)
  const reason=first.hit?'hit':!hits.length?'missing':!first.correct?'opponent':'location'
  const fromLanes=hits.length>0&&hits.every(p=>p.kind==='lane')
  return {reason,any,oracle:hits.length>0,fromLanes,wrongSide:!first.correct,
    best:Math.min(...plans.filter(p=>error(p).correct).map(p=>error(p).max))}
}
function summarize(rows){
  const count=f=>rows.filter(f).length
  const reasons=Object.fromEntries(['hit','missing','opponent','location'].map(k=>[k,count(t=>t.reason===k)]))
  assert.equal(Object.values(reasons).reduce((a,b)=>a+b,0),rows.length)
  return {count:rows.length,reasons,any:count(t=>t.any),oracle:count(t=>t.oracle),
    extra:count(t=>t.fromLanes),wrongSide:count(t=>t.wrongSide),
    tieChange:count(t=>t.tieChange),moreThanSix:count(t=>t.best>6)}
}
const same=(a,b)=>a.side===b.side&&a.own.x===b.own.x&&a.own.y===b.own.y&&a.foe.x===b.foe.x&&a.foe.y===b.foe.y
function audit(group,model){
  const data=frames(group),db=readLane(group)
  assert.equal(digest(data.seal),db.summary.source)
  const lookup=new Map(db.rows.filter(t=>t.actual).map(t=>[t.id+'@'+t.offset,t]))
  const rows=[]
  for(const r of data.rows){
    const history=[]
    for(const {offset,observation:s} of r.frames){
      history.push(s)
      if(history.length>3)history.shift()
      const row=lookup.get(r.id+'@'+offset)
      if(!row)continue
      const {prediction,actual,players,seat}=row
      const design=laneDesign(history,orderOf(seat,players))
      assert.deepEqual(lanePredict(model,design),prediction)
      const stable=design.plans.map(p=>{
        const [score,utility]=value(model.locations,p.x)
        return {p,rank:score+.35*utility}
      }).sort((a,b)=>b.rank-a.rank)[0].p
      const item=explain(design.plans,prediction,actual,seat,players)
      assert.ok(Number.isFinite(item.best))
      const seen=s.units.some(t=>t.side>0&&(t.side+seat)%players===actual.other)
      rows.push({id:r.id,step:actual.step,seen,fog:row.fog,players,
        tieChange:!same(stable,prediction.zones[0]),...item})
    }
  }
  assert.equal(rows.length,lookup.size)
  return {source:digest(db.summary),rows}
}
function describe(rows){
  const early=rows.filter(t=>t.step>=3)
  const by=(list,key)=>Object.fromEntries(Object.entries(Object.groupBy(list,t=>t[key])).map(([k,v])=>[k,summarize(v)]))
  return {early:summarize(early),byStep:by(rows,'step'),byPlayers:by(early,'players'),byFog:by(early,'fog'),visible:by(early,'seen')}
}
export function run(verify=false){
  const {model,seal}=trained(),sources=[],rows=[]
  for(let i=5;i<=10;i++){
    const group='dev-'+i,data=audit(group,model)
    sources.push([group,data.source])
    rows.push(data.rows)
  }
  const summary={sources,model:seal.model,all:describe(rows.flat()),
    replication:describe(rows.slice(0,3).flat()),exploration:describe(rows.slice(3).flat())}
  write(dir,'summary',summary,verify)
  console.log(dir)
  console.log(JSON.stringify({replication:summary.replication,all:summary.all.early}))
  return summary
}
if(import.meta.main)run(process.argv.includes('--verify'))

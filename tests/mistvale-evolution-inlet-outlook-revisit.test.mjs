import test from 'node:test'
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {get,digest} from '../scripts/mistvale-evolution-inlet-purse-data.mjs'
import {menu,stay} from '../scripts/mistvale-evolution-inlet-ground-patience-local.mjs'
import {pool,winners,root as revisit} from '../scripts/mistvale-evolution-inlet-outlook-revisit.mjs'
import {fit,select,reference,compare} from '../scripts/mistvale-evolution-inlet-outlook-complement.mjs'
import {root as flow,bootstrap} from '../scripts/mistvale-evolution-inlet-outlook-flow.mjs'
import {readSnapshot,replay} from '../scripts/mistvale-evolution-inlet-outlook-index.mjs'

const eq=assert.deepEqual
test('revisit keeps one seed per winning trace, then skips the actual edit tried on its parent',()=>{
  const y={hash:'z',win:true},base={y,link:'base'}
  const jobs=winners({i:3,seat:0,base:y,results:{escort:base,sortie:{y:{...y,hash:'s'},link:'s'}}},'b')
  eq(jobs.map(t=>t.arm),['base','sortie'])
  const a={kind:'attack',id:4,target:6},q={offset:8,choices:[{action:a},{action:{kind:'end'}}]}
  const tries=[{point:q,action:a,before:y}]
  eq(pool([q],tries,y)[0].choices,[q.choices[1]])
  eq(pool([q],tries,{hash:'new'}),[q])
  eq(pool([{...q,offset:9}],tries,y)[0].choices,q.choices)
})
test('the saved best is still a win, and the next branch used the accepted parent',()=>{
  const d=join(revisit,'block-2')
  const rows=get(d,'plan').jobs.map((_,j)=>get(join(d,'route-'+(j+1)),'done').row)
  const r=rows.find(t=>t.attempts.filter(q=>q.accepted).length>1)
  const hits=r.attempts.filter(q=>q.accepted)
  eq([hits[1].from,hits[1].before],[hits[0].link,hits[0].after])
  eq(r.best,hits.at(-1).after)
  assert.ok(r.best.win&&r.best.losses<=r.job.y.losses&&r.best.rounds<=r.job.y.rounds)
})
test('whole first panel index is reproducible, with strict same-seat trace uniqueness',()=>{
  const snap=readSnapshot('fc93d2086954085cb6bd752f9a890429966c281760b3484b59b54f81ea4344d8')
  const {summary,records,samples}=snap
  eq([records.length,new Set(samples.map(t=>t.id)).size],[96,244])
  eq([summary.forward.search,summary.forward.fixed,summary.forward.oracle],[11,8,17])
  eq(summary.comparison.missed.length,6)
  const t=records.find(r=>r.i===432630&&r.seat===0),a=t.attempts.find(q=>q.accepted)
  eq(replay(t,a).hash,a.hash)
  assert.throws(()=>replay(t,{...a,ref:{...a.ref,actor:1}}))
})
test('second attempt learns residual coverage, costs are counted only until the first hit',()=>{
  const {examples}=bootstrap(),old=get(join(flow,'block-1'),'heads')
  const {trip,base}=examples.find(e=>e.trip&&!e.base.win)
  function sample(i,arm){
    const results={}
    for(const k of ['sortie','escort','together','sprint']){
      const win=k===arm||arm==='sprint'&&k==='together'
      results[k]={y:{...base,win,hash:k,actions:100}}
    }
    return {i,trip,base,results}
  }
  const rows=[sample(1,'sprint'),sample(2,'sprint'),sample(3,'sortie')]
  const h={...old,support:fit(rows)}
  const decision=select(h,trip,base)
  eq(decision.order,['together','sortie'])
  const r=compare(rows.map(t=>({...t,decision})))
  eq([r.search,r.first,r.second,r.cost],[3,2,1,400])
  eq(select({...h,reset:true},trip,base).order,reference)
  eq(select(h,null,base),{live:'base',order:[],ridge:[]})
  eq(digest(rows),digest([sample(1,'sprint'),sample(2,'sprint'),sample(3,'sortie')]))
})
test('limited skirmish does not commit everyone, range and deadline are applied per turn',()=>{
  const q=menu(false)[0],x={round:8,threats:1,nearest:2}
  assert.ok(stay(x,q))
  for(const t of [{round:q.until},{nearest:q.alarm+1},{threats:3}])assert.ok(!stay({...x,...t},q))
  eq([menu(false)[0].buffer,menu(true)[0].buffer],[8,25])
})

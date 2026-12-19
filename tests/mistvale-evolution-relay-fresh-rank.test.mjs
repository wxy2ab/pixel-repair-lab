import assert from 'node:assert/strict'
import test from 'node:test'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {read,digest} from '../scripts/mistvale-v13-auto-jobs.mjs'
import {root} from '../scripts/mistvale-evolution-relay-fresh-index.mjs'
import {isolation,tune} from '../scripts/mistvale-evolution-relay-fresh-rank-run.mjs'
import {features,budget,interval,firstVisits,fit,probability} from '../scripts/mistvale-evolution-relay-fresh-rank.mjs'

test('Features use the parent decision stream and precommitted proposal only',()=>{
  const ballots={base:0,shared:0,bastion:1,spearhead:1,flank:2,pursuit:0,attrition:2}
  const events=['draft','strike'].map(role=>({mode:'line',role,choice:0,ballots}))
  const proposal={program:{base:'shared',strike:'bastion'},source:'refine',
    first:1,flips:1,value:.6,exposure:.5,separation:.5}
  const config={sides:2,size:3,fog:'all',richness:3,mode:'war',victory:'leaders'}
  const bad=()=>assert.fail('Attempted to read hidden or post-trial information')
  for(const o of [proposal,config,...events])for(const k of ['win','actions','result','losses','seed','hash','trial'])
    Object.defineProperty(o,k,{get:bad})
  const x=features(events,proposal,config)
  assert.equal(x.first,.5)
  assert.equal(x.role_strike,1)
  assert.equal(x.single,1)
  assert.throws(()=>features(events,{...proposal,flips:2},config))
  assert.throws(()=>features(events,{...proposal,program:{base:'shared'}},config))
})

test('Temporal ordering, terrain, seed and map identity cannot cross the split',()=>{
  const pages=[9,10].map(stage=>({stage,step:9,records:[{id:stage+'-1',terrain:'T'+stage,seed:stage}]}))
  isolation(pages)
  for(const k of ['id','terrain','seed']){
    const bad=structuredClone(pages)
    bad[1].records[0][k]=bad[0].records[0][k]
    assert.throws(()=>isolation(bad))
  }
  assert.throws(()=>tune([{stage:11}],[{stage:11}]))
  assert.throws(()=>tune([{stage:12}],[{stage:11}]))
})

test('Budgets compare contemporaneous offers and keep first visits separate',()=>{
  const rows=[3,6].flatMap(step=>[0,1,2,3].map(i=>({stage:9,step,i,id:'9-'+i,y:i===step/3})))
  const {total,stages}=budget(rows,{ascending:r=>-r.i,descending:r=>r.i})
  assert.deepEqual(total,{n:8,k:4,wins:2,random:1,ascending:1,descending:1})
  assert.deepEqual(interval(stages,'ascending','descending'),[0,0])
  assert.deepEqual(firstVisits(rows),rows.slice(0,4))
})

test('Exported standardized logistic weights work on raw feature values',()=>{
  const data=[1,2,3,4,5,6].map(v=>({x:{v,bias:1},y:v>3}))
  const m=fit(data,2)
  assert.ok(probability(m,data[0].x)<.5&&probability(m,data.at(-1).x)>.5)
  assert.equal(probability(m,data[2].x),probability(JSON.parse(JSON.stringify(m)),data[2].x))
})

const dir=join(root,'rank','84c3feacacb61298b1e1515de65e6bc09065ad5ffdf2b2eee61040d3e8df2c9c')
test('The archived model can be recovered without later labels and stays experimental',
  {skip:!existsSync(join(dir,'report.json'))},()=>{
    const rows=read(join(dir,'observations.json')),report=read(join(dir,'report.json'))
    assert.equal(digest(rows),report.all)
    const fitRows=rows.filter(t=>t.stage<=32),cal=rows.filter(t=>t.stage>32&&t.stage<=40)
    const chosen=tune(fitRows,cal)
    assert.equal(digest(chosen.model),report.model)
    assert.deepEqual(chosen.model,read(join(dir,'research-only.json')))
    assert.equal(chosen.baseline,report.selection.baseline)
    assert.equal(report.use,false)
    assert.equal(existsSync(join(dir,'model.json')),false)
    assert.equal(firstVisits(rows).length,861)
    assert.equal(rows.filter(t=>t.y).length,397)
  })

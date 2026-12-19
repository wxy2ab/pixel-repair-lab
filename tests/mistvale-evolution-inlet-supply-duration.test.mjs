import test from 'node:test'
import assert from 'node:assert/strict'
import {existsSync,readdirSync} from 'node:fs'
import {join} from 'node:path'
import {decision,schedule} from '../scripts/mistvale-evolution-inlet-supply-turn.mjs'
import {fit,choosePlayer,chooseSearch,summary} from '../scripts/mistvale-evolution-inlet-supply-timing.mjs'
import {root as paths,replay} from '../scripts/mistvale-evolution-inlet-supply-paths.mjs'
import {allocate,batchPlan,root} from '../scripts/mistvale-evolution-inlet-supply-duration.mjs'
import {missing,waves,source,root as unwon} from '../scripts/mistvale-evolution-inlet-unwon.mjs'
import {digest,get} from '../scripts/mistvale-evolution-inlet-purse-data.mjs'
import {native} from '../scripts/mistvale-evolution-toll-eval-control.mjs'
import {installKnownForts} from '../scripts/mistvale-evolution-known-forts.mjs'
import {protectedView} from '../scripts/mistvale-evolution-inlet-sight.mjs'

const x={direct:0,engaged:0,urgent:0,kits:0,guards:1,meds:1,shots:3,front:6,
  exposed:2,unsupported:1,available:1,arrival:1,balance:9,income:16,
  guard:1,ranged:0,healer:0,forward:5,cash:22}
test('screen gaps, medical reserve, economic and travel constraints give different decisions',()=>{
  assert.equal(decision('cover',x,false),null)
  assert.equal(decision('cover',{...x,guard:0,ranged:1},false),'covered')
  assert.equal(decision('reserve',{...x,guard:0,ranged:1,income:21},false),null)
  assert.equal(decision('reserve',{...x,balance:0},false),'reserve')
  for(const mode of ['reserve','cover']){
    assert.equal(decision(mode,{...x,urgent:1},false),'heal')
    assert.equal(decision(mode,{...x,direct:1},false),'commander')
    assert.equal(decision(mode,{...x,engaged:1,arrival:2},false),'distant')
    const no={...x,available:0}
    assert.deepEqual(schedule([{round:6,x:no},{round:7,x},{round:8,x:no},{round:9,x:no}],mode),
      {round:9,stop:'unavailable'})
  }
})
test('only equal cuts are shared, including boundaries of the existing trials',()=>{
  const path=[{round:6,x},{round:7,x:{...x,direct:1}}]
  const a=allocate(path,['reserve','single','cover'])
  assert.equal(a.cover.source,'reserve')
  assert.equal(a.reserve.source,'reserve')
  assert.equal(allocate(path.slice(0,1),[]).reserve.source,'long')
  assert.equal(allocate([{round:6,x:{...x,direct:1}}],[]).cover.source,'single')
})
test('player and offline optimizer use distinct inputs and one map weight',()=>{
  const y={win:false,timeout:false},good={win:true,timeout:false,rounds:21,losses:10}
  const row={i:1,x,players:2,arm:'guild',results:{long:y,single:y,cover:good,reserve:y}}
  const model=fit([row])
  assert.deepEqual(model.player,fit([row,row]).player)
  assert.equal(choosePlayer(model,row),'cover')
  assert.equal(choosePlayer(model,{...row,results:null,i:9876,seat:-1}),'cover')
  assert.equal(chooseSearch(model,row,false)[0],'cover')
  assert.equal(chooseSearch(model,row,true)[0],'single')
  assert.deepEqual(chooseSearch(model,{...row,x:{...x,direct:1}},false),['single'])
})
test('all seats must lack a controlled win to activate the rescue queue',()=>{
  const a={results:{base:{win:false},line:{win:false}}}
  assert.equal(missing([a,a]),true)
  assert.equal(missing([a,{results:{base:{win:false},line:{win:true}}}]),false)
  assert.equal(missing([]),false)
  assert.ok(waves('eliminate/limited/2').every(ts=>ts.length>=2))
  assert.ok(waves('leaders/open/4').flat().every(k=>!k.includes('guild')))
})
test('entire archived intervention list, prefix signals, timing differences and physical budget',
  {skip:!existsSync(join(paths,'summary.json'))},()=>{
  const {spec,b}=batchPlan()
  const list=b.pages.map((h,i)=>{
    const row=get(paths,'path-'+(i+1))
    assert.equal(digest(row),h)
    return row
  })
  const cuts=list.map(t=>allocate(t.path,[]))
  assert.equal(spec.groups.length,99)
  assert.equal(list.flatMap(t=>t.path).length,1175)
  assert.equal(list.filter(t=>t.path[0].prior).length,167)
  assert.equal(cuts.filter(t=>t.cover.round!==t.reserve.round).length,79)
  assert.equal(cuts.flatMap(t=>Object.entries(t).filter(([k,v])=>v.source===k)).length,109)
  const M=native(),undo=installKnownForts(M),mask=protectedView(M)
  try{
    for(const k of ['guild','line']){
      const record=list.find(t=>t.job.arm===k)
      assert.deepEqual(replay(M,mask,record.job),record)
    }
  }finally{mask.close();undo()}
})
test('same map and all its seats were held out before fitting and committing each ticket',
  {skip:!existsSync(join(root,'map-2.json'))},()=>{
  const rows=[]
  let chain=digest(get(root,'plan'))
  const n=readdirSync(root).filter(t=>/^map-\d+\.json$/.test(t)).length
  for(let j=1;j<=n;j++){
    const t=get(root,'ticket-'+j),p=get(root,'map-'+j)
    assert.deepEqual([t.model,t.chain,p.key,p.chain],[fit(rows),chain,digest(t),chain])
    for(const [k,r] of p.group.entries()){
      assert.ok(!rows.some(old=>old.i===r.i))
      assert.deepEqual(t.picks[k].player,choosePlayer(t.model,r))
      assert.deepEqual(t.picks[k].order,chooseSearch(t.model,r,r.results.long.win))
      for(const [mode,q] of Object.entries(r.choices))assert.deepEqual(r.results[mode],r.results[q.source])
    }
    rows.push(...p.group)
    chain=digest(p)
  }
  assert.equal(summary(rows).maps,n)
})
test('rescue scanner follows a contiguous sealed search history',
  {skip:!existsSync(join(unwon,'map-75.json'))},()=>{
  let previous=get(unwon,'plan').input,chain=digest(get(unwon,'plan'))
  for(let n=1;n<=76;n++){
    const s=source(n,previous)
    assert.equal(missing(s.rows),n===76)
    if(n===76){assert.equal(s.map.i,7611);break}
    const p=get(unwon,'map-'+n)
    previous=digest(s.proof)
    assert.deepEqual([p.previous,p.chain,p.selected],[previous,chain,false])
    chain=digest(p)
  }
})

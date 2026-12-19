import assert from 'node:assert/strict'
import test from 'node:test'
import {join} from 'node:path'
import {existsSync,mkdtempSync,writeFileSync,unlinkSync,rmdirSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {execute,value} from '../scripts/mistvale-evolution-inlet-harbor-pair-deadline.mjs'
import {choose} from '../scripts/mistvale-evolution-inlet-harbor-pair-deadline-run.mjs'
import {labels,root} from '../scripts/mistvale-evolution-inlet-harbor-pair-polish.mjs'
import {panel} from '../scripts/mistvale-evolution-inlet-harbor-pair-status.mjs'
import {situation} from '../scripts/mistvale-evolution-inlet-shoal-policy.mjs'
import {get,digest,home} from '../scripts/mistvale-evolution-inlet-purse-data.mjs'
import {terminal} from '../scripts/mistvale-evolution-fork-play.mjs'
import {verified} from '../scripts/mistvale-evolution-cairn-arena.mjs'
const eq=assert.deepEqual
test('continuation keeps the first improvement and charges all attempts including the cutoff',()=>{
  const c={n:2,goal:'leaders',race:1,rich:2,slots:0,city:0,size:3,fog:'all',first:1}
  const b={win:true,timeout:false,actions:60,losses:4,rounds:10}
  const arm=['x','y','z'],nx=situation(c,b).length,flat=Array(nx).fill(0)
  const entry={arms:arm,first:[[],Array(6).fill(flat)]}
  const control={old:{groups:{duel:entry}},rule:{width:3,cut:0}}
  const model={start:{duel:[null,{nx,bias:Array(36).fill(.5),trees:[]}]}}
  const by={base:b,x:{...b,actions:50,rounds:9},y:{...b,actions:48,rounds:9,losses:3}}
  const run=(k,left,stop)=>{
    if(k==='z'){
      eq(left,22)
      eq(stop({round:10,spent:16}),true)
      return {paid:16}
    }
    return {paid:by[k].actions,y:by[k]}
  }
  const result=execute(control,model,c,b,[],{keep:true},run)
  eq(result.spent,114)
  eq(result.best,['x','y'])
  eq(result.log.at(-1),{k:'z',reason:'late',paid:16})
  const t={results:{...by,get z(){throw Error('Unpaid result')}}}
  eq(labels(t,result).champion,'y')
  const bad=structuredClone(result)
  bad.log[1].paid--
  assert.throws(()=>labels(t,bad))
  assert.throws(()=>execute(control,model,c,b,[],{keep:true},(k,left,stop)=>{
    if(k!=='z')return run(k,left,stop)
    stop({round:10,spent:16})
    return {paid:16,y:{actions:16}}
  }))
  assert.equal(value(Array(12).fill(1),0),0)
  eq(choose([]),['extend','extend'])
})
test('an interrupted panel does not read scores, including partially written files',()=>{
  const d=mkdtempSync(join(tmpdir(),'harbor-status-'))
  const files={'plan.json':'{"split":"dev"}','done-0.json':'{','rows.json':'{','choice-0.json':'{'}
  try{
    for(const [k,v] of Object.entries(files))writeFileSync(join(d,k),v)
    eq(panel(d,2),{state:'interrupted',maps:1,total:2})
  }finally{
    for(const k of Object.keys(files))if(existsSync(join(d,k)))unlinkSync(join(d,k))
    rmdirSync(d)
  }
})
test('8587 seat 0 has two strict improvements with actual opening orders from the sealed trajectories',
  {skip:!existsSync(join(root,'page-1.json'))},()=>{
    const p=get(root,'page-1'),rows=get(join(root,'1'),'labels')
    eq(digest(rows),p.hash)
    const t=rows.find(t=>t.i===8587&&!t.seat),r=t.paths.auto
    eq(r.steps.map(q=>q.to),['guild','caravan'])
    const d=join(home,'variety','07bb9bea9c3973cd3d12dfb277e82bef8cc7b6458ba53d017a187b72ca11c1dc','8587')
    const plan=get(d,'plan')
    eq([plan.split,plan.map.terrain],['search',t.terrain])
    const counts=[]
    let combat
    for(const [k,y] of [['base',t.base],...r.steps.map(t=>[t.to,t.result])]){
      const {one}=verified(d,digest(plan),plan.map,k==='base'?null:0,k)
      combat??=one.data.combat
      eq([one.data.combat,terminal(one.data,0)],[combat,y])
      const a=one.data.trace.filter(([s,r])=>!s&&r<=7).map(t=>t[2])
      counts.push([a.find(x=>x.op==='build').type,a.filter(x=>x.kind==='recruit').length,
        a.filter(x=>x.kind==='hireHero').length,y.rounds,y.losses])
    }
    eq(counts,[['academy',4,4,36,67],['academy',4,4,34,60],['market',6,2,26,34]])
})

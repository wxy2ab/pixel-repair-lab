import test from 'node:test'
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {get,digest} from '../scripts/mistvale-evolution-inlet-purse-data.mjs'
import {verified} from '../scripts/mistvale-evolution-cairn-arena.mjs'
import {raid,release,variants} from '../scripts/mistvale-evolution-inlet-ferry-raid.mjs'
import {waypoint} from '../scripts/mistvale-evolution-inlet-ferry-raid-flank.mjs'
import * as first from '../scripts/mistvale-evolution-inlet-ferry-raid-trial.mjs'
import * as second from '../scripts/mistvale-evolution-inlet-ferry-raid-flank-trial.mjs'
import * as third from '../scripts/mistvale-evolution-inlet-ferry-raid-horse-trial.mjs'
import {replace} from '../scripts/mistvale-evolution-inlet-ferry-raid-horse.mjs'

const eq=assert.deepEqual
const M={distance:(a,b)=>Math.abs(a.x-b.x)+Math.abs(a.y-b.y),
  stats:u=>({mp:6,reach:u.bow?3:1}),v4Visible:s=>s,mapOf:()=>({w:35,h:27})}
test('tailwind reach requires stock, unspent units and several ranged attackers',()=>{
  const team=[true,true,false].map(bow=>({x:0,y:0,bow,mp:6})),target={x:12,y:0}
  const s={bag:{tailwind:1}}
  eq(release(M,s,team,target,3),{activate:true,near:3,ranged:2})
  eq(release(M,{bag:{}},team,target,3).activate,false)
  team[0].acted=true
  eq(release(M,s,team,target,2).activate,false)
})
test('an unobserved enemy commander cannot initiate an attack',()=>{
  const live={config:{victory:'leaders'},round:7,fog:true,units:[
    {side:0,type:'leader',hp:25},{side:1,type:'leader',hp:25}]}
  const safe={...M,explored:(s,u)=>!u.side}
  let calls=0
  const base=()=>({next(){calls++;return {kind:'end'}}})
  const command=raid(variants[0])(safe,{notify:assert.fail},base,assert.fail)
  eq(command(live).next(live),{kind:'end'})
  eq(calls,1)
})
test('waypoint changes sides with the approach, and disappears near contact',()=>{
  const chief={type:'leader',x:3,y:14},s={units:[chief]},target={x:31,y:14}
  const left=waypoint(M,s,chief,target,.2),right=waypoint(M,s,chief,target,-.2)
  assert.ok(left.y>14&&right.y<14)
  eq(waypoint(M,s,{x:28,y:14},target,.2),null)
  eq(waypoint(M,s,chief,target,0),null)
})
test('fast recruitment needs an available type and actual money',()=>{
  const m={recruitTypes:()=>['rider'],stats:()=>({mp:8,cost:18}),twilightUnit:(v,u)=>u}
  const v={units:[],gold:[17]},a={kind:'recruit',type:'archer',x:1,y:3,z:0}
  eq(replace(m,v,a,1),a)
  v.gold[0]=18
  eq(replace(m,v,a,1),{...a,type:'rider'})
  v.units.push({side:0})
  eq(replace(m,v,a,1),a)
})
for(const [label,series] of [['early movement',first],['lateral movement',second],['additional mobility',third]]){
  test(label+' SEARCH seals, all wins and losses, no double credit for identical games',()=>{
    const {work,key,plan}=series.panel(),summary=get(series.root,'summary')
    eq([plan.split,key,work.length],['search',digest(get(series.root,'plan')),summary.n])
    const rows=work.map(({job,options},j)=>{
      const row=get(series.root,'case-'+(j+1))
      const detail=series.inspect(row,job,options,key)
      for(const [k,v] of Object.entries(detail))eq(row[k],v)
      if(row.arm==='wait'&&row.i===7296){
        const {one}=verified(join(series.root,String(row.i)),key,job.map,row.seat,row.arm)
        eq([row.y.win,row.y.rounds,row.y.losses,row.winds,row.hits],[true,7,0,[7,7],[7,7,7]])
        const actions=one.orders[row.seat].filter(t=>t.action.kind==='attack').map(t=>t.action)
        eq(new Set(actions.map(a=>a.target)).size,1)
        eq(new Set(actions.map(a=>a.id)).size,3)
      }
      if(series===third&&row.arm==='late8'){
        const {one}=verified(join(series.root,String(row.i)),key,job.map,row.seat,row.arm)
        eq([row.y.win,row.y.rounds,row.y.losses,row.winds,row.hits],[true,8,3,[8,8,8],[8,8,8]])
        const early=get(first.root,'case-2')
        const prior=verified(join(first.root,String(row.i)),early.key,job.map,row.seat,early.arm).one
        const i=prior.data.trace.findIndex(([seat,r,a])=>seat===row.seat&&a.item==='tailwind')
        assert.ok(i>0)
        eq(one.data.trace.slice(0,i),prior.data.trace.slice(0,i))
        eq([one.data.trace[i][1],one.data.trace[i][2].kind],[7,'end'])
        eq([early.y.win,early.hits],[false,[7]])
      }
      return row
    })
    const wins=rows.filter(t=>t.y.win).map(t=>[t.i,t.arm,t.y.hash])
    eq([summary.hash,summary.key,summary.wins],[digest(rows),key,wins])
    if(series===first)eq(new Set(wins.map(t=>t[2])).size,5)
  })
}

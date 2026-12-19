import {test} from 'node:test'
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {constants,setPriority} from 'node:os'
import {inputs,root} from '../scripts/mistvale-evolution-inlet-tide-strike-early.mjs'
import {early} from '../scripts/mistvale-evolution-inlet-tide-strike-early-policy.mjs'
import {root as prior} from '../scripts/mistvale-evolution-inlet-hex-rescue-reserve.mjs'
import {get,digest} from '../scripts/mistvale-evolution-inlet-purse-data.mjs'
import {verified} from '../scripts/mistvale-evolution-cairn-arena.mjs'
import {difference} from '../scripts/mistvale-evolution-inlet-pending-wave.mjs'
import {terminal} from '../scripts/mistvale-evolution-fork-play.mjs'
setPriority(0,constants.priority.PRIORITY_BELOW_NORMAL)
const eq=assert.deepEqual

test('Sealed SEARCH retries and retention controls link to real changes',()=>{
  const {queue,plan}=inputs(),seal=get(root,'summary')
  eq(digest(seal),'ba5c3464473c30855cf01358efbccd3438575834c66722cc64a4c8cd27cefa19')
  eq([plan,seal.key],[get(root,'plan'),digest(plan)])
  let chain=seal.key
  const waiting=[],wins=[],changes=[],ordersOnly=[]
  for(const job of queue){
    const {map,i,seat,keep,choices}=job,d=join(root,i+'-'+seat)
    const p=get(d,'plan'),row=get(d,'done'),t=choices.find(t=>t.pass===p.pass)
    eq([p.chain,digest(p),row.source,p.source,row.keep],[chain,row.key,t.link,t.link,keep])
    const {one,receipt,link}=verified(d,row.key,map,seat,p.arm)
    const src=verified(join(prior,'pass-'+p.pass,i+'-'+seat),t.key,map,seat,t.arm)
    eq([src.link,row.link,receipt.hash,receipt.repairs,receipt.n,one.data.combat],
      [t.link,link,row.y.hash,0,row.y.actions,src.one.data.combat])
    eq([row.before,row.y,row.diff],[terminal(src.one.data,seat),terminal(one.data,seat),
      difference(one.data.trace,src.one.data.trace)])
    eq([row.y.win,row.changed,row.edits[0].offset],[keep,true,p.probes.at(-1).first.offset])
    eq(row.edits,one.orders[seat].filter(t=>t.stage==='command/early'))
    const nonOrders=x=>x.data.trace.filter(([k,,a])=>k!==seat||a.kind!=='order')
    if(digest(nonOrders(src.one))===digest(nonOrders(one))){
      eq(nonOrders(src.one),nonOrders(one))
      ordersOnly.push(i)
    }
    for(const e of row.edits){
      eq(one.data.trace[e.offset],[seat,e.round,e.action])
      eq(e.action.order,'charge')
      assert.ok(new Set(e.ids).size>=2)
      if(e.target==='spawn')eq(e.hp,null)
    }
    if(keep)wins.push(i)
    else waiting.push([i,seat])
    changes.push(row.edits[0].target)
    chain=digest(row)
  }
  eq([chain,waiting,wins],[seal.chain,seal.remaining,[433008,432909,432987]])
  eq(changes.slice(0,5),['contact','contact','contact','contact','spawn'])
  eq(ordersOnly,[432936,433032,432993,432969,433008])
  eq(seal.retry,{n:5,activated:5,changed:5,wins:0})
  eq(seal.retention,{n:3,activated:3,changed:3,wins:3})
})
test('Unseen enemy health and coordinates never enter the spawn estimate',()=>{
  const s={side:0,phase:'playing',fog:true,bag:{tailwind:1},commands:[{used:false,points:3}],
    units:[1,2].map(id=>({id,side:0,type:'archer',hp:25,mp:5,x:id,y:0}))}
  const hidden={id:7,side:1,hp:1,type:'leader',x:4,y:0}
  s.units.push(hidden)
  const M={v4Visible:v=>v,commandTypes:{charge:{cost:3}},stats:()=>({mp:5,reach:3,attacks:[{strikes:4,damage:5}]}),
    explored:(v,u)=>!u.side,recipients:v=>v.units.slice(0,2),distance:(a,b)=>Math.abs(a.x-b.x),
    mapOf:()=>({spawns:[{x:11,y:0,side:1,type:'leader'}]})}
  const first=early(M,s)
  eq([first.target,first.hp,first.point],['spawn',null,[11,0]])
  hidden.hp=100;hidden.x=90
  eq(early(M,s),first)
  s.commands[0].used=true
  eq(early(M,s),undefined)
  s.commands[0]={used:false,points:2}
  eq(early(M,s),undefined)
  s.commands[0].points=3
  s.units[0].acted=true
  eq(early(M,s),undefined)
  s.units[0].acted=false
  s.bag.tailwind=0
  eq(early(M,s),undefined)
})

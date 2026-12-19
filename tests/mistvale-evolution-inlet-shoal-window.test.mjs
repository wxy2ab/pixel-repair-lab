import {test} from 'node:test'
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {setPriority,constants} from 'node:os'
import {read,views,arms,difference,root} from '../scripts/mistvale-evolution-inlet-shoal-window.mjs'
import {read as opening} from '../scripts/mistvale-evolution-inlet-shoal-board.mjs'
import {grid,get,digest} from '../scripts/mistvale-evolution-inlet-purse-data.mjs'
import {artifact} from '../scripts/mistvale-evolution-inlet-grid-snap.mjs'
import {native} from '../scripts/mistvale-evolution-toll-eval-control.mjs'
import {protectedView} from '../scripts/mistvale-evolution-inlet-sight.mjs'
import {installKnownForts} from '../scripts/mistvale-evolution-known-forts.mjs'
import {rank} from '../scripts/mistvale-evolution-inlet-sweep-policy.mjs'

setPriority(0,constants.priority.PRIORITY_BELOW_NORMAL)
const eq=assert.deepEqual

test('Complete fixed-order SEARCH windows and no seat removal on missed triggers',()=>{
  const seal=get(root,'summary'),names=get(root,'features')
  eq(digest(seal),'7dac66e2bf7afee4e07de622d4312f28e1eb5f17fcb0c6beca93867c965611d0')
  eq([seal.plan,seal.pages.length,seal.n,names.length],[digest(get(root,'plan')),27,2430,188])
  let count=0,six=0,seven=0
  for(const [j,key] of seal.pages.entries()){
    const n=j+184,rows=read(n),page=get(root,'page-'+n)
    eq([digest(page),rows.length],[key.key,90])
    eq(rows.filter(t=>t.group.includes('/limited/')).length,72)
    for(const [k,t] of rows.entries()){
      const r=page.refs[k]
      eq([r.i,r.seat,Object.keys(r.links)],[t.i,t.seat,arms(t.group)])
      if(t.x)count++
      if(t.r6?.x)six++
      if(t.r7?.x)seven++
      for(const round of [5,6,7]){
        const pool=arms(t.group,round)
        if(!pool.length)continue
        const w=round===5?t:t['r'+round]
        if(w.x)eq(Object.keys(w.x),names)
        for(const a of pool.slice(1)){
          const d=r.diffs[pool[0]+'/'+a]
          if(d)assert.ok(d.seat===t.seat&&d.round>=round&&d.offset>=w.offset)
        }
      }
    }
  }
  eq([count,six,seven],[seal.n-seal.missing,seal.six,seal.seven])
})
test('Real round-five board schema, original round-one compatibility and separate attack prefix',()=>{
  const number=184,stamp=get(grid,'batch-'+number),dir=join(grid,''+number,stamp.grid),plan=get(dir,'plan')
  const t=read(number)[0],map=plan.maps.find(m=>m.i===t.i),j=plan.tasks.findIndex(q=>q.i===t.i&&q.seat===t.seat)
  const item=arm=>artifact({grid:stamp.grid,plan,dir},j,arm).one.data
  const M=native(),undo=installKnownForts(M),mask=protectedView(M)
  try{
    const b=item('base'),a=item('raid'),v=views(M,mask,map,b,[0],[1,5,6])
    eq([t.i,t.seat],[6624,0])
    eq(v.get('0/1').x,opening(number)[j].x)
    eq(v.get('0/5'),{x:t.x,offset:t.offset,prefix:t.prefix})
    eq(v.get('0/6'),t.r6)
    eq(views(M,mask,map,a,[0],[7]).get('0/7'),t.r7)
    assert.notDeepEqual(v.get('0/5').x,v.get('0/1').x)
    eq([t.offset,t.r6.offset,t.r7.offset],[104,138,195])
    eq(a.trace.slice(0,t.offset),b.trace.slice(0,t.offset))
    eq(a.trace.slice(0,t.r7.offset),item('needle').trace.slice(0,t.r7.offset))
    eq(difference(b.trace,item('late').trace),{round:6,seat:0,offset:138})
    eq(difference(a.trace,item('needle').trace),{round:7,seat:0,offset:195})
  }finally{mask.close();undo()}
})
test('An equal tape cannot initialize sweep locks or retired targets',()=>{
  const routes=[1,2].map(side=>({t:{side},priority:side*5,shooters:[]}))
  const choose=(dead,lock)=>rank(routes,new Set(dead),lock,{team:2}).t.side
  eq([choose([],undefined),choose([],1),choose([1],1)],[2,1,2])
  eq(arms('leaders/open/4'),[])
  eq(arms('leaders/limited/4',6),[])
})

import assert from 'node:assert/strict'
import test from 'node:test'
import {setPriority,constants} from 'node:os'
import {keys,teams,audit,corrected} from '../scripts/mistvale-evolution-inlet-shoal-allies-view.mjs'
import {read,root,summarize} from '../scripts/mistvale-evolution-inlet-shoal-allies.mjs'
import {get,digest} from '../scripts/mistvale-evolution-inlet-purse-data.mjs'
import {read as board} from '../scripts/mistvale-evolution-inlet-shoal-board.mjs'
import {read as window} from '../scripts/mistvale-evolution-inlet-shoal-window.mjs'

setPriority(0,constants.priority.PRIORITY_BELOW_NORMAL)
const eq=assert.deepEqual

test('Enemy formations have distinct sides, support counts exclude self and require same-side witnesses',()=>{
  const a={side:1,cell:0,bow:true,front:true},b={side:2,cell:1,heal:true,front:true}
  const t={w:6,units:[a,b]}
  const {merged,same,disputed}=audit(t)
  eq(Object.values(merged),[1,1,1])
  eq(Object.values(same),[0,0,0])
  eq(disputed.map(q=>q.unit),[[1,0],[1,0],[1,0]])
  eq(disputed.map(q=>q.across),[[[2,1]],[[2,1]],[[2,1]]])
  eq(corrected({...merged,other:7},t),{...same,other:7})
  eq(Object.values(merged),[1,1,1])
  eq(audit({w:6,units:[a,{...b,side:1}]}).same,merged)
  eq(audit({w:6,units:[a,{...b,cell:3}]}).merged,same)
  const mixed=audit({w:6,units:[a,b,{...b,side:1,cell:6}]})
  eq(mixed.same.enemy_shielded,1)
  eq(mixed.disputed.some(q=>q.unit[0]===1&&q.unit[1]===0),false)
  assert.throws(()=>corrected(same,t))
  eq(corrected(null,null),null)
})
test('Compute proximity from public living ground units only',()=>{
  const M={v4Visible:v=>v,mapOf:()=>({w:5,h:5}),stats:u=>u.stats,formation:u=>u.role,explored:(_,u)=>u.x!==2}
  const unit={side:1,x:1,y:1,hp:2,role:'line',stats:{reach:2,heal:4}}
  const hidden={side:2,x:2,y:1,hp:1,get stats(){throw Error('Read an unseen opponent')}}
  const v={fog:true,units:[{...unit,side:0,type:'leader'},unit,hidden,{...unit,transport:true},
    {...unit,guard:true},{...unit,hp:0},{...unit,z:1}]}
  eq(teams(M,v),{w:5,units:[{side:1,cell:6,front:true,bow:true,heal:true}]})
  eq(teams(M,{...v,units:[unit]}),null)
})
test('Check both frozen SEARCH windows including all unmodified rows',()=>{
  const summary=get(root,'summary'),changed=get(root,'changed')
  eq(digest(summary),'dc9de41461ffd52fcb23afc257efea2f4748f7288c28c5f5a1025abfc23e1733')
  eq([summary.plan,summary.changed,summary.pages.length],[digest(get(root,'plan')),digest(changed),27])
  const all=[]
  for(const [j,{hash,index}] of summary.pages.entries()){
    const page=get(root,''+index)
    eq([index,digest(page)],[j+184,hash])
    for(const row of page.rows){
      assert.ok(row.players===3||row.players===4)
      if(row.team)eq(audit(row.team),{merged:row.merged,same:row.same,disputed:row.disputed})
    }
    all.push(...page.rows)
  }
  eq(all.filter(q=>q.disputed?.length),changed)
  for(const {r,all:stats} of summary.stats){
    eq(summarize(all.filter(q=>q.r===r)),stats)
    for(const index of [184,210]){
      const old=(r===1?board:window)(index),rows=read(index,r)
      eq(rows.length,old.length)
      for(const [j,t] of rows.entries()){
        const src=old[j],newX=src.x&&{...src.x}
        if(newX)for(const k of keys)newX[k]=t.x[k]
        eq(t,{...src,x:newX})
      }
    }
  }
  assert.throws(()=>read(211,1))
  assert.throws(()=>read(184,6))
})

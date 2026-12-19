import assert from 'node:assert/strict'
import test from 'node:test'
import {join} from 'node:path'
import {constants,setPriority} from 'node:os'
import {get,digest,home} from '../scripts/mistvale-evolution-inlet-purse-data.mjs'
import {native} from '../scripts/mistvale-evolution-toll-eval-control.mjs'
import {verified} from '../scripts/mistvale-evolution-cairn-arena.mjs'
import {installKnownForts} from '../scripts/mistvale-evolution-known-forts.mjs'
import {protectedView} from '../scripts/mistvale-evolution-inlet-sight.mjs'
import {actor} from '../scripts/mistvale-evolution-inlet-grid.mjs'
import {root as data} from '../scripts/mistvale-evolution-inlet-lookout-data.mjs'
import {read,root} from '../scripts/mistvale-evolution-inlet-lookout-branches.mjs'
import {stream} from '../scripts/mistvale-evolution-inlet-lookout-native.mjs'

setPriority(0,constants.priority.PRIORITY_BELOW_NORMAL)
const eq=assert.deepEqual
function fixture(j,seat,arm){
  const p=get(root,'plan'),keys=get(data,'features')
  eq([p.split,p.schema,keys.length],['search',digest(keys),301])
  const dir=join(home,'variety',p.variety),s=get(dir,'plan')
  eq(s.split,'search')
  const page=get(dir,'map-'+(j+1)),stamp=get(root,'map-'+j),d=join(dir,String(page.i))
  const plan=get(d,'plan'),{map,group}=plan
  eq([page.j,page.key,map.i,map.terrain,stamp.i,plan.split],[j,digest(plan),...p.ids[j],page.i,'search'])
  assert.ok(map.config.seed>0&&map.config.seed<0x80000000)
  const rows=get(d,'rows'),r=read(j)[seat]
  eq([digest(rows),r.i,r.seat,r.links,r.results],[page.hash,map.i,seat,rows[seat].links,rows[seat].results])
  const item=verified(d,page.key,map,arm==='base'?null:seat,arm),{trace,result,repairs}=item.one.data
  eq([item.link,item.receipt.hash,repairs],[r.links[arm],r.results[arm].hash,[]])
  return {map,seat,arm,trace,result,y:r.results[arm],points:r.paths[arm],keys,driver:actor(group,arm,s.config)}
}
function watch(M,mask,ref){
  const {driver,map,seat}=ref
  const seen={seenFog:false}
  const start=(...args)=>{
    const f=driver(...args)
    return v=>{
      eq([v.config.seed,v.side,v.seat],[0,0,seat])
      if(!seen.identity){
        seen.identity={ffaId:v.ffaId,seat,chapter:-1}
        if(v.fog){
          const {w,h,tiles}=M.mapOf(v)
          let hidden=0
          for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(!M.explored(v,{x,y,z:0})){
            eq(tiles[y][x],'.')
            hidden++
          }
          seen.seenFog=hidden>0
        }
      }
      return f(v)
    }
  }
  const it=stream(M,mask,map,seat,start)
  return {it,seen,ref,n:0,points:0,finished:false}
}
function step(M,t){
  const {it,ref,seen}=t
  const {value:e,done}=it.next()
  eq(done,false)
  eq(Object.keys(e),['command','point','y'])
  eq(e.command,ref.trace[t.n++])
  const p=ref.points[t.points]
  if(p?.spent===t.n){
    eq([e.point.spent,e.point.round],[t.n,p.round])
    eq(Object.keys(e.point.x),ref.keys)
    eq(Object.values(e.point.x),p.x)
    t.points++
  }else eq(e.point,null)
  if(t.n===ref.trace.length){
    eq([t.points,e.y],[ref.points.length,ref.y])
    if(ref.map.config.fog!=='off')assert.ok(seen.seenFog)
    // A probe without a config is resolved only by the live FFA registry.
    assert.ok(!M.scenarioMap(seen.identity))
    eq(it.next(),{value:undefined,done:true})
    t.finished=true
  }else{
    eq(e.y,null)
    if(seen.identity)assert.ok(M.scenarioMap(seen.identity))
  }
}
test('native commands, public gate features and final results survive alternating live games',t=>{
  const refs=[fixture(0,0,'band'),fixture(0,1,'surprise'),fixture(3,1,'base'),fixture(2,3,'line')]
  assert.ok(refs[2].result.remnantTurns[1]>0)
  const M=native(),undo=installKnownForts(M),mask=protectedView(M)
  const all=refs.map(r=>watch(M,mask,r))
  try{
    // Alternate two games on the same terrain with two unrelated layouts.
    while(all.some(t=>!t.finished))for(const row of all)if(!row.finished)step(M,row)
    t.diagnostic(JSON.stringify(all.map(({ref,n,points})=>({i:ref.map.i,seat:ref.seat,arm:ref.arm,n,points,hash:ref.y.hash}))))
  }finally{
    for(const t of all)t.it.return()
    mask.close();undo()
  }
})
test('return closes a paused game and leaves its sibling and the public observer usable',()=>{
  const ref=fixture(0,0,'band')
  const M=native(),undo=installKnownForts(M),mask=protectedView(M)
  const a=watch(M,mask,ref),b=watch(M,mask,ref)
  try{
    step(M,a);step(M,b)
    assert.notEqual(a.seen.identity.ffaId,b.seen.identity.ffaId)
    eq(a.it.return(),{done:true,value:undefined})
    assert.ok(!M.scenarioMap(a.seen.identity))
    step(M,b)
    assert.ok(M.scenarioMap(b.seen.identity))
  }finally{
    a.it.return();b.it.return();mask.close();undo()
  }
})

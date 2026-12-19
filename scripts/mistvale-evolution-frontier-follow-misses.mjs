// Diagnose the exact line selected by the guard, including unseen shooters.
// Never feed this retrospective record back into decisions for that game.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {version,root,packed} from './mistvale-evolution-jobs.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {run} from './mistvale-evolution-frontier-follow-games.mjs'
const revision=version([import.meta.url,'mistvale-evolution-frontier-follow-check.mjs','mistvale-v138-ffa.mjs'])
const parent='077903555bf8e4199e0a727bf11db310d21b964e299bf1220f923f364c97955b'
const home=join(root,'training/mistvale/evolution')
const point=u=>u?[u.x,u.y,u.z??0]:null
export function classify(t){
  if(t.intercepted)return 'screen'
  if(!t.guardAtShot)return 'guardDown'
  if(!t.existed)return 'newShooter'
  if(!t.known)return 'notVisible'
  if(t.expected)return 'missedAngle'
  if(t.gap>t.mp+t.reach)return 'outsideRange'
  return 'otherLine'
}
function inspect(M,t,items){
  const {config,seat}=t.job.proof.row
  const {data}=packed(t.file)
  const g=open(config),{s}=g,seen=new Set()
  const units=id=>s.units.find(u=>u.id===id&&u.hp>0)
  try{
    for(const [offset,[k,r,a]] of data.trace.entries()){
      if(!seen.has(k)){
        const v=g.view()
        v.config.seed=0
        M.wildUnits(v)
        seen.add(k)
      }
      assert.equal(k,g.side)
      assert.equal(r,s.round)
      for(const it of items){
        if(it.start===offset){
          assert.equal(k,seat)
          const v=g.view()
          v.config.seed=0
          const board=M.v4Visible(v),target=units(it.target),foe=units(it.shooter)
          const visible=board.units.find(u=>u.id===it.shooter&&u.hp>0&&(!board.fog||M.explored(board,u)))
          const profile=visible&&M.stats(visible)
          Object.assign(it,{existed:!!foe,known:!!visible,from:point(visible),position:point(target),
            gap:visible?M.distance(visible,target):null,mp:profile?.mp??null,
            reach:profile?Math.max(0,...profile.attacks.filter(a=>!a.magic).map(a=>a.reach)):null})
          assert.ok(!it.expected||it.known)
        }
        if(it.shot===offset){
          assert.equal(a.target,it.target)
          assert.equal(a.id,it.shooter)
          Object.assign(it,{at:point(units(it.shooter)),guardAtShot:point(units(it.guard)),targetAtShot:point(units(it.target))})
          const guard=units(it.guard)
          assert.equal(!!guard&&M.canScreen(units(it.shooter),units(it.target),guard),it.intercepted)
          it.reason=classify(it)
        }
      }
      g.act(a)
      if(items.every(it=>it.reason))return
    }
    throw Error('Missing attack in verified game')
  }finally{g.dispose()}
}
export async function report(verify=false){
  const folder=join(home,'frontier-follow-check',parent)
  const meta=read(join(folder,'summary.json')),orders=read(join(folder,'rows.json'))
  assert.equal(digest(meta),parent)
  assert.equal(digest(orders),meta.hash)
  const d=await run({verify:true})
  assert.equal(meta.parent,d.parent)
  const rows=orders.flatMap(r=>r.received.filter(a=>a.physical).map(a=>({
    id:r.id,start:r.offset,shot:a.offset,shooter:a.actor,target:a.target,guard:r.guard,
    expected:a.expected,intercepted:a.intercepted})))
  const M=runtime(),undo=installKnownForts(M)
  try{
    for(const [id,items] of Map.groupBy(rows,t=>t.id))inspect(M,d.all.find(t=>t.job.id===id),items)
    assert.equal(rows.length,meta.physical)
    const counts=Object.fromEntries([...Map.groupBy(rows,t=>t.reason)].map(([k,a])=>[k,a.length]))
    const summary={revision,parent,hash:digest(rows),counts}
    const key=digest(summary),dir=join(home,'frontier-follow-misses',key)
    write(dir,'rows',rows,verify)
    write(dir,'summary',summary,verify)
    console.log(JSON.stringify({key,counts}))
  }finally{undo()}
}
if(import.meta.main)await report(process.argv.includes('--verify'))

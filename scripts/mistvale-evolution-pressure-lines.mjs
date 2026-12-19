// Inspect the exact physical shot the old game exposed. Distinguish a
// guard who leaves before the enemy's turn from a changed opponent reply.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version,packed} from './mistvale-evolution-jobs.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {setup,unpack,run} from './mistvale-evolution-pressure-hard.mjs'

const revision=version([import.meta.url,...['pressure-hard','pressure-rescue','known-forts','runtime']
  .map(t=>'mistvale-evolution-'+t+'.mjs')])
export function classify(r){
  if(r.direct)return 'screened'
  if(!r.formation)return 'left'
  if(!r.ranged)return 'noPhysicalShot'
  if(r.absent)return 'guardGone'
  return 'differentAngle'
}
export function examine(M,job,{data,edit,reply}){
  const {config,seat}=job.proof.row,g=open(config),{id}=edit.action,victim=edit.target.id
  const {s}=g,seen=new Set()
  const get=j=>s.units.find(t=>t.id===j&&t.hp>0)
  const rays=edit.target.ranged.filter(p=>!p.guards.length)
  const between=()=>!!(get(id)&&get(victim)&&rays.some(p=>M.canScreen(p,get(victim),get(id))))
  let formation=null,moved=0,hit=0,otherShots=0,direct=0,absent=0,ranged=0,returned=false
  const after=[]
  try{
    assert.equal(g.s.rng>>>0,job.base.combat)
    assert.equal(digest(M.mapOf(g.view()).tiles),job.base.terrain)
    for(const [j,[k,r,a]] of data.trace.entries()){
      if(k===seat&&returned)break
      assert.deepEqual([g.side,g.s.round],[k,r])
      if(!seen.has(k)){
        const v=g.view()
        v.config.seed=0
        M.wildUnits(v)
        seen.add(k)
      }
      if(j>edit.offset){
        if(k===seat){
          if(a.kind==='move'&&a.id===id)moved++
          if(a.kind==='end')formation=between()
        }else{
          returned=true
          if(formation===null)formation=between()
          if(a.kind==='attack'||a.kind==='skill'&&M.skills[a.skill].kind==='attack'){
            if(a.target===id)hit++
            if(a.target!==victim&&rays.some(p=>p.id===a.id))otherShots++
            if(a.kind==='attack'&&a.target===victim&&M.distance(get(a.id),get(victim))>=2&&
                !M.preview(s,a.id,a.target,a.attack).attacker.magic){
              const guard=get(id),covered=!!(guard&&M.canScreen(get(a.id),get(victim),guard))
              after.push({shooter:a.id,x:get(a.id).x,y:get(a.id).y,present:!!guard,covered})
              direct+=+covered
              absent+=+!guard
              ranged++
            }
          }
        }
      }
      g.act(structuredClone(a))
      if(j===edit.offset)assert.ok(between(),'Guard failed to occupy the original ray')
    }
    assert.equal(!!direct,reply.directCover)
    assert.equal(ranged,reply.ranged)
    const result={id:job.id,round:edit.round,unit:edit.target.type,guard:edit.guard,victim,
      moved,formation:!!formation,hit,otherShots,ranged,direct,absent,after,
      old:rays,order:edit.action,offset:edit.offset,hash:data.hash}
    return {...result,reason:classify(result)}
  }finally{g.dispose()}
}
export function count(rows){
  const n=f=>rows.filter(f).length
  return {count:rows.length,moved:n(t=>t.moved),held:n(t=>t.formation),drawn:n(t=>t.hit),
    switched:n(t=>t.otherShots),targeted:n(t=>t.ranged),direct:n(t=>t.direct),
    reason:Object.fromEntries([...Map.groupBy(rows,t=>t.reason)].map(([k,g])=>[k,g.length]))}
}
export async function inspect({partial=false,verify=false}={}){
  const db=setup(),folder=join(db.folder,'lines',revision)
  const M=runtime(),undo=installKnownForts(M),rows=[]
  try{
    for(const job of db.jobs){
      if(partial&&!existsSync(job.file))continue
      unpack(job)
      const a=packed(job.file).data.attempts.find(t=>t.mode==='interpose')
      if(a)rows.push(examine(M,job.job,a))
    }
  }finally{undo()}
  const summary={revision,source:db.key,hash:digest(rows),...count(rows)}
  if(!partial){
    const hard=await run({verify:true})
    assert.equal(summary.count,hard.summary.modes.interpose.count)
    const locked=verify||existsSync(join(folder,'summary.json'))
    write(folder,'rows',rows,locked)
    write(folder,'summary',summary,locked)
  }
  console.log(JSON.stringify({folder,...summary}))
}
if(import.meta.main)await inspect(parseArgs({options:{verify:{type:'boolean'},partial:{type:'boolean'}}}).values)

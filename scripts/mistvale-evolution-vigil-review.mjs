// Training-only paired comparison. Verify consecutive archived commands,
// never create a player. Measure actual positions immediately before end,
// after the fallback controller has had the rest of the turn.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {dir as home} from './mistvale-evolution-duty-games.mjs'
import {trials as first} from './mistvale-evolution-vigil-games.mjs'
import {trials as second} from './mistvale-evolution-vigil-hold-games.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'

const source='4fc3a7b2eb2d5b19666322c9fa82cd348942af6a741d9d6cd773c8020ae02f6f'
const count=(a,f)=>a.filter(f).length
const spot=u=>u?{x:u.x,y:u.y,z:u.z??0}:null
const escorts=t=>t.events.filter(e=>e.stage==='escort')
export function common(a,b){
  const first=escorts(a)[0],second=escorts(b)[0]
  assert.deepEqual(first,second)
  if(!first)assert.equal(a.hash,b.hash)
  else{
    const end=first.offset+1
    assert.equal(traceHash(a.trace.slice(0,end)),traceHash(b.trace.slice(0,end)))
  }
  return {identical:a.hash===b.hash,first:first?.round??null}
}
export function review(M,job,entry){
  const {row,data}=entry
  const {seat,config}=job.proof.row
  const posts=escorts(data)
  const report={link:row.link,win:row.results.trial.win,changed:data.hash!==job.base.hash,
    out:data.result.outAt[seat],ahead:count(data.result.outAt,t=>t!=null&&
      (data.result.outAt[seat]==null||t<data.result.outAt[seat])),posts:[]}
  if(!posts.length)return report
  const g=open(config),seen=new Set()
  try{
    assert.equal(g.s.rng=g.s.rng>>>0,data.combat)
    assert.equal(digest(M.mapOf(g.view()).tiles),data.terrain)
    let p=null,j=0
    const guard=()=>g.s.units.find(u=>u.id===p.id&&u.hp>0)
    const chief=()=>g.s.units.find(u=>!u.side&&u.type==='leader'&&u.hp>0)
    for(const [i,[k,r,a]] of data.trace.entries()){
      assert.equal(g.side,k)
      assert.equal(g.s.round,r)
      if(!seen.has(k)){
        const v=g.view()
        v.config.seed=0
        M.wildUnits(v)
        seen.add(k)
      }
      if(p){
        assert.equal(k,seat)
        assert.equal(r,p.round)
        if(a.kind==='move'){
          if(a.id===p.id){
            p.moves++
            if(guard()&&chief()&&M.distance(guard(),chief())===1)p.leftWhileAdjacent++
          }else if(a.id===chief()?.id)p.lordMoves++
        }
        if(a.kind==='end'){
          p.end=spot(guard())
          p.lord=spot(chief())
          p.adjacent=!!(p.end&&p.lord&&M.distance(p.end,p.lord)===1)
          p.sameCell=!!p.end&&M.distance(p.start,p.end)===0
          report.posts.push(p)
          p=null
          if(j===posts.length)break
        }
      }
      g.act(a)
      if(posts[j]?.offset===i){
        assert.equal(k,seat)
        const event=posts[j++]
        p={round:r,id:a.id,opening:event.x.leg,start:spot(a),moves:0,lordMoves:0,leftWhileAdjacent:0}
        assert.deepEqual(spot(guard()),p.start)
        assert.equal(M.distance(chief(),guard()),1)
      }
      if(p&&(g.s.phase!=='playing'||g.side!==seat)){
        report.posts.push({...p,interrupted:true})
        p=null
      }
    }
    assert.equal(report.posts.length,posts.length)
    return report
  }finally{g.dispose()}
}
// For paired wins, also retain first-hand evidence of attack origins,
// actual engine screen modifiers and the chief's HP after each exchange.
export function attacks(M,job,data){
  const {seat,config}=job.proof.row
  const g=open(config),seen=new Set(),records=[]
  try{
    assert.equal(g.s.rng=g.s.rng>>>0,data.combat)
    const lord=g.s.units.find(u=>u.side===seat&&u.type==='leader').id
    for(const [offset,[k,r,a]] of data.trace.entries()){
      assert.equal(g.side,k)
      assert.equal(g.s.round,r)
      if(!seen.has(k)){
        const view=g.view()
        view.config.seed=0
        M.wildUnits(view)
        seen.add(k)
      }
      const units=g.s.units
      const target=units.find(u=>u.id===lord)
      if(!target)break
      const incoming=k!==seat&&a.target===lord&&(a.kind==='attack'||a.kind==='skill')
      const actor=incoming&&units.find(u=>u.id===a.id)
      let details
      if(incoming){
        const attack=a.kind==='attack'?M.preview(g.s,a.id,lord,a.attack).attacker:null
        const pair=u=>({id:u.id,type:u.type,at:spot(u),hp:u.hp,gear:u.gear??null,order:u.order??null})
        details={offset,round:r,seat:k,action:a,attacker:pair(actor),target:pair(target),
          nearby:units.filter(u=>u.side===target.side&&M.distance(target,u)===1).map(pair),
          potentialScreen:units.filter(u=>M.canScreen(actor,target,u)).map(u=>u.id),
          profile:attack&&{damage:attack.damage,strikes:attack.strikes,chance:attack.chance,
            tactics:attack.tactics??[]}}
      }
      g.act(a)
      if(details)records.push({...details,attackerAfter:actor.hp,targetAfter:target.hp})
    }
    return records
  }finally{g.dispose()}
}
function totals(rows,key){
  const all=rows.flatMap(t=>t[key].posts.map(p=>({...p,map:t.id})))
  const full=all.filter(t=>!t.interrupted)
  return {count:rows.length,changed:count(rows,t=>t[key].changed),won:rows.filter(t=>t[key].win).map(t=>t.id),
    escorts:all.length,completed:full.length,extended:count(all,t=>t.opening>1),
    moved:count(all,t=>t.moves),departedFromAdjacent:count(all,t=>t.leftWhileAdjacent),
    sameCell:count(full,t=>t.sameCell),adjacent:count(full,t=>t.adjacent),
    lordMoved:count(full,t=>t.lordMoves),departures:key==='hold'?all.filter(t=>t.moves):null}
}
function paired(rows){
  return {maps:rows.length,paired:count(rows,t=>t.first!=null),identical:count(rows,t=>t.identical),
    vigil:totals(rows,'vigil'),hold:totals(rows,'hold')}
}
export function audit(verify=false){
  const a=first.readTrial('hard','vigil'),b=second.readTrial('hard','vigil-hold')
  assert.deepEqual(a.plan.tasks,b.plan.tasks)
  const {key:prior,...body}=read(join(home,'recovery',source,'summary.json'))
  assert.equal(prior,source)
  assert.equal(digest(body),source)
  assert.deepEqual(body.ids,a.jobs.map(t=>t.id))
  const spec={source,revision:version([import.meta.url]),first:a.summary.hash,second:b.summary.hash}
  const key=digest(spec),folder=join(home,'vigil-review',key)
  const M=runtime(),restore=installKnownForts(M)
  try{
    const rows=a.jobs.map((job,i)=>{
      const original=first.unpack(job),held=second.unpack(b.jobs[i])
      assert.deepEqual(original.row,a.rows[i])
      assert.deepEqual(held.row,b.rows[i])
      const row={id:job.id,...common(original.data,held.data),
        vigil:review(M,job,original),hold:review(M,job,held)}
      if(row.vigil.win||row.hold.win)row.attacks={control:attacks(M,job,job.base),
        vigil:attacks(M,job,original.data),hold:attacks(M,job,held.data)}
      if((i+1)%10===0)console.log(i+1)
      return row
    })
    const subset=rows.filter(t=>body.remaining.includes(t.id))
    assert.equal(subset.length,50)
    const summary={key,spec,hash:digest(rows),all:paired(rows),remaining:paired(subset)}
    write(folder,'rows',rows,verify)
    write(folder,'summary',summary,verify)
    console.log(folder)
    console.log(JSON.stringify(summary))
    return {folder,rows,summary}
  }finally{restore()}
}
if(import.meta.main)audit(parseArgs({options:{verify:{type:'boolean'}}}).values.verify)

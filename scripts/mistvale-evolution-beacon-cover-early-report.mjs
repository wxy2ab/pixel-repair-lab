// Compare initial position, actual end of the edited turn and the next
// allied opportunity separately. Turn-internal outcomes are not counted
// as damage caused by the opponents' replies.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version,packed} from './mistvale-evolution-jobs.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {input} from './mistvale-evolution-council-games.mjs'
import {original} from './mistvale-evolution-compass-games.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {home} from './mistvale-evolution-beacon-cover-scan.mjs'
import {attack} from './mistvale-evolution-beacon-cover-report.mjs'
import {run,totals} from './mistvale-evolution-beacon-cover-early.mjs'
const revision=version([import.meta.url,'mistvale-v138-ffa.mjs','mistvale-evolution-beacon-cover-early.mjs',
  'mistvale-evolution-beacon-cover-report.mjs'])
function observe(M,proof,row,data,edited){
  const {seat,config}=proof.row,g=open(config),n=config.races.length
  const {offer,offset}=row,guard=offer.action.id
  const ownActions=[],attacks=[]
  const unit=id=>g.s.units.find(t=>t.id===id&&t.hp>0)
  function state(){
    const u=unit(guard),v=unit(offer.target),score=g.result()
    return {loss:score.losses[seat],team:score.hp[seat],target:v?.hp??0,shield:u?.hp??0,
      at:u?[u.x,u.y]:null,formation:u?M.formation(u):null,
      posted:!!u&&u.x===offer.action.x&&u.y===offer.action.y}
  }
  let initial,end
  try{
    for(const [i,[k,r,a]] of data.trace.entries()){
      if(end&&(k===seat||g.result().outAt[seat]!==null))break
      assert.deepEqual([g.side,g.s.round],[k,r])
      if(i===offset){
        initial=state()
        const u=unit(guard)
        assert.ok(u&&!u.acted&&u.mp>=offer.cost&&!u.side)
        if(edited)assert.deepEqual(a,offer.action)
      }
      if(i>=offset&&k===seat){
        if(a.kind==='end')end=state()
        else if(a.id===guard)ownActions.push(a)
      }
      let hit
      if(end&&k!==seat&&(a.kind==='attack'||a.kind==='skill'&&M.skills[a.skill]?.kind==='attack')){
        const target=unit(a.target)
        if(target&&(target.side+k)%n===seat)hit={...attack(M,g.s,a),initial:target.hp,seat:k}
      }
      g.act(a)
      if(hit)attacks.push({...hit,loss:hit.initial-(unit(hit.target)?.hp??0)})
    }
    const next=state()
    return {initial,end:end??null,next,ownActions,attacks,
      atTarget:attacks.filter(t=>t.target===offer.target).length,
      atShield:attacks.filter(t=>t.target===guard).length,
      screen:attacks.filter(t=>t.target===offer.target&&t.guards.includes(guard)).length,
      other:attacks.filter(t=>t.target!==offer.target&&t.guards.includes(guard)).length,
      netLoss:next.loss-initial.loss,casualties:end?next.loss-end.loss:null,
      netHP:end?end.team-next.team:null}
  }finally{g.dispose()}
}
function summary(rows){
  const fn=key=>{
    const list=rows.filter(t=>t.edited).map(t=>t[key])
    const count=f=>list.filter(f).length,sum=f=>list.reduce((n,t)=>n+f(t),0)
    return {n:list.length,posted:count(t=>t.end?.posted),fires:count(t=>t.ownActions.some(a=>a.kind==='attack')),
      atTarget:sum(t=>t.atTarget),atShield:sum(t=>t.atShield),screen:sum(t=>t.screen),other:sum(t=>t.other),
      netLoss:sum(t=>t.netLoss),withEnd:count(t=>!!t.end),casualties:sum(t=>t.casualties??0),netHP:sum(t=>t.netHP??0)}
  }
  return {...totals(rows),base:fn('reference'),edited:fn('edited')}
}
export async function report(verify=false){
  const games=await run({verify:true}),{db}=games
  const M=runtime(),undo=installKnownForts(M),get=input()
  try{
    const references=new Map()
    const rows=games.rows.map((r,i)=>{
      const t=db.all[i],src=get(t.lookup),base=original(db.base.db.tasks[r.j].task,src)
      if(!references.has(r.id))references.set(r.id,observe(M,src.proof,r,base,false))
      const reference=references.get(r.id)
      const edited=r.after?observe(M,src.proof,r,packed(t.file).data,true):null
      if(edited){
        assert.deepEqual(reference.initial,edited.initial)
        if(r.mode==='hold'&&edited.end?.shield)assert.ok(edited.end.posted)
      }
      return {...r,reference,edited}
    })
    const body={revision,source:digest(games.summary),hash:digest(rows),
      free:summary(rows.filter(r=>r.mode==='free')),hold:summary(rows.filter(r=>r.mode==='hold')),
      same:rows.filter(r=>r.mode==='free'&&r.after&&r.after.hash===rows.find(t=>t.mode==='hold'&&t.id===r.id).after?.hash).length}
    const key=digest(body),dir=join(home,'early-report',key)
    write(dir,'rows',rows,verify)
    write(dir,'summary',body,verify)
    console.log(JSON.stringify({key,...body}))
    return {dir,rows,summary:body}
  }finally{undo()}
}
if(import.meta.main)await report(process.argv.includes('--verify'))

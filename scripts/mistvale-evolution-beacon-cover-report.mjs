// Response accounting is retrospective. These measurements and full
// boards are not available to the controller that chooses an intervention.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {version,packed} from './mistvale-evolution-jobs.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {input} from './mistvale-evolution-council-games.mjs'
import {original} from './mistvale-evolution-compass-games.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {home} from './mistvale-evolution-beacon-cover-scan.mjs'
import {run,compare} from './mistvale-evolution-beacon-cover-games.mjs'

const revision=version([import.meta.url,'mistvale-v138-ffa.mjs','mistvale-evolution-beacon-cover-games.mjs'])
const loc=u=>[u.x,u.y]
const hp=(s,id)=>s.units.find(u=>u.id===id)?.hp??0
export function attack(M,s,a){
  const actor=s.units.find(t=>t.id===a.id),target=s.units.find(t=>t.id===a.target)
  const shot=a.kind==='attack'?M.preview(s,a.id,a.target,a.attack):null
  if(a.kind==='attack')assert.ok(shot)
  const physical=!!shot&&shot.distance>=2&&!shot.attacker.magic
  const guards=physical?s.units.filter(t=>M.canScreen(actor,target,t)).map(t=>t.id):[]
  assert.equal(!!shot&&shot.attacker.tactics.some(t=>t.label.en==='Screen'),guards.length>0)
  return {actor:a.id,target:a.target,kind:a.kind,from:loc(actor),to:loc(target),physical,guards}
}
export function reply(M,proof,row,data,edited){
  const {seat,config}=proof.row,g=open(config),n=config.races.length
  const {offer,offset}=row,shield=offer.action.id
  const before=offset,after=offset+Number(edited)
  const attacks=[]
  let initial,first=null
  const life=()=>({troops:g.result().survivors[seat],hp:g.result().hp[seat],loss:g.result().losses[seat],
    target:hp(g.s,offer.target),front:hp(g.s,shield)})
  try{
    for(const [i,[k,r,a]] of data.trace.entries()){
      if(i>after&&(k===seat||g.result().outAt[seat]!==null))break
      assert.deepEqual([k,r],[g.side,g.s.round])
      if(i===before){
        initial=life()
        const u=g.s.units.find(t=>t.id===shield)
        assert.ok(u&&!u.acted&&u.mp>0&&u.mp>=offer.cost&&!u.side)
        assert.ok(['armor','line'].includes(M.formation(u)))
        assert.deepEqual(loc(u),[offer.from.x,offer.from.y])
      }
      if(i===after){
        assert.equal(a.kind,'end')
        if(edited)assert.deepEqual(loc(g.s.units.find(t=>t.id===shield)),loc(offer.action))
      }
      let hit
      if(i>after&&(a.kind==='attack'||a.kind==='skill'&&M.skills[a.skill]?.kind==='attack')){
        const t=g.s.units.find(t=>t.id===a.target)
        if(t&&(t.side+k)%n===seat){
          hit=attack(M,g.s,a)
          hit.round=r
          hit.seat=k
          hit.initial=t.hp
          first??={actor:k,id:a.id,target:a.target}
        }
      }
      g.act(a)
      if(hit){hit.loss=hit.initial-hp(g.s,hit.target);attacks.push(hit)}
    }
    const end=life(),atTarget=attacks.filter(a=>a.target===offer.target)
    const screened=atTarget.filter(a=>a.guards.includes(shield))
    return {initial,end,netHP:initial.hp-end.hp,casualties:end.loss-initial.loss,
      targetNet:initial.target-end.target,shieldNet:initial.front-end.front,
      first,attacks,selectedTarget:atTarget.length,shieldTarget:attacks.filter(a=>a.target===shield).length,
      selectedPair:atTarget.filter(a=>a.actor===offer.actor).length,
      intendedRay:atTarget.filter(a=>a.actor===offer.actor&&a.from[0]===offer.ray.x&&a.from[1]===offer.ray.y).length,
      selectedScreen:screened.length,soleScreen:screened.filter(a=>a.guards.length===1).length,
      otherScreen:attacks.filter(a=>a.target!==offer.target&&a.guards.includes(shield)).length}
  }finally{g.dispose()}
}
export function summarize(rows){
  const affected=key=>Object.fromEntries(['before','after'].map(arm=>{
    const n=rows.filter(t=>t[arm+'Reply'][key]>0).length
    const sum=rows.reduce((s,t)=>s+t[arm+'Reply'][key],0)
    return [arm,{n,sum}]
  }))
  const counters=['selectedTarget','selectedPair','intendedRay','selectedScreen','soleScreen','otherScreen',
    'shieldTarget','casualties','netHP','targetNet','shieldNet']
  const n=f=>rows.filter(r=>f(r.beforeReply,r.afterReply)).length
  return {...compare(rows),shot:rows.filter(r=>r.offer.shot).length,moved:rows.filter(t=>t.offer.advanced).length,
    lessTarget:n((b,a)=>b.targetNet>a.targetNet),moreTarget:n((b,a)=>b.targetNet<a.targetNet),
    lessTeam:n((b,a)=>b.netHP>a.netHP),moreTeam:n((b,a)=>b.netHP<a.netHP),
    firstChanged:n((b,a)=>digest(b.first)!==digest(a.first)),
    measures:Object.fromEntries(counters.map(k=>[k,affected(k)]))}
}
export function inspect(M,get,db,r){
  const source=get(db.all.find(t=>t.j===r.j).lookup)
  const reference=original(db.base.db.tasks[r.j].task,source)
  const {data}=packed(db.all.find(t=>t.j===r.j).file)
  const beforeReply=reply(M,source.proof,r,reference,false)
  const afterReply=reply(M,source.proof,r,data,true)
  assert.deepEqual(beforeReply.initial,afterReply.initial)
  const prior=db.base.db.raw[r.j].decision.actual
  assert.deepEqual(beforeReply.first,prior?{actor:prior.actor,id:prior.id,target:prior.target}:null)
  return {...r,beforeReply,afterReply}
}
export async function report(verify=false){
  const games=await run({verify:true})
  const {db}=games,source=digest(games.summary)
  const file=join(db.dir,'repeated.json')
  const flips=games.rows.filter(t=>t.before.win!==t.after.win)
  if(existsSync(file)||flips.length)assert.deepEqual(read(file),{
    source,ids:flips.map(t=>t.id),links:flips.map(t=>t.link)})
  const M=runtime(),get=input(),undo=installKnownForts(M)
  try{
    const rows=games.rows.map(t=>inspect(M,get,db,t))
    const old=db.base.db.tasks.filter(t=>t.task.r.results.staged.win).length
    const summary={revision,source,hash:digest(rows),flips:flips.map(t=>t.id),all:summarize(rows),
      screen:summarize(rows.filter(t=>t.offer.type==='screen')),block:summarize(rows.filter(t=>t.offer.type==='block')),
      warmup:summarize(rows.filter(t=>t.index===10)),later:summarize(rows.filter(t=>t.index!==10)),
      reference:{n:db.base.rows.length,wins:old,after:old+games.summary.total.gains-games.summary.total.lost}}
    const key=digest(summary),dir=join(home,'report',key)
    write(dir,'rows',rows,verify)
    write(dir,'summary',summary,verify)
    console.log(JSON.stringify({dir,total:games.summary.total,flips:summary.flips,reference:summary.reference,
      measure:summary.all.measures}))
    return {rows,summary,key,dir}
  }finally{undo()}
}
if(import.meta.main)await report(process.argv.includes('--verify'))

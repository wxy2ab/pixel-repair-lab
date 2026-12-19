// Secondary geometry audit only. "Final" is the actual firing square in
// an archived training branch, never a live target or a decision feature.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {open} from './mistvale-v138-ffa.mjs'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {version,packed,root} from './mistvale-evolution-jobs.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {landings,place} from './mistvale-evolution-contact-field.mjs'
import {group,plans} from './mistvale-evolution-maneuver-policy.mjs'
import {screenAfter} from './mistvale-evolution-council-policy.mjs'
import {setup,inspect} from './mistvale-evolution-council-response.mjs'
import {input} from './mistvale-evolution-council-games.mjs'

const source='7fed7b8c46f336ec59c77459f44bd5f6e072e53e92fe92d79866e4ffc3ce426b'
const point=u=>[u.x,u.y,u.z??0]
const count=(a,f)=>a.filter(f).length
const revision=version([import.meta.url,'mistvale-v138-ffa.mjs',
  ...['council-screen','council-policy','council-response','council-games','maneuver-policy',
    'known-forts','runtime','contact-field'].map(n=>'mistvale-evolution-'+n+'.mjs')])
const key=digest([source,revision])
const base=join(root,'training/mistvale/evolution/council-screen')
function spacing(M,v,shot,held){
  const team=group(M,v,plans.volley)
  if(!team)return null
  const actor=team.own.find(u=>u.id===shot.id)
  const [x,y,z]=shot.target
  const shields=team.roles.filter(t=>t.role==='screen'&&t.u.id!==shot.id).map(({u})=>({
    id:u.id,at:point(u),mp:u.mp,free:!u.acted&&u.mp>0&&!held.includes(u.id),
    toActor:actor?M.distance(u,actor)-1-u.mp:null,toFinal:M.distance(u,{x,y,z})-1-u.mp
  }))
  return {actor:actor?point(actor):null,shields}
}
// Fixed attacker, victim, attack type and pre-order public map.
// Retain all ordinary alternative squares. Geometry assumes the victim
// survives, no counterfire, capture, discovery, additional orders or RNG.
function options(M,v,order,held){
  const s=M.v4Visible(v)
  const {id,target,attack}=order
  const map=M.mapOf(s),tiles=(map.layers?.[0]??map).tiles
  const mask=s.fog?tiles.map((row,y)=>Array.from(row,(c,x)=>M.explored(s,{x,y,z:0})?c:'m')):tiles
  const victim=s.units.find(u=>u.id===target)
  assert.ok(victim)
  const list=[]
  for(const p of landings(M,s,id,{root:true})){
    if(p.z||p.special||!M.sight(s,p,victim,mask))continue
    const board=place(s,id,p)
    const odds=M.preview(board,id,target,attack)
    if(!odds)continue
    const team=group(M,board,plans.volley)
    assert.ok(team)
    const actor=team.own.find(u=>u.id===id)
    const threats=team.foes.filter(({u,r})=>{
      const d=M.distance(actor,u)
      return d>=2&&r.attacks.some(a=>!a.magic&&a.reach>=d)&&M.sight(s,u,actor,mask)
    })
    const open=threats.filter(({u})=>!team.own.some(t=>M.canScreen(u,actor,t)))
    const guard=screenAfter(M,board,id,held.map(id=>({id})))
    list.push({at:point(p),direct:threats.length,open:open.length,guard:guard?.action??null})
  }
  return list
}
export function replay(M,proof,data,entry,shots){
  const {seat,action:{round,offset:pivot}}=entry
  const game=open(proof.row.config)
  const records=shots.map(shot=>{
    const {offset,id}=shot
    const prior=data.trace[offset-1][2]
    const start=offset-Number(shot.stage==='finish')
    if(start!==offset)assert.deepEqual([prior.id,prior.kind],[id,'move'])
    assert.ok(start>=pivot)
    return {shot,start,offset,id,i:entry.i,seat,reason:shot.reason,at:shot.target}
  })
  const held=[]
  const events=new Map(data.events.map(t=>[t.offset,t]))
  const end=Math.max(...records.map(r=>r.offset))
  const seen=new Set()
  let remnant=false
  try{
    assert.equal(game.s.rng>>>0,data.combat)
    for(let k=0;k<=end;k++){
      const [actor,r,a]=data.trace[k]
      assert.equal(actor,game.side)
      assert.equal(r,game.s.round)
      if(!remnant&&!game.s.units.some(t=>!t.side&&t.type==='leader')){
        remnant=true
        game.remnantTurns[actor]++
      }
      if(actor===seat&&r>=round-1){
        const first=!seen.has(r)
        seen.add(r)
        const v=game.view()
        v.config.seed=0
        for(const rec of records){
          const {shot}=rec
          if(first&&r===round-1)rec.previous=spacing(M,v,shot,[])
          if(first&&r===round)rec.turn=spacing(M,v,shot,[])
          if(k===pivot)rec.pivot=spacing(M,v,shot,held)
          if(k===rec.start){
            rec.starting=spacing(M,v,shot,held)
            const attack=data.trace[rec.offset][2]
            assert.deepEqual([attack.id,attack.kind],[rec.id,'attack'])
            rec.options=options(M,v,attack,held)
            assert.ok(rec.options.some(t=>digest(t.at)===digest(rec.at)))
          }
        }
        if(r===round&&['guard','deploy'].includes(events.get(k)?.stage))held.push(a.id)
      }
      game.act(a)
      if(a.kind==='end'||actor!==game.side)remnant=false
      for(const rec of records.filter(t=>t.offset===k)){
        const v=game.view()
        v.config.seed=0
        rec.after=spacing(M,v,rec.shot,held)
        assert.deepEqual(rec.after.actor,rec.at)
        assert.equal(count(rec.after.shields,t=>t.free&&t.toFinal<=0),rec.shot.close)
        assert.equal(count(rec.after.shields,t=>t.free),rec.shot.available)
      }
    }
    return records.map(({shot,...t})=>t)
  }finally{game.dispose()}
}
function aggregate(rows){
  const n=f=>count(rows,f)
  const phases=['previous','turn','pivot','starting','after']
  return {n:rows.length,moved:n(t=>t.start<t.offset),
    phases:Object.fromEntries(phases.map(p=>[p,{
      present:n(t=>t[p]?.actor),hasShield:n(t=>t[p]?.shields.length),
      available:n(t=>t[p]?.shields.some(u=>u.free)),
      actorNear:n(t=>t[p]?.actor&&t[p].shields.some(u=>u.free&&u.toActor<=0)),
      finalNear:n(t=>t[p]?.shields.some(u=>u.free&&u.toFinal<=0))}])),
    alternate:n(t=>t.options.length>1),
    otherGuard:n(t=>t.options.some(o=>digest(o.at)!==digest(t.at)&&o.guard)),
    otherProtected:n(t=>t.options.some(o=>digest(o.at)!==digest(t.at)&&o.open<o.direct)),
    otherSafe:n(t=>t.options.some(o=>digest(o.at)!==digest(t.at)&&!o.open)),
    lowerExposure:n(t=>t.options.some(o=>o.open<t.options.find(v=>digest(v.at)===digest(t.at)).open))}
}
export function run({verify=false}={}){
  const db=setup([4,5,6,7]),get=input()
  const summary=read(join(base,source,'summary.json')),rows=read(join(base,source,'rows.json'))
  assert.deepEqual([summary.key,summary.source,summary.hash,summary.partial,rows.length],
    [source,db.key,digest(rows),false,432])
  const M=runtime(),undo=installKnownForts(M)
  try{
    const list=rows.flatMap((entry,j)=>{
      const shots=entry.action?.shots.filter(t=>t.front===false&&t.open>0)??[]
      if(!shots.length)return []
      const task=db.tasks[j],src=get(task.t)
      assert.deepEqual([task.t.i,task.t.seat,inspect(task,src).link],[entry.i,entry.seat,entry.link])
      return replay(M,src.proof,packed(task.file).data,entry,shots)
    })
    assert.equal(list.length,summary.all.exposedRear.n)
    const stats={key,revision,source,parent:digest(summary),hash:digest(list),
      all:aggregate(list),far:aggregate(list.filter(t=>t.reason==='too-far'))}
    const dir=join(base,'spacing',key)
    const locked=verify||existsSync(join(dir,'summary.json'))
    write(dir,'rows',list,locked)
    write(dir,'summary',stats,locked)
    console.log(JSON.stringify(stats))
    return stats
  }finally{undo()}
}
if(import.meta.main)run(parseArgs({options:{verify:{type:'boolean'}}}).values)

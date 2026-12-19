// Evaluate an unchanged opponent, outside the intervention cohort. Freeze
// forecasts before reading any labels. This is not a driver or a win test.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {open} from './mistvale-v138-ffa.mjs'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {root,version,compress,packed} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {source} from './mistvale-evolution-intent-transfer.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {local} from './mistvale-evolution-maneuver-stage.mjs'
import {landings,begin} from './mistvale-evolution-contact-field.mjs'
const revision=version([import.meta.url,'mistvale-v138-ffa.mjs',...['intent-transfer','runtime',
  'contact-field','known-forts','maneuver-stage'].map(n=>'mistvale-evolution-'+n+'.mjs')])
// After we have acted, test which groups and which visible characters
// could reach our current formation. A static set, not an enemy path.
export function threats(M,live){
  const s=M.v4Visible(live),d=M.distance,map=M.mapOf(s),tiles=(map.layers?.[0]??map).tiles
  const units=s.units.filter(u=>u.hp>0&&!u.guard&&!u.z&&!u.transport&&(!s.fog||M.explored(s,u)))
  const own=units.filter(u=>!u.side),foes=units.filter(u=>u.side),sides=new Map(),actors=[]
  let mask
  for(const u of foes){
    const rank=M.stats(u)
    const targets=own.filter(t=>d(u,t)<=rank.reach+rank.mp)
    if(!targets.length)continue
    const k=(u.side+live.seat)%s.gold.length
    if(!sides.has(k))sides.set(k,begin(M,s,u.side,s.round+Number(k<live.seat)))
    const board=sides.get(k)
    mask??=s.fog?tiles.map((row,y)=>Array.from(row,(tile,x)=>M.explored(s,{x,y,z:0})?tile:'m')):tiles
    const cells=landings(M,board,u.id).filter(p=>!p.z&&!p.special)
    const possible=targets.filter(t=>cells.some(p=>d(t,p)<=rank.reach&&M.sight(s,p,t,mask)))
    if(possible.length){
      possible.sort((a,b)=>d(u,a)-d(u,b)||a.hp-b.hp||a.id-b.id)
      actors.push({k,id:u.id,targets:possible.map(t=>t.id)})
    }
  }
  return actors
}
export function predict(M,{proof,base,seats}){
  const g=open(proof.row.config),frames=[]
  try{
    assert.equal(g.s.rng=g.s.rng>>>0,base.combat)
    let first=true,remnant=false,frame
    for(const [offset,[seat,round,action]] of base.trace.entries()){
      if(round>30)break
      assert.equal(g.side,seat)
      assert.equal(g.s.round,round)
      if(!remnant&&!g.s.units.some(u=>!u.side&&u.type==='leader')){
        remnant=true
        g.remnantTurns[seat]++
      }
      if(first){
        frame=null
        if(!remnant&&round>=4){
          const v=g.view()
          v.config.seed=0
          const contact=local(M,v)
          frame={id:seats[seat].id,seat,round,offset,contact,after:null,end:null}
          frames.push(frame)
        }
      }
      if(action.kind==='end'&&!remnant&&frame){
        const v=g.view()
        v.config.seed=0
        frame.after=threats(M,v)
        frame.end=offset
      }
      g.act(action)
      first=action.kind==='end'||g.side!==seat
      if(first)remnant=false
    }
    return frames
  }finally{g.dispose()}
}
const count=(xs,f)=>xs.filter(f).length
export function label(frames,events){
  const rows=[]
  for(const {id,seat,round,offset,contact,after,end} of frames){
    const relevant=events.filter(e=>e.actor===seat||e.defender===seat)
    const cycle=relevant.filter(e=>e.offset>=offset&&e.round-round===Number(e.actor<seat))
    const first=!relevant.length||relevant[0].offset>=offset
    const row={id,seat,round,first,near:!!contact,exchange:cycle.length>0}
    if(after){
      const replies=cycle.filter(e=>e.defender===seat&&e.offset>end&&e.kind==='attack')
      const shots=replies.map(e=>{
        const t=after.find(a=>a.k===e.actor&&a.id===e.from.id)
        return {side:after.some(a=>a.k===e.actor),attacker:!!t,pair:t?.targets.includes(e.to.id)??false,
          nearest:t?.targets[0]===e.to.id,size:t?.targets.length??0}
      })
      const pairs=new Set(replies.map(e=>e.from.id+'/'+e.to.id))
      row.response={any:after.length>0,attacked:replies.length>0,shots,pairs:pairs.size,
        possibilities:after.reduce((s,t)=>s+t.targets.length,0),
        used:after.reduce((s,t)=>s+count(t.targets,id=>pairs.has(t.id+'/'+id)),0)}
    }
    rows.push(row)
  }
  return rows
}
function statistics(frames){
  const after=frames.filter(r=>r.response).map(r=>r.response)
  const shots=after.flatMap(r=>r.shots)
  const sum=k=>after.reduce((s,r)=>s+r[k],0)
  const table=(rows,a,b)=>({n:rows.length,positive:count(rows,t=>t[a]),actual:count(rows,t=>t[b]),
    hit:count(rows,t=>t[a]&&t[b])})
  return {start:table(frames,'near','exchange'),end:table(after,'any','attacked'),
    shots:shots.length,byLevel:Object.fromEntries(['side','attacker','pair','nearest'].map(k=>[k,count(shots,t=>t[k])])),
    alternatives:sum('possibilities'),used:sum('used'),pairs:sum('pairs')}
}
export function run(verify=false){
  const db=source(),M=runtime(),undo=installKnownForts(M)
  const plan={revision,source:db.key,rounds:[4,30]},key=digest(plan),dir=join(root,'training/mistvale/evolution/maneuver-contact',key)
  const sealed=verify||existsSync(join(dir,'summary.json'))
  write(dir,'plan',plan,sealed)
  try{
    const predictions=db.games.map(g=>predict(M,g))
    const file=join(dir,'predictions.json.gz')
    if(!sealed&&!existsSync(file))compress(file,predictions)
    const hash=digest(predictions)
    assert.equal(digest(packed(file)),hash)
    const events=packed(join(db.dir,'events.json.gz'))
    const receipt=read(join(db.dir,'summary.json'))
    assert.equal(receipt.key,db.key)
    assert.equal(digest(events),receipt.eventHash)
    const rows=predictions.flatMap((a,i)=>label(a,events[i]))
    const summary={key,hash,rows:digest(rows),maps:db.games.length,all:statistics(rows),
      beforeFirst:statistics(rows.filter(t=>t.first)),later:statistics(rows.filter(t=>!t.first))}
    write(dir,'rows',rows,sealed)
    write(dir,'summary',summary,sealed)
    console.log(JSON.stringify(summary))
    return summary
  }finally{undo()}
}
if(import.meta.main)run(process.argv.includes('--verify'))

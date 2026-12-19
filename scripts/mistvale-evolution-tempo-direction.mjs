// Read-only, paired sensitivity on sealed search games. Stop at the
// last attack in the four-turn horizon; never rerun either controller.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {open} from './mistvale-v138-ffa.mjs'
import {read,digest,save} from './mistvale-v13-auto-jobs.mjs'
import {root,version,packed} from './mistvale-evolution-jobs.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {target} from './mistvale-evolution-maneuver-intent-fit.mjs'
import {trainingBoards} from './mistvale-evolution-routing-boards.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {ledger,validate} from './mistvale-evolution-beacon-data.mjs'
import {location} from './mistvale-evolution-compass-muster-series.mjs'
import {folder as shared,proofOf} from './mistvale-evolution-beacon-harvest.mjs'
import {out as previous} from './mistvale-evolution-beacon-forecast.mjs'
const home=join(root,'training/mistvale/evolution')
const revision=version([import.meta.url,'mistvale-v138-ffa.mjs',...['routing-boards','maneuver-intent-fit',
  'beacon-data','beacon-harvest','beacon-forecast','rescue','known-forts','runtime'].map(k=>'mistvale-evolution-'+k+'.mjs')])
const get=(d,n)=>read(join(d,n+'.json'))
const count=(xs,f)=>xs.filter(f).length
const dir=join(home,'tempo-direction',revision)
const indices=[13,14,10,11]
const mark=p=>({id:p.id,x:p.x,y:p.y,z:p.z??0})
function write(d,n,value,verify){
  const file=join(d,n+'.json')
  if(verify||existsSync(file))assert.equal(digest(read(file)),digest(value))
  else save(file,value)
}
export function within(seat,actor,r,round){
  const t=1+r-round-Number(actor<seat)
  return seat!==actor&&t>=1&&t<=4
}
function extract(M,proof,game,decision){
  const {row:{seat,config,terrain,split}}=proof,{trace}=game
  const {round,offset}=decision
  assert.equal(split,'search')
  assert.equal(game.terrain,terrain)
  assert.equal(traceHash(trace),game.hash)
  const fire=([actor,r,a],j)=>j>=offset&&within(seat,actor,r,round)&&
    (a.kind==='attack'||a.kind==='skill'&&M.skills[a.skill]?.kind==='attack')
  const last=trace.findLastIndex(fire),shots=[]
  if(last<0)return shots
  const g=open(config)
  try{
    assert.equal(g.s.rng=g.s.rng>>>0,game.combat)
    let orphan=false
    for(let j=0;j<=last;j++){
      const [actor,r,action]=trace[j]
      assert.equal(actor,g.side);assert.equal(r,g.s.round)
      if(!orphan&&!g.s.units.some(u=>!u.side&&u.type==='leader')){orphan=true;g.remnantTurns[actor]++}
      if(fire(trace[j],j)){
        const u=g.s.units.find(t=>t.id===action.id),v=g.s.units.find(t=>t.id===action.target)
        assert.equal(u.side,0);assert.ok(v.side>0&&v.side<config.sides)
        shots.push({offset:j,round:r,actor,defender:(actor+v.side)%config.sides,from:mark(u),to:mark(v),action})
      }
      if(j===last)break
      g.act(action)
      if(g.side!==actor||action.kind==='end')orphan=false
    }
    return shots
  }finally{g.dispose()}
}
export function measure(shots,seat,actor,decision){
  const {round,offset}=decision
  const relevant=shots.filter(e=>e.actor===actor&&e.offset>=offset&&within(seat,actor,e.round,round))
  const us=relevant.filter(e=>e.defender===seat)
  const key=({round:r,defender,from,to,action})=>digest([r,defender,from,to,action])
  return {label:target(relevant,seat,actor,offset,round),n:relevant.length,our:us.length,
    first:relevant.length?key(relevant[0]):null,focus:us.length?key(us[0]):null,
    actions:relevant.length?digest(relevant.map(key)):null}
}
export function pair(shots,seat,players,decision){
  const incoming=shots.map(events=>events.find(e=>e.defender===seat)??null)
  const rival=actor=>shots.map(events=>measure(events,seat,actor,decision))
  const groups=[]
  for(let actor=0;actor<players;actor++)if(actor!==seat){
    const [a,b]=rival(actor)
    groups.push({actor,a,b})
  }
  return {incoming,groups}
}
function compare(shots,obs,seat,round){
  for(const [j,v] of [obs.a,obs.b].entries()){
    const q=shots[j].find(t=>t.defender===seat)
    assert.equal(!!q,!!v)
    if(!q)continue
    assert.deepEqual([q.from,q.to,q.actor,q.action.kind,1+q.round-round-Number(q.actor<seat)],
      [v.from,v.to,v.actor,v.kind,v.step])
  }
}
function source(index){
  assert.ok(indices.includes(index))
  const db=trainingBoards(index,{worker:true})
  const fresh=index===14,folder=fresh?join(shared,'14'):join(previous,String(index))
  const rows=get(folder,'rows'),receipt=get(folder,'summary')
  assert.equal(receipt.hash,digest(rows))
  let controls,checks
  if(fresh){
    assert.equal(get(folder,'verified').hash,digest(receipt))
    assert.equal(get(folder,'plan').source,db.hash)
    const earlier=join(home,'sentry-area','9225e6aed2f354167a6833016d83c72f3a784de5e416825a1a877d33d8726099','shared','7242641d8cd9daba5817628134f2f62af8f3887a0082b94f11226593c6fa6434')
    const events=get(earlier,'events')
    assert.equal(events.hash,digest(events.rows))
    assert.equal(events.summary,digest(receipt))
    checks=events.rows
  }else{
    const data=ledger(index),lineage=get(join(home,'compass','games',data.plan.base),'plan')
    assert.equal(digest(lineage),data.plan.base)
    const series=get(join(location,String(index)),'summary')
    assert.equal(digest(series),get(join(location,String(index)),'seal').key)
    assert.equal(series.source,data.plan.ledger)
    controls={parent:join(home,'council','games',lineage.source),trial:join(home,'compass','muster',series.key),data}
    checks=rows
  }
  const tasks=db.tasks.flatMap((t,j)=>{
    const rec=fresh?rows[j].policy:controls.data.rows[j]
    if(!rec.decision)return []
    const {i,seat,players}=t,name=i+'-'+seat+'.json.gz'
    assert.deepEqual([rec.i,rec.seat,rec.players],[i,seat,players])
    const proof=fresh?proofOf(db,t):db.load(t)
    let a,b
    if(fresh){
      const record=packed(join(folder,'games',name))
      assert.equal(record.link,rows[j].link)
      const spec=get(folder,'plan')
      assert.equal(digest(spec),receipt.key)
      assert.equal(record.link,digest([digest([receipt.key,spec.jobs[j]]),record.base,record.decisions,record.variants]))
      a=record.base;b=record.variants.muster
    }else{
      a=packed(join(controls.parent,'games',name)).data
      b=packed(join(controls.trial,'games',name)).data
    }
    assert.equal(a.hash,rec.base.hash);assert.equal(b.hash,rec.alternative.hash)
    const {round,offset}=rec.decision
    validate(a,b,seat,rec.decision)
    return [{i,seat,players,proof,a,b,decision:{round,offset}}]
  })
  assert.equal(tasks.length,checks.length)
  return {tasks,checks,seal:digest(receipt)}
}
export function recover(index,verify=false){
  const d=join(dir,String(index)),locked=verify||existsSync(join(d,'seal.json'))
  const {tasks,checks,seal}=source(index)
  const M=runtime(),undo=installKnownForts(M)
  try{
    const rows=tasks.map(({i,seat,players,proof,a,b,decision},j)=>{
      const check=checks[j]
      assert.deepEqual([i,seat,players,decision.round],[check.i,check.seat,check.players,check.round])
      const shots=[a,b].map(t=>extract(M,proof,t,decision))
      compare(shots,check,seat,decision.round)
      return {i,seat,index,players,terrain:proof.row.terrain,source:[a.hash,b.hash],
        decision,shots,...pair(shots,seat,players,decision)}
    })
    write(d,'rows',rows,locked)
    write(d,'seal',{revision,index,seal,hash:digest(rows)},locked)
    return rows
  }finally{undo()}
}
if(import.meta.main){
  const verify=process.argv.includes('--verify')
  for(const k of indices){
    const d=join(dir,String(k))
    if(!verify&&existsSync(join(d,'seal.json')))continue
    const rows=recover(k,verify)
    console.log(JSON.stringify({dir,index:k,n:rows.length}))
  }
}

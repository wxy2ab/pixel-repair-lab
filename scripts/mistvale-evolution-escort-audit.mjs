// Offline command-by-command replay. No controller, rollout, search or
// new opponent decision runs here. Reconstruct the real board in order.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {version,root,packed} from './mistvale-evolution-jobs.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {file} from './mistvale-evolution-lineup-games.mjs'
import {source,verify,stats} from './mistvale-evolution-escort-games.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'

const revision=version([import.meta.url,'mistvale-v138-ffa.mjs','mistvale-evolution-escort-games.mjs'])
const point=u=>u?[u.x,u.y,u.z??0]:null
const at=(s,id)=>s.units.find(u=>u.id===id&&u.hp>0)
const same=(u,p)=>!!u&&!!p&&u.x===p[0]&&u.y===p[1]&&(u.z??0)===p[2]
const role=M=>u=>u&&u.type!=='leader'&&['line','armor'].includes(M.formation(u))
const count=(xs,f)=>xs.filter(f).length
const sum=(xs,f)=>xs.reduce((n,t)=>n+Number(f(t)),0)
export const ownRound=(k,r,seat)=>k<seat?r-1:r
export const inside=(k,r,seat,start)=>start!==null&&ownRound(k,r,seat)>=start&&ownRound(k,r,seat)<start+5

// Missing rear ID is not a license to guess the nearest adjacent ally.
// In hold, "fire" can only be issued by the rear. wallStrike is ambiguous.
export function planned(events){
  const orders=events.filter(e=>e.escort)
  const pairs=[]
  const groups=Map.groupBy(orders,e=>e.round)
  for(const list of groups.values())for(const [i,e] of list.entries()){
    const shelter=e.stage==='screen'&&e.mode==='shelter'
    if(!shelter&&!['guard','wallGuard'].includes(e.stage))continue
    const prior=list[i-1]
    const explicit=!shelter&&prior?.stage===(e.stage==='guard'?'rear':'wallRear')&&prior.mode===e.mode&&
      prior.action.kind==='move'&&prior.offset+1===e.offset
    const fire=e.stage==='guard'?list.slice(i+1).find(t=>t.stage==='fire'):null
    if(explicit&&fire)assert.equal(prior.action.id,fire.action.id)
    const rear=explicit?prior.action.id:fire?.action.id??null
    assert.notEqual(rear,e.action.id)
    pairs.push({round:e.round,offset:e.offset,mode:e.mode,guard:e.action.id,rear,shelter,
      moved:explicit?prior.offset:null,aim:e.forecast.foe})
  }
  assert.equal(pairs.length,new Set(pairs.map(t=>t.round)).size)
  return pairs
}

// Include only actual initiating attacks at distance >=2. A Screen modifier
// is a damage adjustment, not a prevented hit. It applies once per attack,
// even when two allies are both eligible to cover the same target.
export function incoming(M,s,seat,k,a){
  if(k===seat||a.kind!=='attack')return
  const target=at(s,a.target)
  if(!target||!(target.side>0&&target.side<s.gold.length)||(k+target.side)%s.gold.length!==seat)return
  const shooter=at(s,a.id)
  if(!shooter||M.distance(shooter,target)<2)return
  const p=M.preview(s,a.id,a.target,a.attack)
  assert.ok(p,'Expected legal attack')
  if(p.attacker.magic)return
  const entry=p.attacker.tactics.filter(t=>t.label.en==='Screen')
  const guards=s.units.filter(u=>M.canScreen(shooter,target,u))
  assert.equal(entry.length,Number(guards.length>0))
  if(entry.length)assert.equal(entry[0].percent,-25)
  return {enemy:a.id,target:a.target,from:point(shooter),to:point(target),
    guards:guards.map(u=>u.id),screened:entry.length===1}
}
function formation(M,game,p){
  const s=game.view()
  const guard=at(s,p.guard),rear=at(s,p.rear)
  p.front=point(guard)
  p.back=point(rear)
  p.qualified=!!role(M)(guard)
  p.adjacent=!!guard&&!!rear&&M.distance(guard,rear)===1
  p.facing=!!p.aim&&p.adjacent&&M.canScreen({...p.aim,z:p.aim.z??0},rear,guard)
  p.visible=[]
  if(p.adjacent)for(const other of s.units){
    if(!other.side||other.hp<=0||!M.canScreen(other,rear,guard))continue
    if(M.stats(other).attacks.some(w=>!w.magic&&w.reach>=2&&M.inReach(s,other,rear,w.reach)))
      p.visible.push(other.id)
  }
}
export function settle(s,p){
  p.guardStayed=same(at(s,p.guard),p.front)
  p.held=p.adjacent&&p.guardStayed&&same(at(s,p.rear),p.back)
}

// Classify at the instant of the attack. Do not use the board after a
// lethal strike, or mix in an earlier formation from the preceding turn.
export function shotRole(M,s,pair,hit){
  if(!pair)return {rearReason:null,aimed:false,atGuard:false,paired:false,defended:false}
  const defended=hit.guards.includes(pair.guard),aimed=pair.rear===hit.target
  const atGuard=pair.guard===hit.target
  let rearReason=null
  if(aimed){
    const guard=at(s,pair.guard),rear=at(s,pair.rear)
    rearReason=defended?'screened':!guard?'absent':!role(M)(guard)?'ineligible':
      M.distance(rear,guard)!==1?'apart':'direction'
  }
  return {rearReason,aimed,atGuard,paired:defended&&aimed,defended}
}

export function replay(M,job,data,start){
  const {seat,config}=job.proof.row
  const game=open(config),s=game.s
  const events=new Map(data.events.map(e=>[e.offset,e]))
  const pairs=planned(data.events),guardAt=new Map(pairs.map(p=>[p.offset,p]))
  const placed=new Map(pairs.map(p=>[p.round,p]))
  const newUnits=new Map(),shots=[],orders=[]
  const actors=new Set(),active=new Set()
  try{
    s.rng=s.rng>>>0
    assert.equal(s.rng,data.combat)
    assert.equal(digest(M.mapOf(game.view()).tiles),data.terrain)
    for(const [i,[k,r,a]] of data.trace.entries()){
      assert.equal(game.side,k)
      assert.equal(s.round,r)
      const event=events.get(i)
      const spawning=event&&!event.escort&&['hireHero','recruit'].includes(a.kind)
      const first=spawning?s.nextId:null
      const within=inside(k,r,seat,start)
      const turn=ownRound(k,r,seat)
      const piece=newUnits.get(a.id)
      if(event){
        assert.equal(k,seat)
        assert.deepEqual(event.action,a)
        if(event.escort){
          assert.ok(within)
          orders.push({i,r,stage:event.stage,id:a.id??null,kind:a.kind,recruit:!!piece})
          if(piece)piece.directed.push(i)
        }
      }
      if(k===seat&&within){
        active.add(r)
        if(piece&&['move','attack','skill'].includes(a.kind))piece.active.push(i)
        if(a.kind==='move'&&piece)piece.moves.push(i)
        if(a.kind==='attack'||a.kind==='skill'&&M.skills[a.skill]?.kind==='attack')actors.add(a.id)
      }
      const hit=within?incoming(M,s,seat,k,a):null
      const roleAtFire=hit?shotRole(M,s,placed.get(turn),hit):null
      if(k===seat&&a.kind==='end'&&placed.has(r))settle(s,placed.get(r))
      const resolved=game.act(a)
      if(hit){
        const strikes=resolved.filter(v=>v.kind==='strike'&&v.id===a.id&&v.target===a.target)
        shots.push({...hit,i,r,k,turn,...roleAtFire,
          recruitGuard:hit.guards.some(id=>newUnits.has(id)),recruitTarget:newUnits.has(hit.target),
          strikes:strikes.length,landed:count(strikes,t=>t.damage>0),damage:sum(strikes,t=>t.damage)})
      }
      if(spawning){
        const born=s.units.filter(u=>u.id>=first&&!u.side)
        assert.equal(born.length,1)
        const [u]=born
        assert.equal(a.hero??a.type,a.hero?u.hero.id:u.type)
        assert.ok(!newUnits.has(u.id))
        newUnits.set(u.id,{id:u.id,birth:i,round:r,type:u.type,hero:a.hero??null,
          initial:M.formation(u),directed:[],moves:[],active:[]})
      }
      const pair=guardAt.get(i)
      if(pair){
        assert.equal(a.kind,'move')
        if(pair.shelter&&game.side===seat)
          pair.rear=s.units.find(u=>!u.side&&u.type==='leader'&&u.hp>0)?.id??null
        pair.guardNew=newUnits.has(pair.guard)
        pair.rearNew=newUnits.has(pair.rear)
        if(game.side===seat)formation(M,game,pair)
      }
    }
    const {remnantTurns,...end}=game.result()
    const {remnantTurns:unused,...actual}=data.result
    assert.deepEqual(end,actual)
    for(const p of pairs){
      const response=shots.filter(t=>t.turn===p.round)
      p.underFire=response.some(t=>t.aimed||t.atGuard)
      p.rearTargeted=response.some(t=>t.aimed)
      p.frontTargeted=response.some(t=>t.atGuard)
      p.directScreen=response.some(t=>t.paired)
    }
    return {hash:data.hash,turns:active.size,actors:actors.size,units:[...newUnits.values()],orders,pairs,shots}
  }finally{game.dispose()}
}
export function summarize(replays){
  const pairs=replays.flatMap(t=>t.pairs),shots=replays.flatMap(t=>t.shots)
  const units=replays.flatMap(t=>t.units),orders=replays.flatMap(t=>t.orders)
  return {games:replays.length,turns:sum(replays,t=>t.turns),orders:orders.length,
    intervened:count(replays,t=>t.orders.length>0),recruited:units.length,
    recruitsActive:count(units,u=>u.active.length),recruitsMoved:count(units,u=>u.moves.length),
    recruitsDirected:count(units,u=>u.directed.length),directedOrders:count(orders,o=>o.recruit),
    directedMoves:count(orders,o=>o.recruit&&o.kind==='move'),
    gamesDirecting:count(replays,t=>t.orders.some(o=>o.recruit)),
    guards:pairs.length,qualified:count(pairs,p=>p.qualified),explicit:count(pairs,p=>p.moved!==null),
    byMode:Object.fromEntries([...Map.groupBy(pairs,p=>p.mode)].map(([k,g])=>[k,{
      guards:g.length,known:count(g,p=>p.rear!==null),explicit:count(g,p=>p.moved!==null),
      adjacent:count(g,p=>p.adjacent),aimed:count(g,p=>p.facing),visible:count(g,p=>p.visible?.length),
      held:count(g,p=>p.held),checked:count(g,p=>p.held!==undefined),
      underFire:count(g,p=>p.underFire),rearTargeted:count(g,p=>p.rearTargeted),
      bothNew:count(g,p=>p.guardNew&&p.rearNew),paired:count(g,p=>p.directScreen)}])),
    rearMoves:count(orders,e=>['rear','wallRear'].includes(e.stage)),
    pairsHit:count(pairs,p=>p.underFire),rearTargeted:count(pairs,p=>p.rearTargeted),
    frontTargeted:count(pairs,p=>p.frontTargeted),pairsScreened:count(pairs,p=>p.directScreen),
    known:count(pairs,p=>p.rear!==null),adjacent:count(pairs,p=>p.adjacent),
    aimed:count(pairs,p=>p.facing),visible:count(pairs,p=>p.visible?.length),
    stayed:count(pairs,p=>p.guardStayed),held:count(pairs,p=>p.held),
    checked:count(pairs,p=>p.held!==undefined),newGuards:count(pairs,p=>p.guardNew),
    newRears:count(pairs,p=>p.rearNew),bothNew:count(pairs,p=>p.guardNew&&p.rearNew),
    exposed:count(replays,t=>t.shots.length),shots:shots.length,screened:count(shots,t=>t.screened),
    anyScreen:count(replays,t=>t.shots.some(s=>s.screened)),
    screenedByGuard:count(shots,t=>t.defended),atRear:count(shots,t=>t.aimed),atGuard:count(shots,t=>t.atGuard),
    rearReasons:Object.fromEntries(['screened','absent','ineligible','apart','direction']
      .map(k=>[k,count(shots,t=>t.rearReason===k)])),
    byPairedGuard:count(shots,t=>t.paired),byRecruit:count(shots,t=>t.recruitGuard),
    atRecruit:count(shots,t=>t.recruitTarget),strikes:sum(shots,t=>t.strikes),
    coveredStrikes:sum(shots,t=>t.screened?t.strikes:0),landed:sum(shots,t=>t.landed)}
}

export function inspect(M,db,j){
  const t=db.plan.tasks[j],record=db.records[j]
  const {data,link}=packed(file(db.dir,t))
  assert.equal(link,digest([digest([db.key,t]),data]))
  const evidence={...verify(record,data),link}
  const {start}=evidence
  const control=replay(M,record.job,record.control,start)
  const trial=start===null?control:replay(M,record.job,data,start)
  assert.equal(data.hash,trial.hash)
  assert.deepEqual(control.units.map(t=>[t.id,t.birth,t.type,t.hero]),
    trial.units.map(t=>[t.id,t.birth,t.type,t.hero]))
  return {evidence,trial,control}
}
export function aggregate(rows){
  const groups=[['all',rows],...Map.groupBy(rows,t=>t.evidence.mode)]
  return Object.fromEntries(groups.map(([name,g])=>{
    const used=g.filter(t=>t.evidence.start!==null)
    const control=summarize(used.map(t=>t.control)),trial=summarize(used.map(t=>t.trial))
    return [name,{games:g.length,triggered:used.length,control,trial,
      changed:count(used,t=>t.control.hash!==t.trial.hash),
      extraScreen:count(used,t=>t.trial.shots.filter(s=>s.screened).length>
        t.control.shots.filter(s=>s.screened).length),
      fewerScreen:count(used,t=>t.trial.shots.filter(s=>s.screened).length<
        t.control.shots.filter(s=>s.screened).length)}]
  }))
}

export function audit({sample=0,verify:checkOnly=false}={}){
  assert.ok(Number.isSafeInteger(sample)&&sample>=0)
  assert.ok(!(sample&&checkOnly))
  const M=runtime(),db=source()
  assert.deepEqual(db.plan,read(join(db.dir,'plan.json')))
  const sealed=sample?null:read(join(db.dir,'summary.json'))
  const entries=sample?null:read(join(db.dir,'rows.json'))
  if(!sample){
    assert.equal(sealed.key,db.key)
    assert.equal(sealed.hash,digest(entries))
    assert.equal(entries.length,db.records.length)
    assert.deepEqual(sealed.byMode,Object.fromEntries([...Map.groupBy(entries,t=>t.mode)]
      .map(([k,g])=>[k,stats(g)])))
  }
  const rows=[]
  for(const [j,t] of db.plan.tasks.entries()){
    if(sample&&!existsSync(file(db.dir,t)))continue
    const row=inspect(M,db,j)
    if(!sample)assert.deepEqual(row.evidence,entries[j])
    rows.push(row)
    if(sample&&rows.length===sample)break
    if(rows.length%10===0)console.log(rows.length+'/'+db.records.length)
  }
  const totals=aggregate(rows)
  if(sample){
    console.log(JSON.stringify({preview:true,completed:rows.length,stats:totals.all}))
    return {rows,totals}
  }
  const plan={revision,source:db.key,hash:sealed.hash,window:5}
  const key=digest(plan),dir=join(root,'training/mistvale/evolution/escort-audit',key)
  const summary={key,hash:digest(rows),totals}
  write(dir,'plan',plan,checkOnly)
  write(dir,'rows',rows,checkOnly)
  write(dir,'summary',summary,checkOnly)
  const saved=read(join(dir,'rows.json'))
  assert.equal(digest(read(join(dir,'plan.json'))),key)
  assert.equal(digest(saved),summary.hash)
  assert.deepEqual(saved.map(t=>t.evidence),entries)
  assert.deepEqual(aggregate(saved),totals)
  assert.deepEqual(read(join(dir,'summary.json')),summary)
  console.log(JSON.stringify({dir,hash:summary.hash,stats:totals.all}))
  return {rows,summary,key,dir}
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{verify:{type:'boolean'},sample:{type:'string'}}})
  audit({...v,sample:Number(v.sample??0)})
}

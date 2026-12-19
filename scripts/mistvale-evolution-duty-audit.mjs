// Offline audit of the three frozen duty cohorts. No player is asked for
// commands. Replay full boards for labels and a separate public observer
// view for tactical eligibility and current physical firing lines.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync,mkdirSync,writeFileSync} from 'node:fs'
import {parseArgs} from 'node:util'
import {workerData,isMainThread} from 'node:worker_threads'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {batch} from './mistvale-parallel.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {dir,setup,readGames,verified} from './mistvale-evolution-duty-games.mjs'
import {design,unpack,summary as hardSummary} from './mistvale-evolution-duty-hard.mjs'
import {watch} from './mistvale-evolution-rendezvous-screen.mjs'
import {sighting} from './mistvale-evolution-rendezvous-sight.mjs'
import {frontDesign,frontPredict} from './mistvale-evolution-rendezvous-front.mjs'
import {teamModel} from './mistvale-evolution-rendezvous-front-fit.mjs'
import {roster} from './mistvale-evolution-duty-roster.mjs'
import {landings,place} from './mistvale-evolution-contact-field.mjs'

const revision=version([import.meta.url,...['duty-games','duty-hard','duty-line','duty-roster',
  'duty-policy','contact-field','rendezvous-front','rendezvous-screen','known-forts'].map(
    s=>'mistvale-evolution-'+s+'.mjs')])
const tag='duty-audit/'+revision
function inputs(){
  const refs={},jobs=[]
  const hard=design('duty'),json=k=>read(join(hard.folder,k+'.json'))
  assert.deepEqual(hard.plan,json('plan'))
  const h=hard.all.map(job=>{
    const {data,row}=unpack(job)
    jobs.push({group:'hard',id:row.id,seat:row.seat,config:job.record.proof.row.config,
      data,link:row.link,win:row.result.win})
    return row
  })
  assert.deepEqual(json('rows'),h)
  assert.deepEqual(json('summary'),hardSummary(hard.id,h))
  refs.hard=digest(json('summary'))
  const model=teamModel()
  assert.deepEqual(model.seal,hard.plan.seal)
  for(const [split,index] of [['search',0],['dev',14]]){
    const {plan,summary,rows}=readGames(split,index),db=setup(split,index,true)
    const group=split+'-'+index
    assert.equal(db.key,summary.plan)
    assert.deepEqual(db.plan,plan)
    assert.deepEqual(plan.forecast,model.seal)
    refs[group]=digest(summary)
    for(const [k,t] of plan.tasks.entries()){
      const {data,row,proof}=verified(db,t)
      assert.deepEqual(row,rows[k])
      jobs.push({group,id:row.i+'/'+row.seat,seat:row.seat,config:proof.row.config,data,
        link:row.link,win:row.results.duty.win})
    }
  }
  return {jobs,refs}
}

// The same guard and rear health/role restrictions as linePlan, before
// ranking or clipping to the top 4/5. Hold is legal for a spent rear only.
function options(M,v,roles,gate){
  const s=M.v4Visible(v),map=M.mapOf(s),tiles=(map.layers?.[0]??map).tiles
  const by=new Map(roles.map(r=>[r.id,r])),us=s.units.filter(u=>!u.side&&u.hp>0&&
    !u.guard&&!u.transport&&!u.z&&u.type!=='leader')
  const ready=u=>!u.acted&&u.mp>0,job=u=>by.get(u.id)
  const walls=us.filter(u=>job(u).screen),bows=us.filter(u=>M.stats(u).reach>=2)
  const guards=walls.filter(u=>job(u).hpRatio>=.58)
  const guns=us.filter(u=>job(u).hpRatio>=.42&&job(u).role!=='recover'&&
    (bows.includes(u)||job(u).role==='burst'))
  const pair=(left,right)=>left.some(a=>right.some(b=>a!==b))
  const can=guards.filter(ready),move=guns.filter(ready)
  const result={shield:!!walls.length,ranged:!!bows.length,distinct:pair(walls,bows),
    eligible:pair(guards,guns),readyGuard:pair(can,guns),bothReady:pair(can,move),
    bothRangedReady:pair(can,move.filter(u=>bows.includes(u))),legalBoth:false,
    legalRangedBoth:false,adjacent:false,joinedByTwo:false}
  if(!result.readyGuard)return result
  const cache=new Map()
  function moves(u,view=s){
    if(view===s&&cache.has(u))return cache.get(u)
    const p=landings(M,view,u.id,{root:view===s}).filter(t=>!t.hold&&!t.z&&!t.special&&tiles[t.y][t.x]!=='w')
    if(view===s)cache.set(u,p)
    return p
  }
  // Two individually available orders at this exact turn end. For
  // non-triggered turns without a signal the policy would not enumerate
  // formations, so only check whether a pair can move independently.
  for(const b of can){
    if(!moves(b).length)continue
    for(const a of move){
      if(a===b||!moves(a).length)continue
      result.legalBoth=true
      if(bows.includes(a))result.legalRangedBoth=true
      if(result.legalRangedBoth)break
    }
    if(result.legalRangedBoth)break
  }
  if(!gate)return result
  for(const b of can){
    const fronts=moves(b)
    if(!fronts.length)continue
    for(const a of guns){
      if(a===b)continue
      if(fronts.some(q=>M.distance(q,a)===1))result.adjacent=true
      if(!ready(a))continue
      for(const p of moves(a)){
        const near=fronts.filter(q=>M.distance(p,q)===1)
        if(!near.length)continue
        // A path away from the new rear tile remains valid. Otherwise
        // recompute on the projected public board with the new blocker.
        if(near.every(q=>q.path.some(t=>M.distance(t,p)===0))&&
          !moves(b,place(s,a.id,p)).some(q=>near.some(w=>!M.distance(w,q))))continue
        result.joinedByTwo=result.adjacent=true
        return result
      }
    }
  }
  return result
}

function diagnostics(M,seat,model){
  const monitor=watch(),history=[],checks=[]
  let old=[],contact=false,active=false
  return {
    start(v){
      active=true
      if(monitor.start(v))contact=true
      history.push(sighting(M,v))
      if(history.length>3)history.shift()
    },
    attack(){contact=true},
    end(v,offset){
      if(!active)return
      active=false
      const round=v.round
      if(round>=2){
        const f=contact?null:frontPredict(model,frontDesign(history,seat))
        const signal=!!f&&f.chance>=.5&&f.zones[0].step>=3
        const gate=signal||contact
        old=roster(M,v,f,old)
        checks.push({offset,round,gate,signal,contact,...options(M,v,old,gate)})
      }
      monitor.end(v)
    },checks
  }
}

function publicLines(M,s,pair){
  const live=M.v4Visible(s),find=id=>live.units.find(u=>u.id===id)
  const a=find(pair.gun),b=find(pair.guard)
  if(!a||!b||M.distance(a,b)!==1)return []
  const candidates=live.units.filter(u=>u.side&&M.canScreen(u,a,b)&&
    M.stats(u).attacks.some(w=>!w.magic&&w.reach>=M.distance(u,a)))
  if(!candidates.length)return []
  const m=M.mapOf(live),{w,h,tiles}=m.layers?.[0]??m
  const mask=live.fog?Array.from({length:h},(_,y)=>Array.from({length:w},(_,x)=>
    M.explored(live,{x,y,z:0})?tiles[y][x]:'m')):tiles
  return candidates.filter(u=>M.sight(live,u,a,mask)).map(u=>u.id)
}

const offense=(M,c)=>c.kind==='attack'||c.kind==='skill'&&M.skills[c.skill].kind==='attack'
function state(M,s,p,foe){
  const rear=s.units.find(u=>u.id===p.gun),guard=s.units.find(u=>u.id===p.guard)
  const alive=!!(rear&&guard&&rear.hp>0&&guard.hp>0)
  const gap=alive?M.distance(rear,guard):null
  const aligned=alive&&M.canScreen(foe,rear,guard)
  const possible=aligned&&M.stats(foe).attacks.some(w=>!w.magic&&w.reach>=M.distance(foe,rear))&&
    M.sight(s,foe,rear)
  return {alive,gap,aligned,possible}
}

function clash(M,s,cmd,actor,seat,n){
  if(!offense(M,cmd))return null
  const initiated=seat===actor,attacker=s.units.find(u=>u.id===cmd.id),victim=s.units.find(u=>u.id===cmd.target)
  if(!initiated&&(victim.side+actor)%n!==seat)return null
  const own=initiated?attacker:victim,foe=initiated?victim:attacker
  return {own,foe,initiated}
}

function physical(M,s,cmd,engagement){
  if(cmd.kind!=='attack')return null
  const {own,foe,initiated}=engagement
  if(M.distance(own,foe)<2)return null
  const preview=M.preview(s,cmd.id,cmd.target,cmd.attack)
  const hit=initiated?preview.defender:preview.attacker
  if(!hit||hit.magic)return null
  const walls=s.units.filter(u=>M.canScreen(foe,own,u)).map(u=>u.id)
  assert.equal(hit.tactics.some(t=>t.label.en==='Screen'&&t.percent===-25),!!walls.length)
  return walls
}

export function replay(M,model,{group,id,seat,config,data,link,win}){
  const g=open(config),n=config.races.length
  const events=new Map(data.events.map(e=>[e.offset,e]))
  const unplayed=!data.events.length?diagnostics(M,seat,model):null
  const pairs=[],shots=[]
  let first=null,last=null,start=true,remnant=false,orders=0,aborted=0
  try{
    assert.equal(g.s.rng>>>0,data.combat)
    assert.equal(digest(M.mapOf(g.view()).tiles),data.terrain)
    for(const [offset,[actor,round,cmd]] of data.trace.entries()){
      const s=g.s,ours=actor===seat
      assert.equal(s.phase,'playing')
      assert.equal(g.side,actor)
      assert.equal(s.round,round)
      if(!remnant&&!s.units.some(u=>!u.side&&u.type==='leader')){
        g.remnantTurns[actor]++
        remnant=true
      }
      if(ours&&!remnant&&round<=24&&unplayed){
        if(start)unplayed.start(g.view())
        if(offense(M,cmd))unplayed.attack()
        if(cmd.kind==='end')unplayed.end(g.view(),offset)
      }
      if(ours&&pairs.length&&(start||cmd.kind==='end')){
        let view
        for(const p of pairs){
          if(start&&p.next===undefined){
            const u=s.units.find(v=>v.id===p.gun),b=s.units.find(v=>v.id===p.guard)
            p.next=u&&b?M.distance(u,b):null
          }
          if(!p.visible&&s.units.some(u=>u.id===p.gun)&&s.units.some(u=>u.id===p.guard)){
            view??=g.view()
            const sources=publicLines(M,view,p)
            if(sources.length)p.visible={offset,round,sources}
          }
        }
      }
      const event=events.get(offset)
      if(event){
        assert.ok(ours)
        orders++
        if(event.plan){
          const {gun,guard,actions}=event.plan
          const shield=s.units.find(u=>u.id===guard)
          assert.notEqual(gun,guard)
          assert.ok(['line','armor'].includes(M.formation(shield)))
          assert.ok(event.roles.find(t=>t.id===guard).screen)
          assert.deepEqual(actions[0],cmd)
          if(event.stage==='rear'&&events.get(offset+1)?.stage!=='guard')aborted++
        }
      }
      const encounter=clash(M,s,cmd,actor,seat,n)
      const walls=encounter?physical(M,s,cmd,encounter):null
      const clock=round-Number(actor<seat)
      if(encounter){
        const {own,foe}=encounter
        const hit={round,offset,clock,unit:own.id,foe:foe.id,ours,kind:cmd.kind}
        for(const p of pairs){
          const gun=p.gun===own.id,involved=gun||p.guard===own.id
          if(first&&(!involved||p.member&&(!gun||p.rear)))continue
          const record={...hit,step:clock-p.round+1,...state(M,s,p,foe)}
          if(!first)p.atFirst=record
          if(involved)p.member??=record
          if(gun)p.rear??=record
        }
        first??=hit
      }
      const resolved=g.act(cmd)
      if(walls){
        const {own,foe}=encounter
        const strikes=resolved.filter(t=>t.kind==='strike'&&t.id===foe.id&&t.target===own.id)
        if(strikes.length){
          const matched=pairs.filter(p=>p.gun===own.id)
          const providing=matched.filter(p=>walls.includes(p.guard))
          shots.push({offset,round,counter:ours,own:own.id,foe:foe.id,walls,
            paired:!!matched.length,planned:!!providing.length,
            recent:providing.some(p=>p.round===clock),latest:providing.includes(last),
            sole:!!providing.length&&walls.length===1,
            attempts:strikes.length,dealt:strikes.reduce((n,e)=>n+e.damage,0)})
        }
      }
      if(event?.stage==='guard'){
        const e=event.plan?event:events.get(offset-1)
        const {gun,guard,actions,front,rear,x,goals}=e.plan
        assert.equal(e.round,round)
        assert.deepEqual(actions.at(-1),cmd)
        const a=s.units.find(v=>v.id===gun),b=s.units.find(v=>v.id===guard)
        assert.equal(M.distance(a,b),1)
        assert.equal(M.distance(a,rear),0)
        assert.equal(M.distance(b,front),0)
        const facing=goals.map(goal=>M.canScreen({...goal.foe,z:0},a,b))
        last={gun,guard,offset,round,pre:!first,moved:!!x.moved,
          forecast:!!goals.length,facing:facing[0]??null,predictedCover:x.covered}
        last.sources=publicLines(M,g.view(),last)
        if(last.sources.length)last.visible={offset,round,sources:last.sources}
        pairs.push(last)
      }
      start=cmd.kind==='end'||g.side!==actor
      if(start)remnant=false
    }
    assert.equal(orders,data.events.length)
    assert.equal(pairs.length+aborted,data.events.filter(e=>e.plan).length)
    assert.notEqual(g.s.phase,'playing')
    assert.deepEqual(g.result(),data.result)
    return {group,id,seat,players:n,link,win,orders,first,pairs,aborted,shots,
      ...unplayed?{checks:unplayed.checks}:{}}
  }finally{g.dispose()}
}
if(workerData===tag){
  const M=runtime(),{model}=teamModel(),remove=installKnownForts(M)
  try{await batch(new URL(import.meta.url),tag,null,job=>replay(M,model,job))}
  catch(e){remove();throw e}
}

const count=(a,f)=>a.filter(f).length
const hist=(a,f)=>Object.fromEntries(Object.entries(Object.groupBy(a,f)).map(([k,v])=>[k,v.length]))
function status(a){
  const t=a.filter(Boolean)
  return {n:a.length,contact:t.length,alive:count(t,p=>p.alive),adjacent:count(t,p=>p.gap===1),
    apart:count(t,p=>p.alive&&p.gap!==1),aligned:count(t,p=>p.aligned),
    physical:count(t,p=>p.possible),steps:hist(t,p=>p.step)}
}
function available(rows){
  const out={}
  for(const field of ['shield','ranged','distinct','eligible','readyGuard','bothReady',
    'bothRangedReady','legalBoth','legalRangedBoth','adjacent','joinedByTwo']){
    out[field]=count(rows,a=>a.some(t=>t[field]))
  }
  return {seats:count(rows,a=>a.length),turns:rows.flat().length,...out}
}
function cause(checks){
  const any=k=>checks.some(t=>t[k])
  if(!checks.length)return 'noWindow'
  if(!any('shield'))return 'noShield'
  if(!any('eligible'))return 'noHealthyDistinctPair'
  const ready=checks.filter(t=>t.gate)
  if(!ready.length)return 'noSignalOrContact'
  if(!ready.some(t=>t.eligible))return 'noPairWhenGateOpens'
  if(!ready.some(t=>t.readyGuard))return 'shieldSpent'
  if(!ready.some(t=>t.adjacent))return 'noSafeAdjacentPair'
  return 'laterSelectionOrTacticalVeto'
}
function tally(shots){
  const details=rows=>({commands:rows.length,attack:count(rows,t=>!t.counter),counter:count(rows,t=>t.counter),
    strikes:rows.reduce((s,t)=>s+t.attempts,0),damage:rows.reduce((s,t)=>s+t.dealt,0)})
  return {physical:details(shots),screen:details(shots.filter(t=>t.walls.length)),
    atPairedRear:details(shots.filter(t=>t.paired)),
    anyShieldForRear:details(shots.filter(t=>t.paired&&t.walls.length)),
    planned:details(shots.filter(t=>t.planned)),onlyProvider:details(shots.filter(t=>t.sole)),
    latest:details(shots.filter(t=>t.latest)),firstCycle:details(shots.filter(t=>t.recent))}
}

export function summarize(rows){
  const changed=rows.filter(r=>r.orders),set=rows.filter(r=>r.pairs.length)
  const misses=rows.filter(r=>!r.orders),checks=misses.map(r=>r.checks)
  const all=set.flatMap(t=>t.pairs),earliest=set.map(r=>r.pairs[0])
  const before=set.map(r=>r.pairs.filter(t=>t.atFirst)).filter(a=>a.length)
  const byGameBefore=before.map(a=>a[0].atFirst)
  const gate=checks.map(a=>a.filter(p=>p.gate))
  return {seats:rows.length,wins:count(rows,t=>t.win),changed:changed.length,formed:set.length,
    firstFight:count(rows,r=>r.first),preNoFight:count(set,r=>!r.first),
    firstFormationBefore:before.length,firstFormationAfter:count(earliest,t=>!t.pre),
    firstAtBattle:status(byGameBefore),latestAtBattle:status(before.map(a=>a.at(-1).atFirst)),
    anyAdjacentAtBattle:count(before,a=>a.some(t=>t.atFirst.gap===1)),
    firstAtMember:status(earliest.map(t=>t.member)),firstAtRear:status(earliest.map(t=>t.rear)),
    pairs:all.length,forecast:count(all,t=>t.forecast),facing:count(all,t=>t.facing),rearMoved:count(all,t=>t.moved),
    before:count(all,t=>t.atFirst),after:count(all,t=>!t.pre),
    nextOwnTurn:count(all,t=>t.next!==undefined),nextStillAdjacent:count(all,t=>t.next===1),
    immediateVisible:count(all,t=>t.sources.length),everVisible:count(all,t=>t.visible),
    gamesVisible:count(set,r=>r.pairs.some(p=>p.visible)),gamesImmediate:count(set,r=>r.pairs.some(p=>p.sources.length)),
    allAtBattle:status(all.filter(t=>t.pre).map(t=>t.atFirst)),
    allAtMember:status(all.map(t=>t.member)),allAtRear:status(all.map(t=>t.rear)),
    aborted:rows.reduce((s,t)=>s+t.aborted,0),
    shots:tally(rows.flatMap(r=>r.shots)),changedShots:tally(changed.flatMap(r=>r.shots)),
    gamesPlanned:count(rows,r=>r.shots.some(s=>s.planned)),
    gamesWithScreen:count(rows,r=>r.shots.some(s=>s.walls.length)),
    missed:{n:misses.length,all:available(checks),gate:available(gate),
      signal:available(checks.map(a=>a.filter(t=>t.signal))),
      contact:available(checks.map(a=>a.filter(t=>t.contact))),
      cause:hist(checks,cause)}}
}

const method={
  audit:'Descriptive replay only. Every archived command including other seats is re-applied. Full final state and source links checked. No AI moves generated.',
  unit:'A seat is one observed game. A pair is a completed guard move and the planned rear, repeated orders included. A pair remains traceable by the same two IDs even if later reassigned. Pair counts are not independent.',
  clock:'Contact is an ordinary attack or offensive skill involving the seat as actor or primary defender. Neutral encounters, friendly skills and incidental splash are excluded. Before and after use command offsets. Steps count observer cycles, one includes replies before the next observer turn.',
  survival:'AtBattle is just before the first contact of this seat. AtMember and AtRear use the next contact involving either assigned member or the gun respectively, after formation. alive counts both, adjacent requires distance one, aligned requires M.canScreen against this foe, physical additionally requires a stationary physical weapon in range with line of sight. These are retrospective labels.',
  sight:'Visible uses M.v4Visible immediately after assignment and on later turn starts and ends. A known clear ray to the rear, physical reach and M.canScreen from this guard are required. Enemy choices and activity are not assumed.',
  screen:'One incoming physical ranged exchange per command, including counterstrikes against the observer. Count a Screen only if preview has the -25 tactic and at least one strike actually resolves, misses included. The planned guard must itself satisfy M.canScreen. Multiple providers and repeated assignments count once. latest restricts to the most recently assigned pair, firstCycle to before next observer turn. Actual damage includes no counterfactual estimate.',
  missed:'Only unchanged seats. Examine end orders at rounds 2-24 with living commander. Gate uses original public health watch, own attacks and the frozen three-frame prediction (chance >= .5, step >= 3). Each field is a number of seats with at least one such turn, not necessarily the same turn across fields.',
  supply:'Distinct healthy guard is armor or line with >=58% HP. Healthy rear has native weapon reach >=2 or burst role, >=42% HP and no recovery duty. Exclude lord, garrison, transport and other layers. Ready requires unspent and positive MP. legalBoth checks independent legal moves on known non-special dry cells, legalRangedBoth additionally requires a ranged weapon. Only at gate: adjacent permits rear to hold, joinedByTwo requires both to move and the guard to reach an adjacent tile after the rear moves. Before ranking, safety, forecast and score gates. Counts reflect observed choices without inferring that another policy would win.'
}
export async function audit({verify=false,threads=2}={}){
  assert.ok([1,2].includes(threads))
  const {refs,jobs}=inputs()
  assert.equal(jobs.length,285)
  const key=digest({revision,refs,method}),folder=join(dir,'audit',key),file=join(folder,'summary.json')
  const rows=await batch(new URL(import.meta.url),tag,jobs,null,threads)
  const groups={}
  for(const [group,list] of Map.groupBy(rows,r=>r.group)){
    assert.equal(new Set(list.map(r=>r.id)).size,list.length)
    const stats=groups[group]=summarize(list)
    console.log(group,JSON.stringify({n:stats.seats,formed:stats.formed,
      first:stats.firstAtBattle,shots:stats.shots.planned,missed:stats.missed.cause}))
  }
  const result={key,revision,refs,method,groups,rows}
  if(!verify&&!existsSync(file)){
    mkdirSync(folder,{recursive:true})
    writeFileSync(file,JSON.stringify(result)+'\n',{encoding:'utf8',flag:'wx'})
  }
  assert.equal(digest(read(file)),digest(result))
  return {file,key}
}
if(isMainThread&&import.meta.main){
  const {values:v}=parseArgs({options:{verify:{type:'boolean'},threads:{type:'string',default:'2'}}})
  console.log(JSON.stringify(await audit({verify:v.verify,threads:Number(v.threads)})))
}

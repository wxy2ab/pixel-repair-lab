// Post-hoc diagnosis only. Read closed development traces, never fit a
// model or export seat-level examples, labels, seeds or policy inputs.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {M} from './mistvale-free-for-all.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {get,home,verified} from './mistvale-evolution-cairn-arena.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'

import {observer} from './mistvale-evolution-cairn-public.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {publicField} from './mistvale-evolution-detach-lanes.mjs'
import {approach,modes} from './mistvale-evolution-sally-chance.mjs'
import {heading} from './mistvale-evolution-sally-strike.mjs'

// Instantaneous availability only. Never apply a suggested order. Recheck
// the existing planner from the same public observation that first reveals
// a leader, without retaining the engine state or using a hidden target.
function opportunity(g){
  const undo=installKnownForts(M),mask=observer(M)
  try{
    const live=g.view()
    live.config.seed=0
    const turn=mask.wrap(()=>({next:v=>{
      const s=M.v4Visible(v),field=publicField(M,s),q={...modes.raider,blind:0}
      const choices=heading(M,M.v7Context(s)),top=choices.slice(0,3).filter(o=>o.t.lord)
      const more=choices.filter(o=>o.t.lord).slice(0,3)
      const offer=({u,t})=>!!approach(M,s,u,t,field,q,0,false)
      return {top:top.length>0,visible:more.length>0,planned:top.some(offer),onlyVisible:more.some(offer),
        funds:M.v11Orders.funds(s),inWindow:s.round>=q.start&&s.round<=14}
    }}))(live)
    return turn.next(live)
  }finally{mask.close();undo()}
}
function loadout(s,u,t,a){
  const weapon=M.stats(u).attacks[a.attack??0],f=M.forecast(s,u,t,weapon)
  const odds=M.exchangeOdds(u,t,f)
  return {prism:u.gear==='prism',boots:u.gear==='boots',flurry:u.training?.skill==='flurry',
    hawkbrew:u.tonic?.item==='hawkbrew',funds:M.v11Orders.funds(s),hp:t.hp,
    aim:f.attacker.chance,damage:f.attacker.damage,strikes:f.attacker.strikes,
    predictedKill:odds.kill,predictedDamage:odds.dealt}
}
function firstEngagement(items){
  const attempts=items.filter(t=>t.attacks.length).map(t=>{
    const a=t.attacks[0],turn=t.turns.find(q=>q.start===a.start)
    return {...a,gear:a.gear,won:t.win,ready:turn.initial.cash,hornInTurn:turn.orders.horn>0,
      initialKnown:turn.initial.lords>0,closed:t.kills.some(b=>b.r===a.r&&b.seat===a.victim)}
  })
  const probes=items.map(t=>t.probe).filter(Boolean),window=probes.filter(q=>q.inWindow)
  const fired=items.filter(t=>t.sally?.length)
  const surprise=items.filter(t=>t.danger[0]?.unseen)
  const profile=g=>({n:g.length,finish:count(g,t=>t.closed),win:count(g,t=>t.won),horn:count(g,t=>t.hornInTurn),
    wind:count(g,t=>t.wind),windDoses:avg(g,t=>t.windDoses),seenAtStart:count(g,t=>t.initialKnown),
    fundsAtStart:avg(g,t=>t.ready),fundsWhenAttacking:avg(g,t=>t.gear.funds),
    boots:count(g,t=>t.gear.boots),prism:count(g,t=>t.gear.prism),flurry:count(g,t=>t.gear.flurry),
    hawkbrew:count(g,t=>t.gear.hawkbrew),targetHP:avg(g,t=>t.gear.hp),aim:avg(g,t=>t.gear.aim),
    damage:avg(g,t=>t.gear.damage),strikes:avg(g,t=>t.gear.strikes),predictedDamage:avg(g,t=>t.gear.predictedDamage),
    predictedKill:avg(g,t=>t.gear.predictedKill),actualDamage:avg(g,t=>t.damage),oneShot:count(g,t=>t.kill)})
  return {first:profile(attempts),firstComplete:profile(attempts.filter(t=>t.closed)),firstMiss:profile(attempts.filter(t=>!t.closed)),
    surprise:surprise.length,previouslySpotted:count(surprise,t=>t.danger[0].prior),
    midTurnSight:probes.length,inWindow:window.length,
    readyArcher:count(window,t=>t.visible),visibleInTop:count(window,t=>t.top),
    plan:count(window,t=>t.planned),planAfterFiltering:count(window,t=>t.onlyVisible),
    sightFunds:avg(window,t=>t.funds),sally:{games:fired.length,commands:sum(fired,t=>t.sally.length),
      shots:sum(fired,t=>count(t.sally,v=>v.reason==='strike'))}}
}

const ids={league:'bbcb9c592f3b53896ba81fef0db94454a15e1ba719dda63f47c6f4f52ad66c8e',
  compare:'645efcd1c1d267ca08f7e671b5971379c62358b517d45fb7408029e64fff4527'}
const revision=version([import.meta.url,'mistvale-free-for-all.mjs','mistvale-v138-ffa.mjs','../games/mistvale/fog.js'])
const arms=['base','fort','shield','keep']
const sum=(xs,f)=>xs.reduce((n,x)=>n+Number(f(x)),0)
const decimal=x=>Number.isFinite(x)?+x.toFixed(3):null
const avg=(xs,f)=>decimal(sum(xs,f)/xs.length)
const count=(xs,f)=>xs.filter(f).length
const oneOf=(v,keys)=>keys.includes(v)
const wind=['elixir','tailwind'],horn=['skyhorn','hourglass'],aim=['hawkbrew']
function data(name){
  const key=ids[name],dir=join(home,name,key),plan=get(dir,'plan')
  const rows=get(dir,'rows'),s=get(dir,'summary')
  assert.deepEqual([digest(plan),plan.split,s.key,s.hash,rows.length],[key,'dev',key,digest(rows),432])
  return {key,dir,plan,rows}
}
function snapshots(g){
  const s=g.s,r=s.round,ours=s.units.filter(u=>!u.side),chief=ours.find(t=>t.type==='leader')
  const visible=s.units.filter(t=>t.side&&M.explored(s,t))
  const cash=M.v11Orders.funds(s)
  const bag=k=>sum(k,id=>s.bag[id]??0)
  return {r,cash,gold:s.gold[0],buildings:M.ecoCount(s,0),army:ours.length,
    hp:chief.hp,bodyguards:count(ours,t=>t!==chief&&M.distance(t,chief)<=1),
    troops:sum(ours,u=>u.hp),known:visible.length,lords:count(visible,t=>t.type==='leader'),
    wind:bag(wind),horn:bag(horn),aim:bag(aim),
    area:s.fog?100*count([...s.fog[0]],c=>c==='0')/s.fog[0].length:100}
}
function stats(){
  return {wind:0,horn:0,aim:0,potion:0,make:0,rally:0,recruit:0,hero:0,build:0,upgrade:0,
    train:0,move:0,attacks:0,lordHits:0,spell:0}
}
function action(c,a,leader){
  if(a.kind==='use'){
    if(oneOf(a.item,wind))c.wind++
    if(oneOf(a.item,horn))c.horn++
    if(oneOf(a.item,aim))c.aim++
    if(a.item==='potion')c.potion++
  }else if(a.kind==='economy'){
    if(a.op==='craft')c.make++
    if(a.op==='build')c.build++
    if(a.op==='upgrade')c.upgrade++
    if(a.op==='train')c.train++
  }else if(a.kind==='skill'){
    if(a.skill==='rally')c.rally++
    if(leader)c.spell++
  }else if(a.kind==='hireHero')c.hero++
  else if(a.kind==='recruit')c.recruit++
  else if(a.kind==='move')c.move++
  else if(a.kind==='attack'){
    c.attacks++
    if(leader)c.lordHits++
  }
}
function log(k){
  return {k,turns:[],orders:stats(),early:stats(),attacks:[],danger:[],kills:[],
    endView:new Set(),history:new Set(),seen:new Map(),lost:0,reacquired:0,firstSeen:null,down:null}
}
function assess(game,map,probe=null){
  const g=open(map.config),s=g.s
  const notes=map.seats.map(log),byID=new Map(s.units.filter(u=>u.type==='leader').map(t=>[t.id,t.side]))
  assert.equal(byID.size,notes.length)
  const deaths=[]
  let active=null
  try{
    assert.equal(s.rng=s.rng>>>0,game.data.combat)
    assert.equal(digest(M.mapOf(g.view()).tiles),game.data.terrain)
    assert.equal(traceHash(game.data.trace),game.data.hash)
    for(const [i,[k,r,a]] of game.data.trace.entries()){
      assert.ok(k===g.side&&r===s.round)
      const me=notes[k]
      if(!active){
        active={k,r,start:i,initial:snapshots(g),orders:stats(),uses:new Map(),ends:[],targets:new Set()}
        me.turns.push(active)
      }
      const turn=active
      assert.ok(turn.k===k&&turn.r===r)
      // Sight history reads only the currently acting side's revealed
      // cells. IDs that disappear from that view are not assumed dead.
      if(i===turn.start||s.fog&&s.fog!==turn.fog){
        const here=new Set()
        for(const t of s.units){
          if(t.side&&M.explored(s,t))me.history.add(t.id)
          if(t.side&&t.type==='leader'&&M.explored(s,t)){
            here.add(t.id)
            if(!me.firstSeen&&k===probe&&i!==turn.start)me.probe=opportunity(g)
            me.firstSeen??={i,r,atStart:i===turn.start}
            if(me.seen.get(t.id)?.missing)me.reacquired++
            me.seen.set(t.id,{x:t.x,y:t.y,r,missing:false})
          }
        }
        for(const [id,obs] of me.seen)if(!here.has(id)&&!obs.missing){
          obs.missing=true
          me.lost++
        }
        turn.fog=s.fog
      }
      if(a.kind==='end'){
        me.endView=new Set(s.units.filter(t=>t.side&&M.explored(s,t)).map(t=>t.id))
        turn.end=snapshots(g)
      }
      const victim=byID.get(a.target),foe=victim!==undefined&&victim!==k
      for(const c of [me.orders,turn.orders,...(r<=6?[me.early]:[])])action(c,a,foe)
      if(a.kind==='use')turn.uses.set(a.id,[...(turn.uses.get(a.id)??[]),a.item])
      let attack
      if(a.kind==='attack'&&foe){
        const u=s.units.find(t=>t.id===a.id),target=s.units.find(t=>t.id===a.target)
        assert.ok(u&&target&&M.explored(s,target))
        const prep=turn.uses.get(a.id)??[]
        attack={i,r,k,victim,gear:loadout(s,u,target,a),prior:notes[victim].history.has(u.id),windDoses:count(prep,t=>wind.includes(t)),start:turn.start,pre:target.hp,range:M.distance(u,target),type:u.type,
          wind:prep.some(t=>wind.includes(t)),horn:prep.some(t=>horn.includes(t)),aim:prep.some(t=>aim.includes(t)),
          unseen:!notes[victim].endView.has(u.id),firstTurn:!turn.targets.has(a.target),
          sinceSeen:r-me.firstSeen.r}
        turn.targets.add(a.target)
        me.attacks.push(attack)
        notes[victim].danger.push(attack)
      }
      const events=g.act(a)
      assert.ok(events)
      if(attack){
        const t=s.units.find(t=>t.id===a.target)
        attack.damage=attack.pre-(t?.hp??0)
        attack.kill=!t
      }
      for(const [id,seat] of byID){
        if(notes[seat].down||s.units.some(t=>t.id===id))continue
        const struck=events.find(t=>t.target===id&&['strike','skill'].includes(t.kind)&&t.hp===0)
        const killer=k!==seat&&['attack','skill'].includes(a.kind)&&(a.target===id||struck)?k:null
        const death={i,killer,seat,r,kind:a.kind,direct:!!attack&&attack.victim===seat,previous:deaths.length}
        notes[seat].down=death
        deaths.push(death)
        if(killer!==null){
          const after=s.phase==='playing'&&g.side===k?snapshots(g):null
          me.kills.push({...death,after,post:stats()})
        }
      }
      if(me.kills.length){
        const first=me.kills[0]
        if(i>first.i&&r===first.r)action(first.post,a,foe)
      }
      if(g.side!==k||a.kind==='end'||s.phase!=='playing'){
        delete active.fog
        active=null
      }
    }
    const result=g.result()
    assert.deepEqual(result,game.data.result)
    for(const t of notes){
      assert.equal(t.down?.r??null,result.outAt[t.k])
      t.win=result.winner===t.k
      t.firstDown=deaths[0]?.seat===t.k
      t.firstKill=deaths[0]?.killer===t.k
      t.soleKill=deaths[0]?.killer===t.k&&t.kills.length===1
      t.losses=result.losses[t.k]
      t.rounds=result.rounds
      t.aloneBeforeCity=t.kills.length>0&&t.kills.at(-1).previous===notes.length-2
    }
    return notes
  }finally{g.dispose()}
}

function collect(limit=Infinity){
  const league=data('league'),compare=data('compare')
  assert.deepEqual([league.plan.baseline,compare.plan.origin,compare.plan.input],
    ['V13.12',league.key,digest(league.rows)])
  const maps=league.plan.maps.filter(t=>t.players>=3&&oneOf(t.config.fog,['off','all'])).slice(0,limit)
  const result=[]
  let games=0
  for(const map of maps){
    const {i,players,config,seats}=map
    assert.ok(config.seed>=0x80000000&&config.seed<0xc0000000)
    const original=verified(league.dir,league.key,map,null,'base')
    const control=assess(original.one,map)
    games++
    for(const seat of seats){
      const row=compare.rows.find(t=>t.i===i&&t.seat===seat)
      const before=league.rows.find(t=>t.i===i&&t.seat===seat)
      const out={i,seat,players,fog:config.fog,mode:config.mode,size:config.size,richness:config.richness,race:config.races[seat],arms:{}}
      for(const arm of arms){
        const db=oneOf(arm,['base','shield'])?league:compare
        const rec=arm==='base'?original:verified(db.dir,db.key,map,seat,arm)
        assert.equal(rec.link,row.links[arm])
        if(db===league)assert.equal(rec.link,before.links[arm])
        const one=rec.one
        assert.equal(one.data.combat,original.one.data.combat)
        assert.deepEqual(one.data.repairs,[])
        assert.deepEqual(terminal(one.data,seat),row.results[arm])
        const group=arm==='base'?control:assess(one,map,arm==='fort'?seat:null)
        if(arm!=='base')games++
        const me=group[seat]
        me.sally=one.observations.map(t=>t.value).filter(v=>v.stage==='sally')
        me.sameKeep=row.results.keep.hash===row.results[arm].hash
        out.arms[arm]={me,enemies:group.filter(t=>t!==me)}
      }
      result.push(out)
    }
    if(result.length%30<=3)console.log(i,result.length,games)
  }
  return {games,rows:result}
}

function brief(items){
  const n=items.length
  function averages(rows){
    if(!rows.length)return null
    return {n:rows.length,...Object.fromEntries(Object.keys(rows[0]).map(k=>[k,avg(rows,t=>t[k])]))}
  }
  const assaults=items.filter(t=>t.attacks.length),received=items.filter(t=>t.danger.length)
  const struck=items.filter(t=>t.down),first=items.filter(t=>t.firstKill),slain=items.filter(t=>t.kills.length)
  const opportunities=items.flatMap(t=>t.attacks.filter(a=>a.firstTurn).map(a=>{
    const turn=t.turns.find(q=>q.start===a.start)
    return {a,turn,won:t.win,killed:t.kills.some(b=>b.r===a.r&&b.seat===a.victim)}
  }))
  const seen=items.filter(t=>t.firstSeen)
  const fired=seen.filter(t=>t.attacks[0]?.r===t.firstSeen.r)
  const ready=items.filter(t=>t.turns.some(q=>q.r===6)).map(t=>t.turns.find(q=>q.r===6).initial)
  const middle=items.filter(t=>t.turns.some(q=>q.r===8)).map(t=>t.turns.find(q=>q.r===8).initial)
  const after=first.filter(t=>t.kills[0].after)
  const next=after.flatMap(t=>{
    const q=t.turns.find(q=>q.r>t.kills[0].r)
    return q?[{t,q}]:[]
  })
  const exposed=received.filter(t=>t.danger[0].unseen)
  const neither=items.filter(t=>!t.attacks.length&&!t.danger.length)
  const ours=assaults.filter(t=>t.attacks[0].i<(t.danger[0]?.i??Infinity))
  const enemy=received.filter(t=>t.danger[0].i<(t.attacks[0]?.i??Infinity))
  const finished=t=>t.kills.some(b=>b.r===t.attacks[0].r&&b.seat===t.attacks[0].victim)
  const beforeSight=struck.filter(t=>!t.firstSeen)
  const won=t=>t.win
  const pair=xs=>[xs.length,count(xs,won)]
  const use=(xs,f)=>sum(xs,f)
  return {
    n,wins:count(items,won),firstOut:count(items,t=>t.firstDown),eliminated:struck.length,deadOnAttack:count(struck,t=>t.down.direct),
    meanDeath:avg(struck,t=>t.down.r),meanLoss:avg(items,t=>t.losses),eliminatedBeforeSight:beforeSight.length,
    sight:{any:pair(seen),r:avg(seen,t=>t.firstSeen.r),atStart:count(seen,t=>t.firstSeen.atStart),
      by6:count(seen,t=>t.firstSeen.r<=6),by8:count(seen,t=>t.firstSeen.r<=8),strikeSameRound:pair(fired),
      sameRoundKill:count(fired,finished),reacquired:count(items,t=>t.reacquired),reacquisitions:sum(items,t=>t.reacquired)},
    priority:{ours:pair(ours),enemy:pair(enemy),neither:pair(neither),attackBy8:count(assaults,t=>t.attacks[0].r<=8),
      receivedBy8:count(received,t=>t.danger[0].r<=8),deadNeverAttacked:count(struck,t=>!t.attacks.length)},
    offense:{initiators:pair(assaults),r:avg(assaults,t=>t.attacks[0].r),firstTargetDead:count(assaults,finished),
      fired:sum(items,t=>t.attacks.length),directKills:sum(items,t=>count(t.attacks,a=>a.kill)),
      kills:sum(items,t=>t.kills.length),killers:pair(slain),episodes:opportunities.length,
      targetDead:count(opportunities,t=>t.killed),fromUnseen:count(opportunities,t=>t.a.unseen),
      windOnFirst:count(opportunities,t=>t.a.wind),aimOnFirst:count(opportunities,t=>t.a.aim),
      hornInTurn:count(opportunities,t=>t.turn.orders.horn>0),distance:avg(opportunities,t=>t.a.range),
      fundsAtStart:avg(opportunities,t=>t.turn.initial.cash),initialKnown:count(opportunities,t=>t.turn.initial.lords>0)},
    defense:{targets:pair(received),incoming:sum(items,t=>t.danger.length),r:avg(received,t=>t.danger[0].r),
      exposed:pair(exposed),deadFirstRound:count(received,t=>t.down?.r===t.danger[0].r),
      unseenDeadFirstRound:count(exposed,t=>t.down?.r===t.danger[0].r),
      noReply:count(received,t=>t.down&&!t.turns.some(turn=>turn.start>t.danger[0].i)),
      incomingWind:count(received,t=>t.danger[0].wind),incomingAim:count(received,t=>t.danger[0].aim)},
    afterFirstKill:{first:pair(first),after:averages(after.map(t=>t.kills[0].after)),
      additional:count(first,t=>t.kills.length>=2),additionalSameTurn:count(first,t=>t.kills[1]?.r===t.kills[0].r),
      noTurnBeforeDeath:count(after,t=>t.down&&!t.turns.some(q=>q.start>t.kills[0].i)),
      post:averages(after.map(t=>t.kills[0].post)),next:averages(next.map(t=>t.q.initial)),
      nextOrders:averages(next.map(t=>t.q.orders)),nextAttacked:count(next,t=>t.q.orders.lordHits>0),
      nextSight:count(next,t=>t.q.initial.lords>0),nextUnderAttack:count(next,t=>t.t.danger.some(d=>d.i>t.t.kills[0].i&&d.i<t.q.start))},
    supplies:{orders:averages(items.map(t=>t.orders)),early:averages(items.map(t=>t.early)),
      uses:{wind:use(items,t=>t.orders.wind),horn:use(items,t=>t.orders.horn),aim:use(items,t=>t.orders.aim)}},
    r6:averages(ready),r8:averages(middle)
  }
}
function study(rows,arm){
  const m=rows.map(t=>t.arms[arm].me)
  const by=key=>Object.fromEntries(Object.entries(Object.groupBy(rows,t=>t[key])).map(([k,g])=>{
    const f=t=>t.arms[arm].me
    return [k,{n:g.length,base:count(g,t=>t.arms.base.me.win),wins:count(g,t=>f(t).win),
      firstKill:count(g,t=>f(t).firstKill),firstOut:count(g,t=>f(t).firstDown),
      initiated:count(g,t=>f(t).attacks[0]?.i<(f(t).danger[0]?.i??Infinity))}]
  }))
  return {self:brief(m),contact:firstEngagement(m),sameKeep:count(m,t=>t.sameKeep),
    gainVsKeep:count(rows,t=>t.arms[arm].me.win&&!t.arms.keep.me.win),
    lostVsKeep:count(rows,t=>!t.arms[arm].me.win&&t.arms.keep.me.win),rivals:brief(rows.flatMap(t=>t.arms[arm].enemies)),
    gained:count(rows,t=>!t.arms.base.me.win&&t.arms[arm].me.win),
    lost:count(rows,t=>t.arms.base.me.win&&!t.arms[arm].me.win),
    seat:by('seat'),mode:by('mode'),size:by('size'),race:by('race'),richness:by('richness')}
}
function results({games,rows}){
  const all={}
  for(const fog of ['all','off'])for(const n of [0,3,4]){
    const list=rows.filter(t=>t.fog===fog&&(!n||t.players===n))
    if(!list.length)continue
    const group=all[fog+'-'+(n||'both')]={maps:new Set(list.map(t=>t.i)).size,n:list.length}
    for(const arm of arms){
      group[arm]=study(list,arm)
      console.log(fog,n,arm,group[arm].self.n,group[arm].self.wins)
    }
  }
  return {revision,ids,split:'development diagnosis only',games,seats:rows.length,all}
}
if(import.meta.main){
  const briefRun=process.argv.includes('--quick')
  const report=results(collect(briefRun?4:Infinity))
  if(!briefRun){
    assert.deepEqual([report.games,report.seats],[848,258])
    const dir=join(home,'../estuary-diagnostic',revision)
    write(dir,'summary',report,process.argv.includes('--verify'))
    console.log(dir)
  }
}

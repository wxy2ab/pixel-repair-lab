// Retrospective labels never enter snapshot(). Replay only already completed
// staged training seats. Actor IDs identify events; decisions need no ID table.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {root,version,environment} from './mistvale-evolution-jobs.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {design,baseline,get} from './mistvale-evolution-pivot-source.mjs'
import {input} from './mistvale-evolution-council-games.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {publicField} from './mistvale-evolution-detach-lanes.mjs'
const revision=version([import.meta.url,'mistvale-free-for-all.mjs','mistvale-v138-ffa.mjs',
  ...['pivot-source','runtime','known-forts','fork-play','council-games','detach-lanes'].map(k=>'mistvale-evolution-'+k+'.mjs')])
export const home=join(root,'training/mistvale/evolution/truce-audit')
const sides=a=>new Set(a.map(t=>t.side)).size
const sum=(xs,f)=>xs.reduce((s,t)=>s+f(t),0)
const min=(a,f)=>a.length?Math.min(...a.map(f)):null
const available=u=>!u.acted&&!u.transport&&u.hp>0&&!u.guard
export function snapshot(M,v,a){
  const s=M.v4Visible(v),field=publicField(M,s),d=M.distance
  const units=s.units.filter(u=>!u.guard&&u.hp>0&&!u.z&&(!s.fog||M.explored(s,u)))
  const own=units.filter(u=>!u.side),foes=units.filter(u=>u.side)
  const actor=own.find(u=>u.id===a.id),target=foes.find(u=>u.id===a.target)
  const lord=own.find(u=>u.type==='leader')
  assert.ok(lord&&actor&&target&&target.type==='leader')
  const others=foes.filter(u=>u.side!==target.side)
  const tile=u=>field.tiles[u.y][u.x],hp=x=>x.hp
  const guard=u=>['line','armor'].includes(M.formation(u))
  const near=own.filter(u=>u!==lord&&d(u,lord)===1)
  // An optimistic radius using base movement, not pathfinding or an
  // assumption about the opponent's supplies, occupancy or next order.
  const reach=u=>M.stats(u).mp+M.stats(u).reach
  const around=foes.filter(u=>own.some(t=>d(u,t)<=reach(u)))
  const onLord=others.filter(u=>d(u,lord)<=reach(u))
  const ready=own.filter(available)
  const reinforcements=ready.filter(u=>u!==actor&&d(u,target)<=u.mp+M.stats(u).reach)
  const bank=s.commands[0],town=M.townLimits(s).actions,spent=M.townCounts(s).actions
  const costs=M.recruitTypes(s).map(type=>M.stats(M.twilightUnit(s,{side:0,type})).cost).filter(c=>c>0)
  const cheapest=costs.length?Math.min(...costs):null
  const space=tile(lord)==='k'&&M.recruitCells(s).some(p=>field.safe(p))
  const ward=!bank.used&&bank.points>=M.commandTypes.ward.cost&&M.recipients(s,lord.id,'ward').length>0
  const forecast=field.safe(actor)&&field.safe(target)&&M.sight(s,actor,target,field.tiles)
    ?M.exchangeOdds(actor,target,M.forecast(s,actor,target,M.stats(actor).attacks[a.attack??0])):null
  return {visible:sides(foes),facing:sides(around),visibleThird:others.length,thirdNear:around.filter(u=>u.side!==target.side).length,
    nearestThird:min(others,u=>d(u,lord)),thirdReach:onLord.length,thirdSides:sides(onLord),
    thirdNearShooter:others.filter(u=>d(u,actor)<=reach(u)).length,
    thirdStationary:onLord.filter(u=>d(u,lord)<=M.stats(u).reach&&M.sight(s,u,lord,field.tiles)).length,
    own:own.length,ownHP:sum(own,hp),targetHP:target.hp,lordHP:lord.hp,lordMax:M.stats(lord).hp,
    lordTile:tile(lord),targetTile:tile(target),actorTile:tile(actor),actorType:actor.type,actorGround:M.groundPower(actor,tile(actor)),
    targetCover:M.groundEvasion(tile(target)),lordCover:M.groundEvasion(tile(lord)),distance:d(actor,target),
    lordDistance:d(lord,target),screen:near.filter(guard).length,adjacent:near.length,nearby:own.filter(u=>u!==lord&&d(u,lord)<=3).length,
    ready:ready.length,follow:reinforcements.length,readyGuards:ready.filter(guard).length,
    lordMove:available(lord)?lord.mp:0,ward,points:bank.used?0:bank.points,
    gold:s.gold[0],town,left:town?Math.max(0,town-spent):-1,cheapest,space,
    recruitReserve:!!(space&&cheapest&&s.gold[0]>=cheapest&&(!town||spent<town)&&!M.townBlocked(s,'train')),
    potion:s.bag?.potion??0,elixir:s.bag?.elixir??0,tailwind:s.bag?.tailwind??0,
    potionCraft:!!M.economy.quote(s,{kind:'economy',op:'craft',type:'potion'}),
    killChance:forecast?.kill??null,expectDamage:forecast?.dealt??null}
}
export function replay(M,task,src){
  const {i,seat,index,link,terrain,players}=task,{row}=src.proof
  assert.deepEqual([row.split,row.rival,row.config.victory,row.seat],['search','v1312','leaders',seat])
  const data=baseline(task,src).data,g=open(row.config)
  const points=[],deaths=[],fights=[],seen=new Set(),owners=new Map()
  const remember=()=>{for(const u of g.s.units)if(!u.guard&&u.side>=0)
    owners.set(u.id,(g.side+u.side)%players)}
  const leaders=new Map(g.s.units.filter(u=>u.type==='leader').map(u=>[u.id,u.side]))
  assert.equal(leaders.size,players)
  const myLord=[...leaders.keys()].find(id=>leaders.get(id)===seat)
  const opponents=new Set()
  const alive=new Set(leaders.values())
  try{
    remember()
    assert.equal(g.s.rng>>>0,data.combat)
    assert.equal(digest(M.mapOf(g.view()).tiles),terrain)
    let orphan=false
    for(const [offset,[k,round,a]] of data.trace.entries()){
      assert.equal(g.s.phase,'playing')
      assert.equal(g.side,k)
      assert.equal(g.s.round,round)
      if(!seen.has(k)){
        const v=g.view()
        v.config.seed=0
        M.wildUnits(v)
        seen.add(k)
      }
      if(!orphan&&!g.s.units.some(u=>!u.side&&u.type==='leader')){
        orphan=true
        g.remnantTurns[k]++
      }
      const combat=a.kind==='attack'||a.kind==='skill'&&M.skills[a.skill]?.kind==='attack'
      if(combat){
        if(!owners.has(a.id)||!owners.has(a.target))remember()
        const foe=leaders.get(a.target)
        if(k===seat&&a.kind==='attack'&&foe!==undefined&&!opponents.has(foe)){
          assert.notEqual(foe,seat)
          opponents.add(foe)
          const v=g.view()
          v.config.seed=0
          const past=fights.filter(t=>t.round>=round-2&&t.other!==foe)
          points.push({offset,round,foe,action:a,active:alive.size-1,
            priorOthers:new Set(past.map(t=>t.other)).size,public:snapshot(M,v,a)})
        }
      }
      const events=g.act(a)
      assert.ok(events)
      if(['hireHero','recruit'].includes(a.kind))remember()
      // Separate each side of a normal exchange. Group strikes within
      // the same command and direction, retaining misses and split targets.
      const hit=new Map()
      for(const e of events){
        if(e.kind==='strike'||e.kind==='skill'&&typeof e.damage==='number'){
          const from=owners.get(e.id),to=owners.get(e.target)
          if(from===undefined||to===undefined||from===to)continue
          const key=e.id+'/'+e.target
          let item=hit.get(key)
          if(!item){
            item={offset,round,k,from,to,id:e.id,target:e.target,kind:e.kind,
              counter:e.id!==a.id,damage:0,other:from===seat?to:from}
            hit.set(key,item)
            if(from===seat||to===seat)fights.push(item)
          }
          item.damage+=e.damage
        }
        if(e.kind==='death'&&leaders.has(e.id)){
          const who=leaders.get(e.id)
          assert.ok(alive.delete(who),'Duplicate leader death')
          const strike=[...hit.values()].find(q=>q.target===e.id&&q.damage)
          deaths.push({who,by:strike?.from??null,offset,round,k,kind:strike?.kind??null})
        }
      }
      if(a.kind==='end'||g.side!==k)orphan=false
    }
    assert.deepEqual(g.result(),data.result)
    for(const [who,r] of data.result.outAt.entries()){
      if(r===null)continue
      assert.equal(deaths.find(t=>t.who===who)?.round,r,'Unaccounted death at '+i+'/'+seat)
    }
    for(const p of points){
      const death=deaths.find(t=>t.who===p.foe)
      const loss=deaths.find(t=>t.who===seat)
      const later=fights.filter(t=>t.offset>p.offset&&t.to===seat&&t.from!==p.foe)
      const time=t=>t.round-p.round-Number(t.k<seat)
      const third=later.filter(t=>!t.counter)
      const lord=third.filter(t=>t.target===myLord)
      const taken=(xs,age)=>sum(xs.filter(t=>time(t)<=age),t=>t.damage)
      const first=fights.find(t=>t.offset===p.offset&&t.from===seat)
      const thirdKilled=!!loss&&loss.offset>p.offset&&loss.by!==p.foe&&loss.by!==null
      p.outcome={firstDamage:first?.damage??0,immediate:death?.offset===p.offset&&death.by===seat,
        sameTurn:!!death&&death.by===seat&&death.k===seat&&death.round===p.round,
        killed:death?.by===seat,stolen:!!death&&death.by!==seat&&death.by!==null,
        thirdKilled,thirdEarlyKill:thirdKilled&&time(loss)<=2,
        targeted:lord.some(t=>t.kind==='strike'),hit:taken(lord,Infinity)>0,
        nextHP:taken(third,0),nextLord:taken(lord,0),earlyHP:taken(third,2),earlyLord:taken(lord,2),
        thirdHP:taken(third,Infinity),thirdLord:taken(lord,Infinity),counters:taken(later.filter(t=>t.counter),Infinity),
        enemyHP:sum(fights.filter(t=>t.offset>=p.offset&&t.to===seat&&t.from===p.foe),t=>t.damage)}
    }
    return {i,seat,index,players,terrain,link,hash:data.hash,fog:row.config.fog,mode:row.config.mode,
      win:task.source.win,timeout:task.source.timeout,winner:data.result.winner,rounds:data.result.rounds,myLord,points,deaths,fights}
  }finally{g.dispose()}
}
export function setup(){
  const panels=Array.from({length:10},(_,j)=>design(33+j))
  const tasks=panels.flatMap(p=>p.tasks.filter(t=>t.players>=3))
  assert.equal(tasks.length,420)
  assert.equal(new Set(tasks.map(t=>t.terrain)).size,120)
  const plan={revision,engine:environment(),sources:panels.map(t=>t.key),tasks}
  const key=digest(plan),dir=join(home,key)
  return {key,dir,plan}
}
export function book(){
  const db=setup(),{dir,key,plan}=db
  assert.deepEqual(get(dir,'plan'),plan)
  const seal=get(dir,'seal'),rows=get(dir,'rows')
  assert.deepEqual(seal,{key,hash:digest(rows)})
  assert.deepEqual(rows.map(t=>t.link),plan.tasks.map(t=>t.link))
  return {...db,rows,seal}
}
export function run(verify=false){
  const {dir,key,plan}=setup(),fetch=input(),M=runtime(),undo=installKnownForts(M)
  try{
    const rows=[]
    write(dir,'plan',plan,verify)
    console.log(key)
    for(const t of plan.tasks){
      rows.push(replay(M,t,fetch(t)))
      if(rows.length%42===0)console.log(rows.length)
    }
    write(dir,'rows',rows,verify)
    write(dir,'seal',{key,hash:digest(rows)},verify)
  }finally{undo()}
}
if(import.meta.main)run(process.argv.includes('--verify'))

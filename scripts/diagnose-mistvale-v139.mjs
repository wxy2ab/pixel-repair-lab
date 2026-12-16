// Freeze V13.8 and inspect real orders in private views. Counterfactuals
// replace no orders, advance no RNG and never consult the opposing treasury.
import assert from 'node:assert/strict'
import {workerData} from 'node:worker_threads'
import {M} from './mistvale-v138-runtime.mjs'
import {match} from './arena-mistvale-v13.mjs'
import {playFFA} from './mistvale-v138-ffa.mjs'
import {sample,digest,summary} from './mistvale-v138-maps.mjs'
import {batch,sha,src,output} from './mistvale-parallel.mjs'
const file=new URL(import.meta.url),worker=workerData==='diagnose139'
const dest=new URL('../training/mistvale/q-v139/diagnosis.json',file)
const count=(a,f)=>a.filter(f).length
const sum=(a,f)=>a.reduce((n,u)=>n+f(u),0)
const round=x=>Math.round(x*1000)/1000
const unit=(s,id)=>s.units.find(u=>u.id===id)
const ready=u=>u.side===0&&u.hp>0&&!u.acted
const status=k=>k.kind==='buff'||k.kind==='debuff'
const offensive=k=>['damage','physicalDamage','magicDamage','crit','accuracy'].includes(k.stat)

export function samples(){
  const jobs=[]
  for(let race=0;race<6;race++)for(const [j,n] of [2,3,4,4].entries()){
    for(let i=0;;i++){
      assert.ok(i<10000)
      const {config,seat}=sample('skills-diagnosis-139',i)
      if(config.sides!==n||config.races[seat]!==race||n===4&&(config.fog==='all')!==(j===3))continue
      jobs.push({i,config,seat})
      break
    }
  }
  return jobs
}

// Count a caster/skill pair once per turn, no matter how many available
// targets or repeated decisions are observed. Record meaningful heals too.
function observe(s,turn){
  const hostile=s.units.some(u=>u.side!==0)
  for(const u of s.units.filter(ready))for(const id of M.abilities(u)){
    const key=u.id+'/'+id,k=M.skills[id]
    const row=turn.skills[key]??={id,caster:u.id}
    if(M.skillPoints(u)<k.spCost){row.low=true;continue}
    if(row.legal&&row.contact&&k.kind!=='heal')continue
    const targets=M.skillTargets(s,u.id,id)
    if(!targets.length)continue
    row.legal=true
    if(hostile)row.contact=true
    if(k.kind==='heal')for(const target of targets){
      const p=M.skillPreview(s,u.id,id,target)
      const hp=p.amount+sum(p.extra??[],x=>x.amount)
      if(hp>=8){
        row.heal=true
        if(unit(s,target).type==='leader')row.lord=true
      }
    }
  }
}

// Hold the actual weapon, target and positions fixed. Use the game's
// exchange distribution, with counters, criticals and lethal truncation.
function attack(s,a){
  const {id,target}=a,A=unit(s,id),B=unit(s,target)
  const shot={id,target,leader:B.type==='leader',options:[]}
  const effects=M.skillEffects(s,A).list
  if(effects.some(e=>e.kind==='aura'&&offensive(e)))shot.aura=true
  const before=M.exchangeOdds(A,B,M.preview(s,id,target,a.attack))
  for(const u of s.units.filter(ready)){
    if(u.id===id)continue
    for(const skill of M.abilities(u)){
      const k=M.skills[skill]
      if(!status(k))continue
      const recipient=k.enemy?target:id
      if(!M.skillPreview(s,u.id,skill,recipient))continue
      const copy={...s,units:s.units.map(v=>({...v,effects:v.effects?.slice()}))}
      assert.ok(M.skillCast(copy,{kind:'skill',id:u.id,skill,target:recipient},[]))
      const after=M.exchangeOdds(unit(copy,id),unit(copy,target),M.preview(copy,id,target,a.attack))
      const net=after.dealt-before.dealt+before.taken-after.taken
      shot.options.push({caster:u.id,skill,recipient,net:round(net),kill:round(after.kill-before.kill),
        dealt:round(after.dealt-before.dealt),canAttack:M.targets(s,u.id).length>0})
    }
  }
  return shot
}

// Match actual active effects by source and recipient. A defensive status
// can apply to a counterstrike even if its holder initiated the exchange.
function follow(s,a,pending){
  if(!pending.size)return
  const by=unit(s,a.id),to=unit(s,a.target)
  if(!by||!to)return
  const counter=a.kind==='attack'&&!!M.preview(s,a.id,a.target,a.attack)?.defender
  for(const u of [by,to])for(const e of M.skillEffects(s,u).list){
    if(!e.source)continue
    const cast=pending.get(e.source+'/'+e.id+'/'+u.id)
    if(!cast)continue
    if((u===by)===offensive(e))cast.direct=true
    else if(counter)cast.counter=true
  }
}
export function simulate(job,teamwork=false){
  const rounds=[],pending=new Map(),model={...teamwork?M.v139Model:M.v138Model,memory:{}}
  const api=Object.assign(Object.create(M),{v12dTurn:s=>M.v135Turn(s),v13Turn:s=>
    teamwork?M.v139Turn(s,model):M.v138Turn(s,model)})
  let turn
  function play(config,players,onTurn,onAction){
    return playFFA(config,players,(s,seat,driver)=>{
      onTurn(s,seat,driver)
      if(seat!==job.seat)return
      turn={round:s.round,skills:{},casts:[],shots:[],attacked:new Set(),idle:new Set()}
      rounds.push(turn)
      observe(s,turn)
    },(s,seat,a)=>{
      onAction(s,seat,a)
      if(a.kind==='attack'||a.kind==='skill'&&M.skills[a.skill].kind==='attack')follow(s,a,pending)
      if(seat!==job.seat||!['attack','skill','end'].includes(a.kind))return
      observe(s,turn)
      if(a.kind==='attack'){
        turn.attacked.add(a.id)
        turn.shots.push(attack(s,a))
      }else if(a.kind==='skill'){
        const {id,skill,target}=a,k=M.skills[skill],p=M.skillPreview(s,id,skill,target)
        const cast={id,skill,target,after:turn.shots.length,spent:p.spCost}
        if(k.kind==='heal')cast.heal=p.amount+sum(p.extra??[],x=>x.amount)
        if(p.cleanses)cast.cleanses=p.cleanses
        if(status(k)){
          for(const receiver of [target,...(p.extra??[]).map(x=>x.id)])pending.set(id+'/'+skill+'/'+receiver,cast)
          if(!k.enemy&&unit(s,target).acted)cast.onActed=true
        }
        assert.ok(turn.skills[id+'/'+skill]?.legal)
        turn.casts.push(cast)
      }else{
        turn.idle=new Set(s.units.filter(ready).map(u=>u.id))
        turn.idleSP=sum(s.units.filter(u=>ready(u)&&M.abilities(u).length>0),M.skillPoints)
      }
    })
  }
  const game=match(job,{M:api,playFFA:play})
  for(const t of rounds){
    const idle=id=>t.idle.has(id)&&!t.attacked.has(id)&&!t.casts.some(c=>c.id===id)
    for(const row of Object.values(t.skills)){
      if(idle(row.caster))row.idle=true
      if(t.attacked.has(row.caster))row.attack=true
    }
    for(const shot of t.shots)for(const c of shot.options)if(idle(c.caster))c.idle=true
    t.skills=Object.values(t.skills)
    delete t.attacked
    delete t.idle
  }
  return {...game,rounds}
}
async function main(){
  const jobs=samples()
  const actor=digest('actions','finish','march','intercept','policy','weights')
  const saved=!worker&&process.argv.includes('--summary')?JSON.parse(src(dest)):null
  if(saved){
    assert.equal(saved.actor,actor)
    assert.equal(saved.sha,sha(JSON.stringify(saved.raw)))
  }
  const raw=saved?.raw??await batch(file,'diagnose139',jobs,simulate,3)
  if(!raw)return
  assert.deepEqual(raw.map(({i,config,seat})=>({i,config,seat})),jobs)
  for(const t of raw){
    assert.equal(t.stats.skills,sum(t.rounds,r=>r.casts.length))
    assert.equal(t.stats.attacks,sum(t.rounds,r=>r.shots.length))
  }
  assert.equal(new Set(raw.map(t=>t.terrainHash)).size,jobs.length)
  const result={actor,sha:sha(JSON.stringify(raw)),...report(raw),raw}
  output(dest,JSON.stringify(result)+'\n')
  console.log('V13.8 skill observations',result.sha)
}
const improved=q=>q.net>=2||q.kill>=.10
const bucket=(a,f)=>Object.fromEntries(Object.entries(Object.groupBy(a,f)).map(([k,rows])=>[k,rows.length]))
function inspect(games){
  const turns=games.flatMap(g=>g.rounds)
  const casts=turns.flatMap(t=>t.casts.map(c=>({...c,shots:t.shots.length})))
  const options=turns.flatMap(t=>t.skills.map(s=>({...s,selected:t.casts.some(c=>c.id===s.caster&&c.skill===s.id)})))
  const shots=turns.flatMap(t=>t.shots),aided=shots.filter(a=>a.options.some(improved))
  const spare=aided.filter(a=>a.options.some(q=>q.idle&&improved(q)))
  const available=options.filter(o=>o.legal)
  const noAction=available.filter(o=>o.idle)
  const timed=casts.filter(c=>status(M.skills[c.skill]))
  const setup=timed.filter(c=>offensive(M.skills[c.skill])!==M.skills[c.skill].enemy)
  const assisted=timed.filter(c=>c.direct||c.counter)
  const summaryBy=fn=>{
    const groups=Object.groupBy(options,o=>fn(M.skills[o.id]))
    return Object.fromEntries(Object.keys(groups).sort().map(k=>{
      const all=groups[k],legal=all.filter(o=>o.legal)
      const chosen=casts.filter(c=>fn(M.skills[c.skill])===k)
      return [k,{pairs:all.length,lowSP:count(all,o=>o.low),legal:legal.length,
        contact:count(legal,o=>o.contact),selected:count(legal,o=>o.selected),
        attackedInstead:count(legal,o=>o.attack&&!o.selected),
        idle:count(legal,o=>o.idle),idleInContact:count(legal,o=>o.idle&&o.contact),
        casts:chosen.length,followed:count(chosen,c=>c.direct||c.counter)}]
    }))
  }

  // Do not count the same idle action repeatedly just because its owner is
  // close to several attacks. Also avoid reusing an active status slot.
  const suggestions=[]
  for(const g of games)for(const t of g.rounds){
    const spent=new Set(),slots=new Set()
    for(const a of t.shots){
      const slot=q=>q.recipient+'/'+M.skills[q.skill].group
      const [q]=a.options.filter(q=>q.idle&&improved(q)&&!spent.has(q.caster)&&!slots.has(slot(q)))
        .sort((x,y)=>(y.net+10*y.kill)-(x.net+10*x.kill))
      if(!q)continue
      spent.add(q.caster)
      slots.add(slot(q))
      suggestions.push({seed:g.config.seed,seat:g.seat,round:t.round,attacker:a.id,
        target:a.target,lord:a.leader,...q})
    }
  }
  return {...summary(games),noCasts:count(games,g=>g.rounds.every(t=>!t.casts.length)),
    turns:turns.length,attacks:shots.length,heroArts:count(casts,c=>M.skills[c.skill].art),
    attacksWithAura:count(shots,a=>a.aura),turnsWithSkills:count(turns,t=>t.casts.length),
    turnsWithMultipleCasts:count(turns,t=>t.casts.length>1),casts:casts.length,
    spentSP:sum(casts,c=>c.spent),idleSP:sum(turns,t=>t.idleSP??0),
    afterAllAttacks:count(casts,c=>c.shots>0&&c.after===c.shots),
    beforeLastAttack:count(casts,c=>c.after<c.shots),
    skillKinds:summaryBy(k=>k.kind),skillIds:summaryBy(k=>k.id),
    idsObserved:new Set(options.map(o=>o.id)).size,idsLegal:new Set(available.map(o=>o.id)).size,
    idsUsed:new Set(casts.map(c=>c.skill)).size,
    heal:{atLeast8:count(available,o=>o.heal),idle:count(noAction,o=>o.heal),
      lord:count(available,o=>o.lord),idleLord:count(noAction,o=>o.lord),
      hp:sum(casts,c=>c.heal??0),cleanses:sum(casts,c=>c.cleanses??0)},
    status:{casts:timed.length,followed:assisted.length,noObservedExchange:timed.length-assisted.length,
      onActed:count(timed,c=>c.onActed),setup:setup.length,direct:count(setup,c=>c.direct),
      counterOnly:count(setup,c=>!c.direct&&c.counter)},
    alternative:{legal:count(shots,a=>a.options.length),improved:aided.length,idle:spare.length,
      idleNoShot:count(spare,a=>a.options.some(q=>q.idle&&improved(q)&&!q.canAttack)),
      idleAgainstLord:count(spare,a=>a.leader),idleKill:count(spare,a=>a.options.some(q=>q.idle&&q.kill>=.1)),
      distinct:suggestions.length,bySkill:bucket(suggestions,q=>q.skill),
      scenarios:new Set(suggestions.map(q=>q.seed)).size,
      examples:suggestions.sort((a,b)=>b.kill-a.kill||b.net-a.net).slice(0,3)}}
}
export function report(raw){
  // In elimination games a separate adapter commands survivors after
  // the leader's death. Exclude even a partial hand-off from actor totals.
  const active=raw.map(g=>({...g,rounds:g.rounds.slice(0,g.rounds.length-g.result.remnantTurns[g.seat])}))
  const data=inspect(raw),controlled=inspect(active)
  const byRace={}
  for(let n=0;n<6;n++){
    const rows=active.filter(t=>t.config.races[t.seat]===n)
    const {games,wins,timeouts,attacks,casts,alternative,heal,status}=inspect(rows)
    byRace[n]={games,wins,timeouts,attacks,casts,status,heal,missed:alternative.distinct}
  }
  return {...data,controlled,byRace}
}
if(worker||import.meta.main)await main()

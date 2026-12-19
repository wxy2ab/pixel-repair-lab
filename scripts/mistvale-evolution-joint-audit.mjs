// Retrospective training diagnostics. Only the original controls of the
// 61 unsolved physical assignments. Never feed a future label to a player.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {hard} from './mistvale-evolution-duty-hard.mjs'
import {dir as home} from './mistvale-evolution-duty-games.mjs'
import {clusters} from './mistvale-evolution-rendezvous-clusters.mjs'
import {open} from './mistvale-v138-ffa.mjs'

const source='056ca2dfac5a55bd99096c3cbac970a352a8e60731bae042a28b1eb666fbda2c'
const revision=version([import.meta.url,'mistvale-v138-ffa.mjs','mistvale-free-for-all.mjs',
  'mistvale-v136-forks.mjs',...['duty-hard','known-forts','rendezvous-clusters','rescue',
    'runtime'].map(k=>'mistvale-evolution-'+k+'.mjs')])
const count=(a,f)=>a.filter(f).length
const hist=(a,f)=>Object.fromEntries(Object.entries(Object.groupBy(a,f)).map(([k,v])=>[k,v.length]))
const total=(a,f)=>a.reduce((s,t)=>s+f(t),0)
const point=({id,x,y,z=0})=>({id,x,y,z})
const ratio=(n,d)=>Math.round(n*1000/Math.max(1,d))/1000

export function cohort(){
  const {key,...record}=read(join(home,'recovery',source,'summary.json'))
  assert.equal(key,source)
  assert.equal(digest(record),source)
  const db=hard()
  assert.deepEqual(record.ids,db.rows.map(t=>t.id))
  const rows=db.rows.filter(t=>record.remaining.includes(t.id))
  assert.deepEqual(rows.map(t=>t.id),record.remaining)
  assert.equal(rows.length,61)
  assert.equal(new Set(rows.map(t=>t.base.terrain)).size,rows.length)
  return {rows,plan:{source,revision,book:db.key,inputs:rows.map(t=>[t.id,t.base.hash,digest(t.proof)])}}
}

// Geometric warning, no hidden units or exact passability. Counts currently
// affordable spells, maximum movement, and attacks on the visible board.
export function danger(M,v){
  const s=M.v4Visible(v)
  const lord=s.units.find(u=>!u.side&&u.hp>0&&u.type==='leader')
  if(!lord)return null
  const enemies=s.units.filter(u=>u.side>0&&u.hp>0&&(u.z??0)===(lord.z??0)&&(!s.fog||M.explored(s,u)))
  let near=0,stationary=0,possible=0
  for(const u of enemies){
    const r=M.stats(u),steps=u.guard?0:r.mp
    const skills=M.abilities(u).map(k=>M.skills[k]).filter(a=>a.kind==='attack'&&a.spCost<=M.skillPoints(u))
    const reach=Math.max(r.reach,...skills.map(t=>t.reach))
    const left=M.distance(lord,u)-reach
    stationary+=+(left<=0)
    near+=+(left<=steps)
    possible+=+(left<=steps*2)
  }
  const own=s.units.filter(u=>!u.side&&u.hp>0&&u!==lord)
  return {lord:lord.hp,near,stationary,possible,visible:enemies.length,
    defenders:count(own,u=>M.distance(lord,u)<=2),guards:count(own,u=>M.distance(lord,u)===1&&
      ['line','armor'].includes(M.formation(u)))}
}

// Full-board diagnostics only. Compare to the strongest single opponent
// separately from the sum of rivals to avoid labelling all FFA seats weak.
export function strength(M,g,seat,lord){
  const s=g.s,n=s.gold.length,rows=Array.from({length:n},()=>({count:0,hp:0,closeHP:0}))
  for(const u of s.units){
    if(u.hp<=0)continue
    const row=rows[(g.side+u.side)%n]
    row.count++
    row.hp+=u.hp
    if(M.distance(u,lord)<=6)row.closeHP+=u.hp
  }
  const own=rows[seat],others=rows.filter((_,i)=>i!==seat)
  const top=k=>Math.max(...others.map(t=>t[k]))
  return {...own,maxHP:top('hp'),maxCount:top('count'),maxCloseHP:top('closeHP'),
    foeLocalHP:total(others,t=>t.closeHP),active:count(others,t=>t.hp>0)}
}
function initial(M,g,seat,keeps,lord){
  const distances=keeps.map((a,i)=>Math.min(...keeps.filter((_,j)=>i!==j).map(b=>M.distance(a,b))))
  const deployments=strength(M,g,seat,lord)
  return {...deployments,distance:distances[seat],farthest:Math.max(...distances),
    ratio:ratio(deployments.hp,deployments.maxHP)}
}

export function inspect(M,{id,proof:{row},base}){
  assert.equal(traceHash(base.trace),base.hash)
  assert.equal(base.terrain,row.terrain)
  const {seat,config}=row,n=config.races.length
  const g=open(config),s=g.s
  try{
    assert.equal(s.rng=s.rng>>>0,base.combat)
    assert.equal(digest(M.mapOf(s).tiles),base.terrain)
    const keeps=config.races.map((_,k)=>M.mapOf(s).spawns.find(u=>u.type==='leader'&&u.side===k))
    const lord=s.units.find(u=>u.type==='leader'&&u.side===seat)
    const home=keeps[seat],start=initial(M,g,seat,keeps,lord)
    const cycles=[],contacts=[],markers={}
    let first=true,remnant=false,held=false,lastLoss=0,clock=0
    const active=()=>s.units.some(u=>u.id===lord.id&&u.hp>0)
    const note=(key,at)=>{markers[key]??=at}
    for(const [offset,[actor,round,a]] of base.trace.entries()){
      assert.equal(s.phase,'playing')
      assert.equal(g.side,actor)
      assert.equal(s.round,round)
      if(!remnant&&!s.units.some(u=>!u.side&&u.type==='leader')){
        remnant=true
        g.remnantTurns[actor]++
      }
      if(actor===seat&&first){
        clock=round
        if(active())cycles.push({round,offset,opening:danger(M,g.view()),army:strength(M,g,seat,lord),losses:lastLoss})
      }
      const alive=active()
      const at={clock,offset,actor,round,kind:a.kind}
      if(a.kind==='attack'||a.kind==='skill'&&M.skills[a.skill]?.kind==='attack'){
        const attacker=s.units.find(t=>t.id===a.id),defender=s.units.find(t=>t.id===a.target)
        assert.equal(attacker.side,0)
        assert.ok(defender.side>0&&defender.side<n)
        const target=(actor+defender.side)%n
        if(actor===seat||target===seat){
          assert.equal(clock,round-Number(actor<seat))
          contacts.push({...at,defender:target,from:point(attacker),to:point(defender)})
          if(!markers.first)note('first',{...at,initiated:actor===seat,other:actor===seat?target:actor,
            army:alive?strength(M,g,seat,lord):null})
          if(a.target===lord.id)note('target',at)
        }
      }
      const cycle=cycles.at(-1)
      if(actor===seat&&alive&&a.kind==='end')cycle.closing=danger(M,g.view())
      const hp=lord.hp,events=g.act(a)
      if(alive){
        if(lord.hp<hp)note('hurt',{...at,hpBefore:hp,hpAfter:lord.hp})
        if(!active()){
          const cause=a.target===lord.id?'direct':a.id===lord.id?'selfOrCounter':a.kind==='end'?'between':'other'
          note('fall',{...at,hpBefore:hp,cause,confirmed:events.some(e=>e.kind==='death'&&e.id===lord.id),
            away:M.distance(lord,home),members:g.result().survivors[seat]})
        }else{
          const owner=(M.keepSide(s,home,(seat-g.side+n)%n)+g.side)%n
          if(owner!==seat){
            note('occupied',{...at,other:owner})
            held=true
          }else if(held)note('freed',at)
        }
      }
      const result=g.result(),lost=result.losses[seat]
      if(lost>lastLoss){
        if(cycle?.round===clock&&alive)cycle.lost=(cycle.lost??0)+(lost-lastLoss)
        if(alive)note('loss',at)
        lastLoss=lost
      }
      first=a.kind==='end'||actor!==g.side
      if(first)remnant=false
    }
    assert.notEqual(s.phase,'playing')
    const result=g.result()
    assert.deepEqual(result,base.result)
    assert.equal(base.win,false)
    assert.notEqual(result.winner,seat)
    assert.ok(markers.fall&&markers.first)
    assert.equal(cycles.at(-1).round,markers.fall.clock)
    const group=clusters(contacts,seat,true)
    assert.equal(group.first.clock,markers.first.clock)
    const heavy=cycles.find(t=>t.lost>=3)
    return {id,seat,n,victory:config.victory,city:config.mode==='city',fog:config.fog,
      terrain:row.terrain,race:config.races[seat],source:base.hash,start,markers,
      main:group.opening?.center.clock??null,heavy:heavy?.round??null,
      out:result.outAt[seat],losses:result.losses[seat],winner:result.winner,
      outcome:result.reason,complete:result.city[seat].complete,remnant:result.remnantTurns[seat],cycles}
  }finally{g.dispose()}
}

export function summarize(rows){
  const n=f=>count(rows,f),at=t=>t.markers,first=t=>at(t).first,fall=t=>at(t).fall
  const last=t=>t.cycles.at(-1)
  const sizes=(list,extract)=>{
    const values=list.map(extract).sort((a,b)=>a-b)
    const p=q=>values[Math.floor(q*(values.length-1))]
    return values.length?[values[0],p(.25),p(.5),p(.75),values.at(-1)]:[]
  }
  function alerts(phase,key,minimum){
    const turns=rows.flatMap(t=>t.cycles.map(c=>({c,fall:fall(t).clock}))).filter(t=>t.c[phase])
    const hit=turns.filter(t=>t.c[phase][key]>=minimum)
    return {turns:turns.length,final:count(turns,t=>t.c.round===t.fall),marked:hit.length,
      same:count(hit,t=>t.c.round===t.fall),withinThree:count(hit,t=>t.fall-t.c.round<3),
      withinFive:count(hit,t=>t.fall-t.c.round<5)}
  }
  return {maps:rows.length,mode:hist(rows,t=>t.victory),sides:hist(rows,t=>t.n),race:hist(rows,t=>t.race),
    fog:hist(rows,t=>t.fog),outcomes:hist(rows,t=>t.outcome),opponentWon:n(t=>t.winner!=null),
    cities:n(t=>t.city),incomplete:n(t=>t.city&&!t.complete),out:n(t=>t.out!=null),remnant:n(t=>t.remnant>0),
    noCluster:n(t=>t.main==null),first:sizes(rows,t=>first(t).clock),foeFirst:n(t=>!first(t).initiated),
    fall:sizes(rows,t=>fall(t).clock),delay:sizes(rows,t=>fall(t).clock-first(t).clock),
    byCycle:hist(rows,t=>fall(t).clock-first(t).clock),byCause:hist(rows,t=>fall(t).cause),
    noResponse:rows.filter(t=>first(t).clock===fall(t).clock).map(t=>t.id),
    deathConfirmed:n(t=>fall(t).confirmed),atHome:n(t=>fall(t).away===0),
    noPriorHPDrop:n(t=>at(t).hurt?.clock===fall(t).clock),
    noOpportunityAfterTarget:n(t=>at(t).target?.clock===fall(t).clock),
    attacked:n(t=>at(t).target),multipleFronts:n(t=>t.n>2&&last(t).army.active>=2),
    heavy:n(t=>t.heavy!=null),heavyBeforeFall:n(t=>t.heavy!=null&&t.heavy<fall(t).clock),
    keepHeldByFoe:n(t=>at(t).occupied),recovered:n(t=>at(t).freed),
    initialCountDown:n(t=>t.start.count<t.start.maxCount),initialHpRatio:sizes(rows,t=>t.start.ratio),
    initialKeepGap:sizes(rows,t=>t.start.distance),initialHPBelow80:n(t=>t.start.ratio<.8),
    firstBelowHalf:n(t=>first(t).army&&first(t).army.hp*2<first(t).army.maxHP),
    finalBelowHalf:n(t=>last(t).army.hp*2<last(t).army.maxHP),
    leadingAtFallCycleStart:n(t=>last(t).army.hp>=last(t).army.maxHP),
    latestContact:sizes(rows,t=>t.out-fall(t).round),
    noNearAtOpening:n(t=>!last(t).opening.near),noNearAtClosing:n(t=>last(t).closing?.near===0),
    alerts:{near:alerts('opening','near',1),twoNear:alerts('opening','near',2),
      possible:alerts('opening','possible',1),finalNear:alerts('closing','near',1),
      finalTwoNear:alerts('closing','near',2)}}
}

export function audit(verify=false){
  const input=cohort(),M=runtime(),restore=installKnownForts(M)
  try{
    const rows=input.rows.map(t=>inspect(M,t))
    const stats={all:summarize(rows)}
    for(const mode of ['leaders','eliminate'])stats[mode]=summarize(rows.filter(t=>t.victory===mode))
    const key=digest(input.plan),folder=join(home,'joint-audit',key)
    const summary={key,hash:digest(rows),stats,definitions:{
      scope:'Only the 61 unsolved training controls. No inference about random games or mathematical solvability.',
      clock:'Own opportunity cycle, including all opposing replies until the next own turn. Primary targets for contact. A miss counts.',
      fall:'Leader disappears. In elimination mode a remnant can continue. Near counts visible enemies geometrically within maximum movement plus physical or affordable spell range.',
      keep:'Enemy occupies the original keep while the leader lives. The keep reverts when vacated.',
      heavy:'At least three losses in one own cycle through the leader death action. Excludes later remnant turns.',
      strength:'HP across the whole board vs strongest individual rival by HP. Hidden information for retrospective analysis only.',
      quartiles:'Ordered min, 25%, median, 75%, max using floor on (count - 1).'
    }}
    write(folder,'plan',input.plan,verify)
    write(folder,'rows',rows,verify)
    write(folder,'summary',summary,verify)
    console.log(folder)
    console.log(JSON.stringify(stats.all))
    return {rows,summary,folder}
  }finally{restore()}
}
if(import.meta.main)audit(parseArgs({options:{verify:{type:'boolean'}}}).values.verify)

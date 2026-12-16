// Independent, single-turn diagnostics. Never used to fit or pick weights.
// Run after publishing with --write, then repeat with --verify.
import assert from 'node:assert/strict'
import {M} from './mistvale-v1310-runtime.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {hash,write} from './mistvale-v1310-data.mjs'
import {sha,src} from './mistvale-parallel.mjs'

const versions=['v139','v1310']
const seeds=[131071,131209,131228,131269] // open ground around (14,10)
const kinds=['crossfire','pincer','screen','aura','buff','debuff','heal','volley','focus']
const controls={cost:'debuff',noSP:'heal',noOrder:'volley',duplicate:'aura'}
const round=n=>Math.round(n*1000)/1000
const unit=(s,id)=>s.units.find(u=>u.id===id)
const count=(xs,fn)=>xs.filter(fn).length
const mean=(xs,fn)=>round(xs.reduce((n,t)=>n+fn(t),0)/Math.max(1,xs.length))
function* cases(){
  for(const [i,id] of [...kinds,...Object.keys(controls)].entries()){
    const kind=controls[id]??id
    const foes=kind==='screen'?['archer','reefbow']:kind==='volley'||id==='cost'?
      ['turtle','ironwall']:kind==='focus'?['infantry','tidelance']:['tidelance','archer']
    for(const variant of controls[id]?['regular']:['regular','mixed'])
      for(const enemy of foes)for(const wounded of [false,true])for(const phase of [0,1,2,3])
        yield {id,kind,variant,seed:seeds[i%seeds.length],enemy,wounded,round:9+phase}
  }
}

// The two units and one target are the only combatants in the lane.
// Keep the normal economy, command and legal move rules, with no spare
// funds, inventory or movement except what the drill calls for.
function arrange(g,t){
  const {id,kind}=t,{s}=g,mixed=t.variant==='mixed'
  s.round=t.round
  s.units=s.units.filter(u=>u.type==='leader')
  Object.assign(s.units.find(u=>!u.side),{mp:0,acted:true})
  s.gold.fill(0)
  for(const stock of s.eco.stocks)for(const key in stock)stock[key]=0
  s.bag={}
  s.commands[0].points=kind==='volley'?(id==='noOrder'?2:3):0
  function add(type,x,y,mp=0,side=0,branch=0){
    const u=Object.assign(M.spawn(s,{type,x,y,z:0,side}),{ffa:true,mp,branch})
    const r=M.stats(u)
    u.hp=r.hp
    assert.ok(mp<=r.mp&&M.canStand(s,u,u))
    return u
  }
  const a=kind==='pincer'?add(mixed?'rider':'infantry',14,9):
    add(kind==='crossfire'?'outrider':mixed?'skybow':'archer',14,7)
  let b,setup
  function step(type,x,y,toX,toY){
    // The mixed roster enters from the other flank, sometimes through woods.
    const flank=x=>mixed?28-x:x
    b=add(type,flank(x),y,mixed?3:2)
    setup={kind:'move',id:b.id,x:flank(toX),y:toY,z:0}
  }
  function cast(skill,target){
    setup={kind:'skill',skill,id:b.id,target:target.id}
  }
  const v=add(t.enemy,14,10,0,1)
  switch(kind){
    case 'crossfire':step(mixed?'groveblade':'rider',16,9,15,9);break
    case 'pincer':step(mixed?'groveblade':'infantry',16,11,14,11);break
    case 'screen':step(mixed?'tidelance':'infantry',16,8,14,8);break
    case 'aura':
      step(mixed?'falcon':'gryphon',17,7,15,7)
      if(id==='duplicate')add('gryphon',13,7).acted=true
      break
    case 'buff':b=add(mixed?'boltguard':'sunwing',14,5);cast('aim',a);break
    case 'debuff':
      b=id==='cost'?add('archer',14,8):add('rider',14,8,0,0,1)
      cast('mark',v)
      break
    case 'heal':
      b=add(mixed?'coral':'priest',14,5)
      a.hp-=t.wounded?19:12
      if(id==='noSP')b.sp=M.skillCost('heal')-1
      cast(mixed?'tide':'heal',a)
      break
    case 'volley':
    case 'focus':
      b=add(mixed?'reefbow':'archer',mixed?15:13,7)
      if(kind==='volley')setup={kind:'order',order:'charge',id:a.id}
      break
  }
  if(t.wounded){
    v.hp=Math.ceil(.72*v.hp)
    b.hp-=8
  }
  return {a:a.id,b:b.id,v:v.id,setup}
}

// An independent reference compares fixed legal exchanges on the same
// hexes. For the cost control the caster could have fired instead.
function reference(live,t,{a,b,v,setup}){
  const after=structuredClone(live),enemy=unit(live,v)
  const duel=(s,id)=>{
    const f=M.preview(s,id,v,0)
    return f&&M.exchangeOdds(unit(s,id),unit(s,v),f)
  }
  if(setup&&!M.act(after,setup)){
    assert.ok(t.id==='noSP'||t.id==='noOrder')
    return {legal:false,gain:0}
  }
  const score=(s,both)=>{
    const first=duel(s,a),other=both?duel(s,b):null
    return Math.min(enemy.hp,first.dealt+(other?.dealt??0))-first.taken-(other?.taken??0)
  }
  const alt=setup?.kind==='skill'&&duel(live,b)
  const cost=alt?Math.max(0,alt.dealt-alt.taken):0
  const healing=unit(after,a).hp-unit(live,a).hp
  const baseline=score(live,t.kind==='volley')
  const value=score(after,t.kind==='volley'||t.kind==='focus')+healing
  const gain=round(value-baseline-cost)
  if(t.id==='cost')assert.ok(cost>0&&gain<0)
  if(t.id==='duplicate')assert.equal(gain,0)
  return {legal:true,cost:round(cost),baseline:round(baseline),value:round(value),gain}
}

function run(g,t,ids,version){
  const {a,b,v}=ids,initial=g.view(),copy=structuredClone(initial)
  const model=M[version+'Model'],rows=M[version+'Proposals'](initial)
  const chosen=rows[M[version+'Pick'](rows,model.weights)]
  const matches=p=>p?.kind===t.kind&&p.target===v&&p.actors.includes(a)&&p.actors.includes(b)
  const actions=[],events=[],trace=[]
  const driver=M[version+'Turn'](initial,{...model,memory:{},
    track:k=>events.push(k),trace:r=>trace.push(r)})
  const name=chosen?.kind??'base'
  assert.equal(driver.plan.name,name)
  assert.deepEqual(initial,copy)
  if(trace.length)assert.equal(trace[0].name,name)
  let early=false,damage=0,taken=0,hpGained=0,spent=0,orders=0
  let observed=false,assisted=false
  const landed=new Set()
  const hp=(s,id)=>unit(s,id)?.hp??0
  while(g.side===0){
    assert.ok(actions.length<64,'Unbounded drill turn')
    const live=g.view(),action=driver.next(live)
    assert.ok(action)
    actions.push(action)
    // Advance through the real end command but exclude the next side's
    // income, healing and refresh from this activation's measurements.
    if(action.kind==='end'){g.act(action);break}
    const actor=unit(live,action.id)
    if(action.kind==='attack'&&action.target===v){
      const f=M.preview(live,actor.id,v,action.attack)
      assert.ok(f)
      const has=(shot,tag)=>shot?.tactics.some(k=>k.label.en===tag)
      if(t.kind==='pincer'&&has(f.attacker,'Pincer'))observed=true
      if(t.kind==='crossfire'&&has(f.attacker,'Crossfire'))observed=true
      if(t.kind==='screen'&&has(f.defender,'Screen'))observed=true
      if(t.kind==='aura'&&actor.id===a){
        const stat=M.auraOf(unit(initial,b)).stat
        if(M.skillEffects(live,actor)[stat]>M.skillEffects(initial,unit(initial,a))[stat])observed=true
      }
      if(assisted&&actor.id===a)observed=true
      if(t.kind==='focus'||t.kind==='volley'&&actor.order==='charge')landed.add(actor.id)
    }
    if(action.kind==='skill'){
      const p=M.skillPreview(live,actor.id,action.skill,action.target)
      assert.ok(p)
      spent+=p.spCost
      if(action.id===b&&M.skills[action.skill].kind===t.kind&&action.target===(t.kind==='debuff'?v:a))
        assisted=true
    }
    assert.ok(g.act(action))
    const next=g.s
    orders+=live.commands[0].points-next.commands[0].points
    damage+=Math.max(0,hp(live,v)-hp(next,v))
    for(const id of [a,b]){
      const delta=hp(next,id)-hp(live,id)
      taken+=Math.max(0,-delta)
      // Promotions can also restore HP. Count that improvement in the
      // turn outcome without attributing it to a support cast.
      hpGained+=Math.max(0,delta)
    }
    if(chosen&&hp(live,v)&&!hp(next,v)&&actions.length<chosen.actions.length&&
      chosen.actions.slice(actions.length).some(o=>o.kind==='attack'&&o.target===v))early=true
  }
  assert.equal(g.side,1)
  assert.equal(actions.at(-1).kind,'end')
  const complete=events.includes(name+'/complete')
  if(complete)assert.deepEqual(actions.slice(0,chosen.actions.length),chosen.actions)
  if(events.includes(name+'/early'))assert.ok(early)
  if(early&&version==='v1310')assert.ok(events.includes(name+'/early'))
  const selected=matches(chosen)
  if(landed.size===2)observed=true
  return {offered:rows.some(matches),selected,completed:selected&&complete,early:selected&&early,
    stopped:selected&&!complete&&!early,observed,killed:!unit(g.s,v),
    damage,taken,hpGained,net:damage+hpGained-taken,spent,orders,
    name,events,actions}
}

function summary(rows){
  return Object.fromEntries(versions.map(v=>{
    const games=rows.map(r=>r[v])
    const counts=Object.fromEntries(['offered','selected','completed','early','stopped','observed','killed']
      .map(k=>[k,count(games,t=>t[k])]))
    const stats=Object.fromEntries(['damage','taken','hpGained','net','spent','orders'].map(k=>[k,mean(games,t=>t[k])]))
    return [v,{games:games.length,...counts,mean:stats}]
  }))
}
export function drills(){
  const rows=[]
  for(const t of cases()){
    const g=open({seed:t.seed,size:3,races:[0,4],townLimits:{actions:1,trade:1}})
    try{
      const ids=arrange(g,t),start=g.snapshot(),live=g.view()
      const ref=reference(live,t,ids)
      const team=[ids.a,ids.b].map(id=>unit(live,id).type)
      const worthwhile=ref.legal&&ref.gain>0&&ref.value>0
      const row={...t,team,reference:ref,worthwhile}
      for(const v of versions){
        g.restore(start)
        assert.deepEqual(g.view(),live)
        row[v]=run(g,t,ids,v)
      }
      rows.push(row)
    }catch(error){throw Error('Drill failed '+JSON.stringify(t),{cause:error})}
    finally{g.dispose()}
  }
  const byKind=Object.fromEntries(Object.entries(Object.groupBy(rows,t=>t.id)).map(([id,list])=>[id,summary(list)]))
  const positive=rows.filter(t=>t.worthwhile)
  for(const kind of kinds)assert.ok(positive.some(t=>t.kind===kind),'No positive reference for '+kind)
  assert.ok(positive.every(t=>!Object.hasOwn(controls,t.id)))
  // Explicit negative controls are kept separate from neutral exchanges
  // (damage rounding or overkill) and attacks with a negative net return.
  return {digest:hash('pairs','policy','weights'),source:sha(src(new URL(import.meta.url))),
    summary:summary(positive),controls:summary(rows.filter(t=>Object.hasOwn(controls,t.id))),
    other:summary(rows.filter(t=>!t.worthwhile&&!Object.hasOwn(controls,t.id))),
    mixed:summary(positive.filter(t=>t.variant==='mixed')),byKind,rows}
}
if(import.meta.main){
  assert.ok(M.v1310Model.weights,'Publish V13.10 before recording the comparison')
  const data=drills()
  write('drills',data)
  console.table(data.summary)
  console.table(data.controls)
}

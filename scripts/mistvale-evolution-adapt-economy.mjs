// Observational landmarks. Never use a winner, elimination date or future
// order to infer whether a participant was at risk at the start of its turn.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {root,version} from './mistvale-evolution-jobs.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {input} from './mistvale-evolution-council-games.mjs'
import {design,baseline} from './mistvale-evolution-pivot-source.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'

export const home=join(root,'training/mistvale/evolution/adapt-economy')
export const marks=[7,13,19]
const resources=['gold','wood','stone','metal','gem','crystal']
export function stock(s){
  const {wood,stone,metal,gem,crystal}=s.eco.stocks[0]
  return {gold:s.gold[0],wood,stone,metal,gem,crystal}
}
export function cost(before,after){
  return Object.fromEntries(resources.map(k=>[k,Math.max(0,before[k]-after[k])]))
}
export function category(a){
  if(a.kind==='economy'){
    if(['build','upgrade','capital','project'].includes(a.op))return 'construction'
    if(['buy','sell','train','craft'].includes(a.op))return a.op
    return 'otherEconomy'
  }
  return ['hireHero','recruit','levelHero'].includes(a.kind)?a.kind:null
}
function add(target,key,amount=1){target[key]=(target[key]??0)+amount}
function detail(a){
  if(a.kind==='economy')return a.op+'/'+a.type
  if(a.kind==='use')return 'use/'+a.item
  if(a.kind==='order')return 'order/'+a.order
  return a.kind
}
export function extract(M,config,seat,combat,terrain,trace){
  const g=open(config),frames=[],totals={},expenses={},purchases={}
  let last=0,firstContact=0,firstLoss=0,losses=0
  try{
    assert.equal(g.s.rng>>>0,combat)
    assert.equal(digest(M.mapOf(g.view()).tiles),terrain)
    for(const [k,r,a] of trace){
      assert.equal(g.side,k)
      assert.equal(g.s.round,r)
      const self=k===seat,s=g.s
      if(self&&last!==r){
        last=r
        if(marks.includes(r)){
          const own=s.units.filter(t=>!t.side&&t.hp>0)
          assert.ok(own.some(t=>t.type==='leader'))
          assert.equal(losses,g.result().losses[seat])
          const frame={round:r,firstContact,firstLoss,losses,stock:stock(s),items:{...s.bag},
            units:own.length,hp:own.reduce((n,t)=>n+t.hp,0),heroes:own.filter(t=>t.hero&&t.type!=='leader').length,
            income:M.income(s,0),points:s.commands[0].points,buildings:M.ecoCount(s,0),
            totals:{...totals},expenses:structuredClone(expenses),purchases:{...purchases}}
          frames.push(frame)
          if(r===marks.at(-1))break
        }
      }
      const group=self?category(a):null,before=group?stock(s):null
      const battle=a.kind==='attack'||a.kind==='skill'&&M.skills[a.skill]?.kind==='attack'
      if(battle){
        const target=s.units.find(u=>u.id===a.target)
        if(target?.side>0&&(self||(k+target.side)%config.sides===seat)){
          if(!firstContact)firstContact=r
          add(totals,self?'strikes':'incoming')
        }
      }
      if(self)add(totals,detail(a))
      assert.ok(g.act(a))
      if(group){
        assert.equal(g.side,k)
        add(purchases,group)
        const spent=cost(before,stock(g.s)),ledger=expenses[group]??={}
        for(const key of resources)add(ledger,key,spent[key])
      }
      if(battle||a.kind==='end'||a.kind==='skill'||a.kind==='move'){
        const n=g.result().losses[seat]
        if(n&&!firstLoss)firstLoss=r
        losses=n
      }
    }
    return frames
  }finally{g.dispose()}
}
export function corpus(){
  const batches=Array.from({length:10},(_,i)=>design(33+i))
  const source=version(['mistvale-v138-ffa.mjs','mistvale-free-for-all.mjs',
    'mistvale-evolution-pivot-source.mjs','mistvale-evolution-council-games.mjs'])
  const plan={marks,source,logic:digest([stock,cost,category,add,detail,extract].map(f=>f.toString().replaceAll('\r\n','\n'))),
    groups:batches.map(t=>({index:t.plan.index,key:t.key,cycle:t.plan.cycle})),rival:'v1312',split:'search',arm:'staged'}
  const key=digest(plan),dir=join(home,key)
  return {key,dir,batches,plan}
}
export function validate(rows){
  for(const group of Map.groupBy(rows,t=>t.hash).values())assert.equal(new Set(group.map(t=>t.terrain)).size,1)
  assert.equal(rows.length,new Set(rows.map(t=>t.terrain+'/'+t.seat)).size)
  for(const [k,group] of Map.groupBy(rows,t=>t.terrain)){
    const n=group[0].players
    assert.equal(n,group.length)
    assert.deepEqual(group.map(t=>t.seat).sort(),Array.from({length:n},(_,i)=>i))
    for(const t of group){
      assert.equal(t.players,n)
      assert.equal(t.terrain,k)
      assert.deepEqual(t.frames.map(f=>f.round),marks.slice(0,t.frames.length))
    }
  }
}
export function collect(verify=false){
  const {key,dir,batches,plan}=corpus(),unlock=verify?()=>{}:lock(dir)
  try{
    write(dir,'plan',plan,verify)
    const source=input(),M=runtime(),rows=[]
    for(const db of batches){
      const group=[]
      for(const t of db.tasks){
        const src=source(t),{config,rival,split}=src.proof.row
        assert.ok(split==='search'&&rival==='v1312'&&config.seed>0&&config.seed<0x80000000)
        assert.equal(config.victory,'leaders')
        const {data}=baseline(t,src)
        const {index,i,seat,players,terrain,link}=t
        const frames=extract(M,config,seat,data.combat,terrain,data.trace)
        const {hash,win,timeout,rounds}=t.source
        group.push({index,i,seat,players,terrain,link,hash,rule:{mode:config.mode,richness:config.richness,
          fog:config.fog,size:config.size,race:config.races[seat],actions:config.townLimits?.actions??0},
          frames,label:{win,timeout,rounds}})
      }
      validate(group)
      write(dir,'batch-'+db.plan.index,group,verify)
      rows.push(...group)
      console.error(db.plan.index,rows.length)
    }
    validate(rows)
    const summary={key,hash:digest(rows),maps:new Set(rows.map(t=>t.terrain)).size,seats:rows.length}
    write(dir,'rows',rows,verify);write(dir,'source',summary,verify)
    return {summary,dir,rows}
  }finally{unlock()}
}
// Choosing the same trace twice would give the same game two votes. Pick
// one role without looking at its labels, report all omissions separately.
export function unique(rows){
  const identity=t=>digest([t.terrain,t.seat])
  return Array.from(Map.groupBy(rows,t=>t.hash).values(),group=>{
    assert.equal(new Set(group.map(t=>t.terrain)).size,1)
    return group.toSorted((a,b)=>identity(a)<identity(b)?-1:1)[0]
  })
}
const spent=(f,k)=>f?.expenses[k]?.gold??0
const count=(f,k)=>f?.totals[k]??0
const reserve=['tailwind','skyhorn','elixir']
const hasSupply=f=>reserve.some(k=>f?.items[k]>0)
const used=f=>reserve.reduce((n,k)=>n+count(f,'use/'+k),0)
const num=xs=>xs.reduce((a,b)=>a+b,0)
const mean=xs=>xs.length?num(xs)/xs.length:null
const round4=v=>v===null?null:Math.round(v*10000)/10000
const mapObject=(xs,fn)=>Object.fromEntries(xs.map(k=>[k,fn(k)]))
const featureList=['construction','otherEconomy','buy','sell','recruit','hireHero','levelHero','train','craft']
// Secondary analysis from signed command order, no additional games.
// An earlier craft is a lower-bound source of carryover. Found/initial
// items may also be in the bag, so an unmatched use is not ruled fresh.
export function windows(M,trace,seat,frames){
  const own=new Map(),proofs=[],stored={}
  for(const [k,r,a] of trace){
    if(r>=(frames.at(-1)?.round??0))break
    if(k!==seat)continue
    if(!own.has(r))own.set(r,[])
    own.get(r).push(a)
  }
  let useTotal=0
  for(const f of frames){
    const ranged=[]
    for(let r=f.round-6;r<f.round;r++){
      const actions=own.get(r)
      assert.equal(actions?.at(-1)?.kind,'end')
      const strikes=[],sources=[],fresh={}
      let newUnits=0
      for(const [offset,a] of actions.entries()){
        if(a.kind==='attack'||a.kind==='skill'&&M.skills[a.skill]?.kind==='attack'){
          assert.ok(Number.isSafeInteger(a.id))
          strikes.push({id:a.id,offset})
        }
        if(a.kind==='recruit'||a.kind==='hireHero')newUnits++
        if(a.kind==='economy'&&a.op==='craft'&&reserve.includes(a.type))add(fresh,a.type)
        if(a.kind==='order'&&a.order==='charge')sources.push({offset,kind:'charge'})
        if(a.kind==='use'&&reserve.includes(a.item)){
          const item=a.item,earlier=(stored[item]??0)>0
          if(earlier)stored[item]--
          else if(fresh[item])fresh[item]--
          sources.push({offset,kind:item,earlier})
          useTotal++
        }
      }
      for(const [k,n] of Object.entries(fresh))add(stored,k,n)
      const actors=(start=-1)=>new Set(strikes.filter(x=>x.offset>start).map(x=>x.id)).size
      ranged.push({r,newUnits,actors:actors(),uses:sources.map(a=>({...a,after:actors(a.offset)}))})
    }
    assert.equal(used(f),useTotal)
    const effects=ranged.flatMap(x=>x.uses),items=effects.filter(a=>a.kind!=='charge')
    proofs.push({round:f.round,turns:ranged,flags:{
      bought3InTurn:ranged.some(t=>t.newUnits>=3),
      burst3:ranged.some(t=>t.actors>=3),
      burst6:ranged.some(t=>t.actors>=6),
      chargeBurst:effects.some(t=>t.kind==='charge'&&t.after>=3),
      supplyBurst:items.some(t=>t.after>=3),
      priorCraftUsed:items.some(t=>t.earlier),
      priorCraftBurst:items.some(t=>t.earlier&&t.after>=3)
    }})
  }
  return proofs
}
export function timelines(games){
  const M=runtime(),src=input(),tasks=new Map(corpus().batches.flatMap(b=>b.tasks).map(t=>[t.link,t]))
  return games.map(t=>{
    const job=tasks.get(t.link)
    assert.equal(job.seat,t.seat)
    assert.equal(job.source.hash,t.hash)
    const {data}=baseline(job,src(job))
    return {i:t.i,seat:t.seat,link:t.link,windows:windows(M,data.trace,t.seat,t.frames)}
  })
}
export function exposure(f,prev){
  const incoming=count(f,'incoming')-count(prev,'incoming'),strikes=count(f,'strikes')-count(prev,'strikes')
  const losses=f.losses-(prev?.losses??0),gold=f.stock.gold,arms=spent(f,'recruit')+spent(f,'hireHero')
  const wasHeld=hasSupply(prev),useNow=used(f)>used(prev)
  return {
    contact:f.firstContact>0,earlyContact:f.firstContact>0&&f.firstContact<=6,
    anyLoss:f.losses>=1,lost3:losses>=3,lost8:losses>=8,
    attacked3:count(f,'strikes')>=3,moreStrikes:strikes>incoming,
    pinned:incoming>=strikes+3,lightTrading:incoming+strikes>=6&&losses<=2,
    stock20:gold>=20,stock30:gold>=30,income20:f.income>=20,buildings6:f.buildings>=6,
    carry10:gold-f.income>=10,carry20:gold-f.income>=20,
    ...(f.window??{}),
    trained2:f.purchases.train>=2,hired2:f.purchases.hireHero>=2,hired8:f.purchases.hireHero>=8,
    recruited3:f.purchases.recruit>=3,recruited6:f.purchases.recruit>=6,
    moreHeroGold:spent(f,'hireHero')>spent(f,'recruit'),marketHeavy:spent(f,'buy')>arms,
    army100:arms>=100,command3:f.points>=3,charged:count(f,'order/charge')>0,
    crafted:!!f.purchases.craft,hasSupply:hasSupply(f),usedSupply:used(f)>0,
    spentStored:wasHeld&&useNow,usedInWindow:useNow,
    replenished:(f.purchases.recruit??0)+(f.purchases.hireHero??0)-
      (prev?.purchases.recruit??0)-(prev?.purchases.hireHero??0)>losses
  }
}
export function riskSet(rows,round){
  assert.ok(marks.includes(round))
  const j=marks.indexOf(round)
  return rows.flatMap(t=>{
    const f=t.frames[j],prev=t.frames[j-1]
    if(!f)return []
    assert.equal(f.round,round)
    assert.equal(f.totals.end,round-1)
    const flags=exposure(f,prev)
    return [{t,f,prev,flags,contact:!f.firstContact?'quiet':f.firstContact<=6?'opening':'later'}]
  })
}
function tally(xs){
  const wins=xs.filter(t=>t.label.win).length,n=xs.length
  return {n,wins,rate:n?round4(wins/n):null}
}
function countY(xs){return tally(xs.map(x=>x.t))}
function compare(xs,k){
  return {yes:countY(xs.filter(x=>x.flags[k])),no:countY(xs.filter(x=>!x.flags[k]))}
}
// Each map contributes one equal-weight contrast, even if more than two
// policy seats were still at risk. SD is descriptive between maps.
export function contrast(xs,k,by=x=>x.t.terrain){
  const diff=[]
  let n=0
  for(const group of Map.groupBy(xs,by).values()){
    const {yes,no}=compare(group,k)
    if(!yes.n||!no.n)continue
    diff.push(yes.wins/yes.n-no.wins/no.n)
    n+=group.length
  }
  const delta=mean(diff),se=diff.length>=2?Math.sqrt(num(diff.map(t=>(t-delta)**2))/(diff.length*(diff.length-1))):null
  return {mixed:diff.length,n,positive:diff.filter(d=>d>0).length,negative:diff.filter(d=>d<0).length,
    delta:round4(delta),se:round4(se)}
}
function descriptive(xs){
  const avg=fn=>round4(mean(xs.map(({f,prev})=>fn(f,prev))))
  return {...countY(xs),averages:{
    ...mapObject(['units','hp','income','points','buildings','heroes','losses'],k=>avg(f=>f[k])),
    carry:avg(f=>f.stock.gold-f.income),lossesWindow:avg((f,p)=>f.losses-(p?.losses??0)),
    strikes:avg(f=>count(f,'strikes')),incoming:avg(f=>count(f,'incoming')),
    stock:mapObject(resources,k=>avg(f=>f.stock[k])),
    use:mapObject([...reserve,'hawkbrew','potion','laurel'],k=>avg(f=>count(f,'use/'+k))),
    order:mapObject(['charge','march','ward'],k=>avg(f=>count(f,'order/'+k))),
    ledger:mapObject(featureList,g=>({times:avg(f=>f.purchases[g]??0),
      ...mapObject(resources,k=>avg(f=>f.expenses[g]?.[k]??0))}))
  }}
}
export function analyze(rows,round){
  const xs=riskSet(rows,round),active=new Set(xs.map(x=>x.t.hash))
  const omitted=rows.filter(t=>!active.has(t.hash))
  const stratum=x=>[x.t.rule.mode,x.t.seat,x.contact].join('/')
  const bands={city:x=>x.t.rule.mode==='city',war:x=>x.t.rule.mode==='war',contact:x=>x.flags.contact,
    quiet:x=>!x.flags.contact,first:x=>x.t.index<=37,second:x=>x.t.index>=38}
  const strata=mapObject(Object.keys(bands),k=>xs.filter(bands[k]))
  return {round,all:tally(rows),eligible:countY(xs),excluded:tally(omitted),
    timeout:countY(xs.filter(x=>x.t.label.timeout)),maps:new Set(xs.map(x=>x.t.terrain)).size,
    won:descriptive(xs.filter(x=>x.t.label.win)),notWon:descriptive(xs.filter(x=>!x.t.label.win)),
    flags:mapObject(Object.keys(xs[0]?.flags??{}),k=>({
      ...compare(xs,k),map:contrast(xs,k),modeSeatContact:contrast(xs,k,stratum),
      by:mapObject(Object.keys(bands),b=>({...compare(strata[b],k),map:contrast(strata[b],k)}))
    }))}
}
export function load(){
  const {dir,key,plan}=corpus()
  const summary=read(join(dir,'source.json')),rows=read(join(dir,'rows.json'))
  assert.equal(summary.key,key)
  assert.equal(digest(read(join(dir,'plan.json'))),digest(plan))
  assert.equal(summary.hash,digest(rows))
  assert.equal(rows.length,540)
  assert.equal(summary.seats,540)
  assert.equal(summary.maps,180)
  for(const b of plan.groups)assert.equal(digest(read(join(dir,'batch-'+b.index+'.json'))),digest(rows.filter(t=>t.index===b.index)))
  validate(rows)
  return {dir,key,rows,summary}
}
export function report(verify=false){
  const {dir,rows,summary}=load(),games=unique(rows),revision=version([import.meta.url])
  const copy=rows.filter(t=>!games.includes(t)).map(({hash,i,seat})=>({hash,i,seat,kept:games.find(t=>t.hash===hash).seat}))
  const audits=timelines(games)
  for(const [i,t] of games.entries())for(const [j,f] of t.frames.entries())f.window=audits[i].windows[j].flags
  const players=mapObject([2,3,4],n=>mapObject(marks,r=>analyze(games.filter(t=>t.players===n),r)))
  const body={summary,revision,copy,games:games.length,auditHash:digest(audits),players}
  const key=digest(body),folder=join(dir,key)
  write(folder,'timeline',audits,verify)
  write(folder,'stats',body,verify)
  return {folder,key,body}
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{extract:{type:'boolean'},report:{type:'boolean'},verify:{type:'boolean'}}})
  if(v.extract){const {summary,dir}=collect(v.verify);console.log(JSON.stringify({dir,summary}))}
  if(v.report){const {folder,key,body}=report(v.verify);console.log({folder,key,games:body.games})}
}

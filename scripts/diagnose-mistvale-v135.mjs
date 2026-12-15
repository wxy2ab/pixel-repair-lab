// Replay the deployed V13.4, never the pre-equipment model. The mirror
// only consumes orders after the actor has chosen them. Neither side can
// access the other side's vision mask, stockpile, future moves or outcome.
import assert from 'node:assert/strict'
import {workerData} from 'node:worker_threads'
import {batch,output,rows,sha,src} from './mistvale-parallel.mjs'
import {match} from './arena-mistvale-v13.mjs'
import {M} from './mistvale-v134-release.mjs'
import {createFFA,playFFA} from './mistvale-free-for-all.mjs'

const file=new URL(import.meta.url)
const url=k=>new URL('../training/mistvale/'+k,file)
const dest=k=>url('q-v135/diagnosis/'+k)
const {distance:d,economy:E,villageKey:key}=M
const sum=(xs,f=x=>x)=>xs.reduce((s,t,i)=>s+Number(f(t,i)),0)
const round=n=>Math.round(1000*n)/1000
const mean=xs=>xs.length?round(sum(xs)/xs.length):null
const chief=u=>u.type==='leader'
const timed=g=>g.result.reason==='timeout'
const windowSize=10

// Per-seat income is measured on that seat's turn. The FFA adapter rotates
// labels; use physical seat numbers in logs, even across world-round changes.
function replay(record){
  const {i,config,seat,result}=record
  const api=Object.assign(Object.create(M),{v13Turn:s=>M.v134Turn(s),v12dTurn:s=>M.v131Turn(s)})
  const g=createFFA(config),{s}=g,n=config.sides
  const frames=Array.from({length:windowSize},(_,i)=>({
    round:result.rounds-windowSize+i+1,
    armies:config.races.map(()=>({hires:0,cost:0,loss:0,sold:0,captured:[],heal:{},shots:0,combat:0,damage:0}))
  }))
  const get=()=>frames[s.round-(result.rounds-windowSize+1)]
  const physical=(k,j=s.seat)=>k<0||k==null?-1:(j+k)%n
  function start(v,j){
    const frame=get()
    if(!frame)return
    assert.equal(j,g.side)
    const map=M.mapOf(s),group=frame.armies[j],us=s.units.filter(u=>!u.side)
    const lord=us.find(chief),town=s.eco.sites.filter(b=>b&&!b.side)
    const villages=Object.values(s.villages).filter(k=>k===0).length
    Object.assign(group,{start:{units:us.length,hp:sum(us,u=>u.hp),leader:lord?.hp??0,
      slots:M.recruitCells(s).length,income:M.income(s),gold:s.gold[0],villages,
      mines:s.eco.owners.filter(k=>k===0).length,buildings:town.length,
      marketGold:sum(town,b=>b.type==='market'?(E.rankOf(b).output.gold??0):0),
      buildingGold:sum(town,b=>E.rankOf(b).output.gold??0),
      potion:E.has(s,0,'sanctum')&&M.ecoStock(s).wood>=2&&M.ecoStock(s).crystal>=1}})
    if(j!==seat)return
    // Estimate available targets from visible ownership and legal reachable
    // cells. This is a count of options, not of simultaneous captures.
    const line=us.filter(u=>!chief(u))
    const visible=u=>v.units.some(b=>u.id===b.id)
    frame.targets=s.units.filter(u=>u.side&&chief(u)).map(u=>({
      seat:physical(u.side),seen:visible(u),hp:u.hp,
      close:sum(line,x=>d(u,x)<=5),guards:sum(s.units,x=>x!==u&&x.side===u.side&&d(u,x)<=5),
      within:sum(line,x=>d(u,x)<=10)
    }))
    const sites=new Map()
    function add(p,side,type){
      if(side>0&&(!v.fog||M.explored(v,p)))sites.set(key(p),{seat:physical(side),type})
    }
    map.economy.sources.forEach((p,i)=>add(p,v.eco.owners[i],'mine'))
    map.economy.villages.forEach(p=>add(p,v.villages[key(p)],'village'))
    map.economy.plots.forEach((p,i)=>add(p,v.eco.sites[i]?.side,v.eco.sites[i]?.type))
    const open=new Set()
    for(const u of line)if(u.mp&&!u.acted&&!u.guard)for(const p of M.moves(v,u.id,true,true)){
      const k=key(p)
      if(sites.has(k))open.add(k)
    }
    frame.options=[...open].map(k=>({...sites.get(k),pos:k}))
  }
  function observe(v,j,a){
    const frame=get(),turn=s.round
    // Healing from the end command belongs to the new seat's turn.
    if(!frame&&turn<result.rounds-windowSize){g.act(a);return}
    const ours=frame?.armies[j]
    const gold=s.gold[0]
    let ownership
    if(frame&&a.kind==='move'){
      const m=M.mapOf(s).economy
      ownership=new Map()
      for(const p of m.villages)ownership.set(key(p),{type:'village',from:physical(s.villages[key(p)])})
      m.sources.forEach((p,i)=>ownership.set(key(p),{type:'mine',from:physical(s.eco.owners[i])}))
      m.plots.forEach((p,i)=>{
        const b=s.eco.sites[i]
        if(b)ownership.set(key(p),{type:b.type,from:physical(b.side),level:E.siteLevel(b)})
      })
    }
    if(frame&&j===seat){
      for(const t of frame.targets)if(v.units.some(x=>x.side&&chief(x)&&physical(x.side)===t.seat))t.spotted=true
      if(a.kind==='attack'||a.kind==='skill'){
        const target=s.units.find(u=>u.id===a.target)
        if(target?.side){
          const to=frame.armies[physical(target.side)]
          to.combat++
          if(chief(target))to.shots++
        }
      }
    }
    if(frame&&a.kind==='end'){
      ours.remaining=gold
      ours.freeSlots=M.recruitCells(s).length
    }
    // The last unit can be killed on its own action. Its seat survives
    // in the event even if the live board has already rotated to a rival.
    const roster=new Map(s.units.map(u=>[u.id,{owner:physical(u.side),lord:chief(u)}]))
    const events=g.act(a)
    if(!events)throw Error('Mirror rejected action')
    if(frame&&a.kind==='recruit'){
      ours.hires++
      ours.cost+=gold-s.gold[0]
    }
    if(frame&&a.op==='sell')ours.sold+=s.gold[0]-gold
    let opened=false,building=false
    for(const e of events){
      if(e.kind==='turn'){opened=true;continue}
      const targetFrame=opened?get():frame
      if(!targetFrame)continue
      const player=opened?s.seat:j
      const u=roster.get(e.id)
      if(e.kind==='death'&&u)targetFrame.armies[u.owner].loss++
      if(e.kind==='heal'&&u?.lord){
        const owner=u.owner
        let cause=a.kind==='use'?a.item:a.kind==='order'?'order':a.kind==='skill'?'skill':'drain'
        if(opened){
          const project=s.eco.projects?.[0]
          const bonus=project?M.projects[project.type].stages[project.level-1].heal:0
          // ecoTurn heals before the keep/adjacency/hero tick.
          cause=bonus&&!building?'project':'passive'
          building=true
        }
        const healing=targetFrame.armies[owner].heal
        const item=healing[cause]??=[0,0]
        item[0]++
        item[1]+=e.amount
      }
      if(e.kind==='capture'||e.kind==='economy'&&e.op==='occupy'){
        const pos=key(e),prior=ownership?.get(pos)
        targetFrame.armies[player].captured.push({pos,...(prior??{type:e.type??'village',from:-1})})
      }
      if((e.kind==='strike'||e.kind==='skill')&&e.damage>0){
        const to=roster.get(e.target)
        if(u?.owner===seat&&to?.lord&&to.owner!==seat)
          targetFrame.armies[to.owner].damage+=e.damage
      }
    }
  }
  try{
    const wrapped=(cfg,players,onTurn,onAction)=>playFFA(cfg,players,(v,j,driver)=>{
      onTurn(v,j,driver)
      start(v,j)
    },(v,j,a)=>{onAction(v,j,a);observe(v,j,a)})
    const played=match({i,config,seat},{M:api,playFFA:wrapped})
    for(const key in played)assert.deepEqual(played[key],record[key],key)
    const mirror=g.result()
    for(const key in mirror)if(key!=='remnantTurns')assert.deepEqual(mirror[key],played.result[key],key)
    return {...record,frames}
  }finally{g.dispose()}
}

async function main(){
  const prior='q-v133/head/final',current='q-v134/ember/replay'
  const check=k=>{
    const hash=sha(src(url(k+'.jsonl')))
    assert.equal(hash,JSON.parse(src(url(k+'.json'))).sha)
    return hash
  }
  const baseline=check(prior),source=check(current)
  const before=rows(url(prior+'.jsonl')),after=rows(url(current+'.jsonl'))
  const jobs=after.flatMap((t,j)=>{
    const old=before[j]
    for(const k of ['seat','config','openingHash','terrainHash'])assert.deepEqual(old[k],t[k])
    const origin=timed(old)?'repeat':old.result.winner===t.seat?'oldWin':'oldLoss'
    return timed(t)?[{...t,origin}]:[]
  })
  assert.equal(jobs.length,126)
  assert.equal(sum(jobs,t=>t.origin==='repeat'),98)
  const summaryOnly=process.argv.includes('--summary')
  if(summaryOnly)assert.equal(process.argv.at(-1),'--verify')
  const cases=summaryOnly?rows(dest('cases.jsonl')):await batch(file,'diagnose135/'+source,jobs,replay,process.argv[2])
  if(!cases)return
  assert.equal(jobs.length,cases.length)
  for(const [j,{frames,...record}] of cases.entries()){
    assert.deepEqual(record,jobs[j])
    assert.equal(frames.length,windowSize)
    assert.equal(frames.at(-1).round,record.result.rounds)
    assert.ok(frames.every(f=>f.armies.length===record.config.sides))
  }
  const lines=cases.map(t=>JSON.stringify(t)+'\n').join('')
  output(dest('cases.jsonl'),lines)
  const report={baseline,source,sha:sha(lines),windowSize,...summarize(cases)}
  output(dest('summary.json'),JSON.stringify(report,null,2)+'\n')
  console.log(report.sha,report.all.games)
}
// Compare follow-up against the same physical lord on the next friendly
// activation. Count only pairs with a full following round. Use the
// defender's observed turn position in the seat order when counting heals.
const hpHealed=army=>sum(Object.values(army.heal),([n,hp])=>hp)
const healing=armies=>{
  const output={}
  for(const {heal} of armies)for(const [type,[events,hp]] of Object.entries(heal)){
    const k=output[type]??={events:0,hp:0}
    k.events+=events
    k.hp+=hp
  }
  return output
}
const siteClass=t=>['mine','village'].includes(t.type)?t.type:'building'
function cuts(g){
  const hits=[]
  for(const f of g.frames){
    const options=f.options??[]
    const swept=f.armies[g.seat].captured.filter(x=>x.from>=0)
    for(const p of options)hits.push({type:p.type,reachable:true,taken:swept.some(q=>q.pos===p.pos)})
    for(const p of swept)if(!options.some(q=>q.pos===p.pos))hits.push({type:p.type,reachable:false,taken:true})
  }
  return hits
}
function contact(g){
  const {frames,seat:j}=g
  const rows=[]
  for(const [k,f] of frames.entries())for(const [i,b] of f.armies.entries()){
    if(!b.shots)continue
    assert.notEqual(i,j)
    const row={shots:b.shots}
    const next=frames[k+1]
    if(next){
      const enemy=f.armies[i]
      // A hit after the defender moved in this round is followed by the
      // defender's next-round turn. A hit before it uses this round's turn.
      const response=i>j?enemy:next.armies[i]
      const target=next.targets?.find(t=>t.seat===i)
      if(target){
        row.response=response
        row.again=next.armies[i].shots>0
        row.mass=next.armies[i].shots>=2
        row.recovered=hpHealed(response)
        row.near=target.close
        row.seen=target.seen
      }
    }
    rows.push(row)
  }
  return rows
}
function measures(g){
  const {frames,seat:j,result:r}=g
  const active=r.outAt[j]===null
  const troops=frames.flatMap(f=>f.armies.filter((a,k)=>k!==j))
  const contactRows=contact(g)
  const hits=cuts(g)
  const has=t=>frames.some(f=>f.targets?.some(t))
  let best=0
  for(let i=0;i<g.config.sides;i++){
    let streak=0
    for(const f of frames){
      streak=f.armies[i].shots?streak+1:0
      best=Math.max(best,streak)
    }
  }
  return {
    g,active,origin:g.origin,ahead:active&&r.hp[j]===Math.max(...r.hp),
    dominant:active&&2*r.hp[j]>sum(r.hp),hero:!!r.lordHP[j],city:r.city[j].complete,
    opposingLord:r.lordHP.some((x,k)=>k!==j&&x>0),
    staleEnemy:r.lordHP.some((x,k)=>k!==j&&x>=50),
    spotted:has(t=>t.spotted),within5:has(t=>t.close>0),cluster:has(t=>t.close>=3),
    broad:has(t=>t.within>=5),split:frames.some(f=>sum(f.armies,x=>x.combat>0)>=2),
    best,hit:contactRows.length>0,focus:contactRows.some(x=>x.shots>=2),
    healed:contactRows.some(x=>x.recovered>0),
    trades:hits.some(x=>x.taken),reachable:hits.some(x=>x.reachable),
    combat:sum(troops,a=>a.combat),castle:sum(troops,a=>a.shots),damage:sum(troops,a=>a.damage),
    army:frames.map(f=>f.armies[j]),troops,contactRows,hits
  }
}
function economy(armies){
  const starts=armies.filter(a=>a.start?.leader)
  const hires=sum(armies,a=>a.hires),cost=sum(armies,a=>a.cost),losses=sum(armies,a=>a.loss)
  const gold=sum(starts,a=>a.start.income),market=sum(starts,a=>a.start.marketGold)
  const villages=sum(starts,a=>3*a.start.villages),buildings=sum(starts,a=>a.start.buildingGold)
  const sold=sum(starts,a=>a.sold)
  const budget=gold+sold
  const fraction=n=>budget?round(n/budget):null
  return {turnsWithLord:starts.length,hires,cost,losses,replaced:losses?round(hires/losses):null,
    gold,market,buildings,villages,sold,
    shares:{villages:fraction(villages),markets:fraction(market),buildings:fraction(buildings),
      otherIncome:fraction(gold-villages-buildings),sales:fraction(sold)},
    meanHire:hires?round(cost/hires):null,meanIncome:mean(starts.map(a=>a.start.income)),
    lowFunds:sum(starts,a=>a.start.gold<14),meanEnd:mean(starts.map(a=>a.remaining).filter(Number.isFinite)),
    openCastle:sum(starts,a=>a.freeSlots>0),underfunded:sum(starts,a=>a.freeSlots>0&&a.remaining<14),
    heal:healing(armies),hp:sum(armies,hpHealed)}
}
function group(items){
  const games=items.length
  const count=k=>sum(items,t=>!!t[k])
  const troops=items.flatMap(t=>t.troops)
  const hits=items.flatMap(t=>t.hits),contact=items.flatMap(t=>t.contactRows)
  const response=contact.filter(t=>t.response)
  const silence=response.filter(t=>!t.again)
  const captures=Object.fromEntries(['mine','village','building','market','forge','sanctum'].map(k=>{
    const same=t=>siteClass(t)===k||t.type===k
    const scope=hits.filter(same)
    return [k,{reachableGames:sum(items,t=>t.hits.some(x=>same(x)&&x.reachable)),
      takenGames:sum(items,t=>t.hits.some(x=>same(x)&&x.taken)),
      options:sum(scope,t=>t.reachable),onOffer:sum(scope,t=>t.reachable&&t.taken),total:sum(scope,t=>t.taken)}]
  }))
  return {games,leading:count('ahead'),dominant:count('dominant'),lord:count('hero'),city:count('city'),
    opposingLord:count('opposingLord'),over50:count('staleEnemy'),spotted:count('spotted'),
    within5:count('within5'),threeWithin5:count('cluster'),fiveWithin10:count('broad'),
    split:count('split'),hit:count('hit'),multiStrike:count('focus'),healedResponse:count('healed'),
    consecutive2:sum(items,t=>t.best>=2),consecutive3:sum(items,t=>t.best>=3),
    attacks:sum(items,t=>t.combat),lordAttacks:sum(items,t=>t.castle),damageByChallenger:sum(items,t=>t.damage),
    targets:{attackTurns:contact.length,opportunities:response.length,
      immediate:sum(response,t=>t.again),multiple:sum(response,t=>t.mass),
      lossOfContact:sum(silence,t=>!t.seen),noEscort:sum(silence,t=>!t.near),
      healed:sum(response,t=>t.recovered>0),recovered:sum(response,t=>t.recovered),
      healing:healing(response.map(t=>t.response)),
      hasSupplies:sum(response,t=>!!t.response.start?.potion),
      drinksWithSupplies:sum(response,t=>!!t.response.start?.potion&&!!t.response.heal.potion),
      drinksWithoutSupplies:sum(response,t=>!t.response.start?.potion&&!!t.response.heal.potion),
      reinforcements:sum(response,t=>t.response.hires),hires:sum(response,t=>t.response.hires>0)},
    own:economy(items.flatMap(t=>t.army)),opponents:economy(troops),
    reachable:count('reachable'),captured:count('trades'),captures}
}
function summarize(cases){
  const data=cases.map(measures)
  const live=data.filter(x=>x.active)
  const countBy=key=>Object.fromEntries(Object.entries(Object.groupBy(data,key)).map(([k,v])=>[k,v.length]))
  const subset=test=>{
    const total=data.filter(test),alive=total.filter(t=>t.active)
    return {games:total.length,eliminated:total.length-alive.length,active:group(alive)}
  }
  return {all:subset(()=>true),repeat:subset(t=>t.origin==='repeat'),
    added:subset(t=>t.origin!=='repeat'),leading:group(live.filter(t=>t.ahead)),
    dominant:group(live.filter(t=>t.dominant)),origin:countBy(t=>t.origin),
    sides:countBy(t=>t.g.config.sides),limits:countBy(t=>t.g.config.townLimits?.actions??'open'),
    modes:countBy(t=>t.g.config.mode),rules:countBy(t=>t.g.config.victory),
    race:countBy(t=>t.g.config.races[t.g.seat]),fog:countBy(t=>t.g.config.fog)}
}
if(import.meta.main||workerData?.startsWith('diagnose135/'))await main()

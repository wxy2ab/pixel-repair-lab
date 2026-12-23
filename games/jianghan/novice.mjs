import assert from 'node:assert/strict'
import {Worker,isMainThread,parentPort,workerData} from 'node:worker_threads'
import {writeFileSync,mkdirSync} from 'node:fs'
import {dirname,resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {newGame,order,advance,proceed} from './engine.js'
import {briefing,homeCity,routes} from './advisor.js'
import {cities,regular} from './core.js'
import {rulers} from './realm.js'
import {support,willing,affinity} from './politics-shared.js'
import {validSeed} from './seed.js'

const scenarios=['standard','frontier','delta']
// V7 reference. Follow the active path as well as the first three cards.
// Include explicit manual instructions with a concrete choice and quantity.
// No independent target selection when the card only says to review something.
function previousOrder(s,q){
  if(q.order)return q.order
  const {id,local:l,city}=q,c=s.cities[city],other=l?.target
  if(id==='war-draft')return {type:'war.recruit',city,n:l.recruit}
  if(id.startsWith('pact-'))return {type:'politics.letter',kind:id.split('-')[1],other,city}
  if(id.startsWith('courtesy-'))return {type:'politics.gift',other,city}
  if(id==='welfare-expand'&&other){
    if(support(s,other)===s.player)return {type:'politics.letter',kind:'accede',other,city}
    if(willing(s,s.player,other,'alliance'))return {type:'politics.letter',kind:'endorse',other,city}
    if(affinity(s,s.player,other)>=25)return {type:'politics.letter',kind:'alliance',other,city}
    if(willing(s,s.player,other,'commerce'))return {type:'politics.gift',other,city}
    return {type:'politics.letter',kind:'commerce',other,city}
  }
  if(id.startsWith('purchase-'))return {type:'politics.buy',city,from:l.from,to:city,item:l.item,n:l.qty,min:1,road:l.road,limit:l.limit}
  if(id==='weave'&&c.craft!=='goods')return {type:'economy.policy',city,field:'craft',value:'goods'}
  if(q.tab==='build'&&(l?.building||id==='market')){
    const k=l?.building||'market'
    return {type:'economy.build',city,id:k,mode:c.damaged.includes(k)?'repair':'build'}
  }
}
function previous(s){
  const cid=homeCity(s)?.id,orders=[],tried=new Set()
  for(let i=0;i<16;i++){
    const next=['now',s.target].flatMap(topic=>briefing(s,cid,topic,orders)?.steps||[]).find(q=>!tried.has(q.city+q.id)&&previousOrder(s,q))
    if(!next)break
    tried.add(next.city+next.id)
    const o=previousOrder(s,next)
    if(!order(s,o))orders.push({o,advice:next.id})
  }
  return orders
}
const peakKeys=['owned','secure','votes','trade','exports','peers','reach','qualified','reputation','cash','streak']
function run(spec,planner,trace){
  const {scenario,player,target,seed}=spec
  const s=newGame({scenario,seed,player,manual:false})
  s.target=target
  const row={scenario,seed:s.seed,player,target,month:0,winner:'',paths:'',success:0,orders:0,empty:0,longest:0,attacks:0,trips:0,food:0,arrears:0}
  for(const k of peakKeys)row[k]=0
  // Keep the historical CSV format unless an opening-seat audit is requested.
  const home=spec.seats&&cities(s,player).find(c=>c.seat)
  if(home)Object.assign(row,{home:home.id,lost:0,occupier:'-',recovered:0,away:0,seatless:0,lastMarch:0,left:0,firstBallot:0})
  let gap=0
  while(s.phase==='plan'){
    assert(!s.auto&&!s.testing&&s.month<=120)
    const f=s.factions[player],month=s.month
    const orders=planner?planner(s):previous(s)
    row.orders+=orders.length
    if(!orders.length)row.empty++
    gap=orders.length?0:gap+1
    row.longest=Math.max(row.longest,gap)
    row.attacks+=orders.filter(x=>x.o.type==='war.march'&&x.o.mission==='assault').length
    if(!row.lost&&home?.march&&home.owner===player&&home.march.type==='assault'){
      row.lastMarch=month
      row.left=regular(home)-home.march.n
    }
    advance(s)
    while(s.phase==='asylum')proceed(s,false)
    const r=f.stats||{}
    if(home){
      const owner=s.cities[home.id].owner
      if(owner!==player){
        if(!row.lost){row.lost=month;row.occupier=owner}
        row.away++
      }else if(row.lost&&!row.recovered)row.recovered=month
      if(!r.seats)row.seatless++
      if(!row.firstBallot&&f.streak?.politics)row.firstBallot=month
    }
    const end={...r,qualified:r.qualified?.length||0,reputation:f.rep,cash:f.cash,streak:f.streak?.[target]||0}
    for(const k of peakKeys)row[k]=Math.max(row[k],end[k]||0)
    row.trips=s.adventure.trips
    row.food+=Number(s.report.cities.some(v=>v.ledger.shortage||v.ledger.armyShortage))
    row.arrears+=Number(s.report.cities.some(v=>v.ledger.salaryGap||v.ledger.wageGap))
    if(trace)console.log(month,orders.map(x=>x.label||x.advice).join(' / '),JSON.stringify({cash:f.cash,rep:f.rep,streak:f.streak,...r,units:cities(s,player).map(c=>[c.id,regular(c),c.grain,c.approval,c.order,c.health,c.goodMonths])}))
  }
  assert.equal(s.phase,'over')
  const {winner,paths,month}=s.result
  return Object.assign(row,{month,winner:winner||'-',paths:paths.join('+')||(winner?'score':'elimination'),success:Number(winner===player&&paths.includes(target))})
}
async function runner(mode){
  if(mode==='v7')return null
  const {monthlyPlan,visitDecision}=await import('./advisor-plan.js')
  // Intentional separation: play the displayed orders via the ordinary player
  // API, never adopt the planner's working state or run an AI player turn.
  return s=>{
    const list=[]
    function take(steps){
      for(const step of steps){
        assert.ok(step.label&&step.o)
        assert.equal(order(s,structuredClone(step.o)),undefined,JSON.stringify([s.scenario,s.player,s.month,step]))
        list.push(step)
      }
    }
    take(monthlyPlan(s,{legacyPolitics:mode==='v8',legacyV9:mode==='v9',legacyV10:mode==='v10',legacyV11:mode==='v11'}).steps)
    if(s.adventure.trip?.choice===null)take(visitDecision(s).steps)
    return list
  }
}
if(!isMainThread&&workerData?.novice){
  const planner=await runner(workerData.mode)
  parentPort.on('message',spec=>parentPort.postMessage(run(spec,planner,false)))
}else if(isMainThread&&resolve(process.argv[1]||'')===fileURLToPath(import.meta.url)){
  const arg=k=>process.argv.find(x=>x.startsWith('--'+k+'='))?.split('=')[1]
  const select=(k,values)=>{
    const chosen=arg(k)?.split(',')||values
    assert(chosen.every(v=>values.includes(v)),k)
    return chosen
  }
  const seeds=arg('seeds')?.split(',').map(Number)||[undefined]
  assert(seeds.every(n=>n===undefined||validSeed(n)))
  const specs=[],seats=process.argv.includes('--seats')
  for(const seed of seeds)for(const scenario of select('scenario',scenarios))for(const player of select('player',rulers))for(const target of select('target',routes))specs.push({scenario,seed,player,target,seats})
  const mode=arg('mode')||'plan',jobs=Math.min(specs.length,Number(arg('jobs')||8))
  assert(Number.isInteger(jobs)&&jobs>=1&&['plan','v7','v8','v9','v10','v11'].includes(mode))
  const rows=[]
  if(process.argv.includes('--trace')||jobs===1){
    const planner=await runner(mode)
    for(const spec of specs)rows.push(run(spec,planner,process.argv.includes('--trace')))
  }else{
    let next=0
    await Promise.all(Array.from({length:jobs},()=>new Promise((done,fail)=>{
      const worker=new Worker(new URL(import.meta.url),{workerData:{novice:true,mode}})
      let i
      const send=()=>{
        i=next++
        if(i<specs.length)worker.postMessage(specs[i])
        else worker.terminate().then(done,fail)
      }
      worker.on('error',fail)
      worker.on('message',row=>{rows[i]=row;send()})
      send()
    })))
  }
  if(arg('out')){
    mkdirSync(dirname(arg('out')),{recursive:true})
    writeFileSync(arg('out'),[Object.keys(rows[0]).join(','),...rows.map(r=>Object.values(r).join(','))].join('\n')+'\n')
  }
  for(const id of routes){
    const group=rows.filter(r=>r.target===id)
    if(!group.length)continue
    const sum=k=>group.reduce((v,r)=>v+r[k],0)
    console.log(id,sum('success')+'/'+group.length,'off-path',group.filter(r=>r.player===r.winner&&!r.success).length,'idle',sum('empty')+'/'+sum('month'),'attacks',sum('attacks'))
  }
  if(rows.length===1)console.log(rows[0])
}

import {advance,newGame,order,proceed} from './engine.js'
import {rulers} from './realm.js'
import {D,cities,pop,regular} from './core.js'
import {currentCard,decisionCheck,deliveryCheck,getAdventure,gearCheck,travelCheck,usageCheck} from './adventure-rules.js'
import {relics,routes as destinations} from './adventure-content.js'
import {decode} from './saves.js'
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {Worker,isMainThread,parentPort,workerData} from 'node:worker_threads'
import assert from 'node:assert/strict'

import {validSeed,maxSeed,draw} from './seed.js'
const scenarios=['standard','frontier','delta']
const routes=['military','politics','economy','welfare']
const expeditions=['trips','accepted','won','failed','refused','used','equipped','recruited']
const combat=['triggers','counters','weaknesses']
const fields=[...expeditions,...combat]

// The observer keeps a separate save slot for its own treasury. Compare in
// ruler order so changing the observer cannot hide differences in AI choices.
function activities(s,totals,regiments){
  for(const clash of s.report.clashes){
    for(const record of clash.skills||[]){
      // A muster city can change hands. Its doctrine is counted under the
      // city and the owner that fought, not whoever owns it next month.
      const home=regiments[record.city]
      home.participations++
      home.armed=1
      home.fought=1
      if(record.triggers)home.activated=1
      if(record.effective){
        assert.ok(record.effective<=record.triggers&&record.example.damage!==record.example.base)
        home.effective+=record.effective
        for(const mode of ['main','drill','cover'])home[mode]+=record[mode]
        assert.equal(record.main+record.drill+record.cover,record.effective)
        home.affected=1
        home.example??={scenario:s.scenario,seed:s.seed,month:s.report.month,id:clash.id,field:clash.field,owner:record.owner,battle:clash.city,...record.example}
      }
      for(const key of combat){
        assert.ok(Number.isSafeInteger(record[key])&&record[key]>=0,'Invalid '+key)
        home[key]+=record[key]
        if(rulers.includes(record.owner))totals[record.owner][key]+=record[key]
      }
    }
  }
  return rulers.map(id=>{
    const a=getAdventure(s,id)
    for(const key of expeditions){
      assert.ok(Number.isSafeInteger(a[key])&&a[key]>=totals[id][key],id+' invalid '+key)
      totals[id][key]=a[key]
    }
    assert.equal(a.accepted,a.won+a.failed+a.active.length,id+' commissions')
    return [{...totals[id]},a.inventory,a.gear,a.active,a.offers,a.cursors]
  })
}

export function simulate(scenario,seed,player='F1',options={}){
  return run(scenario,seed,player,options)
}

function run(scenario,seed,player,options,months,trace,compare=true){
  const s=newGame({scenario,seed,player,auto:true,...options})
  const activity=Object.fromEntries(rulers.map(id=>[id,Object.fromEntries(fields.map(k=>[k,0]))]))
  const regiments=Object.fromEntries(D.localities.map(p=>[p.city,{armed:0,fought:0,activated:0,affected:0,participations:0,triggers:0,counters:0,weaknesses:0,effective:0,main:0,drill:0,cover:0}]))
  let battles=0
  const log=[]
  for(let i=1;i<=120;i++){
    for(const row of D.localities)if(s.cities[row.city].troops[row.unit]>0)regiments[row.city].armed=1
    advance(s)
    if(trace)observeMap(s,trace,i)
    const ledger=activities(s,activity,regiments)
    battles+=s.report.clashes.length
    if(months){
      // advance() normally opens the next month. Use the closing report and
      // the values frozen by judge(), before next month's accessions and fees.
      const {cash,rep,soldiers}=s.report.end
      const {stats,streak}=s.factions[player]
      const {owned,seats,secure,votes,trade,exports,peers,reach,accepted,peace,fit,qualified}=stats||{}
      const clashes=s.report.clashes.map(({id,winner,loser,city,conquest,skills})=>({id,winner,loser,city,conquest,skills:skills||[]}))
      months.push({month:i,cash,rep,soldiers,owned,seats,secure,votes,trade,exports,peers,reach,
        accepted,peace,fit,qualified,streak:{...streak},activity:{...activity[player]},clashes})
    }
    for(const c of Object.values(s.cities)){
      for(const n of [c.grain,pop(c),regular(c),c.reserve,c.farm,c.labor,c.stone,c.goods,c.horse,c.wood,c.iron]){
        assert.ok(Number.isSafeInteger(n)&&n>=0,[scenario,seed,player,i,c.id,'invalid stock',n].join(' '))
      }
    }
    for(const f of Object.values(s.factions))assert.ok(Number.isSafeInteger(f.cash)&&f.cash>=0,[scenario,seed,i,f.id,'cash',f.cash].join(' '))
    // Serialize at month close, before any later transition can mutate the
    // arrays being compared. Compare every realm, including defeated houses.
    if(compare)log.push(JSON.stringify([Object.values(s.cities).map(c=>[c.owner,pop(c),c.grain,regular(c),c.blessings]),
      Object.values(s.factions).map(f=>[f.cash,f.rep,f.streak]),ledger,s.report.clashes.map(c=>c.skills)]))
    if(s.phase==='over')return {scenario,seed,month:i,winner:s.result.winner,paths:s.result.paths.join('+')||'score',battles,activity,regiments,log:log.join('\n')}
    assert.equal(s.phase,'plan')
  }
  throw Error('Campaign did not end')
}

// Proofs can only be generated from a normal start and a fully automatic game.
// Neither the proof nor the caller supplies orders, state, or rule overrides.
export function prove(scenario,seed,player){
  assert.ok(scenarios.includes(scenario)&&validSeed(seed)&&rulers.includes(player))
  const months=[]
  const {log,activity,regiments,...result}=run(scenario,seed,player,{},months)
  assert.equal(result.winner,player)
  return {version:1,player,...result,months}
}

export function replay(path){
  const expected=JSON.parse(readFileSync(path,'utf8'))
  const actual=prove(expected.scenario,expected.seed,expected.player)
  const {months,...result}=actual
  const {months:recorded,...header}=expected
  assert.deepEqual(result,header)
  assert.equal(months.length,recorded.length)
  for(const [i,turn] of months.entries()){
    assert.deepEqual(turn,recorded[i],`Replay diverged in month ${turn.month}`)
  }
  return actual
}

// These counters observe completed orders. They never participate in planning.
function observeMap(s,t,i){
  const {F2:a,F3:n,F4:j}=s.factions
  const owner=id=>s.cities[id].owner
  if(i===1)Object.assign(t,{lostSeat:0,firstCaptor:'-',seatFinal:'-',sixVotes:0,northPeak:0,
    baisha:0,fourCities:0,fourFit:0,exports:0,reach:0,merchants:0,tradeStreak:0,grainGate:'-',rockGate:'-',willowLost:0,
    nineFour:0,tenThree:0,tenFour:0,tenHeld:0,tenUnsecured:0,landStreak:0,firstWelfare:0,
    bashanPeak:0,bashanPass:0,bashanSecure:0,linhaiReach:0,linhaiTreasury:0,linhaiFirst:0,linhaiRush:0})
  const bashan=s.factions.F6, port=s.factions.F5
  t.bashanPeak=Math.max(t.bashanPeak,bashan.stats?.owned||0)
  if(owner('C22')==='F6'&&!t.bashanPass)t.bashanPass=i
  if(bashan.stats?.secure>=4&&!t.bashanSecure)t.bashanSecure=i
  if(port.stats?.reach>=6&&!t.linhaiReach)t.linhaiReach=i
  if(port.cash>=42000&&!t.linhaiTreasury)t.linhaiTreasury=i
  if(port.streak?.economy&&!t.linhaiFirst)t.linhaiFirst=i
  if(port.stats?.owned>=3&&i<=22)t.linhaiRush=1
  for(const id of rulers){
    const f=s.factions[id],r=f.stats
    if(!f.alive||!r)continue
    if(!t.firstWelfare&&f.streak?.welfare>=6)t.firstWelfare=i
    if(!t.landStreak&&f.streak?.military>=3)t.landStreak=i
    if(r.owned>=9 && r.secure>=4 && !t.nineFour)t.nineFour=i
    if(r.owned<10)continue
    if(r.secure>=3&&!t.tenThree)t.tenThree=i
    if(r.secure>=4&&!t.tenFour)t.tenFour=i
    if(r.seats>=4&&!t.tenHeld)t.tenHeld=i
    if(r.seats>=4&&r.secure<4&&!t.tenUnsecured)t.tenUnsecured=i
  }
  t.seatFinal=owner('C04')
  if(!t.lostSeat&&t.seatFinal!=='F2'){t.lostSeat=i;t.firstCaptor=t.seatFinal}
  if(a.stats?.votes>=6)t.sixVotes=1
  t.northPeak=Math.max(t.northPeak,n.stats?.owned||0)
  if(owner('C12')==='F4'&&!t.baisha)t.baisha=i
  if(owner('C11')!=='F4')t.willowLost=1
  if(j.stats?.owned>=4)t.fourCities=1
  if(j.stats?.qualified?.length>=4)t.fourFit=1
  if(j.stats?.exports>=4000)t.exports=1
  if(j.stats?.reach>=6)t.reach=1
  if(j.stats?.peers>=5)t.merchants=1
  if(j.streak?.economy)t.tradeStreak=1
  if(i===30){t.grainGate=owner('C02');t.rockGate=owner('C18')}
}

function check({scenario,seed,views}){
  const trace={}
  const {log,...summary}=run(scenario,seed,views[0],{},null,trace,views.length>1)
  for(const id of views.slice(1)){
    const {log:other,...result}=simulate(scenario,seed,id)
    if(other!==log){
      const expected=log.split('\n'),actual=other.split('\n')
      const i=expected.findIndex((entry,i)=>entry!==actual[i])
      throw Error(scenario+' seed '+seed+' observer '+id+' mismatch at month '+(i<0?expected.length+1:i+1))
    }
    assert.deepEqual(result,summary)
  }
  return {...summary,trace}
}

// A separate, non-tuning smoke test. Rotate the human seat and use only
// orders a player can submit in the UI. Let the normal game choose the
// scenario's default seed and play out its battles. Reload every month.
function playerCampaign({scenario,player}){
  let s=newGame({scenario,player,manual:false})
  const issue=o=>assert.equal(order(s,o),undefined,o.type)
  const visit=Object.keys(destinations)
  for(let i=1;i<=120;i++){
    const a=s.adventure,own=cities(s,player)
    const court=Object.values(s.people).filter(p=>p.owner===player)
    for(const c of own)if(!c.auto)issue({type:'economy.manage',city:c.id,field:'all'})
    for(const {key,until} of [...a.offers]){
      const accept=a.active.length<3&&!['battle','pact','guard'].includes(key)
      issue({type:'adventure.quest',key,until,accept})
    }
    for(const q of a.active)if(!deliveryCheck(s,q))issue({type:'adventure.deliver',key:q.key,start:q.start})
    for(const r of relics)if(a.inventory[r.id]){
      if(r.slot==='book'){
        const dest=own.find(c=>!usageCheck(s,r,c))
        if(dest)issue({type:'adventure.use',item:r.id,city:dest.id})
      }else if(!a.gear[r.id]){
        const target=court.find(p=>!gearCheck(s,r,p)&&!relics.some(v=>v.slot===r.slot&&a.gear[v.id]===p.id))
        if(target)issue({type:'adventure.equip',item:r.id,person:target.id})
      }
    }
    const p=court.find(p=>!travelCheck(s,s.cities[p.city],p))
    if(p){
      const route=visit[(i-1)%visit.length]
      issue({type:'adventure.go',city:p.city,person:p.id,route})
      const choice=currentCard(a.trip).choices.findIndex(v=>!decisionCheck(s,a.trip,v))
      if(choice>=0)issue({type:'adventure.decide',choice,route,index:a.trip.index})
    }
    advance(s)
    while(s.phase==='asylum')proceed(s,false)
    s=decode(JSON.stringify({s,cid:own[0]?.id||'C01',orders:[],base:null})).s
    if(s.phase==='over'){
      const rivals=rulers.filter(id=>id!==player).map(id=>getAdventure(s,id))
      const sum=k=>rivals.reduce((v,r)=>v+r[k],0)
      assert.ok(s.adventure.trips&&s.adventure.won&&s.adventure.equipped)
      assert.ok(sum('trips')&&sum('won')&&sum('used')&&sum('equipped'))
      return {scenario,seed:s.seed,player,month:i,winner:s.result.winner||'-',route:s.result.paths.join('+')||'elimination',
        player_trips:s.adventure.trips,ai_trips:sum('trips'),ai_completed:sum('won'),ai_charters:sum('used'),ai_equipped:sum('equipped')}
    }
    assert.equal(s.phase,'plan')
  }
  throw Error('Player campaign did not end')
}

const runCase=spec=>spec.player?playerCampaign(spec):check(spec)

function group(batch){
  return new Promise((resolve,reject)=>{
    const worker=new Worker(new URL(import.meta.url),{workerData:{jianghan:batch}})
    worker.once('message',resolve)
    worker.once('error',reject)
    worker.once('exit',code=>{if(code)reject(Error('Simulation worker exited '+code))})
  })
}

function writeProofs(dir,rows,views){
  const proofs=routes.map(route=>{
    const row=rows.find(r=>r.paths===route)
    assert.ok(row,'No single-route victory for '+route)
    const proof=prove(row.scenario,row.seed,row.winner)
    assert.equal(proof.paths,route)
    assert.equal(proof.month,row.month)
    return proof
  })
  mkdirSync(dir,{recursive:true})
  const csv=['scenario,seed,month,winner,route,battles,observer_runs',...rows.map(({activity,regiments,trace,...row})=>[...Object.values(row),views].join(','))]
  writeFileSync(join(dir,'balance.csv'),csv.join('\n')+'\n')
  const map=['scenario,seed,'+Object.keys(rows[0].trace).join(','),...rows.map(({scenario,seed,trace})=>[scenario,seed,...Object.values(trace)].join(','))]
  writeFileSync(join(dir,'map.csv'),map.join('\n')+'\n')
  const actions=[['scenario','seed','ruler',...fields].join(','), ...rows.flatMap(({scenario,seed,activity})=>
    rulers.map(id=>[scenario,seed,id,...fields.map(k=>activity[id][k])].join(',')))]
  writeFileSync(join(dir,'activity.csv'),actions.join('\n')+'\n')
  const skills=['participations',...combat,'effective','armed','fought','activated','affected','main','drill','cover']
  const examples=Object.fromEntries(D.localities.map(({city})=>[city,rows.find(r=>r.regiments[city].example)?.regiments[city].example||null]))
  writeFileSync(join(dir,'examples.json'),JSON.stringify(examples,null,2)+'\n')
  const drills=[['city',...skills].join(','),...D.localities.map(({city})=>
    [city,...skills.map(k=>rows.reduce((n,row)=>n+row.regiments[city][k],0))].join(','))]
  writeFileSync(join(dir,'regiments.csv'),drills.join('\n')+'\n')
  for(const {months,...result} of proofs){
    // Keep each turn on its own line for easy comparison between versions.
    const header=JSON.stringify(result,null,2).slice(0,-2)
    const timeline=months.map(m=>'    '+JSON.stringify(m)).join(',\n')
    writeFileSync(join(dir,result.paths+'.json'),header+',\n  "months": [\n'+timeline+'\n  ]\n}\n')
  }
}

// Disjoint panels allow a predeclared comparison with earlier releases.
export function panelSeeds(panel){
  if(panel==='legacy')return [0,400,800].flatMap(start=>Array.from({length:40},(_,i)=>start+i))
  if(panel==='prior')return [...panelSeeds('legacy'),...panelSeeds('random')]
  if(panel==='verify'){
    const seen=new Set([...panelSeeds('prior'),...panelSeeds('wide')])
    const batch=new Set()
    for(let i=0;batch.size<120;i++){
      const n=draw(20261223,109,i)
      if(n>=1000000000&&!seen.has(n))batch.add(n)
    }
    return [...batch].sort((a,b)=>a-b)
  }
  if(panel==='wide'){
    // A separate deterministic draw in the newly available 10-digit range.
    const batch=new Set()
    for(let i=0;batch.size<200;i++){
      const n=draw(20261223,107,i)
      if(n>=1000000000)batch.add(n)
    }
    return [...batch].sort((a,b)=>a-b)
  }
  if(panel!=='random')throw Error('Choose --panel=legacy, random, prior, wide or verify')
  const seeds=new Set()
  for(let i=0;seeds.size<160;i++)seeds.add(1000000+draw(20261223,91,i)%999000000)
  return [...seeds].sort((a,b)=>a-b)
}

async function main(){
  const args=process.argv.slice(2)
  const value=key=>args.find(a=>a.startsWith(key+'='))?.slice(key.length+1)
  if(value('--replay')){
    const {months,...result}=replay(value('--replay'))
    console.log('Verified',result.scenario,result.seed,result.month,result.winner,result.paths)
    return
  }
  const views=args.includes('--all')?rulers:['F1']
  const scripted=args.includes('--player-check')
  const start=Number(value('--start')??0),count=Number(value('--count')??9)
  assert.ok(validSeed(start)&&Number.isInteger(count)&&count>=1&&validSeed(start+count-1),'Specify --start and --count within 0..'+maxSeed)
  const panel=value('--panel')
  assert.ok(!panel||(!scripted&&value('--start')===undefined&&value('--count')===undefined),'Use --panel without --start, --count or --player-check')
  const seeds=panel?panelSeeds(panel):Array.from({length:count},(_,i)=>start+i)
  const cases=scenarios.flatMap(scenario=>scripted?rulers.map(player=>({scenario,player})):seeds.map(seed=>({scenario,seed,views})))
  const jobs=Number(value('--jobs')??1)
  assert.ok(Number.isInteger(jobs)&&jobs>0&&jobs<=cases.length,'--jobs must be 1..'+cases.length)
  const rows=jobs===1?cases.map(runCase):(await Promise.all(Array.from({length:jobs},(_,i)=>
    group(cases.filter((_,k)=>k%jobs===i))))).flat()
  const destination=value('--proof')||fileURLToPath(new URL('./design/proofs/',import.meta.url))
  if(scripted){
    rows.sort((a,b)=>scenarios.indexOf(a.scenario)-scenarios.indexOf(b.scenario)||a.player.localeCompare(b.player))
    const csv=[Object.keys(rows[0]).join(','),...rows.map(row=>Object.values(row).join(','))].join('\n')
    console.log(csv)
    if(args.includes('--proof')||value('--proof')){
      mkdirSync(destination,{recursive:true})
      writeFileSync(join(destination,'player-check.csv'),csv+'\n')
    }
    return
  }
  rows.sort((a,b)=>scenarios.indexOf(a.scenario)-scenarios.indexOf(b.scenario)||a.seed-b.seed)
  for(const {activity,regiments,trace,...row} of rows) console.log(Object.values(row).join(' '))
  for(const key of ['winner','paths']){
    const counts={}
    for(const row of rows) counts[row[key]]=(counts[row[key]]||0)+1
    console.log(key,counts)
  }
  const aggregate={}
  for(const field of fields)aggregate[field]=rows.reduce((n,row)=>n+rulers.reduce((sum,id)=>sum+row.activity[id][field],0),0)
  console.log('activity',aggregate)
  if(args.includes('--proof')||value('--proof')){
    writeProofs(destination,rows,views.length)
  }
}

if(!isMainThread&&workerData?.jianghan) parentPort.postMessage(workerData.jianghan.map(runCase))
else if(import.meta.main) await main()

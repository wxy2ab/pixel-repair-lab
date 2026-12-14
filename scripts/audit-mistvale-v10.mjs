// Validate reports without issuing commands or loading any previously played
// actions as decisions. --subset is a development check and never contributes
// to audit.json. --regression, --special, --benchmark check one panel.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {hashes,panel} from './benchmark-mistvale-v10.mjs'
import {M,dir} from './mistvale-v10-runtime.mjs'
import {wide10} from './mistvale-v10-drills.mjs'

const args=process.argv.slice(2),mode=args[0]
const one=['--regression','--special','--benchmark','--fresh','--subset']
assert.ok(!args.length||args.length===1&&['--write','--verify',...one].includes(mode),
  'Use --write, --verify, --regression, --special, --benchmark, --fresh, --subset or no arguments')
const source=file=>readFileSync(file,'utf8').replaceAll('\r\n','\n')
const digest=text=>createHash('sha256').update(text).digest('hex')
const hash=value=>digest(JSON.stringify(value))
const round=x=>Math.round(x*1e6)/1e6
const integer=(v,min=0)=>assert.ok(Number.isSafeInteger(v)&&v>=min,'Invalid count '+v)
const unique=(set,value)=>{assert.ok(!set.has(value),'Repeated test input '+value);set.add(value)}
const seeds=new Set(),boards=new Set(),files={}

function game(g,policy,meta){
  integer(g.rounds,1)
  integer(g.turns,1)
  assert.ok(g.turns<=g.rounds&&g.rounds<=meta.limit)
  integer(g.commands,g.turns)
  assert.equal(g.bySide.length,meta.sides)
  for(const k of g.bySide)integer(k)
  assert.equal(g.bySide.reduce((a,b)=>a+b,0),g.commands)
  assert.ok(g.bySide[0]>=g.turns)
  integer(g.casualties)
  integer(g.hp)
  integer(g.maxHP,g.hp)
  assert.equal(g.lordHP,g.maxHP?round(g.hp/g.maxHP):0)
  assert.ok(['leader','expedition','timeout'].includes(g.reason))
  assert.equal(g.won,g.reason==='expedition')
  assert.equal(g.hp===0,g.reason==='leader')
  assert.equal(g.maxHP===0,g.hp===0)
  const required=meta.sides-1+(meta.mode==='city'?meta.buildings+(meta.project!=='off'?3:0):0)
  integer(g.progress.current)
  assert.equal(g.progress.required,required)
  assert.ok(g.progress.current<=required)
  if(g.won)assert.equal(g.progress.current,required)
  if(g.reason==='timeout'){
    assert.equal(g.rounds,meta.limit)
    assert.ok(g.progress.current<required)
  }
  const decisive=g.won&&5*g.rounds<=2*meta.limit&&g.casualties<=1&&4*g.hp>=3*g.maxHP
  assert.equal(g.decisive,decisive,'Wrong decisive classification')
  const names=M[policy+'Names']
  assert.equal(g.decisions.length,g.turns)
  let samples=0,probes=0
  for(const [i,d] of g.decisions.entries()){
    assert.equal(d.length,5)
    const [turn,index,plan,n,c]=d
    assert.equal(turn,i+1)
    integer(index)
    assert.ok(index<names.length)
    assert.equal(plan,names[index])
    integer(n)
    integer(c)
    samples+=n
    probes+=c
  }
  assert.equal(g.samples,samples)
  assert.equal(g.probes,probes)
}

function metrics(g,s){
  const own=s.units.filter(u=>!u.side),v=g.survival,e=g.economy
  for(const block of [v,e,g.idle])for(const value of Object.values(block))integer(value)
  assert.deepEqual(Object.keys(g.idle).sort(),['crystal','gem','gold','metal','stone','wood'])
  assert.equal(v.initial,own.length)
  assert.equal(v.initialHP,own.reduce((n,u)=>n+u.hp,0))
  assert.equal(v.initialSurvivors+v.initialLosses,v.initial)
  assert.ok(v.retainedHP<=v.initialHP&&v.retainedHP>=v.initialSurvivors)
  assert.equal(v.initialLosses+v.reinforcementLosses,g.casualties)
  assert.equal(v.survivors+g.casualties,v.initial+v.reinforcements)
  assert.ok(v.initialSurvivors<=v.survivors&&e.wearers<=v.survivors)
  if(g.won)assert.ok(v.initialSurvivors>0)
  // Independently recount accepted purchases, healing and equipment transfers.
  // End-of-game inventory balances are verified by the full replay command.
  const {potionsLeft,wearers,gearLeft}=e
  const tally={potions:0,potionHealing:0,consumables:0,potionsCrafted:0,potionsLeft,
    gearCrafted:0,equips:0,wearers,gearLeft,training:0,learned:0,builds:0,upgrades:0,
    buys:0,purchased:0,buyGold:0,sales:0}
  // These recorded purchases alone may never exceed the real per-round
  // limits. The game also checks other spenders, such as hero upgrades.
  const limits=M.townLimits(s),spend=new Map()
  let when=1,orders=0
  for(const entry of g.activity){
    assert.equal(entry.length,5)
    const [turn,op,type,quantity,amount]=entry
    integer(turn,when)
    assert.ok(turn<=g.turns)
    when=turn
    integer(quantity,1)
    integer(amount)
    if(op!=='equip')orders++
    if(op!=='buy'&&op!=='sell')assert.equal(quantity,1)
    if(!['use','buy','sell'].includes(op))assert.equal(amount,0)
    if(!['learn','use','equip'].includes(op)){
      if(!spend.has(turn))spend.set(turn,{actions:0,trade:0})
      const count=spend.get(turn)
      count.actions++
      if(op==='buy'||op==='sell')count.trade++
      for(const key of ['actions','trade'])if(limits[key])assert.ok(count[key]<=limits[key])
    }
    switch(op){
      case 'buy':case 'sell':
        assert.ok(type!=='gold'&&Object.hasOwn(g.idle,type)&&[1,3,5].includes(quantity))
        if(op==='buy'){tally.buys++;tally.purchased+=quantity;tally.buyGold+=amount}
        else tally.sales++
        break
      case 'use':
        assert.equal(M.items[type].kind,'use')
        tally.consumables++
        if(type==='potion'){assert.ok(amount<=18);tally.potions++;tally.potionHealing+=amount}
        break
      case 'craft':
        if(type==='potion')tally.potionsCrafted++
        if(M.items[type].kind==='equip')tally.gearCrafted++
        break
      case 'equip':assert.equal(M.items[type].kind,'equip');tally.equips++;break
      case 'train':tally.training++;break
      case 'learn':tally.learned++;break
      case 'build':tally.builds++;break
      case 'upgrade':tally.upgrades++;break
      default:assert.ok(['project','capital','heritage','fortify'].includes(op))
    }
  }
  assert.ok(orders<=g.bySide[0])
  assert.deepEqual(e,tally)
}
function addMetrics(score,rows,policy){
  for(const field of ['survival','economy','idle']){
    const total=score[field]={}
    for(const row of rows)for(const [k,v] of Object.entries(row[policy][field]))total[k]=(total[k]??0)+v
  }
  const g=score.survival
  g.initialSurvivalPct=round(100*g.initialSurvivors/g.initial)
  g.retainedHPPct=round(100*g.retainedHP/g.initialHP)
}

// Recount both the marginals and the four cells of each paired comparison.
// Improvements on one seed cannot cancel regressions on a different seed.
function stats(rows){
  const n=rows.length,scores={}
  let gain=0,loss=0,bothWon=0,bothLost=0
  for(const r of rows){
    if(r.v9.won&&r.v10.won)bothWon++
    else if(r.v9.won)loss++
    else if(r.v10.won)gain++
    else bothLost++
  }
  for(const p of ['v9','v10']){
    let wins=0,decisive=0,timeouts=0,casualties=0,rounds=0,turns=0,commands=0,samples=0,probes=0
    for(const row of rows){
      const g=row[p]
      wins+=Number(g.won)
      decisive+=Number(g.decisive)
      timeouts+=Number(g.reason==='timeout')
      casualties+=g.casualties
      rounds+=g.rounds
      if(g.survival){
        turns+=g.turns
        commands+=g.commands
        samples+=g.samples
        probes+=g.probes
      }
    }
    scores[p]={wins,losses:n-wins,winPct:round(100*wins/n),decisive,timeouts,casualties,
      meanRounds:round(rounds/n)}
    if(rows[0][p].survival){
      Object.assign(scores[p],{turns,commands,samples,probes,probesPerTurn:round(probes/turns)})
      addMetrics(scores[p],rows,p)
    }
  }
  const pairs={'v10-vs-v9':{gain,loss,bothWon,bothLost,net:gain-loss,netPct:round(100*(gain-loss)/n)}}
  return {n,scores,pairs}
}

function label(name,index,m,key){
  const budget=m.townLimits?.actions?'limited':'open'
  switch(key){
    case 'cohort':
      if(name==='benchmark'||name==='fresh')return (index-15000)%72<36?'open':'limited'
      if(name==='special')return index>=8340&&index<=8361?'trades':'wing'
      if(index<9500)return 'regression'
      if(index<10000)return 'selection'
      if(index<10048||index>=11000&&index<11024)return 'benchmark'
      if(index<10096||index>=11024&&index<11048)return 'fresh'
      return 'holdout'
    case 'size':return m.w+'x'+m.h
    case 'fogSides':return m.fog+'-'+m.sides
    case 'budget':return budget
    case 'limits':return budget==='open'?'open':m.townLimits.actions+'-'+(m.townLimits.trade||0)
    case 'fogBudget':return m.fog+'-'+m.sides+'-'+budget
    default:return String(m[key])
  }
}
function coverage(rows){
  assert.equal(rows.length,72)
  for(let i=0;i<rows.length;i+=12){
    const block=rows.slice(i,i+12)
    for(let race=0;race<6;race++)assert.equal(block.filter(r=>r.meta.race===race).length,2)
    for(const size of [3,4])assert.equal(block.filter(r=>r.meta.size===size).length,6)
    for(const {meta:m} of block){
      assert.equal(m.sides,4)
      assert.equal(m.fog,'all')
      if(i<36)assert.ok(!m.townLimits)
      else{
        assert.ok([2,3].includes(m.townLimits?.actions))
        assert.ok([1,2].includes(m.townLimits.trade))
      }
    }
  }
}
// One original V9 selection map also appears in the archived Sky drills.
// Report it in both panels but demand identical replays, and count it once.
let shared
function check(name){
  const file=name+'.json',special=name==='special',holdout=name==='benchmark'||name==='fresh'
  const text=source(new URL(file,dir))
  files[file]=digest(text)
  const {rows,groups,n,scores,pairs,baselineSHA256,...actual}=JSON.parse(text)
  const {header,indices,prior}=panel(name)
  assert.deepEqual(actual,header,'Wrong panel, source or model fingerprint in '+file)
  assert.equal(n,indices.length)
  assert.equal(rows.length,n)
  const baseline=rows.map(({index,seed,battleSeed,meta,openingSHA256,mapSHA256,v9})=>
    ({board:{index,seed,battleSeed,meta,openingSHA256,mapSHA256},v9}))
  assert.equal(baselineSHA256,hash(baseline))
  if(prior)assert.deepEqual(baseline,[...prior.values()],'V9 opening or results changed in '+file)
  if(holdout)coverage(rows)
  if(name==='benchmark'){
    const initial=source(new URL('first/benchmark.json',dir))
    files['first/benchmark.json']=digest(initial)
    assert.equal(files['first/benchmark.json'],'5aeba38e2435f6fe5c437ea4606c4c62dfacef73d412cbade3681e5d1453a008')
    assert.equal(JSON.parse(initial).baselineSHA256,baselineSHA256)
  }
  for(const [i,row] of rows.entries()){
    const index=indices[i]
    assert.equal(row.index,index)
    const {s,meta}=wide10(index),map=M.mapOf(s)
    assert.ok(M.valid(s)&&s.phase==='playing'&&s.round===1&&!s.side)
    assert.deepEqual(row.meta,JSON.parse(JSON.stringify(meta)))
    assert.equal(row.seed,(holdout?731000000:581000000)+index)
    assert.equal(row.seed,meta.seed)
    assert.equal(row.battleSeed,s.seed)
    assert.equal(row.openingSHA256,hash(s))
    assert.equal(row.mapSHA256,hash(map))
    if(special&&index===9509&&shared){
      for(const key of ['meta','seed','battleSeed','openingSHA256','mapSHA256','v10'])
        assert.deepEqual(row[key],shared[key],'Different replay of shared map 9509')
      for(const key of ['won','decisive','reason','rounds','casualties'])assert.equal(row.v9[key],shared.v9[key])
    }else{
      unique(seeds,row.seed)
      unique(boards,row.mapSHA256)
      if(name==='regression'&&index===9509)shared=row
    }
    assert.equal(meta.difficulty,2)
    assert.equal(map.rules.difficulty,2)
    assert.ok(meta.size===3||meta.size===4)
    assert.deepEqual([meta.w,meta.h],meta.size===3?[33,25]:[41,31])
    assert.deepEqual([map.w,map.h,map.limit,s.gold.length],[meta.w,meta.h,meta.limit,meta.sides])
    assert.ok([2,3,4].includes(meta.sides))
    for(const k of ['actions','trade'])assert.equal(M.townLimits(s)[k],meta.townLimits?.[k]??0)
    if(special){
      assert.equal(meta.race,5)
      assert.equal(meta.sides,4)
      assert.ok(meta.townLimits?.actions)
      assert.equal(row.v9.decisive,false)
      assert.ok(!row.v9.won||row.v9.casualties>=2||row.v9.rounds*5>meta.limit*2)
    }
    for(const p of special?['v10']:['v9','v10']){
      game(row[p],p,meta)
      metrics(row[p],s)
    }
  }
  assert.deepEqual({n,scores,pairs},stats(rows))
  const dimensions=['size','sides','mode','fog','victory','race','cohort','fogSides','budget','limits','fogBudget']
  assert.deepEqual(Object.keys(groups).sort(),[...dimensions].sort())
  for(const key of dimensions){
    const buckets={}
    for(const r of rows){
      const value=label(name,r.index,r.meta,key)
      ;(buckets[value]??=[]).push(r)
    }
    assert.deepEqual(Object.keys(groups[key]).sort(),Object.keys(buckets).sort())
    for(const [value,items] of Object.entries(buckets))assert.deepEqual(groups[key][value],stats(items))
  }
  console.log(file,n,'verified maps',scores.v10.wins,'wins',scores.v10.decisive,'decisive wins')
  return {n,scores,pairs,cohort:groups.cohort,fullFogFour:groups.fogSides['all-4'],budget:groups.budget,limits:groups.limits}
}
if(one.includes(mode))check(mode.slice(2))
else{
  const regression=check('regression'),special=check('special'),benchmark=check('benchmark'),fresh=check('fresh')
  assert.equal(seeds.size,352+37-1+72+72)
  assert.equal(boards.size,seeds.size)
  const report={...hashes,files,maps:seeds.size,sharedIndices:[9509],regression,special,benchmark,fresh}
  const file=new URL('audit.json',dir),body=JSON.stringify(report,null,2)+'\n'
  if(mode==='--write')writeFileSync(file,body)
  else if(mode==='--verify')assert.ok(source(file)===body,'V10 audit mismatch')
}

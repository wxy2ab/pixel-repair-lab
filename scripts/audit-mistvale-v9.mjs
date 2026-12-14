// Cross-check frozen V9 reports without invoking a controller or issuing
// commands. --dev / --regression / --fresh / --holdout check one file. --write and --verify check all.
import assert from 'node:assert/strict'
import {existsSync,readFileSync,readdirSync,writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {M,dir} from './mistvale-v9-runtime.mjs'
import {wide9} from './mistvale-v9-drills.mjs'

const args=process.argv.slice(2),mode=args[0]
assert.ok(!args.length||args.length===1&&['--write','--verify','--dev','--regression','--fresh','--holdout'].includes(mode),
  'Use --write, --verify, --dev, --regression, --fresh, --holdout or no arguments')
const source=file=>readFileSync(file,'utf8').replaceAll('\r\n','\n')
const digest=text=>createHash('sha256').update(text).digest('hex')
const hash=value=>digest(JSON.stringify(value))
function fingerprint(){
  const root=new URL('../games/mistvale/',import.meta.url)
  const modules=new Set(['engine.js','scenarios.js','expeditions.js','tactics.js','super-ai.js',
    'v5-policy.js','q-company-model.js','q-company-weights.js','q-state.js'])
  for(const file of readdirSync(root))if(/^v7-.*\.js$/.test(file))modules.add(file)
  const files=['mistvale-v7-runtime.mjs','mistvale-v7-lessons.mjs','mistvale-v7-drills.mjs',...[...modules].sort()]
  const h=createHash('sha256')
  for(const file of files)h.update('\0'+file+'\0'+source(new URL(file,file.endsWith('.mjs')?import.meta.url:root)))
  const added=['mistvale-v8-runtime.mjs']
  if(existsSync(new URL('./mistvale-v8-lessons.mjs',import.meta.url)))added.push('mistvale-v8-lessons.mjs')
  added.push(...readdirSync(root).filter(f=>/^v8-.*\.js$/.test(f)).sort())
  for(const file of added)h.update('\0'+file+'\0'+source(new URL(file,file.endsWith('.mjs')?import.meta.url:root)))
  const v8PolicySHA256=h.copy().digest('hex')
  const scripts=['mistvale-v9-runtime.mjs','mistvale-v9-drills.mjs']
  if(existsSync(new URL('./mistvale-v9-lessons.mjs',import.meta.url)))scripts.push('mistvale-v9-lessons.mjs')
  scripts.push(...readdirSync(root).filter(f=>/^v9-.*\.js$/.test(f)).sort())
  for(const file of scripts)h.update('\0'+file+'\0'+source(new URL(file,file.endsWith('.mjs')?import.meta.url:root)))
  return {v8PolicySHA256,policySHA256:h.digest('hex')}
}
const hashes={modelSHA256:hash(M.v9Model),v8ModelSHA256:hash(M.v8Model),...fingerprint()}
const archiveSHA256={
  regression:'717910f12ef3dbe7d482f6e077da507114b66798adeb9c6832ae9402300bab6d',
  benchmark:'5c13b73610953d0818f8d5c28aba2d77943e60a79331f921d7927b0c9cf81437',
  selection:'308b34ce0cfc39d54d05e764cc8b6818ce647981accdb416bca6d643f95526e3',
}
function original(){
  const rows=[]
  for(const [name,expected] of Object.entries(archiveSHA256)){
    const text=source(new URL('../training/mistvale/q-v8/'+name+'.json',import.meta.url))
    assert.equal(digest(text),expected,'Archived V8 report mismatch')
    const prior=JSON.parse(text)
    assert.equal(prior.policySHA256,hashes.v8PolicySHA256)
    assert.equal(prior.modelSHA256,hashes.v8ModelSHA256)
    assert.equal(prior.rows.length,name==='selection'?16:48)
    assert.ok(prior.rows.every(r=>r.v8.won))
    rows.push(...prior.rows)
  }
  return rows
}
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
function stats(rows,policies){
  const n=rows.length,scores={},pairs={}
  for(const p of policies){
    let wins=0,decisive=0,timeouts=0,casualties=0,rounds=0,turns=0,commands=0,samples=0,probes=0
    let gain=0,loss=0,bothWon=0,bothLost=0
    for(const row of rows){
      const g=row[p]
      wins+=Number(g.won)
      decisive+=Number(g.decisive)
      timeouts+=Number(g.reason==='timeout')
      casualties+=g.casualties
      rounds+=g.rounds
      turns+=g.turns
      commands+=g.commands
      samples+=g.samples
      probes+=g.probes
      if(g.won&&row.v9.won)bothWon++
      else if(g.won)loss++
      else if(row.v9.won)gain++
      else bothLost++
    }
    scores[p]={wins,losses:n-wins,winPct:round(100*wins/n),decisive,timeouts,casualties,
      meanRounds:round(rounds/n),turns,commands,samples,probes,probesPerTurn:round(probes/turns)}
    if(rows[0][p].survival)addMetrics(scores[p],rows,p)
    if(p!=='v9')pairs['v9-vs-'+p]={gain,loss,bothWon,bothLost,net:gain-loss,netPct:round(100*(gain-loss)/n)}
  }
  return {n,scores,pairs}
}

function check(name){
  const file=name+'.json',dev=name==='selection',regression=name==='regression'
  const text=source(new URL(file,dir)),report=JSON.parse(text)
  files[file]=digest(text)
  const {rows,groups,n,scores,pairs}=report
  const policies=['v8','v9']
  const old=regression?original():null
  if(regression)assert.deepEqual(report.archiveSHA256,archiveSHA256)
  else assert.ok(!Object.hasOwn(report,'archiveSHA256')&&!Object.hasOwn(report,'recovery'))
  for(const [k,v] of Object.entries(hashes))assert.equal(report[k],v,'Wrong '+k)
  assert.equal(report.difficulty,2)
  assert.deepEqual(report.policies,policies)
  const range=(first,length)=>Array.from({length},(_,i)=>first+i)
  const expected=dev?range(9500,24):regression?[...range(3000,48),...range(7000,48),...range(6000,16)]:
    name==='holdout'?[...range(10096,48),...range(11048,24)]:
    name==='fresh'?[...range(10048,48),...range(11024,24)]:[...range(10000,48),...range(11000,24)]
  assert.equal(n,expected.length)
  const baseline=rows.map(({index,seed,battleSeed,meta,openingSHA256,mapSHA256,v8})=>
    ({board:{index,seed,battleSeed,meta,openingSHA256,mapSHA256},v8}))
  assert.equal(report.baselineSHA256,hash(baseline))
  assert.equal(rows.length,n)
  for(const [i,row] of rows.entries()){
    const index=expected[i]
    assert.equal(row.index,index)
    const {s,meta}=wide9(index),map=M.mapOf(s)
    assert.ok(M.valid(s)&&s.phase==='playing'&&s.round===1&&!s.side)
    assert.deepEqual(row.meta,JSON.parse(JSON.stringify(meta)))
    assert.equal(row.seed,581000000+index)
    assert.equal(row.seed,meta.seed)
    assert.equal(row.battleSeed,s.seed)
    assert.equal(row.openingSHA256,hash(s))
    assert.equal(row.mapSHA256,hash(map))
    unique(seeds,row.seed)
    unique(boards,row.mapSHA256)
    assert.equal(meta.difficulty,2)
    assert.equal(map.rules.difficulty,2)
    assert.ok(meta.size===3||meta.size===4)
    assert.deepEqual([meta.w,meta.h],meta.size===3?[33,25]:[41,31])
    assert.deepEqual([map.w,map.h,map.limit,s.gold.length],[meta.w,meta.h,meta.limit,meta.sides])
    assert.ok([2,3,4].includes(meta.sides))
    if(old){
      const ref=old[i]
      for(const field of ['index','seed','battleSeed','meta','openingSHA256','mapSHA256','v8'])
        assert.deepEqual(row[field],ref[field],'V8 regression mismatch on '+index+' / '+field)
    }
    for(const p of policies){
      game(row[p],p,meta)
      if(p==='v9'||!old)metrics(row[p],s)
    }
    if(index>=11000)assert.ok(meta.sides===4&&meta.fog==='all')
  }
  assert.deepEqual({n,scores,pairs},stats(rows,policies))
  const dimensions=['size','sides','mode','fog','victory','race','cohort','fogSides']
  assert.deepEqual(Object.keys(groups).sort(),[...dimensions].sort())
  for(const key of dimensions){
    const buckets={}
    for(const r of rows){
      const m=r.meta
      const cohort=dev?'dev':regression?(r.index<6000?'regression':r.index<7000?'selection':'benchmark'):
        r.index<11000?'balanced':'hard'
      const k=key==='cohort'?cohort:key==='fogSides'?m.fog+'-'+m.sides:key==='size'?m.w+'x'+m.h:String(m[key])
      ;(buckets[k]??=[]).push(r)
    }
    assert.deepEqual(Object.keys(groups[key]).sort(),Object.keys(buckets).sort())
    for(const [value,items] of Object.entries(buckets))assert.deepEqual(groups[key][value],stats(items,policies))
  }
  if(!dev&&!old){
    const balanced=rows.slice(0,48)
    for(const size of [3,4])assert.equal(balanced.filter(r=>r.meta.size===size).length,24)
    for(const sides of [2,3,4])assert.equal(balanced.filter(r=>r.meta.sides===sides).length,16)
    assert.equal(groups.cohort.balanced.n,48)
    assert.equal(groups.cohort.hard.n,24)
  }
  console.log(file,n,'verified maps',scores.v9.wins,'wins',scores.v9.decisive,'decisive wins')
  return {n,scores,pairs,size:groups.size,cohort:groups.cohort,fullFogFour:groups.fogSides['all-4']}
}
if(mode==='--dev')check('selection')
else if(mode==='--regression')check('regression')
else if(mode==='--fresh')check('fresh')
else if(mode==='--holdout')check('holdout')
else{
  const selection=check('selection'),regression=check('regression'),benchmark=check('benchmark')
  const extra={}
  for(const name of ['fresh','holdout'])if(existsSync(new URL(name+'.json',dir)))extra[name]=check(name)
  const report={...hashes,archiveSHA256,files,maps:seeds.size,selection,regression,benchmark,...extra}
  const file=new URL('audit.json',dir),body=JSON.stringify(report,null,2)+'\n'
  if(mode==='--write')writeFileSync(file,body)
  else if(mode==='--verify')assert.ok(source(file)===body,'V9 audit mismatch')
}

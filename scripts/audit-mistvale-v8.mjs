// Cross-check frozen V8 reports without invoking a controller or issuing
// commands. --dev / --regression check one file. --write and --verify check all.
import assert from 'node:assert/strict'
import {existsSync,readFileSync,readdirSync,writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {M,dir} from './mistvale-v8-runtime.mjs'
import {wide} from './mistvale-v7-drills.mjs'

const args=process.argv.slice(2),mode=args[0]
assert.ok(!args.length||args.length===1&&['--write','--verify','--dev','--regression'].includes(mode),
  'Use --write, --verify, --dev, --regression or no arguments')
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
  const v7PolicySHA256=h.copy().digest('hex')
  const added=['mistvale-v8-runtime.mjs']
  if(existsSync(new URL('./mistvale-v8-lessons.mjs',import.meta.url)))added.push('mistvale-v8-lessons.mjs')
  added.push(...readdirSync(root).filter(f=>/^v8-.*\.js$/.test(f)).sort())
  for(const file of added)h.update('\0'+file+'\0'+source(new URL(file,file.endsWith('.mjs')?import.meta.url:root)))
  return {v7PolicySHA256,policySHA256:h.digest('hex')}
}
const hashes={modelSHA256:hash(M.v8Model),v7ModelSHA256:hash(M.v7Model),...fingerprint()}
const archiveSHA256='17d7225fd6a9d8e13a460716487b090f5d6e1bf58cb864f75ad83ceb597ef3cf'
function original(){
  const text=source(new URL('../training/mistvale/q-v7/benchmark.json',import.meta.url))
  assert.equal(digest(text),archiveSHA256,'Archived V7 report mismatch')
  const prior=JSON.parse(text)
  assert.equal(prior.policySHA256,hashes.v7PolicySHA256)
  assert.equal(prior.modelSHA256,hashes.v7ModelSHA256)
  assert.equal(prior.rows.length,48)
  return prior.rows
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
      if(g.won&&row.v8.won)bothWon++
      else if(g.won)loss++
      else if(row.v8.won)gain++
      else bothLost++
    }
    scores[p]={wins,losses:n-wins,winPct:round(100*wins/n),decisive,timeouts,casualties,
      meanRounds:round(rounds/n),turns,commands,samples,probes,probesPerTurn:round(probes/turns)}
    if(p!=='v8')pairs['v8-vs-'+p]={gain,loss,bothWon,bothLost,net:gain-loss,netPct:round(100*(gain-loss)/n)}
  }
  return {n,scores,pairs}
}

function check(name,start){
  const file=name+'.json',dev=name==='selection',regression=name==='regression'
  const text=source(new URL(file,dir)),report=JSON.parse(text)
  files[file]=digest(text)
  const {rows,groups,n,scores,pairs}=report
  const policies=['v7','v8']
  const old=regression?original():null
  if(regression)assert.equal(report.archiveSHA256,archiveSHA256)
  else assert.ok(!Object.hasOwn(report,'archiveSHA256')&&!Object.hasOwn(report,'recovery'))
  for(const [k,v] of Object.entries(hashes))assert.equal(report[k],v,'Wrong '+k)
  assert.equal(report.difficulty,2)
  assert.deepEqual(report.policies,policies)
  assert.equal(n,dev?16:48)
  assert.equal(rows.length,n)
  for(const [i,row] of rows.entries()){
    const index=start+i
    assert.equal(row.index,index)
    const {s,meta}=wide(index),map=M.mapOf(s)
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
      for(const field of ['index','seed','battleSeed','meta','openingSHA256','mapSHA256','v7'])
        assert.deepEqual(row[field],ref[field],'V7 regression mismatch on '+index+' / '+field)
    }
    for(const policy of policies)game(row[policy],policy,meta)
  }
  assert.deepEqual({n,scores,pairs},stats(rows,policies))
  const dimensions=['size','sides','mode','fog','victory','race']
  assert.deepEqual(Object.keys(groups).sort(),[...dimensions].sort())
  for(const key of dimensions){
    const buckets={}
    for(const r of rows){
      const m=r.meta,k=key==='size'?m.w+'x'+m.h:String(m[key])
      ;(buckets[k]??=[]).push(r)
    }
    assert.deepEqual(Object.keys(groups[key]).sort(),Object.keys(buckets).sort())
    for(const [value,items] of Object.entries(buckets))assert.deepEqual(groups[key][value],stats(items,policies))
  }
  if(!dev){
    for(const key of ['33x25','41x31'])assert.equal(groups.size[key].n,24)
    for(const k of [2,3,4])assert.equal(groups.sides[k].n,16)
  }
  if(old){
    const recovery={originalLosses:[],rescued:[],stillLost:[],regressions:[]}
    for(const {index,v7,v8} of rows){
      if(!v7.won){
        recovery.originalLosses.push(index)
        recovery[v8.won?'rescued':'stillLost'].push(index)
      }else if(!v8.won)recovery.regressions.push(index)
    }
    assert.equal(recovery.originalLosses.length,13)
    assert.deepEqual(report.recovery,recovery)
    assert.equal(recovery.rescued.length,pairs['v8-vs-v7'].gain)
    assert.equal(recovery.regressions.length,pairs['v8-vs-v7'].loss)
  }
  console.log(file,n,'verified maps',scores.v8.wins,'wins',scores.v8.decisive,'decisive wins')
  return {n,scores,pairs,size:groups.size,...(old?{recovery:report.recovery}:{})}
}
// These are post-game controls on the same seeds. Never add their games
// to the independent sample count or choose a different result for V8.
function controls(){
  const read=file=>{
    const text=source(new URL(file+'.json',dir))
    files[file+'.json']=digest(text)
    return JSON.parse(text)
  }
  const bench=read('benchmark'),data=read('ablation')
  for(const [k,v] of Object.entries(hashes))assert.equal(data[k],v,k)
  assert.deepEqual(data.policies,['wind','direct','v8'])
  assert.equal(data.rows.length,bench.rows.length)
  for(const [i,{wind,direct,...frozen}] of data.rows.entries()){
    const {v7,...expected}=bench.rows[i]
    assert.deepEqual(frozen,expected)
    for(const g of [wind,direct]){
      game(g,'v8',frozen.meta)
      assert.equal(g.probes+g.samples,0)
    }
    assert.ok(wind.decisions.every(d=>d[2]==='wind'))
  }
  const {n,scores,pairs}=data
  assert.deepEqual({n,scores,pairs},stats(data.rows,data.policies))
  const original=read('regression')
  const failed=original.rows.filter(r=>r.v7.reason==='timeout')
  for(const [name,policy] of [['timeouts','v7'],['recovery','v8']]){
    const report=read(name)
    assert.equal(report.benchmarkSHA256,hash(policy==='v8'?original:JSON.parse(source(
      new URL('../q-v7/benchmark.json',dir)))))
    assert.equal(report.modelSHA256,policy==='v8'?hashes.modelSHA256:hashes.v7ModelSHA256)
    assert.equal(report.rows.length,failed.length)
    for(const [i,row] of report.rows.entries()){
      const expected=failed[i],g=expected[policy]
      assert.equal(row.index,expected.index)
      assert.deepEqual(row.meta,expected.meta)
      for(const key of ['won','reason','rounds','casualties','commands','bySide','progress','turns'])
        assert.deepEqual(row.result[key],g[key])
      assert.equal(row.timeline.length,g.turns)
      assert.equal(row.leaders.length,row.meta.sides-1)
    }
  }
  return {n,scores,pairs}
}
if(mode==='--dev')check('selection',6000)
else if(mode==='--regression')check('regression',3000)
else{
  const selection=check('selection',6000)
  const regression=check('regression',3000)
  const benchmark=check('benchmark',7000)
  const ablation=controls()
  const report={...hashes,archiveSHA256,files,maps:seeds.size,selection,regression,benchmark,ablation}
  const file=new URL('audit.json',dir),body=JSON.stringify(report,null,2)+'\n'
  if(mode==='--write')writeFileSync(file,body)
  else if(mode==='--verify')assert.ok(source(file)===body,'V8 audit mismatch')
}

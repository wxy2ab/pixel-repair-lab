// Offline cross-check of the two frozen V7 evaluations. Regenerate the
// openings only. No controller, action, or training routine is executed.
import assert from 'node:assert/strict'
import {readFileSync,readdirSync,writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {M,dir} from './mistvale-v7-runtime.mjs'
import {wide} from './mistvale-v7-drills.mjs'

const args=process.argv.slice(2),mode=args[0]
assert.ok(!args.length||args.length===1&&['--write','--verify','--dev'].includes(mode),
  'Use --write, --verify, --dev (selection only) or no arguments')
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
  return h.digest('hex')
}
const modelSHA256=hash(M.v7Model),policySHA256=fingerprint()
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
  const learned=policy==='model'||policy==='v7'
  assert.equal(g.decisions.length,learned?g.turns:0)
  let samples=0,probes=0
  for(const [i,d] of g.decisions.entries()){
    assert.equal(d.length,5)
    const [turn,index,plan,n,c]=d
    assert.equal(turn,i+1)
    integer(index)
    assert.ok(index<6&&typeof plan==='string'&&plan)
    if(M.v7Names)assert.equal(plan,M.v7Names[index])
    integer(n)
    integer(c)
    samples+=n
    probes+=c
  }
  if(policy!=='v7')assert.equal(samples+probes,0)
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
      if(g.won&&row.v7.won)bothWon++
      else if(g.won)loss++
      else if(row.v7.won)gain++
      else bothLost++
    }
    scores[p]={wins,losses:n-wins,winPct:round(100*wins/n),decisive,timeouts,casualties,
      meanRounds:round(rounds/n),turns,commands,samples,probes,probesPerTurn:round(probes/turns)}
    if(p!=='v7')pairs['v7-vs-'+p]={gain,loss,bothWon,bothLost,net:gain-loss,netPct:round(100*(gain-loss)/n)}
  }
  return {n,scores,pairs}
}

function check(dev){
  const file=dev?'selection.json':'benchmark.json'
  const text=source(new URL(file,dir)),report=JSON.parse(text)
  files[file]=digest(text)
  const {rows,groups,n,scores,pairs}=report
  const policies=['ordinary','v5','v7','model']
  assert.equal(report.modelSHA256,modelSHA256)
  assert.equal(report.policySHA256,policySHA256)
  assert.equal(report.difficulty,2)
  assert.deepEqual(report.policies,policies)
  assert.deepEqual(report.orders,{style:'balanced',focus:0,heroMode:'assist'})
  assert.deepEqual(report.v5Fallback,{...report.orders,super:true})
  assert.equal(n,dev?16:48)
  assert.equal(rows.length,n)
  for(const [i,row] of rows.entries()){
    const index=(dev?2000:3000)+i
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
    assert.equal(M.qSupported(s),false,'Expected the V5 super fallback')
    assert.ok(Object.hasOwn(row,'model'))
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
  console.log(file,n,'verified maps',scores.v7.wins,'wins',scores.v7.decisive,'decisive wins')
  return {n,scores,pairs,size:groups.size}
}
const selection=check(true)
if(mode!=='--dev'){
  const benchmark=check(false)
  const report={modelSHA256,policySHA256,files,maps:seeds.size,selection,benchmark}
  const file=new URL('audit.json',dir),body=JSON.stringify(report,null,2)+'\n'
  if(mode==='--write')writeFileSync(file,body)
  else if(mode==='--verify')assert.ok(source(file)===body,'V7 audit mismatch')
}

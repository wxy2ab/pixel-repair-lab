// Offline integrity audit. Regenerate only random challenge openings.
// Never call a campaign starter, a controller, the trainer or M.act.
// --v6 checks the five V6 reports against the existing V5 weights. Run
// the default V5 audit separately for the shared training data.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync,readdirSync,writeFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {M,dir} from './mistvale-v5-lessons.mjs'
import {challenge} from './mistvale-v5-drills.mjs'
import {mix} from './mistvale-budget-drills.mjs'
await import('../games/mistvale/v5-weights.js')

const args=process.argv.slice(2),v6=args.includes('--v6'),policy=v6?'v6':'v5'
const options=args.filter(a=>a!=='--v6'),mode=options[0]
assert.ok(args.length===new Set(args).size&&(!options.length||options.length===1&&
  (['--write','--verify'].includes(mode)||!v6&&mode==='--training-only')),
  'Choose --write, --verify, --training-only or no arguments. --v6 excludes --training-only.')
const source=file=>readFileSync(file,'utf8').replaceAll('\r\n','\n')
const sha=data=>createHash('sha256').update(data).digest('hex')
const digest=obj=>sha(JSON.stringify(obj))
const files={}
function read(name){
  const text=source(new URL(name+'.json',dir))
  files[name+'.json']=sha(text)
  return JSON.parse(text)
}
const round=n=>Math.round(n*1e6)/1e6
const sum=(a,k)=>a.reduce((n,v)=>n+Number(v[k]),0)
const count=(a,f)=>a.filter(f).length
const natural=(n,low=0)=>assert.ok(Number.isSafeInteger(n)&&n>=low,'Invalid count '+n)
const probability=n=>assert.ok(Number.isFinite(n)&&0<=n&&n<=1)
const names=M.v5Names,model=M.v5Model,modelSHA256=digest(model)
const fit=v6?null:read('fit')
assert.equal(names.length,6)
assert.deepEqual(model.names,names)
if(v6){
  const runtime=await import('./mistvale-v6-runtime.mjs')
  assert.equal(runtime.dir.href,dir.href)
  assert.equal(typeof runtime.M.v6Turn,'function')
  assert.equal(digest(runtime.M.v5Model),modelSHA256,'V6 replaced V5 weights')
}else assert.equal(modelSHA256,fit.modelSHA256,'Wrong V5 weights')

// Never infer the split from the supplied results. A training job cannot
// reappear under a new ID, and a suffix cannot change the initial position.
const seeds=new Set(),openings=new Set(),data=createHash('sha256')
function opening(row,index){
  const {s,meta}=challenge(index)
  assert.equal(row.index,index)
  assert.equal(row.meta.seed,571000000+index)
  assert.deepEqual(row.meta,JSON.parse(JSON.stringify(meta)))
  const x=M.v5State(s),key=digest(x)
  assert.ok(!seeds.has(meta.seed)&&!openings.has(key),'Overlapping challenge '+index)
  seeds.add(meta.seed)
  openings.add(key)
  assert.ok(x.every(Number.isFinite))
  assert.equal(x.length,model.nets[0].dims[0])
  return {x,limit:M.mapOf(s).limit}
}
function outcome(g,turns,limit,scored=true){
  natural(turns,1)
  assert.ok(turns<=limit)
  natural(g.casualties)
  natural(g.commands,turns)
  probability(g.lordHP)
  assert.equal(typeof g.won,'boolean')
  assert.ok(typeof g.reason==='string'&&g.reason)
  const decisive=g.won&&turns*5<=2*limit&&g.casualties<=1&&g.lordHP>=.75
  assert.equal(g.decisive,decisive,'Wrong decisive result')
  if(!scored)return
  assert.ok(Number.isFinite(g.score)&&Math.abs(g.score)<=1&&g.score!==0)
  assert.equal(g.won,g.score>0)
  if(g.won){
    const quality=.4/(1+.5*g.casualties)+.4*(1-turns/limit)+.2*g.lordHP
    const expected=decisive?.84+.16*quality:.5+.32*quality
    // Both the stored HP fraction and the outcome have six decimals.
    assert.ok(Math.abs(g.score-expected)<.54e-6,'Wrong quality of victory')
  }
}
function retries({index,trials,best}){
  const first=trials.slice(0,names.length)
  assert.equal(first.length,names.length)
  first.forEach((t,i)=>assert.ok(t.moves.every(a=>a===i)))
  const winner=()=>first.reduce((a,b)=>a.score>=b.score?a:b)
  const attempts=winner().decisive?1:winner().won?3:5
  for(let k=0;k<attempts;k++){
    const ref=winner().moves
    if(ref.length<2)break
    for(let j=0;j<80;j++){
      const key=mix(Math.imul(index+1,1709)^Math.imul(k+1,4157)^Math.imul(j+1,8719))
      const p=1+key%(ref.length-1),alt=(ref[p]+1+(key>>>8)%5)%6
      if(first.some(t=>t.moves[p]===alt&&ref.slice(0,p).every((a,i)=>t.moves[i]===a)))continue
      const t=trials[first.length]
      assert.ok(t&&t.moves.length>p,'Missing retry on '+index)
      assert.deepEqual(t.moves.slice(0,p),ref.slice(0,p))
      assert.ok(t.moves.slice(p).every(a=>a===alt))
      first.push(t)
      break
    }
  }
  assert.equal(first.length,trials.length)
  assert.equal(best,trials.indexOf(winner()),'Wrong incumbent on '+index)
}
function lesson(index){
  const bytes=gunzipSync(readFileSync(new URL('lesson-'+index+'.json.gz',dir)))
  data.update(bytes)
  const row=JSON.parse(bytes),{x,limit}=opening(row,index)
  assert.equal(row.limit,limit)
  const states=new Map([['',x]])
  for(const t of row.trials){
    const n=t.path.length
    outcome(t,n,limit)
    assert.equal(t.moves.length,n)
    for(const [i,v] of t.path.entries()){
      natural(v.a)
      assert.ok(v.a<names.length&&v.a===t.moves[i])
      assert.ok(v.x.length===x.length&&v.x.every(Number.isFinite))
      const prefix=t.moves.slice(0,i).join(',')
      if(states.has(prefix))assert.deepEqual(v.x,states.get(prefix),'Inconsistent shared state on '+index)
      states.set(prefix,v.x)
    }
  }
  retries(row)
  return row
}
function diagnostics(rows){
  const all=rows.flatMap(r=>r.trials)
  const options=names.map((name,i)=>{
    const runs=all.filter(t=>t.moves[0]===i)
    return {name,attempts:runs.length,wins:sum(runs,'won'),decisive:sum(runs,'decisive')}
  })
  const best=rows.map(r=>r.trials[r.best]),initial=rows.map(r=>r.trials[0])
  const improved=(r,i)=>best[i].score>initial[i].score
  return {maps:rows.length,attempts:all.length,turns:all.reduce((n,t)=>n+t.moves.length,0),
    commands:sum(all,'commands'),firstWin:sum(initial,'won'),solved:sum(best,'won'),improved:count(rows,improved),
    unsolved:rows.filter((r,i)=>!best[i].won).map(r=>r.index),options,firstDecisive:sum(initial,'decisive'),
    bestDecisive:sum(best,'decisive'),improvedWin:count(rows,(r,i)=>initial[i].won&&improved(r,i)),
    betterSuffix:count(rows,r=>r.best>=names.length)}
}
if(!v6){
  const train=Array.from({length:192},(_,i)=>lesson(i))
  const dev=Array.from({length:32},(_,i)=>lesson(i+1000))
  assert.equal(readdirSync(dir).filter(f=>/^lesson-.*\.json\.gz$/.test(f)).length,train.length+dev.length)
  assert.equal(data.digest('hex'),fit.dataSHA256,'Rollout digest mismatch')
  assert.deepEqual(diagnostics(train),fit.train)
  assert.deepEqual(diagnostics(dev),fit.dev)

  // Validate the selected checkpoints against the development trajectories
  // with the rounded weights shipped to the browser. No optimization step.
  const {gamma,lambda,members}=fit.report
  assert.deepEqual([gamma,lambda],[.99,.75])
  assert.deepEqual(members.map(m=>m.seed),[831,1099,2467])
  assert.equal(model.nets.length,members.length)
  for(const [i,net] of model.nets.entries()){
    assert.deepEqual(net.dims,[92,64,32,names.length])
    assert.equal(net.w.length,net.dims.slice(1).reduce((n,d,j)=>n+(net.dims[j]+1)*d,0))
    assert.ok(net.w.every(Number.isFinite))
    const {epoch,history}=members[i]
    assert.equal(history.length,18)
    const loss=history.map((h,k)=>{
      probability(h.accuracy)
      assert.ok(Number.isFinite(h.rmse)&&h.rmse>=0)
      return k<3?Infinity:h.rmse-.14*h.accuracy
    })
    assert.equal(epoch,1+loss.indexOf(Math.min(...loss)))
    const cache=[]
    let squared=0,comparisons=0,correct=0
    for(const row of dev){
      const first=[]
      for(const t of row.trials){
        let target=t.score
        for(let j=t.path.length-1;j>=0;j--){
          const {x,a}=t.path[j],q=M.companyForward(x,net,cache)[a]
          squared+=(q-target)**2
          if(!j)first.push({q,target,a})
          target*=gamma
        }
      }
      for(const [j,u] of first.entries())for(const v of first.slice(j+1)){
        const diff=u.target-v.target
        if(u.a===v.a||Math.abs(diff)<.04)continue
        comparisons++
        if(diff*(u.q-v.q)>0)correct++
      }
    }
    const checkpoint=history[epoch-1]
    assert.ok(history.every(h=>h.comparisons===comparisons))
    assert.equal(round(correct/comparisons),checkpoint.accuracy)
    assert.ok(Math.abs(Math.sqrt(squared/fit.dev.turns)-checkpoint.rmse)<1e-5)
  }
  console.log('Audited training and development',seeds.size,'maps',fit.train.attempts+fit.dev.attempts,'trials')
}

function decision(index,variant,policy){
  natural(index)
  natural(variant)
  assert.ok(index<names.length)
  if(policy==='base')assert.ok(variant<=4)
  else if(policy==='model')assert.equal(variant,0)
  else assert.ok(variant<=2||variant>=10&&variant<=14||v6&&variant>=20&&variant<=29)
}
function selection(){
  const {rows,scores}=read('selection'),variants=['base','model','search']
  assert.equal(rows.length,32)
  assert.deepEqual(Object.keys(scores).sort(),variants)
  for(const [i,row] of rows.entries()){
    const {limit}=opening(row,2000+i)
    for(const policy of variants){
      const g=row[policy]
      outcome(g,g.turns,limit)
      natural(g.samples)
      natural(g.probes,g.samples)
      if(policy==='model')assert.equal(g.probes,0)
      assert.equal(g.modes.length,g.turns)
      for(const pair of g.modes){
        assert.equal(pair.length,2)
        decision(...pair,policy)
      }
    }
  }
  for(const policy of variants){
    const runs=rows.map(r=>r[policy])
    assert.deepEqual(scores[policy],{wins:sum(runs,'won'),decisive:sum(runs,'decisive'),
      casualties:sum(runs,'casualties'),samples:sum(runs,'samples'),probes:sum(runs,'probes')})
  }
  return scores
}

function policyDigest(){
  const hash=createHash('sha256').update(source(new URL('./mistvale-v5-runtime.mjs',import.meta.url)))
  const root=new URL('../games/mistvale/',import.meta.url)
  if(v6)hash.update('\0mistvale-v6-runtime.mjs\0').update(source(new URL('./mistvale-v6-runtime.mjs',import.meta.url)))
  const files=readdirSync(root).filter(f=>f==='engine.js'||/^v[45]-.*\.js$/.test(f)||v6&&/^v6-.*\.js$/.test(f)).sort()
  for(const f of files)hash.update('\0'+f+'\0').update(source(new URL(f,root)))
  return hash.digest('hex')
}
const books=['classic','tide','grove','forge','sky','dusk']
function summary(record,games){
  const n=games.length,wins=games.filter(g=>g.won)
  const mean=(rows,key)=>rows.length?round(sum(rows,key)/rows.length):null
  const score={wins:wins.length,losses:n-wins.length,winPct:round(100*wins.length/n),
    decisive:sum(games,'decisive'),timeouts:count(games,g=>g.reason==='timeout'),
    meanTurns:mean(games,'rounds'),meanWinTurns:mean(wins,'rounds'),casualties:sum(games,'casualties'),
    meanCasualties:mean(games,'casualties'),meanWinCasualties:mean(wins,'casualties')}
  assert.equal(record.n,n)
  assert.deepEqual(record.scores,{[policy]:score})
  return score
}
function carry(c){
  assert.ok(c.ids.length<=2&&new Set(c.ids).size===c.ids.length)
  for(const id of c.ids)natural(id,1)
  assert.equal(c.party.length,c.ids.length+1)
  for(const [j,u] of c.party.entries()){
    assert.equal(u.type==='leader',j===0)
    natural(u.xp)
    natural(u.branch)
  }
  for(const [item,n] of Object.entries(c.bag)){
    assert.ok(['equip','use'].includes(M.items[item]?.kind))
    natural(n,1)
  }
}
function benchmark(name,seed,policySHA256,independent){
  assert.ok(!seeds.has(seed),'Overlapping campaign seed')
  const report=read(name),route=!!independent
  assert.equal(report.seed,seed)
  assert.equal(report.difficulty,1)
  assert.equal(report.modelSHA256,modelSHA256)
  assert.equal(report.policySHA256,policySHA256)
  assert.deepEqual(Object.keys(report.groups).sort(),[...books].sort())
  if(route)assert.deepEqual(report.routes.map(r=>r.suite),books)
  else assert.equal(report.rows.length,72)
  const all=[],groups={}
  let decisions=0,simulations=0,simulatedCommands=0,completed=0,emergency=0
  for(const [i,suite] of books.entries()){
    const r=report.routes?.[i]
    const rows=route?r.games:report.rows.slice(i*12,i*12+12)
    assert.ok(rows.length>=1&&rows.length<=12)
    const games=[]
    for(const [chapter,row] of rows.entries()){
      // Only static chapter descriptors. Do not spawn a campaign or replay
      // a command, even for a chapter whose stored report looks suspect.
      const map=M.mapOf({atlas:3,chapter,campaign:suite==='classic'?undefined:suite})
      assert.equal(row.chapter,chapter+1)
      assert.equal(row.limit,map.limit)
      assert.equal(row.mission,map.mission)
      assert.deepEqual(row.title,map.title)
      const g=route?row:row[policy]
      outcome(g,g.rounds,row.limit,false)
      if(route){
        if(!chapter){
          const {carry,...first}=row,opener=independent.rows[i*12]
          const {[policy]:initial,suite:book,...meta}=opener
          assert.equal(book,suite)
          assert.deepEqual(first,{...meta,...initial},'Carry affected first chapter of '+suite)
        }
        if(chapter+1<rows.length){
          assert.equal(g.won,true,'Route continued after loss')
          carry(g.carry)
        }else assert.ok(!g.carry)
      }else assert.equal(row.suite,suite)
      assert.ok(g.decisions.length>=1&&g.decisions.length<=g.rounds)
      for(const d of g.decisions){
        assert.equal(d.length,4)
        const [index,variant,samples,commands]=d
        decision(index,variant,'search')
        natural(samples)
        natural(commands,samples)
        decisions++
        if(variant>=20)emergency++
        simulations+=samples
        simulatedCommands+=commands
      }
      games.push(g)
    }
    const stats=summary(report.groups[suite],games)
    if(route){
      assert.equal(r.cleared,stats.wins)
      assert.equal(r.won,r.cleared===12)
      assert.equal(rows.length,r.cleared+Number(!r.won))
      assert.equal(r.stoppedAt,r.won?null:rows.length)
      completed+=Number(r.won)
    }
    groups[suite]={wins:stats.wins,decisive:stats.decisive}
    all.push(...games)
  }
  const stats=summary(report,all)
  if(route){
    assert.equal(report.completed,completed)
    assert.equal(report.cleared,stats.wins)
  }
  return {rows:report.rows,results:{seed,n:all.length,...stats,...(route?{completed}:{}),
    decisions,simulations,simulatedCommands,...(v6?{emergency}:{}),groups}}
}

if(mode!=='--training-only'){
  const heldOut=v6?null:selection(),policySHA256=policyDigest()
  const campaigns={},prefix=v6?'v6-':''
  for(const [seed,key,pair] of [[v6?16180339:7540319,'benchmark','routes'],[9142026,'legacy','legacy-routes']]){
    const single=prefix+key,route=prefix+pair
    const primary=benchmark(single,seed,policySHA256)
    campaigns[single]=primary.results
    campaigns[route]=benchmark(route,seed,policySHA256,primary).results
    console.log(single,primary.results.wins,'wins',primary.results.decisive,'decisive wins',
      campaigns[route].completed,'routes cleared')
  }
  if(v6){
    const single='v6-regression'
    campaigns[single]=benchmark(single,7540319,policySHA256).results
    console.log(single,campaigns[single].wins,'wins',campaigns[single].decisive,'decisive wins')
  }
  if(!v6)campaigns.paired=benchmark('paired',16180339,policySHA256).results
  const audit=v6?{modelSHA256,policySHA256,files,campaigns}:
    {modelSHA256,policySHA256,dataSHA256:fit.dataSHA256,files,
    totalGenerated:seeds.size,training:fit.train,development:fit.dev,selection:heldOut,campaigns}
  const file=new URL(prefix+'audit.json',dir),text=JSON.stringify(audit,null,2)+'\n'
  if(mode==='--verify')assert.equal(source(file),text,'Audit mismatch')
  if(mode==='--write')writeFileSync(file,text)
}

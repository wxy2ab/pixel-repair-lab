// Retrospective monitoring only. No replay, refitting, registry change or
// worker launch. Never give arena outcomes to a searcher or to a learner.
import assert from 'node:assert/strict'
import {existsSync,readFileSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {setTimeout as sleep} from 'node:timers/promises'
import {digest,read,stagePath} from './mistvale-v13-auto-jobs.mjs'
import {evaluate} from './mistvale-v13-auto-gate.mjs'
import {schedule} from './mistvale-v13-auto-search.mjs'
import {root,version,unpack} from './mistvale-evolution-jobs.mjs'
import {committed} from './mistvale-evolution-watchdog-checkpoint.mjs'
import {signature} from './mistvale-evolution-river-distinct.mjs'
import {opponents} from './mistvale-evolution-panels.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {checkRow,comparison} from './mistvale-evolution-quota-labels.mjs'
import {assignments,forward,prepared} from './mistvale-evolution-quota-source.mjs'
import {candidate} from './mistvale-evolution-quota-wait.mjs'
import {design,trial} from './mistvale-evolution-quota-trial.mjs'
import {frozen} from './mistvale-evolution-quota-fit.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'

const home=join(root,'training/mistvale/evolution'),river=join(home,'river')
const revision=version([import.meta.url,'mistvale-v13-auto-gate.mjs',
  ...['quota-source','quota-labels','quota-wait','quota-trial','river-distinct','watchdog-checkpoint',
    'jobs','rescue','panels','runtime'].map(n=>'mistvale-evolution-'+n+'.mjs')])
const file=(k,name)=>join(stagePath(river,k),name)
const sum=(a,f)=>a.reduce((s,t)=>s+Number(f(t)),0)
const select=(a,f)=>a.filter(f).map(t=>t.stage)
const ratio=(n,d)=>d?n/d:null

export function route(summary,champion,model,fit){
  const patch=summary.experiment?.selected
  const name=patch?'patch':summary.programAccepted?'program':'fit'
  if(patch){
    assert.equal(summary.programAccepted,false)
    assert.deepEqual(model,{...champion,...summary.experiment.patch,stage:summary.stage})
  }else if(fit){
    const proposal={...fit.model}
    if(summary.programAccepted)proposal.program=fit.program
    assert.deepEqual(proposal,model)
  }
  return {name,...(patch?{family:summary.experiment.family,patch:summary.experiment.patch}:{}),
    fitted:fit?signature(fit.model):null,submitted:signature(model),base:signature(champion)}
}
function arena(config,commit,pool,model,used){
  const k=commit.stage,source=commit.source??config.source
  const panel=schedule(config,k+8192,'arena'),id=digest({source,pool})
  const jobs=commit.source?opponents(panel,k):panel.map(t=>({...t,rival:t.i%2?'v1312':'champion'}))
  const raw=[]
  const pairs=jobs.map(job=>{
    function take(arm,weights){
      const key=digest([id,'play',job,weights,undefined])
      const row=unpack({file:file(k,'arena/'+job.i+'-'+arm+'.json.gz'),key,job})
      assert.equal(row.seed,job.config.seed)
      assert.equal(row.outcome.hash,traceHash(row.trace))
      assert.equal(row.outcome.win,row.outcome.winner===job.seat)
      raw.push(row)
      return row
    }
    const a=take('base',pool.champion),b=commit.unchanged?a:take('candidate',model)
    assert.equal(a.terrain,b.terrain)
    assert.ok(a.seed>0&&a.seed<0x80000000&&!used.has(a.seed)&&!used.has(a.terrain))
    used.add(a.seed)
    used.add(a.terrain)
    return {seed:a.seed,seat:a.seat,rival:a.rival,sides:job.config.sides,base:a.outcome,candidate:b.outcome}
  })
  assert.equal(digest(raw),commit.hashes.arena)
  assert.deepEqual(evaluate(pairs),commit.gate)
  return pairs
}

// Compare the official cap with a hypothetical score after all recorded
// trials. A costly branch can be useful yet have zero credit in the gate.
export function auditSearch(rows,budget,official){
  const {gate,outcomes}=comparison(rows,budget)
  assert.deepEqual(gate,official)
  const total=t=>t.best<0?t.root:t.trials[t.best].after
  const arm=side=>{
    let overflow=0,lateWins=0,lateLosses=0,fullWins=0
    for(const [j,r] of rows.entries()){
      const o=outcomes[j][side],t=side==='base'?r:r.probe
      const win=total(t).win
      overflow+=Number(o.first!==null)
      fullWins+=Number(win)
      lateWins+=Number(!o.win&&win)
      lateLosses+=Number(o.win&&!win)
    }
    return {overflow,lateWins,lateLosses,fullWins}
  }
  return {pairs:rows.length,changed:sum(outcomes,t=>t.base.hash!==t.candidate.hash),
    divergentTrials:sum(rows,t=>t.trials.some((v,i)=>v.after.hash!==t.probe.trials[i].after.hash)),
    base:arm('base'),candidate:arm('candidate')}
}
function probes(config,commit,pool){
  const {stage:k,source}=commit,id=digest({source,pool})
  const rows=assignments(config,k).filter(t=>t.probe).map(job=>{
    const key=digest([id,'search',job,undefined,config.budget])
    const row=unpack({key,job,file:file(k,'search/'+job.i+'.json.gz')})
    checkRow(row,job,config.budget)
    return row
  })
  return auditSearch(rows,config.budget,commit.planner.test)
}
export function pooled(rows){
  const groups=Map.groupBy(rows,t=>digest([t.source,t.route.base,t.route.submitted]))
  const out=[]
  for(const group of groups.values()){
    if(group.length<2)continue
    const pairs=group.flatMap(t=>t.pairs)
    assert.equal(new Set(pairs.map(t=>t.seed)).size,pairs.length)
    const metrics=xs=>{
      const g=evaluate(xs)
      return {maps:g.maps,changed:sum(xs,t=>t.base.hash!==t.candidate.hash),
        wins:[g.base.wins,g.candidate.wins],gained:g.gained,lost:g.lost,
        extraTimeouts:g.candidate.timeouts-g.base.timeouts,
        tempo:ratio(g.candidate.attacksPerTurn,g.base.attacksPerTurn),deltaCI:g.deltaCI,
        retrospectiveReason:g.reason}
    }
    const by=key=>Object.fromEntries([...Map.groupBy(pairs,t=>t[key])].map(([k,a])=>[k,metrics(a)]))
    const {source,route:{base,submitted}}=group[0]
    out.push({source,base,submitted,stages:group.map(t=>t.stage),all:metrics(pairs),
      rivals:by('rival'),sides:by('sides')})
  }
  return out
}

function metrics(rows,key){
  const gates=rows.map(t=>t[key]),n=f=>sum(gates,f)
  const gained=n(g=>g.gained),lost=n(g=>g.lost)
  return {stages:rows.map(t=>t.stage),maps:n(g=>g.maps),
    baseWins:n(g=>g.base.wins),wins:n(g=>g.candidate.wins),gained,lost,net:gained-lost,
    adverse:n(g=>g.gained<g.lost),extraTimeouts:n(g=>g.candidate.timeouts-g.base.timeouts),
    slow:n(g=>g.candidate.attacksPerTurn<.97*g.base.attacksPerTurn),
    rejections:Object.fromEntries([...Map.groupBy(gates.filter(g=>!g.promote),g=>g.reason)].map(([k,a])=>[k,a.length]))}
}
// Reset at a change of reference or a promotion. Never claim a statistical
// interval for a window containing several different opponents or proposals.
export function trend(rows,key,p){
  const last=rows.at(-1),reference=key==='arena'?'base':'active'
  const i=rows.findLastIndex(t=>t.source!==last.source||t[reference]!==last[reference]||t[key].promote)
  const tail=rows.slice(i+1).slice(-2*p)
  const now=metrics(tail.slice(-p),key),prior=metrics(tail.slice(0,-p),key)
  const complete=tail.length===2*p
  return {complete,now,prior,
    adverse:complete&&now.net<0&&now.net<prior.net&&2*now.adverse>p,
    repeatedDeficit:complete&&now.net<0&&prior.net<0,
    timeoutGrowth:complete&&now.extraTimeouts>0&&now.extraTimeouts>prior.extraTimeouts,
    repeatedSlowdown:complete&&2*now.slow>p}
}
export function costs(rows){
  const examined=rows.filter(t=>t.audit)
  const calc=f=>sum(examined,t=>f(t.audit))
  const side=name=>Object.fromEntries(['lateWins','lateLosses','overflow','fullWins'].map(k=>[k,calc(a=>a[name][k])]))
  const base=side('base'),candidate=side('candidate')
  const paid=metrics(examined,'planner')
  const fullNet=candidate.fullWins-base.fullWins
  return {stages:paid.stages,pairs:paid.maps,
    differentTrials:calc(a=>a.divergentTrials),changed:calc(a=>a.changed),
    base,candidate,paidNet:paid.net,fullNet,cutoffEffect:paid.net-fullNet}
}
export function advise(rows,repeats,patience){
  assert.ok(Number.isInteger(patience)&&patience>1&&rows.length)
  const last=rows.at(-1)
  const tail=rows.slice(-2*patience).filter(t=>t.source===last.source)
  const arena=trend(rows,'arena',patience),planner=trend(rows,'planner',patience)
  const heads=tail.filter(t=>t.route.name==='fit')
  const byEntry=Object.fromEntries([...Map.groupBy(tail,t=>t.route.name)].map(([k,a])=>[k,metrics(a,'arena')]))
  const recent=costs(tail)
  const next=[]
  const add=(condition,action,evidence)=>next.push({condition,action,evidence})
  if(arena.adverse||arena.repeatedDeficit)
    add('submitted-player-deficit','separate-patch-and-fit-before-retraining',arena.now.stages)
  if(arena.timeoutGrowth||arena.repeatedSlowdown)
    add('submitted-player-tempo','audit-first-divergence-on-training-timeouts',arena.now.stages)
  const byFit=trend(rows.filter(t=>t.route.name==='fit'),'arena',patience)
  // Retraining is a research arm only. Require several different head-only
  // policies and two negative windows against the same incumbent.
  const lastFits=byFit.prior.stages.concat(byFit.now.stages)
  const unique=new Set(rows.filter(t=>lastFits.includes(t.stage)).map(t=>t.route.submitted))
  const retrain=byFit.repeatedDeficit&&unique.size>=patience&&
    lastFits.at(-1)===heads.at(-1)?.stage&&heads.length>=patience&&
    heads.at(-1).base===last.base&&last.incumbent===last.base
  if(retrain)add('fit-only-sustained-deficit','compare-cold-restart-with-warm-start-on-fresh-training-panels',lastFits)
  for(const group of repeats){
    if(!group.stages.some(k=>tail.some(t=>t.stage===k)))continue
    if(group.source!==last.source||group.base!==last.incumbent)continue
    const ids=group.stages
    if(ids.length>=patience)add('same-policy-repeated','deduplicate-complete-policy-before-next-challenge',ids)
    const a=group.rivals.champion,b=group.rivals.v1312
    if(a&&b&&a.lost>=a.gained&&b.gained>b.lost)
      add('positive-only-against-legacy','require-matched-training-pairs-against-current-incumbent',ids)
  }
  if(planner.adverse||planner.repeatedDeficit)
    add('planner-deficit','isolate-search-ranking-from-proposal-coverage',planner.now.stages)
  if(planner.complete&&recent.pairs&&recent.paidNet<=0){
    if(recent.cutoffEffect<0)add('budget-suppresses-net','review-quota-challenger-before-new-experiment',recent.stages)
    if(recent.fullNet<=0)add('no-net-even-without-cap','test-new-menus-on-identical-training-roots-before-expanding-budget',recent.stages)
  }
  if(!next.length)add('insufficient-consistent-evidence','collect-next-sealed-period',[last.stage])
  return {arena,planner,fitOnly:byFit,byEntry,retrain,costs:recent,next}
}

export function build(through){
  const c=committed(river),{config}=c
  const end=through??c.status.history.length
  assert.ok(Number.isInteger(end)&&end>=forward-2&&end<=c.status.history.length,'Expected a sealed River period from 24 onward')
  let champion=config.baseline,previous=champion,planner,head
  const records=[],used=new Set()
  for(let stage=1;stage<=end;stage++){
    const load=name=>read(file(stage,name+'.json'))
    const row=load('summary'),model=load('model'),proposal=load('planner')
    if(head)assert.equal(row.hashes.prev,head)
    head=digest(row)
    const source=row.source??config.source
    assert.equal(row.hashes.model,digest(model))
    assert.equal(row.hashes.proposal,digest(proposal))
    const fit=row.hashes.fit?load('fit'):null
    if(fit)assert.equal(digest(fit),row.hashes.fit)
    const submitted=route(row,champion,model,fit)
    const pairs=arena(config,row,{champion,previous},model,used)
    const audit=stage>end-2*config.patience&&row.hashes.fit?
      probes(config,row,{champion,previous,planner,challenger:proposal}):null
    const active=planner?.stage??0
    if(row.planner.test.promote)planner=proposal
    if(row.promote)champion=model
    previous=model
    records.push({stage,source,commit:head,route:submitted,base:submitted.base,
      changed:sum(pairs,t=>t.base.hash!==t.candidate.hash),
      incumbent:signature(champion),active,planner:row.planner.test,arena:row.gate,
      training:{maps:row.maps,original:row.originalWins,revised:row.revisedWins,
        program:row.programAccepted,experiment:row.experiment??null},
      audit,pairs})
  }
  if(end===c.status.history.length)assert.equal(head,c.chain)
  const repeats=pooled(records)
  const playerAccepted=select(records,t=>t.arena.promote),plannerAccepted=select(records,t=>t.planner.promote)
  const summary={revision,through:end,head,patience:config.patience,playerAccepted,plannerAccepted,
    champion:champion.stage,activePlanner:planner?.stage??0,
    programEntries:select(records,t=>t.route.name==='program'),
    patchEntries:select(records,t=>t.route.name==='patch'),
    reviewed:sum(records,t=>t.arena.maps),uniquePlayers:new Set(records.map(t=>t.route.submitted)).size,
    repeatedPolicies:repeats,diagnostic:advise(records,repeats,config.patience),
    last:{stage:end,arena:records.at(-1).arena,planner:records.at(-1).planner,
      entry:records.at(-1).route,search:records.at(-1).training},
    data:digest(records.map(({pairs,...row})=>row)),promotion:false,automatedTraining:false}
  return {summary,history:records.map(({pairs,...row})=>row)}
}
export function review(through,verify=false){
  const {summary,history}=build(through)
  const key=digest(summary),dir=join(home,'river-review',key)
  write(dir,'history',history,verify)
  write(dir,'summary',summary,verify)
  return {key,dir,summary}
}
export async function live(){
  // Work-in-progress counts are observational and excluded from the
  // deterministic digest of the sealed history. Never start quota here.
  const db=await trial({candidate,mode:'status'})
  const q=join(home,'quota',candidate,'wait-26')
  const wait=existsSync(join(q,'status.json'))?read(join(q,'status.json')):null
  const binding=wait?{state:wait.state,pid:wait.pid,at:wait.now,reason:wait.reason??null}:null
  if(wait)assert.equal(wait.candidate,candidate)
  const lock=existsSync(join(q,'wait.pid'))?Number(readFileSync(join(q,'wait.pid'),'utf8')):null
  const v=read(join(river,'status.json'))
  const result={river:{stage:v.stage,phase:v.phase,done:v.done,total:v.total},waiting:binding,lock,quota:db}
  if(db.state==='ready'&&binding?.state==='running'){
    const ticket=read(join(q,'start.json'))
    assert.equal(ticket.pid,binding.pid)
    assert.equal(ticket.confirmed.source,db.source)
    assert.deepEqual(ticket.request,{candidate,mode:'run',threads:1})
    const pidFile=join(db.dir,'trainer.pid')
    if(existsSync(pidFile)&&existsSync(join(db.dir,'plan.json'))){
      const owner=Number(readFileSync(pidFile,'utf8'))
      assert.equal(lock,owner)
      assert.equal(owner,ticket.pid)
      const fit=frozen(candidate),plan=design(fit,prepared(fit.env))
      assert.equal(plan.source,db.source)
      assert.deepEqual(read(join(db.dir,'plan.json')),plan.plan)
      const id=digest({source:db.source,pool:plan.pool})
      let checked=0
      for(const t of plan.tasks)if(existsSync(t.file)){
        const key=digest([id,t.type,t.job,t.weights,t.budget])
        unpack({...t,key})
        checked++
      }
      result.inFlight={owner,checked,total:plan.tasks.length}
    }
  }
  if(db.state==='sealed'){
    const {summary}=await trial({candidate,mode:'verify'})
    result.verified={gained:summary.gate.gained,lost:summary.gate.lost,reason:summary.gate.reason,
      published:summary.published,paired:summary.paired,changed:summary.changed,arms:summary.arms}
  }
  return result
}
export async function monitor({through,verify=false,until}={}){
  assert.ok(!(until&&(verify||through)),'--until cannot be combined with a historical check')
  const start=Date.now(),latest=()=>read(join(river,'status.json'))
  const first=latest().history.length
  if(until)assert.ok(Number.isInteger(until)&&until>first&&until<=first+6,'Choose at most six subsequent periods')
  let k=through??first
  for(;;){
    const {key,dir,summary:r}=review(k,verify)
    console.log(JSON.stringify({through:k,key,dir,champion:r.champion,activePlanner:r.activePlanner,
      next:r.diagnostic.next,live:await live()}))
    if(!until||k>=until)return
    while(latest().history.length<=k){
      const state=latest()
      if(['error','paused'].includes(state.phase)||existsSync(join(river,'pause'))||!existsSync(join(river,'trainer.pid')))
        throw Error('River unavailable. No restart attempted')
      if(Date.now()-start>=24*3600000)throw Error('Monitor expired')
      await sleep(120000)
    }
    k++
  }
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{through:{type:'string'},until:{type:'string'},verify:{type:'boolean'},status:{type:'boolean'}}})
  const number=x=>{
    if(x===undefined)return
    assert.ok(/^[1-9][0-9]*$/.test(x))
    return Number(x)
  }
  if(v.status){
    assert.ok(!v.through&&!v.until&&!v.verify)
    console.log(JSON.stringify(await live()))
  }else await monitor({through:number(v.through),until:number(v.until),verify:v.verify})
}

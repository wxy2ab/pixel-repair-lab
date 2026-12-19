// Independent matched-training test of the admission procedure for long
// plans and patches. Fold assignment is fixed before loading outcomes.
// The selector never sees an opposing player's identity during play.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {existsSync} from 'node:fs'
import {digest,read,stagePath} from './mistvale-v13-auto-jobs.mjs'
import {schedule} from './mistvale-v13-auto-search.mjs'
import {version,root,packed,unpack} from './mistvale-evolution-jobs.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {environmentKey} from './mistvale-evolution-quota-source.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {learnProgram} from './mistvale-evolution-strategy.mjs'
import {compareExperiment} from './mistvale-evolution-adapt.mjs'

const revision=version([import.meta.url,'mistvale-v13-auto-gate.mjs','mistvale-v13-auto-search.mjs',
  ...['jobs','strategy','adapt','quota-source','runtime','rescue'].map(t=>'mistvale-evolution-'+t+'.mjs')])
const home=join(root,'training/mistvale/evolution')
const load=(k,file)=>read(join(stagePath(join(home,'river'),k),file+'.json'))
const sum=(a,f)=>a.reduce((s,t)=>s+Number(f(t)),0)
const count=(a,f)=>a.filter(f).length
const by=(a,f,g)=>Object.fromEntries([...Map.groupBy(a,f)].map(([k,r])=>[k,g(r)]))
const segments={sides:[2,3],city:[0],eliminate:[0],actions:[0,1,2],trade:[0,1]}
export function partition(jobs){
  const groups=Map.groupBy(jobs,t=>[t.rival,t.config.sides].join('/'))
  const out=new Map()
  let serial=0
  for(const group of groups.values()){
    group.sort((a,b)=>digest(['compass',a.config.seed]).localeCompare(digest(['compass',b.config.seed])))
    for(const t of group){
      assert.ok(!out.has(t.config.seed)&&t.config.seed>0&&t.config.seed<0x80000000)
      out.set(t.config.seed,serial++%4)
    }
  }
  return out
}
export function stats(rows,arm){
  const n=rows.length
  const gain=count(rows,t=>!t.base.win&&t[arm].win),loss=count(rows,t=>t.base.win&&!t[arm].win)
  const attacks=name=>sum(rows,t=>t[name].attacks)/Math.max(1,sum(rows,t=>t[name].turns))
  const base=sum(rows,t=>t.base.win)
  return {n,base,wins:base+gain-loss,gain,loss,net:gain-loss,
    changed:count(rows,t=>t.base.hash!==t[arm].hash),
    extraTimeouts:sum(rows,t=>+t[arm].timeout-Number(t.base.timeout)),
    score:sum(rows,t=>t[arm].score-t.base.score)/Math.max(1,n),tempo:attacks(arm)/Math.max(.01,attacks('base'))}
}
// Reject a proposed module if new wins are entirely against historical
// opponents. Keep the original attack/timeout checks on all fitting maps.
export function supports(rows,which='candidate'){
  const q=stats(rows,which),c=stats(rows.filter(t=>t.rival==='champion'),which)
  return q.net>0&&q.score>0&&q.tempo>=.97&&q.extraTimeouts<=0&&c.n>=12&&c.net>0&&c.score>0
}
// Also test a separate candidate, a single program split with shrunk
// performance against the incumbent and a minimum of six incumbent games.
export function choose(rows){
  const merit=items=>{
    const incumbents=items.filter(t=>t.rival==='champion')
    if(incumbents.length<6||items.length<20)return 0
    const c=stats(incumbents,'candidate'),g=stats(items,'candidate')
    if(c.net<=0||c.score<=0||g.net<=0||g.score<=0||g.extraTimeouts>0||g.tempo<.97)return 0
    return Math.min(c.net/(c.n+10),g.net/(g.n+10))*items.length
  }
  let value=merit(rows),rule=value?{all:true}:null
  for(const [split,values] of Object.entries(segments))for(const cut of values)for(const low of [true,false]){
    const side=rows.filter(t=>(t.context[split]<=cut)===low)
    const candidate=merit(side)-2
    if(candidate<=value)continue
    rule={split,cut,low}
    value=candidate
  }
  return rule
}
export const accepts=(rule,context)=>!!rule&&(rule.all===true||(context[rule.split]<=rule.cut)===rule.low)
export function materialize(rule,program){
  if(!rule)return null
  if(rule.all)return program
  const {split,cut,low}=rule
  return {split,cut,left:low?program:null,right:low?null:program}
}
function learned(M,group,strict){
  const v=learnProgram([group],null,strict)
  const active=t=>!!M.evolutionProgram(v.program,t.context)
  const branch=group.pairs.map(t=>({...t,trial:active(t)?t.candidate:t.base}))
  const accepted=v.accept&&supports(branch,'trial')
  return {tree:v.program,accepted}
}
export function evaluateFold(M,train,test,experiment,program,strict){
  const seen=new Set(train.map(t=>t.seed))
  assert.ok(seen.size===train.length&&test.length&&!test.some(t=>seen.has(t.seed)))
  const chosen=learned(M,{pairs:train,program},strict)
  const tactic=compareExperiment(experiment,train.map(t=>({...t.job,terrain:t.terrain,root:t.base})),
    train.map(t=>({...t.job,terrain:t.terrain,outcome:t.patch})))
  const pickPatch=tactic.selected&&supports(train,'patch')
  const rule=choose(train)
  const results=test.map(t=>{
    const active=!!M.evolutionProgram(chosen.tree,t.context)
    const economy=active?t.candidate:t.base
    const combined=tactic.selected?t.patch:economy
    const protectedPlan=chosen.accepted?economy:t.base
    const simple=accepts(rule,t.context)?t.candidate:t.base
    return {...t,economy,combined,protectedPlan,balanced:pickPatch?t.patch:protectedPlan,
      simple,independent:pickPatch?t.patch:simple}
  })
  return {results,selection:{program:chosen,tactic:tactic.selected,pickPatch,rule}}
}
function stage(M,k,env){
  const {source,config}=env
  const parent=load(k-1,'summary'),commit=load(k,'summary'),plan=load(k,'plan')
  const weights=load(k,'fit'),previous=load(k-1,'model')
  assert.equal(parent.champion,0)
  assert.equal(commit.source,source)
  assert.equal(commit.hashes.prev,digest(parent))
  assert.equal(commit.hashes.fit,digest(weights))
  assert.equal(parent.hashes.model,digest(previous))
  const jobs=schedule(config,k+8192,'search'),fold=partition(jobs)
  const directory=stagePath(join(home,'river'),k),data=packed(join(directory,'examples.json.gz'))
  assert.equal(digest(data),commit.hashes.data)
  const {program,pairs}=data.programs[0],experiment=plan.experiment
  assert.equal(data.programs.length,1)
  assert.deepEqual(plan.plans,[program])
  assert.equal(jobs.length,pairs.length)
  const champion=config.baseline,pool={champion,previous},id=digest({source,pool})
  const inputs=pairs.map((p,j)=>{
    const job=jobs[j],{seat,i,rival,config:c}=job
    assert.deepEqual([p.seed,p.seat,p.context.sides],[c.seed,seat,c.sides])
    const weights={...champion,...experiment.patch},key=digest([id,'play',job,weights,undefined])
    const record=unpack({key,job,file:join(directory,'program',i+'-experiment.json.gz')})
    assert.equal(record.outcome.hash,traceHash(record.trace))
    assert.equal(record.outcome.win,seat===record.result.winner)
    assert.equal(p.base.win,p.base.winner===seat)
    assert.equal(p.candidate.win,p.candidate.winner===seat)
    return {...p,stage:k,i,rival,job,terrain:record.terrain,patch:record.outcome,fold:fold.get(p.seed)}
  })
  const strict=plan.diagnosis.profile==='strict'
  const fitted=learned(M,{program,pairs:inputs},strict)
  assert.deepEqual(fitted.tree,weights.program)
  const test=compareExperiment(experiment,inputs.map(t=>({...t.job,terrain:t.terrain,root:t.base})),
    inputs.map(t=>({...t.job,terrain:t.terrain,outcome:t.patch})))
  assert.deepEqual(test,data.experiment)
  const folds=[],out=[]
  for(let j=0;j<4;j++){
    const train=inputs.filter(t=>t.fold!==j),test=inputs.filter(t=>t.fold===j)
    const {selection,results}=evaluateFold(M,train,test,experiment,program,strict)
    folds.push(selection)
    out.push(...results)
  }
  const groups=by(inputs,t=>t.rival,rows=>({program:stats(rows,'candidate'),patch:stats(rows,'patch')}))
  const on=inputs.filter(t=>M.evolutionProgram(fitted.tree,t.context))
  const summary={stage:k,trial:digest(data),family:experiment.family,patch:experiment.patch,
    submitted:commit.programAccepted?'program':test.selected?'patch':'fit',
    heads:Object.keys(weights.model.heads),embeddedProgram:!!weights.model.program,
    patchStats:stats(inputs,'patch'),programStats:stats(inputs,'candidate'),groups,folds,
    policy:fitted.tree,active:stats(on,'candidate'),
    activeChampion:stats(on.filter(t=>t.rival==='champion'),'candidate')}
  return {summary,out}
}
function report(rows){
  return Object.fromEntries(['candidate','patch','economy','combined','protectedPlan','balanced','simple','independent']
    .map(name=>[name,stats(rows,name)]))
}
export function audit(verify=false){
  const M=runtime(),env=environmentKey(),rows=[],sources=[]
  for(let i=19;i<=27;i++){
    const {out,summary}=stage(M,i,env)
    rows.push(...out)
    sources.push(summary)
    console.log(i,summary.family,summary.submitted,summary.patchStats.changed)
  }
  assert.equal(new Set(rows.map(t=>t.terrain)).size,rows.length)
  assert.equal(new Set(rows.map(t=>t.seed)).size,rows.length)
  const plan={revision,source:env.source,sources},key=digest(plan),dir=join(home,'compass-river','admission',key)
  const sealed=verify||existsSync(join(dir,'summary.json'))
  const champion=rows.filter(t=>t.rival==='champion')
  const all={key,hash:digest(rows),n:rows.length,all:report(rows),champion:report(champion),
    byStage:by(champion,t=>t.stage,report),families:by(rows,t=>sources[t.stage-19].family,report)}
  write(dir,'plan',plan,sealed)
  write(dir,'rows',rows,sealed)
  write(dir,'summary',all,sealed)
  console.log(JSON.stringify({dir,n:all.n,champion:all.champion}))
  return {dir,plan,rows,summary:all}
}
if(import.meta.main)audit(parseArgs({options:{verify:{type:'boolean'}}}).values.verify)

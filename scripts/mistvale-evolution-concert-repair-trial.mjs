// Fixed training panels. Neither arm sees the menus, replay or match result
// while playing. Inactive controls can be proven identical from all menus.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {parseArgs} from 'node:util'
import {M} from './mistvale-v13-auto-search.mjs'
import {digest,read,stagePath} from './mistvale-v13-auto-jobs.mjs'
import {version,unpack} from './mistvale-evolution-jobs.mjs'
import {river} from './mistvale-evolution-rank-repair-cohort.mjs'
import {checkRow} from './mistvale-evolution-quota-labels.mjs'
import {prepare,verifyGame} from './mistvale-evolution-compass-river-check.mjs'
import {select,assess} from './mistvale-evolution-crossfire-river-cycle.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {census} from './mistvale-evolution-river-refresh-scan.mjs'
import {signature} from './mistvale-evolution-river-distinct.mjs'
import {simulation,extendedBatch} from './mistvale-evolution-workers.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {home} from './mistvale-evolution-concert-repair-fit.mjs'

export const keyFit='48c5a8d54568338058910383c484755f900b75af17956c00794848dc74057113'
const versionId=version([import.meta.url,...['concert-repair-fit','crossfire-river-cycle','compass-river-check',
  'quota-labels','river-refresh-scan','river-distinct','reactive-fit'].map(k=>'mistvale-evolution-'+k+'.mjs')])
const arms=['original','replacement']
export function source(){
  const dir=join(home,'fit',keyFit)
  const plan=read(join(dir,'plan.json')),rows=read(join(dir,'evidence.json'))
  assert.equal(digest(plan),keyFit)
  assert.equal(digest(rows),plan.rootHash)
  assert.equal(plan.stage,34)
  assert.equal(plan.decision.action,'screen-replacement')
  assert.equal(plan.promotion,false)
  return {plan,rows}
}
export function mark(nodes,model){
  assert.equal(model.strategyLimit,1)
  assert.deepEqual(Object.keys(model.heads),['strategy'])
  assert.deepEqual(Object.keys(model).sort(),['heads','schema','stage','strategyLimit'])
  for(const {offset,prefix,round,options} of nodes){
    const choice=M.v13AutoPick('strategy',options,model)
    if(choice)return {offset,prefix,round,choice,from:options[0].name,to:options[choice].name}
  }
  return null
}
export function compare(control,trial,trigger,seat){
  const n=Math.min(control.length,trial.length)
  let offset=0
  while(offset<n&&JSON.stringify(control[offset])===JSON.stringify(trial[offset]))offset++
  if(offset===n){assert.equal(control.length,trial.length);return null}
  assert.ok(trigger&&offset>=trigger.offset)
  assert.equal(traceHash(trial.slice(0,trigger.offset)),trigger.prefix)
  assert.deepEqual(control[offset].slice(0,2),trial[offset].slice(0,2))
  assert.equal(trial[offset][0],seat)
  return {offset,round:trial[offset][1],before:control[offset][2],after:trial[offset][2]}
}
function cases(games,arm,versus='base'){
  return games.map(r=>({seed:r.seed,seat:r.seat,base:r.outcomes[versus],candidate:r.outcomes[arm]}))
}
export function evaluate(games){
  const pairs=(arm,versus)=>assess(cases(games,arm,versus))
  return {original:pairs('original'),replacement:pairs('replacement'),difference:pairs('replacement','original')}
}
export async function run({perSide=5,verify=false}={}){
  const {plan,rows}=source(),models={original:plan.original,replacement:plan.decision.model}
  const panels=[],controls=[],seeds=new Set(rows.map(t=>t.seed)),terrain=new Set(rows.map(t=>t.terrain))
  let tip=plan.tip
  for(const stage of [35,36]){
    const db=prepare({stage})
    assert.equal(db.plan?.prior,tip)
    assert.equal(db.plan.source,plan.source)
    assert.deepEqual(db.pool.champion,{schema:1,stage:0,heads:{}})
    assert.equal(db.plan.engine,simulation())
    assert.equal(signature(db.plan.weights.learned),signature(models.original))
    const jobs=select(db.plan.slots.map(t=>t.job),perSide)
    const assigned=jobs.map(job=>{
      const key=digest([db.plan.search,'search',job,undefined,db.plan.budget])
      const row=unpack({key,job,file:db.searchFile(job.i)})
      checkRow(row,job,db.plan.budget)
      assert.ok(!seeds.has(job.config.seed)&&!terrain.has(row.terrain))
      seeds.add(job.config.seed);terrain.add(row.terrain)
      const {probe,...slot}=job
      controls.push({stage,job:slot,row})
      return {job,key,hash:digest(row),terrain:row.terrain}
    })
    panels.push({stage,prior:tip,search:db.plan.search,assigned})
    if(stage===35)tip=digest(read(join(stagePath(river,stage),'summary.json')))
  }
  const design={versionId,engine:simulation(),keyFit,models,perSide,panels,trainingOnly:true,promotion:false}
  const key=digest(design),folder=join(home,'trials',key)
  const verifyOnly=verify||existsSync(join(folder,'summary.json'))
  const unlock=verifyOnly?()=>{}:lock(folder)
  try{
    write(folder,'design',design,verifyOnly)
    const tasks=[],menu=[]
    for(const {stage,job,row} of controls){
      const nodes=census(row),triggers={}
      for(const arm of arms){
        const t=mark(nodes,models[arm])
        triggers[arm]=t
        if(!t)continue
        assert.equal(t.prefix,traceHash(row.trace.slice(0,t.offset)))
        tasks.push({type:'play',job,weights:models[arm],file:join(folder,'games',stage+'-'+job.i+'-'+arm+'.json.gz')})
      }
      menu.push({stage,i:job.i,menus:nodes.length,checksum:digest(nodes),triggers})
    }
    write(folder,'triggers',menu,verifyOnly)
    const played=await extendedBatch({tasks,pool:{champion:{schema:1,stage:0,heads:{}}},source:key,
      threads:1,verify:verifyOnly,progress:(j,n)=>console.error(j+'/'+n)})
    let index=0
    const games=controls.map(({stage,job,row},j)=>{
      const outcomes={base:row.root},receipt={}
      for(const arm of arms){
        const trigger=menu[j].triggers[arm]
        if(!trigger){outcomes[arm]=row.root;receipt[arm]={unchanged:true};continue}
        const game=played[index++]
        outcomes[arm]=verifyGame(game,job,row.terrain)
        const change=compare(row.trace,game.trace,trigger,job.seat)
        assert.equal(!!change,row.root.hash!==outcomes[arm].hash)
        receipt[arm]={trigger,change,hash:digest(game)}
      }
      return {stage,i:job.i,seat:job.seat,seed:job.config.seed,sides:job.config.sides,terrain:row.terrain,outcomes,receipt}
    })
    assert.equal(index,tasks.length)
    const all=evaluate(games)
    const by=f=>Object.fromEntries([...Map.groupBy(games,f)].map(([k,v])=>[k,evaluate(v)]))
    const stages=by(t=>t.stage),sides=by(t=>t.sides)
    const next=Object.values(stages).every(s=>s.replacement.reason==='positive-training-signal'&&s.difference.net>=0)
      ?'extend-training-confirmation':'retrain-other-action-pair'
    const summary={key,menu:digest(menu),games:digest(games),n:games.length,played:tasks.length,
      all,stages,sides,next,promotion:false,trainingOnly:true}
    write(folder,'games',games,verifyOnly);write(folder,'summary',summary,verifyOnly)
    return {folder,summary}
  }finally{unlock()}
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{perSide:{type:'string'},verify:{type:'boolean'}}})
  const {folder,summary:s}=await run({perSide:Number(v.perSide??5),verify:!!v.verify})
  console.log({folder,n:s.n,played:s.played,next:s.next,
    net:Object.fromEntries(Object.entries(s.all).map(([k,t])=>[k,t.net]))})
}

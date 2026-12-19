import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {parseArgs} from 'node:util'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {label} from './mistvale-evolution-reactive-source.mjs'
import {home} from './mistvale-evolution-relay-games.mjs'
import {sample,solve} from './mistvale-evolution-relay-solve.mjs'
import {seed} from './mistvale-evolution-relay-driver.mjs'
import {dir,isolated} from './mistvale-evolution-rank-games.mjs'
import {cohorts,compact,prepare} from './mistvale-evolution-rank-panel.mjs'
import {examples,fit,choose} from './mistvale-evolution-rank-signals.mjs'

function histories(input){
  const {db,group,entries,key}=input
  const cutoff=read(join(home,'focus',group,'round-3.json'))
  assert.equal(digest(cutoff),key)
  const rows=cutoff.games.map(({id,history},i)=>{
    assert.equal(id,label(db.tasks[i]))
    const active=entries.find(t=>t.info.index===i)
    if(active)return active.row
    return history.map(t=>{
      const data=db.load(db.job(i,t.program))
      assert.equal(data.link,t.link)
      assert.equal(data.hash,t.hash)
      return {...data,duplicate:t.duplicate}
    })
  })
  return sample(db,rows)
}
export async function freeze(){
  const pilot=await seed()
  const earlier=await solve({group:'6',until:3,verify:true})
  const groups={'45':pilot.samples,'6':sample(earlier.db,earlier.rows)}
  const inputs={},keys={'45':pilot.key,'6':earlier.key}
  for(const group of cohorts){
    const bundle=await prepare(group,pilot)
    keys[group]=bundle.key
    inputs[group]=bundle
    groups[group]=histories(bundle)
  }
  return {groups,inputs,keys}
}

export function planFor(pack,group){
  const {entries,key}=pack.inputs[group]
  const sources=Object.fromEntries(Object.entries(pack.keys).filter(([k])=>k!==group))
  const model=fit(examples(pack.groups,group))
  const schedule=entries.map(entry=>{
    const choice=choose(model,entry)
    return {...entry.info,choice,program:entry.moves[choice.index].program}
  })
  const source=version([import.meta.url,'mistvale-evolution-rank-signals.mjs',
    'mistvale-evolution-rank-panel.mjs','mistvale-evolution-rank-candidates.mjs'])
  return {key,source,group,sources,model,schedule}
}
export async function guided({threads=6,verify=false}={}){
  const data=await freeze()
  const folder=join(dir,'guided'),unlock=verify?()=>{}:lock(folder)
  try{
    // Commit all plans from the training prefixes, before scoring even one.
    const plans=cohorts.map(group=>planFor(data,group))
    for(const p of plans)write(join(folder,p.group),'plan',p,verify)
    for(const plan of plans){
      const {group,schedule}=plan,target=join(folder,group)
      const db=isolated(data.inputs[group].db,{threads,verify})
      const jobs=schedule.map(t=>({job:db.job(t.index,t.program),cost:t.rootActions}))
      const rows=await db.run(jobs,existsSync(join(target,'outcomes.json')))
      const games=rows.map(compact)
      const saved={key:digest(plan),games}
      write(target,'outcomes',saved,verify)
      console.log(JSON.stringify({group,maps:jobs.length,trained:plan.model.games,positive:plan.model.positives,
        winners:games.filter(t=>t.win).map(label),edits:games.reduce((n,t)=>n+t.edits,0),
        actions:games.reduce((n,t)=>n+t.actions,0),key:digest(saved)}))
    }
  }finally{unlock()}
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{threads:{type:'string'},verify:{type:'boolean'}}})
  if(v.threads)v.threads=Number(v.threads)
  await guided(v)
}

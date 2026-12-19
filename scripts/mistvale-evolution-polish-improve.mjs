import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {parseArgs} from 'node:util'
import {lock} from './train-mistvale-v13-auto.mjs'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {label} from './mistvale-evolution-reactive-source.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {harness,baseline,dir,fitStreams} from './mistvale-evolution-polish-run.mjs'
import {apply,follows} from './mistvale-evolution-polish-policy.mjs'
import {schedule,retain} from './mistvale-evolution-polish-propose.mjs'

const folder=join(dir,'progress')
const compact=({events,...r})=>r
function indicators(bank){
  const first=bank[0]
  return {wins:bank.filter(t=>t.win).length,rounds:first.rounds,losses:first.losses,
    orders:first.ownActions,timeouts:bank.filter(t=>t.timeout).length}
}
export async function improve({until=6,verify=false,threads=10}={}){
  assert.ok(Number.isInteger(until)&&until>0)
  const study=harness({verify,threads}),unlock=verify?()=>{}:lock(dir)
  try{
    const {key,bank}=await baseline(study,true)
    const config={key,source:version(['polish-propose','polish-improve','reactive-grow','campaign-variants'].map(
      n=>'mistvale-evolution-'+n+'.mjs'))}
    write(folder,'config',config,verify)
    let parent=digest(config),summary
    const {tasks}=study
    const policies=structuredClone(study.seeds)
    const initial=bank.map(indicators)
    const history=tasks.map(()=>[]),path=bank.map(g=>[indicators(g)])
    for(let step=1;step<=until;step++){
      const proposals=tasks.flatMap((task,i)=>schedule(policies[i],bank[i],history[i],step).map(move=>({i,move})))
      const plan={parent,step,proposals}
      write(folder,'plan-'+step,plan,verify)
      const jobs=proposals.map(({i,move})=>{
        const p=policies[i],candidate={seed:p.seed,rules:[...p.rules,move.rule]}
        for(const [j,g] of bank[i].entries()){
          if(j!==move.target)assert.ok(follows(candidate,g.events))
          else{
            const state={phase:0}
            for(const e of g.events.slice(0,move.index))assert.equal(apply(candidate,state,e),e.choice)
            assert.equal(apply(candidate,state,g.events[move.index]),move.j)
          }
        }
        return study.job(i,fitStreams[move.target],candidate)
      })
      const locked=existsSync(join(folder,'round-'+step+'.json'))
      const outcomes=locked?jobs.map(study.load):await study.run(jobs)
      for(const [n,{i,move}] of proposals.entries()){
        const g=outcomes[n],previous=bank[i][move.target]
        assert.equal(g.events[move.index].choice,move.j)
        const status=retain(policies[i],bank[i],move,g)
        history[i].push({...move,previous:previous.hash,result:compact(g),status})
      }

      const games=tasks.map((task,i)=>{
        const current=indicators(bank[i])
        assert.ok(current.wins>=path[i].at(-1).wins)
        assert.ok(current.rounds<=path[i].at(-1).rounds)
        path[i].push(current)
        return {id:label(task),progress:path[i],policy:policies[i],history:history[i],retained:bank[i].map(compact)}
      })
      const all=history.flat(),total=k=>bank.reduce((s,g,i)=>s+indicators(g)[k]-initial[i][k],0)
      summary={step,attempts:all.length,actions:all.reduce((n,t)=>n+t.result.actions,0),
        refinements:all.filter(t=>t.status==='refined').length,rescued:total('wins'),
        roundsSaved:-total('rounds'),repeated:policies.filter(p=>p.rules.length>=2).length,
        wins:bank.flat().filter(g=>g.win).length}
      const report={...summary,plan:digest(plan),games}
      write(folder,'round-'+step,report,verify)
      if(!locked||step===until)console.log(JSON.stringify(summary))
      parent=digest(report)
    }
    return {key:parent,bank,policies,initial,history,study,summary}
  }finally{unlock()}
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{threads:{type:'string'},until:{type:'string'},verify:{type:'boolean'}}})
  for(const k of ['threads','until'])if(v[k])v[k]=Number(v[k])
  await improve(v)
}

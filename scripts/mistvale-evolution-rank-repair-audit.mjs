// Budget failures and late rescues. River and quota share the same root
// and incumbent; relay is a selected, harder and differently budgeted cohort.
// Never count independent-arm unions as achieved victories.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {parseArgs} from 'node:util'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {root,packed,version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {trial} from './mistvale-evolution-quota-trial.mjs'
import {candidate} from './mistvale-evolution-quota-wait.mjs'
import {account,comparison} from './mistvale-evolution-quota-labels.mjs'
import {home,opening,localRow} from './mistvale-evolution-rank-repair-cohort.mjs'
import {frozen} from './mistvale-evolution-rank-repair-fit.mjs'
import {menus} from './mistvale-evolution-rank-repair-policy.mjs'
const key='1e4c43d2cfc79b9cbd6e0477c6f77dff24bdccac56af24d1971c9c06dc2e0431'
const revision=version([import.meta.url,'mistvale-evolution-quota-trial.mjs','mistvale-evolution-quota-labels.mjs'])
const relay=join(root,'training/mistvale/evolution/relay')
const count=(a,f)=>a.filter(f).length
const table=(a,f)=>Object.fromEntries([...Map.groupBy(a,f)].map(([k,t])=>[k,t.length]))
const sum=(a,f)=>a.reduce((n,t)=>n+f(t),0)
export function relaySummary(){
  const rows=[],seals=[]
  for(let stage=9;stage<=25;stage++){
    const group='river-'+stage
    const data=read(join(relay,'focus',group,'round-9.json'))
    const receipt=read(join(relay,'confirmed/focus',group,'round-9.json'))
    assert.equal(receipt.key,digest(data))
    assert.deepEqual(receipt.ids,data.solved)
    assert.equal(receipt.step,9)
    seals.push({stage,proof:digest(receipt)})
    for(const game of data.games){
      if(data.previous.includes(game.id))continue
      const {history,first,id}=game
      assert.equal(first,history.findIndex(t=>t.win))
      const winner=history[first]
      if(winner){
        const verified=receipt.games.find(t=>t.link===winner.link)
        assert.ok(verified&&verified.hash===winner.hash)
        assert.deepEqual(read(join(relay,'confirmed/games',verified.link+'.json')),verified)
      }
      assert.ok(history.every(t=>t.stream===0&&t.stage===stage))
      const phase=history.slice(0,first<0?undefined:first+1)
      rows.push({id,step:winner?.generation??0,source:winner?.source??null,
        attempts:phase.length,duplicate:count(phase,t=>t.duplicate),
        improved:first>=0&&first!==game.index})
    }
  }
  const solved=rows.filter(r=>r.step)
  return {seals,eligible:rows.length,solved:solved.length,afterFour:count(rows,t=>t.step>4),
    byFirstGeneration:table(rows,t=>t.step),byFirstSource:table(solved,t=>t.source),
    improved:count(solved,t=>t.improved),attemptsUntilFirst:sum(rows,t=>t.attempts),duplicates:sum(rows,t=>t.duplicate)}
}
export async function threeArms(){
  const {dir,summary}=await trial({candidate,mode:'verify'})
  const {jobs,search}=opening(26)
  const paired=jobs.filter(t=>t.probe).map(job=>localRow(26,job,search))
  assert.equal(paired.length,32)
  const gate=comparison(paired,4).gate
  const points=paired.map(row=>{
    const {row:q}=packed(join(dir,'games',row.i+'.json.gz'))
    const {probe,...control}=q,{probe:official,...base}=row
    assert.deepEqual(control,base)
    function point(t){
      const p=account(t,4)
      return {hash:p.best.hash,win:p.best.win,by:p.index,spent:p.spent,used:p.used,
        changed:count(t.trials,t=>t.changed),boundary:p.first,overWins:count(t.trials,
          (trial,j)=>trial.after.win&&p.charges[j].state!=='eligible')}
    }
    return {i:row.i,root:row.root.win,base:point(base),official:point(official),quota:point(probe)}
  })
  const total=name=>count(points,t=>t[name].win)
  assert.equal(total('base'),summary.gate.base.wins)
  assert.equal(total('quota'),summary.gate.candidate.wins)
  return {source:summary.source,quotaSummary:digest(summary),maps:points.length,
    wins:{root:count(points,t=>t.root),base:total('base'),official:total('official'),quota:total('quota')},
    availableUnion:count(points,t=>t.base.win||t.official.win||t.quota.win),
    unresolved:points.filter(t=>!t.base.win&&!t.official.win&&!t.quota.win).map(t=>t.i),
    official:gate,quota:summary.gate,points}
}
export function attrition(){
  const folder=join(home,key)
  const rows=['validation','test'].flatMap(name=>{
    const file=k=>read(join(folder,name+'-'+k+'.json'))
    const xs=file('games')
    assert.equal(digest(xs),file('summary').games)
    return xs
  })
  const rescued=rows.filter(t=>!t.baseline.win&&t.selected.win)
  const lost=rows.filter(t=>t.baseline.win&&!t.selected.win)
  const retained=lost.filter(t=>t.baseline.tries<4)
  const baseline=rows.filter(t=>t.baseline.win&&!t.root)
  return {stages:[18,19,20,21,22,23,24,25],size:rows.length,priorWinsByAttempt:table(baseline,t=>t.baseline.tries),
    newWinsByArm:table(rescued,t=>t.selected.by),lostByAttempt:table(lost,t=>t.baseline.tries),
    originalWinnerStillReachable:retained.length,displacedFourth:lost.length-retained.length,
    outOfBudgetBeforeOldWinner:count(retained,t=>t.selected.overflow),
    attempts:count(rows,t=>t.adjustable),changedOrders:count(rows,t=>t.chosen!==menus[0]),
    lost:lost.map(t=>[t.stage,t.i]),gained:rescued.map(t=>[t.stage,t.i])}
}
export async function audit(verify=false){
  frozen(key)
  const stats={revision,key,attrition:attrition(),relay:relaySummary(),paired:await threeArms()}
  const id=digest(stats),dir=join(home,'audit',id)
  write(dir,'summary',stats,verify||existsSync(join(dir,'summary.json')))
  const {seals,...summary}=stats.relay,{lost,gained,...risk}=stats.attrition
  console.log(JSON.stringify({id,relay:summary,risk,paired:stats.paired.wins,union:stats.paired.availableUnion}))
  return stats
}
if(import.meta.main)await audit(parseArgs({options:{verify:{type:'boolean'}}}).values.verify)

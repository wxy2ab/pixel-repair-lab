// Supplementary budget stress test. The original 36-map scoreboard
// remains frozen. The last three cap combinations are absent from training.
import {M,dir} from './mistvale-v12-runtime.mjs'
import {playLeague} from './mistvale-league.mjs'
import {src,output,sha,batch} from './mistvale-parallel.mjs'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'

const file=new URL(import.meta.url)
const caps=[[1,1],[2,1],[3,2],[2,2],[3,1],[0,1]]
const configs=caps.flatMap(([actions,trade],a)=>Array.from({length:6},(_,race)=>({
  seed:94000000+a*6+race,size:3+(race+a)%2,race,opponent:(race+1+a%5)%6,
  fog:['off','partial','all'][(a+race)%3],richness:1+(2*race+a)%3,
  townLimits:{actions,trade}
})))
const jobs=configs.flatMap(config=>[0,1].map(side=>({config,side})))
const fingerprint=sha(JSON.stringify([M.v11Model,M.v12Model,src(file),
  ...['mistvale-league.mjs','../games/mistvale/v12-command.js','../games/mistvale/v12-policy.js',
    '../games/mistvale/v11-command.js','../games/mistvale/v11-policy.js'].map(f=>sha(src(new URL(f,file))))]))
function run({config,side}){
  const policies=[s=>M.v12Turn(s),s=>M.v11Turn(s)],digest=createHash('sha256')
  if(side)policies.reverse()
  let map,option
  const r=playLeague(config,policies,(s,i,d)=>{
    assert.deepEqual([M.townLimits(s).actions,M.townLimits(s).trade],
      [config.townLimits.actions,config.townLimits.trade])
    if(i===side){
      option??=d.plan.name
      assert.equal(d.plan.name,option)
    }
    if(i===0&&s.round===1)map=sha(JSON.stringify(M.mapOf(s)))
  },(s,i,a)=>digest.update(JSON.stringify([s.round,i,a])+'\n'))
  return {config,side,option,map,...r,commandsSHA256:digest.digest('hex')}
}
const results=await batch(file,fingerprint,jobs,run,process.argv[2])
if(results){
  const stats=group=>{
    const wins=group.filter(g=>g.winner===g.side).length,draws=group.filter(g=>g.winner===null).length
    return {played:group.length,wins,draws,losses:group.length-wins-draws}
  }
  assert.equal(new Set(results.map(r=>r.map)).size,configs.length)
  const byBudget=caps.map(([actions,trade],i)=>({actions,trade,...stats(results.slice(12*i,12*i+12))}))
  const report={fingerprint,overall:stats(results),seenBudgets:stats(results.slice(0,36)),
    newBudgets:stats(results.slice(36)),byBudget,results}
  console.log(report.overall,report.seenBudgets,report.newBudgets,byBudget)
  output(new URL('budget-stress.json',dir),JSON.stringify(report,null,2)+'\n')
}

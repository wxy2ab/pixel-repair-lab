// Development regression only. Use the exact 48 limited boards from
// both previous V12 panels and check the terrain hash before comparing.
import {M,dir} from './mistvale-v12x-runtime.mjs'
import {playLeague} from './mistvale-league.mjs'
import {src,rows,output,sha,batch} from './mistvale-parallel.mjs'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'

const file=new URL(import.meta.url)
const past=f=>new URL('../q-v12/'+f,dir)
const jobs=rows(past('duels.jsonl'))
  .filter(g=>g.player==='v12'&&g.rival==='v11'&&g.config.townLimits)
  .map(g=>({config:g.config,side:g.seat,map:g.mapSHA256[0],previous:g.result.winner}))
for(const g of JSON.parse(src(past('budget-stress.json'))).results){
  const {config,side,map}=g
  jobs.push({config,side,map,previous:g.winner})
}
assert.equal(jobs.length,96)
assert.equal(new Set(jobs.map(g=>g.map)).size,48)
const fingerprint=sha(JSON.stringify([src(file),jobs,M.v12xModel,
  ...['mistvale-league.mjs','../games/mistvale/v12-budget.js','../games/mistvale/v12x-policy.js',
    '../games/mistvale/v11-command.js','../games/mistvale/v11-policy.js'].map(f=>sha(src(new URL(f,file))))]))
function run(job){
  const controls=[s=>M.v12xTurn(s),s=>M.v11Turn(s)],digest=createHash('sha256')
  if(job.side)controls.reverse()
  let plan
  const outcome=playLeague(job.config,controls,(s,i,d)=>{
    if(i===job.side){
      plan??=d.plan.name
      assert.equal(plan,d.plan.name)
    }
    if(s.round===1&&!i)assert.equal(sha(JSON.stringify(M.mapOf(s))),job.map)
  },(s,i,a)=>digest.update(JSON.stringify([s.round,i,a])+'\n'))
  return {...job,plan,...outcome,commandsSHA256:digest.digest('hex')}
}
const games=await batch(file,fingerprint,jobs,run,process.argv[2])
if(games){
  function summary(a){
    function counts(field){
      const wins=a.filter(r=>r[field]===r.side).length,draws=a.filter(r=>r[field]===null).length
      return {wins,draws,losses:a.length-wins-draws}
    }
    return {v12:counts('previous'),v12x:counts('winner')}
  }
  const overall=summary(games)
  assert.deepEqual(overall.v12,{wins:40,draws:16,losses:40})
  const cap=g=>Object.values(g.config.townLimits).join('+')
  const byCap=Object.fromEntries(Object.entries(Object.groupBy(games,cap)).map(([k,a])=>[k,summary(a)]))
  console.log(overall,byCap)
  output(new URL('previous.json',dir),JSON.stringify({fingerprint,overall,byCap,games},null,2)+'\n')
}

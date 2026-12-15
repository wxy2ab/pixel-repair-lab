// After selection, compare the two reserve doctrines only on openings
// where the original coastal policy calls for muster. Reuse both rivals.
import {M} from './mistvale-v135-runtime.mjs'
import {match} from './arena-mistvale-v13.mjs'
import {playFFA} from './mistvale-free-for-all.mjs'
import {batch,output,src,sha} from './mistvale-parallel.mjs'
import {path,read,policyDigest} from './arena-mistvale-v135.mjs'
import assert from 'node:assert/strict'
import {workerData} from 'node:worker_threads'
const file=new URL(import.meta.url)
const group=workerData?.split('/')[1]??process.argv[2]
const modes=['base','c5','a2']
const jobs=[]
for(const t of read('races/'+group+'-base')){
  const {rival,config,seat,i}=t
  if(config.sides!==4)continue
  const ctx=M.v131Inputs({...config,race:4})
  const plan=M.v131Pick(ctx,M.v131Model.choice)
  if(plan!=='x1'&&plan!=='x3')continue
  for(const mode of modes)jobs.push({rival,config,seat,i,plan,mode})
}
function run({rival,config,seat,i,plan,mode}){
  const table={arms:[mode],bias:[1],cells:[]}
  const forced={...M.v131Model,choice:{open:table,coast:table,land:table}}
  const model=mode==='base'?M.v135Model:{...M.v135Model,prior:{...M.v134Model,prior:{...M.v133Model,prior:forced}}}
  let health=0,income=0,observed=false
  const api=Object.assign(Object.create(M),{
    v12dTurn:s=>rival==='v131'?M.v131Turn(s):M.v12dTurn(s),
    v13Turn:s=>{
      assert.equal(M.v131Pick(M.v131Context(s),M.v131Model.choice),plan)
      if(s.round===20){
        observed=true
        health=s.units.reduce((n,u)=>n+(u.side?0:u.hp),0)
        income=M.income(s,0)
      }
      return M.v135Turn(s,model)
    }
  })
  return {...match({i,config,seat},{M:api,playFFA}),rival,plan,mode,health,income,observed}
}
const key='races/cohort-'+group,digest=sha(src(file)+policyDigest('final'))
const games=process.argv.includes('--summary')?read(key):await batch(file,'cohort135/'+group+'/'+digest,jobs,run,process.argv[3])
if(games){
  assert.equal(games.length,jobs.length)
  assert.ok(games.length)
  for(const [i,t] of games.entries()){
    const base=games[i-i%modes.length]
    assert.equal(t.openingHash,base.openingHash)
    assert.equal(t.terrainHash,base.terrainHash)
    for(const k of Object.keys(jobs[i]))assert.deepEqual(t[k],jobs[i][k])
  }
  const won=t=>t.seat===t.result.winner
  const summary={}
  for(const mode of modes)for(const rival of ['v131','v124']){
    const g=games.filter(t=>t.mode===mode&&t.rival===rival)
    const b=games.filter(t=>t.mode==='base'&&t.rival===rival)
    summary[mode+'/'+rival]={games:g.length,wins:g.filter(won).length,timeouts:g.filter(t=>t.result.reason==='timeout').length,
      gained:g.filter((t,i)=>won(t)&&!won(b[i])).length,lost:g.filter((t,i)=>!won(t)&&won(b[i])).length,
      hp:Math.round(g.reduce((n,t)=>n+t.health,0)/g.length),income:Math.round(g.reduce((n,t)=>n+t.income,0)/g.length)}
  }
  const lines=games.map(t=>JSON.stringify(t)+'\n').join('')
  output(path(key+'.jsonl'),lines)
  output(path(key+'.json'),JSON.stringify({digest,sha:sha(lines),summary},null,2)+'\n')
  console.log(summary)
}

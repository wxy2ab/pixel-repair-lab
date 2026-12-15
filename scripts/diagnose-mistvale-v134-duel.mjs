// Diagnose historical V13.3 regressions only. No fit reads these outcomes.
import assert from 'node:assert/strict'
import {M,dir} from './mistvale-v133-runtime.mjs'
import {playFFA} from './mistvale-free-for-all.mjs'
import {match} from './arena-mistvale-v13.mjs'
import {batch,rows,output,sha,src} from './mistvale-parallel.mjs'
import {workerData} from 'node:worker_threads'
const file=new URL(import.meta.url),dest=new URL('../q-v134/duel/',dir)
const sides=arm=>rows(new URL('test/'+arm+'.jsonl',dir))
const a=sides('prior'),b=sides('final')
const won=g=>g.result.winner===g.seat
const base=a.map((g,i)=>({i,n:g.config.sides,r:g.config.races[g.seat],d:+won(b[i])-won(g)}))
const jobs=base.filter(t=>t.d&&(t.n===2||t.r===1||t.r===4))
function run(row,arm){
  const {seat,config,i}=row
  const trace=[],turns=[],choices=[]
  const api=Object.assign(Object.create(M),{v13Turn:s=>{
    if(arm==='prior')return M.v131Turn(s)
    return M.v133Turn(s,{...M.v133Model,force:arm,track:t=>choices.push([trace.length,t.moves[0],t.q])})
  }})
  const observer=(cfg,players,turn,action)=>playFFA(cfg,players,turn,(s,j,q)=>{
    action(s,j,q)
    if(j!==seat)return
    trace.push([s.round,q])
    if(q.kind==='end'){
      const own=s.units.filter(u=>!u.side),lord=own.find(u=>u.type==='leader')
      const enemies=s.units.filter(u=>u.side)
      const heat=lord?enemies.filter(u=>M.distance(u,lord)<=M.stats(u).mp+M.stats(u).reach).length:0
      turns.push([s.round,own.length,own.reduce((v,u)=>v+u.hp,0),lord?.hp??0,heat,s.gold[0],M.income(s,0),own.filter(u=>u.branch).length])
    }
  })
  const t=match({seat,config,i},{M:api,playFFA:observer})
  if(['prior','surge'].includes(arm)){
    assert.equal(t.actionsSHA256,row.actionsSHA256)
    assert.deepEqual(t.result,row.result)
  }
  return {arm,trace,choices,turns,t}
}
function play({i,n,r,d}){
  const old=run(a[i],'prior'),trial=run(b[i],'surge')
  const first=old.trace.findIndex((v,k)=>JSON.stringify(v)!==JSON.stringify(trial.trace[k]))
  assert.ok(first>=0)
  const details=({trace,choices,turns,t})=>({
    hash:t.actionsSHA256,win:won(t),first:trace[first],turns:turns.filter(t=>t[0]>=old.trace[first][0]-1).slice(0,5),
    firstLane:choices[0]?.[0]===first,hires:trace.filter(([r,q])=>q.kind==='recruit').map(([r,q])=>q.type),rounds:t.result.rounds
  })
  const extras=n===2||r===1&&n===4&&a[i].config.victory==='leaders'
    ?['line','combined','press'].map(arm=>{const {t}=run(b[i],arm);return [arm,won(t),t.actionsSHA256]}):[]
  return {i,n,r,d,seed:a[i].config.seed,seat:a[i].seat,first,old:details(old),trial:details(trial),extras}
}
const key=new URL('postmortem.jsonl',dest)
const summary=process.argv.includes('--summary')
if(summary)assert.equal(process.argv.at(-1),'--verify')
const result=summary?rows(key):await batch(file,'post134duel',jobs,play,process.argv[2])
if(result){
  assert.equal(jobs.length,result.length)
  for(const [j,t] of result.entries()){
    assert.equal(t.i,jobs[j].i)
    assert.equal(t.old.hash,a[t.i].actionsSHA256)
    assert.equal(t.trial.hash,b[t.i].actionsSHA256)
  }
  const text=result.map(r=>JSON.stringify(r)+'\n').join('')
  const sets={}
  const add=(k,filter)=>{
    const ts=base.filter(filter),games=result.filter(filter)
    assert.equal(games.length,ts.filter(t=>t.d).length)
    const wins=ts.filter(t=>won(a[t.i])).length,delta=ts.reduce((s,t)=>s+t.d,0)
    sets[k]={n:ts.length,wins,delta,gained:ts.filter(t=>t.d>0).length,lost:ts.filter(t=>t.d<0).length,
      alternatives:games.every(g=>g.extras.length)?Object.fromEntries(['line','combined','press'].map((key,i)=>[key,games.filter(g=>g.extras[i][1]).length])):null}
  }
  add('duel',t=>t.n===2)
  add('tideDuel',t=>t.n===2&&t.r===4)
  add('tide',t=>t.r===4)
  add('dusk',t=>t.r===1)
  add('dusk4l',t=>t.n===4&&t.r===1&&a[t.i].config.victory==='leaders')
  output(key,text)
  output(new URL('postmortem.json',dest),JSON.stringify({sets,sha:sha(text)},null,2)+'\n')
  console.log(sets)
}

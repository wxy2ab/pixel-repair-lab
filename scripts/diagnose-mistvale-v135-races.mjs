// Historical regressions only. Selection reads independent league files.
import {M,dir} from './mistvale-v134-runtime.mjs'
import {paired} from './mistvale-v131-paired.mjs'
import {rows,batch,output,sha} from './mistvale-parallel.mjs'
import {match} from './arena-mistvale-v13.mjs'
import {playFFA} from './mistvale-free-for-all.mjs'
import assert from 'node:assert/strict'
const plain=M.v134Turn
await import('./mistvale-v134-release.mjs')
const file=new URL(import.meta.url)
const dest=k=>new URL('../q-v135/races/diagnosis.'+k,dir)
const games=k=>rows(new URL(k+'.jsonl',dir))
const a=games('war/v133'),b=games('ember/war'),c=games('war/final')
const groups={tide:g=>g.config.sides===4&&g.config.races[g.seat]===4,dusk:g=>g.config.sides===2&&g.config.races[g.seat]===1}
const win=t=>t.seat===t.result.winner
const jobs=a.map((t,j)=>({j,name:Object.keys(groups).find(k=>groups[k](t))})).filter(({j,name})=>name&&
  (win(a[j])!==win(b[j])||win(a[j])!==win(c[j])))
function replay(g,fn){
  const {config,i,seat}=g
  const trace=[],frames=[]
  const api=Object.assign(Object.create(M),{v13Turn:s=>fn(s)})
  const observe=(config,players,turn,action)=>playFFA(config,players,turn,(s,j,q)=>{
    action(s,j,q)
    if(j!==seat)return
    const own=s.units.filter(u=>!u.side),chief=own.find(u=>u.type==='leader')
    trace.push([s.round,q])
    if(q.kind==='end'){
      const units=s.units.filter(u=>u.side)
      const threat=chief?units.filter(u=>M.distance(chief,u)<=M.stats(u).mp+M.stats(u).reach):[]
      frames.push([s.round,own.length,own.reduce((x,t)=>x+t.hp,0),chief?.hp??0,threat.length,
        own.filter(t=>t.branch).length,s.gold[0],M.income(s,0),own.filter(t=>t.gear==='emberseal').length])
    }
  })
  const result=match({config,i,seat},{M:api,playFFA:observe})
  if(g.actionsSHA256){
    assert.equal(result.actionsSHA256,g.actionsSHA256)
    assert.deepEqual(result.result,g.result)
  }
  return {trace,frames,result}
}
function play({j,name}){
  const v133=replay(a[j],M.v133Turn),core=replay(c[j],plain),v134=replay(b[j],M.v134Turn)
  const pairs=[[v133,v134],[v133,core],[core,v134]]
  const first=pairs.map(([p,r])=>{
    const k=p.trace.findIndex((v,i)=>JSON.stringify(v)!==JSON.stringify(r.trace[i]))
    return k===-1?null:{k,from:p.trace[k],to:r.trace[k]}
  })
  const compact=({trace,frames,result:t})=>({hash:t.actionsSHA256,win:win(t),rounds:t.result.rounds,
    hires:trace.filter(([,v])=>v.kind==='recruit').map(([,v])=>v.type),frames})
  return {j,name,seed:a[j].config.seed,seat:a[j].seat,first,v133:compact(v133),core:compact(core),v134:compact(v134)}
}
const summary=process.argv.includes('--summary')
if(summary)assert.equal(process.argv.at(-1),'--verify')
const data=summary?rows(dest('jsonl')):await batch(file,'races135/replay',jobs,play,process.argv[2])
if(data){
  assert.equal(data.length,jobs.length)
  for(const [i,r] of data.entries()){
    assert.equal(r.j,jobs[i].j)
    for(const [v,g] of [[r.v133,a],[r.core,c],[r.v134,b]])assert.equal(v.hash,g[r.j].actionsSHA256)
  }
  const encoded=data.map(t=>JSON.stringify(t)+'\n').join('')
  const out={sha:sha(encoded)}
  for(const [k,test] of Object.entries(groups)){
    out[k]={all:paired(b.filter(test),a.filter(test)).all,core:paired(c.filter(test),a.filter(test)).all}
  }
  output(dest('jsonl'),encoded)
  output(dest('json'),JSON.stringify(out,null,2)+'\n')
  console.log(out)
}

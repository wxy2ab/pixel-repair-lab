import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {join,relative} from 'node:path'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {environment,version} from './mistvale-evolution-jobs.mjs'
import {home,get,digest,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {verified,path} from './mistvale-evolution-cairn-arena.mjs'
import {opponent} from './mistvale-evolution-tideline-base.mjs'
import {verifyTrace} from './mistvale-evolution-inlet-archive-source.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {difference} from './mistvale-evolution-inlet-pending-wave.mjs'
import {indexSeat} from './mistvale-evolution-inlet-frontier.mjs'
import {signals} from './mistvale-evolution-inlet-ground-index-view.mjs'
import {root,source,read} from './mistvale-evolution-inlet-ground-recheck-play.mjs'

const eq=assert.deepEqual
const prior='ccaf6d7bc0a8a6b70bc4a903ca98c02e941516d667fd68efeee9918c0693e3be'
const revision=digest(readFileSync(new URL(import.meta.url),'utf8').replaceAll('\r\n','\n'))
export const reports=join(root,'catalogue')
export const stages=[
  ['initial','play',[6,3,3]],
  ['surge','surge',[8,4,2]],
  ['next','next',[8,0,0]]
]
// Full replay for the outcome and HP curve. These labels remain outside
// the in-game decision function and separate from public opening frames.
function replay(r,data){
  const {map,seat}=r,g=open(map.config)
  try{
    const {s}=g
    s.rng=s.rng>>>0
    eq(s.rng,data.combat)
    const leaders=s.units.filter(u=>u.type==='leader').map(t=>({seat:t.side,id:t.id}))
    const hits=[],deaths=[]
    let orphan=false,old=-1,round=-1
    for(const [j,[k,t,a]] of data.trace.entries()){
      assert.ok(g.side===k&&s.round===t&&s.phase==='playing')
      if(old!==k||round!==t){
        old=k;round=t
        orphan=!s.units.some(u=>!u.side&&u.type==='leader')
        if(orphan)g.remnantTurns[k]++
      }
      const before=leaders.map(x=>s.units.find(u=>u.id===x.id)?.hp??0)
      assert.ok(g.act(a))
      for(const [idx,target] of leaders.entries()){
        if(!before[idx])continue
        const hp=s.units.find(u=>u.id===target.id)?.hp??0
        if(hp<before[idx]&&(k===seat||target.seat===seat))
          hits.push({offset:j,t,k,actor:a.id,kind:a.kind,to:target.seat,before:before[idx],hp})
        if(!hp)deaths.push([t,target.seat])
      }
      if(s.phase==='playing'&&k===g.side&&a.kind!=='end'&&!orphan&&!s.units.some(u=>!u.side&&u.type==='leader')){
        orphan=true;g.remnantTurns[k]++
      }
    }
    eq(g.result(),data.result)
    return {hits,deaths,losses:data.result.losses,remnant:data.result.remnantTurns}
  }finally{g.dispose()}
}
function session(r,idx,proof){
  const {i,map,seat}=r,base=r.attempts[0],first=read(r,base)
  const trials=[{one:first,link:base.link,start:1}]
  for(const [name,script,counts] of stages){
    const n=counts[idx]
    if(!n)continue
    const rev=version([...sources('mistvale-evolution-inlet-ground-recheck-'+script+'.mjs')])
    const d=join(root,rev,String(i)),p=get(d,'plan'),key=digest(p),done=get(d,'sealed-'+n)
    const {arms}=p
    eq(p,{revision:rev,title:name,split:'search',prior,opponent,engine:environment(),map,seat,arms,
      combat:first.data.combat,base:base.link,hashes:r.traces.map(t=>t.hash),extra:{}})
    eq([done.key,done.rows.length,done.limit],[key,n,n])
    proof.push({name,i,n,key,rev,seal:digest(done)})
    const local=new Set(p.hashes)
    for(const [j,q] of arms.slice(0,n).entries()){
      const arm=name+'-'+j,row=get(d,arm)
      const {one,link,receipt}=verified(d,key,map,seat,arm)
      const {orders,data,observations}=one
      verifyTrace(data)
      eq([receipt.n,receipt.hash,receipt.repairs,data.combat],[data.trace.length,data.hash,0,p.combat])
      for(const e of orders[seat])eq(data.trace[e.offset],[seat,e.round,e.action])
      const y=terminal(data,seat),diff=difference(data.trace,first.data.trace)
      const begin=observations.find(t=>t.value.ready)??null
      eq(row,done.rows[j])
      eq(row,{i,seat,arm,q,y,link,novel:!local.has(y.hash),diff,first:begin,orders:orders[seat].length,
        observations:digest(observations),outAt:data.result.outAt,recomputed:y.win})
      if(diff)eq(diff.now[0],seat)
      local.add(y.hash)
      const file=relative(home,path(d,map,seat,arm)).replaceAll('\\','/')
      trials.push({stream:'ground-recheck-'+name,page:'sealed-'+n,label:arm,arm,link,y,one,q,control:base.link,diff,
        replay:{file,actor:seat,key},start:q.hold?1:begin?.value.round??999,
        first:begin,commands:orders[seat].map(t=>[t.offset,t.stage]),observations:row.observations,
        recomputed:row.recomputed})
    }
    eq(local.size,done.unique)
  }
  return {r,map,trials}
}
function pack({r,trials}){
  const old=r.attempts.map(t=>({...t,y:r.traces.find(y=>y.hash===t.hash)}))
  const current=trials.slice(1).map(({one,...t})=>t)
  const {attempts,traces,frontier}=indexSeat([...old,...current])
  eq(attempts.slice(0,old.length),r.attempts)
  eq(traces.slice(0,r.traces.length),r.traces)
  const curves={}
  for(const {one,link} of trials)curves[link]=replay(r,one.data)
  const {map,i,seat}=r
  return {i,seat,map,prior:r.attempts.length,priorUnique:r.traces.length,attempts,traces,frontier,
    original:false,rescued:!!frontier.length,improved:false,curves}
}
export function project(){
  native()
  const proof=[]
  const sessions=source().map((r,j)=>session(r,j,proof))
  const frames=signals(sessions,t=>t),records=sessions.map(pack)
  const seats=records.map(({i,seat,prior,priorUnique,attempts,traces,frontier})=>{
    const extra=attempts.slice(prior),wins=extra.filter(t=>t.weight&&t.recomputed)
    const routes=wins.map(t=>{
      const {rounds,losses}=traces.find(y=>y.hash===t.hash)
      return {arm:t.arm,rounds,losses,best:frontier.includes(t.hash)}
    })
    return {i,seat,priorUnique,attempts:extra.length,unique:traces.length-priorUnique,
      timeouts:traces.slice(priorUnique).filter(t=>t.timeout).length,wins:wins.length,routes}
  })
  const total=k=>seats.reduce((n,t)=>n+t[k],0)
  const stats={attempts:total('attempts'),priorUnique:total('priorUnique'),unique:total('unique'),
    wins:total('wins'),timeouts:total('timeouts'),rescued:seats.filter(t=>t.wins).length}
  const plan={revision,split:'search',usage:'offline-only',prior,proof,records:digest(records),
    frames:digest(frames),report:digest({seats,stats})}
  const summary={key:digest(plan),seats,stats}
  return {plan,records,frames,summary}
}
export function build(check){
  if(check!==undefined)assert.match(check,/^[a-f0-9]{64}$/)
  const data=project(),{key}=data.summary
  if(check)eq(key,check)
  for(const [k,v] of Object.entries(data))save(join(reports,key),k,v,!!check)
  return data.summary
}
if(import.meta.main){
  const flags=process.argv.slice(2)
  if(flags.length===1&&flags[0]==='--snapshot')console.log(JSON.stringify(build()))
  else if(flags.length===2&&flags[0]==='--verify')console.log(JSON.stringify(build(flags[1])))
  else if(!flags.length)console.log(JSON.stringify(project().summary))
  else throw Error('Expected --snapshot or --verify <key>')
}

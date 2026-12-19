// Calendar-round curriculum. The network's complete prefix is sampled
// before a frozen driver ever sees a turn. No teacher example enters PPO.
import assert from 'node:assert/strict'
import {createInterface} from 'node:readline'
import {existsSync,readFileSync,writeFileSync,renameSync,mkdirSync} from 'node:fs'
import {gzipSync} from 'node:zlib'
import {join} from 'node:path'
import {get,digest,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {runtime} from './mistvale-evolution-inlet-ladder-arena-game.mjs'
import {open,play} from './mistvale-v138-ffa.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {mapAt,check} from './mistvale-rl-arena.mjs'
import {network,S,A} from './mistvale-rl-actor.mjs'
import {actionKey} from './mistvale-rl-menu.mjs'
import {policy,seats} from './mistvale-rl-muster-worker.mjs'
const eq=assert.deepEqual
const floats=x=>Buffer.from(Float32Array.from(x).buffer).toString('base64')
export function boundary(trace,round){
  const i=trace.findIndex(t=>t[1]>round)
  if(i<0)return trace.length
  if(!trace.slice(i).every(t=>t[1]>round))throw Error('Non-contiguous handoff')
  return i
}
function episode(rt,m,net,meta){
  const {M,mask}=rt,{seed,through}=meta
  const g=open(m.config),trace=[],labels=[],frames=[],forced=[]
  const observe=k=>(r,options,{state,features,bias},{chosen,value,logp},hidden)=>{
    assert.ok(r<=through&&options.length<=48&&Number.isFinite(value+logp))
    assert.ok(state.length===S&&state.every(Number.isFinite))
    const f=new Float32Array(A*options.length)
    for(const [i,row] of features.entries()){
      assert.ok(row.length===A&&row.every(Number.isFinite))
      f.set(row,i*A)
    }
    const i=trace.length
    labels.push([i,k,r,actionKey(options[chosen])])
    frames.push(JSON.stringify({k,r,i,options,chosen,value,logp,bias,s:floats(state),
      f:Buffer.from(f.buffer).toString('base64'),h0:hidden?floats(hidden):null}))
  }
  try{
    const view=g.view,combat=g.s.rng=g.s.rng>>>0
    eq(digest(M.mapOf(view()).tiles),m.terrain)
    g.view=()=>{const v=view();v.config.seed=0;return v}
    const players=m.seats.map(k=>{
      const student=policy(M,net,(seed+Math.imul(k+1,0x9e3779b9))>>>0,observe(k),r=>forced.push([k,r]))
      const teacher={...M.v1312Model,memory:{}}
      return mask.wrap(v=>v.round<=through?student(v):M.v1312Turn(v,teacher))
    })
    const result=play(g,players,undefined,(v,k,a)=>trace.push([k,v.round,a]))
    const prefix=boundary(trace,through)
    for(const [i,k,r,key] of labels){
      assert.ok(i<prefix)
      eq([trace[i][0],trace[i][1],actionKey(trace[i][2])],[k,r,key])
    }
    assert.ok(frames.length)
    return {data:{combat,trace,result,hash:traceHash(trace)},forced,frames,prefix}
  }finally{g.dispose()}
}
export function task(rt,{j,seed,model,through,revision,dir,paired}){
  const m=mapAt(j),weights=JSON.parse(readFileSync(model,'utf8'))
  assert.ok(Number.isSafeInteger(through)&&through>=1&&through<=100&&Number.isSafeInteger(seed))
  const meta={mode:'ppo',j,seed,through,revision,terrain:m.terrain,map:digest(m),weights:digest(weights),
    active:seats(m,'ppo',null),cap:48}
  const file=join(dir,'observations.gz')
  let item
  if(existsSync(join(dir,'episode.json')))item=get(dir,'episode')
  else{
    const {data,frames,forced,prefix}=episode(rt,m,network(weights),meta)
    mkdirSync(dir,{recursive:true})
    const payload=gzipSync(frames.join('\n')+'\n',{level:1})
    const tmp=file+'.'+process.pid+'.tmp'
    writeFileSync(tmp,payload,{flag:'wx'})
    if(existsSync(file))renameSync(file,file+'.orphan-'+Date.now())
    renameSync(tmp,file)
    const {winner,rounds,reason}=data.result
    item={meta,data,stats:{winner,rounds,reason,prefix,forced,n:frames.length,hash:data.hash},
      digest:digest(payload.toString('base64'))}
    item.receipt=digest(item)
  }
  const {receipt,...body}=item
  eq(digest(body),receipt)
  eq(item.meta,meta)
  eq(digest(readFileSync(file).toString('base64')),item.digest)
  const {stats,data}=item
  eq(data.result.remnantTurns,m.seats.map(()=>0))
  eq([stats.winner,stats.reason,stats.prefix],[data.result.winner,data.result.reason,boundary(data.trace,through)])
  check(rt,m,data)
  if(paired){
    const other=get(paired,'episode')
    for(const k of ['weights','map','active','seed','j','cap'])eq(meta[k],other.meta[k])
    eq(other.data.combat,data.combat)
    eq(other.data.trace.slice(0,boundary(other.data.trace,through)),data.trace.slice(0,stats.prefix))
  }
  save(dir,'episode',item)
  return stats
}
if(import.meta.main){
  console.log=console.error
  const rt=runtime(),send=x=>process.stdout.write(JSON.stringify(x)+'\n')
  try{
    send({ready:true})
    for await(const line of createInterface({input:process.stdin})){
      const req=JSON.parse(line)
      if(req.close)break
      send(task(rt,req))
    }
  }finally{rt.close()}
}

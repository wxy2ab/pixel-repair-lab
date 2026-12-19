// Active seats use one actor per game. A frozen v13.12 seat is never
// recorded as policy experience, including in the mixed-opponent league.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {createInterface} from 'node:readline'
import {readFileSync,writeFileSync,existsSync,mkdirSync,renameSync,appendFileSync} from 'node:fs'
import {gzipSync} from 'node:zlib'
import {get,save,digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {runtime} from './mistvale-evolution-inlet-ladder-arena-game.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {open,play} from './mistvale-v138-ffa.mjs'
import {mapAt,check} from './mistvale-rl-arena.mjs'
import {observe} from './mistvale-rl-observe.mjs'
import {infer,network,A,S} from './mistvale-rl-actor.mjs'
import {menu,random,newTurn,record,actionKey,encode} from './mistvale-rl-menu.mjs'
import {musterSample,musterBias} from './mistvale-rl-muster.mjs'

const eq=assert.deepEqual
const floats=x=>Buffer.from(Float32Array.from(x).buffer).toString('base64')
const sum=file=>digest(readFileSync(file).toString('base64'))
export function policy(M,net,seed,onDecision,onLimit){
  const history={},draw=random(seed),sample=random(seed^0xbde1a5)
  let h
  return initial=>{
    const turn=newTurn(initial)
    return {next(v=initial){
      const all=menu(M,v,turn)
      if(all.length===1){
        if(turn.n>=turn.limit)onLimit(v.round)
        return all[0]
      }
      const options=musterSample(all,sample,48)
      const input=encode(M,v,observe(M,v),turn,options,history)
      input.bias=musterBias(M,v,turn,options)
      if(input.bias.length!==options.length||!input.bias.every(Number.isFinite))throw Error('Invalid prior')
      const out=infer(net,input,h,draw)
      const a=options[out.chosen]
      onDecision?.(v.round,options,input,out,h)
      h=out.h
      record(turn,a)
      return a
    }}
  }
}
export function seats(m,mode,rival){
  if(mode==='ppo'){
    assert.ok(m.i>=468108&&m.i<468216&&m.config.victory==='leaders')
    assert.ok(rival===null||m.seats.includes(rival))
    return m.seats.filter(k=>k!==rival)
  }
  assert.ok(mode==='probe'&&m.i>=468084&&m.i<468090&&m.seats.includes(rival))
  return [rival]
}
export function task(rt,{mode,j,rival,dir,model,seed,revision}){
  const {M,mask}=rt,m=mapAt(j),active=seats(m,mode,rival),training=mode==='ppo'
  const weights=JSON.parse(readFileSync(model,'utf8')),net=network(weights)
  const meta={mode,j,cap:48,active,seed,revision,weights:digest(weights),terrain:m.terrain,map:digest(m)}
  const file=join(dir,'observations.gz'),tmp=file+'.'+process.pid+'.tmp'
  function verify(item){
    eq(item.meta,meta)
    eq(item.receipt,digest([item.meta,item.data,item.stats,item.digest]))
    eq(item.digest,training?sum(file):null)
    const {stats,data}=item
    eq([stats.winner,stats.rounds,stats.reason,stats.hash],[data.result.winner,data.result.rounds,data.result.reason,data.hash])
    if(training)eq(data.result.remnantTurns,m.seats.map(()=>0))
    check(rt,m,data)
    return stats
  }
  if(existsSync(join(dir,'episode.json')))return verify(get(dir,'episode'))
  mkdirSync(dir,{recursive:true})
  if(training){
    if(existsSync(file))renameSync(file,file+'.orphan-'+Date.now())
    writeFileSync(tmp,Buffer.alloc(0),{flag:'wx'})
  }
  const chunks=[],trace=[],forced=[],choices=[]
  function flush(){
    if(chunks.length)appendFileSync(tmp,gzipSync(chunks.join(''),{level:1}))
    chunks.length=0
  }
  const emit=k=>(r,options,{state,features,bias},{chosen,logp,value},h)=>{
    const i=trace.length,f=new Float32Array(A*options.length)
    for(const [idx,row] of features.entries()){
      if(row.length!==A||!row.every(Number.isFinite))throw Error('Invalid command')
      f.set(row,A*idx)
    }
    assert.ok(options.length<=48&&state.length===S&&state.every(Number.isFinite)&&Number.isFinite(logp+value))
    chunks.push(JSON.stringify({i,k,r,h0:h?floats(h):null,logp,value,chosen,options,bias,
      s:floats(state),f:Buffer.from(f.buffer).toString('base64')})+'\n')
    choices.push([i,k,r,actionKey(options[chosen])])
    if(chunks.length===48)flush()
  }
  const g=open(m.config)
  try{
    const combat=g.s.rng=g.s.rng>>>0,view=g.view
    eq(digest(M.mapOf(view()).tiles),m.terrain)
    g.view=()=>{const v=view();v.config.seed=0;return v}
    const players=m.seats.map(k=>{
      if(active.includes(k))return mask.wrap(policy(M,net,(seed+Math.imul(k+1,0x9e3779b9))>>>0,
        training?emit(k):null,r=>forced.push([k,r])))
      const base={...M.v1312Model,memory:{}}
      return mask.wrap(v=>M.v1312Turn(v,base))
    })
    const result=play(g,players,undefined,(v,k,a)=>trace.push([k,v.round,a]))
    flush()
    for(const [i,k,r,key] of choices)eq([trace[i][0],trace[i][1],actionKey(trace[i][2])],[k,r,key])
    const data={combat,trace,result,hash:traceHash(trace)}
    const stats={j,active,n:choices.length,winner:result.winner,rounds:result.rounds,reason:result.reason,
      losses:result.losses,hash:data.hash,forced}
    const item={meta,data,stats,digest:training?sum(tmp):null}
    item.receipt=digest([meta,data,stats,item.digest])
    if(training)renameSync(tmp,file)
    verify(item)
    save(dir,'episode',item)
    return stats
  }finally{g.dispose()}
}
if(import.meta.main){
  const rt=runtime()
  const send=x=>process.stdout.write(JSON.stringify(x)+'\n')
  try{
    console.log=console.error
    send({ready:true})
    for await(const line of createInterface({input:process.stdin})){
      const req=JSON.parse(line)
      if(req.close)break
      assert.ok(Number.isSafeInteger(req.seed))
      send(task(rt,req))
    }
  }finally{rt.close()}
}

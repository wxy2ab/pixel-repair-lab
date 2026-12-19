// Paired SEARCH-only self-play, all seats learn from the same terminal.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,appendFileSync,renameSync,existsSync,mkdirSync} from 'node:fs'
import {join} from 'node:path'
import {gzipSync} from 'node:zlib'
import {get,digest,home,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {native} from './mistvale-evolution-toll-eval-control.mjs'
import {open,play} from './mistvale-v138-ffa.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {mapAt,check,task} from './mistvale-rl-arena.mjs'
import {network,A,S} from './mistvale-rl-actor.mjs'
import {actionKey} from './mistvale-rl-menu.mjs'
import {tempoPlayer} from './mistvale-rl-tempo.mjs'

const floats=x=>Buffer.from(Float32Array.from(x).buffer).toString('base64')
const checksum=file=>digest(readFileSync(file).toString('base64'))

export function rollTempo(rt,req){
  const {M,mask}=rt,{j,dir,model,seed,cap,revision}=req
  const m=mapAt(j),weights=JSON.parse(readFileSync(model,'utf8')),net=network(weights)
  const file=join(dir,'observations.gz'),tmp=file+'.'+process.pid+'.tmp'
  const meta={mode:'ppo',j,start:1,seed,cap,seat:null,greedy:false,terrain:m.terrain,
    weights:digest(weights),revision,actor:'tempo'}
  if(existsSync(join(dir,'episode.json'))){
    const t=get(dir,'episode')
    assert.deepEqual(t.meta,meta)
    assert.equal(t.digest,checksum(file))
    check(rt,m,t.data)
    return t.stats
  }
  mkdirSync(dir,{recursive:true})
  assert.ok(!existsSync(file))
  writeFileSync(tmp,Buffer.alloc(0),{flag:'wx'})
  const start=performance.now(),trace=[],forced=[],kinds={},chunks=[],choices=[]
  const flush=()=>{
    if(chunks.length)appendFileSync(tmp,gzipSync(chunks.join(''),{level:1}))
    chunks.length=0
  }
  let max=0
  const g=open(m.config)
  try{
    const combat=g.s.rng=g.s.rng>>>0,view=g.view
    assert.equal(digest(M.mapOf(view()).tiles),m.terrain)
    g.view=()=>{const v=view();v.config.seed=0;return v}
    const players=m.seats.map(k=>mask.wrap(tempoPlayer(M,net,{
      seed:(seed+Math.imul(k+1,0x9e3779b9))>>>0,cap,onLimit:r=>forced.push([k,r]),
      onDecision:({input,options,previous,raw,round,seat,chosen,logp,value})=>{
        const {state,features,bias}=input,i=trace.length,a=options[chosen]
        assert.equal(k,seat)
        assert.ok(state.length===S&&state.every(Number.isFinite)&&features.length===options.length)
        assert.ok(bias.length===features.length&&bias.every(Number.isFinite)&&Number.isFinite(logp+value))
        const f=new Float32Array(A*options.length)
        for(const [idx,row] of features.entries()){
          assert.ok(row.length===A&&row.every(Number.isFinite))
          f.set(row,idx*A)
        }
        chunks.push(JSON.stringify({i,k,r:round,raw,logp,value,h0:previous?floats(previous):null,
          s:floats(state),f:Buffer.from(f.buffer).toString('base64'),bias,chosen,options})+'\n')
        choices.push([i,k,round,actionKey(a)])
        kinds[a.kind]=(kinds[a.kind]??0)+1
        max=Math.max(max,raw)
        if(chunks.length===48)flush()
      }
    })))
    const result=play(g,players,undefined,(v,k,a)=>trace.push([k,v.round,a]))
    flush()
    for(const [i,k,r,key] of choices){
      const [who,round,action]=trace[i]
      assert.deepEqual([who,round,actionKey(action)],[k,r,key])
    }
    const data={combat,trace,result,hash:traceHash(trace)}
    check(rt,m,data)
    const stats={j,n:choices.length,players:m.players,max,kinds,winner:result.winner,rounds:result.rounds,
      actions:trace.length,reason:result.reason,hash:data.hash,forced,prefix:0,initialRound:1,
      ms:Math.round(performance.now()-start)}
    const targets=m.seats.map(k=>+(result.winner===k))
    const item={meta,data,stats,targets,digest:checksum(tmp)}
    renameSync(tmp,file)
    save(dir,'episode',item)
    return stats
  }finally{g.dispose()}
}

if(import.meta.main){
  const rl=join(home,'../rl')
  const parent='698e91bf4048047b719dacb29e1bdb725fc5daccddc614a3b0d51e27cade9ccc'
  const init=join(rl,parent),model=join(init,'initial.json')
  const sources=Object.fromEntries(['tempo','tempo-run','actor','menu','arena','field','town','observe']
    .map(name=>[name,digest(readFileSync(new URL('./mistvale-rl-'+name+'.mjs',import.meta.url),'utf8'))]))
  const plan={parent,initial:digest(get(init,'initial')),maps:[60,61,62],start:1,seed:20771,cap:48,sources}
  assert.equal(plan.initial,'9c999cf91d7788680098f57b110aa21bc7e49da968efe39b4e2a5f4b4ac46239')
  const revision=digest(plan),dir=join(rl,'tempo-'+revision),summary=[]
  save(dir,'plan',plan)
  console.log(dir)
  const M=native(),undo=installKnownForts(M),mask=protectedView(M),rt={M,mask}
  try{
    for(const j of plan.maps){
      for(const mode of ['baseline','tempo']){
        const req={j,mode:'ppo',seed:plan.seed+j,cap:plan.cap,model,revision,
          seat:null,greedy:false,start:1,dir:join(dir,mode,String(j))}
        const stats=mode==='tempo'?rollTempo(rt,req):task(rt,req)
        if(mode==='baseline')assert.equal(stats.hash,get(join(init,'scratch',String(j)),'episode').stats.hash)
        const {data}=get(req.dir,'episode')
        const row={j,mode,n:stats.n,winner:stats.winner,reason:stats.reason,rounds:stats.rounds,
          attacks:stats.kinds.attack??0,moves:stats.kinds.move??0,firstAttack:data.trace.find(t=>t[2].kind==='attack')?.[1]??null,
          eliminations:data.result.outAt,city:data.result.city,limits:stats.forced.length,hash:stats.hash}
        console.log(JSON.stringify(row))
        summary.push(row)
      }
    }
    save(dir,'summary',summary)
  }finally{mask.close();undo()}
}

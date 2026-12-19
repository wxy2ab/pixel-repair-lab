// The worker accepts only registered SEARCH indices. The engine and every
// strategy are created here. Controllers receive the active public view only.
import assert from 'node:assert/strict'
import {createInterface} from 'node:readline'
import {join,resolve} from 'node:path'
import {gzipSync} from 'node:zlib'
import {readFileSync,appendFileSync,renameSync,existsSync,mkdirSync,writeFileSync} from 'node:fs'
import {runtime} from './mistvale-evolution-inlet-ladder-arena-game.mjs'
import {source,control} from './mistvale-evolution-inlet-lance-control.mjs'
import {get,digest,home} from './mistvale-evolution-inlet-purse-data.mjs'
import {replay} from './mistvale-evolution-inlet-selfplay-replay.mjs'
import {open,play} from './mistvale-v138-ffa.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {network,player,S,A} from './mistvale-rl-actor.mjs'
import {menu,newTurn,record,random,sample,encode,actionKey} from './mistvale-rl-menu.mjs'
import {observe} from './mistvale-rl-observe.mjs'
const eq=assert.deepEqual
export function mapAt(j){
  assert.ok(Number.isSafeInteger(j)&&j>=0)
  const page=Math.floor(j/36)
  const {key,manifest}=get(join(home,'../inlet-selfplay-bank'),'page-'+page)
  eq([digest(manifest),manifest.index,manifest.split,manifest.owner],
    [key,page,'search','57bcfeae30c6adf8f46e22c0f9239d31379a43bc3fc3a197e19451e8810ab7b3'])
  const m=manifest.maps[j%36]
  eq([m.i,m.players,m.config.sides,m.index],[468000+j,2+j%3,2+j%3,13000+page])
  return m
}
const floats=x=>Buffer.from(Float32Array.from(x).buffer).toString('base64')
function writeRows(path){
  let chunks=[],n=0
  const flush=()=>{
    if(chunks.length)appendFileSync(path,gzipSync(chunks.join(''),{level:1}))
    chunks=[]
  }
  return {write(data){
    chunks.push(JSON.stringify(data)+'\n')
    if(++n%48===0)flush()
  },flush}
}
function encodeRow(input,options,chosen){
  const {state,bias,features}=input
  if(state.length!==S||!state.every(Number.isFinite)||options.length!==features.length||
    !options[chosen]||!features.every(a=>a.length===A&&a.every(Number.isFinite)))throw Error('Invalid frame')
  const x=new Float32Array(features.length*A)
  for(let i=0;i<features.length;i++)x.set(features[i],i*A)
  return {s:floats(state),f:Buffer.from(x.buffer).toString('base64'),bias,chosen,options}
}
export function show(rt,m,j,rand,cap,emit){
  const src=source(j)
  eq(src.m,m)
  const {data}=control(src),{M,mask}=rt
  const states=m.seats.map(()=>({history:{}}))
  let covered=0,total=0
  const missed={}
  replay(M,mask,m,data,()=>true,(v,a,i,k,r)=>{
    const s=states[k]
    if(s.round!==r){s.round=r;s.turn=newTurn(v)}
    total++
    const candidates=menu(M,v,s.turn)
    const target=candidates.find(b=>actionKey(a)===actionKey(b))
    if(target){
      covered++
      if(candidates.length>1){
        const options=sample(candidates,rand,cap,target)
        const input=encode(M,v,observe(M,v),s.turn,options,s.history)
        emit({i,k,r,raw:candidates.length,...encodeRow(input,options,options.indexOf(target))})
      }
    }
    if(!target)missed[a.kind]=(missed[a.kind]??0)+1
    record(s.turn,a)
  })
  return {data:{trace:data.trace,result:data.result,hash:data.hash,combat:data.combat},total,covered,missed}
}
// Curriculum uses the last complete round boundary before the first
// elimination, up to a fixed round. No historical choices after that
// boundary are supplied to any player. Initial-board runs set start=1.
function position(g,m,j,start,trace){
  if(start===1)return
  const src=source(j),saved=g.snapshot()
  eq(src.m,m)
  let best=saved,off=0
  for(const [k,r,a] of control(src).data.trace){
    if(g.s.phase!=='playing'||g.s.units.filter(u=>u.type==='leader'&&u.hp>0).length<m.players)break
    eq([g.side,g.s.round],[k,r])
    if(k===0&&r>1&&trace.at(-1)?.[1]!==r){
      best=g.snapshot();off=trace.length
      if(r>=start)break
    }
    trace.push([k,r,a]);assert.ok(g.act(a))
  }
  g.restore(best)
  trace.length=off
}
export function runGame(rt,m,net,request,emit){
  const {M,mask}=rt,{seed,cap,seat,greedy}=request
  if(seat!==null)assert.ok(m.seats.includes(seat))
  const g=open(m.config),trace=[],forced=[]
  try{
    const combat=g.s.rng=g.s.rng>>>0,view=g.view
    eq(digest(M.mapOf(view()).tiles),m.terrain)
    g.view=()=>{const v=view();v.config.seed=0;return v}
    position(g,m,request.j,request.start??1,trace)
    const prefix=trace.length,initialRound=g.s.round
    const players=m.seats.map(k=>{
      if(seat!==null&&seat!==k){
        const opp={...M.v1312Model,memory:{}}
        return mask.wrap(v=>M.v1312Turn(v,opp))
      }
      return mask.wrap(player(M,net,{seed:(seed+Math.imul(k+1,0x9e3779b9))>>>0,cap,greedy,
        onDecision:({input,options,previous,raw,round,seat:who,chosen,logp,value})=>{
          eq(k,who)
          emit({i:trace.length,k,r:round,raw,logp,value,h0:previous?floats(previous):null,
            ...encodeRow(input,options,chosen)})
        },onLimit:r=>forced.push([k,r])}))
    })
    const result=play(g,players,undefined,(v,k,a)=>trace.push([k,v.round,a]))
    return {data:{combat,trace,result,hash:traceHash(trace)},forced,prefix,initialRound}
  }finally{g.dispose()}
}
export function check(rt,m,data){
  const {trace,result,hash}=data
  eq(hash,traceHash(trace))
  const g=open(m.config)
  try{
    eq(g.s.rng=g.s.rng>>>0,data.combat)
    eq(digest(rt.M.mapOf(g.view()).tiles),m.terrain)
    let tick=-1,orphan=false
    for(const [k,r,a] of trace){
      eq([g.s.phase,g.s.round,g.side],['playing',r,k])
      if(r*m.players+k!==tick){orphan=false;tick=r*m.players+k}
      if(!orphan&&!g.s.units.some(u=>!u.side&&u.type==='leader')){
        orphan=true;g.remnantTurns[k]++
      }
      assert.ok(g.act(a))
    }
    eq(g.result(),result)
    assert.notEqual(result.reason,'playing')
  }finally{g.dispose()}
}
export function task(rt,req){
  const {mode,j,dir,model,seed,cap,seat,greedy}=req
  assert.ok(['bc','ppo','duel'].includes(mode)&&Number.isInteger(cap)&&cap>=16&&cap<=256)
  if(mode!=='duel')eq([seat,greedy],[null,false])
  else assert.ok(Number.isInteger(seat))
  const m=mapAt(j),weights=mode==='bc'?null:JSON.parse(readFileSync(model,'utf8'))
  assert.ok(Number.isInteger(req.start??1)&&(req.start??1)>=1&&(req.start===1||req.start===undefined||mode==='ppo'))
  const meta={mode,j,start:req.start??1,seed,cap,seat,greedy,terrain:m.terrain,weights:digest(weights),revision:req.revision}
  const path=resolve(dir),archive=join(path,'episode.json'),file=join(path,'observations.gz')
  mkdirSync(path,{recursive:true})
  const start=performance.now()
  if(existsSync(archive)){
    const t=get(path,'episode')
    eq(t.meta,meta);eq(t.digest,digest(readFileSync(file).toString('base64')))
    check(rt,m,t.data)
    return t.stats
  }
  const tmp=file+'.'+process.pid+'.tmp'
  if(existsSync(file))renameSync(file,file+'.orphan-'+Date.now())
  writeFileSync(tmp,Buffer.alloc(0),{flag:'wx'})
  const stream=writeRows(tmp),kinds={},choices=[]
  let n=0,max=0
  const emit=e=>{
    const a=e.options[e.chosen]
    choices.push([e.i,e.k,e.r,a])
    kinds[a.kind]=(kinds[a.kind]??0)+1
    n++;max=Math.max(max,e.raw);stream.write(e)
  }
  const {data,...extra}=mode==='bc'?show(rt,m,j,random(seed),cap,emit):
    runGame(rt,m,network(weights),req,emit)
  stream.flush()
  assert.ok(n>0)
  for(const [i,k,r,a] of choices){
    eq(data.trace[i].slice(0,2),[k,r]);eq(actionKey(a),actionKey(data.trace[i][2]))
  }
  check(rt,m,data)
  const stats={j,n,players:m.players,max,kinds,winner:data.result.winner,rounds:data.result.rounds,
    actions:data.trace.length,reason:data.result.reason,hash:data.hash,...extra,ms:Math.round(performance.now()-start)}
  const item={meta,data,stats,digest:digest(readFileSync(tmp).toString('base64'))}
  renameSync(tmp,file)
  writeFileSync(archive+'.'+process.pid+'.tmp',JSON.stringify(item))
  renameSync(archive+'.'+process.pid+'.tmp',archive)
  return stats
}
if(import.meta.main){
  const rt=runtime()
  try{
    console.log(JSON.stringify({ready:true,S,A}))
    for await(const line of createInterface({input:process.stdin,crlfDelay:Infinity})){
      const request=JSON.parse(line)
      if(request.close)break
      console.log(JSON.stringify(task(rt,request)))
    }
  }finally{rt.close()}
}

// Backward search over an actual command stream. Keep a prefix, replace
// one decision, then release control to the same frozen actor. A rejected
// branch can neither alter the incumbent nor leak its future to the player.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {workerData} from 'node:worker_threads'
import {M} from './mistvale-v138-runtime.mjs'
import {runtime} from './learn-mistvale-v138.mjs'
import {open,play} from './mistvale-v138-ffa.mjs'
import {prior} from './arena-mistvale-v138.mjs'
import {read,save,json,sample,rng} from './mistvale-v138-maps.mjs'
import {batch,sha,src} from './mistvale-parallel.mjs'
const file=new URL(import.meta.url),worker=workerData?.startsWith('repair138/')
export const initial=pass=>json(pass===1?'fit/3':'repair/model-'+(pass-1)).weights
export const task=(pass,i)=>sample('repair-'+pass,i)
const round=x=>Math.round(x*1e6)/1e6
// All wins outrank all timeouts. An early defeat cannot resolve a timeout
// in the optimizer. Prefer faster, lower-loss wins among successful branches.
export function utility(t,seat,limit){
  const share=t.hp[seat]/Math.max(1,t.hp.reduce((x,y)=>x+y,0))
  if(t.winner===seat)return round(1+.14*(1-t.rounds/limit)+.06/(1+t.losses[seat]/5)+.02*!!t.lordHP[seat])
  if(t.reason==='timeout'&&t.outAt[seat]===null)
    return round(.09+.07*share+.03*t.outAt.filter(r=>r!==null).length+.01*!!t.lordHP[seat])
  return round(.025*(t.outAt[seat]??t.rounds)/limit+.025*share)
}
const firstDifference=(a,b,offset)=>{
  for(let i=offset;i<Math.max(a.length,b.length);i++)if(a[i]!==b[i])
    return {index:i,before:JSON.parse(a[i]??'null'),after:JSON.parse(b[i]??'null')}
  return null
}
function proposals(f,name,random){
  const list=M.v138Options(f).filter(k=>k!==name)
  const rank={intercept:f.risk>.5?7:2,finish:f.targets||f.eliminate&&f.foes?5:0,
    march:f.distance>8||!f.targets?6:1,guard:f.pressure?4:2,levy:f.slot>0?4:1,
    reserve:1,battery:f.range<3?3:0}
  // Jitter is deterministic, used only for training exploration.
  return list.map(k=>({k,v:rank[k]+random.u()*4})).sort((a,b)=>b.v-a.v).map(a=>a.k)
}
export function optimize(job,weights,budget=6){
  const {seat,enemy,config}=job,game=open(config)
  let terrainHash,openingHash,limit
  function run(id,parent,at,arm){
    const start=parent?.points[at]
    if(start)game.restore(start.snapshot)
    const memory=start?structuredClone(start.memory):{}
    const hash=start?start.hash.copy():createHash('sha256')
    const commands=start?parent.commands.slice(0,start.offset):[]
    const points=start?parent.points.slice(0,at):[]
    const seq=start?parent.seq.slice(0,at):[]
    let previous
    const model={memory,weights,choose:x=>{
      points.push({snapshot:game.snapshot(),memory:previous,hash:hash.copy(),offset:commands.length})
      if(start&&seq.length===at){
        assert.deepEqual(x,parent.seq[at][1])
        return arm
      }
      return M.v138Pick(x,weights)
    },decision:({choice,x})=>seq.push([choice,x])}
    const players=config.races.map((_,k)=>v=>{
      if(!openingHash){
        const map=M.mapOf(v)
        limit=map.limit
        openingHash=sha(JSON.stringify([map,v.units,v.gold,v.eco]))
        terrainHash=sha(JSON.stringify(map.tiles))
      }
      if(k!==seat)return prior(v,enemy)
      previous=structuredClone(memory)
      return M.v138Turn(v,model)
    })
    const result=play(game,players,null,(v,k,a)=>{
      const line=JSON.stringify([k,v.round,a])
      hash.update(line+'\n')
      if(k===seat)commands.push(line)
    })
    return {id,hash:hash.digest('hex'),result,seq,score:utility(result,seat,limit),points,commands}
  }
  function dump({points,commands,...r}){return r}
  try{
    const root=run(0),trials=[],tried=new Set(),random=rng(['repair',config.seed])
    let best=root
    while(trials.length<budget){
      const queue=[]
      // Start near the end. Give each earlier time one attempt before
      // spending more work on the same prefix. An improvement restarts
      // from the end of the new trajectory.
      for(let at=best.seq.length-1;at>=0;at--){
        const [name,f]=best.seq[at],p=best.points[at]
        const key=p.hash.copy().digest('hex')+'/'
        tried.add(key+name)
        const options=proposals(f,name,random).filter(k=>!tried.has(key+k))
        if(options.length)queue.push({at,options,key})
      }
      if(!queue.length)break
      let accepted=false
      for(let attempt=0;attempt<2&&!accepted;attempt++)for(const {at,options,key} of queue){
        if(trials.length>=budget)break
        const arm=options[attempt]
        if(!arm)continue
        tried.add(key+arm)
        const child=run(trials.length+1,best,at,arm)
        const first=firstDifference(best.commands,child.commands,best.points[at].offset)
        accepted=child.score>best.score
        const {id,hash,score,result,seq}=child
        trials.push({id,parent:best.id,at,round:seq[at][1].round,depth:best.seq.length-1-at,arm,
          first,accepted,hash,result,score,seq:seq.slice(at)})
        if(accepted){best=child;break}
      }
    }
    // Keep both complete blue command lists as well as first divergences.
    const orders=g=>g.commands.map(s=>JSON.parse(s).slice(1))
    return {...job,limit,terrainHash,openingHash,root:dump(root),trials,best:best.id,
      orders:orders(root),revised:best===root?null:orders(best)}
  }finally{game.dispose()}
}
export function verify(t,w){
  const seqs=[t.root.seq]
  let best=t.root
  const check=(r,seq,forced)=>{
    assert.equal(r.score,utility(r.result,t.seat,t.limit))
    for(const [j,[name,x]] of seq.entries()){
      assert.equal(name,j===0&&forced?forced:M.v138Pick(x,w))
      assert.ok(M.v138Options(x).includes(name))
    }
  }
  check(t.root,t.root.seq)
  for(const [i,r] of t.trials.entries()){
    assert.equal(r.id,i+1)
    assert.equal(r.parent,best.id)
    const line=seqs[best.id],old=line[r.at]
    assert.deepEqual(r.seq[0],[r.arm,old[1]])
    assert.equal(r.round,old[1].round)
    assert.equal(r.depth,line.length-r.at-1)
    assert.notEqual(r.arm,old[0])
    assert.equal(r.accepted,r.score>best.score)
    if(!r.first)assert.equal(r.hash,best.hash)
    if(r.hash===best.hash)assert.deepEqual(r.result,best.result)
    check(r,r.seq,r.arm)
    seqs.push([...line.slice(0,r.at),...r.seq])
    if(r.accepted)best=r
  }
  assert.equal(best.id,t.best)
  assert.equal(!!t.revised,t.best>0)
  assert.ok(best.score>=t.root.score)
  assert.equal(t.orders.length,t.root.result.commands[t.seat])
  if(t.revised)assert.equal(t.revised.length,best.result.commands[t.seat])
  return seqs
}
if(worker||import.meta.main){
  const [e,n,steps,count]=worker?workerData.split('/').slice(1):process.argv.slice(2)
  const pass=Number(e),weights=initial(pass),key='repair/'+pass
  const jobs=Array.from({length:+n},(_,i)=>task(pass,i))
  const digest=sha(runtime()+src(file)+JSON.stringify(weights))
  const data=process.argv.includes('--summary')?read(key):
    await batch(file,['repair138',e,n,steps,count,digest].join('/'),jobs,t=>optimize(t,weights,+steps),count)
  if(data){
    assert.equal(data.length,+n)
    let trials=0,improved=0
    for(const [j,t] of data.entries()){
      const {seat,i,config,enemy}=t
      assert.deepEqual({seat,i,config,enemy},jobs[j])
      assert.ok(t.trials.length<=+steps)
      verify(t,weights)
      trials+=t.trials.length
      improved+=+(t.best!==0)
    }
    console.log(save(key,data,{pass,maps:+n,steps:+steps,digest,trials,improved}))
  }
}

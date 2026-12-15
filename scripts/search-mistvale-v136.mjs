// Receding local search on an existing game. Keep all real commands before
// a checkpoint, replace a short interval of our decisions and let every
// opponent react again. Only terminal observations supply the training labels.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {workerData} from 'node:worker_threads'
import {M} from './mistvale-v136-trials.mjs'
import {createFFA,remnant} from './mistvale-v136-forks.mjs'
import {path,read,json,lines,schedule,opp,reference,won,timeout,write,digest} from './arena-mistvale-v136.mjs'
import {batch,src,sha,output} from './mistvale-parallel.mjs'
const file=new URL(import.meta.url)
const arms=['column','fund','drill','ward','burst','flank','storm','raid']
const total=(a,f)=>a.reduce((n,t)=>n+Number(f(t)),0)
const short=r=>({winner:r.winner,reason:r.reason,rounds:r.rounds,hp:r.hp,lordHP:r.lordHP,outAt:r.outAt})
const count=(a,k)=>a.filter(t=>t[k]).length
const round=x=>Math.round(x*1e6)/1e6
export function utility(r,seat){
  const share=r.hp[seat]/Math.max(1,total(r.hp,x=>x))
  if(r.winner===seat)return round(1+.1*Math.max(0,1-r.rounds/75)+.08*Math.min(1,r.hp[seat]/750))
  if(r.reason!=='timeout'||r.outAt[seat]!==null)return 0
  const alive=r.outAt.filter(t=>t===null).length
  return round(.08+.17*share+.035*(r.outAt.length-alive)+.02*Number(r.city[seat].complete))
}
export function armAt(plan,r){
  return plan.findLast(t=>r>=t.start&&r<t.start+t.length)?.arm??'base'
}
function firstDifference(parent,child){
  for(let i=0;i<Math.max(parent.length,child.length);i++){
    if(parent[i]!==child[i])return {at:i,before:JSON.parse(parent[i]??'null'),after:JSON.parse(child[i]??'null')}
  }
  return null
}
// Both the full random stream and hidden inventories are restored by the
// simulator, never passed to an acting player. No transplanted future rolls.
export function trajectory(game,seat,rival,plan,from=null,save=true){
  if(from)game.restore(from.point)
  const h=from?from.h.copy():createHash('sha256')
  const frames=[],commands=from?from.prefix.slice():[]
  const {s}=game
  while(s.phase==='playing'){
    const k=game.side,initial=game.view()
    let orphan=!initial.units.some(u=>!u.side&&u.type==='leader')
    let driver
    if(orphan){driver=remnant();game.remnantTurns[k]++}
    else if(k!==seat)driver=rival==='v124'?M.v12dTurn(initial):M.v131Turn(initial)
    else{
      if(save&&initial.round>=5){
        frames.push({x:M.v136Frame(initial),point:game.snapshot(),h:h.copy(),offset:commands.length})
      }
      const option=armAt(plan,initial.round)
      driver=M.v136Option(initial,M.v135Turn(initial),option)
    }
    assert.ok(driver?.next)
    for(let i=0;;i++){
      assert.ok(i<512,'Unbounded turn')
      const v=i?game.view():initial,a=driver.next(v)
      const text=JSON.stringify([k,v.round,a])
      h.update(text+'\n')
      if(k===seat)commands.push(text)
      game.act(a)
      if(s.phase!=='playing'||k!==game.side||a.kind==='end')break
      if(!orphan&&!s.units.some(u=>!u.side&&u.type==='leader')){
        orphan=true;game.remnantTurns[k]++
        driver=remnant()
      }
    }
  }
  const result=game.result()
  return {frames,commands,result,score:utility(result,seat),hash:h.digest('hex')}
}
function propose(pathway,previous,pass,index){
  const frames=pathway.frames
  if(!frames.length)return []
  const last=frames.at(-1).x.round
  const candidates=[]
  const seen=new Set(previous.map(x=>[x.parent,x.start,x.arm,x.length].join('/')))
  const timeOut=pathway.result.reason==='timeout'
  const budget=pass===1?[18,7,14,26]:[5,12,24,17]
  const horizon=budget[(pass-1)%budget.length]
  const rank=x=>Math.min(4,x.shots)*1.75+Math.min(6,x.approach)+
    2*Number(x.castle>0)+Math.min(3,x.threats)*.8+Math.min(12,x.troops)*.24
  const center=frames.filter(f=>f.x.round<last).sort((a,b)=>{
    const score=x=>rank(x)-Math.abs(x.round-last+horizon)*.76
    return score(b.x)-score(a.x)
  })[0]??frames.at(-1)
  const anchor=frames.find(f=>f.x.round>=Math.max(10,last-horizon))??center
  const bag=frames.filter(f=>f.x.round>=8&&f.x.round<=last-2)
  const pivot=pass===1?center:bag.length?bag[(index*31+pass*11)%bag.length]:anchor
  const chosen=new Set()
  const add=(point,arm,duration)=>{
    if(!point||chosen.has(arm))return
    const start=point.x.round,length=Math.min(duration,point.x.left+1)
    const key=[pathway.hash,start,arm,length].join('/')
    if(seen.has(key)||length<1)return
    seen.add(key)
    chosen.add(arm)
    candidates.push({point,edit:{start,length,arm}})
  }
  // First test alternative tactics from the identical public frame; then
  // vary earlier logistics and the timing of the second wave.
  const span=pass%2?Math.min(16,center.x.left+1):3
  const first=pass===1?['column','fund','drill','ward','burst','flank']:['storm','raid','column','flank','drill','fund']
  const list=first.slice()
  if(pass>2)list.unshift(...arms.slice(pass%arms.length),...arms)
  for(const [i,arm] of list.entries()){
    const f=i<4?center:arm==='fund'?anchor:pivot
    add(f,arm,i<4?span:timeOut?7:4)
  }
  return candidates
}
export function optimize(t,prior,pass,tries,index,rival){
  const {i,seat,config}=t
  const g=createFFA(config)
  try{
    const plan=prior?.plan??[],attempts=prior?.attempts.slice()??[]
    const parent=trajectory(g,seat,rival,plan)
    assert.equal(parent.hash,prior?.hash??t.actionsSHA256,'Checkpoint did not reproduce incumbent')
    if(prior)assert.deepEqual(short(parent.result),prior.best)
    else assert.deepEqual(parent.result,t.result)
    const baseline=utility(t.result,seat)
    let top=parent,bestPlan=plan
    const trials=propose(parent,attempts,pass,index)
    for(const {point,edit} of trials.slice(0,tries)){
      const next=[...plan,edit]
      const branch=trajectory(g,seat,rival,next,{...point,prefix:parent.commands.slice(0,point.offset)},false)
      const delta=firstDifference(parent.commands,branch.commands)
      if(delta)assert.ok(delta.at>=point.offset)
      else assert.equal(branch.hash,parent.hash)
      const accepted=branch.score>top.score
      attempts.push({pass,parent:parent.hash,parentScore:parent.score,...edit,x:point.x,
        score:branch.score,accepted,delta,hash:branch.hash,result:short(branch.result)})
      if(accepted){top=branch;bestPlan=next}
    }
    return {i,config,seat,initial:short(t.result),baseline,initialHash:t.actionsSHA256,
      attempts,plan:bestPlan,hash:top.hash,score:top.score,best:short(top.result)}
  }finally{g.dispose()}
}
const isWorker=workerData?.startsWith('learn136/')
async function main(){
  const [set,passNum,n,limit]=isWorker?workerData.split('/').slice(1):process.argv.slice(2)
  const pass=Number(passNum),tries=Number(limit??6)
  assert.ok(['camp','league','advanced','dev'].includes(set),'Evaluation is read-only')
  assert.ok(Number.isInteger(pass)&&pass>0&&Number.isInteger(tries)&&tries>=1&&tries<=8)
  const key='search/'+set+'-'+pass,last='search/'+set+'-'+(pass-1)
  const base=read(reference(set)),jobs=schedule(set),previous=pass>1?read(last):[]
  const hash=sha(src(file)+digest('column')+src(new URL('./mistvale-v136-forks.mjs',file)))
  assert.equal(base.length,jobs.length)
  if(pass>1){
    assert.equal(json(last).digest,hash)
    assert.equal(json(last).sha,sha(lines(previous)))
  }
  const play=j=>optimize(base[j],previous[j],pass,tries,j,opp(set))
  const records=process.argv.includes('--summary')?read(key):
    await batch(file,['learn136',set,pass,n,tries,hash].join('/'),base.map((_,i)=>i),play,n)
  if(!records)return
  assert.equal(records.length,base.length)
  for(const [j,t] of records.entries()){
    const {i,seat,config}=t
    assert.deepEqual({i,seat,config},jobs[j])
    assert.equal(t.initialHash,base[j].actionsSHA256)
    assert.equal(t.baseline,utility(base[j].result,seat))
    assert.deepEqual(t.initial,short(base[j].result))
    const history=previous[j]?.attempts??[],recent=t.attempts.slice(history.length)
    assert.deepEqual(t.attempts.slice(0,history.length),history)
    assert.ok(recent.length<=tries)
    let score=previous[j]?.score??t.baseline,winner=previous[j]?.best??t.initial
    let best=previous[j]?.hash??t.initialHash,plan=previous[j]?.plan??[]
    for(const a of recent){
      assert.equal(a.pass,pass)
      assert.equal(a.parent,previous[j]?.hash??t.initialHash)
      assert.equal(a.x.round,a.start)
      assert.ok(arms.includes(a.arm))
      assert.equal(a.accepted,a.score>score)
      if(a.accepted){
        score=a.score;best=a.hash;winner=a.result
        plan=[...(previous[j]?.plan??[]),{start:a.start,length:a.length,arm:a.arm}]
      }
    }
    assert.deepEqual(t.plan,plan)
    assert.deepEqual(t.best,winner)
    assert.equal(t.score,score)
    assert.equal(t.hash,best)
    if(won(base[j]))assert.equal(t.best.winner,seat)
  }
  const text=lines(records),trials=records.flatMap(t=>t.attempts)
  const result={digest:hash,set,pass,tries,sha:sha(text),base:sha(lines(base)),
    games:records.length,attempts:trials.length,diverged:count(trials,'delta'),
    improved:records.filter(t=>t.score>t.baseline).length,
    before:base.filter(won).length,wins:total(records,t=>t.best.winner===t.seat),timeoutsBefore:base.filter(timeout).length,
    timeouts:total(records,t=>t.best.reason==='timeout'),rescued:total(records,t=>t.initial.reason==='timeout'&&t.best.winner===t.seat)}
  output(path(key+'.jsonl'),text);write(key,result)
  console.log(JSON.stringify(result))
}
if(import.meta.main||isWorker)await main()

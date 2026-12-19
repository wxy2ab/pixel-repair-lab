// Continue the fixed difficult cohort without changing the six sealed
// window rounds. Reuse prior trajectories, not just their final labels.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {workerData,isMainThread} from 'node:worker_threads'
import {parseArgs} from 'node:util'
import {read,digest,save} from './mistvale-v13-auto-jobs.mjs'
import {root,version,packed,compress} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {batch} from './mistvale-parallel.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {installRankCache} from './mistvale-evolution-rank-cache.mjs'
import {hard} from './mistvale-evolution-fork-hard.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {bestIndex} from './mistvale-evolution-fork-order.mjs'
import {dir as prior} from './mistvale-evolution-horizon-rescue.mjs'
import {windows,sequence,playWindows,validateWindow} from './mistvale-evolution-horizon-windows.mjs'
import {urgency} from './mistvale-evolution-observe-window.mjs'
import {frozen} from './mistvale-evolution-race-fit.mjs'
import {frames} from './mistvale-evolution-race-data.mjs'
import {predict} from './mistvale-evolution-race-learn.mjs'

const cutoff='efe95cfc56ba8a14abf6af759ecfdf1528594f23d72b06822bf66563ab8dc076'
const rev=version([import.meta.url,...['race-fit','race-data','race-learn','horizon-windows',
  'observe-window','horizon-rescue'].map(k=>'mistvale-evolution-'+k+'.mjs')])
export const dir=join(root,'training/mistvale/evolution/race-recovery',rev)
const tag='race-recovery/'+rev
const file=(folder,key)=>join(folder,'games',key+'.json.gz')
export function seed(){
  const end=read(join(prior,'history',cutoff+'.json'))
  assert.equal(digest(end),cutoff)
  const start=read(join(prior,'plan.json')),cohort=hard()
  assert.equal(cohort.key,start.source)
  const rows=start.ids.map(([id,origin])=>{
    const row=cohort.rows.find(t=>t.id===id)
    assert.equal(row.origin,origin)
    return {...row,history:[{steps:[],result:terminal(row.base,row.proof.row.seat)}]}
  })
  let prev=digest(start)
  for(let step=1;step<=6;step++)for(let group=0;group<12;group++){
    const b=read(join(prior,'step-'+step+'-'+group+'.json'))
    assert.equal(b.prev,prev)
    prev=digest(b)
    const confirmed=[]
    for(const [j,item] of b.results.entries()){
      if(!item)continue
      const t=rows[group*8+j]
      assert.equal(t.id,item.id)
      if(item.result.win)confirmed.push(item.link)
      const {steps,result,input,link,edits}=item
      t.history.push({steps,result,input,link,edits,prior:true})
    }
    assert.deepEqual(confirmed,b.confirmed)
  }
  assert.equal(prev,end.prev)
  assert.equal(rows.length,89)
  assert.deepEqual(rows.filter(t=>!t.history.some(h=>h.result.win)).map(t=>t.id),end.remaining)
  return rows
}

function parentGame(t,j){
  if(!j)return t.base
  const h=t.history[j]
  const {data,link}=packed(file(h.prior?prior:dir,h.input))
  assert.equal(link,h.link)
  assert.equal(link,digest([h.input,data]))
  assert.deepEqual(terminal(data,t.proof.row.seat),h.result)
  return {...data,win:h.result.win}
}
// Alternate restarting early, extending the most promising prior loss,
// and building on the latest attempt. Preserve the best winning line.
export function select(M,model,t,step){
  const {history,proof}=t,players=proof.row.config.races.length
  const seen=new Set(history.map(h=>sequence(h.steps)))
  const best=bestIndex(history),won=history[best].result.win
  const newest=history.map((_,j)=>j).reverse(),cache=new Map()
  function get(j){
    if(cache.has(j))return cache.get(j)
    const base=parentGame(t,j),control=frames(M,proof,base)
    const original=history[j].result,after=base.edits?.at(-1)?.round??0
    const mid=control.find(p=>p.round>=after+6)
    const peer=j&&mid&&getControl(mid.round)
    function getControl(round){
      const c=get(0).control
      return c.find(p=>p.round===round)??c.at(-1)
    }
    const delta=j&&mid?mid.x.score-peer.x.score:0
    const child={base,control,original,after,delta}
    cache.set(j,child)
    return child
  }
  let order=[0,...newest]
  if(!won&&step%3===2){
    const ranked=newest.filter(j=>j&&get(j).control.at(-1).round>get(j).after+1)
    ranked.sort((a,b)=>get(b).delta-get(a).delta)
    order=[...ranked,0,...newest]
  }else if(!won&&step%3===0)order=newest
  if(won)order=[best,...order]
  for(const parent of new Set(order)){
    const {base,control,original,after,delta}=get(parent)
    const {offers,losses}=windows(M,{base,proof},after)
    const pool=[]
    for(const offer of offers){
      const {arm,from,features,offset}=offer
      const steps=[...history[parent].steps,{arm,from}]
      if(seen.has(sequence(steps)))continue
      const options={[arm]:{round:from,features,offset}}
      const {p,cost}=predict(model,{players,control,original,options},arm)
      const lead=arm==='growth'?5:['hold','support'].includes(arm)?0:2
      const risk=urgency(losses,from,lead)
      const repeats=history.filter(h=>h.steps.some(s=>s.arm===arm)).length
      const closeness=history.reduce((s,h)=>s+Number(h.steps.some(e=>e.arm===arm&&Math.abs(e.from-from)<4)),0)
      const score=Math.log(p+.01)-.35*Math.log(cost/original.actions)+.7*risk
        -.45*Math.log(1+repeats)-.65*closeness
      pool.push({pick:{...offer,steps},arm,from,p,cost,risk,repeats,closeness,score})
    }
    if(!pool.length)continue
    pool.sort((a,b)=>b.score-a.score)
    return {base,decision:{parent,delta,pick:pool[0].pick,queue:pool.map(({pick,...item})=>item)}}
  }
}

function attempt(M,model,{t,key,step,locked}){
  const choice=select(M,model,t,step)
  if(!choice)return null
  const {base,decision}=choice,{pick}=decision,{steps}=pick
  const input=digest([key,t.id,t.origin,base.hash,steps])
  const path=file(dir,input)
  if(!existsSync(path)){
    assert.ok(!locked,'Missing sealed game')
    const data=playWindows(M,t.proof,steps)
    validateWindow(base,t.proof.row.seat,pick,data)
    compress(path,{data,link:digest([input,data])})
  }
  const {data,link}=packed(path)
  assert.equal(link,digest([input,data]))
  const result=validateWindow(base,t.proof.row.seat,pick,data)
  const entry={id:t.id,input,link,steps,result,edits:data.edits}
  return {entry,decision}
}
if(workerData?.startsWith?.(tag+'/')){
  const M=runtime(),{model}=frozen()
  installKnownForts(M)
  const confirm=workerData===tag+'/confirm'
  if(!confirm)installRankCache(M)
  await batch(new URL(import.meta.url),workerData,null,job=>{
    if(!confirm)return attempt(M,model,job)
    const {proof,entry}=job
    const data=playWindows(M,proof,entry.steps)
    assert.equal(data.result.winner,proof.row.seat)
    assert.equal(digest([entry.input,data]),entry.link)
    return entry.link
  })
}
export async function recover({threads=2,until=1,verify=false,replay=false}={}){
  assert.ok(Number.isSafeInteger(threads)&&threads>0&&threads<=16)
  assert.ok(Number.isSafeInteger(until)&&until>0)
  const release=verify?()=>{}:lock(dir)
  try{
    const rows=seed(),{receipt}=frozen()
    assert.ok(rows.every(t=>!receipt.terrains.includes(t.base.terrain)))
    const plan={cutoff,rev,model:receipt.hash,ids:rows.map(t=>[t.id,t.origin])}
    write(dir,'plan',plan,verify)
    let prev=digest(plan),attempts=0,improvements=0
    const run=(mode,jobs)=>batch(new URL(import.meta.url),tag+'/'+mode,jobs,null,threads)
    console.log(JSON.stringify({dir,until,maps:rows.length}))
    for(let step=1;step<=until;step++)for(let j=0;j<rows.length;j+=9){
      const group=j/9,label='step-'+step+'-'+group,cohort=rows.slice(j,j+9)
      const locked=verify||existsSync(join(dir,label+'.json')),key=digest([prev,step,group])
      const results=await run('try',cohort.map(t=>({t,key,step,locked})))
      const confirmations=[],newWins=[],improved=[]
      for(const [i,outcome] of results.entries()){
        if(!outcome)continue
        const {entry}=outcome,t=cohort[i]
        assert.equal(entry.id,t.id)
        assert.ok(!t.history.some(h=>sequence(h.steps)===sequence(entry.steps)))
        const old=t.history[bestIndex(t.history)]
        t.history.push(entry)
        attempts++
        if(!entry.result.win)continue
        confirmations.push({proof:t.proof,entry})
        if(t.history[bestIndex(t.history)]!==old)(old.result.win?improved:newWins).push(t.id)
      }
      const confirmed=confirmations.map(c=>c.entry.link)
      if(confirmed.length&&(!locked||replay))assert.deepEqual(await run('confirm',confirmations),confirmed)
      const block={prev,step,group,key,results,confirmed,newWins,improved}
      write(dir,label,block,verify)
      prev=digest(block)
      improvements+=improved.length
      const best=rows.map(t=>({id:t.id,...t.history[bestIndex(t.history)]}))
      const library=best.filter(t=>t.result.win),remaining=best.filter(t=>!t.result.win).map(t=>t.id)
      const stats={step,group,completed:(step-1)*rows.length+j+cohort.length,attempts,improvements,
        newWins,improved,won:1024-remaining.length}
      const status={cutoff,prev,stats,remaining,library}
      write(join(dir,'history'),digest(status),status,verify)
      const latest=join(dir,'latest.json')
      if(!verify&&(!existsSync(latest)||read(latest).stats.completed<stats.completed))save(latest,status)
      console.log(JSON.stringify(stats))
    }
  }finally{release()}
}
if(isMainThread&&import.meta.main){
  const {values:v}=parseArgs({options:{threads:{type:'string'},until:{type:'string'},
    verify:{type:'boolean'},replay:{type:'boolean'}}})
  for(const k of ['threads','until'])if(v[k])v[k]=Number(v[k])
  await recover(v)
}

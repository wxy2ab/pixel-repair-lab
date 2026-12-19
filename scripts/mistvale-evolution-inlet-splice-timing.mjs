// Fixed post-update regression at the first new four-way correction.
// Fit exactly the examples the rolling student had before map 51.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {constants,setPriority} from 'node:os'
import {sources,native,check} from './mistvale-evolution-toll-eval-control.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {game} from './mistvale-evolution-estuary-series.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {home,get,save,digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {root as forward} from './mistvale-evolution-inlet-splice-forward.mjs'
import {checkpoint} from './mistvale-evolution-inlet-splice-teach.mjs'
import {root as origin} from './mistvale-evolution-inlet-selfplay-loop.mjs'
import {initial,read} from './mistvale-evolution-inlet-ladder-source.mjs'
import {fit,sample} from './mistvale-evolution-inlet-splice-learn.mjs'
import {player} from './mistvale-evolution-inlet-splice-timing-policy.mjs'
import {train,study,select} from './mistvale-evolution-inlet-splice-timing-learn.mjs'
const revision=version([...sources('mistvale-evolution-inlet-splice-timing.mjs')].sort())
const eq=assert.deepEqual
export const root=join(home,'splice-timing',revision)
export async function trainModel(verify=false){
  const original=await checkpoint(2,true),labels=get(original.dir,'labels')
  eq(digest(labels),original.receipt.labels)
  const data=[],links=[]
  let prev=initial(),last
  for(let j=0;j<=50;j++){
    const dir=join(origin,'map-'+j),ticket=get(dir,'ticket'),seal=get(origin,'closed-'+j),rows=get(dir,'rows')
    eq([seal.j,seal.chain,seal.ticket,seal.rows],[j,prev,digest(ticket),digest(rows)])
    if(j===50)last=read(j,prev)
    prev=digest(seal)
    const extra=join(forward,'map-'+j)
    if(j>=48)links.push(digest(get(forward,'closed-'+j)))
    for(const r of rows){
      const {m}=ticket,c=m.config
      if(j<48){
        const x=labels[data.length]
        eq([x.i,x.seat],[m.i,r.seat])
        data.push({r,c,samples:x.samples})
      }else{
        const f=get(extra,'rows'),l=get(forward,'closed-'+j)
        eq([digest(f),l.source],[l.rows,prev])
        const samples=r.trials.map(t=>sample(c,r,t,t.y))
        for(const t of f[r.seat].extra){
          const q=verified(extra,l.ticket,m,r.seat,t.name)
          eq([q.link,terminal(q.one.data,r.seat),q.receipt.repairs],[t.link,t.y,0])
          samples.push(sample(c,r,t,t.y))
        }
        data.push({c,r,samples})
      }
    }
  }
  const before=get(join(forward,'map-51'),'ticket'),base=fit(data)
  eq([before.cursor,before.models.rolling,before.prev],[0,base,prev])
  const model=train(data,base),scores=study(data,base,model)
  const held=[]
  for(let group=0;group<6;group++){
    const test=x=>(x.r.i%6)===group
    const pool=data.filter(x=>!test(x)),training=fit(pool)
    held.push(study(data.filter(test),training,train(pool,training)))
  }
  const receipt={revision,split:'search',source:prev,original:original.key,links,
    rows:digest(data.map(x=>x.samples)),base:digest(base),model:digest(model),scores,held}
  const key=digest(receipt),dir=join(root,key)
  save(dir,'model',model,verify);save(dir,'base',base,verify);save(dir,'receipt',receipt,verify)
  return {model,key,dir,last,receipt}
}
export async function regression(verify=false){
  const {dir,model,key,last,receipt}=await trainModel(verify)
  console.log(dir,receipt.scores.old,receipt.scores.next)
  const seat=2,r=last.rows[seat],{m}=last
  const choice=select(model,m.config,r.events)
  const chosen=last.traces[seat].find(x=>x.t.offset===choice?.offset&&x.t.k===choice.k)
  assert.ok(chosen?.t.y.win)
  const M=native(),undo=installKnownForts(M),mask=protectedView(M)
  try{
    const one=game(M,mask,m,seat,player((_,ctx,base)=>base,model))
    const result=terminal(one.data,seat)
    eq(result,chosen.t.y)
    eq(digest(one),digest(chosen.q.one))
    eq(check(M,m,one,seat),chosen.q.receipt)
    const report={key,i:m.i,seat,choice,link:chosen.q.link,result}
    save(dir,'replay',report,verify)
    console.log(JSON.stringify(report))
  }finally{mask.close();undo()}
}
if(import.meta.main){
  setPriority(0,constants.priority.PRIORITY_LOW)
  const mode=process.argv[2]
  assert.ok(['--run','--verify'].includes(mode))
  await regression(mode==='--verify')
}

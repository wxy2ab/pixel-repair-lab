// Rank visible opportunities along each retained parent before re-search.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {version,packed} from './mistvale-evolution-jobs.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {setup,home,tasks} from './mistvale-evolution-compass-hard-games.mjs'
import {pick,sources,previous as floor} from './mistvale-evolution-circuit-relief-origin.mjs'
import {load} from './mistvale-evolution-bastion-garrison.mjs'
import {sighting} from './mistvale-evolution-rendezvous-sight.mjs'
import {intent} from './mistvale-evolution-compass-hard-policy.mjs'

export function option(M,frame,history){
  const own=frame.units.filter(t=>!t.side&&t.type!=='leader')
  if(own.length<4)return
  let best
  for(const t of intent(M,frame,history)){
    if(!t.seen)continue
    const e=own.map(u=>(M.distance(u,t.goal)-u.reach)/Math.max(1,u.mp)).sort((a,b)=>a-b)
    const ready=e.filter(x=>x<=1).length
    const close=e.filter(x=>x<=2).length
    const value=2.4*Math.min(6,ready)+1.3*Math.min(9,close)+.25*t.away-.4*t.guard+
      .25*t.marching-.065*t.goal.hp-1.8*e[2]-.75*t.close
    if(!best||value>best.value)best={round:frame.round,value,ready,close,third:e[2],
      defenders:t.guard,away:t.away,marching:t.marching,hp:t.goal.hp}
  }
  return best
}
function opportunities(M,job,origin){
  const {seat,config}=job.proof.row,g=open(config),seen=new Set(),history=[],list=[]
  let last=0
  try{
    for(const [n,[k,r,a]] of origin.data.trace.entries()){
      if(!seen.has(k)){const v=g.view();v.config.seed=0;M.wildUnits(v);seen.add(k)}
      if(k===seat&&last!==r){
        if(!g.s.units.some(u=>!u.side&&u.type==='leader'))break
        last=r
        const frame=sighting(M,g.view())
        const t=option(M,frame,history)
        if(t&&r>=5)list.push({...t,n})
        history.push(frame)
        if(history.length>2)history.shift()
      }
      g.act(a)
    }
  }finally{g.dispose()}
  const ranked=list.toSorted((a,b)=>b.value-a.value)
  const cuts=[]
  for(const t of ranked){
    if(t.third>3||cuts.some(x=>Math.abs(x.round-t.round)<3))continue
    cuts.push({round:t.round,n:t.n,hash:digest(origin.data.trace.slice(0,t.n))})
    if(cuts.length>=2)break
  }
  return {id:job.id,link:origin.link,list,cuts,best:ranked[0]??null}
}
export function windows(verify=false){
  const db=setup({locked:true}),rows=read(join(db.dir,'rows.json')),summary=read(join(db.dir,'summary.json'))
  assert.equal(digest(rows),summary.hash)
  const paths=tasks(db),assessment=paths.map(({file,task,key},i)=>{
    const {data,log,link}=packed(file)
    assert.equal(link,rows[i].link)
    assert.equal(link,digest([key,data,log]))
    const units=new Set(log.map(e=>e.action.id))
    return {id:task.id,arm:task.arm,units:units.size,
      directed:log.filter(e=>e.action.kind==='attack').length,
      subsequent:data.trace.filter(([k,r,a])=>k===db.jobs.find(j=>j.id===task.id).proof.row.seat&&
        r>=task.start&&a.kind==='attack'&&units.has(a.id)).length}
  })
  const plan={revision:version([import.meta.url,'mistvale-evolution-compass-hard-games.mjs']),key:db.key,source:summary.hash}
  const dir=join(home,'windows',digest(plan))
  const M=runtime(),undo=installKnownForts(M)
  try{
    const book=sources(load(floor)),targets=db.jobs.map((j,i)=>{
      const source=pick(j,book)
      assert.equal(source.link,db.targets[i].parent)
      const t=opportunities(M,j,source)
      console.log(j.id,t.cuts.map(x=>x.round),t.best?.value,t.best?.ready,t.best?.close,t.best?.hp)
      return t
    })
    const body={plan,targets,assessment}
    write(dir,'selection',{...body,key:digest(body)},verify)
    console.log(dir,assessment.reduce((x,t)=>x+t.directed,0))
  }finally{undo()}
}
if(import.meta.main)windows(process.argv.includes('--verify'))

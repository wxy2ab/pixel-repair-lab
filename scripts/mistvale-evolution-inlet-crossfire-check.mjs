// Read immutable SEARCH traces only. Forecast both positions from the
// masked common prefix, then label each independently by native replay.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {constants,setPriority} from 'node:os'
import {join} from 'node:path'
import {open} from './mistvale-v138-ffa.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {home,get,digest,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {runtime} from './mistvale-evolution-inlet-ladder-arena-game.mjs'
import {setup,store,control,inspect} from './mistvale-evolution-inlet-stance-play.mjs'
import {root as origin} from './mistvale-evolution-inlet-stance-loop.mjs'
import {root as space} from './mistvale-evolution-inlet-stance-space-train.mjs'
import {offers} from './mistvale-evolution-inlet-stance-policy.mjs'
import {canonical} from './mistvale-evolution-inlet-stance-canonical.mjs'
import {compare} from './mistvale-evolution-inlet-crossfire-policy.mjs'

const eq=assert.deepEqual
const fixed=x=>+x.toFixed(6)
const mean=a=>a.length?fixed(a.reduce((x,y)=>x+y,0)/a.length):null
const map=(dir,j)=>join(dir,'map-'+j)
const src=file=>digest(readFileSync(new URL(file,import.meta.url),'utf8'))
const rev=src('./mistvale-evolution-inlet-crossfire-policy.mjs')
export const root=join(home,'../inlet-crossfire')

// Label death from the physical unit, distinguishing removal by rout and
// early match ends from actual kills. Stop observing before the next turn.
function observe(g,e,seat,moved){
  const id=e.shot.id,unit=g.s.units.find(u=>u.id===id)
  const label={hp:unit.hp,post:null,final:null,dead:false,attackers:[],hits:0,damage:0}
  let done=false
  function finish(reason){
    done=true
    label.final=unit.hp
    label.dead=unit.hp<=0
    label.reason=label.dead?'death':reason
    label.complete=label.dead||reason==='returned'
  }
  return {label,feed(k,a,events,offset){
    if(done)return
    const shot=e.offset+Number(moved)
    if(offset===shot){
      eq([k,a],[seat,moved?e.shot:e.prior])
      label.post=unit.hp
    }
    if(offset<shot)return
    if(seat!==k){
      if(['attack','skill'].includes(a.kind)&&a.target===id&&!label.attackers.includes(a.id))
        label.attackers.push(a.id)
      for(const x of events)if(x.target===id&&x.damage>0){
        label.damage+=x.damage
        label.hits++
      }
    }
    if(unit.hp<=0||!g.s.units.includes(unit))finish('rout')
    else if(g.s.phase!=='playing')finish('terminal')
    else if(g.side===seat&&g.s.round>e.round)finish('returned')
  },check(){
    assert.ok(done&&label.post!==null)
    return label
  }}
}

// On the control, regenerate offers from the public command BEFORE
// reading the archived record of the alternate route. On the trial, only
// check the resulting trajectory. No policy or AI driver is run.
function replay(rt,m,data,frames,trial=null){
  const g=open(m.config),labels=new Map(),predictions=new Map()
  try{
    g.s.rng=g.s.rng>>>0
    eq([g.s.rng,digest(rt.M.mapOf(g.view()).tiles),data.repairs],[data.combat,m.terrain,[]])
    let orphan=false
    for(const [offset,[seat,round,a]] of data.trace.entries()){
      eq([g.side,g.s.round],[seat,round])
      const prev=data.trace[offset-1]
      if(!prev||prev[0]!==seat||prev[1]!==round)orphan=false
      if(!orphan&&!g.s.units.some(u=>!u.side&&u.type==='leader')){
        orphan=true
        g.remnantTurns[seat]++
      }
      const frame=frames[seat]
      if(frame?.e.offset===offset&&(trial===null||trial===seat)){
        if(trial===null){
          const v=g.view()
          v.config.seed=0
          rt.mask.wrap(view=>({next(){
            const e=offers(rt.M,view,a)
            eq(canonical({...e,offset}),frame.e)
            const before=digest(view)
            const prediction=compare(rt.M,view,e)
            eq(digest(view),before)
            predictions.set(seat,prediction)
          }}))(v).next(v)
        }
        labels.set(seat,observe(g,frame.e,seat,trial!==null))
      }
      const events=g.act(a)
      assert.ok(events)
      for(const l of labels.values())l.feed(seat,a,events,offset)
    }
    eq(g.result(),data.result)
    for(const l of labels.values())l.check()
    return {predictions,labels}
  }finally{g.dispose()}
}

const scores=['static','opening','one','two','three']
function measure(rows,key){
  const points=rows.map(t=>[t[key],+t.actual.dead])
  const threshold=[.1,.25,.5,.75,.9].map(cut=>{
    let tp=0,fp=0,tn=0,fn=0
    for(const [p,y] of points){
      if(p>=cut)y?tp++:fp++
      else y?fn++:tn++
    }
    return {cut,tp,fp,tn,fn}
  })
  const matches=points.filter(t=>t[1]),misses=points.filter(t=>!t[1])
  const auc=mean(matches.flatMap(([p])=>misses.map(([q])=>p===q?.5:+(p>q))))
  return {mean:mean(points.map(([p])=>p)),brier:mean(points.map(([p,y])=>(p-y)**2)),auc,threshold}
}
function metrics(rows){
  const complete=rows.filter(t=>t.actual.complete)
  const zero=complete.filter(t=>!t.static)
  return {n:rows.length,complete:complete.length,deaths:complete.filter(t=>t.actual.dead).length,
    zero:{n:zero.length,dead:zero.filter(t=>t.actual.dead).length,
      reached:zero.filter(t=>t.three>0).length,reachedDead:zero.filter(t=>t.three>0&&t.actual.dead).length,
      targeted:zero.filter(t=>t.actual.attackers.length).length,multiple:zero.filter(t=>t.actual.attackers.length>1).length},
    scores:Object.fromEntries(scores.map(name=>[name,measure(complete,name)]))}
}
function matched(rows){
  const pairs=[...Map.groupBy(rows,t=>t.i+'/'+t.seat).values()]
  for(const p of pairs)eq(p.map(t=>t.arm),['before','after'])
  const changes=pairs.filter(([a,b])=>a.actual.complete&&b.actual.complete&&a.actual.dead!==b.actual.dead)
  return {n:pairs.length,changes:changes.length,saved:changes.filter(([a])=>a.actual.dead).length,
    ranking:Object.fromEntries(scores.map(k=>{
      const signs=changes.map(([a,b])=>Math.sign(a[k]-b[k])*(a.actual.dead?1:-1))
      return [k,{correct:signs.filter(x=>x>0).length,wrong:signs.filter(x=>x<0).length,
        ties:signs.filter(x=>x===0).length}]
    }))}
}

export function check(n=14,verify=false){
  assert.ok(Number.isSafeInteger(n)&&n>=1&&n<=14)
  const p=setup(),input=get(origin,'plan'),old=get(space,'plan')
  eq([p.split,input.split,old.split,input.input,old.source],['search','search','search',digest(p),digest(input)])
  const plan={n,split:'search',policy:rev,check:src('./mistvale-evolution-inlet-crossfire-check.mjs'),
    source:digest(old),protocol:'First stance, control and single edit. Death before return. Censor rout or early end alive.'}
  const dir=join(root,digest(plan)),rt=runtime(),rows=[],links=[]
  let prev=p.source,base=digest(input),chain=digest(old),seats=0
  try{
    for(let j=0;j<n;j++){
      const {m,ref,source}=control(j,prev),head=get(origin,'closed-'+j),seal=get(space,'closed-'+j)
      const ticket=get(map(store,j),'ticket'),samples=get(map(origin,j),'rows')
      const frames=get(map(space,j),'frames'),descriptor=get(map(space,j),'ticket')
      eq([head.chain,head.source,head.rows,seal.source,seal.chain,seal.ticket,seal.frames],
        [base,source,digest(samples),digest(head),chain,digest(descriptor),digest(frames)])
      eq([ticket.j,ticket.source,ticket.m,ticket.control,descriptor.j,descriptor.m,m.i],
        [j,source,m,ref.link,j,m,468000+j])
      assert.ok(m.config.seed>0&&m.config.seed<0x80000000)
      const {labels,predictions}=replay(rt,m,ref.one.data,frames)
      seats+=m.seats.length
      for(const seat of m.seats){
        const frame=frames[seat]
        if(!frame)continue
        const {e,z}=frame,sample=samples[seat],t=sample.trials[1]
        eq([sample.control,sample.seat,t.kind,t.position,t.index,t.limit,t.arm],
          [ref.link,seat,'pair',0,0,1,t.alias?'p0-c0-x4':'p0-c0-x1'])
        const item=verified(map(store,j),digest(ticket),m,seat,t.arm)
        eq([item.link,inspect(ref.one.data,item.one,seat,e,t)],[t.link,t.edits])
        eq(t.edits.length,1)
        const alternate=replay(rt,m,item.one.data,frames,seat)
        for(const arm of ['before','after']){
          const moved=arm==='after',estimate=predictions.get(seat)[arm]
          const actual=(moved?alternate.labels:labels).get(seat).label
          eq(actual.hp,z.hp)
          rows.push({i:m.i,seat,round:e.round,offset:e.offset,id:e.shot.id,arm,link:moved?t.link:ref.link,
            static:z[arm].lethal,opening:estimate.loss,one:estimate.path[1].lethal,two:estimate.path[2].lethal,
            three:estimate.lethal,estimate,actual})
        }
      }
      links.push({i:m.i,seal:digest(seal),control:ref.link,pairs:predictions.size})
      prev=source;base=digest(head);chain=digest(seal)
      console.log('SEARCH',m.i,predictions.size)
    }
  }finally{rt.close()}
  const summary={seats,links:digest(links),rows:digest(rows),matched:matched(rows),all:metrics(rows),
    before:metrics(rows.filter(t=>t.arm==='before')),after:metrics(rows.filter(t=>t.arm==='after'))}
  for(const [key,value] of Object.entries({plan,links,rows,summary}))save(dir,key,canonical(value),verify)
  console.log(dir,JSON.stringify({matched:summary.matched,all:summary.all,zero:summary.after.zero}))
  return {summary,dir}
}
if(import.meta.main){
  setPriority(0,constants.priority.PRIORITY_LOW)
  assert.ok(['--verify','--run'].includes(process.argv[2]))
  check(Number(process.argv[3]??14),process.argv[2]==='--verify')
}

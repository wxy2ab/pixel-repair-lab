// Offline SEARCH only. A successful intervention becomes the parent of a
// new exact-prefix experiment. The action sequence is never a live model.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync,statfsSync} from 'node:fs'
import {setPriority,constants} from 'node:os'
import {setTimeout as wait} from 'node:timers/promises'
import {version} from './mistvale-evolution-jobs.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {home,digest,save,get} from './mistvale-evolution-inlet-purse-data.mjs'
import {runOne} from './mistvale-evolution-tideline-base.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {improves} from './mistvale-evolution-inlet-shoal-policy.mjs'
import {read,initial,has} from './mistvale-evolution-inlet-ladder-source.mjs'
import {decide,action} from './mistvale-evolution-inlet-watchtower-policy.mjs'
import {alternatives,features} from './mistvale-evolution-inlet-watchtower-choice.mjs'
import {verifyPrefix} from './mistvale-evolution-inlet-watchtower-trial.mjs'
import {replay} from './mistvale-evolution-inlet-selfplay-replay.mjs'
import {value} from './mistvale-evolution-inlet-selfplay-policy.mjs'
import {ridge} from './mistvale-evolution-inlet-pivot-train.mjs'
const revision=version([...sources('mistvale-evolution-inlet-ladder-climb.mjs')])
export const root=join(home,'ladder-climb',revision)
const eq=assert.deepEqual
const best=(a,b)=>a.y.rounds-b.y.rounds||a.y.losses-b.y.losses
export function accept(b,options){
  assert.ok(b.win)
  return options.filter(t=>improves(b,t.y)).sort(best)[0]??null
}
export function drive(plan){
  assert.ok(plan.length&&plan.every((p,i)=>!i||p.shot>plan[i-1].shot&&p.offset>plan[i-1].offset))
  return (M,ctx,base)=>{
    let shot=-1,cursor=0
    return live=>{
      let turn=base(live)
      return {next(v=live){
        turn??=base(v)
        const a=turn.next(v)
        if(a?.kind!=='attack')return a
        const p=plan[cursor]
        if(++shot!==p?.shot)return a
        eq([v.round,a],[p.round,p.prior])
        const event=decide(M,v,a)
        assert.ok(event&&alternatives(event).includes(p.k))
        const changed=action(event,p.k)
        eq(changed,p.action)
        ctx.notify({stage:'watchtower',why:p.k,round:v.round,action:changed,event})
        cursor++
        turn=null
        return changed
      }}
    }
  }
}
function move(shot,offset,e,k){
  return {shot,offset,round:e.round,prior:e.prior,k,action:action(e,k)}
}
export function weights(rows){
  return rows.length?ridge(rows,20,r=>[r.score])[0]:null
}
function pool(M,mask,m,seat,data,plan,parent,model){
  const last=plan.at(-1),dataPool=[]
  let shot=-1
  replay(M,mask,m,data,(s,r,a)=>s===seat&&a.kind==='attack',(v,a,offset)=>{
    shot++
    if(shot<=last.shot){
      if(shot===last.shot)eq([offset,a],[last.offset,last.action])
      return
    }
    const e=decide(M,v,a)
    for(const k of alternatives(e)){
      const x=features(m.config,e,k)
      const vector=x.concat(e.round/parent.rounds,(e.round-last.round)/parent.rounds,
        +(e.round===last.round),+(last.action.id===a.id),+(last.k===k),
        +(last.action.target===a.target),plan.length/4,Math.min(2,parent.losses/40))
      const score=value(model.base,x)+value(model.local,vector)
      dataPool.push({edit:move(shot,offset,e,k),v:vector,score})
    }
  })
  assert.ok(shot>=last.shot)
  return dataPool
}
export function propose(options,wide){
  if(!options.length)return []
  const ranked=options.slice().sort((a,b)=>b.score-a.score)
  const rows=[ranked[0]]
  if(options[0]!==ranked[0])rows.push(options[0])
  else if(ranked[1])rows.push(ranked[1])
  if(wide){
    const alt=ranked.find(t=>rows.every(q=>Math.abs(q.edit.round-t.edit.round)>=3))
    if(alt)rows.push(alt)
  }
  return rows
}
function search(M,mask,dir,key,input,model,seat,labels,mode,stop){
  const {m,rows,traces}=input,r=rows[seat]
  const wins=traces[seat].filter(z=>improves(r.b,z.t.y)).sort((a,b)=>best(a.t,b.t))
  const row={i:m.i,seat,b:r.b,start:null,steps:[]}
  if(!wins.length)return row
  const {q,t}=wins[0],initialData=q.one.data
  const shot=initialData.trace.slice(0,t.offset).filter(([s,,a])=>s===seat&&a.kind==='attack').length
  const plan=[move(shot,t.offset,r.events[t.ordinal],t.k)]
  eq(plan[0].action,t.a)
  let data=initialData,y=t.y,link=q.link
  row.start={edit:plan[0],y,link,route:t.route}
  for(let level=1;level<=3;level++){
    const choices=pool(M,mask,m,seat,data,plan,y,model)
    const step={link,y,choices:choices.length,trials:[],accepted:null}
    row.steps.push(step)
    const runs=[]
    const todo=propose(choices,model.wide)
    for(const [j,c] of todo.entries()){
      if(stop())return null
      const {edit,v,score}=c,arm='climb-'+level+'-'+j
      const sequence=plan.concat(edit),driver=drive(sequence)
      const play=(verify,again)=>runOne(M,mask,m,seat,arm,dir,key,driver,verify,again)
      const run=play(mode==='verify'||mode==='replay',mode==='replay'),d=run.one.data
      verifyPrefix(data,d,seat,edit,edit.action)
      eq(run.one.orders[seat].map(x=>[x.stage,x.why,x.offset,x.action]),
        sequence.map(x=>['command/watchtower',x.k,x.offset,x.action]))
      eq([d.terrain,run.receipt.repairs],[m.terrain,0])
      const z=terminal(d,seat),better=improves(y,z)
      if(better&&mode!=='verify'&&mode!=='replay')eq(play(true,true).link,run.link)
      const trial={edit,arm,link:run.link,y:z,better,score,fixed:c===choices[0],ranked:!j}
      step.trials.push(trial)
      runs.push({trial,d})
      labels.push({i:m.i,seat,level,arm,v,w:3/m.players/todo.length,
        score:better?1:!z.win?-1:improves(z,y)?-.25:0})
    }
    const win=accept(y,step.trials)
    if(!win)break
    step.accepted=win.arm
    plan.push(win.edit);link=win.link;y=win.y
    data=runs.find(x=>x.trial===win).d
  }
  row.end={y,link,plan}
  return row
}
export function total(rows){
  const a={seats:rows.length,parents:0,available:0,trials:0,orders:0,lost:0,improved:0,edits:0,
    ranked:0,fixed:0,tests:0,rounds:0,losses:0}
  for(const r of rows)if(r.start){
    a.parents++
    a.available+=+(r.steps[0].choices>0)
    for(const s of r.steps){
      a.edits+=+!!s.accepted
      a.trials+=s.trials.length
      a.tests+=+(s.trials.length>0)
      for(const t of s.trials){
        a.orders+=t.y.actions
        a.lost+=+!t.y.win
        for(const k of ['ranked','fixed'])a[k]+=+(t[k]&&t.better&&t.y.actions<=2*s.y.actions)
      }
    }
    a.improved+=+!!r.steps[0].accepted
    a.rounds+=r.start.y.rounds-r.end.y.rounds
    a.losses+=r.start.y.losses-r.end.y.losses
  }
  return a
}

export async function run(mode,n){
  assert.ok(['run','follow','verify','replay'].includes(mode)&&Number.isSafeInteger(n)&&n>0&&n<=36000)
  const verify=mode==='verify'||mode==='replay',unlock=verify?()=>{}:lock(root)
  let undo,mask
  try{
    const plan={revision,source:initial(),split:'search',limit:36000,
      rule:'Best improved teacher win per seat. At most three further accepted edits. Retrospective search labels only.'}
    save(root,'plan',plan,verify)
    const M=native(),labels=[],seen=new Set()
    undo=installKnownForts(M);mask=protectedView(M)
    const stop=()=>!verify&&existsSync(join(root,'STOP'))
    let chain=digest(plan),prev=plan.source,dry=0,stats=total([])
    for(let j=0;j<n;j++){
      if(stop())return
      while(!has(j)){
        assert.equal(mode,'follow')
        if(stop())return
        await wait(30000)
      }
      const input=read(j,prev),{m,source}=input
      assert.ok(!seen.has(m.terrain));seen.add(m.terrain)
      const dir=join(root,'map-'+j),closed=existsSync(join(root,'closed-'+j+'.json'))
      if(verify)assert.ok(closed)
      const model={base:input.ticket.model.refine,local:weights(labels),wide:dry>=3}
      const ticket={j,m,source,model,chain,history:digest(labels)},key=digest(ticket)
      save(dir,'ticket',ticket,verify||closed)
      let rows=[],now=[]
      if(closed&&!verify){
        rows=get(dir,'rows');now=get(dir,'labels')
      }else{
        const {bavail,bsize}=statfsSync(root)
        if(!verify)assert.ok(bavail*bsize>=5*1024**3,'Insufficient disk')
        for(const seat of m.seats){
          if(stop())return
          const r=search(M,mask,dir,key,input,model,seat,now,mode,stop)
          if(!r)return
          save(dir,'seat-'+seat,r,verify)
          rows.push(r)
        }
        save(dir,'rows',rows,verify);save(dir,'labels',now,verify)
      }
      eq(rows.map(r=>[r.i,r.seat]),m.seats.map(s=>[m.i,s]))
      const delta=total(rows)
      for(const k in stats)stats[k]+=delta[k]
      dry=delta.improved?0:dry+1
      labels.push(...now)
      if(labels.length>4096)labels.splice(0,labels.length-4096)
      const local=weights(labels)
      save(dir,'model',local,verify||closed)
      const seal={j,source,chain,ticket:key,rows:digest(rows),labels:digest(now),model:digest(local),delta,stats,dry}
      save(root,'closed-'+j,seal,verify||closed)
      console.log('closed',j,JSON.stringify(stats))
      chain=digest(seal);prev=source
    }
    if(n===plan.limit)save(root,'summary',{chain,stats},verify)
  }finally{mask?.close();undo?.();unlock()}
}
if(import.meta.main){
  setPriority(0,constants.priority.PRIORITY_LOW)
  const mode=process.argv[2]?.slice(2)
  await run(mode,Number(process.argv[3]??(mode==='follow'?36000:1)))
}

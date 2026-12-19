// SEARCH only. These parents were selected using known outcomes. Never
// interpret rescue/retention as an estimate of independent match strength.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {setPriority,constants} from 'node:os'
import {version,environment} from './mistvale-evolution-jobs.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {home,get,save,digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {opponent,validate,runOne} from './mistvale-evolution-tideline-base.mjs'
import {rollout} from './mistvale-evolution-inlet-advance-pilot.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {root as prior,start,choose,drive} from './mistvale-evolution-inlet-hex-rescue-reserve.mjs'
import {report} from './mistvale-evolution-inlet-hex-rescue.mjs'
import {root as strike} from './mistvale-evolution-inlet-tide-strike.mjs'
import {early} from './mistvale-evolution-inlet-tide-strike-early-policy.mjs'

const eq=assert.deepEqual
const revision=version([...sources('mistvale-evolution-inlet-tide-strike-early.mjs')])
export const root=join(home,'..','inlet-tide-strike-early',revision)
const reserveSeal='a3f18ba5412f0850a2dd6c8abd01d61ccdca27ef542a5cddaa22583aec180ed0'
const strikeSeal='237d9f944bee8dc6b3a7225c57929efb58ca5037ae69233382b844817ebdbd26'
const modes=['approach','pressure']
const window=(q,v)=>v.round>=q.start&&v.round<=q.at+3
const directory=({i,seat,pass})=>join(prior,'pass-'+pass,i+'-'+seat)
export function inputs(){
  const {db,plan:p,jobs}=start(),known=get(strike,'summary'),old=get(strike,'plan')
  eq([p,get(prior,'plan'),digest(known),known.key,old.split,known.additionalSeats],
    [get(prior,'plan'),p,strikeSeal,digest(old),'search',1])
  eq([p.split,p.opponent,p.engine],['search',opponent,environment()])
  let chain=digest(p)
  const candidates=[]
  for(let pass=1;pass<=6;pass++){
    for(const job of jobs){
      const {i,seat,history}=job
      if(history.some(t=>t.y.win))continue
      const r=db.seat(i,seat),q=choose(r.traces[0],history)
      const d=directory({i,seat,pass}),ticket=get(d,'plan'),page=get(d,'done')
      eq(ticket,{chain,i,seat,pass,prior:digest(history),base:job.base,q})
      eq([page.key,page.row.q,page.row.arm],[digest(ticket),q,q.name])
      history.push(page.row)
      chain=digest(page)
      candidates.push({i,seat,pass,key:page.key,...page.row})
    }
    const end=get(prior,'round-'+pass)
    eq(end,report(p,jobs,chain))
    chain=digest(end)
  }
  eq(chain,reserveSeal)
  const queue=jobs.filter(j=>j.i!==old.map.i||j.seat!==old.seat).map(({i,seat,history})=>{
    const keep=history.some(t=>t.y.win)
    const choices=candidates.filter(t=>t.i===i&&t.seat===seat&&t.y.win===keep)
      .sort((a,b)=>b.hits-a.hits||a.foe-b.foe||a.y.losses-b.y.losses||a.pass-b.pass)
    return {i,seat,map:db.seat(i,seat).map,keep,choices}
  }).sort((a,b)=>a.keep-b.keep)
  eq([queue.length,queue.filter(t=>t.keep).length],[8,3])
  validate(queue.map(t=>t.map),'search')
  const plan={split:'search',usage:'offline-only',opponent,engine:environment(),revision,
    reserveSeal,strikeSeal,modes,queue:queue.map(({i,seat,map,keep,choices})=>({i,seat,map,keep,
      links:choices.map(t=>t.link)}))}
  return {queue,plan}
}
function source(job,t){
  const item=verified(directory(t),t.key,job.map,t.seat,t.arm)
  eq([item.link,terminal(item.one.data,t.seat),item.receipt.repairs,item.receipt.n],
    [t.link,t.y,0,t.y.actions])
  return item
}

// Screen archived prefixes before allocating a full rollout. A new branch
// can only start while the rally controller is still issuing commands.
function probe(M,mask,job,t){
  const {one}=source(job,t),{map,seat}=job,g=open(map.config)
  const released=new Set(one.observations.filter(e=>e.value.stage==='release').map(e=>e.offset))
  const inspect=mask.wrap(v=>({next(){
    for(const arm of modes){
      const e=early(M,v,arm)
      if(e)return {arm,e}
    }
  }}))
  try{
    eq([g.s.rng>>>0,digest(M.mapOf(g.view()).tiles)],[one.data.combat,map.terrain])
    let outside=false
    for(const [offset,[k,round,a]] of one.data.trace.entries()){
      eq([g.side,g.s.round],[k,round])
      if(k===seat&&!outside&&window(t.q,g.s)){
        const v=g.view()
        v.config.seed=0
        const b=inspect(v).next(v)
        if(b)return {...b,offset}
      }
      if(released.has(offset))outside=true
      if(a.kind==='end')outside=false
      assert.ok(g.act(a))
    }
    eq(g.result(),one.data.result)
  }finally{g.dispose()}
}
function select(M,mask,job){
  const probes=[]
  for(const t of job.choices){
    const first=probe(M,mask,job,t)
    probes.push({pass:t.pass,link:t.link,first:first??null})
    if(first)return {t,arm:first.arm,first,probes}
  }
  return {t:job.choices[0],arm:modes[0],first:null,probes}
}
function driver(q,arm){
  return (M,ctx,base,record)=>{
    let fallback=false
    const policy=drive(q)(M,ctx,v=>{fallback=true;return base(v)},record)
    return view=>{
      fallback=false
      const player=policy(view)
      return {next(v=view){
        const e=!fallback&&window(q,v)&&early(M,v,arm)
        if(!e)return player.next(v)
        ctx.notify({stage:'early',step:'surge',round:v.round,...e})
        return e.action
      }}
    }
  }
}
function trial(M,mask,job,dir,chain,verify){
  const {map,i,seat,keep}=job,{t,arm,first,probes}=select(M,mask,job)
  const ref=source(job,t),q=t.q
  const ticket={chain,i,seat,keep,q,arm,pass:t.pass,source:t.link,probes}
  const key=digest(ticket),closed=existsSync(join(dir,'done.json'))
  save(dir,'plan',ticket,verify||closed)
  eq(runOne(M,mask,map,seat,t.arm,directory(t),t.key,drive(q),true,verify).link,t.link)
  const raw=rollout(M,mask,map,seat,arm,dir,key,driver(q,arm),ref,null,verify,closed)
  const {one,receipt,link}=verified(dir,key,map,seat,arm)
  eq([one.data.combat,receipt.hash,receipt.n,receipt.repairs,link],
    [ref.one.data.combat,raw.y.hash,raw.y.actions,0,raw.link])
  const orders=one.orders[seat],edits=orders.filter(e=>e.stage==='command/early')
  eq(edits[0]?.offset,first?.offset)
  if(first)eq(edits[0].action,first.e.action)
  if(raw.diff)assert.ok(first&&first.offset<=raw.diff.offset)
  const row={key,i,seat,keep,source:t.link,parent:t.arm,before:t.y,foeBefore:t.foe,
    hitsBefore:t.hits,...raw,foe:one.data.result.lordHP[1-seat],
    hits:orders.filter(e=>e.step==='hit').length,edits,
    changed:raw.y.hash!==t.y.hash,rescued:!keep&&raw.y.win,lost:keep&&!raw.y.win}
  eq(row.changed,!!raw.diff)
  save(dir,'done',row,verify||closed)
  return row
}
export function run(verify){
  const {plan,queue}=inputs(),release=verify?()=>{}:lock(root)
  let undo,mask
  try{
    const M=native()
    undo=installKnownForts(M);mask=protectedView(M)
    save(root,'plan',plan,verify)
    const key=digest(plan),rows=[]
    let chain=key
    console.log(root)
    for(const job of queue){
      if(!verify&&existsSync(join(root,'STOP')))return
      const dir=join(root,job.i+'-'+job.seat)
      const row=trial(M,mask,job,dir,chain,verify)
      rows.push(row);chain=digest(row)
      const {i,seat,parent,arm,changed,rescued,lost,hits,foe,edits}=row
      console.log(JSON.stringify({i,seat,parent,arm,changed,rescued,lost,hits,foe,edits:edits.length}))
    }
    const stats=g=>({n:g.length,activated:g.filter(t=>t.edits.length).length,
      changed:g.filter(t=>t.changed).length,wins:g.filter(t=>t.y.win).length})
    const summary={key,chain,retry:stats(rows.filter(t=>!t.keep)),retention:stats(rows.filter(t=>t.keep)),
      gains:rows.filter(t=>t.rescued).map(t=>[t.i,t.seat,t.link]),
      lost:rows.filter(t=>t.lost).map(t=>[t.i,t.seat]),
      remaining:rows.filter(t=>!t.keep&&!t.y.win).map(t=>[t.i,t.seat])}
    save(root,'summary',summary,verify)
    console.log(JSON.stringify(summary))
  }finally{mask?.close();undo?.();release()}
}
if(import.meta.main){
  assert.ok(['--run','--verify'].includes(process.argv[2]))
  setPriority(0,constants.priority.PRIORITY_BELOW_NORMAL)
  run(process.argv[2]==='--verify')
}
